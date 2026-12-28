/**
 * leaf.ts - the look of the book's leaf for a page that is not drawn on the character grid (the script
 * sheet): mottled vellum, the margin's vine, the line-filler and the painted initial of a heading, each a
 * small picture of square pixels written as SVG. Pure drawing: it knows nothing of any game.
 */
import { texturaGlyph } from './textura.ts';

type Pixels = (string | null)[][];

const hex = (c: number[]) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** A steady scatter, 0-1, for a pair of numbers. */
const luck = (a: number, b: number) => ((Math.imul(a * 374761393 + b * 668265263 + 1013, 1274126177) >>> 0) % 4096) / 4096;
/** The same, well shaken: `luck` falls into slanting lines where many are seen together, as on a sheet of paper. */
const shaken = (a: number, b: number) => { let h = Math.imul(a + 101, 374761393) ^ Math.imul(b + 57, 668265263); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const blank = (w: number, h: number): Pixels => Array.from({ length: h }, () => Array<string | null>(w).fill(null));

/** The pixels as an SVG, one path to a colour (runs of a colour joined). */
function drawing(px: Pixels, cls = ''): string {
	const by = new Map<string, string>();
	px.forEach((row, y) => {
		for (let x = 0; x < row.length;) {
			const ink = row[x];
			let n = 1;
			while (x + n < row.length && row[x + n] === ink) n++;
			if (ink) by.set(ink, (by.get(ink) ?? '') + `M${x} ${y}h${n}v1h-${n}z`);
			x += n;
		}
	});
	const w = px[0].length, h = px.length;
	return `<svg xmlns='http://www.w3.org/2000/svg'${cls ? ` class='${cls}' aria-hidden='true'` : ''} viewBox='0 0 ${w} ${h}' width='${w}' height='${h}' shape-rendering='crispEdges'>${[...by].map(([ink, d]) => `<path fill='${ink}' d='${d}'/>`).join('')}</svg>`;
}

/** A picture to lay as a background (it travels inside the page: nothing is fetched). */
const laid = (px: Pixels) => `url("data:image/svg+xml,${drawing(px).replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;

/** The side of the vellum's square, in its own pixels. */
export const VELLUM = 48;
const SKIN = [241, 233, 214];

/** Smooth blotches, 0 to 1, whose lattice comes round at the square's edge. */
function blot(x: number, y: number, cell: number, seed: number): number {
	const n = VELLUM / cell, xi = Math.floor(x / cell), yi = Math.floor(y / cell), sm = (t: number) => t * t * (3 - 2 * t);
	const fx = sm(x / cell - xi), fy = sm(y / cell - yi);
	const r = (a: number, b: number) => shaken((a % n) + seed * 97, (b % n) + seed);
	const top = r(xi, yi) + (r(xi + 1, yi) - r(xi, yi)) * fx, foot = r(xi, yi + 1) + (r(xi + 1, yi + 1) - r(xi, yi + 1)) * fx;
	return top + (foot - top) * fy;
}

/** A square of ink as it dries, from where it pooled to where the pen ran thin: the large lettering is cut from it. */
export function inkwash(full: number[], thin: number[]): string {
	const px = blank(VELLUM, VELLUM);
	for (let y = 0; y < VELLUM; y++) for (let x = 0; x < VELLUM; x++) {
		const v = blot(x, y, 6, 5) * 0.65 + blot(x, y, 3, 6) * 0.35, t = Math.round(Math.max(0, Math.min(1, (v - 0.36) * 2.7)) * 6) / 6;
		px[y][x] = hex(full.map((c, k) => c + (thin[k] - c) * t));
	}
	return laid(px);
}

/** A square of mottled vellum that meets itself on every side; `skin` for another hide (the dark leather of the night pages). */
export function vellum(skin: number[] = SKIN): string {
	const px = blank(VELLUM, VELLUM);
	for (let y = 0; y < VELLUM; y++) for (let x = 0; x < VELLUM; x++) {
		const fine = shaken(x, y + 200);
		const v = (blot(x, y, 12, 1) - 0.5) * 0.62 + (blot(x, y, 4, 2) - 0.5) * 0.6 + (fine - 0.5) * 0.35;
		const tone = v < -0.5 ? [-13, -17, -24] : v < -0.34 ? [-9, -12, -17] : v < -0.16 ? [-5, -7, -10] : v < 0.1 ? [0, 0, 0] : v < 0.28 ? [2, 2, 1] : v < 0.46 ? [5, 5, 4] : [8, 8, 7];
		px[y][x] = hex(skin.map((c, k) => Math.max(0, c + (shaken(x + 71, y + 13) < 0.002 ? (skin === SKIN ? [-22, -32, -44] : [-8, -8, -8])[k] : tone[k]))));
	}
	return laid(px);
}

/** The hairs and fibres in a sheet, `side` of the screen's pixels square and meeting itself on every side: fine strokes this way and that, in one ink. */
export function fibres(ink: string, strong: number, side = 340): string {
	const lines: string[] = [];
	for (let i = 0; i < 90; i++) {
		const x = shaken(i, 11) * side, y = shaken(i, 23) * side, turn = (shaken(i, 37) - 0.5) * 2.4 + (i % 4 ? 0 : 1.5), long = 4 + shaken(i, 41) * 15, bow = (shaken(i, 53) - 0.5) * 9;
		const dx = Math.cos(turn) * long, dy = Math.sin(turn) * long, n = (v: number) => v.toFixed(1);
		// (one that runs off an edge comes in again at the other)
		for (const [a, b] of [[0, 0], [side, 0], [0, side], [side, side]]) {
			if ((a && x + dx + 5 < side) || (b && y + Math.abs(dy) + 5 < side)) continue;
			lines.push(`<path d='M${n(x - a)} ${n(y - b)}q${n(dx / 2 - (dy / long) * bow)} ${n(dy / 2 + (dx / long) * bow)} ${n(dx)} ${n(dy)}' stroke-opacity='${(strong * (0.35 + shaken(i, 61) * 0.65)).toFixed(2)}'/>`);
		}
	}
	return `url("data:image/svg+xml,${`<svg xmlns='http://www.w3.org/2000/svg' width='${side}' height='${side}' fill='none' stroke='${ink}' stroke-width='.9' stroke-linecap='round'>${lines.join('')}</svg>`.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
}

/** The margin's vine: its width and the length after which it comes round, in its own pixels. */
export const VINE = { w: 7, h: 48 };

/** A length of the margin's vine, swaying, in leaf, a flower to each half; `side` 1 turns it for a right-hand margin. */
export function vine(side: 0 | 1): string {
	const px = blank(VINE.w, VINE.h), inward = side ? -1 : 1;
	const set = (x: number, y: number, ink: string) => { const row = px[(y + VINE.h) % VINE.h]; if (x >= 0 && x < VINE.w) row[x] = ink; };
	const FLOWERS = ['#b23428', '#46609a'];
	for (let y = 0; y < VINE.h; y++) {
		const x = 3 + Math.round(Math.sin((y / 24) * Math.PI * 2 + side * 2));
		set(x, y, '#5a6e3c');
		if (y % 6 === 0) { set(x + inward, y - 1, '#6e8c46'); set(x + inward * 2, y - 2, '#6e8c46'); }
		if (y % 6 === 3) set(x - inward, y - 1, '#6e8c46');
		if (y % 24 === 13) {
			const ink = FLOWERS[Math.floor(y / 24)];
			for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + dx, y + dy, dx || dy ? ink : '#d4aa46');
		}
	}
	return laid(px);
}

