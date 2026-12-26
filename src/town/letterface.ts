/**
 * letterface.ts - a player in letters, drawn large enough to read: the head and shoulders of the camera frames
 * (their hair, shirt and face from faces.ts and rig.ts, each part in a tone of its own on a filled ground) and
 * the token who walks the map (the figure they chose, on a plate of their colour). It draws on a canvas with
 * the terminal's own glyphs, so it belongs with the town in letters around it.
 */
import { drawForm, frameOf, savedForm, type Form } from './forms.ts';
import { decodeStyle, drawRig, NEUTRAL } from '../avatar/rig.ts';
import type { Rig } from '../avatar/rig.ts';
import { eyeCells, mouthRows, signed } from '../avatar/rigface.ts';
import type { Look } from './avatar.ts';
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
}

/** Face mode: the square is the face. Its features alone, as large as they go: thick brows, eyes that look about, a nose, a mouth. */
function drawWhole(g: CanvasRenderingContext2D, S: number, d: FaceDraw) {
	const hue = hueOf(d.who), rig = d.rig ?? NEUTRAL, style = decodeStyle(d.who.look?.style), lean = (v: number) => Math.max(-7, Math.min(7, v - 8)) / 7;
	g.fillStyle = mix(hue, DARK, 0.3); g.fillRect(0, 0, S, S);
	// The face turns by sliding over its square, tips by rising, and leans; a shade is left on the side turned from.
	const dx = lean(rig.yaw) * S * 0.075, dy = -lean(rig.pitch) * S * 0.05, dark = '#140e0b';
	g.fillStyle = mix(hue, DARK, 0.42); g.fillRect(dx > 0 ? 0 : S + dx * 1.6, 0, Math.abs(dx) * 1.6, S);
	g.save(); g.translate(S / 2 + dx, S / 2 + dy); g.rotate(lean(rig.roll) * 0.2);
	const w = S * 0.142, h = S * 0.3;
	/** A row of glyphs `cw` wide each about (x, y): level strokes are ruled so they join. */
	const lay = (row: string, x: number, y: number, cw: number, size: number, ink: (ch: string, i: number) => string) => [...row].forEach((ch, i) => {
		if (ch === ' ') return;
		const X = x + (i - (row.length - 1) / 2) * cw;
		g.fillStyle = ink(ch, i);
		if (ch === '-' || ch === '_') { g.fillRect(X - cw / 2 - 0.5, y + (ch === '_' ? size * 0.3 : 0) - size * 0.075, cw + 1, size * 0.15); return; }
		g.font = `800 ${size}px ${MONO}`; g.fillText(ch, X, y);
	});
	for (const side of [-1, 1]) {
		const open = side < 0 ? rig.eyeL : rig.eyeR, x = side * S * 0.235, y = -S * 0.13;
		const eye = eyeCells(open, signed(rig.gazeX), signed(rig.gazeY), 3, style.eye, style.glasses).row;
		// The whites, where there is an eye open to show them.
		if (open > 3 && style.glasses !== 3) { g.fillStyle = LIGHT; const t = h * (open > 12 ? 0.86 : open > 7 ? 0.7 : 0.4); g.fillRect(x - w * 1.05, y - t / 2, w * 2.1, t); }
		// (the pupil goes where they look, not to the nearest letter)
		const px = signed(rig.gazeX) / 7 * w * 0.5;
		lay(eye[0] + ' ' + eye[2], x, y, w, h * 1.05, () => dark);
		if (style.glasses === 3) { g.fillStyle = dark; g.fillRect(x - w * 1.25, y - h * 0.36, w * 2.5, h * 0.72); g.fillStyle = mix(hue, LIGHT, 0.3); g.fillRect(x - w * 0.9, y - h * 0.24, w * 0.7, h * 0.1); }
		else lay(eye[1], x + (open > 3 ? px : 0), y, w * (open <= 3 ? 1.6 : 1), h * (open > 12 ? 1.05 : 0.95), () => dark);
		const v = lean(side < 0 ? rig.browL : rig.browR), thick = [0.05, 0.085, 0.05, 0.1, 0.03, 0][style.brow] ?? 0.05, by = -S * 0.345 - v * S * 0.055, tilt = v * side * S * 0.035;
		if (thick) { g.strokeStyle = dark; g.lineWidth = S * thick; g.beginPath(); g.moveTo(x - w * 1.35, by - tilt); g.lineTo(x + w * 1.35, by + tilt); g.stroke(); }
	}
	if (style.glasses) { g.fillStyle = dark; g.fillRect(-w * 0.35, -S * 0.15, w * 0.7, S * 0.035); }
	const nose = [d.who.letter ?? '', 'v', 'L', '^', 'J'][style.nose] ?? '';
	if (nose) lay(nose, dx * 0.35, S * 0.09, w, h * 0.72, () => mix(hue, LIGHT, 0.55));
	const rows = mouthRows(rig.mouth, signed(rig.smile), 5, 2), mw = S * 0.115, mh = S * 0.2;
	if (rows.length > 1) { g.fillStyle = '#5c1b16'; g.fillRect(-mw * 2, S * 0.3 - mh * 0.45, mw * 4, mh * 1.0); }
	rows.forEach((r, i) => lay(r, 0, S * 0.3 + (i - (rows.length - 1) / 2) * mh * 0.86, mw, mh * 1.15, () => dark));
	g.restore();
}

