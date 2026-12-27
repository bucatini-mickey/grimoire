/**
 * ground.ts - the floor of a map seen aslant, in dots the size of the figures' own (sixteen to a square across, thirteen
 * deep): each material laid as it is worked (setts, boards, turf, flags), its edge with the next one ragged where it would
 * be, and light falling across it smoothly instead of a square at a time.
 */
import type { Cell } from './pterm.ts';
import { isWall } from './relief.ts';

type Rgb = [number, number, number];
/** A square of floor: what of, its two colours (deep, and light on it), how much light, where in the town, and whether the sky is over it. */
export interface Floor { mat: string; deep: Rgb; pale: Rgb; light: Rgb; wx: number; wy: number; open: boolean; seen: boolean; bare: boolean }
export interface GroundLook { floor: 'plain' | 'worked' | 'letters'; light: 'square' | 'smooth' | 'bands'; shadow: number; mist: number; halo: number; dapple: number; t: number; lamps: { x: number; y: number; c: Rgb; r: number }[] }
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

/** Paint the floor of a grid, a dot to a pixel. */
export function paintGround(img: ImageData, cells: Cell[], cols: number, rows: number, o: GroundLook) {
	const W = cols >> 1, out = img.data, iw = img.width, at = (x: number, y: number): Floor | undefined => (x < 0 || y < 0 || x >= W || y >= rows ? undefined : cells[y * cols + 2 * x].floor), up = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= rows ? undefined : cells[y * cols + 2 * x].up);
	const wall = (x: number, y: number) => isWall(up(x, y));
	// How tall what stands on a dot is, in dots, for the shadow it throws.
	const tall = (px: number, py: number) => {
		const x = Math.floor(px / DW), y = Math.floor(py / DH), u = up(x, y); if (!u) return 0;
		const dx = px - x * DW, dy = py - y * DH;
		if (isWall(u)) { const l = wall(x - 1, y) ? 0 : 3, r = wall(x + 1, y) ? 16 : 13, a = wall(x, y - 1) ? 0 : 5, b = wall(x, y + 1) ? 13 : 12; return dx >= l && dx < r && dy >= a && dy < b ? (u === 'fence' ? 5 : 11) : 0; }
		if (u === 'tree') return Math.hypot(dx - 8, (dy - 8) * 1.2) < 6.5 ? 13 : 0;
		if (u === 'low' || u === 'high') return dx > 1 && dx < 15 && dy > 3 && dy < 12 ? (u === 'high' ? 8 : 4) : 0;
		return u === 'post' ? (Math.abs(dx - 8) < 2 && dy > 6 && dy < 11 ? 9 : 0) : 0;
	};
	for (let y = 0; y < rows; y++) for (let x = 0; x < W; x++) {
		const own = at(x, y);
		if (!own) { for (let j = 0; j < DH; j++) out.fill(0, ((y * DH + j) * iw + x * DW) * 4, ((y * DH + j) * iw + (x + 1) * DW) * 4); continue; }
		const isW = wall(x, y);
		// The light at the square's corners: the mean of the squares that meet there and are not shut off by a wall.
		const near = (dx: number, dy: number): Floor => { const f = at(x + dx, y + dy); return f && !wall(x + dx, y + dy) && f.seen === own.seen && !(dx && dy && wall(x + dx, y) && wall(x, y + dy)) ? f : own; };
		const lights = o.light === 'square' ? null : [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => near(dx, dy).light));
		for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
			const X = own.wx * DW + i, Y = own.wy * DH + j;
			let f = own;
			if (isW) {
				// (under a wall the floors on either side of it meet)
				const c = [[j > 9, 0, 1], [j < 5, 0, -1], [i < 3, -1, 0], [i > 12, 1, 0], [true, 0, 1], [true, 1, 0], [true, 0, -1], [true, -1, 0]] as const;
				for (const [ok, dx, dy] of c) { const q = ok && !wall(x + dx, y + dy) ? at(x + dx, y + dy) : undefined; if (q) { f = q; break; } }
			} else if (LOOSE.has(own.mat)) {
				const a = Math.round(i + (vn(X / 6, Y / 5, 31) - 0.5) * 13), b = Math.round(j + (vn(X / 6, Y / 5, 32) - 0.5) * 11), dx = a < 0 ? -1 : a >= DW ? 1 : 0, dy = b < 0 ? -1 : b >= DH ? 1 : 0;
				if (dx || dy) { const q = at(x + dx, y + dy); if (q && !wall(x + dx, y + dy) && LOOSE.has(q.mat) && q.seen === own.seen) f = q; }
			}
			let L = isW ? f.light : own.light;
			let r = L[0], g = L[1], b = L[2];
			if (lights && !isW) {
				const fx = (i + 0.5) / DW - 0.5, fy = (j + 0.5) / DH - 0.5, cx = fx < 0 ? 0 : 1, cy = fy < 0 ? 0 : 1, u = fx < 0 ? fx + 1 : fx, v = fy < 0 ? fy + 1 : fy;
				const A = lights[cy * 3 + cx], B = lights[cy * 3 + cx + 1], C = lights[(cy + 1) * 3 + cx], D = lights[(cy + 1) * 3 + cx + 1], w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v;
				r = A[0] * w0 + B[0] * w1 + C[0] * w2 + D[0] * w3; g = A[1] * w0 + B[1] * w1 + C[1] * w2 + D[1] * w3; b = A[2] * w0 + B[2] * w1 + C[2] * w2 + D[2] * w3;
				if (o.light === 'bands') { const m = Math.max(r, g, b, 0.001), s = 7, q = Math.max(0.35, Math.round(m * s + BAYER[(X & 3) + (Y & 3) * 4] * 0.55)) / s, k = q / m; r *= k; g *= k; b *= k; }
			}
			let k = o.floor === 'worked' ? tone(f.mat, X, Y, o.t) : o.floor === 'letters' ? 0.06 + Math.max(-0.06, tone(f.mat, X, Y, o.t) * 0.4) : 0.05 + (vn(X / 22, Y / 16, 1) > 0.55 ? 0.05 : 0);
			// Shade: what stands between here and the sun; and the dark in the corner by a wall.
			let sh = 1;
			if (o.shadow && own.open && own.seen) { const px = x * DW + i, py = y * DH + j; for (let n = 2; n <= 12 * o.shadow; n += 2) { const T = tall(px - n * 0.8, py - n * 0.5); if (T * o.shadow >= n) { sh = 0.6; break; } } }
			if (o.dapple && own.open && own.seen) { const c = vn(X / 70 + o.t * 0.05, Y / 55, 41) * 0.7 + vn(X / 25 + o.t * 0.07, Y / 20, 42) * 0.3; if (c > 0.56) sh *= 1 - o.dapple * (c > 0.62 ? 1 : 0.5); }
			const dst = ((y * DH + j) * iw + x * DW + i) * 4, d = k < 0 ? 1 + k : 1, p = k < 0 ? 0 : k;
			for (let n = 0; n < 3; n++) { const c = (f.deep[n] + (f.pale[n] - f.deep[n]) * p) * d; out[dst + n] = c * (n === 0 ? r : n === 1 ? g : b) * (n === 2 && sh < 1 ? sh * 1.12 : sh); }
			out[dst + 3] = 255;
		}
	}
}

