/**
 * ground.ts - the floor of a map seen aslant, in dots the size of the figures' own (sixteen to a square across, thirteen
 * deep): each material laid as it is worked (setts, boards, turf, flags), its edge with the next one ragged where it would
 * be, and light falling across it smoothly instead of a square at a time.
 */
import type { Cell } from './pterm.ts';
import { isWall, type Up } from './relief.ts';

type Rgb = [number, number, number];
/** A square of floor: what of, its two colours (deep, and light on it), how much light, where in the town, and whether the sky is over it. */
export interface Floor { mat: string; deep: Rgb; pale: Rgb; light: Rgb; wx: number; wy: number; open: boolean; seen: boolean; bare: boolean }
export interface GroundLook { floor: 'plain' | 'worked' | 'letters'; light: 'square' | 'smooth'; shadow: number; halo: number; /** For a slow phone: a light that changes is followed only once the walk is over. */ easy?: boolean; lamps: { x: number; y: number; c: Rgb; r: number }[] }
export const DW = 16, DH = 13;

const h2 = (x: number, y: number, k = 0) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + 7, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (t: number) => t * t * (3 - 2 * t);
export function vn(x: number, y: number, k: number): number {
	const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi), a = h2(xi, yi, k), b = h2(xi + 1, yi, k), c = h2(xi, yi + 1, k), d = h2(xi + 1, yi + 1, k);
	return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Loose ground, whose edges wander. */
const LOOSE = new Set(['grass', 'pasture', 'soil', 'mud', 'sand', 'gravel', 'clay', 'snow', 'leaves', 'pine', 'water', 'ice', 'cobble', 'reeds', 'tilled', 'wheat']);

