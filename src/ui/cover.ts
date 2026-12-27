/**
 * cover.ts - the book before it is opened: bound in calf, lying shut on a table and seen a little aslant, as the
 * village is. Its rounded spine with raised bands at the left, the pages between the boards at its foot and fore-edge,
 * a diaper of lozenges tooled into the leather, brass at the corners and two straps with their clasps. A picture and
 * no more: the page beneath hears the tap that opens it (ascii.ts coverRow).
 */
import { texturaPixels } from './ascii.ts';

declare const __TITLE__: { w: number; h: number; a: number[][] } | undefined;
type C = readonly number[];

const hash = (x: number, y: number, k: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number, k: number): number {
	const xi = Math.floor(x), yi = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), fx = s(x - xi), fy = s(y - yi);
	const a = hash(xi, yi, k), b = hash(xi + 1, yi, k), c = hash(xi, yi + 1, k), d = hash(xi + 1, yi + 1, k);
	return a + (b - a) * fx + (c + (d - c) * fx - a - (b - a) * fx) * fy;
}
/** Few tones, as if from a small box of paints. */
const step = (v: number, n = 9) => Math.round(v * n) / n;

const CALF = [108, 54, 34], BRASS = [196, 152, 70], PAGE = [226, 211, 176], WOOD = [50, 35, 25];
const DEEP = 8;
/** The spine's width. */
export const SPINE = 10;

/** Where the book lies on a table `W` by `H` of its pixels: its front board. */
export function bookAt(W: number, H: number) {
	const w = Math.min(W - 9, Math.round((H - 46) / 1.38)), h = Math.min(H - 46, Math.round(w * 1.5));
	return { x: Math.floor((W - w - 3) / 2), y: Math.max(6, Math.floor((H - h - DEEP - 22) / 2)), w, h };
}

/** How large one of its pixels is on a screen `w` by `h`: a whole number of the screen's own, so that all are of a size. */
export const cellOf = (w: number, h: number, dpr: number) => Math.max(1, Math.floor(Math.min(w / 122, h / 184) * dpr)) / dpr;

