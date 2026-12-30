/**
 * blocky.ts - the people of the village on the map, in blocks as the portraits and buttons are: the drawings of drawn.ts
 * in each one's colour, their feet moved as they walk, and the hats of forms.ts laid on the same grid of `GRID` to a square.
 */
import { DRAWN, SECOND } from './drawn.ts';
import { drawHat, drawLetters, type Form, type Stand } from './forms.ts';

/** Blocks to a square of the map: two dots of a phone's screen each. */
export const GRID = 24;
/** Blocks round the square for what hangs over it, samples taken across a block, and dots across one in the picture kept. */
const OVER = 6, FINE = 6, LARGE = 4, WIDE = GRID + OVER * 2;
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

type Drawn = Exclude<Form, 'letters' | 'glyph'>;
/** The row a hem ends above, and the rows a hat takes out of somebody for the two of them to be nearer a square. */
const FEET = 21, BODY = 9, SHORTER = 2;
/** They have no feet: they lean as they go. */
const FOOTLESS: readonly Form[] = ['pawn', 'bishop'];
const EMPTY = '.'.repeat(GRID);

/** Which rows of a body are missed least, in all three views: those most like the one above. */
export function spareRows(form: Drawn): number[] {
	const cost = (y: number) => DRAWN[form].reduce((n, f) => n + [...f[y]].filter((c, x) => c !== f[y - 1][x]).length, 0);
	return Array.from({ length: FEET - 1 - BODY }, (_, i) => BODY + 1 + i).sort((a, b) => cost(a) - cost(b) || b - a).slice(0, SHORTER);
}

const inTwo = new Map<Drawn, string[][]>();
/** The three views of an outfit in two colours. */
export function twoToned(form: Drawn): string[][] {
	let v = inTwo.get(form);
	if (!v) inTwo.set(form, v = DRAWN[form].map((rows) => rows.map((r, y) => { const z = SECOND[form].find(([a, b]) => y >= a && y <= b); return z ? [...r].map((c) => z[2][c] ?? c).join('') : r; })));
	return v;
}

/** Somebody as rows of drawn.ts's characters, facing right if from the side, at a point of their step; `hatted`, ready for a hat. */
export function posed(form: Drawn, way: Stand['way'], stride = 0, swing = 0, hatted = false, two = false): string[] {
	const side = way === 'left' || way === 'right', view = side ? 1 : way === 'up' ? 2 : 0, apart = Math.abs(stride), on = stride > 0 ? 1 : -1;
	let rows = (two ? twoToned(form) : DRAWN[form])[view].slice();
	if (hatted) {
		// (a bishop's mitre comes off for a hat)
		if (form === 'bishop') rows.splice(0, 8, ...DRAWN.pawn[view].slice(0, 8));
		const out = spareRows(form);
		rows = [...Array(SHORTER).fill(EMPTY), ...rows.filter((_, y) => !out.includes(y))];
	}
	if (apart < 0.5 && !(side && apart > 0.2)) return rows;
	const shift = (r: string, by: number) => by > 0 ? (EMPTY.slice(0, by) + r).slice(0, GRID) : (r + EMPTY).slice(-by, GRID - by);
	if (FOOTLESS.includes(form)) return rows.map((r, y) => y < 13 ? shift(r, side ? 1 : on) : r);
	const over = (y: number, r: string, shade = false) => { rows[y] = [...r].map((c, x) => c === '.' ? rows[y][x] : shade && c === '0' ? '1' : shade && c === '7' ? '8' : c).join(''); };
	const feet = rows.slice(FEET, FEET + 2);
	rows[FEET] = rows[FEET + 1] = EMPTY;
	if (side) {
		// One behind, darker, and one before; the one coming forward is clear of the ground.
		const back = Math.round(apart * 2), fore = Math.round(apart * 3), lift = Math.abs(swing) > 0.5 ? 1 : 0;
		feet.forEach((r, i) => over(FEET + i - (swing * stride > 0 ? 0 : lift), shift(r, -back), true));
		feet.forEach((r, i) => over(FEET + i - (swing * stride > 0 ? lift : 0), shift(r, fore)));
	} else {
		// One is down in front as the other lifts under the cloth.
		const half = (r: string, left: boolean) => [...r].map((c, x) => (x < GRID / 2) === left ? c : '.').join('');
		feet.forEach((r, i) => { over(FEET + i, half(r, on < 0)); over(FEET + i - 1, half(r, on > 0)); });
	}
	return rows;
}

/** The row a spirit's gown begins to come apart at. */
const WISP = 16;
/** The Storyteller is no one's neighbour but a spirit: no feet, their gown trailing off in tongues that drift (`sway`, -1 to 1). */
export function trailing(rows: string[], sway: number): string[] {
	const out = rows.map((r, y) => (y < WISP ? r : EMPTY)), hem = rows[WISP - 1], a = hem.search(/[^.]/), b = GRID - 1 - [...hem].reverse().join('').search(/[^.]/), mid = Math.round((a + b) / 2), s = Math.round(sway);
	const lay = (y: number, from: number, to: number, c: string) => { out[y] = [...out[y]].map((v, x) => (x >= from && x <= to ? c : v)).join(''); };
	lay(WISP, a, b, '0'); lay(WISP + 1, a, b, '0');
	// (three tongues with gaps between, the middle one the longest; they lean as they trail, their ends thin and in shade)
	lay(WISP + 2, a, a + 2, '0'); lay(WISP + 2, mid - 1, mid + 1, '0'); lay(WISP + 2, b - 2, b, '0');
	lay(WISP + 3, a + s, a + 1 + s, s > 0 ? '0' : '1'); lay(WISP + 3, mid - 1 + s, mid + 1 + s, '0'); lay(WISP + 3, b - 1 + s, b + s, s < 0 ? '0' : '1');
	lay(WISP + 4, s > 0 ? b + s : a + s, s > 0 ? b + s : a + s, '1'); lay(WISP + 4, mid + s, mid + 1 + s, '1');
	return out;
}

