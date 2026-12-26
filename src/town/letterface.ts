/**
 * letterface.ts - a player in letters, drawn large enough to read: the head and shoulders of the camera frames
 * (their hair, shirt and face from faces.ts and rig.ts, each part in a tone of its own on a filled ground) and
 * the token who walks the map (the figure they chose, on a plate of their colour). It draws on a canvas with
 * the terminal's own glyphs, so it belongs with the town in letters around it.
 */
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

export interface Who { look?: Look; colour: string; dead?: boolean; st?: boolean; /** Their letter, worn as a nose by those who chose no other. */ letter?: string }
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
