/**
 * scene.ts - the big moments, staged in letters: dusk, night, dawn, a nomination, a vote counted, a death, the
 * end, or whatever else the whole town is told. Each lasts a second or two over whatever is on the screen; one
 * with something to read stays until it has been read, or until a tap, or Space. No page follows it. For those
 * who ask for less motion it stands still. Nothing is staged that the whole town has not been told.
 */
import type { Announcement } from '../net/protocol.ts';
import { texturaPixels } from '../ui/ascii.ts';
import { LIVE, WAYS } from './deaths.ts';

export type Moment = 'dusk' | 'night' | 'dawn' | 'nominated' | 'count' | 'death' | 'good' | 'evil' | 'word';
export interface Scene { kind: Moment; /** How long it stays once it is all there, ms (Infinity: until it is put away). */ hold?: number; /** It has been seen. */ done?: () => void; words: string; /** A line under them, small. */ line?: string; colour?: string; /** Where it is stamped, and how wide it may be, in pixels: the council's table. */ at?: { x: number; y: number; w: number } }

const LONG: Record<Moment, number> = { dusk: 1500, night: 1500, dawn: 1500, nominated: 1500, count: 1400, death: WAYS[LIVE].long, good: 2800, evil: 2800, word: 1500 };
/** Those that take the whole screen, and the tap that puts them away; the others lie over a town still in use. */
const WHOLE: Moment[] = ['dusk', 'night', 'dawn', 'death', 'good', 'evil', 'word'];
/** How far into a moment everything in it is there, just before it lifts. */
const FULL = 0.76;
/** The skies a day can end or begin with, each from its height down to the horizon: they come round in turn. */
export const SKIES: Record<'dusk' | 'dawn', string[][]> = {
	dusk: [['#2a2440', '#6b3f5c', '#c8694a', '#e8a75a'], ['#1f2a44', '#4b4a6e', '#a86a7c', '#e2a08a'], ['#2c2030', '#6e3038', '#b4502f', '#dd8a3a'], ['#1e2f3c', '#3f6468', '#9a9a6a', '#e0b866'], ['#241f3e', '#51407a', '#93609a', '#d99a9c']],
	dawn: [['#33405e', '#7d7a96', '#d9a08c', '#f2cf92'], ['#3a4a66', '#7f9bb0', '#cfc6a8', '#f0dc9c'], ['#403a5c', '#8a6f96', '#dc9aa0', '#f4c8a4'], ['#2f4650', '#6f928e', '#c2c79a', '#f1e0a6'], ['#3c3448', '#8c5f62', '#d98e62', '#f3c070']]
};
const turns = { dusk: new Date().getDate(), dawn: new Date().getDate() + 2 };
const DENSE = ' .,:;~+=xo*%#@';
const CW = 13, CH = 20;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

let canvas: HTMLCanvasElement | null = null, frame = 0, began = 0, drawn = 0;
let queue: Scene[] = [], freed = 0, spoken: HTMLElement | null = null;
let last: { kind: Moment; at: number } | null = null;

