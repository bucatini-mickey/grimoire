/**
 * The vote's clock: a rose window in letters, a pane for each seat. Its hand goes round from the accused, seat by seat;
 * each vote is taken as it comes to it, and a hand that is up lights that player's pane in their own colour. Drawn the
 * same on the village's table, the Storyteller's circle and the players' own.
 */
import { FACE_FAMILY } from './typeface.ts';

/** Black letter for the count: its figures and the word "of", and no more (art/fonts). */
declare const __FACE_COUNT__: string | null | undefined;
const COUNT = typeof __FACE_COUNT__ === 'string' ? __FACE_COUNT__ : '';

export interface VoteHand {
	/** The seat it is at, or on its way to: its place among the seats drawn; -1 when all are counted. */ to: number;
	/** The leg: another key, another movement. */ key: string;
	/** How long it takes to get there; null while it stands still. */ ms: number | null;
	/** The places whose hands were up as it passed, and how many it takes. */ up: number[]; need: number;
	/** Each seat's own colour. */ dyes: string[];
	/** No count yet: the same window stands open in the middle, for the words of the moment. */ idle?: boolean;
}
/** The window before a count: every pane dark, no hand. */
export const idleHand = (n: number): VoteHand => ({ to: -1, key: 'idle', ms: null, up: [], need: 0, dyes: Array.from({ length: n }, () => '#c4964a'), idle: true });

/** One name for each movement of the hand, the same on every screen. */
export const handKey = (v: { nominee: number; at: number | null; legMs?: number | null }) => [v.nominee, v.at, v.legMs ?? 'still'].join(':');

export const HAND_STYLES = `${COUNT ? `@font-face{font-family:"Grimoire Count";src:url("data:font/woff2;base64,${COUNT}") format("woff2")}` : ''}
.voteglass{position:absolute;pointer-events:none;z-index:0}
.glazed>.middle{opacity:0}
.glazed.idle>.middle{opacity:1;z-index:1;top:var(--hy)!important;width:calc(var(--hub)*1.72)!important;max-width:none!important}
.glazed.idle>.middle,.glazed.idle>.middle *{color:#f3ead6!important}
.glazed.idle>.middle b{font-size:clamp(14px,calc(var(--hub)*.34),34px)!important;line-height:1.05}
.glazed.idle>.middle strong,.glazed.idle>.middle b[data-timer]{display:block;font-size:clamp(13px,calc(var(--hub)*.27),26px)!important;color:#e8be60!important}
.glazed.idle>.middle .small{font-size:clamp(11.5px,calc(var(--hub)*.15),16px)!important;line-height:1.2}
.glazed.idle.tight>.middle .small{display:none}
.glazed>.seat{z-index:1}
`;

const TURN = 2 * Math.PI;
const turned = (a: number) => ((a % TURN) + TURN) % TURN;
/** Where the next leg ends, going on clockwise from `from` (or, standing still, the short way). */
export function onward(from: number, to: number, clockwise: boolean): number {
	let d = turned(to - from);
	if (d > TURN - 0.02 || (!clockwise && d > Math.PI)) d -= TURN;
	return from + d;
}

/**
 * Where the hand goes in the pane whose middle is `mid`: over all of it to its far edge, where the vote is taken. Standing
 * still it stays where it was stopped in the pane, or, come from elsewhere, points at the middle.
 */
export function goal(from: number, mid: number, half: number, moving: boolean): number {
	if (moving) return onward(from, mid + half, true);
	const off = turned(from - mid + Math.PI) - Math.PI;
	return Math.abs(off) <= half + 0.01 ? from : onward(from, mid, false);
}

