/**
 * silhouette.ts - Letters mode: your own outline, cut out of the live camera and filled with letters, wearing a
 * drawn face where yours was. A shape is SIL x SIL samples (two to a letter's cell, as faces.ts has them): 0 the
 * room, which is never sent; 1 the blank where your face was; 2..15 you, by how light the picture is there.
 *
 * Who is you comes from MediaPipe's person finder (trackers.ts PersonFinder) where it runs; until it has loaded,
 * and where it cannot, from guessPerson: a head and shoulders set round the face, kept to the colours that
 * differ from the wall behind. Everything here is plain numbers, tested in tests/silhouette.test.ts.
 */
export const SIL = 20;
/** Where the drawn face goes, in samples: its middle, and your face's width. */
export type FaceAt = [number, number, number];
export interface FaceBox { cx: number; cy: number; w: number; h: number }

/** The square of the camera's picture that is shown: all it can be, moved down only as far as a low face needs. */
export function viewOf(vw: number, vh: number, box: { y: number; h: number }, was?: number): { sx: number; sy: number; side: number } {
	const side = Math.min(vw, vh), want = Math.max(0, Math.min(vh - side, (box.y + box.h / 2) * vh - side * 0.4)), off = was === undefined ? 0 : want - was, give = side * 0.05;
	// (held still while the face moves only a little: the whole outline would tremble with it)
	return { sx: (vw - side) / 2, sy: was === undefined ? want : Math.max(0, Math.min(vh - side, Math.abs(off) <= give ? was : want - Math.sign(off) * give)), side };
}
/** A face's box (0..1 of the picture, unmirrored) in the shape's samples, mirrored. */
export function boxIn(v: { sx: number; sy: number; side: number }, vw: number, vh: number, b: { x: number; y: number; w: number; h: number }): FaceBox {
	const k = SIL / v.side;
	return { cx: SIL - ((b.x + b.w / 2) * vw - v.sx) * k, cy: ((b.y + b.h / 2) * vh - v.sy) * k, w: b.w * vw * k, h: b.h * vh * k };
}

/** How likely a sample is the person by the face alone: a head round it, a neck, shoulders to the foot. */
function likely(f: FaceBox, x: number, y: number): number {
	const px = x + 0.5 - f.cx, py = y + 0.5 - (f.cy - f.h * 0.12);
	const head = Math.hypot(px / (f.w * 0.72), py / (f.h * 0.86));
	const down = y + 0.5 - (f.cy + f.h * 0.62), wide = down < 0 ? 0 : f.w * (0.5 + Math.min(1.05, Math.sqrt(down / f.h) * 1.1));
	return Math.max(1.6 - head * 1.5, wide ? Math.min(1, (wide - Math.abs(px)) / (f.w * 0.35)) : -2);
}
/** The person, guessed: 0..1 a sample, from the picture's colours (r, g, b a sample) and where the face is. */
export function guessPerson(rgb: ArrayLike<number>, f: FaceBox): Float32Array {
	const n = SIL * SIL, own = new Float32Array(n), out = new Float32Array(n), me: number[] = [], room: number[] = [];
	for (let i = 0; i < n; i++) { own[i] = likely(f, i % SIL, Math.floor(i / SIL)); if (own[i] > 0.7) me.push(i); else if (own[i] < -0.9) room.push(i); }
	const near = (i: number, from: number[]) => {
		let a = 1e9;
		for (const j of from) a = Math.min(a, Math.abs(rgb[i * 3] - rgb[j * 3]) + Math.abs(rgb[i * 3 + 1] - rgb[j * 3 + 1]) + Math.abs(rgb[i * 3 + 2] - rgb[j * 3 + 2]) + 1.5 * (Math.abs((i % SIL) - (j % SIL)) + Math.abs(Math.floor(i / SIL) - Math.floor(j / SIL))));
		return a;
	};
	for (let i = 0; i < n; i++) {
		// (the picture speaks where the outline might be either; well inside and far off, the outline does)
		const says = own[i] > 0.7 || own[i] < -1.4 || !room.length || !me.length ? 0 : Math.max(-0.8, Math.min(0.8, (near(i, room) - near(i, me)) / 60));
		// (never past the outline's own margin, whatever the colours say: a guess must not let the room in)
		out[i] = own[i] < -0.3 ? 0 : Math.max(0, Math.min(1, 0.5 + own[i] * 0.6 + says * 0.6));
	}
	return out;
}
/** Whether a found person is one: there where the face is, and not everywhere (a broken graphics chip gives noise). */
export function soundMask(m: ArrayLike<number>, f: FaceBox): boolean {
	let face = 0, k = 0, flips = 0;
	for (let y = 0; y < SIL; y++) for (let x = 0; x < SIL; x++) {
		const v = m[x + y * SIL];
		if (Math.hypot((x + 0.5 - f.cx) / (f.w * 0.45), (y + 0.5 - f.cy) / (f.h * 0.45)) < 1) { face += v; k++; }
		if (x && (v > 0.5) !== (m[x - 1 + y * SIL] > 0.5)) flips++;
	}
	return k > 0 && face / k > 0.7 && flips < SIL * 5;
}

