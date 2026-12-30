/**
 * letterface.ts - a player in letters, drawn large enough to read: the head and shoulders of the camera frames
 * (their hair, shirt and face from faces.ts and rig.ts, each part in a tone of its own on a filled ground) and
 * the token who walks the map (the figure they chose, on a plate of their colour). It draws on a canvas with
 * the terminal's own glyphs, so it belongs with the town in letters around it.
 */
import { drawHat, DYE, DYES, FORMS, type Form, type Hat, type Way } from './forms.ts';
import { drawBlocky } from './blocky.ts';
import { decodeStyle, NEUTRAL } from '../avatar/rig.ts';
import type { Rig } from '../avatar/rig.ts';
import { blockFace } from './blockface.ts';
import type { Block } from './blockface.ts';
import { onCamera, type Look, secondOf } from './avatar.ts';
import { SIL } from './silhouette.ts';
import type { FaceAt } from './silhouette.ts';

const DARK = '#15100d', LIGHT = '#fff7e5';
const MONO = '"Recursive Mono","Recursive Mono Casual",ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace';
const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
/** A colour mixed towards another, `k` of the way. */
export const mix = (a: string, b: string, k: number) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

export interface Who { look?: Look; colour: string; dead?: boolean; st?: boolean; /** Their letter, worn as a nose by those who chose no other. */ letter?: string; /** Drawn dark on a square of their colour: the second half of the seats. */ plated?: boolean }
/** What to draw in someone's square: their face over all of it, or (with `frame`) their outline in letters, wearing it. */
export interface FaceDraw { who: Who; rig?: Rig | null; /** Their outline (silhouette.ts), and where in it the face goes. */ frame?: string; at?: FaceAt }

const hueOf = (w: Who) => (w.dead ? '#8b8f94' : w.colour);
/** Draw their face, or their outline, over the whole of a canvas `S` pixels square. */
export function drawFace(g: CanvasRenderingContext2D, S: number, d: FaceDraw) {
	g.textAlign = 'center'; g.textBaseline = 'middle';
	if (d.frame && d.at) drawShape(g, S, d, d.frame, d.at); else drawWhole(g, S, d);
	if (d.who.plated && !d.who.st) band(g, S, d.who);
}

/** The second colour of a colour's second wearer (there are eight colours, and fifteen seats): gold, or blue for those already golden or pale. */
export function trimOf(colour: string): string {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
	return r > 150 && g > 120 && g > b * 0.9 ? '#3f7fe0' : '#f2c14a';
}
/** It is worn as a plain band across the foot of their picture. */
function band(g: CanvasRenderingContext2D, S: number, who: Who) {
	const c = S / 16, high = Math.max(3, Math.round(1.7 * c)), line = Math.max(1, Math.round(c * 0.4));
	g.fillStyle = DARK; g.fillRect(0, S - high - line, S, line);
	g.fillStyle = trimOf(who.colour); g.fillRect(0, S - high, S, high);
}
/** Paint blocks of the grid `c` pixels a square, from (0, 0). */
function lay(g: CanvasRenderingContext2D, blocks: Block[], c: number, ink: Record<Block['of'], string>) {
	for (const b of blocks) { const x = Math.round(b.x * c), y = Math.round(b.y * c); g.fillStyle = ink[b.of]; g.fillRect(x, y, Math.round((b.x + b.w) * c) - x, Math.round((b.y + b.h) * c) - y); }
}
const INK = '#15100d', TONGUE = '#b8402f';

/** Face mode: the square is the face, in blocks (blockface.ts). */
function drawWhole(g: CanvasRenderingContext2D, S: number, d: FaceDraw) {
	const hue = hueOf(d.who), rig = d.rig ?? NEUTRAL, style = decodeStyle(d.who.look?.style), n = 16, c = S / n;
	// The far side is in shade: the right, until they turn to it.
	const left = rig.yaw > 9, side = left ? 0 : n - 2, F = (x: number, y: number, w: number, h: number, ink: string) => { g.fillStyle = ink; g.fillRect(Math.round(x * c), Math.round(y * c), Math.ceil(w * c), Math.ceil(h * c)); };
	const shade = mix(hue, DARK, 0.3);
	F(0, 0, n, n, mix(hue, LIGHT, 0.08)); F(side, 0, 2, n, shade); F(0, n - 2, n, 2, shade);
	lay(g, blockFace(rig, style), c, { ink: INK, white: LIGHT, nose: shade, tongue: TONGUE, glint: mix(hue, LIGHT, 0.4) });
}

