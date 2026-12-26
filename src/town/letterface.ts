/**
 * letterface.ts - a player in letters, drawn large enough to read: the head and shoulders of the camera frames
 * (their hair, shirt and face from faces.ts and rig.ts, each part in a tone of its own on a filled ground) and
 * the token who walks the map (the figure they chose, on a plate of their colour). It draws on a canvas with
 * the terminal's own glyphs, so it belongs with the town in letters around it.
 */
import { drawForm, frameOf, savedForm, type Form } from './forms.ts';
import { decodeStyle, drawRig, NEUTRAL } from '../avatar/rig.ts';
import type { Rig } from '../avatar/rig.ts';
import type { Look } from './avatar.ts';
import { cellOf, quietCell } from './faces.ts';
import { HAIR } from './wear.ts';

const DARK = '#15100d', LIGHT = '#fff7e5';
const MONO = '"Recursive Mono","Recursive Mono Casual",ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace';
const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
/** A colour mixed towards another, `k` of the way. */
export const mix = (a: string, b: string, k: number) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

export interface Who { look?: Look; colour: string; dead?: boolean; st?: boolean; /** Their letter, worn as a nose by those who chose no other. */ letter?: string; /** Drawn dark on a square of their colour: the second half of the seats. */ plated?: boolean }
/** The figure's grid: twice as many columns as rows, so it is square. */
export const COLS = 12, ROWS = 6;

export interface FaceDraw { who: Who; rig?: Rig | null; /** A coarse picture behind (hex levels, COLS x 2 ROWS), and the column the face is at in it. */ frame?: string; at?: number; /** The head alone, larger. */ close?: boolean; /** The picture by itself: no face has been found in it yet. */ bare?: boolean }

/** What each cell of the figure is, for its ink and its ground. */
export type Part = 'room' | 'skin' | 'edge' | 'hair' | 'cloth' | 'seam';
export interface FaceCell { ch: string; part: Part }
export interface Feature { ch: string; x: number; y: number; part: 'eye' | 'mouth' | 'nose' | 'brow'; /** How far a brow is raised, and its thickness. */ up?: number; thick?: number }

/** What each shirt (wear.ts SHIRTS, in order) shows at its breast. */
const BREAST = ['  \\_/  ', '  ╰─╯  ', '   V   ', '  \\▼/  ', '   o   ', '   X   ', '═══════', ' \\ │ / ', ' ( │ ) ', ' / ♦ \\ '];

/**
 * The figure: a head, neck and shoulders ruled in joined lines like the town's walls, their hair over it; and
 * the face's own glyphs, which slide with the head as it turns and tips (so they are placed between cells).
 */