/** Where a hat sits: the middle and half the width of the head in these rows, in blocks. */
export function headOf(rows: string[]): { x: number; y: number; r: number } {
	const top = rows.findIndex((r) => r !== EMPTY);
	let from = GRID, to = 0;
	for (const r of rows.slice(top, top + 6)) { from = Math.min(from, r.search(/[^.]/)); to = Math.max(to, GRID - [...r].reverse().join('').search(/[^.]/)); }
	return { x: (from + to) / 2, y: top + 3.6, r: Math.min(3.9, Math.max(3.4, (to - from) / 2)) };
}

let bench: CanvasRenderingContext2D | null = null;
/** Somebody and all they have on, a colour to a block; null where there is nothing. */
function blocks(o: Stand, form: Drawn, stride: number, swing: number): (string | null)[] {
	const out: (string | null)[] = Array(WIDE * WIDE).fill(null), hat = o.hat && o.hat !== 'none' ? o.hat : null, rows = o.staff ? trailing(posed(form, o.way, 0, 0, !!hat), swing || Math.sign(stride)) : posed(form, o.way, stride, swing, !!hat, !!o.two);
	const set = (x: number, y: number, c: string) => { out[(y + OVER) * WIDE + x + OVER] = c; }, at = (x: number, y: number) => rows[y]?.[x] ?? '.';
	const ink: Record<string, string> = { 0: o.ink, 1: o.shade, 2: o.ground, 6: o.soft, 7: o.two?.[0] ?? o.ink, 8: o.two?.[1] ?? o.shade, 9: o.two?.[2] ?? o.soft };
	for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
		const c = at(x, y); if (c === '.') continue;
		// The dead are an outline, and their eyes.
		set(x, y, !o.hollow ? ink[c] : c === '2' && y < BODY || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => at(x + i, y + j) === '.') ? o.ink : o.ground);
	}
	if (hat) {
		if (!bench) { const b = document.createElement('canvas'); b.width = b.height = WIDE * FINE; bench = b.getContext('2d', { willReadFrequently: true })!; }
		const h = headOf(rows), trim = o.trim ?? o.ink, inks = [o.ground, trim, FLAME];
		bench.clearRect(0, 0, WIDE * FINE, WIDE * FINE);
		bench.save(); bench.scale(FINE, FINE); drawHat(bench, OVER + h.x, OVER + h.y, h.r, hat, o.way === 'left' ? 'right' : o.way, trim, o.ground, true); bench.restore();
		const b = blocksOf(bench.getImageData(0, 0, WIDE * FINE, WIDE * FINE).data, WIDE, FINE, inks.map(rgb), 1);
		b.forEach((v, i) => { if (v >= 0) out[i] = inks[v]; });
	}
	if (o.way === 'left') for (let y = 0; y < WIDE; y++) out.splice(y * WIDE, WIDE, ...out.slice(y * WIDE, (y + 1) * WIDE).reverse());
	if (o.staff) { const x = o.way === 'left' ? 3 : 20; for (let y = 4; y < 22; y++) set(x, y, o.ink); for (let y = 2; y < 5; y++) for (const i of [-1, 0, 1]) set(x + i, y, o.ink); }
	if (o.rim) {
		const full = out.map((v) => !!v), W = WIDE;
		for (let i = 0; i < out.length; i++) if (!full[i] && (i % W && full[i - 1] || (i + 1) % W && full[i + 1] || full[i - W] || full[i + W])) out[i] = o.rim;
	}
	return out;
}

const kept = new Map<string, HTMLCanvasElement>();
/** Draw someone in the square `c` wide whose top left is (x, y). */
export function drawBlocky(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	if (o.form === 'letters') { drawLetters(g, x, y, c, o); return; }
	// (a foot goes three blocks at most, and lifts one: there is nothing to see between these)
	const stride = Math.round((o.stride ?? 0) * 3) / 3, swing = Math.round(o.swing ?? 0);
	const key = [o.form, o.way, stride, swing, o.ink, o.ground, o.shade, o.soft, o.two, o.trim, o.hat, o.hollow, o.staff, o.rim].join();
	let t = kept.get(key);
	if (!t) {
		t = document.createElement('canvas'); t.width = t.height = WIDE * LARGE;
		const h = t.getContext('2d')!;
		blocks(o, o.form, stride, swing).forEach((v, i) => { if (v) { h.fillStyle = v; h.fillRect(i % WIDE * LARGE, Math.floor(i / WIDE) * LARGE, LARGE, LARGE); } });
		if (kept.size > 600) kept.clear();
		kept.set(key, t);
	}
	// (between sizes, edges are softened by a dot: otherwise one eye comes out wider than the other)
	const u = c / GRID, dots = u * Math.abs(g.getTransform().a), smooth = g.imageSmoothingEnabled;
	g.imageSmoothingEnabled = Math.abs(dots - Math.round(dots)) > 0.01; g.drawImage(t, x - OVER * u, y - OVER * u, WIDE * u, WIDE * u); g.imageSmoothingEnabled = smooth;
}
