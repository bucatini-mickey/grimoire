/**
 * relief.ts - the town seen from a little above rather than straight down: what stands up from the ground (a cell's
 * `up`, set by whoever letters the map) is painted over it, raised by its height, each row over the one behind. Rows are
 * nearer together than columns (TILT), as ground is when looked along; the squares themselves, and all that is
 * reckoned in them, are as they were.
 */
import type { Cell } from './pterm.ts';
import { PIECE_HIGH, burns, tongueAt, isPiece, paintPiece, type Piece } from './pieces.ts';

/** How deep a square of ground looks beside its width. */
export const TILT = 0.82;
/**
 * What stands on a square: a wall of stone, of timber, a window, a hedge or rock, a fence, a barred door; then furniture
 * (low, and high), a tree, something on a post, something small, an open doorway.
 */
export type Up = 'stone' | 'timber' | 'glass' | 'rough' | 'fence' | 'door' | 'low' | 'high' | 'tree' | 'post' | 'small' | 'arch' | Piece;
/** How high each stands, in squares. Nothing reaches past the row behind it. */
const HIGH: Record<Up, number> = { stone: 0.6, timber: 0.6, glass: 0.6, door: 0.6, rough: 0.5, fence: 0.3, low: 0.2, high: 0.46, tree: 0.75, post: 0.4, small: 0.1, arch: 0.5, ...PIECE_HIGH };
const WALLS: ReadonlySet<Up | undefined> = new Set<Up>(['stone', 'timber', 'glass', 'rough', 'fence', 'door']);
export const isWall = (u: Up | undefined) => WALLS.has(u);

const mixed = new Map<string, string>();
/** One colour `k` of the way to another; below nought, that much of the way to black. */
export function mix(a: string, b: string, k: number): string {
	const key = a + b + k, had = mixed.get(key);
	if (had) return had;
	const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = k < 0 ? [0, 0, 0] : p(b), j = Math.abs(k);
	const out = '#' + A.map((v, i) => Math.round(v + (B[i] - v) * j).toString(16).padStart(2, '0')).join('');
	if (mixed.size > 4000) mixed.clear();
	mixed.set(key, out);
	return out;
}
const dark = (a: string, k: number) => mix(a, a, -k);

/** The grid as it is laid on a canvas: `k` of the canvas's pixels to one of the page's. */
export interface Lay { cells: Cell[]; cols: number; rows: number; cw: number; lh: number; k: number; face: string; font: number; colour: (i: number) => string }