export function figure(d: FaceDraw): { cells: FaceCell[][]; face: Feature[] } {
	const rig = d.rig ?? NEUTRAL, look = d.who.look, hair = HAIR[look?.hair ?? 0] ?? HAIR[0], lean = (v: number) => Math.max(-7, Math.min(7, v - 8)) / 7;
	const left = Math.max(0, Math.min(COLS - 9, Math.round((d.at ?? COLS / 2) - 4.5)));
	const cells: FaceCell[][] = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x): FaceCell => ({ ch: d.frame ? quietCell(cellOf(d.frame, x, y, COLS).level) : ' ', part: 'room' })));
	const put = (x: number, y: number, ch: string, part: Part) => { if (cells[y]?.[left + x]) cells[y][left + x] = { ch, part }; };
	const lay = (art: string, y: number, line: Part, within: Part) => { const a = art.search(/\S/), b = art.trimEnd().length - 1; for (let i = a; i <= b; i++) put(i, y, art[i], art[i] === ' ' ? within : line); };
	lay(' │     │ ', 1, 'edge', 'skin');
	lay(' │     │ ', 2, 'edge', 'skin');
	lay(' ╰─────╯ ', 3, 'edge', 'skin');
	lay('╭─╯   ╰─╮', 4, 'seam', 'skin');
	lay('│' + (BREAST[look?.shirt ?? 0] ?? BREAST[0]) + '│', 5, 'seam', 'cloth');
	// (a storyteller is hooded; a plain head of hair is the head's own line)
	if (d.who.st) { lay('╔═══════╗', 0, 'hair', 'hair'); for (const y of [1, 2, 3]) { put(0, y, '║', 'hair'); put(8, y, '║', 'hair'); } }
	else {
		lay(hair === HAIR[0] ? ' ╭─────╮ ' : hair.top.replace('.', '╭').replace(/\.(\s*)$/, '╮$1').replace(/-/g, '─'), 0, 'hair', 'hair');
		for (const [y, x, ch] of hair.sides ?? []) put(x, y, ch, 'hair');
	}
	const style = decodeStyle(look?.style), face: Feature[] = [], dx = lean(rig.yaw) * 0.9, dy = -lean(rig.pitch) * 0.3, roll = lean(rig.roll) * 0.3;
	drawRig(rig, 5, 2, style).forEach((r, y) => r.forEach((c, x) => {
		if (c.ch === ' ') return;
		// (the small face sets its own lean by whole cells: put back to the middle, and leaned smoothly here)
		face.push({ ch: c.ch === '-' && y ? '─' : c.ch, x: left + 2 + x, y: 1 + y, part: y ? 'mouth' : 'eye' });
	}));
	for (const part of ['eye', 'mouth'] as const) {
		const row = face.filter((f) => f.part === part);
		if (!row.length) continue;
		const mid = (Math.min(...row.map((f) => f.x)) + Math.max(...row.map((f) => f.x))) / 2;
		for (const f of row) {
			// Eyes stand a little wider than the small face has them.
			const off = (f.x - mid) * (part === 'eye' ? 1.2 : 1);
			f.x = left + 4 + off + dx - (part === 'mouth' ? roll : 0);
			f.y += dy + (part === 'eye' ? 0.1 + Math.sign(off) * roll * 0.4 : 0.12);
		}
	}
	const nose = [d.who.letter ?? '', 'v', 'L', '^', 'J'][style.nose] ?? '';
	if (nose) face.push({ ch: nose, x: left + 4 + dx * 1.25, y: 1.62 + dy, part: 'nose' });
	const thick = [0.09, 0.17, 0.09, 0.2, 0.05, 0][style.brow] ?? 0.09;
	if (thick) for (const [side, v] of [[-1, rig.browL], [1, rig.browR]] as const) face.push({ ch: '', x: left + 4 + side * 1.35 + dx, y: 0.62 + dy - lean(v) * 0.16 + side * roll * 0.4, part: 'brow', up: lean(v) * side, thick });
	return { cells, face };
}