/** The drawn face's width in the outline's squares, for a face `fw` of them across: a few sizes, so it is as large as the head it is on without swelling at every breath. */
export const MASKS = [4, 6, 8, 10, 12, 14];
export const maskFor = (fw: number) => MASKS.reduce((a, b) => (Math.abs(b - fw * 1.15) < Math.abs(a - fw * 1.15) ? b : a));

/** The mask's shape: how many squares of its twelve each of its sixteen rows is short, at either side. */
export const OVAL = [3.5, 2, 1, 0.5, 0, 0, 0, 0, 0, 0, 0, 0.5, 1, 1.5, 2.5, 4];

/** Letters mode: the outline of whoever is at the camera, cut from the dark and filled with letters, a face of their colour where theirs was. */
function drawShape(g: CanvasRenderingContext2D, S: number, d: FaceDraw, f: string, [fx, fy, fw]: FaceAt) {
	const { hat, dye } = onCamera(d.who.look), size = maskFor(fw);
	if (hat && hat !== 'none') {
		// (what they wear needs room over the head: they sit that much lower in the picture)
		const down = Math.max(0, Math.min(5, Math.ceil((TALL_HATS.has(hat) ? 1.45 : WRAPS.has(hat) ? 1.1 : 0.95) * size - (fy - size * 0.2))));
		f = '0'.repeat(down * SIL) + f.slice(0, (SIL - down) * SIL); fy += down;
	}
	const hue = hueOf(d.who), n = SIL, u = S / n, on = (x: number, y: number) => x >= 0 && x < n && y >= 0 && (y >= n || f[x + y * n] !== '0'), E = Math.ceil(u);
	g.fillStyle = mix(hue, DARK, 0.92); g.fillRect(0, 0, S, S);
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		if (!on(x, y)) continue;
		// The edge is a bright line of squares: the outline is the likeness.
		const rim = !on(x - 1, y) && x > 0 || !on(x + 1, y) && x < n - 1 || !on(x, y - 1) && y > 0;
		g.fillStyle = rim ? mix(hue, DARK, 0.18) : mix(hue, DARK, 0.7);
		g.fillRect(Math.floor(x * u), Math.floor(y * u), E, E);
	}
	// Two samples to a letter: what is lit is dense and bright, what is dark is thin.
	g.font = `700 ${u * 1.9}px ${MONO}`;
	for (let y = 0; y < n / 2; y++) for (let x = 0; x < n; x++) {
		const t = parseInt(f[x + 2 * y * n], 16), b = parseInt(f[x + (2 * y + 1) * n], 16);
		if (t < 2 || b < 2) continue;
		const v = (t + b - 4) / 26;
		g.fillStyle = mix(mix(hue, DARK, 0.45), mix(hue, LIGHT, 0.35), v);
		g.fillText(INKS[Math.min(INKS.length - 1, Math.floor(v * INKS.length))], (x + 0.5) * u, (2 * y + 1) * u);
	}
	// The face, over where theirs was: a grid of twelve by sixteen, set on the outline's own squares.
	const k = (size / 12) * u, rig = d.rig ?? NEUTRAL, left = rig.yaw > 9, whole = (v: number) => Math.round(v), snap = (v: number) => Math.round(Math.round(v / u) * u);
	const x0 = snap(Math.max(0, Math.min(S - 12 * k, fx * u - 6 * k))), y0 = snap(Math.max(0, Math.min(S - 16 * k, fy * u - 8 * k)));
	const plain = mix(hue, LIGHT, 0.08), shade = mix(hue, DARK, 0.3);
	g.save(); g.translate(x0, y0);
	// (an oval in steps, the far side of each row in shade; what is drawn on it stays within it)
	const row = (y: number, a: number, w: number) => [whole(a * k), whole(y * k), whole((a + w) * k) - whole(a * k), whole((y + 1) * k) - whole(y * k)] as const;
	g.beginPath();
	OVAL.forEach((cut, y) => {
		g.fillStyle = plain; g.fillRect(...row(y, cut, 12 - 2 * cut));
		g.fillStyle = shade; g.fillRect(...row(y, left ? cut : 10 - cut, 2));
		g.rect(...row(y, cut, 12 - 2 * cut));
	});
	g.clip();
	const face = () => lay(g, blockFace(rig, decodeStyle(d.who.look?.style), 12), k, { ink: INK, white: LIGHT, nose: shade, tongue: TONGUE, glint: mix(hue, LIGHT, 0.4) });
	face();
	g.restore();
	let wide = 1;
	if (hat && WRAPS.has(hat)) { const r = (7 * k) / u; wide = steady(cutTo.get(g.canvas), wrapFor(f, (x0 + 6 * k) / u, (y0 + 7.4 * k) / u, r) / r); cutTo.set(g.canvas, wide); }
	if (hat && hat !== 'none') wear(g, S, u, x0 + 6 * k, y0 + 7.4 * k, wide * 7 * k, hat, d.who.dead ? mix(hue, LIGHT, 0.25) : DYE[dye].ink ?? mix(hue, LIGHT, 0.5));
	// (what covers the face is worn open: the eyes and the mouth are how the others read them)
	if (hat && (WRAPS.has(hat) || hat === 'sallet' || hat === 'bascinet')) { const from = WRAPS.has(hat) ? 1 : 3; g.save(); g.translate(x0, y0); g.beginPath(); OVAL.forEach((cut, y) => { if (y > from) g.rect(...row(y, cut + 1, 10 - 2 * cut)); }); g.fillStyle = plain; g.fill(); g.clip(); face(); g.restore(); }
}
/** These go round the whole head, hair and all: they are cut to the head, where a hat sits on it. */
const WRAPS = new Set<string>(['veil', 'coif', 'liripipe']);
/** How much larger than the face it was last cut, on each picture: the outline trembles, and cloth is not to swell with it. */
const cutTo = new WeakMap<object, number>();
export const steady = (was: number | undefined, now: number) => (was !== undefined && Math.abs(now - was) < 0.14 ? was : now);
/** How large such a one is to be, in the outline's squares, for the head round (x, y): never smaller than for the face alone (`least`), nor so large that loose hair makes a tent of it. */
export function wrapFor(f: string, x: number, y: number, least: number): number {
	const n = SIL, on = (i: number, j: number) => i >= 0 && i < n && j >= 0 && j < n && f[i + j * n] !== '0', cx = Math.max(0, Math.min(n - 1, Math.floor(x)));
	let side = 0, top = Math.max(0, Math.min(n - 1, Math.floor(y)));
	for (let j = Math.floor(y - least * 0.7); j <= y + least * 0.2; j++) { let a = cx, b = cx; while (on(a - 1, j)) a--; while (on(b + 1, j)) b++; if (on(cx, j)) side = Math.max(side, x - a, b + 1 - x); }
	while (on(cx, top - 1)) top--;
	return Math.max(least, Math.min(least * 1.5, Math.max((side + 0.3) / 1.15, (y - top + 0.3) / 1.3)));
}
const TALL_HATS = new Set<string>(['sugarloaf', 'hennin', 'pointed', 'antlers', 'mitre', 'candle', 'halo', 'escoffion', 'crown', 'jester', 'feather', 'horns']);
let hatBench: CanvasRenderingContext2D | null = null;
/** Their hat, in letters as they are: cut on the outline's own squares halved, its edge bright, letters over what is within. */
function wear(g: CanvasRenderingContext2D, S: number, u: number, x: number, y: number, r: number, hat: Hat, ink: string) {
	const n = SIL * 2, c = S / n;
	hatBench ??= Object.assign(document.createElement('canvas'), { width: n, height: n }).getContext('2d', { willReadFrequently: true })!;
	hatBench.clearRect(0, 0, n, n);
	drawHat(hatBench, x / c, y / c, r / c, hat, 'down', ink, mix(ink, DARK, 0.8), true);
	const px = hatBench.getImageData(0, 0, n, n).data, on = (i: number, j: number) => i >= 0 && i < n && j >= 0 && j < n && px[(i + j * n) * 4 + 3] > 120;
	const at = (i: number, j: number) => '#' + [0, 1, 2].map((q) => px[(i + j * n) * 4 + q].toString(16).padStart(2, '0')).join('');
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (on(i, j)) {
		const rim = !on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1);
		g.fillStyle = mix(at(i, j), DARK, rim ? 0.05 : 0.5); g.fillRect(Math.floor(i * c), Math.floor(j * c), Math.ceil(c), Math.ceil(c));
	}
	g.font = `700 ${u * 1.9}px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
	for (let j = 1; j < n - 2; j += 4) for (let i = 0; i < n - 1; i += 2) if (on(i, j) && on(i + 1, j + 2) && on(i, j + 2) && on(i + 1, j)) {
		g.fillStyle = mix(at(i, j), LIGHT, 0.15);
		g.fillText('#%&*+x'[(i * 7 + j * 3) % 6], (i + 1) * c, (j + 2) * c);
	}
}
/** Thin to dense. */
const INKS = ".:;+=xoa*%#&@";

const boxes = new Map<string, { size: number; dx: number; dy: number }>();
/** Draw one glyph to fill a square `s` wide about (x, y), whatever its alphabet makes of its size. */
export function fillGlyph(g: CanvasRenderingContext2D, glyph: string, x: number, y: number, s: number) {
	g.textAlign = 'center'; g.textBaseline = 'alphabetic';
	let b = boxes.get(glyph);
	if (!b) {
		g.font = `700 100px ${MONO}`;
		const m = g.measureText(glyph), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
		b = { size: 100 / Math.max(up + down, l + r, 40), dx: (l - r) / 200, dy: (up - down) / 200 };
		boxes.set(glyph, b);
	}
	const f = b.size * s;
	g.font = `700 ${f}px ${MONO}`;
	g.fillText(glyph, x + b.dx * f, y + b.dy * f);
}

/** A plate with its corners bitten off. */
export function plate(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string, u: number) {
	const R = Math.round;
	g.fillStyle = c;
	g.fillRect(R(x + u), R(y), R(w - 2 * u), R(h)); g.fillRect(R(x), R(y + u), R(w), R(h - 2 * u));
}
/** Someone's token, `s` wide about (x, y): their figure, bright, on a plate of their colour edged in the dark. */
export function drawToken(g: CanvasRenderingContext2D, x: number, y: number, s: number, who: Who, glyph: string, lit = false) {
	const u = Math.max(1, Math.round(s / 13)), hue = who.dead ? '#7d8186' : who.colour;
	plate(g, x - s / 2 - u, y - s / 2 - u, s + 2 * u, s + 2 * u, DARK, u);
	plate(g, x - s / 2, y - s / 2, s, s, lit || who.st ? '#e8be60' : mix(hue, DARK, 0.5), u);
	// (a darker foot, as a button has)
	g.fillStyle = lit || who.st ? '#ab8436' : mix(hue, DARK, 0.7);
	g.fillRect(Math.round(x - s / 2 + u), Math.round(y + s / 2 - 1.5 * u), Math.round(s - 2 * u), Math.round(1.5 * u));
	g.fillStyle = lit || who.st ? '#1b1512' : mix(hue, LIGHT, 0.7);
	fillGlyph(g, glyph, x, y - u * 0.6, s * 0.7);
}

/** A figure's two parts: the letter that is its body, and whether the dot over it is a head (ø̇ is ø and its head). */
export function parts(glyph: string): { body: string; head: boolean } {
	const d = glyph.normalize('NFD').replace(/\uFE0E/g, ''), body = d.replace('\u0307', '');
	// (a j brings a dot of its own, which would be a second head)
	return { body: body.normalize('NFC').replace('\u0249', '\u025F'), head: body !== d };
}

/**
 * How far a head of radius `r` comes down onto a body before it touches: it stands on a closed top (ø), and
 * settles between raised arms (χ). `ink` says where the body is, in a square `n` wide whose top row is its top;
 * the answer is the middle of the head, in the same measure, above the body where it is negative.
 */
export function headRest(ink: (x: number, y: number) => boolean, n: number, r: number, gap: number, deepest: number): number {
	const R = r + gap;
	for (let c = -R; c <= deepest; c++) {
		for (let y = Math.max(0, Math.floor(c - R)); y <= c + R + 1; y++) for (let x = Math.floor(n / 2 - R); x <= n / 2 + R; x++) {
			if (y < n && ink(x, y) && Math.hypot(x + 0.5 - n / 2, y + 0.5 - (c + 1)) < R) return c;
		}
	}
	return deepest;
}

interface Stance { size: number; dx: number; top: number; h: number; w: number; /** The head's middle, down from the body's top. */ head: number }
/** The head's radius and the body's height, where the whole figure is about one tall. */
const HEAD = 0.155, BODY = 0.66, WIDE = 0.8, GAP = 0.05;
const stances = new Map<string, Stance>();
/** How a body stands, measured once from its own ink: its size, its middle, and where its head rests. */
function stance(body: string): Stance {
	const had = stances.get(body);
	if (had) return had;
	const n = 96, c = document.createElement('canvas');
	c.width = c.height = n;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `800 100px ${MONO}`;
	const m = g.measureText(body), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight;
	const size = Math.min(BODY / Math.max(1, up + down), WIDE / Math.max(1, l + r)), st: Stance = { size: size * 100, dx: ((l - r) / 2) * size, top: up * size, h: (up + down) * size, w: (l + r) * size, head: 0 };
	g.font = `800 ${st.size * n}px ${MONO}`;
	g.fillText(body, n / 2 + st.dx * n, st.top * n);
	const px = g.getImageData(0, 0, n, n).data;
	st.head = headRest((x, y) => px[(y * n + x) * 4 + 3] > 110, n, HEAD * n, GAP * n, st.h * n * 0.42) / n;
	// (a face still loading measures as another: asked again until the page has its letters)
	if (document.fonts?.status !== 'loading') stances.set(body, st);
	return st;
}

/** How strongly figures are drawn against the map. */
export interface Manner {
	/** How tall, in squares of the map. */ tall: number;
	/** The dark edge round them, and how solid it is. */ edge: number; edgeInk: number;
	/** How far their colour is turned down towards the dark. */ mute: number;
	/** How much lighter the head is than the body. */ head: number;
	/** Thickening round the letter. */ bold: number; weight: number;
	/** The shadow at their feet, or a dark square behind them as the map's own marks have. */ shadow: number; plate: number;
	/** How far they rock. */ rock: number;
	/** How solid the slip behind a name is, and how large the name. */ slip: number; name: number;
}
/** Quiet: a square of the map each, on a dark square as its own marks have. (Tried and put by: larger, outlined, no square.) */
export const MANNER: Manner = { tall: 0.98, edge: 0, edgeInk: 0, mute: 0.08, head: 0.3, bold: 0, weight: 600, shadow: 0, plate: 0.85, rock: 0.4, slip: 0.45, name: 0.88 };

/** How someone stands: how far apart their feet are and which is in the air (gaitOf in forms.ts). */
export interface Pose { stride?: number; swing?: number; talking?: boolean; still?: boolean; /** Which way they face; towards you if not said. */ way?: Way; /** On ground seen aslant, taller than their square: no square behind them, but an edge round them. */ tall?: boolean }
/**
 * Someone as a little person made of their glyph, standing on (x, y), about `s` tall: the letter is the body, in
 * their colour, and its dot is a head. Walking, they rock from foot to foot. The dead are hollow.
 */
export function drawWalker(g: CanvasRenderingContext2D, x: number, y: number, s: number, who: Who, glyph: string, pose: Pose = {}, how: typeof MANNER = MANNER) {
	const form = who.look?.form ?? FORMS[0];
	if (form !== 'glyph') { drawOne(g, x, y, s, who, pose, form); return; }
	const { body } = who.st ? { body: ROBE } : parts(glyph), st = stance(body), hue = who.dead ? '#9aa0a6' : who.st ? '#e8be60' : who.colour;
	const pace = pose.stride ?? 0, out = how.edge * s, tone = how.mute < 0 ? mix(hue, LIGHT, -how.mute) : mix(hue, DARK, how.mute);
	if (!pose.still && how.plate) { const c = s / how.tall; g.fillStyle = mix(hue, DARK, 0.78); g.globalAlpha *= how.plate; g.fillRect(Math.round(x - c / 2), Math.round(y - c * 0.96), Math.round(c), Math.round(c)); g.globalAlpha /= how.plate; }
	if (!pose.still && how.shadow) { g.fillStyle = `rgba(8,6,5,${how.shadow})`; g.beginPath(); g.ellipse(x, y, s * 0.34, s * 0.09, 0, 0, 2 * Math.PI); g.fill(); }
	g.save();
	g.translate(x, y - Math.abs(pace) * s * 0.07 * how.rock); g.rotate(pace * 0.13 * how.rock);
	g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.font = `${how.weight} ${st.size * s}px ${MONO}`;
	const bx = st.dx * s, by = (st.top - st.h) * s, hy = (st.head - st.h) * s, r = HEAD * s;
	const round = (rad: number) => { g.beginPath(); g.arc(0, hy, rad, 0, 2 * Math.PI); };
	// A dark edge round the two of them first, so they stand clear of whatever is behind.
	if (out) { g.strokeStyle = g.fillStyle = `rgba(21,16,13,${how.edgeInk})`; g.lineWidth = out * 2; g.strokeText(body, bx, by); round(r + out); g.fill(); }
	if (who.dead) {
		g.strokeStyle = mix(hue, DARK, Math.max(0, how.mute)); g.lineWidth = Math.max(1.25, s * 0.06);
		g.strokeText(body, bx, by); g.fillStyle = mix(hue, DARK, 0.78); g.fillText(body, bx, by);
		round(r - g.lineWidth / 2); g.stroke();
	} else {
		// (a hair of its own colour round the letter: thin alphabets come up as strong as the rest)
		g.fillStyle = g.strokeStyle = tone;
		if (how.bold) { g.lineWidth = s * how.bold; g.strokeText(body, bx, by); }
		g.fillText(body, bx, by);
		g.fillStyle = pose.talking ? '#ffd873' : mix(tone, LIGHT, how.head);
		round(r); g.fill();
		if (who.st && !who.look?.hat) {
			// The Storyteller's head is the sun they have always been.
			g.strokeStyle = mix(tone, LIGHT, how.head * 0.6); g.lineWidth = Math.max(1, s * 0.05); g.beginPath();
			for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.moveTo(Math.cos(a) * r * 1.35, hy + Math.sin(a) * r * 1.35); g.lineTo(Math.cos(a) * r * 1.85, hy + Math.sin(a) * r * 1.85); }
			g.stroke();
		}
	}
	if (who.look?.hat) drawHat(g, 0, hy, r, who.look.hat, 'down', who.dead ? tone : DYE[who.look.dye ?? DYES[0]].ink ?? mix(tone, LIGHT, 0.5), mix(hue, DARK, 0.78));
	if (pose.talking) {
		g.strokeStyle = '#ffd873'; g.lineWidth = Math.max(1.25, s * 0.05);
		for (const k of [1.9, 2.7]) for (const a of [0, Math.PI]) { g.beginPath(); g.arc(0, hy, r * k, a - 0.55, a + 0.55); g.stroke(); }
	}
	g.restore();
}
/** Which way a spirit's gown trails: behind them as they go, and to and fro where they hang still. */
const drift = (pose: Pose) => (pose.still ? 0 : pose.stride ? (pose.way === 'left' || pose.way === 'right' ? -1 : Math.sign(pose.stride)) : Math.round(Math.sin(performance.now() / 700) * 1.2));
/** The second colour of what they wear, and its tones; the dead and the Storyteller are all of one. */
const twoOf = (who: Who): [string, string, string] | undefined => { const c = who.dead || who.st ? undefined : secondOf(who.look); if (!c) return undefined; const t = mix(c, DARK, 0.04); return [t, mix(t, DARK, 0.36), mix(t, LIGHT, 0.36)]; };
/** The figure they picked (forms.ts), in a square of the map `s` wide standing on (x, y): told apart by colour and ground. */
function drawOne(g: CanvasRenderingContext2D, x: number, y: number, s: number, who: Who, pose: Pose, form: Exclude<Form, 'glyph'>) {
	const c = Math.round(s), X = Math.round(x - c / 2), Y = Math.round(y - c * 0.96), hue = who.dead ? '#8b9095' : who.st ? '#e8be60' : mix(who.colour, DARK, 0.04);
	if (pose.tall) { standing(g, X, Y, c, who, pose, form, hue); return; }
	const ground = mix(hue, DARK, 0.8);
	if (!pose.still) { g.save(); g.globalAlpha *= 0.8; g.fillStyle = ground; g.fillRect(X, Y, c, c); g.restore(); }
	drawBlocky(g, X, Y, c, { form, stride: pose.stride, swing: who.st ? drift(pose) : pose.swing, way: pose.way ?? 'down', ink: hue, ground, shade: mix(hue, DARK, 0.36), soft: mix(hue, '#fff7e5', 0.36), two: twoOf(who), hollow: who.dead, staff: who.st, mono: MONO, hat: who.look?.hat, trim: who.dead ? hue : DYE[who.look?.dye ?? DYES[0]].ink ?? mix(hue, LIGHT, 0.5) });
	if (pose.talking) {
		g.strokeStyle = '#ffd873'; g.lineWidth = Math.max(1.25, c * 0.07);
		for (const a of [0, Math.PI]) { g.beginPath(); g.arc(x, Y + c * 0.22, c * 0.56, a - 0.5, a + 0.5); g.stroke(); }
	}
}
/** The same on ground seen aslant. The dead are shades: dark, edged in what is left of their colour. */
function standing(g: CanvasRenderingContext2D, X: number, Y: number, c: number, who: Who, pose: Pose, form: Exclude<Form, 'glyph'>, alive: string) {
	const dead = !!who.dead, hue = dead ? mix(who.colour, '#a9afb5', 0.6) : alive;
	const o = { form, stride: pose.stride, swing: who.st ? drift(pose) : pose.swing, way: pose.way ?? 'down', ink: dead ? mix(hue, DARK, 0.74) : hue, ground: dead ? mix(hue, LIGHT, 0.25) : mix(hue, DARK, 0.86), shade: mix(hue, DARK, dead ? 0.86 : 0.36), soft: dead ? mix(hue, DARK, 0.45) : mix(hue, LIGHT, 0.36), two: twoOf(who), staff: who.st, mono: MONO, hat: who.look?.hat, trim: dead ? mix(hue, DARK, 0.5) : DYE[who.look?.dye ?? DYES[0]].ink ?? mix(hue, LIGHT, 0.5), rim: dead ? hue : DARK };
	if (form === 'letters') { const e = Math.max(1, c / 24), all = { ...o, ink: o.rim, trim: o.rim }; for (const [i, j] of [[e, 0], [-e, 0], [0, e], [0, -e]]) drawBlocky(g, X + i, Y + j, c, all); }
	drawBlocky(g, X, Y, c, o);
}
/** What the Storyteller wears. */
const ROBE = '\u0394';
/** Someone's picture by itself, `S` square: the figure as they walk, on nothing. */
export const drawPerson = (g: CanvasRenderingContext2D, S: number, who: Who, glyph: string) => drawWalker(g, S / 2, S * 0.92, S * 0.75, who, glyph, { still: true }, { ...MANNER, mute: -0.15, head: 0.5 });