/** The line-filler after a heading: lozenges of red and blue by turns, a point of gold between. */
export function filler(): string {
	const px = blank(24, 5);
	for (const [x0, ink] of [[0, '#a23028'], [12, '#2f5288']] as const) {
		['..#..', '.###.', '#####', '.###.', '..#..'].forEach((r, y) => [...r].forEach((p, x) => { if (p === '#') px[y][x0 + x] = ink; }));
		for (const x of [7, 8, 9]) px[2][x0 + x] = '#bc923e';
	}
	return laid(px);
}

const BLUE = ['#161e4e', '#243670', '#344f93', '#462a74', '#145270', '#5678b2'];
const RED = ['#641218', '#841e1c', '#a62c1e', '#a44818', '#721642', '#be503a'];

/**
 * A heading's painted initial: the black-letter capital in gold on a square of blue (or red), ruled round
 * inside in a paler line, a bead of gold at each corner. '' if the face has no such letter.
 */
export function initial(letter: string, colour: 'blue' | 'red' = 'blue'): string {
	const cap = /[a-z]/i.test(letter) ? texturaGlyph(letter, true) : undefined;
	if (!cap) return '';
	const w = cap[0].length + 4, h = cap.length + 4, ink = colour === 'red' ? RED : BLUE, seed = letter.charCodeAt(0);
	const px = blank(w, h);
	for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
		const edgeX = i === 0 || i === w - 1, edgeY = j === 0 || j === h - 1;
		const light = luck(i + seed, j * 3) * 0.6 + (1 - (i / w + j / h) / 2) * 0.4, turn = luck(i * 7, j + seed);
		px[j][i] = edgeX && edgeY ? '#bc923e' : edgeX || edgeY ? ink[light < 0.42 ? 2 : 5] : ink[light < 0.3 ? 0 : turn > 0.84 ? 3 : turn < 0.16 ? 4 : light > 0.7 ? 2 : 1];
	}
	cap.forEach((r, j) => [...r].forEach((p, i) => { if (p === '#') px[j + 2][i + 2] = '#f6d680'; }));
	return drawing(px, 'initial');
}