/** What hangs in the air over it: mist lying low, and the glow round a flame. */
export function paintAir(img: ImageData, cells: Cell[], cols: number, rows: number, o: GroundLook) {
	const W = cols >> 1, out = img.data, iw = img.width; out.fill(0);
	for (let y = 0; y < rows; y++) for (let x = 0; x < W; x++) {
		const f = cells[y * cols + 2 * x].floor; if (!f || !f.seen) continue;
		for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
			const X = f.wx * DW + i, Y = f.wy * DH + j, dst = ((y * DH + j) * iw + x * DW + i) * 4, by = BAYER[(X & 3) + (Y & 3) * 4];
			let a = 0, r = 0, g = 0, b = 0;
			if (o.mist && f.open) { const m = vn(X / 60 + o.t * 0.12, Y / 22, 51) * 0.65 + vn(X / 24 - o.t * 0.09, Y / 10, 52) * 0.35, q = Math.max(0, Math.min(3, Math.floor((m - 0.52) * 16 + by * 0.9))) / 3; a = q * o.mist; r = 150 * Math.min(1.2, f.light[0] + 0.25); g = 164 * Math.min(1.2, f.light[1] + 0.25); b = 186 * Math.min(1.2, f.light[2] + 0.28); }
			if (o.halo) for (const l of o.lamps) { const d = Math.hypot((X - l.x * DW - 8), (Y - l.y * DH - 1) * 1.15) / (l.r * DW); if (d < 1) { const q = Math.max(0, Math.round((1 - d) ** 2 * 5 + by * 0.8)) / 5 * o.halo; if (q > 0) { const s = a + q * (1 - a); r = (r * a * (1 - q) + l.c[0] * q) / s; g = (g * a * (1 - q) + l.c[1] * q) / s; b = (b * a * (1 - q) + l.c[2] * q) / s; a = s; } } }
			out[dst] = r; out[dst + 1] = g; out[dst + 2] = b; out[dst + 3] = a * 255;
		}
	}
}