export type Box = [left: number, top: number, right: number, bottom: number];
/** The largest round window that touches none of `boxes`, its middle on x = cx and within `slip` of cy. */
export function roomFor(boxes: Box[], cx: number, cy: number, most: number, slip = 44): { y: number; r: number } {
	let best = { y: cy, r: 0 };
	for (let k = 0; k <= slip; k += 2) for (const y of k ? [cy - k, cy + k] : [cy]) {
		const r = Math.min(most, ...boxes.map(([l, t, rt, b]) => Math.hypot(Math.max(l - cx, 0, cx - rt), Math.max(t - y, 0, y - b))));
		if (r > best.r + 0.5) best = { y, r };
	}
	return best;
}
/** The panes are all of a width; the first is turned so that they lie as near as can be to the seats they stand for. */
export function firstPane(seats: [number, number][], cx: number, cy: number): number {
	let x = 0, y = 0;
	seats.forEach(([sx, sy], i) => { const a = Math.atan2(sx - cx, cy - sy) - i * TURN / seats.length; x += Math.cos(a); y += Math.sin(a); });
	return Math.atan2(y, x);
}

type Cell = [x: number, y: number, ch: string];
const SW = 6, SH = 10, FONT = `${FACE_FAMILY},ui-monospace,Menlo,Consolas,monospace`;
let shapes: { ch: string; m: Float32Array }[] | null = null;
/** The letters lines are made of, each as how much of every part of its square it covers. */
const letters = () => shapes ??= [..."|/\\-_'.,"].map((ch) => {
	const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, m = new Float32Array(SW * SH);
	c.width = SW * 4; c.height = SH * 4;
	g.font = `600 ${SH * 3.9}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, SW * 2, SH * 2 + 1);
	const d = g.getImageData(0, 0, SW * 4, SH * 4).data;
	for (let y = 0; y < SH * 4; y++) for (let x = 0; x < SW * 4; x++) m[(y >> 2) * SW + (x >> 2)] += d[(y * SW * 4 + x) * 4 + 3] / 255 / 16;
	return { ch, m };
});

/** One window's leading and squares: worked once for its size and its number of panes. */
class Pane {
	r: number; n: number; first: number; hub: number; cw: number; ch: number; cols: number; rows: number; lead: Cell[];
	/** Each square inside: where it is, how far out, whose pane. */
	glass: { x: number; y: number; out: number; of: number }[] = [];
	private pad = document.createElement('canvas'); private q: CanvasRenderingContext2D;
	constructor(r: number, n: number, first: number, open = false) {
		this.r = r; this.n = n; this.first = first; this.hub = open ? r * 0.64 : Math.max(17, Math.min(44, r * 0.27));
		this.cw = Math.max(4.5, Math.min(7.4, r * 0.048)); this.ch = this.cw * 1.72;
		this.cols = Math.ceil(2 * r / this.cw) | 1; this.rows = Math.ceil(2 * r / this.ch) | 1;
		this.pad.width = this.cols * SW; this.pad.height = this.rows * SH; this.q = this.pad.getContext('2d', { willReadFrequently: true })!;
		for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
			const [a, b] = this.at(x, y), out = Math.hypot(a, b);
			if (out < r - this.cw * 1.6 && out > this.hub) this.glass.push({ x, y, out, of: Math.floor(turned(Math.atan2(a, -b) - first + TURN / n / 2) / (TURN / n)) % n });
		}
		const w = this.cw * 0.36, half = TURN / n / 2, foot = r * (open ? 0.74 : 0.66), wide = foot * Math.sin(half);
		this.lead = this.cover((q) => {
			const ring = (rr: number, thick: number) => { q.lineWidth = thick; q.beginPath(); q.arc(0, 0, rr, 0, TURN); q.stroke(); };
			ring(r - this.cw * 0.6, w * 1.4); ring(this.hub, w);
			for (let i = 0; i < n; i++) {
				q.save(); q.lineWidth = w; q.rotate(first + i * TURN / n);
				// (many at the table, and the panes are too narrow for an arch in each)
				if (wide > this.cw * 2.4) { q.beginPath(); for (const s of [-1, 1]) { q.moveTo(s * wide, -foot * Math.cos(half)); q.quadraticCurveTo(s * wide * 0.86, -r * 0.82, 0, -r * 0.94); } q.stroke(); }
				q.rotate(half); q.beginPath(); q.moveTo(0, -this.hub); q.lineTo(0, -r); q.stroke(); q.restore();
			}
		}, false);
	}
	at(x: number, y: number): [number, number] { return [(x - (this.cols - 1) / 2) * this.cw, (y - (this.rows - 1) / 2) * this.ch]; }
	/** What is drawn, in letters: a line in those shaped most like it, the hand in heavier ones the more of a square it fills. */
	private cover(paint: (q: CanvasRenderingContext2D) => void, solid: boolean): Cell[] {
		const { q, pad, cols, rows } = this, out: Cell[] = [], v = new Float32Array(SW * SH);
		q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, pad.width, pad.height);
		q.setTransform(SW / this.cw, 0, 0, SH / this.ch, pad.width / 2, pad.height / 2); q.strokeStyle = q.fillStyle = '#000'; paint(q);
		const d = q.getImageData(0, 0, pad.width, pad.height).data;
		for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
			let sum = 0;
			for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) sum += v[j * SW + i] = d[((y * SH + j) * pad.width + x * SW + i) * 4 + 3] / 255;
			if (sum < (solid ? 5 : 2.4)) continue;
			if (solid) { const k = sum / (SW * SH); out.push([x, y, k > 0.62 ? '#' : k > 0.36 ? '*' : k > 0.2 ? '+' : ':']); continue; }
			let best = '', off = Infinity;
			for (const l of letters()) { let e = 0; for (let i = 0; i < v.length; i++) e += (v[i] - l.m[i]) ** 2; if (e < off) { off = e; best = l.ch; } }
			out.push([x, y, best]);
		}
		return out;
	}
	hand(a: number): Cell[] {
		const L = this.r - this.cw * 2, w = this.cw * 0.9, tip = this.r * 0.25;
		return this.cover((q) => {
			q.rotate(a); q.fillRect(-w / 2, -L + tip - 2, w, L - tip - this.hub + 4);
			q.beginPath(); q.moveTo(0, -L); q.lineTo(tip * 0.44, -L + tip); q.lineTo(-tip * 0.44, -L + tip); q.fill();
		}, true);
	}
}

const rgb = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => { const y = rgb(b); return '#' + rgb(a).map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, '0')).join(''); };
/** Dark behind the glass whatever the page is, so that the panes shine. */
const P = { face: '#17120d', line: '#c4964a', dim: '#4b3a20', red: '#ec6a53', ink: '#f3ead6' };
/** A seat's colour as light through glass: a book page's inks are too dark for it, and are lit. */
const shown = (c: string) => { const [r, g, b] = rgb(c), top = Math.max(r, g, b, 1), up = Math.max(1, 214 / top), v = [r, g, b].map((x) => Math.round(x * up)), l = (0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]) / 255; return mix('#' + v.map((x) => x.toString(16).padStart(2, '0')).join(''), '#fff0c0', Math.max(0, (0.45 - l) * 0.9)); };

interface Glass {
	canvas: HTMLCanvasElement; hand: VoteHand; pane: Pane | null; fit: string; /** Where its middle is, and how far it reaches. */ sits: { y: number; R: number };
	/** The hand's leg: from one way to another, since when, for how long. */ a0: number; a1: number; at: number; ms: number;
	/** When each lit pane was lit. */ lit: Map<number, number>; raf: number; drawn: number;
}
const glasses = new Map<string, Glass>();
/** Whether a circle has its window up (the smallest have no room for one, and keep their words). */
export const glazed = (where: string) => !!glasses.get(where)?.pane;
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

function draw(w: Glass, now: number) {
	const p = w.pane!, g = w.canvas.getContext('2d')!, k = w.canvas.width / (2 * p.r), calm = still();
	g.setTransform(k, 0, 0, k, w.canvas.width / 2, w.canvas.height / 2);
	g.clearRect(-p.r, -p.r, 2 * p.r, 2 * p.r);
	g.beginPath(); g.arc(0, 0, p.r, 0, TURN); g.fillStyle = P.face; g.fill();
	const field = new Map<number, [string, string]>(), put = (x: number, y: number, ch: string, ink: string) => field.set(y * p.cols + x, [ch, ink]);
	const dyes = w.hand.dyes.map((c) => shown(c));
	for (const { x, y, out, of } of p.glass) {
		const since = w.lit.get(of);
		if (since === undefined) { if ((x + y * 2) % 4 === 0) put(x, y, '.', P.dim); continue; }
		// (the light comes in from the middle, then the glass shimmers a little)
		const t = calm ? 9 : (now - since) / 1000, lit = Math.max(0, Math.min(1, (t * 1.6 * p.r - (out - p.hub)) / (p.r * 0.4)));
		put(x, y, ':+*#*+'[(x * 3 + y * 5) % 6], mix(P.dim, t < 0.7 ? mix(dyes[of], '#fff0c0', 0.6 * (1 - t / 0.7)) : dyes[of], lit * (calm ? 0.95 : 0.8 + 0.2 * Math.sin(now / 450 + x * 0.7 + y * 1.1))));
	}
	for (const [x, y, ch] of p.lead) put(x, y, ch, P.line);
	if (w.hand.to >= 0) for (const [x, y, ch] of p.hand(calm ? p.first + w.hand.to * TURN / p.n : w.a0 + (w.a1 - w.a0) * Math.min(1, (now - w.at) / w.ms))) put(x, y, ch, P.red);
	g.font = `700 ${p.ch * 0.98}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
	let ink = '';
	for (const [i, [ch, c]] of field) { const [x, y] = p.at(i % p.cols, Math.floor(i / p.cols)); if (Math.hypot(x, y) < p.hub - 1) continue; if (c !== ink) g.fillStyle = ink = c; g.fillText(ch, x, y); }
	if (w.hand.idle) return;
	const both = p.hub >= 19, black = `"Grimoire Count",${FONT}`;
	/** Lettered `size` high and no wider than it may be, its middle at y. */
	const say = (text: string, size: number, wide: number, y: number) => {
		g.font = `${size}px ${black}`; g.textBaseline = 'alphabetic';
		const m = g.measureText(text), s = Math.min(size, size * wide / m.width);
		g.font = `${s}px ${black}`; g.fillText(text, 0, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 * s / size);
	};
	g.fillStyle = P.ink;
	say(String(w.hand.up.length), p.hub * (both ? 1.3 : 1.5), p.hub * 1.5, both ? -p.hub * 0.2 : 0);
	if (both) say('of ' + w.hand.need, Math.max(12.5, p.hub * 0.52), p.hub * 1.5, p.hub * 0.56);
}
function turn(w: Glass) {
	cancelAnimationFrame(w.raf);
	const step = (now: number) => {
		if (!w.pane || !w.canvas.isConnected) return;
		if (now - w.drawn >= (now - w.at < w.ms ? 38 : 110)) { w.drawn = now; draw(w, now); }
		if (!still()) w.raf = requestAnimationFrame(step);
	};
	w.drawn = 0; step(performance.now());
}

/** Everything standing round the circle, as it lies: each face, and the name under it with a line to spare. */
function standing(ring: HTMLElement): Box[] {
	return [...ring.querySelectorAll<HTMLElement>(':scope>.seat')].flatMap((s) => {
		const m = new DOMMatrix(getComputedStyle(s).transform), f = s.querySelector<HTMLElement>('.dressed') ?? s.querySelector<HTMLElement>('.frame')!, claim = ring.classList.contains('n-tap') ? null : s.querySelector<HTMLElement>(':scope>.tray') ?? s.querySelector<HTMLElement>('.says'), n = s.querySelector<HTMLElement>('.name')!;
		const x = s.offsetLeft + m.e, y = s.offsetTop + m.f, wide = n.offsetWidth / 2 + 5, mid = x + n.offsetLeft + n.offsetWidth / 2;
		return [[x + f.offsetLeft - 7, y + f.offsetTop - 7, x + f.offsetLeft + f.offsetWidth + 7, y + f.offsetTop + f.offsetHeight + 5], [mid - wide, y + n.offsetTop, mid + wide, y + (claim?.offsetHeight ? claim.offsetTop + claim.offsetHeight + 3 : n.offsetTop + n.offsetHeight + 8)]] as Box[];
	});
}

/**
 * Lay it in a circle whose middle is (cx, cy); `seats` are where the faces stand. `where`: which circle, so that a
 * redraw goes on from where it was.
 */
export function layHand(where: string, ring: HTMLElement, cx: number, cy: number, seats: [number, number][], hand: VoteHand | null) {
	let w = glasses.get(where);
	if (!hand || !seats.length) { if (w) { w.canvas.remove(); cancelAnimationFrame(w.raf); glasses.delete(where); } ring.classList.remove('glazed', 'idle', 'tight'); return; }
	const now = performance.now(), first = firstPane(seats, cx, cy), half = TURN / seats.length / 2, way = (i: number) => first + i * 2 * half;
	if (!w) {
		// (a canvas does not wait for its lettering: it is drawn again once that is ready)
		if (COUNT) document.fonts?.load('40px "Grimoire Count"', '0').then(() => { const g = glasses.get(where); if (g?.pane) turn(g); }, () => {});
		const canvas = document.createElement('canvas'), from = way(Math.max(0, hand.to)) - (hand.ms === null ? 0 : half);
		canvas.className = 'voteglass'; canvas.setAttribute('aria-hidden', 'true');
		w = { canvas, hand: { ...hand, key: '' }, pane: null, fit: '', sits: { y: cy, R: 0 }, a0: from, a1: from, at: now, ms: 1, lit: new Map(hand.up.map((i) => [i, now - 9000])), raf: 0, drawn: 0 };
		glasses.set(where, w);
	}
	if (w.hand.key !== hand.key && hand.to >= 0) {
		const a = w.a0 + (w.a1 - w.a0) * Math.min(1, (now - w.at) / w.ms);
		w.a0 = a; w.a1 = goal(a, way(hand.to), half, hand.ms !== null); w.at = now; w.ms = hand.ms ?? 240;
	}
	for (const i of [...w.lit.keys()]) if (!hand.up.includes(i)) w.lit.delete(i);
	for (const i of hand.up) if (!w.lit.has(i)) w.lit.set(i, now);
	w.hand = hand;
	const glass = w, fit = JSON.stringify([!!hand.idle, ring.className.match(/n-\w+/)?.[0], cx, cy, seats.map((q) => q.map(Math.round))]);
	const set = () => {
		if (glasses.get(where) !== glass || !ring.isConnected) return;
		if (glass.fit !== fit) {
			const { y, r } = roomFor(standing(ring), cx, cy, ring.classList.contains('roomy') ? 230 : 170), R = Math.floor(r) - 2, k = Math.min(3, Math.max(1, devicePixelRatio || 1));
			glass.fit = fit; glass.pane = R >= 46 ? new Pane(R, seats.length, first, hand.idle) : null;
			glass.sits = { y, R };
			glass.canvas.width = glass.canvas.height = Math.round(2 * R * k);
			Object.assign(glass.canvas.style, { width: 2 * R + 'px', height: 2 * R + 'px', left: cx - R + 'px', top: y - R + 'px' });
		}
		// (a page made again is a new circle, though it is the same size: it is told each time)
		const { y, R } = glass.sits;
		ring.style.setProperty('--hy', y + 'px'); ring.style.setProperty('--hub', R * 0.64 + 'px'); ring.classList.toggle('tight', R < 92);
		ring.classList.toggle('glazed', !!glass.pane); ring.classList.toggle('idle', !!glass.pane && !!hand.idle);
		if (!glass.pane) { glass.canvas.remove(); return; }
		if (glass.canvas.parentNode !== ring) ring.prepend(glass.canvas);
		turn(glass);
	};
	// (a page's circle is laid before it is put on the page: it can be measured once it is)
	if (ring.isConnected) set(); else queueMicrotask(set);
}