/** How far a dot of the floor is from its deep colour to its pale one; below nought, towards the dark. (X, Y) in dots of the whole town. */
export function tone(mat: string, X: number, Y: number, t = 0): number {
	const big = vn(X / 22, Y / 16, 1), fine = h2(X, Y, 3);
	switch (mat) {
		case 'grass': case 'pasture': case 'reeds': case 'leaves': case 'pine': {
			let v = big > 0.62 ? 0.17 : big > 0.4 ? 0.1 : 0.03;
			// tufts: two blades and a stalk between
			const cx = Math.floor(X / 9), cy = Math.floor(Y / 6), r = h2(cx, cy, 5), px = X - cx * 9 - 1 - Math.floor(r * 40) % 5, py = Y - cy * 6 - 1;
			if (r < 0.42) { if ((px === 0 || px === 2) && py === 0 || px === 1 && (py === 1 || py === 2) || (px === 0 || px === 2) && py === 1 && r < 0.2) v += 0.3; else if (py === 3 && px >= 0 && px < 3) v -= 0.12; }
			return v + (fine > 0.94 ? 0.09 : 0);
		}
		case 'cobble': case 'gravel': {
			// setts: rounded, no two alike, dark between
			const g = mat === 'gravel', n = g ? 5 : 9, hgt = g ? 4 : 7, row = Math.floor((Y + (vn(X / 13, Y / 20, 14) * 3 | 0)) / hgt), yy = Y + (vn(X / 13, Y / 20, 14) * 3 | 0), off = (row & 1) * (n >> 1) + Math.floor(h2(0, row, 8) * 3), col = Math.floor((X + off) / n), s = h2(col, row, 9), px = mod(X + off, n) - (n - 1) / 2, py = mod(yy, hgt) - (hgt - 1) / 2;
			const d = (Math.abs(px) / (n / 2)) ** 3 + (Math.abs(py) / (hgt / 2)) ** 3;
			if (d > (g ? 0.62 : 0.8)) return -0.26;
			return 0.07 + s * 0.13 + (py < -hgt / 2 + 1.8 ? 0.1 : 0) - (d > 0.42 && py > 0 ? 0.07 : 0);
		}
		case 'wood': case 'teak': {
			const hgt = mat === 'teak' ? 4 : 5, row = Math.floor(Y / hgt), py = mod(Y, hgt), off = Math.floor(h2(1, row, 4) * 34), px = mod(X + off, 34), b = h2(Math.floor((X + off) / 34), row, 6);
			if (py === hgt - 1) return -0.38; if (px === 0) return -0.38;
			if ((px === 2 || px === 32) && py === 1) return -0.2;
			return 0.08 + b * 0.16 + (py === 0 ? 0.07 : 0) + (vn(X / 7, row * 5 + py, 7) > 0.68 ? -0.07 : 0);
		}
		case 'stone block': case 'limestone': case 'brick': case 'steel': case 'slate': case 'iron': case 'hull': {
			const small = mat === 'brick', w = small ? 12 : 22, hgt = small ? 6 : 13, row = Math.floor(Y / hgt), off = (row & 1) * (w >> 1), col = Math.floor((X + off) / w), px = mod(X + off, w), py = mod(Y, hgt), s = h2(col, row, 2);
			if (px === 0 || py === 0) return -0.3;
			const crack = s > 0.86 && Math.abs(px - 6 - py * 0.6 - (h2(py >> 1, col, 3) > 0.5 ? 1 : 0)) < 0.6 ? -0.2 : 0;
			return 0.07 + s * 0.13 + (py === 1 || px === 1 ? 0.09 : 0) - (py === hgt - 1 || px === w - 1 ? 0.05 : 0) + crack + (fine > 0.96 ? -0.07 : 0);
		}
		case 'water': {
			const y = Math.floor(Y / 3), w = vn(X / 9 + t * 0.35 * (y & 1 ? 1 : -1), y * 1.7, 12), b = big * 0.14;
			return b + (mod(Y, 3) === 0 && w > 0.66 ? 0.42 : mod(Y, 3) === 1 && w > 0.66 ? -0.12 : 0);
		}
		case 'ice': return 0.08 + big * 0.1 + (mod(X * 2 + Y * 3 + Math.floor(big * 20), 47) < 2 ? 0.35 : 0);
		case 'snow': return big > 0.6 ? 0.42 : big > 0.35 ? 0.3 : 0.17 + (fine > 0.985 ? 0.4 : 0);
		case 'wheat': { const px = mod(X + Math.round(Math.sin(t * 0.8 + Y / 9 + X / 20)), 3), r = h2(Math.floor(X / 3), Math.floor(Y / 7), 4), py = mod(Y + Math.floor(r * 7), 7); return px === 1 ? (py < 2 ? 0.75 : 0.35) : -0.05; }
		case 'tilled': { const py = mod(Y, 6); return py < 2 ? -0.25 : py === 3 && h2(Math.floor(X / 4), Math.floor(Y / 6), 5) > 0.45 && mod(X, 4) < 2 ? 0.75 : 0.08 + big * 0.06; }
		case 'carpet': { const a = mod(X, 12) - 6, b = mod(Y, 12) - 6, d = Math.abs(a) + Math.abs(b); return d === 5 ? 0.35 : d < 2 ? 0.5 : 0.06 + (mod(X + Y, 2) ? 0.05 : 0); }
		default: {
			// earth: trodden patches, a stone here and there with its shadow under it
			let v = big > 0.66 ? 0.17 : big > 0.42 ? 0.1 : 0.03;
			const cx = Math.floor(X / 11), cy = Math.floor(Y / 8), r = h2(cx, cy, 5), px = X - cx * 11 - Math.floor(r * 90) % 8, py = Y - cy * 8 - Math.floor(r * 300) % 6;
			if (r < 0.34 && px >= 0 && px < 2 + (r < 0.12 ? 1 : 0)) { if (py === 0) v += 0.3; else if (py === 1) v -= 0.17; }
			return v + (fine > 0.955 ? 0.08 : fine < 0.03 ? -0.08 : 0);
		}
	}
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

/** How tall a wall, a tree and the rest stand, in dots, where dot (dx, dy) of their square is under them: for the shadow they throw. */
function tall(u: Up | undefined, dx: number, dy: number, l: boolean, r: boolean, a: boolean, b: boolean): number {
	if (!u) return 0;
	if (isWall(u)) return dx >= (l ? 0 : 3) && dx < (r ? 16 : 13) && dy >= (a ? 0 : 5) && dy < (b ? 13 : 12) ? (u === 'fence' ? 5 : 11) : 0;
	if (u === 'tree') return Math.hypot(dx - 8, (dy - 8) * 1.2) < 6.5 ? 13 : 0;
	if (u === 'low' || u === 'high') return dx > 1 && dx < 15 && dy > 3 && dy < 12 ? (u === 'high' ? 8 : 4) : 0;
	return u === 'post' ? (Math.abs(dx - 8) < 2 && dy > 6 && dy < 11 ? 9 : 0) : 0;
}
/** How a square is worked, whatever the light: how far each dot is from the deep colour to the pale, which neighbour's floor it is of, and its shade. */
interface Work { k: Float32Array; from: Uint8Array; shade: Float32Array }
const SIDES = [[0, 0], [0, 1], [0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
/** The place in SIDES of each of three rows of three. */
const SIDE_AT = [5, 2, 6, 3, 0, 4, 7, 1, 8];
const UNDER = [[(_: number, j: number) => j > 9, 1], [(_: number, j: number) => j < 5, 2], [(i: number) => i < 3, 3], [(i: number) => i > 12, 4], [() => true, 1], [() => true, 4], [() => true, 2], [() => true, 3]] as const;
/** Where each of SIDES stands in three rows of three. */
const LIT = SIDES.map(([dx, dy]) => (dy + 1) * 3 + dx + 1);
/** How often small changes of light are followed, in ms. */
const FOLLOW = 640;
const mix = (h: number, v: number) => { h = Math.imul(h ^ v, 0x9e3779b1); return h ^ (h >>> 15); };
const rgb = (c: Rgb) => (Math.round(c[0]) << 16) ^ (Math.round(c[1]) << 8) ^ Math.round(c[2]);
const ids = new Map<string, number>(), idOf = (k: string) => { let n = ids.get(k); if (n === undefined) ids.set(k, n = ids.size + 1); return n; };
const matId = idOf, upId = (u: Up | undefined) => (u ? idOf(u) : 0);
/** Kept squares of floor, so that a step on repaints them from memory. */
const KEPT = 5000;

/** The floor of a grid, a dot to a pixel. A square is worked once and kept; it is painted again only when the light on it changes. */
export class Ground {
	private readonly works = new Map<string, Work>();
	/** What each square was last painted as: how it is worked and coloured, and the light on it. */
	private was = new Int32Array(0);
	private lit = new Int32Array(0);
	private img: ImageData | null = null;
	private hung: string | null = null;
	private ox = 0;
	private oy = 0;
	private litAt = 0;
	private slidAt = 0;
	/** The squares painted in the last go. */
	done = new Uint8Array(0);
	/** Whether the last go slid the floor, so that all of it is to be laid down again. */
	slid = false;

	forget() { this.was.fill(0); this.hung = null; }

	/** The same floor `dx`, `dy` squares on: what is painted slides along, and only what comes into sight is painted afresh. */
	private slide(dx: number, dy: number, W: number, rows: number) {
		const img = this.img!, px = new Uint32Array(img.data.buffer), iw = img.width;
		if (Math.abs(dx) >= W || Math.abs(dy) >= rows) { this.was.fill(0); return; }
		const move = (a: Uint32Array | Int32Array, w: number, h: number, mx: number, my: number, blank: boolean) => {
			for (let n = 0; n < h; n++) {
				const y = my > 0 ? n : h - 1 - n, from = y + my, x0 = Math.max(0, mx), x1 = Math.min(w, w + mx);
				if (from >= 0 && from < h) a.copyWithin(y * w + x0 - mx, from * w + x0, from * w + x1);
				else if (blank) { a.fill(0, y * w, (y + 1) * w); continue; }
				if (blank) { if (mx > 0) a.fill(0, y * w + w - mx, (y + 1) * w); else if (mx < 0) a.fill(0, y * w, y * w - mx); }
			}
		};
		move(px, iw, img.height, dx * DW, dy * DH, false); move(this.was, W, rows, dx, dy, true); move(this.lit, W, rows, dx, dy, true);
	}

	/** Paint what has changed; how many squares did. */
	paint(c: HTMLCanvasElement, cells: Cell[], cols: number, rows: number, o: GroundLook, now = performance.now()): number {
		if (!c.width || !c.height) return 0;
		const g = c.getContext('2d')!, W = cols >> 1;
		if (!this.img || this.img.width !== c.width || this.img.height !== c.height) { this.img = g.createImageData(c.width, c.height); this.was = new Int32Array(W * rows); this.lit = new Int32Array(W * rows); }
		let n = 0, lo = rows, hi = -1, first = -1, slid = false;
		const N = W * rows, floors: (Floor | undefined)[] = new Array(N), ups: (Up | undefined)[] = new Array(N), walls = new Uint8Array(N);
		for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < W; x++, i++) { const q = cells[y * cols + 2 * x]; floors[i] = q.floor; ups[i] = q.up; walls[i] = q.up && isWall(q.up) ? 1 : 0; if (first < 0 && q.floor) first = i; }
		if (first >= 0) {
			const f = floors[first]!, ox = f.wx - first % W, oy = f.wy - Math.floor(first / W);
			if (ox !== this.ox || oy !== this.oy) { this.slide(ox - this.ox, oy - this.oy, W, rows); slid = true; this.ox = ox; this.oy = oy; }
		}
		// What each square is, and the light on it; where either changed, it and those round it are painted again
		// (a flame's flicker and a passing cloud are followed now and then; a new light at once).
		this.slid = slid; if (slid) this.slidAt = now;
		const walking = now - this.slidAt < 400, follow = !(o.easy && walking) && now - this.litAt >= (walking ? 4 : N > 1500 ? 2 : 1) * FOLLOW, due = new Uint8Array(N); this.done = due; if (follow) this.litAt = now;
		let any = false;
		const round = (x: number, y: number, r0: number, r1: number) => { any = true; for (let b = Math.max(0, y - r0); b <= Math.min(rows - 1, y + r1); b++) for (let a = Math.max(0, x - r0); a <= Math.min(W - 1, x + r1); a++) due[b * W + a] = 1; };
		for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < W; x++, i++) {
			const f = floors[i]; let h = 1, l = 0;
			if (f) {
				h = mix(mix(mix(mix(matId(f.mat), f.wx * 4099 + f.wy), (f.seen ? 2 : 0) + (f.open ? 1 : 0)), upId(ups[i])), mix(rgb(f.deep), rgb(f.pale)));
				// (on a slow phone, walking, only a square new to sight is asked how it is lit)
				if (!(o.easy && walking && this.was[i] === h)) {
				const v = f.light, q = Math.min(255, Math.round((v[0] + v[1] + v[2]) * 9));
				// (the low bits hold how bright it is, to tell a flicker from a lamp brought in)
				l = mix((Math.round(v[0] * 28) << 20) ^ (Math.round(v[1] * 28) << 10) ^ Math.round(v[2] * 28), 5) & ~255 | q;
				} else l = this.lit[i];
			}
			// (a shadow falls two squares, to the right and down)
			if (this.was[i] !== h) { round(x, y, 1, 2); this.was[i] = h; this.lit[i] = l; }
			else if (this.lit[i] !== l && (follow || Math.abs((this.lit[i] & 255) - (l & 255)) > (o.easy && walking ? 60 : 24))) { round(x, y, 1, 1); this.lit[i] = l; }
		}
		if (slid) { lo = 0; hi = rows - 1; }
		if (!any) { if (slid) g.putImageData(this.img, 0, 0); return slid ? 1 : 0; }
		const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= rows ? undefined : floors[y * W + x]), up = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= rows ? undefined : ups[y * W + x]);
		const wall = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < rows && walls[y * W + x] === 1;
		const lights: Rgb[] = new Array(9), sides: Floor[] = new Array(9);
		for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < W; x++, i++) {
			if (!due[i]) continue;
			n++; lo = Math.min(lo, y); hi = Math.max(hi, y);
			const own = floors[i];
			if (!own) { this.fill(x, y, null, sides, null); continue; }
			const isW = walls[i] === 1, loose = !isW && LOOSE.has(own.mat), smooth = own.seen && !isW && o.light !== 'square';
			// (which floors its edges are of, how light falls there, and what throws a shadow on it)
			// At the very edge of sight, while the floor slides: what lies beyond is not known yet, and it is all to be done
			// again at the next step, so its own ground alone will do.
			const edge = slid && !isW && (x === 0 || y === 0 || x === W - 1 || y === rows - 1);
			if (edge) { for (let s = 0; s < 9; s++) { sides[s] = own; lights[LIT[s]] = own.light; } this.fill(x, y, plainWork(own, o), sides, null); this.was[i] = 0; continue; }
			let key = `${own.wx},${own.wy},${isW ? 1 : 0}${own.open ? 1 : 0}`;
			for (let s = 0; s < 9; s++) {
				const dx = SIDES[s][0], dy = SIDES[s][1], q = s ? at(x + dx, y + dy) : own, clear = !!q && (!s || !wall(x + dx, y + dy));
				const joins = clear && s > 0 && (isW ? s < 5 : loose && q!.mat !== own.mat && LOOSE.has(q!.mat));
				sides[s] = joins ? q! : own; key += joins ? matId(q!.mat) + '/' : '-';
				if (smooth) lights[LIT[s]] = clear && q!.seen && !(dx && dy && wall(x + dx, y) && wall(x, y + dy)) ? q!.light : own.light;
			}
			key += own.mat; for (let b = -2; b <= 1; b++) for (let a = -2; a <= 1; a++) key += upId(up(x + a, y + b)).toString(36);
			let w = this.works.get(key);
			if (!w) { if (this.works.size > KEPT) this.works.clear(); this.works.set(key, w = work(own, sides, isW, up, wall, x, y, o)); }
			this.fill(x, y, w, sides, smooth ? lights : null);
		}
		if (hi >= lo) g.putImageData(this.img, 0, 0, 0, lo * DH, c.width, (hi - lo + 1) * DH);
		return n;
	}

	private fill(x: number, y: number, w: Work | null, sides: Floor[], lights: Rgb[] | null) {
		const out = this.img!.data, iw = this.img!.width, seen = !!sides[0]?.seen;
		for (let j = 0; j < DH; j++) {
			let dst = ((y * DH + j) * iw + x * DW) * 4;
			if (!w) { out.fill(0, dst, dst + DW * 4); continue; }
			const fy = (j + 0.5) / DH - 0.5, cy = fy < 0 ? 0 : 3, v = fy < 0 ? fy + 1 : fy;
			let r = 0, g = 0, b = 0, dr = 0, dg = 0, db = 0;
			for (let i = 0; i < DW; i++, dst += 4) {
				const at = j * DW + i, f = sides[w.from[at]], D = f.deep, P = f.pale, k = w.k[at], sh = seen ? w.shade[at] : 1, p = k < 0 ? 0 : k, e = (k < 0 ? 1 + k : 1) * sh;
				if (!lights) { r = f.light[0]; g = f.light[1]; b = f.light[2]; }
				else if (i === 0 || i === DW / 2) {
					// (even steps of light along each half of the row)
					const q = cy + (i ? 1 : 0), A = lights[q], B = lights[q + 1], C = lights[q + 3], E = lights[q + 4], m = 1 - v, u = i ? 0.5 / DW : 0.5 + 0.5 / DW;
					const r0 = A[0] * m + C[0] * v, r1 = B[0] * m + E[0] * v, g0 = A[1] * m + C[1] * v, g1 = B[1] * m + E[1] * v, b0 = A[2] * m + C[2] * v, b1 = B[2] * m + E[2] * v;
					dr = (r1 - r0) / DW; dg = (g1 - g0) / DW; db = (b1 - b0) / DW; r = r0 + (r1 - r0) * u; g = g0 + (g1 - g0) * u; b = b0 + (b1 - b0) * u;
				} else { r += dr; g += dg; b += db; }
				out[dst] = (D[0] + (P[0] - D[0]) * p) * e * r;
				out[dst + 1] = (D[1] + (P[1] - D[1]) * p) * e * g;
				out[dst + 2] = (D[2] + (P[2] - D[2]) * p) * e * b * (sh < 1 ? 1.12 : 1);
				out[dst + 3] = 255;
			}
		}
	}

	/** The glow round the flames, over everything. */
	air(c: HTMLCanvasElement, cells: Cell[], cols: number, rows: number, o: GroundLook) {
		if (!c.width || !c.height) return;
		const first = cells.find((q) => q.floor), i0 = first ? cells.indexOf(first) : 0;
		const sign = o.halo && first?.floor && o.lamps.length ? `${o.halo}|${first.floor.wx - ((i0 % cols) >> 1)},${first.floor.wy - Math.floor(i0 / cols)}|${o.lamps.map((l) => `${l.x},${l.y}`).join(' ')}` : '';
		if (sign === this.hung) return;
		const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); this.hung = sign; c.style.display = sign ? 'block' : 'none';
		if (!sign) return;
		const ox = first!.floor!.wx - ((i0 % cols) >> 1), oy = first!.floor!.wy - Math.floor(i0 / cols);
		for (const l of o.lamps) { const s = glow(c.ownerDocument, l, o.halo); g.drawImage(s, (l.x - ox) * DW + 8 - s.width / 2, (l.y - oy) * DH + 1 - s.height / 2); }
	}
}