/** Every pixel of it, `W` by `H`. */
export function coverPixels(W: number, H: number): Uint8ClampedArray {
	const px = new Uint8ClampedArray(W * H * 4), { x: X, y: Y, w, h } = bookAt(W, H);
	const put = (x: number, y: number, c: C, k = 1) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; for (let n = 0; n < 3; n++) px[i + n] = c[n] * k; px[i + 3] = 255; };
	const T = typeof __TITLE__ !== 'undefined' ? __TITLE__ : undefined;
	// The table: boards running across, the candle's light on them, the book's shadow to the right and below.
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const board = Math.floor(y / 26), seam = y % 26 === 0 || (y % 26 < 26 && (x + board * 83) % 170 === 0);
		const grain = noise(x / 34, y / 2.2 + board * 9, 11) * 0.6 + noise(x / 8, y / 1.4, 12) * 0.4;
		const far = Math.hypot((x - W * 0.42) / (W * 0.75), (y - H * 0.4) / (H * 0.75));
		const sx = x - X - w - 3, sy = y - Y - h - DEEP, under = x > X + 3 && y > Y + 8 ? Math.max(sx, sy, 0) : 99;
		put(x, y, WOOD, step((seam ? 0.45 : 0.78 + grain * 0.5) * (1.12 - far * 0.62), 14) * (under < 7 ? 0.42 + under * 0.075 : 1));
	}
	// The board beneath, and the pages on it, a line to every few leaves; paler where they catch the light.
	for (let y = Y + 5; y < Y + h + DEEP; y++) for (let x = X + 2; x < X + w + 3; x++) {
		const d = y - (Y + h), fore = x - (X + w), last = d >= DEEP - 2 || fore >= 2;
		if (d < 0 && fore < 0) continue;
		if (last) put(x, y, CALF, d >= DEEP - 1 || x === X + w + 2 ? 0.45 : 0.72);
		else if (x < X + SPINE - 1) put(x, y, CALF, 0.5);
		else put(x, y, PAGE, (d >= 0 ? [0.5, 0.94, 0.78, 0.98, 0.72, 0.88][d] ?? 0.8 : fore ? 0.74 : 0.92) * (0.93 + hash(x >> 1, d >= 0 ? d : y, 5) * 0.09));
	}
	const L = X + SPINE + 2, R = X + w - 1, B = Y + h - 1, bw = R - L + 1;
	const titleY = Y + Math.round(h * 0.16), th = T?.h ?? 0;
	const panel = { x0: L + 9, x1: R - 9, y0: titleY + th + 12, y1: B - 10 };
	// The leather: mottled, rubbed at its edges; the spine a half-round, raised over its cords.
	for (let y = Y; y <= B; y++) for (let x = X; x <= R; x++) {
		const m = noise(x / 9, y / 7, 3) * 0.6 + noise(x / 2.3, y / 2.3, 4) * 0.4;
		let k = 0.86 + m * 0.26, c: C = CALF;
		if (x < X + SPINE) {
			const u = (x - X) / (SPINE - 1), v = y - Y, gap = h / 6, r = v % gap, band = v > gap / 2 && v < h - gap / 2 && Math.abs(((v + gap / 2) % gap) - gap / 2) < 2 && r >= 0;
			k *= 0.5 + Math.sin(Math.PI * (0.12 + u * 0.8)) * 0.52; if (band) k *= Math.abs(((v + gap / 2) % gap) - gap / 2) < 1 ? 1.38 : 1.16; else if (Math.abs(((v + gap / 2) % gap) - gap / 2) < 3 && v > gap / 2 && v < h - gap / 2) k *= 0.72;
			if ((x === X) && (y < Y + 1 || y > B - 1)) continue;
		} else if (x < L) k *= x === L - 1 ? 0.66 : 0.4;
		else {
			const e = Math.min(x - L, R - x, y - Y, B - y);
			if (y === Y || x === R) k *= 1.3; else if (e < 2) k *= 1.14;
			if (y === B) k *= 0.62;
			// two fillets round the board, pressed in: a dark line, a light one under it
			if (e === 5 || e === 8) k *= 0.55; else if (e === 6 || e === 9) k *= 1.14;
			// the diaper: a net of lozenges below the title, a stud where its lines cross
			if (x >= panel.x0 && x <= panel.x1 && y >= panel.y0 && y <= panel.y1) {
				const edge = Math.min(x - panel.x0, panel.x1 - x, y - panel.y0, panel.y1 - y);
				const cx = Math.round((panel.x0 + panel.x1) / 2), cy = Math.round((panel.y0 + panel.y1) / 2), a = Math.abs(x - cx), b = Math.abs(y - cy), n = 16;
				if (edge === 0) k *= 0.55; else if (edge === 1) k *= 1.12;
				else if (edge > 1) {
					const p = (a + b) % n, q = (((a - b) % n) + n) % n;
					if (p === n / 2 || q === n / 2) k *= 0.62; else if (p === n / 2 + 1 || q === n / 2 + 1) k *= 1.1;
					if ((a % n) + (b % n) < 2 && (a / n + b / n) % 1 === 0 && !((a + b) / n % 2)) k *= 1.3;
				}
			}
			// old blood, low at the fore-edge
			const s = noise(x / 7, y / 6, 9) + noise(x / 2, y / 2, 10) * 0.25;
			if (s > 1.02 - Math.max(0, (y - Y) / h - 0.6) * 0.5 && x > L + bw * 0.45 && y > Y + h * 0.62) { c = [92, 20, 16]; k *= 0.92; }
		}
		put(x, y, c, step(k, 12));
	}
	// Brass: a plate over each corner, a boss in the middle of the net.
	const brass = (x: number, y: number, k: number) => put(x, y, BRASS, k);
	for (const [cx, cy, ix, iy] of [[L, Y, 1, 1], [R, Y, -1, 1], [L, B, 1, -1], [R, B, -1, -1]] as const) for (let j = 0; j < 15; j++) for (let i = 0; i < 15 - j; i++) {
		const rim = i + j === 14 || i === 0 || j === 0, x = cx + ix * i, y = cy + iy * j, stud = Math.hypot(i - 4, j - 4);
		if (i + j > 11 && (i + j) % 2 && Math.abs(i - j) % 4 === 0) continue;
		brass(x, y, stud < 1.6 ? (i + j < 8 === (iy > 0) ? 1.3 : 1.05) : stud < 2.6 ? 0.5 : rim ? (j === 0 && iy > 0) || (i === 0 && ix < 0) ? 1.2 : 0.62 : 0.84 + hash(x, y, 7) * 0.14);
	}
	const mx = Math.round((panel.x0 + panel.x1) / 2), my = Math.round((panel.y0 + panel.y1) / 2);
	if (panel.y1 - panel.y0 > 24) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
		const d = Math.abs(i) + Math.abs(j), r = Math.hypot(i, j); if (d > 7) { if (d === 8) put(mx + i, my + j, CALF, 0.45); continue; }
		brass(mx + i, my + j, r < 2.7 ? (i + j < -1 ? 1.36 : i + j > 2 ? 0.74 : 1.12) : r < 3.7 ? 0.5 : d === 7 ? (j < 0 ? 1.12 : 0.58) : 0.88);
	}
	// Two straps over the fore-edge, each with its clasp.
	for (const f of [0.3, 0.72]) {
		const y0 = Y + Math.round(h * f) + (f < 0.5 ? 6 : 0);
		for (let j = 0; j < 8; j++) for (let x = R - 12; x <= X + w + 3; x++) {
			const plate = x < R - 5, lip = j === 0 || j === 7;
			if (x === R - 12 && lip) continue;
			if (plate) brass(x, y0 + j, (x === R - 9 && (j === 3 || j === 4)) ? 0.4 : lip ? (j ? 0.55 : 1.24) : 0.92); else put(x, y0 + j, CALF, lip ? 0.36 : x > R ? 0.5 : j === 1 ? 0.84 : 0.66);
		}
		for (let x = R - 12; x <= X + w + 3; x++) { const i = ((y0 + 8) * W + x) * 4; for (let n = 0; n < 3; n++) px[i + n] *= 0.6; }
	}
	// The name in black-letter, gilt and pressed into the calf, blood on some of it.
	if (T) {
		const tx = L + Math.floor((bw - T.w) / 2), A = (x: number, y: number) => T.a[y]?.[x] ?? 0;
		for (let y = -1; y < T.h + 2; y++) for (let x = -1; x < T.w + 2; x++) {
			const a = A(x, y), wet = hash(x >> 2, y >> 2, 21) < 0.22 + x * 0.004 && x > T.w * 0.45;
			if (a > 70) put(tx + x, titleY + y, wet ? [186, 44, 34] : a > 200 ? [250, 232, 186] : a > 130 ? [218, 172, 88] : [150, 108, 48], wet && a <= 180 ? 0.7 : 1);
			else if (A(x - 1, y - 1) > 110) put(tx + x, titleY + y, [34, 14, 9]);
		}
		for (const [f, len] of [[0.58, 6], [0.72, 3], [0.9, 8]] as const) {
			const x = Math.floor(T.w * f); let foot = -1;
			for (let y = T.h - 1; y >= 0; y--) if (A(x, y) > 140) { foot = y; break; }
			if (foot >= 0) for (let d = 1; d <= len; d++) put(tx + x, titleY + foot + d, [176, 38, 30], d === len ? 1.1 : 0.85);
		}
	}
	const say = texturaPixels('Tap to open', 0);
	if (say) { const sx = Math.floor((W - say.w) / 2), sy = Math.min(H - 15, Y + h + DEEP + 9); say.at.forEach((r, y) => r.forEach((p, x) => { if (p) { put(sx + x + 1, sy + y + 1, [18, 10, 6]); } })); say.at.forEach((r, y) => r.forEach((p, x) => { if (p) put(sx + x, sy + y, [214, 170, 92]); })); }
	return px;
}

let canvas: HTMLCanvasElement | null = null, drawnAt = '';
/** Lay the shut book over the page, or take it away. */
export function showCover(on: boolean) {
	if (!on) { if (canvas) canvas.hidden = true; return; }
	if (!canvas) {
		canvas = document.createElement('canvas'); canvas.id = 'cover'; canvas.setAttribute('aria-hidden', 'true');
		canvas.style.cssText = 'position:fixed;left:0;top:0;z-index:30;pointer-events:none;image-rendering:pixelated';
		document.body.append(canvas);
		addEventListener('resize', () => { if (canvas && !canvas.hidden) showCover(true); });
	}
	canvas.hidden = false;
	const dpr = devicePixelRatio || 1, s = cellOf(innerWidth, innerHeight, dpr), W = Math.ceil(innerWidth / s), H = Math.ceil(innerHeight / s), key = W + 'x' + H + '@' + s;
	if (key === drawnAt) return;
	drawnAt = key;
	canvas.width = W; canvas.height = H; canvas.style.width = W * s + 'px'; canvas.style.height = H * s + 'px';
	const g = canvas.getContext('2d')!, img = g.createImageData(W, H); img.data.set(coverPixels(W, H)); g.putImageData(img, 0, 0);
}
