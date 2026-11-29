/**
 * sheet.ts - a script as a web page of its own, to send to the players: its characters by team, each a tile
 * that opens on its ability and (behind another tap) the codex's first thoughts, the order of the night, the
 * team counts, and a reader's own notes round the circle of players (what each claims, what the reader
 * thinks, marks and what happened). One self-contained document, set in the book's inks on a
 * character grid's monospace: it asks for nothing from anywhere. It is built from the script and, if given,
 * the players' names in seating order (and a player's own notes), so it can hold nothing secret of a game.
 */
import type { CharacterDef, Script } from '../core/types.ts';
import { MAX_PLAYERS, MIN_PLAYERS, baseComposition } from '../core/script.ts';
import { setupModifiers } from '../core/share.ts';
import { HINTS_SOBER, TIPS } from '../core/codex.ts';
import { STONE, scriptEmblem } from './emblem.ts';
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
	// (shut, a tile: portrait and name. The rest is read in the panel that a tap opens, and on paper)
	return `<article class="card ${side}" data-id="${esc(c.id)}" data-name="${esc(c.name)}" data-words="${esc((c.name + ' ' + c.ability).toLowerCase())}">
<button type="button" class="head">${picture(c, px)}<span class="title"><span class="name">${esc(c.name)}</span><i class="said" hidden></i></span></button>
<div class="body"><p>${esc(c.ability)}</p>${tips.length ? `<div class="hint"><strong>If sober and healthy:</strong><ul>${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}</div>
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
	return picture({ name: '' } as CharacterDef, scriptEmblem(id).map((r) => [...r].map((ch) => hex(STONE[ch])))).replace('class="pic"', 'class="badge"');
}