const GLOWS = new Map<string, HTMLCanvasElement>();
/** One flame's glow, in rings of dots. */
function glow(doc: Document, l: GroundLook['lamps'][number], halo: number): HTMLCanvasElement {
	const key = `${l.r},${l.c},${halo}`, had = GLOWS.get(key); if (had) return had;
	const R = Math.ceil(l.r * DW), c = doc.createElement('canvas'); c.width = c.height = 2 * R;
	const g = c.getContext('2d')!, img = g.createImageData(2 * R, 2 * R);
	for (let y = 0; y < 2 * R; y++) for (let x = 0; x < 2 * R; x++) {
		const d = Math.hypot(x - R, (y - R) * 1.15) / (l.r * DW); if (d >= 1) continue;
		const a = Math.max(0, Math.round((1 - d) ** 2 * 5 + BAYER[(x & 3) + (y & 3) * 4] * 0.8)) / 5 * halo;
		img.data.set([...l.c, a * 255], (y * 2 * R + x) * 4);
	}
	g.putImageData(img, 0, 0); GLOWS.set(key, c); return c;
}

/** The plain working of a square of the town in one material, kept: `ahead` prepares those soon to be seen. */
const tones = new Map<string, Float32Array>();
function toneOf(mat: string, wx: number, wy: number): Float32Array {
	const key = `${mat},${wx},${wy}`; let k = tones.get(key); if (k) return k;
	if (tones.size > 3 * KEPT) tones.clear();
	k = new Float32Array(DW * DH); for (let j = 0, at = 0; j < DH; j++) for (let i = 0; i < DW; i++) k[at++] = tone(mat, wx * DW + i, wy * DH + j);
	tones.set(key, k); return k;
}
/** Prepare a square's floor before it is seen; whether there was anything to do. */
export function ahead(mat: string, wx: number, wy: number): boolean { if (tones.has(`${mat},${wx},${wy}`)) return false; toneOf(mat, wx, wy); return true; }

