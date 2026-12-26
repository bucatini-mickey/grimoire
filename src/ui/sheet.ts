/**
 * sheet.ts - a script as a web page of its own, to send to the players: the circle of players, where a tap
 * writes down what each claims; every note in the order it happened; the characters by team, each a tile that
 * opens on its ability and (behind another tap) a gentle first step or two; the order of the night and the team
 * counts. One self-contained document of real buttons (controls.ts) and pixel art; what it does is in
 * sheetpage.ts. It asks for nothing from anywhere. It is built from the script and, if given,
 * the players' names in seating order (and a player's own notes), so it can hold nothing secret of a game.
 */
import type { CharacterDef, Script } from '../core/types.ts';
import { MAX_PLAYERS, MIN_PLAYERS, baseComposition } from '../core/script.ts';
import { setupModifiers } from '../core/share.ts';
import { HINTS_SOBER } from '../core/codex.ts';
import { STARTERS } from '../core/starters.ts';
import { STONE, scriptEmblem } from './emblem.ts';
import { groundOf } from './backdrop.ts';
import { initial } from './leaf.ts';
import { ICONS, controlFaces, controlStyles, type IconName } from './controls.ts';
import { sheetPage, type SheetData } from './sheetpage.ts';
import { MARKS, MARK_LABEL, MARK_SIGN, cleanText } from '../net/notebook.ts';

/** A portrait as drawn: rows of colours, null where nothing is. */
export type Pixels = (string | null)[][];

/** What may go on a sheet besides its script: the names round the table, and a reader's notes so far. */
export interface Table {
	/** The players' names, clockwise. */
	seats?: string[];
	/** Notes as the page keeps them (JSON). */
	kept?: string | null;
	/** The reader's own place among the seats. */
	you?: number;
}

/** Names fit to put on a sheet: plain, short, no more than twenty. */
const tidyNames = (names: string[]) => names.map((n) => cleanText(n, 14)).filter(Boolean).slice(0, 20);

/** The link that opens a script's sheet in the app at `base`, with the circle's names if given. */
export const sheetLink = (base: string, scriptId: string, seats: string[] = []) =>
	`${base}#sheet=${encodeURIComponent(scriptId)}${seats.length ? '&seats=' + tidyNames(seats).map(encodeURIComponent).join(',') : ''}`;
