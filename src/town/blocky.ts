/**
 * blocky.ts - the people of the village in blocks, as the portraits and buttons are: whatever forms.ts draws is laid on
 * a grid of `GRID` to a square, a block to one flat colour, with one shadow down the right of everybody and their hats.
 */
import { drawForm, type Stand } from './forms.ts';

/** Blocks to a square of the map: two dots of a phone's screen each. */
export const GRID = 24;
/** Blocks round the square for what hangs over it, samples taken across a block, and dots across one in the picture kept. */
const OVER = 3, FINE = 6, LARGE = 4, WIDE = GRID + OVER * 2;
/** How much of a block has to be covered for it to be there, and how much more a gap or a mark counts for than the cloth it is in. */
const COVER = 0.5, MARK = 1.4;
const FLAME = '#ffc94d';

const rgb = (c: string) => { const m = /^#(..)(..)(..)/.exec(c); return m ? m.slice(1, 4).map((h) => parseInt(h, 16)) : (c.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number); };

/** Which colour each block is, -1 where there is nothing: `data` is the picture `FINE` times as large, `inks` its colours, the first `marks` of them marks. */
export function blocksOf(data: ArrayLike<number>, wide: number, fine: number, inks: number[][], marks: number): Int8Array {
	const out = new Int8Array(wide * wide).fill(-1), n = new Float64Array(inks.length);
	for (let y = 0; y < wide; y++) for (let x = 0; x < wide; x++) {
		n.fill(0); let covered = 0;
		for (let j = 0; j < fine; j++) for (let i = 0; i < fine; i++) {
			const p = ((y * fine + j) * wide * fine + x * fine + i) * 4;
			if (data[p + 3] < 128) continue;
			covered++;
			let best = 0, near = Infinity;
			for (let k = 0; k < inks.length; k++) { const c = inks[k], d = (c[0] - data[p]) ** 2 + (c[1] - data[p + 1]) ** 2 + (c[2] - data[p + 2]) ** 2; if (d < near) { near = d; best = k; } }
			n[best] += best < marks ? MARK : 1;
		}
		if (covered < fine * fine * COVER) continue;
		let best = 0;
		for (let k = 1; k < n.length; k++) if (n[k] > n[best]) best = k;
		out[y * wide + x] = best;
	}
	return out;
}

let bench: CanvasRenderingContext2D | null = null;
const kept = new Map<string, HTMLCanvasElement>();
/** Draw someone in the square `c` wide whose top left is (x, y). What is letters stays letters, and too small a square is drawn as it was. */
export function drawBlocky(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	if (o.form === 'letters' || c * Math.abs(g.getTransform().a) < GRID) { drawForm(g, x, y, c, o); return; }
	// (a foot goes three blocks at most, and lifts one: there is nothing to see between these)
	const stride = Math.round((o.stride ?? 0) * 3) / 3, swing = Math.round(o.swing ?? 0);
	const key = [o.form, o.way, stride, swing, o.ink, o.ground, o.shade, o.soft, o.trim, o.hat, o.hollow, o.staff].join();
	let t = kept.get(key);
	if (!t) {
		if (!bench) { const b = document.createElement('canvas'); b.width = b.height = WIDE * FINE; bench = b.getContext('2d', { willReadFrequently: true })!; }
		bench.clearRect(0, 0, WIDE * FINE, WIDE * FINE);
		drawForm(bench, OVER * FINE, OVER * FINE, GRID * FINE, { ...o, stride, swing, block: FINE });
		const marks = [o.ground, o.soft].filter((i): i is string => !!i), inks = [...marks, o.ink, o.shade, o.trim, FLAME].filter((i): i is string => !!i);
		const b = blocksOf(bench.getImageData(0, 0, WIDE * FINE, WIDE * FINE).data, WIDE, FINE, inks.map(rgb), marks.length);
		t = document.createElement('canvas'); t.width = t.height = WIDE * LARGE;
		const h = t.getContext('2d')!; h.scale(LARGE, LARGE);
		for (let r = 0; r < WIDE; r++) for (let i = 0; i < WIDE; i++) {
			const v = b[r * WIDE + i]; if (v < 0) continue;
			h.fillStyle = inks[v]; h.fillRect(i, r, 1, 1);
			if (!o.hollow && inks[v] !== o.ground && inks[v] !== o.shade && inks[v] !== FLAME && [1, 2].some((k) => i + k >= WIDE || b[r * WIDE + i + k] < 0)) { h.fillStyle = 'rgba(18,10,14,0.24)'; h.fillRect(i, r, 1, 1); }
		}
		if (kept.size > 600) kept.clear();
		kept.set(key, t);
	}
	// (between sizes, edges are softened by a dot: otherwise one eye comes out wider than the other)
	const u = c / GRID, dots = u * Math.abs(g.getTransform().a), smooth = g.imageSmoothingEnabled;
	g.imageSmoothingEnabled = Math.abs(dots - Math.round(dots)) > 0.01; g.drawImage(t, x - OVER * u, y - OVER * u, WIDE * u, WIDE * u); g.imageSmoothingEnabled = smooth;
}