/** A square in its own ground alone: no neighbour's edge, no shadow. */
function plainWork(own: Floor, o: GroundLook): Work {
	const n = DW * DH, t = toneOf(own.mat, own.wx, own.wy), k = new Float32Array(n);
	for (let i = 0; i < n; i++) k[i] = o.floor === 'letters' ? 0.06 + Math.max(-0.06, t[i] * 0.4) : t[i];
	return { k, from: NONE, shade: ALL };
}
const NONE = new Uint8Array(DW * DH), ALL = new Float32Array(DW * DH).fill(1);

function work(own: Floor, sides: Floor[], isW: boolean, up: (x: number, y: number) => Up | undefined, wall: (x: number, y: number) => boolean, x: number, y: number, o: GroundLook): Work {
	const n = DW * DH, w: Work = { k: new Float32Array(n), from: new Uint8Array(n), shade: new Float32Array(n).fill(1) }, loose = LOOSE.has(own.mat) && sides.some((f) => f.mat !== own.mat);
	// (the sun is up and to the left: only what stands there can shade this square)
	const sun = o.shadow && own.open && [[-1, -1], [0, -1], [-1, 0], [0, 0]].some(([a, b]) => up(x + a, y + b));
	const ks = sides.map((f) => (o.floor === 'plain' ? null : toneOf(f.mat, own.wx, own.wy)));
	for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
		const at = j * DW + i, X = own.wx * DW + i, Y = own.wy * DH + j;
		let s = 0;
		// (under a wall the floors on either side of it meet)
		if (isW) s = UNDER.find(([on, q]) => on(i, j) && sides[q] !== own)?.[1] ?? 0;
		else if (loose) {
			const a = Math.round(i + (vn(X / 6, Y / 5, 31) - 0.5) * 13), b = Math.round(j + (vn(X / 6, Y / 5, 32) - 0.5) * 11);
			s = SIDE_AT[(b < 0 ? 0 : b >= DH ? 6 : 3) + (a < 0 ? 0 : a >= DW ? 2 : 1)];
		}
		w.from[at] = s;
		const k = ks[s]?.[at] ?? 0;
		w.k[at] = o.floor === 'worked' ? k : o.floor === 'letters' ? 0.06 + Math.max(-0.06, k * 0.4) : 0.05 + (vn(X / 22, Y / 16, 1) > 0.55 ? 0.05 : 0);
		// Shade: what stands between here and the sun.
		if (sun) for (let d = 2; d <= 12 * o.shadow; d += 2) {
			const px = i - d * 0.8, py = j - d * 0.5, a = x + Math.floor(px / DW), b = y + Math.floor(py / DH), u = up(a, b);
			if (u && tall(u, px - (a - x) * DW, py - (b - y) * DH, wall(a - 1, b), wall(a + 1, b), wall(a, b - 1), wall(a, b + 1)) * o.shadow >= d) { w.shade[at] = 0.6; break; }
		}
	}
	return w;
}