/** The shape to show and send: only you, in light and dark, your face left out. `last` is the face's width as last told: kept until it has truly changed, so the drawn face does not flicker between two sizes. */
export function shapeOf(lum: ArrayLike<number>, mask: ArrayLike<number>, f: FaceBox, last = 0, was: FaceAt | null = null): { f: string; at: FaceAt } {
	const n = SIL * SIL, at = (x: number, y: number) => (x < 0 || x >= SIL || y >= SIL ? -1 : y < 0 ? 0 : mask[x + y * SIL] > 0.5 ? 1 : 0);
	const mine = Array.from({ length: n }, (_, i) => {
		// A lone sample goes with those round it: a clean edge.
		const x = i % SIL, y = Math.floor(i / SIL), round = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].filter((v) => v >= 0), s = round.reduce((a, b) => a + b, 0);
		return s === 0 ? 0 : s === round.length ? 1 : at(x, y);
	});
	const lit = Array.from({ length: n }, (_, i) => i).filter((i) => mine[i]).map((i) => lum[i]).sort((a, b) => a - b);
	const lo = lit[Math.floor(lit.length * 0.05)] ?? 0, span = Math.max(30, (lit[Math.floor(lit.length * 0.95)] ?? 255) - lo);
	let out = '';
	for (let i = 0; i < n; i++) {
		// Brow to chin and ear to ear, and a little over: nothing of the face itself is kept.
		const face = Math.hypot(((i % SIL) + 0.5 - f.cx) / (f.w * 0.56 + 0.5), (Math.floor(i / SIL) + 0.5 - f.cy) / (f.h * 0.58 + 0.5)) < 1;
		out += face ? '1' : !mine[i] ? '0' : (2 + Math.round(Math.max(0, Math.min(1, (lum[i] - lo) / span)) * 13)).toString(16);
	}
	const whole = (v: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(v)));
	// (the drawn face stays on its square until theirs is clearly on the next)
	const keep = (v: number, old: number | undefined) => (old !== undefined && Math.abs(v - old) < 0.7 ? old : whole(v, 0, SIL));
	return { f: out, at: [keep(f.cx, was?.[0]), keep(f.cy, was?.[1]), last && Math.abs(f.w - last) < 0.8 ? last : whole(f.w, 2, SIL)] };
}

/** To send: runs of room as one letter each (g is one, z twenty), which halves it. */
export const packShape = (s: string) => s.replace(/0{1,20}/g, (r) => String.fromCharCode(102 + r.length));
/** Back again; null for anything that is not a shape. */
export function unpackShape(p: unknown): string | null {
	if (typeof p !== 'string' || p.length > SIL * SIL || !/^[1-9a-z]*$/.test(p)) return null;
	const s = p.replace(/[g-z]/g, (c) => '0'.repeat(c.charCodeAt(0) - 102));
	return s.length === SIL * SIL ? s : null;
}
export const isFaceAt = (v: unknown): v is FaceAt => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0 && n <= SIL) && v[2] >= 2;

/** A stand-in's shape (no camera): someone sitting, their hair and build their own, swaying a little. */
export function testShape(k: number, ms: number, near = 1): { f: string; at: FaceAt } {
	const f: FaceBox = { cx: 10 + Math.sin(ms / 1900 + k * 2) * 1.2, cy: 7.4 + (k % 3) * 0.3, w: (5.4 + (k % 2) * 0.6) * near, h: 6.4 * near }, hair = k % 4;
	const mask = new Float32Array(SIL * SIL), lum = new Float32Array(SIL * SIL);
	for (let y = 0; y < SIL; y++) for (let x = 0; x < SIL; x++) {
		const i = x + y * SIL, px = Math.abs(x + 0.5 - f.cx), up = f.cy - y;
		const locks = hair === 1 ? px < 4.6 && y > 3 && y < 14 : hair === 2 ? px < 1.6 && up < 7.2 && up > 0 : hair === 3 ? Math.hypot(px / 5.2, (y - f.cy + 2.6) / 4.4) < 1 : false;
		mask[i] = likely(f, x, y) > 0 || locks ? 1 : 0;
		lum[i] = y < f.cy + 4 ? 70 : 120 + 60 * Math.sin(x * 0.9 + k) + (y % 3) * 22;
	}
	return shapeOf(lum, mask, f);
}