/** Put away whatever is being staged, and what was to follow. */
export function unstage() {
	const were = queue;
	queue = [];
	cancelAnimationFrame(frame);
	frame = 0;
	if (canvas) canvas.hidden = true;
	for (const s of were) s.done?.();
}
/** On with it: this moment lifts, and the next follows. */
function onward() {
	const now = performance.now(), s = queue[0];
	if (!s || !frame || now - began < 250) return;
	if (!s.hold) { next(); return; }
	if (!freed) freed = now;
}
function next() { const s = queue.shift(); cancelAnimationFrame(frame); frame = 0; if (queue.length) begin(); else unstage(); s?.done?.(); }
/** Stage a moment, after any already going. */
export function stage(s: Scene) {
	if (typeof document === 'undefined' || !s.hold && (calm?.matches || document.hidden)) { s.done?.(); return; }
	const now = performance.now();
	// (a dawn is told twice, by the hour and by the announcement)
	if (last && last.kind === s.kind && now - last.at < 4000 && WHOLE.includes(s.kind) && s.kind !== 'death' && s.kind !== 'word') {
		const same = queue.find((q) => q.kind === s.kind);
		if (same) { Object.assign(same, { words: s.words, line: s.line ?? same.line, hold: s.hold ?? same.hold, done: s.done ?? same.done }); return; }
		if (!s.line) return;
	}
	last = { kind: s.kind, at: now };
	if (queue.length > 5) { s.done?.(); return; }
	queue.push(s);
	if (!canvas) {
		canvas = document.createElement('canvas');
		canvas.id = 'town-scene';
		canvas.setAttribute('aria-hidden', 'true');
		canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:60';
		canvas.onclick = onward;
		spoken = document.createElement('div');
		spoken.setAttribute('role', 'status'); spoken.id = 'town-said';
		spoken.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';
		document.body.append(spoken);
		document.body.append(canvas);
		addEventListener('keydown', (e) => {
			if (!frame || !queue[0]) return;
			// (what is to be read is not lost to somebody walking)
			if (!queue[0].hold) { if (queue.length > 1) next(); else unstage(); return; }
			if ([' ', 'Enter', 'Escape'].includes(e.key) && !WHOLE.includes(queue[0].kind)) freed ||= performance.now();
			else if ([' ', 'Enter', 'Escape'].includes(e.key) && WHOLE.includes(queue[0].kind)) { e.preventDefault(); e.stopImmediatePropagation(); onward(); }
		}, true);
		addEventListener('pointerdown', () => { if (frame && queue[0] && !WHOLE.includes(queue[0].kind)) freed ||= performance.now(); }, true);
	}
	if (!frame) begin();
}
/** What an announcement to the whole town is worth staging as. */
export function stageAnnouncement(items: Announcement[], ink: (n: number) => string | undefined, o: { /** Until it is put away: whoever reads it out needs it before them. */ stay?: boolean; done?: () => void } = {}) {
	const made: Scene[] = [], add = (s: Scene, read = '') => { made.push({ ...s, line: read || s.line, hold: read || s.hold ? (o.stay && WHOLE.includes(s.kind) ? Infinity : 1500 + 48 * (s.words.length + read.length)) : undefined }); };
	const end = items.find((a) => / wins$/.test(a.title));
	const day = items.find((a) => /^Day \d+ dawns$/.test(a.title));
	if (day) add({ kind: 'dawn', words: day.title.replace(' dawns', '') }, day.big?.length ? '' : day.lines.join(' '));
	for (const a of items) {
		const votes = /^(\d+) votes? for (.+)$/.exec(a.title);
		if (votes) add({ kind: 'count', words: votes[1] }, `for ${votes[2]}${a.lines.length ? '. ' + a.lines.join(' ') : ''}`);
		else if (a !== end && a.big?.length) add({ kind: 'death', words: a.big.map((b) => b.text).join('\n'), colour: ink(a.big[0].ink) }, a.lines.join(' ') || a.title);
		else if (a !== end && a !== day) add({ kind: 'word', words: a.title }, a.lines.join(' '));
	}
	if (end) add({ kind: /^Good/.test(end.title) ? 'good' : 'evil', words: end.title }, end.lines.join(' '));
	if (!made.length) { o.done?.(); return; }
	made[made.length - 1].done = o.done;
	made.forEach(stage);
}