/** Draw the head and shoulders over the whole of a canvas `S` pixels square. */
export function drawFace(g: CanvasRenderingContext2D, S: number, d: FaceDraw) {
	const hue = d.who.dead ? '#8b8f94' : d.who.colour, room = mix(hue, DARK, 0.88);
	const ground: Record<Part, string> = { room, skin: mix(hue, DARK, 0.66), edge: mix(hue, DARK, 0.66), hair: mix(hue, DARK, 0.4), cloth: mix(hue, DARK, 0.2), seam: mix(hue, DARK, 0.2) };
	const ink: Record<Part, string> = { room: mix(hue, DARK, 0.6), skin: hue, edge: mix(hue, LIGHT, 0.2), hair: mix(hue, LIGHT, 0.5), cloth: hue, seam: mix(hue, DARK, 0.82) };
	// (close: the head's own nine columns and four rows and a half fill the frame)
	const k = d.close ? 1.24 : 1, w = (S / COLS) * k, h = (S / ROWS) * k, ox = d.close ? -w * 1.16 : 0, oy = d.close ? h * 0.05 : 0;
	g.fillStyle = room; g.fillRect(0, 0, S, S);
	g.textAlign = 'center'; g.textBaseline = 'middle';
	if (d.bare && d.frame) {
		g.font = `700 ${h * 0.84}px ${MONO}`;
		for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const c = cellOf(d.frame, x, y, COLS); g.fillStyle = mix(mix(hue, DARK, 0.7), mix(hue, LIGHT, 0.5), c.level / 15); g.fillText(c.ch, (x + 0.5) * w, (y + 0.5) * h); }
		return;
	}
	const { cells, face } = figure(d);
	const open = (x: number, y: number) => (cells[y]?.[x]?.part ?? 'room') === 'room';
	cells.forEach((r, y) => r.forEach((c, x) => {
		if (c.part === 'room') return;
		// Filled from the middle of the outline inwards, so the line itself is the edge.
		const l = open(x - 1, y) ? 0.5 : 0, rr = open(x + 1, y) ? 0.5 : 0, t = y === 0 || y === 4 && c.part === 'seam' ? 0.5 : 0, b = y === 3 && c.part === 'edge' && (cells[4][x].part !== 'skin') ? 0.5 : 0;
		g.fillStyle = ground[c.part];
		g.fillRect(Math.floor(ox + (x + l) * w), Math.floor(oy + (y + t) * h), Math.ceil((1 - l - rr) * w) + 1, Math.ceil((1 - t - b) * h) + (b ? 0 : 1));
	}));
	const font = (z: number) => { g.font = `700 ${h * z}px ${MONO}`; };
	font(0.84);
	const stroke = Math.max(2, h * 0.085);
	cells.forEach((r, y) => r.forEach((c, x) => {
		if (c.ch === ' ') return;
		g.fillStyle = g.strokeStyle = ink[c.part];
		const X = ox + (x + 0.5) * w, Y = oy + (y + 0.5) * h, way = LINES[c.ch];
		if (!way) { g.fillText(c.ch, X, Y + h * 0.04); return; }
		// Lines are ruled, not typed, so they meet whatever font this phone has.
		g.lineWidth = stroke; g.beginPath();
		if (way.length === 2 && !(way[0][0] + way[1][0] === 0 && way[0][1] + way[1][1] === 0)) { g.moveTo(X + (way[0][0] * w) / 2, Y + (way[0][1] * h) / 2); g.quadraticCurveTo(X, Y, X + (way[1][0] * w) / 2, Y + (way[1][1] * h) / 2); }
		else for (const [i, j] of way) { g.moveTo(X, Y); g.lineTo(X + (i * w) / 2, Y + (j * h) / 2); }
		g.stroke();
	}));
	for (const f of face) {
		const X = ox + (f.x + 0.5) * w, Y = oy + (f.y + 0.5) * h;
		if (f.part === 'brow') {
			// Lowered, the inner end drops: a frown.
			g.strokeStyle = ink.hair; g.lineWidth = f.thick! * h; g.beginPath();
			g.moveTo(X - w * 0.62, Y - f.up! * h * 0.12); g.lineTo(X + w * 0.62, Y + f.up! * h * 0.12); g.stroke();
			continue;
		}
		if (f.part === 'nose') { g.fillStyle = mix(hue, LIGHT, 0.45); font(0.5); g.fillText(f.ch, X, Y); continue; }
		g.fillStyle = f.part === 'eye' ? LIGHT : d.who.dead ? LIGHT : '#ffb09d';
		if (f.ch === '─') { g.fillRect(X - w / 2 - 0.5, Y - stroke * 0.7, w + 1, stroke * 1.4); continue; }
		font(f.part === 'eye' ? 1.12 : 0.95);
		g.fillText(f.ch, X, Y);
	}
}
const UP = [0, -1], DOWN = [0, 1], LEFT = [-1, 0], RIGHT = [1, 0];
/** The lines each joined glyph is made of, from its middle. */
const LINES: Record<string, number[][]> = { '─': [LEFT, RIGHT], '│': [UP, DOWN], '╭': [DOWN, RIGHT], '╮': [LEFT, DOWN], '╰': [UP, RIGHT], '╯': [UP, LEFT], '┬': [LEFT, RIGHT, DOWN], '═': [LEFT, RIGHT], '║': [UP, DOWN], '╔': [DOWN, RIGHT], '╗': [LEFT, DOWN] };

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
	const pace = Math.sin((pose.step ?? 0) * Math.PI), out = how.edge * s, tone = how.mute < 0 ? mix(hue, LIGHT, -how.mute) : mix(hue, DARK, how.mute);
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
	drawForm(g, X, Y, c, { form, frame: frameOf(pose.step ?? 0), face: pose.face ?? 1, ink: flip ? '#140e0b' : hue, hollow: who.dead ? ground : undefined, staff: who.st, mono: MONO });
	if (pose.talking) {
		g.strokeStyle = '#ffd873'; g.lineWidth = Math.max(1.25, c * 0.07);
		for (const a of [0, Math.PI]) { g.beginPath(); g.arc(x, Y + c * 0.22, c * 0.56, a - 0.5, a + 0.5); g.stroke(); }
	}
}
/** What the Storyteller wears. */
const ROBE = '\u0394';
/** Someone's picture by itself, `S` square: the figure as they walk, on nothing. */
export const drawPerson = (g: CanvasRenderingContext2D, S: number, who: Who, glyph: string) => drawWalker(g, S / 2, S * 0.92, S * 0.84, who, glyph, { still: true }, { ...MANNER, mute: -0.15, head: 0.5 });