/** The script a sheet link holds ('' if it holds none that can be read). */
export function scriptOfLink(hash: string): string {
	try { return decodeURIComponent(hash.replace(/^#sheet=/, '').split('&')[0]); } catch { return ''; }
}
/** The names a sheet link holds, in order. */
export function seatsOfLink(hash: string): string[] {
	const found = hash.match(/&seats=([^&]*)/);
	try { return found ? tidyNames(found[1].split(',').map(decodeURIComponent)) : []; } catch { return []; }
}

/** A value written into the page's script: nothing in it can close the script. */
const js = (x: unknown) => JSON.stringify(x).replace(/</g, '\\u003c').replace(/\//g, '\\u002f');
/** Notes handed in, read back as data (nothing if they cannot be read). */
function readKept(kept: string | null | undefined): unknown {
	try { return kept ? JSON.parse(kept) : null; } catch { return null; }
}
export const sheetFileName = (script: Script) => (script.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'script') + '-script.html';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TEAMS: [CharacterDef['team'], string][] = [['townsfolk', 'Townsfolk'], ['outsider', 'Outsiders'], ['minion', 'Minions'], ['demon', 'Demons'], ['traveller', 'Travellers']];

/** The long words of characters' names, each with where it may be broken on a narrow tile. */
const BREAKS = Object.fromEntries(('Balloon|ist Chamber|maid Clock|maker Fear|monger Flower|girl Grand|mother Investi|gator Lycan|thrope Mario|nette '
	+ 'Master|mind Mathe|matician Meze|pheles Night|watchman Philo|sopher Poli|tician Psycho|path Puzzle|master Raven|keeper Seam|stress '
	+ 'Sweet|heart Under|taker Vigor|mortis Washer|woman Yagga|babble').split(' ').map((w) => [w.replace('|', ''), w]));
/** A name with its long words ready to break: a soft hyphen, seen only where it is used. */
export const breakable = (name: string) => name.replace(/[A-Za-z]+/g, (w) => BREAKS[w]?.replace('|', '\u00ad') ?? w);

/** A portrait as an SVG of its own squares (runs of one colour joined), or the character's first letters. */
function picture(c: CharacterDef, px: Pixels | null): string {
	if (!px) return `<span class="pic none" data-g="${groundOf(c.team)}" aria-hidden="true">${esc(c.name.split(/[ -]/).map((w) => w[0]).join('').slice(0, 2))}</span>`;
	let rects = '';
	px.forEach((row, y) => {
		for (let x = 0; x < row.length;) {
			const ink = row[x];
			let n = 1;
			while (x + n < row.length && row[x + n] === ink) n++;
			if (ink && /^#[0-9a-f]{6}$/i.test(ink)) rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${ink}"/>`;
			x += n;
		}
	});
	return `<svg class="pic" data-g="${groundOf(c.team)}" viewBox="0 0 ${px[0]?.length ?? 16} ${px.length}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

function card(c: CharacterDef, px: Pixels | null): string {
	const side = c.team === 'minion' || c.team === 'demon' ? 'evil' : c.team === 'traveller' ? 'other' : 'good';
	const tips = STARTERS[c.id] ?? [];
	// (shut, a tile: portrait and name. The rest is read in the panel that a tap opens, and on paper)
	return `<article class="card ${side}" data-id="${esc(c.id)}" data-name="${esc(c.name)}" data-words="${esc((c.name + ' ' + c.ability).toLowerCase())}">
<button type="button" class="head">${picture(c, px)}<span class="title"><span class="name">${esc(breakable(c.name))}</span><i class="said" hidden></i></span></button>
<div class="body"><p>${esc(c.ability)}</p>${tips.length ? `<div class="hint"><strong>If sober and healthy:</strong><ul>${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}</div>
</article>`;
}

/** Who wakes, in order, on the first night or the others. */
function nightList(chars: CharacterDef[], when: 'firstNight' | 'otherNight'): string {
	const woken = chars.filter((c) => c[when] !== null && c[when] !== undefined).sort((a, b) => a[when]! - b[when]!);
	return woken.length ? `<ol>${woken.map((c) => `<li class="${c.team === 'minion' || c.team === 'demon' ? 'evil' : 'good'}">${esc(c.name)}</li>`).join('')}</ol>` : '<p>Nobody wakes by their own ability.</p>';
}

/** A heading as the book heads a leaf: a painted initial, the rest of the words in red. */
function heading(tag: 'h1' | 'h2', words: string): string {
	const [first = '', ...rest] = [...words], cap = initial(first);
	return `<${tag} class="lined" aria-label="${esc(words)}">${cap}<span>${esc(cap ? rest.join('') : words)}</span></${tag}>`;
}

/** The script's badge as a picture. */
function badge(id: string): string {
	const hex = (c: number[]) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
	return picture({ name: '' } as CharacterDef, scriptEmblem(id).map((r) => [...r].map((ch) => hex(STONE[ch])))).replace('class="pic"', 'class="badge stone"');
}

/** A small icon from the controls' set. */
const ico = (name: IconName) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

export function sheetHtml(script: Script, portrait: (id: string) => Pixels | null, table: Table = {}): string {
	const chars = script.characters as CharacterDef[];
	const present = TEAMS.filter(([team]) => chars.some((c) => c.team === team));
	const tabs = present.map(([team, label], i) => `<button type="button" class="${team}" data-team="${team}" aria-pressed="${i === 0}">${label}</button>`).join('');
	const teams = present.map(([team, label], i) =>
		`<section class="team${i ? '' : ' on'}" data-team="${team}">${heading('h2', label)}<div class="grid">${chars.filter((c) => c.team === team).map((c) => card(c, portrait(c.id))).join('\n')}</div></section>`).join('\n');
	const counts = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => {
		const n = MIN_PLAYERS + i, c = baseComposition(n);
		return `<tr><th>${n}</th><td>${c.townsfolk}</td><td>${c.outsider}</td><td>${c.minion}</td><td>${c.demon}</td></tr>`;
	}).join('');
	const mods = setupModifiers(script);
	const seats = tidyNames(table.seats ?? []);
	const data: Omit<SheetData, 'kept'> = {
		key: 'grimoire.sheet.' + script.name + '|' + seats.join(','),
		file: sheetFileName(script).replace(/-script\.html$/, '-notes.html'),
		seats, you: table.you ?? -1,
		roster: present.flatMap(([team]) => chars.filter((c) => c.team === team).map((c) => ({ id: c.id, name: c.name, show: breakable(c.name), team, evil: team === 'minion' || team === 'demon' }))),
		teams: present, marks: MARKS.map((m) => [m, MARK_LABEL[m], MARK_SIGN[m]]), icons: ICONS
	};
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title>Grimoire: a script</title>
<style>
${controlFaces()}
${controlStyles()}
${STYLES}
</style>
</head>
<body class="gc">
<header id="clockbar"><button type="button" id="back" class="square" aria-label="Earlier">${ico('back')}</button><div id="now" class="title" aria-live="polite"></div><button type="button" id="on" class="square" aria-label="Later">${ico('next')}</button><span class="gap"></span><button type="button" id="undo">Undo</button></header>
<main id="pages">
<div class="view" id="table"></div>
<div class="view page" id="notes"></div>
<div class="view page on" id="who">
<header class="masthead">${heading('h1', script.name)}${badge(script.id)}</header>
<input id="find" type="search" placeholder="Find a character or a word" aria-label="Find a character or a word">
<div class="tabs">${tabs}</div>
${teams}
<p id="none" hidden>No character matches.</p>
<p class="small foot"><strong>About the hints.</strong> ${esc(HINTS_SOBER)}</p>
<footer class="small">An unofficial fan sheet. Blood on the Clocktower belongs to The Pandemonium Institute; the ability text is paraphrased.</footer>
</div>
<div class="view page" id="night">
<div class="sub"><button type="button" class="square" data-view="more" aria-label="Back">${ico('back')}</button><div class="title">Night order</div></div>
<div class="nights"><section>${heading('h2', 'First night')}${nightList(chars, 'firstNight')}</section><section>${heading('h2', 'Other nights')}${nightList(chars, 'otherNight')}</section></div>
</div>
<div class="view page" id="count">
<div class="sub"><button type="button" class="square" data-view="more" aria-label="Back">${ico('back')}</button><div class="title">Team counts</div></div>
<table><thead><tr><th>Players</th><th>Town</th><th>Outsider</th><th>Minion</th><th>Demon</th></tr></thead><tbody>${counts}</tbody></table>
${mods.length ? `${heading('h2', 'These change the counts')}<ul>${mods.map((m) => `<li>${esc(m.name)}: ${esc(m.change)}</li>`).join('')}</ul>` : ''}
</div>
<div class="view page" id="more"><h2 class="title">More</h2><div id="more-list"></div>
<h2 class="title">Marks</h2><p class="small key">${MARKS.filter((m) => !['suspect', 'trust', 'dead', 'spent'].includes(m)).map((m) => `<span><strong>${esc(MARK_SIGN[m])}</strong> ${esc(MARK_LABEL[m])}</span>`).join(' ')} <span>Blue frame: trusted</span> <span>Red frame: suspect</span></p>
<p class="small">Your notes stay on this device. Nobody else sees them, the Storyteller included.</p></div>
</main>
<nav class="bar" aria-label="Pages">
<button type="button" data-view="table" aria-pressed="false">${ico('table')}Table</button>
<button type="button" data-view="notes" aria-pressed="false">${ico('notes')}Notes</button>
<button type="button" data-view="who" aria-pressed="true">${ico('chars')}Characters</button>
<button type="button" data-view="more" aria-pressed="false">${ico('more')}More</button>
</nav>
<div id="scrim" class="scrim" hidden></div>
<div id="panel" class="panel" role="dialog" aria-modal="true" tabindex="-1" hidden></div>
<div id="reader" class="panel" role="dialog" aria-modal="true" tabindex="-1" hidden>
<div id="entry"></div>
<div class="row"><button type="button" id="before" class="square" aria-label="Character before">${ico('back')}</button><button type="button" id="after" class="square" aria-label="Character after">${ico('next')}</button><button type="button" id="tip" class="hint-tap" aria-expanded="false">Hint</button><button type="button" id="shut">Close</button></div>
</div>
<script>
(${sheetPage.toString().replace(/<\/(?=script)/gi, '<\\/')})(Object.assign(${js(data)},{kept:/*kept*/${js(readKept(table.kept))}/*end*/}));
</script>
</body>
</html>
`;
}

/** The sheet's own styles, over the controls' (controls.ts). */
const STYLES = `
html,body{height:100%}
body{margin:0;display:flex;flex-direction:column;height:100vh;height:100dvh;overflow:hidden}
#clockbar{flex:none;width:100%;max-width:46rem;margin:0 auto;display:flex;align-items:center;gap:6px;padding:calc(6px + env(safe-area-inset-top)) 12px 2px}
#clockbar .title{text-align:center;min-width:7.4rem;font-size:32px;color:var(--gold)}
#clockbar .gap{flex:1}
#pages{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;width:100%}
.view{display:none}.view.on{display:block}
.page{max-width:46rem;margin:0 auto;padding:12px 16px 28px}
#table.on{display:flex;flex-direction:column;height:100%}
#table .area{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;width:100%;max-width:46rem;margin:0 auto}
#table .empty{position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);width:16rem;text-align:center;font-size:16px}
#table .ring{min-height:200px}
#table .dock>*{width:100%;max-width:36rem;margin-left:auto;margin-right:auto}
#table .dock .tall{min-height:56px}
.gc .row>button.add{flex:none;width:86px}
.gc .row>button.gold.add{font-size:17px}
.bar button{width:100%}
.masthead{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.badge.stone{flex:none;width:44px;height:44px;image-rendering:pixelated}
.lined{display:flex;align-items:center;gap:7px;font:700 25px/1.15 var(--title);color:var(--bright);margin:22px 0 10px}
.lined .initial{flex:none;width:auto;height:32px}
.lined span{min-width:0}
.lined .fill{display:none}
h1.lined{flex:1;min-width:0;margin:0;font-size:36px}
h1.lined .initial{height:52px}
.gc h3{margin:6px 0 0;font-size:15px;line-height:1.3;font-weight:800;color:var(--gold)}
.tabs{display:flex;gap:6px;margin:10px 0 12px}
.gc .tabs button{flex:1 1 auto;min-height:48px;padding:0 4px 4px;font-size:14px}
.team{display:none}.team.on,.searching .team{display:block}
.team h2{display:none}.searching .team h2{display:flex}
.searching .tabs{display:none}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:8px}
.card{min-width:0}
.gc .card .head,.gc button.tile{width:100%;height:100%;min-height:106px;padding:7px 2px 10px;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}
.card .title{display:block;width:100%;font:700 12.5px/1.15 var(--sans);color:inherit}
.card .title .name,.tile .name{display:block;margin:0;font-size:12.5px;line-height:1.15;font-weight:700;overflow-wrap:anywhere}
.card .pic,.tile .pic{width:56px;height:56px}
.tile .pic,.tile .letter{width:52px;height:52px}
.pic.none{display:grid;place-items:center;color:#22160e;font-weight:800}
.said,.tile .by{display:block;font-style:normal;font-weight:600;font-size:12px;line-height:1.2;color:var(--gold);overflow-wrap:anywhere}
.gc .card.twice .said{color:var(--bad)}
.tile[aria-pressed="true"] .by{color:inherit}
.body{display:none}
.hint{display:none;margin-top:10px;color:var(--dim)}
.hint strong{color:var(--gold)}
.hint ul{margin:4px 0 0;padding-left:20px}
#entry{display:flex;flex-direction:column;gap:10px}
#entry .pic{width:72px;height:72px}
#entry .body{display:block}#entry .body p{margin:0;font-size:17px}
#reader.hinting .hint{display:block}
#reader>.row{position:sticky;bottom:calc(-16px - env(safe-area-inset-bottom));background:var(--dock);padding:8px 0 10px;margin-bottom:-10px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.gc .chips button{min-height:44px;padding:0 12px 4px;font-size:15px;box-shadow:inset 0 -4px 0 var(--up2)}
.gc .chips button[aria-pressed="true"]{box-shadow:inset 0 -4px 0 #ab8436}
#notes{max-width:36rem}#notes.on{display:flex;flex-direction:column;gap:12px}
#notes>*{flex:none}
.ticks{display:grid;grid-template-columns:repeat(auto-fit,minmax(6.4rem,1fr));gap:8px}
.gc .ticks button{font-size:15px;padding:0 4px 4px}
.gc button.slot{display:flex;align-items:center;gap:9px;min-height:66px;padding:6px 8px 10px;text-align:left}
.slot .pic,.slot .letter{width:44px;height:44px;font-size:22px}
.txt{display:block;min-width:0;flex:1}.txt>*{display:block;overflow-wrap:anywhere}
.gc .txt .small{font-weight:500;font-size:13px}
.lines{display:flex;flex-direction:column;gap:6px}
.gc button.line{display:flex;align-items:flex-start;gap:10px;background:none;box-shadow:none;clip-path:none;border-bottom:2px solid var(--rule);width:100%;min-height:46px;padding:8px 0;text-align:left;font-weight:500;font-size:16px;line-height:1.35}
.gc button.line.nom,.gc button.line.dead,.gc button.line.claim{color:var(--dim)}
.gc button.line[aria-expanded="true"]{border-color:transparent;color:var(--gold)}
.line>span:last-child{min-width:0;overflow-wrap:anywhere}
.dots{flex:none;display:flex;gap:3px;min-width:24px;padding-top:1px}
.dots .letter{width:22px;height:22px;font-size:13px}
.gc button.plain{background:none;box-shadow:none;clip-path:none;color:var(--dim);text-align:left;padding:0;text-decoration:underline;text-underline-offset:4px;font-weight:500}
#more-list{display:flex;flex-direction:column;gap:8px;margin:10px 0 22px}
.gc button.entry{display:flex;align-items:center;gap:10px;width:100%;min-height:64px;text-align:left;font-size:17px;padding:6px 14px 11px}
.key{margin:8px 0 16px!important}.key span{display:inline-block;margin:0 14px 4px 0}.key strong{color:var(--gold)}
.sub{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.nights{display:grid;grid-template-columns:repeat(auto-fit,minmax(15rem,1fr));gap:0 28px}
.nights ol{margin:0;padding-left:32px}.nights li{padding:5px 0;color:var(--good)}
li.evil{color:var(--bad)}.nights li::marker{color:var(--dim)}
table{border-collapse:collapse;table-layout:fixed;width:100%}
th,td{border-bottom:2px solid var(--rule);padding:9px 1px;text-align:center}
thead th{font-size:13px}
tr.on>*{background:#e8be60;color:#1b1512;font-weight:800}
.gc .foot{margin:26px 0 12px}
@media (min-width:700px){.grid{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))}.panel .grid{grid-template-columns:repeat(auto-fill,minmax(88px,1fr))}#panel,#reader{bottom:24px;border:4px solid var(--rule);border-top-color:var(--gold)}}
@media print{html,body,#pages{height:auto!important;overflow:visible!important;display:block!important;background:#fff!important}:root{--ink:#000;--bright:#000;--dim:#333;--good:#1d3b5c;--bad:#7a1f18;--gold:#7a1f18;color-scheme:light}nav,#clockbar,.tabs,.sub,#find,#panel,#reader,#scrim,#table,#more,#notes{display:none!important}#who,#night,#count,.body,.hint,.team{display:block!important}.team h2{display:flex!important}.grid{display:block}.card{break-inside:avoid;margin-bottom:10px}.gc .card .head{min-height:0;flex-direction:row;background:none;box-shadow:none;padding:0;text-align:left}.card .title{font-size:15px}}
`;

/**
 * Show a sheet over the app, in a frame of its own that can reach nothing of the app's; its Close button
 * takes it away (and then calls `closed`).
 */
let looked: (() => void) | null = null;
/** Shut a sheet that was only being looked at. False if none is. */
export function closeSheet(): boolean { const f = looked; looked = null; f?.(); return !!f; }
export function openSheet(html: string, closed?: () => void, keep: (notes: string) => void = () => {}) {
	const frame = document.createElement('iframe');
	frame.setAttribute('sandbox', 'allow-scripts allow-downloads');
	frame.title = 'The script';
	frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:#1b1512';
	frame.srcdoc = html;
	const heard = (ev: MessageEvent) => {
		if (ev.source !== frame.contentWindow) return;
		// (the frame can keep nothing itself: its notes come out here to be kept)
		if (ev.data?.grimoire === 'sheet-notes' && typeof ev.data.kept === 'string' && ev.data.kept.length < 300000) keep(ev.data.kept);
		if (ev.data !== 'grimoire-sheet-close') return;
		shut();
		closed?.();
	};
	const shut = () => { window.removeEventListener('message', heard); frame.remove(); looked = null; };
	if (!closed) looked = shut;
	window.addEventListener('message', heard);
	document.body.appendChild(frame);
}

/** A sheet sent as a link, with the notes this device already keeps for it; what is written there is kept here. */
export function showSheet(script: Script, portrait: (id: string) => Pixels | null, seats: string[], closed: () => void) {
	const key = 'grimoire.sheetnotes.' + script.name + '|' + seats.join(',');
	let kept: string | null = null;
	try { kept = localStorage.getItem(key); } catch { /* none kept */ }
	openSheet(sheetHtml(script, portrait, { seats, kept }), closed, (notes) => { try { localStorage.setItem(key, notes); } catch { /* this page only */ } });
}

/** A sheet handed to the person to keep, as a file. */
export function saveSheet(name: string, html: string) {
	const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
	const a = document.createElement('a');
	a.href = url; a.download = name;
	document.body.appendChild(a); a.click(); a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
