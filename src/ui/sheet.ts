/**
 * sheet.ts - a script as a web page of its own, to send to the players: every character with its portrait
 * and ability, a hint behind a tap (the codex's first thoughts), the order of the night, the team counts,
 * and a mark a reader may keep beside a character. One self-contained document, set in the book's inks on
 * a character grid's monospace: it asks for nothing from anywhere, and is built from the script alone, so
 * it can hold nothing of a game.
 */
import type { CharacterDef, Script } from '../core/types.ts';
import { MAX_PLAYERS, MIN_PLAYERS, baseComposition } from '../core/script.ts';
import { setupModifiers } from '../core/share.ts';
import { HINTS_SOBER, TIPS } from '../core/codex.ts';
import { EMBLEM_INKS, scriptLogoArt } from './emblem.ts';

/** A portrait as drawn: rows of colours, null where nothing is. */
export type Pixels = (string | null)[][];

/** The link that opens a script's sheet in the app at `base`. */
export const sheetLink = (base: string, scriptId: string) => `${base}#sheet=${encodeURIComponent(scriptId)}`;
/** The script a sheet link holds ('' if it holds none that can be read). */
export function scriptOfLink(hash: string): string {
	try { return decodeURIComponent(hash.replace(/^#sheet=/, '')); } catch { return ''; }
}
export const sheetFileName = (script: Script) => (script.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'script') + '-script.html';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TEAMS: [CharacterDef['team'], string][] = [['townsfolk', 'Townsfolk'], ['outsider', 'Outsiders'], ['minion', 'Minions'], ['demon', 'Demons'], ['traveller', 'Travellers']];

/** A portrait as an SVG of its own squares (runs of one colour joined), or the character's first letters. */
function picture(c: CharacterDef, px: Pixels | null): string {
	if (!px) return `<span class="pic none" aria-hidden="true">${esc(c.name.split(/[ -]/).map((w) => w[0]).join('').slice(0, 2))}</span>`;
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
	return `<svg class="pic" viewBox="0 0 ${px[0]?.length ?? 16} ${px.length}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

function card(c: CharacterDef, px: Pixels | null): string {
	const side = c.team === 'minion' || c.team === 'demon' ? 'evil' : c.team === 'traveller' ? 'other' : 'good';
	const tips = TIPS[c.id] ?? [];
	return `<article class="card ${side}" data-id="${esc(c.id)}" data-words="${esc((c.name + ' ' + c.ability).toLowerCase())}">
${picture(c, px)}
<div class="what"><h3>${esc(c.name)}</h3><p>${esc(c.ability)}</p>
<div class="acts">${tips.length ? '<button type="button" class="hint-tap" aria-expanded="false">Hint</button>' : ''}<button type="button" class="mark" data-mark="">Mark</button></div>
${tips.length ? `<div class="hint"><strong>If sober and healthy:</strong><ul>${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}</div>
</article>`;
}

/** Who wakes, in order, on the first night or the others. */
function nightList(chars: CharacterDef[], when: 'firstNight' | 'otherNight'): string {
	const woken = chars.filter((c) => c[when] !== null && c[when] !== undefined).sort((a, b) => a[when]! - b[when]!);
	return woken.length ? `<ol>${woken.map((c) => `<li class="${c.team === 'minion' || c.team === 'demon' ? 'evil' : 'good'}">${esc(c.name)}</li>`).join('')}</ol>` : '<p>Nobody wakes by their own ability.</p>';
}

/** The script's badge as a picture. */
function badge(id: string): string {
	const hex = (c: number[]) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
	return picture({ name: '' } as CharacterDef, scriptLogoArt(id).map((r) => [...r].map((ch) => hex(EMBLEM_INKS[ch])))).replace('class="pic"', 'class="badge"');
}

export function sheetHtml(script: Script, portrait: (id: string) => Pixels | null): string {
	const chars = script.characters as CharacterDef[];
	const teams = TEAMS.map(([team, label]) => {
		const of = chars.filter((c) => c.team === team);
		return of.length ? `<section class="team"><h2>${label}</h2><div class="cards">${of.map((c) => card(c, portrait(c.id))).join('\n')}</div></section>` : '';
	}).join('\n');
	const counts = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => {
		const n = MIN_PLAYERS + i, c = baseComposition(n);
		return `<tr><th>${n}</th><td>${c.townsfolk}</td><td>${c.outsider}</td><td>${c.minion}</td><td>${c.demon}</td></tr>`;
	}).join('');
	const mods = setupModifiers(script);
	const key = JSON.stringify('grimoire.sheet.' + script.name).replace(/</g, '\\u003c');
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Grimoire: a script</title>
<style>
:root{--page:#ece5d4;--panel:#ded5c0;--ink:#241c17;--dim:#64594c;--red:#9a2e24;--blue:#2f5278;--gold:#9a7a2c;--rule:#c49b44}
@media (prefers-color-scheme:dark){:root{--page:#46382a;--panel:#54442f;--ink:#f3e8d0;--dim:#cbbca0;--red:#ff9a82;--blue:#a9c8ea;--gold:#ecc66a;--rule:#b08c48}}
*{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--ink);font:16px/1.45 "Cascadia Mono",Consolas,"DejaVu Sans Mono",Menlo,monospace}
main{max-width:58rem;margin:0 auto;padding:0 16px 96px}
header{text-align:center;padding:24px 0 12px}
.badge{flex:none;width:60px;height:42px;image-rendering:pixelated}
h1{display:flex;align-items:center;justify-content:center;gap:14px;margin:0;background:#84201c;color:#f6e2b4;border-top:4px double var(--rule);border-bottom:4px double var(--rule);padding:14px 8px;font-size:1.5rem}
h2{color:var(--red);font-size:1.1rem;border-bottom:2px solid var(--rule);padding-bottom:4px;margin:28px 0 12px}
nav{position:sticky;top:0;background:var(--page);padding:10px 0;border-bottom:2px solid var(--rule);display:flex;flex-wrap:wrap;gap:8px;z-index:2}
button,input{font:inherit;color:var(--ink);background:var(--panel);border:2px solid var(--rule);border-radius:0;padding:8px 12px;min-height:44px}
button{cursor:pointer}
button[aria-pressed="true"],button[aria-expanded="true"]{background:#84201c;color:#f6e2b4}
button:focus-visible,input:focus-visible{outline:3px solid var(--red);outline-offset:1px}
input{flex:1 1 12rem;min-width:0}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(19rem,1fr));gap:12px}
@media (max-width:360px){.cards{grid-template-columns:1fr}}
.card{display:flex;gap:12px;border:2px solid var(--rule);padding:10px;align-items:flex-start}
.pic{flex:none;width:64px;height:64px;border:3px solid var(--rule);background:#141822;image-rendering:pixelated}
.evil .pic{background:#1c1111}
.pic.none{display:flex;align-items:center;justify-content:center;color:#f6e2b4;font-weight:bold;font-size:1.3rem}
.what{min-width:0;flex:1}
h3{margin:0 0 4px;font-size:1rem;color:var(--blue)}
.evil h3,li.evil{color:var(--red)}
.what p{margin:0 0 8px}
.acts{display:flex;gap:8px;flex-wrap:wrap}
.acts button{font-size:.85rem;min-height:36px;padding:4px 10px}
.hint{display:none;margin:8px 0 0;color:var(--dim)}
.hint strong{color:var(--gold)}
.hint ul{margin:4px 0 0;padding-left:18px}
.sober{margin:16px 0 0;padding:10px 12px;border:2px dashed var(--rule);font-size:.9rem}
.card.open .hint,body.hints .hint{display:block}
.card[data-mark="claimed"]{border-color:var(--blue);border-width:4px}
.card[data-mark="suspect"]{border-color:var(--red);border-width:4px}
.card[data-mark="out"]{opacity:.5}
.nights{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:12px}
table{border-collapse:collapse;width:100%;max-width:30rem}
th,td{border:1px solid var(--rule);padding:4px 8px;text-align:center}
.view{display:none}.view.on{display:block}
.close{position:fixed;right:16px;bottom:16px;z-index:3;background:#84201c;color:#f6e2b4}
@media (max-width:600px){nav{position:static;display:grid;grid-template-columns:1fr 1fr}nav button{padding:6px 4px;font-size:.9rem}nav input{grid-column:1/-1}}
[hidden]{display:none!important}
footer{color:var(--dim);font-size:.8rem;margin-top:32px;text-align:center}
@media print{nav,.acts,.close{display:none}.view{display:block}.card{break-inside:avoid}body{background:#fff;color:#000}}
</style>
</head>
<body>
<main>
<header><h1>${badge(script.id)}<span>${esc(script.name)}</span></h1></header>
<nav>
<button type="button" data-view="who" aria-pressed="true">Characters</button>
<button type="button" data-view="night" aria-pressed="false">Night order</button>
<button type="button" data-view="count" aria-pressed="false">Setup</button>
<button type="button" id="hints" aria-pressed="false">Show hints</button>
<input id="find" type="search" placeholder="Find a character" aria-label="Find a character or a word">
</nav>
<button type="button" id="close" class="close" hidden>Close</button>
<div class="view on" id="who">
<p class="sober"><strong>About the hints.</strong> ${esc(HINTS_SOBER)}</p>
${teams}
<p id="none" hidden>No character matches.</p>
</div>
<div class="view" id="night">
<div class="nights"><section><h2>First night</h2>${nightList(chars, 'firstNight')}</section><section><h2>Other nights</h2>${nightList(chars, 'otherNight')}</section></div>
</div>
<div class="view" id="count">
<h2>Teams by number of players</h2>
<table><tr><th>Players</th><th>Town</th><th>Outsider</th><th>Minion</th><th>Demon</th></tr>${counts}</table>
${mods.length ? `<h2>These change the counts, if in play</h2><ul>${mods.map((m) => `<li>${esc(m.name)}: ${esc(m.change)}</li>`).join('')}</ul>` : ''}
</div>
<footer>An unofficial fan sheet. Blood on the Clocktower belongs to The Pandemonium Institute; the ability text is paraphrased.</footer>
</main>
<script>
(function(){
var KEY=${key},MARKS=['','claimed','suspect','out'],SAID={'':'Mark',claimed:'Claimed',suspect:'Suspect',out:'Ruled out'},kept={};
try{kept=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}
var all=function(q){return Array.prototype.slice.call(document.querySelectorAll(q))};
all('.card').forEach(function(card){
	var mark=card.querySelector('.mark'),tap=card.querySelector('.hint-tap');
	function show(m){card.setAttribute('data-mark',m);mark.textContent=SAID[m]}
	show(MARKS.indexOf(kept[card.dataset.id])>0?kept[card.dataset.id]:'');
	mark.onclick=function(){var m=MARKS[(MARKS.indexOf(card.getAttribute('data-mark'))+1)%MARKS.length];show(m);kept[card.dataset.id]=m;try{localStorage.setItem(KEY,JSON.stringify(kept))}catch(e){}};
	if(tap)tap.onclick=function(){tap.setAttribute('aria-expanded',card.classList.toggle('open'))};
});
all('nav [data-view]').forEach(function(b){b.onclick=function(){
	all('nav [data-view]').forEach(function(o){o.setAttribute('aria-pressed',o===b)});
	all('.view').forEach(function(v){v.classList.toggle('on',v.id===b.dataset.view)});
	window.scrollTo(0,0);
}});
var hints=document.getElementById('hints');
hints.onclick=function(){var on=document.body.classList.toggle('hints');hints.setAttribute('aria-pressed',on);hints.textContent=on?'Hide hints':'Show hints'};
document.getElementById('find').oninput=function(){
	var words=this.value.toLowerCase().split(/\\s+/).filter(Boolean),any=false;
	all('.card').forEach(function(c){var hit=words.every(function(w){return c.dataset.words.indexOf(w)>=0});c.hidden=!hit;any=any||hit});
	all('.team').forEach(function(t){t.hidden=!t.querySelector('.card:not([hidden])')});
	document.getElementById('none').hidden=any;
	if(words.length){var who=document.querySelector('nav [data-view="who"]');if(who.getAttribute('aria-pressed')!=='true')who.click()}
};
if(window.parent!==window){var close=document.getElementById('close');close.hidden=false;close.onclick=function(){window.parent.postMessage('grimoire-sheet-close','*')}}
})();
</script>
</body>
</html>
`;
}

/**
 * Show a sheet over the app, in a frame of its own that can reach nothing of the app's; its Close button
 * takes it away (and then calls `closed`).
 */
export function openSheet(html: string, closed: () => void = () => {}) {
	const frame = document.createElement('iframe');
	frame.setAttribute('sandbox', 'allow-scripts');
	frame.title = 'The script';
	frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:#ece5d4';
	frame.srcdoc = html;
	const heard = (ev: MessageEvent) => {
		if (ev.source !== frame.contentWindow || ev.data !== 'grimoire-sheet-close') return;
		window.removeEventListener('message', heard);
		frame.remove();
		closed();
	};
	window.addEventListener('message', heard);
	document.body.appendChild(frame);
}