/** Letters mode: the outline of whoever is at the camera, cut from the dark and filled with letters, a pale mask for a face. */
function drawShape(g: CanvasRenderingContext2D, S: number, d: FaceDraw, f: string, [fx, fy, fw]: FaceAt) {
	const hue = hueOf(d.who), n = SIL, u = S / n, on = (x: number, y: number) => x >= 0 && x < n && y >= 0 && (y >= n || f[x + y * n] !== '0'), E = Math.ceil(u);
	g.fillStyle = mix(hue, DARK, 0.92); g.fillRect(0, 0, S, S);
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
		if (!on(x, y)) continue;
		// The edge is a bright line of squares: the outline is the likeness.
		const rim = !on(x - 1, y) && x > 0 || !on(x + 1, y) && x < n - 1 || !on(x, y - 1) && y > 0;
		g.fillStyle = rim ? mix(hue, LIGHT, 0.12) : mix(hue, DARK, 0.7);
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
	// The mask, over where the face was: never less than can be read.
	const m = Math.min(n * 0.44, Math.max(fw * 0.94, n * 0.28)) * u, cx = Math.max(m * 0.5, Math.min(S - m * 0.5, fx * u)), cy = Math.max(m * 0.6, fy * u), rig = d.rig ?? NEUTRAL, lean = (v: number) => Math.max(-7, Math.min(7, v - 8)) / 7;
	g.save(); g.translate(cx, cy); g.rotate(lean(rig.roll) * 0.3);
	const face = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(-m * r, -m * 0.5 * r / 0.5 * 0.9); g.lineTo(m * r, -m * 0.5 * r / 0.5 * 0.9); g.quadraticCurveTo(m * r * 1.08, m * r * 0.7, 0, m * r * 1.3); g.quadraticCurveTo(-m * r * 1.08, m * r * 0.7, -m * r, -m * r * 0.9); g.fill(); };
	face(0.5 + u / m * 0.55, DARK); face(0.5, d.who.dead ? '#c9ccd0' : mix(hue, LIGHT, 0.78));
	const w = m / 5.6, h = m * 0.36, style = decodeStyle(d.who.look?.style), dx = lean(rig.yaw) * w * 0.8, dy = -lean(rig.pitch) * h * 0.25;
	g.fillStyle = DARK;
	drawRig({ ...rig, yaw: 8, roll: 8 }, 5, 2, style).forEach((r, y) => r.forEach((c, x) => {
		if (c.ch === ' ') return;
		const X = (x - 2) * w * (y ? 1 : 1.12) + dx, Y = (y ? 0.36 : -0.12) * m + dy;
		if (c.ch === '-' || c.ch === '_') { g.fillRect(X - w / 2 - 0.5, Y - h * 0.09, w + 1, h * 0.18); return; }
		g.font = `800 ${h * (y ? 0.95 : 1.15)}px ${MONO}`; g.fillText(c.ch, X, Y);
	}));
	for (const [side, v] of [[-1, rig.browL], [1, rig.browR]] as const) { const y = -m * 0.33 + dy - lean(v) * h * 0.22, t = lean(v) * side * h * 0.12; g.lineWidth = h * 0.14; g.strokeStyle = DARK; g.beginPath(); g.moveTo(side * w * 1.3 - w * 0.75 + dx, y - t); g.lineTo(side * w * 1.3 + w * 0.75 + dx, y + t); g.stroke(); }
	g.restore();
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
export const MANNER: Manner & { form: Form | 'glyph' } = { form: savedForm(), tall: 0.98, edge: 0, edgeInk: 0, mute: 0.08, head: 0.3, bold: 0, weight: 600, shadow: 0, plate: 0.85, rock: 0.4, slip: 0.45, name: 0.88 };