function begin() {
	const s = queue[0];
	if (!s || !canvas) { unstage(); return; }
	if (s.kind === 'dusk' || s.kind === 'dawn') turns[s.kind]++;
	const k = Math.min(2, devicePixelRatio || 1);
	canvas.width = Math.round(innerWidth * k); canvas.height = Math.round(innerHeight * k);
	canvas.getContext('2d')!.setTransform(k, 0, 0, k, 0, 0);
	canvas.hidden = false;
	canvas.style.pointerEvents = WHOLE.includes(s.kind) ? 'auto' : 'none';
	began = 0; drawn = 0; freed = 0;
	if (spoken) spoken.textContent = [s.words.replace(/\n/g, ', '), s.line].filter(Boolean).join('. ');
	const tick = (now: number) => {
		// (one that waited while nobody was looking begins when they do)
		began ||= now;
		const L = LONG[s.kind], full = FULL * L, past = now - began;
		if (s.hold && !freed && past >= full + s.hold) freed = now;
		// (put away before it was all there, it goes at once)
		const t = freed ? FULL + (now - freed) / L : !s.hold ? past / L : Math.min(FULL, calm?.matches ? FULL : past / L);
		if (t >= 1 || (freed && calm?.matches)) { next(); return; }
		frame = requestAnimationFrame(tick);
		// (thirty a second: letters need no more, and the town beneath has its own work)
		if (now - drawn < 31) return;
		drawn = now;
		draw(canvas!.getContext('2d')!, s, Math.max(0, t), innerWidth, innerHeight);
	};
	frame = requestAnimationFrame(tick);
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
/** The same speck of chance for the same square. */
const speck = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

/** The page of letters: `thick` says how dense each square is, 0 to 1; each row is written in one go. */
function letters(g: CanvasRenderingContext2D, W: number, H: number, ink: string, thick: (x: number, y: number) => number) {
	const cols = Math.ceil(W / CW), rows = Math.ceil(H / CH);
	g.font = `700 ${CH * 0.86}px ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace`;
	g.textBaseline = 'top'; g.textAlign = 'left';
	const step = g.measureText('M').width || CW;
	g.fillStyle = ink;
	const n = Math.ceil(W / step);
	for (let y = 0; y < rows; y++) {
		let row = '';
		for (let i = 0; i < n; i++) {
			const x = i * step / CW;
			row += DENSE[Math.floor(clamp(thick(x / cols, y / rows) + (speck(i, y) - 0.5) * 0.22) * (DENSE.length - 1))];
		}
		if (row.trim()) g.fillText(row, 0, y * CH);
	}
}
/** Words in the book's great letters, their middle at (x, y), no wider than `w`; gives the box they fill. */
function great(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, ink: string, cap: string, most = 6, grow = 1): { x: number; y: number; w: number; h: number; u: number } {
	const px = texturaPixels(text, 0);
	if (!px) {
		g.font = `700 ${Math.min(44, w / Math.max(4, text.length) * 1.6) * grow}px "Grimoire Title","Grimoire Sans",Georgia,serif`;
		g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(text, x, y);
		const wide = Math.min(w, g.measureText(text).width);
		return { x: x - wide / 2, y: y - 22, w: wide, h: 44, u: 3 };
	}
	const u = Math.max(1, Math.min(most, Math.floor(w / px.w))) * grow, x0 = Math.round(x - px.w * u / 2), y0 = Math.round(y - 6 * u);
	px.at.forEach((r, j) => r.forEach((p, i) => { if (p) { g.fillStyle = p === 1 ? cap : ink; g.fillRect(x0 + i * u, y0 + j * u, Math.ceil(u), Math.ceil(u)); } }));
	return { x: x0, y: y0, w: px.w * u, h: 12 * u, u };
}
function small(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, ink: string) {
	g.font = '700 17px "Grimoire Sans",Recursive,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
	const out: string[] = ['']; for (const word of text.split(' ')) { const t = (out[out.length - 1] + ' ' + word).trim(); if (g.measureText(t).width > w && out[out.length - 1]) out.push(word); else out[out.length - 1] = t; }
	out.slice(0, 4).forEach((l, i) => g.fillText(l, x, y + i * 24));
}

const SAID = '700 24px "Grimoire Sans",Recursive,system-ui,sans-serif';
function lines(g: CanvasRenderingContext2D, text: string, w: number): { t: string; w: number }[] {
	g.font = SAID;
	const out = ['']; for (const word of text.split(' ')) { const t = (out[out.length - 1] + ' ' + word).trim(); if (g.measureText(t).width > w && out[out.length - 1]) out.push(word); else out[out.length - 1] = t; }
	return out.map((t) => ({ t, w: g.measureText(t).width }));
}
/** What happened, in plain words large enough to read across a table. */
function say(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number) {
	const all = lines(g, text, w - 40);
	g.font = SAID; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff3dc';
	all.forEach((l, i) => g.fillText(l.t, x, y + i * 32));
}
/** How to go on, once there is nothing more to come. */
function more(g: CanvasRenderingContext2D, s: Scene, t: number, x: number, H: number) {
	if (!s.hold || t < FULL) return;
	g.globalAlpha = 0.75 * clamp((1 - t) / 0.22);
	small(g, matchMedia('(pointer:fine)').matches ? 'Click, or press Space' : 'Tap to go on', x, H - 122, 400, '#cbb98f');
}

function draw(g: CanvasRenderingContext2D, s: Scene, t: number, W: number, H: number) {
	g.clearRect(0, 0, W, H);
	// Everything lifts at the end, onto what is beneath.
	const lift = clamp((1 - t) / 0.22), come = clamp(t / 0.12), show = Math.min(come, lift), cx = W / 2, cy = H * 0.42, wide = Math.min(W - 48, 760);
	const dark = (a: number, c = '12,9,8') => { g.globalAlpha = 1; g.fillStyle = `rgba(${c},${a})`; g.fillRect(0, 0, W, H); };
	const most = s.kind === 'dusk' || s.kind === 'dawn' || s.kind === 'night' || s.kind === 'word' ? (W < 700 ? 3 : 5) : W < 700 ? 5 : 8;
	switch (s.kind) {
		case 'dusk': case 'dawn': {
			// The sky of that evening or morning passes over the town, which shows through it: down as the light goes, up as it comes.
			const sky = SKIES[s.kind][turns[s.kind] % SKIES[s.kind].length], dawn = s.kind === 'dawn', a = Math.sin(Math.PI * clamp(t * 1.02)) ** 0.7, go = ease(t / 0.9);
			dark(0.2 * a, '14,10,16');
			const from = (dawn ? 0.45 - go * 0.45 : go * 0.4 - 0.4) * H, wash = g.createLinearGradient(0, from, 0, from + H * 1.05);
			sky.forEach((c, k) => wash.addColorStop(k / (sky.length - 1), c));
			g.globalAlpha = a * 0.36; g.fillStyle = wash; g.fillRect(0, 0, W, H);
			g.globalAlpha = a * 0.22;
			const line = dawn ? 1 - go * 0.55 : 0.35 + go * 0.5;
			letters(g, W, H, sky[3], (_x, y) => clamp(1 - Math.abs(y - line) * 9) * 0.55);
			break;
		}
		case 'night': {
			// It closes in from the edges, softly; the middle stays as it is.
			const reach = 1.3 - ease(t / 0.6) * 0.75, a = Math.sin(Math.PI * clamp(t * 1.02)) ** 0.7;
			dark(0.42 * a, '9,12,24');
			g.globalAlpha = a * 0.4;
			letters(g, W, H, '#4d6390', (x, y) => clamp((Math.hypot((x - 0.5) * 0.9, (y - 0.42) * (H / W) * 0.62) * 2 - reach) * 1.4) * 0.6);
			break;
		}
		case 'death': dark(0.88 * show); break;
		case 'word': dark(0.62 * show); break;
		case 'good': case 'evil': {
			// Rays from the middle, in the winners' ink.
			dark(0.92 * Math.min(1, clamp(t / 0.1), lift));
			g.globalAlpha = lift;
			const spin = t * 0.9, out = ease(t / 0.5) * 1.5;
			letters(g, W, H, s.kind === 'good' ? '#4d79b8' : '#a8392c', (x, y) => { const dx = x - 0.5, dy = (y - 0.42) * H / W, r = Math.hypot(dx, dy); return r > out || r < 0.2 ? 0 : clamp(Math.sin(Math.atan2(dy, dx) * 9 + spin) * 1.4) * 0.8 * clamp((out - r) * 3); });
			break;
		}
	}
	g.globalAlpha = show;
	if (s.kind === 'death') {
		WAYS[LIVE].draw(g, { names: s.words.split('\n').slice(0, 4), t, show, W, H, wide, most, colour: s.colour });
		if (s.line) { g.globalAlpha = Math.min(clamp((t - 0.45) / 0.2), lift); say(g, s.line, cx, Math.min(H - 90, H * 0.74), wide); }
		more(g, s, t, cx, H);
		return;
	}
	if (s.kind === 'nominated' || s.kind === 'count') {
		// Stamped down on the table: a paper slip, then the word pressed into it.
		const at = s.at ?? { x: cx, y: cy, w: Math.min(W - 80, 320) }, hit = 1 + 0.7 * (1 - ease(t / 0.14)), w = Math.max(120, at.w), px = texturaPixels(s.words, 0), u = Math.max(1, Math.min(s.kind === 'count' ? 7 : 4, Math.floor((w - 28) / (px?.w ?? 60))));
		const h = 12 * u + (s.line ? 58 : 34), x = Math.round(at.x - w / 2), y = Math.round(at.y - h / 2);
		g.fillStyle = '#ece5d4'; g.fillRect(x, y, w, h);
		g.strokeStyle = '#a8883f'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
		great(g, s.words, at.x, y + 16 + 6 * u, w - 28, '#a8392c', '#742018', u, hit);
		if (s.line) small(g, s.line, at.x, y + h - 22, w - 20, '#241c17');
		// The blow: letters thrown out from under it.
		const r = ease(t / 0.35), fade = 1 - clamp(t / 0.4);
		if (fade > 0) { g.globalAlpha = fade; g.fillStyle = '#e8be60'; g.font = '700 16px ui-monospace,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; g.fillText('*+x'[k % 3], at.x + Math.cos(a) * (w / 2 + 8 + r * 34), at.y + Math.sin(a) * (h / 2 + 6 + r * 30)); } }
		return;
	}
	const inks: Record<string, [string, string]> = { dusk: ['#f6d9a8', '#f0905a'], night: ['#dfe6f5', '#e8be60'], dawn: ['#fff3cf', '#f0905a'], good: ['#dbe8ff', '#8db4ee'], evil: ['#ffe0d6', '#ef6a54'], word: ['#f6ead0', '#ef8a76'] };
	const [ink, cap] = inks[s.kind];
	// (a dark ground just behind the words, for the letters round them)
	const b = { w: Math.min(wide, (texturaPixels(s.words, 0)?.w ?? 60) * most) };
	const quiet = s.kind === 'dusk' || s.kind === 'dawn' || s.kind === 'night';
	// (what is to be read under it widens the ground, and is as many lines as it needs)
	const said = s.line ? lines(g, s.line, wide - 40) : [], gw = Math.max(b.w, ...said.map((l) => l.w)) + 56, gh = 12 * most + 28 + (said.length ? said.length * 32 + 22 : 0);
	g.fillStyle = `rgba(12,9,8,${quiet ? (s.line ? 0.8 : 0.62) : 0.93})`; g.fillRect(cx - gw / 2, cy - 6 * most - 14, gw, gh);
	if (s.line) { g.strokeStyle = '#a8883f'; g.lineWidth = 2; g.strokeRect(cx - gw / 2 + 5, cy - 6 * most - 9, gw - 10, gh - 10); }
	great(g, s.words, cx, cy, wide, ink, cap, most);
	if (s.line) say(g, s.line, cx, cy + 6 * most + 32, wide);
	more(g, s, t, cx, H);
}
(globalThis as { __stage?: unknown }).__stage = { stage, unstage, turns };
/** Whether a moment has the whole screen now: what lies under it need not say the same. */
export const staging = () => frame > 0 && !!queue[0] && WHOLE.includes(queue[0].kind);