/** Paint what stands on the square whose left column is `x`; `only` the part that rises over the row behind it (someone there is hidden by it). */
export function stand(g: CanvasRenderingContext2D, l: Lay, x: number, y: number, only = false) {
	if (!l.cells[y * l.cols + x]?.up) return;
	if (!only) return whole(g, l, x, y, false);
	const w = 2 * l.cw * l.k, foot = Math.round(y * l.lh * l.k);
	g.save(); g.beginPath(); g.rect(x * l.cw * l.k - w, foot - 2 * w, 3 * w, 2 * w); g.clip();
	whole(g, l, x, y, true);
	g.restore();
}
function whole(g: CanvasRenderingContext2D, l: Lay, x: number, y: number, only: boolean) {
	const c = l.cells[y * l.cols + x], up = c.up!;
	const { k } = l, X = Math.round(x * l.cw * k), W = Math.round((x + 2) * l.cw * k) - X, Y = Math.round(y * l.lh * k), D = Math.round((y + 1) * l.lh * k) - Y, H = Math.round(HIGH[up] * W), u = Math.max(1, Math.round(W / 24));
	const ink = l.colour(c.fg), ground = l.colour(Math.max(0, c.bg));
	const R = (a: number, b: number, w: number, h: number, s: string) => { g.fillStyle = s; g.fillRect(a, b, w, h); };
	const letter = (size: number, foot: number, s: string, dy = 0) => {
		g.font = `400 ${Math.round(l.font * k * size)}px ${l.face}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = s;
		g.fillText(c.ch.charCodeAt(0) > 126 ? c.ch + '\uFE0E' : c.ch, X + W / 2, foot + dy);
	};
	if (isWall(up)) {
		const at = (dx: number, dy: number) => { const a = x + 2 * dx, b = y + dy; return a < 0 || b < 0 || a >= l.cols || b >= l.rows ? up : l.cells[b * l.cols + a].up; };
		// (as high as this one or higher: it runs on)
		const on = (dx: number, dy: number) => { const v = at(dx, dy); return isWall(v) && HIGH[v!] >= HIGH[up]; };
		const cap = mix(ground, ink, up === 'rough' ? 0.3 : 0.2), edge = mix(ground, ink, up === 'timber' || up === 'fence' ? 0.7 : 0.85), e = Math.max(1, Math.round(u * 1.4));
		const n = on(0, -1), s = on(0, 1), w = on(-1, 0), o = on(1, 0), rough = up === 'rough';
		// Built walls are thinner than their square, so a room keeps its floor: an arm across it, and one up and down it.
		// (a, i, j: what is left clear at the sides, behind and before)
		const a = rough ? 0 : Math.round(W * (up === 'fence' ? 0.32 : 0.2)), i = rough ? 0 : Math.round(D * 0.36), j = rough ? 0 : Math.round(D * 0.08), top = Y + D - j - H;
		const l0 = w ? 0 : a, r0 = o ? W : W - a, t0 = n ? 0 : i, b0 = s ? D : D - j;
		if (!only) {
			// The dark at its foot.
			g.fillStyle = 'rgba(8,6,5,.3)'; g.fillRect(X + l0, Y + D - j, r0 - l0, Math.round(D * 0.18)); g.fillStyle = 'rgba(8,6,5,.16)'; g.fillRect(X + l0, Y + D - j + Math.round(D * 0.18), r0 - l0, Math.round(D * 0.14));
		}
		if (w || o || !s) face(l0, r0 - l0);
		const across = (d: number, c0: string) => { if (w || o || !(n || s)) R(X + l0 + (w ? 0 : d), Y - H + i + d, r0 - l0 - (w ? 0 : d) - (o ? 0 : d), D - i - j - 2 * d, c0); };
		const along = (d: number, c0: string) => { if (n || s || !(w || o)) R(X + a + d, Y - H + t0 + (n ? 0 : d), W - 2 * a - 2 * d, b0 - t0 - (n ? 0 : d) - (s ? 0 : d), c0); };
		across(0, edge); along(0, edge); across(e, cap); along(e, cap);
		// Where walls stand side by side they are one mass.
		for (const [dx, dy, yes] of [[-1, -1, w && n], [1, -1, o && n], [-1, 1, w && s], [1, 1, o && s]] as const) if (yes && on(dx, dy)) R(dx < 0 ? X : X + a, dy < 0 ? Y - H : Y - H + i, W - a, dy < 0 ? D - j : D - i, cap);
		// The top of a thick wall is flagged.
		if (up === 'stone' && n && s && w && o) { const f = dark(cap, 0.22), m = (x >> 1) + y & 1 ? Math.round(W * 0.3) : Math.round(W * 0.75); R(X, Y - H + D - u, W, u, f); R(X + m, Y - H, u, D, f); }
		if (rough) {
			const m = mix(ground, ink, 0.55); for (const [p, q] of (x >> 1) + y & 1 ? [[5, 4], [14, 9], [19, 2]] : [[3, 10], [10, 3], [17, 12]]) R(X + p * u, Y - H + q * u, 3 * u, 2 * u, m);
			if (!w) R(X, Y - H, e, D, edge); if (!o) R(X + W - e, Y - H, e, D, edge); if (!n) R(X, Y - H, W, e, edge); if (!s) R(X, Y - H + D - e, W, e, edge);
		}
		return;
		/** Its face, towards you: in shade, for the light is on its top. */
		function face(from: number, wide: number) {
			const front = mix(dark(ground, 0.25), ink, 0.26), line = mix(dark(ground, 0.45), ink, 0.1);
			g.save(); g.beginPath(); g.rect(X + from, top, wide, H); g.clip();
			R(X, top, W, H, front);
			if (up === 'stone') {
				const h = Math.round(H / 3);
				for (let i = 0; i < 3; i++) { R(X, top + i * h, W, u, line); const off = (i + (x >> 1)) % 2 ? W / 4 : W * 3 / 4; R(Math.round(X + off), top + i * h, u, h, line); }
			} else if (up === 'timber' || up === 'fence') {
				for (let i = 0; i < 3; i++) R(Math.round(X + (i * W) / 3), top, u, H, line);
				if (up === 'timber') R(X, top, W, 2 * u, mix(front, ink, 0.25));
			} else if (up === 'glass') {
				R(X + 4 * u, top + 2 * u, W - 8 * u, H - 5 * u, mix(ground, ink, 0.8)); R(Math.round(X + W / 2 - u / 2), top + 2 * u, u, H - 5 * u, line); R(X + 4 * u, Math.round(top + H / 2 - u), W - 8 * u, u, line);
			} else if (up === 'door') {
				const wood = mix(ground, ink, 0.6);
				R(X + 3 * u, top + u, W - 6 * u, H - u, wood); for (let i = 1; i < 4; i++) R(Math.round(X + 3 * u + (i * (W - 6 * u)) / 4), top + u, u, H - u, line);
				R(X + 3 * u, Math.round(top + H * 0.45), W - 6 * u, 2 * u, line);
			} else for (const [a, b] of [[4, 3], [15, 6], [9, 1]]) R(X + a * u, top + b * u, 3 * u, 2 * u, line);
			R(X, top + H - u, W, u, dark(ground, 0.65));
			g.restore();
		}
	}
	if (isPiece(up)) {
		const same = (dx: number) => { const a = x + 2 * dx; return a >= 0 && a < l.cols && l.cells[y * l.cols + a].up === up; };
		return paintPiece(g, up, { X, Y, W, D, u, ink, ground, left: same(-1), right: same(1), turn: (x >> 1) + y }, mix);
	}
	const mid = X + W / 2, foot = Y + D * 0.84;
	if (!only && up !== 'arch') { g.fillStyle = 'rgba(8,6,5,.34)'; const w = W * (up === 'tree' ? 0.42 : up === 'low' || up === 'high' ? 0.46 : 0.24); g.beginPath(); g.ellipse(mid, foot, w, w * 0.42, 0, 0, 2 * Math.PI); g.fill(); }
	if (up === 'low' || up === 'high') {
		const w = W - 4 * u, d = Math.round(D * 0.62), a = X + 2 * u, b = Math.round(foot) - d - H;
		const top = mix(ground, ink, 0.34);
		R(a, b, w, d, top); R(a, b, w, u, mix(ground, ink, 0.6)); R(a, b + d, w, H, mix(dark(ground, 0.3), ink, 0.2)); R(a, b + d, w, u, mix(ground, ink, 0.5));
		letter(up === 'high' ? 0.8 : 0.86, b + d * 0.5 + l.font * k * 0.29, ink);
	} else if (up === 'tree') { letter(1.9, foot, dark(mix(ground, ink, 0.55), 0.3), 2 * u); letter(1.9, foot, ink, -u); } else letter(up === 'post' ? 1.5 : up === 'arch' ? 1.7 : 1.12, foot, ink);
}

/** All that stands, from the back to the front. */
export function paintRelief(g: CanvasRenderingContext2D, l: Lay) {
	for (let y = 0; y < l.rows; y++) for (let x = 0; x < l.cols; x++) if (l.cells[y * l.cols + x].up) stand(g, l, x, y);
}

/**
 * Paint again only the squares fire burns on, which it has moved on at: what is about each goes again too, in its
 * order, inside a square cut out for it, so a flame is still behind a wall that stands before it. `over` is what lies on top. How many fires there are.
 */
export function paintFires(g: CanvasRenderingContext2D, l: Lay, due: (up: Parameters<typeof tongueAt>[0], turn: number) => boolean, over: (g: CanvasRenderingContext2D, y: number) => void): number {
	let n = 0;
	for (let y = 0; y < l.rows; y++) for (let x = 0; x < l.cols; x++) {
		const c = l.cells[y * l.cols + x];
		if (!burns(c.up)) continue;
		n++;
		if (!due(c.up, (x >> 1) + y)) continue;
		const X = Math.round(x * l.cw * l.k), W = Math.round((x + 2) * l.cw * l.k) - X, Y = Math.round((y - 0.7) * l.lh * l.k), H = Math.round((y + 1.1) * l.lh * l.k) - Y;
		g.save(); g.beginPath(); // (a flame that leans reaches a little over its neighbours)
		const o = Math.round(W * 0.3); g.rect(X - o, Y, W + 2 * o, H); g.clip(); g.clearRect(X - o, Y, W + 2 * o, H);
		for (let b = Math.max(0, y - 2); b <= Math.min(l.rows - 1, y + 2); b++) for (let a = Math.max(0, x - 4); a <= Math.min(l.cols - 1, x + 5); a++) if (l.cells[b * l.cols + a].up) stand(g, l, a, b);
		over(g, y); g.restore();
	}
	return n;
}