/** How someone stands: `step` is how far through a pace they are (whole numbers are both feet down). */
export interface Pose { step?: number; talking?: boolean; still?: boolean; /** Which way they last went: 1 right, -1 left. */ face?: number }
/**
 * Someone as a little person made of their glyph, standing on (x, y), about `s` tall: the letter is the body, in
 * their colour, and its dot is a head. Walking, they rock from foot to foot. The dead are hollow.
 */
export function drawWalker(g: CanvasRenderingContext2D, x: number, y: number, s: number, who: Who, glyph: string, pose: Pose = {}, how: typeof MANNER = MANNER) {
	if (how.form !== 'glyph') { drawOne(g, x, y, s, who, pose, how.form); return; }
	const { body } = who.st ? { body: ROBE } : parts(glyph), st = stance(body), hue = who.dead ? '#9aa0a6' : who.st ? '#e8be60' : who.colour;
	const pace = Math.sin((pose.step ?? 0) * 2 * Math.PI), out = how.edge * s, tone = how.mute < 0 ? mix(hue, LIGHT, -how.mute) : mix(hue, DARK, how.mute);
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
		if (who.st) {
			// The Storyteller's head is the sun they have always been.
			g.strokeStyle = mix(tone, LIGHT, how.head * 0.6); g.lineWidth = Math.max(1, s * 0.05); g.beginPath();
			for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.moveTo(Math.cos(a) * r * 1.35, hy + Math.sin(a) * r * 1.35); g.lineTo(Math.cos(a) * r * 1.85, hy + Math.sin(a) * r * 1.85); }
			g.stroke();
		}
	}
	if (pose.talking) {
		g.strokeStyle = '#ffd873'; g.lineWidth = Math.max(1.25, s * 0.05);
		for (const k of [1.9, 2.7]) for (const a of [0, Math.PI]) { g.beginPath(); g.arc(0, hy, r * k, a - 0.55, a + 0.55); g.stroke(); }
	}
	g.restore();
}
/** The one figure everybody has, in a square of the map `s` wide standing on (x, y): told apart by colour and ground. */
function drawOne(g: CanvasRenderingContext2D, x: number, y: number, s: number, who: Who, pose: Pose, form: Form) {
	const c = Math.round(s), X = Math.round(x - c / 2), Y = Math.round(y - c * 0.96), hue = who.dead ? '#8b9095' : who.st ? '#e8be60' : mix(who.colour, DARK, 0.04);
	const flip = !!who.plated && !who.st && !who.dead, ground = flip ? mix(hue, DARK, 0.3) : mix(hue, DARK, 0.8);
	if (!pose.still || flip) { g.save(); g.globalAlpha *= flip ? 1 : 0.8; g.fillStyle = ground; g.fillRect(X, Y, c, c); g.restore(); }
	drawForm(g, X, Y, c, { form, frame: frameOf(pose.step ?? 0), face: pose.face ?? 1, ink: flip ? '#140e0b' : hue, hollow: who.dead ? ground : undefined, staff: who.st });
	if (pose.talking) {
		g.strokeStyle = '#ffd873'; g.lineWidth = Math.max(1.25, c * 0.07);
		for (const a of [0, Math.PI]) { g.beginPath(); g.arc(x, Y + c * 0.22, c * 0.56, a - 0.5, a + 0.5); g.stroke(); }
	}
}
/** What the Storyteller wears. */
const ROBE = '\u0394';
/** Someone's picture by itself, `S` square: the figure as they walk, on nothing. */
export const drawPerson = (g: CanvasRenderingContext2D, S: number, who: Who, glyph: string) => drawWalker(g, S / 2, S * 0.92, S * 0.84, who, glyph, { still: true }, { ...MANNER, mute: -0.15, head: 0.5 });