export function sheetHtml(script: Script, portrait: (id: string) => Pixels | null, table: Table = {}): string {
	const chars = script.characters as CharacterDef[];
	const present = TEAMS.filter(([team]) => chars.some((c) => c.team === team));
	const tabs = present.map(([team, label], i) => `<button type="button" class="${team}" data-team="${team}" aria-pressed="${i === 0}">${label}</button>`).join('');
	const teams = present.map(([team, label], i) =>
		`<section class="team${i ? '' : ' on'}" data-team="${team}"><h2>${label}</h2><div class="cards">${chars.filter((c) => c.team === team).map((c) => card(c, portrait(c.id))).join('\n')}</div></section>`).join('\n');
	const counts = Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => {
		const n = MIN_PLAYERS + i, c = baseComposition(n);
		return `<tr><th>${n}</th><td>${c.townsfolk}</td><td>${c.outsider}</td><td>${c.minion}</td><td>${c.demon}</td></tr>`;
	}).join('');
	const mods = setupModifiers(script);
	const seats = tidyNames(table.seats ?? []);
	const key = 'grimoire.sheet.' + script.name + '|' + seats.join(',');
	const file = sheetFileName(script).replace(/-script\.html$/, '-notes.html');
	const you = table.you ?? -1;
	const roster = TEAMS.map(([team, label]) => [label, chars.filter((c) => c.team === team).map((c) => c.name)]).filter(([, of]) => of.length);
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
.badge{flex:none;width:50px;height:50px;image-rendering:pixelated}
h1{display:flex;align-items:center;justify-content:center;gap:14px;margin:0;background:#84201c;color:#f6e2b4;border-top:4px double var(--rule);border-bottom:4px double var(--rule);padding:14px 8px;font-size:1.5rem}
h2{color:var(--red);font-size:1.1rem;border-bottom:2px solid var(--rule);padding-bottom:4px;margin:24px 0 12px}
nav{position:sticky;top:0;background:var(--page);padding:8px 0;border-bottom:2px solid var(--rule);display:flex;flex-wrap:wrap;gap:6px;z-index:2}
nav button{flex:1 1 auto;padding:4px 8px;font-size:.8rem}
button,input,select,textarea{font:inherit;color:var(--ink);background:var(--panel);border:2px solid var(--rule);border-radius:0;padding:8px 12px;min-height:44px}
button{cursor:pointer}
button[aria-pressed="true"],button[aria-expanded="true"]{background:#84201c;color:#f6e2b4}
button:focus-visible,input:focus-visible{outline:3px solid var(--red);outline-offset:1px}
nav input{flex:1 1 55%;min-width:0}
.tabs{display:flex;flex-wrap:wrap;gap:0 4px;margin:8px 0 10px}
.tabs button{flex:1 1 auto;background:none;border:0;border-bottom:4px solid transparent;padding:4px;font-size:.8rem;color:var(--blue)}
.tabs button.minion,.tabs button.demon{color:var(--red)}
.tabs button[aria-pressed="true"]{background:var(--panel);color:var(--ink);border-bottom-color:var(--red);font-weight:bold}
.team{display:none}.team.on,.searching .team{display:block}
.team h2{display:none}.searching .team h2{display:block;margin:12px 0 8px}
.searching .tabs{display:none}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(8.5rem,1fr));gap:6px}
.card{display:flex;border:2px solid var(--rule);min-width:0}
.card.on{background:var(--panel);outline:3px solid var(--red);outline-offset:-3px}
.head{display:flex;gap:8px;align-items:center;width:100%;min-width:0;min-height:52px;padding:5px;border:0;background:none;text-align:left}
.pic{flex:none;width:38px;height:38px;border:2px solid var(--rule);background:#141822;image-rendering:pixelated}
.evil .pic{background:#1c1111}
.pic.none{display:flex;align-items:center;justify-content:center;color:#f6e2b4;font-weight:bold}
.title{display:block;min-width:0}
.title .name{display:block;font-size:.85rem;line-height:1.2;color:var(--blue)}
.evil .title .name,li.evil{color:var(--red)}
.said{display:block;font-style:normal;color:var(--gold);font-size:.72rem;line-height:1.2;overflow-wrap:anywhere}
.body{display:none}
.hint{display:none;margin:8px 0 0;color:var(--dim)}
.hint strong{color:var(--gold)}
.hint ul{margin:4px 0 0;padding-left:18px}
.nights{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:12px}
table{border-collapse:collapse;table-layout:fixed;width:100%;max-width:30rem;margin:0 auto}
th,td{border:1px solid var(--rule);padding:5px 1px;text-align:center}
thead th{font-size:clamp(.65rem,3.1vw,.9rem);color:var(--blue)}
thead th:first-child{color:var(--ink)}thead th:nth-child(n+4){color:var(--red)}
.view{display:none}.view.on{display:block}
.close{position:fixed;right:16px;bottom:16px;z-index:3;background:#84201c;color:#f6e2b4}
@media (max-width:600px){nav{position:static}}
@media (max-width:360px){nav button{padding:4px 2px;font-size:.72rem}.head{gap:5px;padding:4px}.pic{width:32px;height:32px}.title .name{font-size:.76rem}}
.when{display:flex;gap:12px;align-items:center;justify-content:center;margin:12px 0 0}
.when strong{min-width:7rem;text-align:center;color:var(--red)}
#ring{position:relative;max-width:36rem;margin:8px auto}
.tok{position:absolute;transform:translate(-50%,-50%);width:5.4rem;min-height:3.8rem;padding:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:.75rem;line-height:1.25;overflow:hidden}
.many .tok{width:4.4rem;font-size:.68rem}
.tok b,.tok i{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-style:normal}
.tok .claim,.tok .guess{white-space:normal;overflow-wrap:anywhere;line-height:1.15;max-height:2.35em;font-size:.95em}
.tok .claim{color:var(--blue)}.tok .guess{color:var(--gold)}.tok .signs{color:var(--red);font-weight:bold;letter-spacing:1px}
.tok.suspect{border-color:var(--red);border-width:4px}.tok.trust{border-color:var(--blue);border-width:4px}
.tok.you{border-style:double;border-width:6px}
.tok.dead{opacity:.55}.tok.dead b{text-decoration:line-through}
.tok.on{background:#84201c;color:#f6e2b4}.tok.on i{color:#f6e2b4}
.middle{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;color:var(--dim);font-size:.85rem}
.row{display:flex;gap:8px;margin:12px 0;flex-wrap:wrap}
.row>*{flex:1 1 0;min-width:0}
.small{color:var(--dim);font-size:.85rem;text-align:center}
#key span{display:inline-block;margin:0 6px;white-space:nowrap}
#editor,#reader{position:fixed;left:0;right:0;bottom:0;max-height:82vh;overflow:auto;z-index:5;background:var(--page);border-top:6px double var(--rule);padding:8px 16px 16px;box-shadow:0 -8px 24px rgba(0,0,0,.35)}
#editor>*,#reader>*{max-width:36rem;margin-left:auto;margin-right:auto}
#reader .card{display:block;border:0}
#reader .head{pointer-events:none;gap:12px;padding:0}
#reader .pic{width:64px;height:64px;border-width:3px}
#reader .title .name{font-size:1.05rem}
#reader .said{font-size:.85rem}
#reader .body{display:block}
#reader .body p{margin:10px 0 0}
#reader.hinting .hint{display:block}
#reader .row{margin-bottom:0}
#reader button:disabled{opacity:.35;cursor:default}
#editor h2{margin-top:0}
#marks{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#marks button{text-align:left;min-height:40px;padding:4px 10px}
label{display:block;margin-top:10px;color:var(--dim);font-size:.85rem}
select,textarea,label input{display:block;width:100%;margin-top:2px}
textarea{resize:vertical;min-height:6.5rem}
summary{cursor:pointer;color:var(--dim);padding:8px 0}
[hidden]{display:none!important}
footer{color:var(--dim);font-size:.8rem;margin-top:32px;text-align:center}
@media print{nav,.tabs,.close,#editor,#reader,.when,.row{display:none!important}.view,.team,.team h2,.body,.hint{display:block!important}.card{display:block;break-inside:avoid}body{background:#fff;color:#000}}
</style>
</head>
<body>
<main>
<header><h1>${badge(script.id)}<span>${esc(script.name)}</span></h1></header>
<nav>
<button type="button" data-view="circle" aria-pressed="false">Circle</button>
<button type="button" data-view="who" aria-pressed="true">Characters</button>
<button type="button" data-view="night" aria-pressed="false">Night order</button>
<button type="button" data-view="count" aria-pressed="false">Setup</button>
<input id="find" type="search" placeholder="Find a character" aria-label="Find a character or a word">
<button type="button" id="copy">Save a copy</button>
</nav>
<button type="button" id="close" class="close" hidden>Close</button>
<div class="view" id="circle">
<div class="when"><button type="button" id="back" aria-label="Earlier">&#9668;</button><strong id="now"></strong><button type="button" id="on" aria-label="Later">&#9658;</button></div>
<p id="empty" class="small">Add the players in seating order, clockwise. Then tap one to write on them.</p>
<div id="ring" hidden></div>
<p id="key" class="small" hidden>${MARKS.map((m) => `<span>${esc(MARK_SIGN[m] + ' ' + MARK_LABEL[m].toLowerCase())}</span>`).join(' ')} <span>&#183; has a note</span></p>
<div class="row"><input id="newname" maxlength="14" placeholder="A player's name" aria-label="A player's name"><button type="button" id="add">Add player</button></div>
<div class="row"><button type="button" id="wipe">Clear my notes</button></div>
<p class="small">Your notes stay on this device. "Save a copy" makes a file with them inside.</p>
</div>
<div id="editor" hidden>
<h2 id="who-name"></h2>
<div id="marks"></div>
<label>Claims to be<select id="claim"></select></label>
<label>You think they are<select id="guess"></select></label>
<label>What happened: claims, lies, abilities<textarea id="words" maxlength="1500"></textarea></label>
<div class="row"><button type="button" id="stamp"></button><button type="button" id="prev" aria-label="Player before">&#9668;</button><button type="button" id="next" aria-label="Player after">&#9658;</button><button type="button" id="done">Done</button></div>
<details><summary>Change this seat</summary><label>Name<input id="rename" maxlength="14"></label><div class="row"><button type="button" id="earlier">Move back</button><button type="button" id="later">Move on</button><button type="button" id="remove">Remove</button></div></details>
</div>
<div class="view on" id="who">
<div class="tabs">${tabs}</div>
${teams}
<p id="none" hidden>No character matches.</p>
<p class="small"><strong>About the hints.</strong> ${esc(HINTS_SOBER)}</p>
</div>
<div id="reader" hidden>
<div id="entry"></div>
<div class="row"><button type="button" id="shut">Close</button><button type="button" id="tip" class="hint-tap" aria-expanded="false">Hint</button><button type="button" id="before" aria-label="Character before">&#9668;</button><button type="button" id="after" aria-label="Character after">&#9658;</button></div>
</div>
<div class="view" id="night">
<div class="nights"><section><h2>First night</h2>${nightList(chars, 'firstNight')}</section><section><h2>Other nights</h2>${nightList(chars, 'otherNight')}</section></div>
</div>
<div class="view" id="count">
<h2>Teams by number of players</h2>
<table><thead><tr><th>Players</th><th>Town</th><th>Outsider</th><th>Minion</th><th>Demon</th></tr></thead><tbody>${counts}</tbody></table>
${mods.length ? `<h2>These change the counts, if in play</h2><ul>${mods.map((m) => `<li>${esc(m.name)}: ${esc(m.change)}</li>`).join('')}</ul>` : ''}
</div>
<footer>An unofficial fan sheet. Blood on the Clocktower belongs to The Pandemonium Institute; the ability text is paraphrased.</footer>
</main>
<script>
(function(){
// (the page as it came, before anything below changes it: a saved copy is this, with the notes written in)
var PRISTINE='<!doctype html>\\n'+document.documentElement.outerHTML;
var KEY=${js(key)},FILE=${js(file)},SEATS=${js(seats)},YOU=${you},TEAMS=${js(roster)},MARKS=${js(MARKS.map((m) => [m, MARK_LABEL[m], MARK_SIGN[m]]))},
KEPT=/*kept*/${js(readKept(table.kept))}/*end*/;
var $=function(id){return document.getElementById(id)};
var all=function(q){return Array.prototype.slice.call(document.querySelectorAll(q))};
var make=function(tag,cls,words){var e=document.createElement(tag);if(cls)e.className=cls;if(words!==undefined)e.textContent=words;return e};
var framed=window.parent!==window;
function blank(n){return{n:n,claim:'',guess:'',marks:[],words:''}}
// Notes as kept, from the file or from this device: whatever is not of the shape is dropped.
function read(x){
	if(!x||!Array.isArray(x.players))return null;
	return{at:+x.at||0,now:Math.min(40,Math.max(0,x.now|0)),players:x.players.slice(0,20).map(function(p){p=p||{};
		return{n:String(p.n||'').slice(0,14),claim:String(p.claim||'').slice(0,30),guess:String(p.guess||'').slice(0,30),marks:Array.isArray(p.marks)?p.marks.map(String):[],words:String(p.words||'').slice(0,1500)}})};
}
var mine=null;try{mine=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
var a=read(KEPT),b=read(mine),S=(a&&b?(b.at>a.at?b:a):a||b)||{at:0,now:0,players:SEATS.map(blank)};
function keep(){
	S.at=Date.now();var s=JSON.stringify(S);
	try{localStorage.setItem(KEY,s)}catch(e){}
	if(framed)window.parent.postMessage({grimoire:'sheet-notes',kept:s},'*');
	draw();
}
var short=function(i){return(i%2?'D':'N')+(Math.floor(i/2)+1)};

// ---- the circle ----
var open=-1,ed=$('editor');
function draw(){
	var ring=$('ring'),n=S.players.length;
	ring.textContent='';ring.hidden=!n;$('empty').hidden=!!n;$('key').hidden=!n;
	$('now').textContent=(S.now%2?'Day ':'Night ')+(Math.floor(S.now/2)+1);
	all('#who .card').forEach(function(card){
		var name=card.dataset.name,said=card.querySelector('.said'),by=function(k){return S.players.filter(function(p){return p[k]===name}).map(function(p){return p.n}).join(', ')};
		var c=by('claim'),g=by('guess');
		said.textContent=[c?'Claimed by '+c:'',g?'You think: '+g:''].filter(Boolean).join('. ');said.hidden=!c&&!g;
	});
	if(!n)return;
	// Evenly spaced by the length round an oval, so tokens never crowd at its top and foot.
	var W=ring.clientWidth||340,H=Math.max(380,n*48);ring.style.height=H+'px';ring.className=n>11?'many':'';
	var rx=Math.max(60,W/2-(n>11?36:44)),ry=H/2-36,pts=[],len=0,last=null;
	for(var i=0;i<=720;i++){var t=i/720*2*Math.PI,x=rx*Math.sin(t),y=-ry*Math.cos(t);if(last)len+=Math.sqrt((x-last[0])*(x-last[0])+(y-last[1])*(y-last[1]));pts.push([x,y,len]);last=[x,y]}
	var alive=S.players.filter(function(p){return p.marks.indexOf('dead')<0}).length;
	var mid=make('div','middle');mid.appendChild(make('strong','',n+' players'));mid.appendChild(make('span','',alive+' alive'));ring.appendChild(mid);
	S.players.forEach(function(p,k){
		var j=0;while(j<720&&pts[j][2]<len*k/n)j++;
		var has=function(m){return p.marks.indexOf(m)>=0};
		var tok=make('button',['tok',has('suspect')?'suspect':'',has('trust')?'trust':'',has('dead')?'dead':'',k===YOU?'you':'',k===open?'on':''].join(' '));
		tok.type='button';tok.style.left=(W/2+pts[j][0])+'px';tok.style.top=(H/2+pts[j][1])+'px';
		tok.appendChild(make('b','',p.n));
		if(p.claim)tok.appendChild(make('i','claim',p.claim));
		else if(p.guess)tok.appendChild(make('i','guess','?'+p.guess));
		var signs=MARKS.filter(function(m){return has(m[0])}).map(function(m){return m[2]}).join('')+(p.words?'·':'');
		if(signs)tok.appendChild(make('i','signs',signs));
		tok.onclick=function(){show(k)};
		ring.appendChild(tok);
	});
}
function choose(sel,value){
	sel.textContent='';
	var none=make('option','','-');none.value='';sel.appendChild(none);
	var known=false;
	TEAMS.forEach(function(team){var group=make('optgroup');group.label=team[0];team[1].forEach(function(name){var o=make('option','',name);o.value=name;group.appendChild(o);if(name===value)known=true});sel.appendChild(group)});
	if(value&&!known){var o=make('option','',value);o.value=value;sel.appendChild(o)}
	sel.value=value;
}
function pressed(){var p=S.players[open];all('#marks button').forEach(function(b){b.setAttribute('aria-pressed',p.marks.indexOf(b.dataset.m)>=0)})}
function show(k){
	open=k;var p=S.players[k];ed.hidden=false;disarm();
	$('who-name').textContent=p.n+(k===YOU?' (you)':'');
	choose($('claim'),p.claim);choose($('guess'),p.guess);
	$('words').value=p.words;$('rename').value=p.n;$('stamp').textContent='+ '+short(S.now);
	pressed();draw();
}
function shut(){open=-1;ed.hidden=true;draw()}
MARKS.forEach(function(m){
	var b=make('button','',m[2]+' '+m[1]);b.type='button';b.dataset.m=m[0];
	b.onclick=function(){
		var p=S.players[open],at=p.marks.indexOf(m[0]),other=m[0]==='suspect'?'trust':m[0]==='trust'?'suspect':'';
		if(at>=0)p.marks.splice(at,1);else{p.marks=p.marks.filter(function(x){return x!==other});p.marks.push(m[0])}
		keep();pressed();
	};
	$('marks').appendChild(b);
});
$('claim').onchange=function(){S.players[open].claim=this.value;keep()};
$('guess').onchange=function(){S.players[open].guess=this.value;keep()};
$('words').oninput=function(){S.players[open].words=this.value;keep()};
$('stamp').onclick=function(){
	var w=$('words'),was=w.value.replace(/\\s+$/,'');
	w.value=(was?was+'\\n':'')+short(S.now)+' ';S.players[open].words=w.value;keep();w.focus();
};
$('prev').onclick=function(){show((open+S.players.length-1)%S.players.length)};
$('next').onclick=function(){show((open+1)%S.players.length)};
$('done').onclick=shut;
$('rename').onchange=function(){var v=this.value.trim().slice(0,14);if(v){S.players[open].n=v;keep();show(open)}else this.value=S.players[open].n};
function move(d){var to=(open+d+S.players.length)%S.players.length,p=S.players[open];S.players[open]=S.players[to];S.players[to]=p;if(YOU===open)YOU=to;else if(YOU===to)YOU=open;keep();show(to)}
$('earlier').onclick=function(){move(-1)};
$('later').onclick=function(){move(1)};
// (a second tap does what cannot be undone: a sandboxed page may not ask in a box of its own)
var armed=null;
function disarm(){if(armed){armed.b.textContent=armed.was;armed=null}}
function twice(b,act){b.onclick=function(){if(armed&&armed.b===b){disarm();act()}else{disarm();armed={b:b,was:b.textContent};b.textContent='Tap again to '+b.textContent.toLowerCase()}}}
twice($('remove'),function(){S.players.splice(open,1);if(YOU===open)YOU=-1;else if(YOU>open)YOU--;open=-1;ed.hidden=true;keep()});
twice($('wipe'),function(){S.players=S.players.map(function(p){return blank(p.n)});S.now=0;shut();keep()});
$('back').onclick=function(){if(S.now>0){S.now--;keep()}};
$('on').onclick=function(){S.now++;keep()};
function add(){var v=$('newname').value.trim().slice(0,14);if(!v||S.players.length>=20)return;S.players.push(blank(v));$('newname').value='';keep()}
$('add').onclick=add;
$('newname').onkeydown=function(e){if(e.key==='Enter')add()};
$('copy').onclick=function(){
	var s=JSON.stringify(S).replace(/</g,'\\\\u003c').replace(/\\//g,'\\\\u002f');
	var page=PRISTINE.replace(/\\/\\*kept\\*\\/[\\s\\S]*?\\/\\*end\\*\\//,function(){return'/*kept*'+'/'+s+'/*end*'+'/'});
	var url=URL.createObjectURL(new Blob([page],{type:'text/html'})),a=document.createElement('a');
	a.setAttribute('href',url);a.setAttribute('download',FILE);document.body.appendChild(a);a.click();a.remove();
	setTimeout(function(){URL.revokeObjectURL(url)},1000);
};

// ---- the characters ----
// A tap on a tile reads it in a panel over the foot of the page; the arrows go through the tiles in sight.
var reading=null,reader=$('reader');
function inSight(){return all('#who .card').filter(function(c){return c.offsetParent!==null})}
function look(card){
	if(reading)reading.classList.remove('on');
	reading=card;reader.hidden=!card;reader.classList.remove('hinting');$('tip').setAttribute('aria-expanded','false');
	$('entry').textContent='';
	if(!card)return;
	var copy=card.cloneNode(true);copy.querySelector('.head').tabIndex=-1;
	$('entry').appendChild(copy);card.classList.add('on');reader.scrollTop=0;
	$('tip').disabled=!card.querySelector('.hint');
	$('before').disabled=$('after').disabled=inSight().length<2;
}
function step(d){var seen=inSight();look(seen[(seen.indexOf(reading)+d+seen.length)%seen.length])}
all('#who .head').forEach(function(b){b.onclick=function(){var c=b.parentNode;look(c===reading?null:c)}});
$('shut').onclick=function(){look(null)};
$('before').onclick=function(){step(-1)};
$('after').onclick=function(){step(1)};
$('tip').onclick=function(){this.setAttribute('aria-expanded',reader.classList.toggle('hinting'))};
all('.tabs button').forEach(function(b){b.onclick=function(){
	look(null);
	all('.tabs button').forEach(function(o){o.setAttribute('aria-pressed',o===b)});
	all('.team').forEach(function(t){t.classList.toggle('on',t.dataset.team===b.dataset.team)});
}});
document.onkeydown=function(e){if(e.key==='Escape'){look(null);if(open>=0)shut()}};
function turn(view){
	all('nav [data-view]').forEach(function(o){o.setAttribute('aria-pressed',o.dataset.view===view)});
	all('.view').forEach(function(v){v.classList.toggle('on',v.id===view)});
	if(view!=='circle'){open=-1;ed.hidden=true}
	look(null);
	draw();window.scrollTo(0,0);
}
all('nav [data-view]').forEach(function(b){b.onclick=function(){turn(b.dataset.view)}});
// (while looking for a word, every team is searched, each under its own name)
$('find').oninput=function(){
	var words=this.value.toLowerCase().split(/\\s+/).filter(Boolean),any=false;
	if(words.length&&!$('who').classList.contains('on'))turn('who');
	look(null);
	$('who').classList.toggle('searching',words.length>0);
	all('#who .card').forEach(function(c){var hit=words.every(function(w){return c.dataset.words.indexOf(w)>=0});c.hidden=!hit;any=any||hit});
	all('.team').forEach(function(t){t.hidden=!t.querySelector('.card:not([hidden])')});
	$('none').hidden=any;
};
window.onresize=draw;
turn(S.players.length?'circle':'who');
if(framed){var close=document.getElementById('close');close.hidden=false;close.onclick=function(){window.parent.postMessage('grimoire-sheet-close','*')}}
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
export function openSheet(html: string, closed: () => void = () => {}, keep: (notes: string) => void = () => {}) {
	const frame = document.createElement('iframe');
	frame.setAttribute('sandbox', 'allow-scripts allow-downloads');
	frame.title = 'The script';
	frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:#ece5d4';
	frame.srcdoc = html;
	const heard = (ev: MessageEvent) => {
		if (ev.source !== frame.contentWindow) return;
		// (the frame can keep nothing itself: its notes come out here to be kept)
		if (ev.data?.grimoire === 'sheet-notes' && typeof ev.data.kept === 'string' && ev.data.kept.length < 60000) keep(ev.data.kept);
		if (ev.data !== 'grimoire-sheet-close') return;
		window.removeEventListener('message', heard);
		frame.remove();
		closed();
	};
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
