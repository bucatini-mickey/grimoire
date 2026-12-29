/**
 * facerun.ts - the face followed with nothing but the processor: no WebGL, no graphics card and nobody else's site
 * (29 Dec: a laptop whose browser had WebGL off could not be read; MediaPipe takes its pictures in through WebGL even
 * when it works on the CPU, and the tracker that stood in for it fetched its models from an address that has closed).
 *
 * These are MediaPipe's own three models (find a face; 478 points on it; 52 measures of its expression), run here one
 * after another by TensorFlow Lite in WebAssembly, all of it kept beside the game (tools/face/, served as face/). What
 * MediaPipe does between them is written out below, and gives the same answers. The arithmetic is plain functions,
 * so that it can be tested without a camera.
 */
import type { Pt } from './trackers.ts';

export interface Pt3 { x: number; y: number; z: number }
/** A square of the picture, in pixels: its middle, its side, and how far it leans (radians, clockwise on the screen). */
export interface Roi { cx: number; cy: number; side: number; turn: number }

/** The face finder's 896 places: two at each of 16 x 16, six at each of 8 x 8 (0..1). */
export const ANCHORS: Pt[] = [[16, 2], [8, 6]].flatMap(([n, each]) => Array.from({ length: n * n * each }, (_, i) => {
	const c = Math.floor(i / each);
	return { x: ((c % n) + 0.5) / n, y: (Math.floor(c / n) + 0.5) / n };
}));
export const FIND = 128, READ = 256;

/** The surest face in the finder's answer (`boxes` 896 x 16, `scores` 896), as shares of the square it was shown; null when none is sure enough. */
export function bestFace(boxes: ArrayLike<number>, scores: ArrayLike<number>, sure = 0.5): { score: number; x: number; y: number; w: number; h: number; eyes: [Pt, Pt] } | null {
	let at = 0;
	for (let i = 1; i < ANCHORS.length; i++) if (scores[i] > scores[at]) at = i;
	const score = 1 / (1 + Math.exp(-Math.max(-100, Math.min(100, scores[at]))));
	if (!(score >= sure)) return null;
	const a = ANCHORS[at], v = (k: number) => boxes[at * 16 + k] / FIND, w = v(2), h = v(3);
	return { score, x: a.x + v(0) - w / 2, y: a.y + v(1) - h / 2, w, h, eyes: [{ x: a.x + v(4), y: a.y + v(5) }, { x: a.x + v(6), y: a.y + v(7) }] };
}

/** The square to read the points from, for a face just found (pixels): half as large again as the face, and leaning with the eyes. */
export function roiOfFace(f: { x: number; y: number; w: number; h: number; eyes: [Pt, Pt] }): Roi {
	return { cx: f.x + f.w / 2, cy: f.y + f.h / 2, side: Math.max(f.w, f.h) * 1.5, turn: Math.atan2(f.eyes[1].y - f.eyes[0].y, f.eyes[1].x - f.eyes[0].x) };
}
/** The square for the next picture, from the points of this one: the face is followed, and need not be found again. */
export function roiOfPoints(p: Pt[]): Roi {
	const turn = Math.atan2(p[263].y - p[33].y, p[263].x - p[33].x), c = Math.cos(turn), s = Math.sin(turn);
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const q of p) { const x = q.x * c + q.y * s, y = q.y * c - q.x * s; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
	const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
	return { cx: mx * c - my * s, cy: mx * s + my * c, side: Math.max(x1 - x0, y1 - y0) * 1.5, turn };
}
/** The points as the model gives them (three numbers each, on its own 256 square) put back on the picture, in pixels. */
export function pointsOn(raw: ArrayLike<number>, r: Roi): Pt3[] {
	const k = r.side / READ, c = Math.cos(r.turn), s = Math.sin(r.turn);
	return Array.from({ length: Math.floor(raw.length / 3) }, (_, i) => {
		const x = raw[i * 3] * k - r.side / 2, y = raw[i * 3 + 1] * k - r.side / 2;
		return { x: r.cx + x * c - y * s, y: r.cy + x * s + y * c, z: raw[i * 3 + 2] * k };
	});
}

/** Which way the head points, in degrees and the mirror's terms (trackers.ts poseFromMatrix), from the points' own depth. */
export function poseOf(p: Pt3[]): { yaw: number; pitch: number; roll: number } {
	const sub = (a: Pt3, b: Pt3) => [a.x - b.x, a.y - b.y, a.z - b.z], len = (v: number[]) => Math.hypot(...v) || 1;
	const add = (u: number[], v: number[]) => u.map((n, i) => n + v[i]);
	// Across: eye to eye and cheek to cheek. Down: brow to chin.
	let a = add(sub(p[263], p[33]), sub(p[454], p[234])), d = sub(p[152], p[10]);
	a = a.map((n) => n / len(a));
	const along = a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
	d = d.map((n, i) => n - along * a[i]);
	d = d.map((n) => n / len(d));
	const DEG = 180 / Math.PI, clip = (v: number) => Math.max(-1, Math.min(1, v));
	return { yaw: -Math.asin(clip(a[2])) * DEG, pitch: -Math.asin(clip(d[2])) * DEG, roll: -Math.atan2(a[1], a[0]) * DEG };
}

/** The points the expression is read from, of the 478. */
export const EXPRESSIVE = [0, 1, 4, 5, 6, 7, 8, 10, 13, 14, 17, 21, 33, 37, 39, 40, 46, 52, 53, 54, 55, 58, 61, 63, 65, 66, 67, 70, 78, 80, 81, 82, 84, 87, 88, 91, 93, 95, 103, 105, 107, 109, 127, 132, 133, 136, 144, 145, 146, 148, 149, 150, 152, 153, 154, 155, 157, 158, 159, 160, 161, 162, 163, 168, 172, 173, 176, 178, 181, 185, 191, 195, 197, 234, 246, 249, 251, 263, 267, 269, 270, 276, 282, 283, 284, 285, 288, 291, 293, 295, 296, 297, 300, 308, 310, 311, 312, 314, 317, 318, 321, 323, 324, 332, 334, 336, 338, 356, 361, 362, 365, 373, 374, 375, 377, 378, 379, 380, 381, 382, 384, 385, 386, 387, 388, 389, 390, 397, 398, 400, 402, 405, 409, 415, 454, 466, 468, 469, 470, 471, 472, 473, 474, 475, 476, 477];
/** What the 52 measures are called, in the model's order. */
export const EXPRESSIONS = ['_neutral', 'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight', 'eyeBlinkLeft', 'eyeBlinkRight', 'eyeLookDownLeft', 'eyeLookDownRight', 'eyeLookInLeft', 'eyeLookInRight', 'eyeLookOutLeft', 'eyeLookOutRight', 'eyeLookUpLeft', 'eyeLookUpRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight', 'jawForward', 'jawLeft', 'jawOpen', 'jawRight', 'mouthClose', 'mouthDimpleLeft', 'mouthDimpleRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthFunnel', 'mouthLeft', 'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthPressLeft', 'mouthPressRight', 'mouthPucker', 'mouthRight', 'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper', 'mouthSmileLeft', 'mouthSmileRight', 'mouthStretchLeft', 'mouthStretchRight', 'mouthUpperUpLeft', 'mouthUpperUpRight', 'noseSneerLeft', 'noseSneerRight'];

// ---- the models, in a browser -------------------------------------------------------------------------------

interface Tensor { data(): Float32Array }
interface Runner { getInputs(): Tensor[]; getOutputs(): Tensor[]; infer(): boolean; cleanUp(): void }

/** Where the models are: beside the game, or (a copy opened from a file) on its own site. */
export const faceBase = (page: string) => (/^https?:/.test(page) ? new URL('face/', page).href : 'https://bucatini-mickey.github.io/grimoire/face/');

let runtime: Promise<any> | null = null;
function tflite(base: string): Promise<any> {
	return (runtime ??= new Promise<any>((ok, no) => {
		const s = document.createElement('script');
		s.src = base + 'tflite.js'; s.crossOrigin = 'anonymous';
		s.onload = () => { const w = (window as any).tfweb; if (!w) { no(new Error('the face runtime did not start')); return; } w.tflite_web_api.setWasmPath(base); ok(w); };
		s.onerror = () => no(new Error('could not load the face runtime'));
		document.head.appendChild(s);
	}).catch((e) => { runtime = null; throw e; }));
}
async function runner(name: string): Promise<{ run: Runner; bytes: number }> {
	const base = faceBase(document.baseURI), [w, r] = await Promise.all([tflite(base), fetch(base + name + '.tflite')]);
	if (!r.ok) throw new Error(`the face model ${name} could not be fetched (${r.status})`);
	const model = await r.arrayBuffer();
	return { run: await w.TFLiteWebModelRunner.create(model, { numThreads: 1 }), bytes: model.byteLength };
}

/** A square of a picture, straightened and shrunk to `n` x `n`, written into a model's input. */
class Cutter {
	private g: CanvasRenderingContext2D;
	private n: number;
	constructor(n: number) {
		const cv = document.createElement('canvas');
		this.n = cv.width = cv.height = n;
		this.g = cv.getContext('2d', { willReadFrequently: true })!;
	}
	into(out: Float32Array, src: CanvasImageSource, r: Roi, lo: number, hi: number) {
		const g = this.g, n = this.n, k = n / r.side;
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
		g.translate(n / 2, n / 2); g.rotate(-r.turn); g.scale(k, k); g.translate(-r.cx, -r.cy);
		g.drawImage(src, 0, 0);
		const px = g.getImageData(0, 0, n, n).data, by = (hi - lo) / 255;
		for (let i = 0, j = 0; i < px.length; i += 4) { out[j++] = px[i] * by + lo; out[j++] = px[i + 1] * by + lo; out[j++] = px[i + 2] * by + lo; }
	}
}

export interface FaceRead { points: Pt3[]; expression: { categoryName: string; score: number }[] }

/** Follows one face from picture to picture. */
export class FaceRunner {
	private find!: Runner; private read!: Runner; private feel!: Runner;
	private small = new Cutter(FIND); private large = new Cutter(READ);
	private roi: Roi | null = null;
	bytes = 0;
	async load() {
		const [a, b, c] = await Promise.all(['find', 'points', 'expression'].map(runner));
		this.find = a.run; this.read = b.run; this.feel = c.run;
		this.bytes = a.bytes + b.bytes + c.bytes;
	}
	private look(src: CanvasImageSource, w: number, h: number): Roi | null {
		const side = Math.max(w, h), whole = { cx: w / 2, cy: h / 2, side, turn: 0 };
		this.small.into(this.find.getInputs()[0].data(), src, whole, -1, 1);
		this.find.infer();
		const [p, q] = this.find.getOutputs().map((t) => t.data()), f = p.length > q.length ? bestFace(p, q) : bestFace(q, p);
		if (!f) return null;
		const X = (v: number) => v * side - (side - w) / 2, Y = (v: number) => v * side - (side - h) / 2;
		return roiOfFace({ x: X(f.x), y: Y(f.y), w: f.w * side, h: f.h * side, eyes: [{ x: X(f.eyes[0].x), y: Y(f.eyes[0].y) }, { x: X(f.eyes[1].x), y: Y(f.eyes[1].y) }] });
	}
	next(src: CanvasImageSource, w: number, h: number): FaceRead | null {
		// (lost where it was followed to: looked for afresh in the same picture)
		for (const roi of [this.roi, undefined]) {
			if (roi === null) continue;
			const r = roi ?? this.look(src, w, h);
			this.roi = null;
			if (!r) return null;
			this.large.into(this.read.getInputs()[0].data(), src, r, 0, 1);
			this.read.infer();
			const outs = this.read.getOutputs().map((t) => t.data()), raw = outs.find((o) => o.length === 1434)!, sure = outs.find((o) => o.length === 1)!;
			if (sure[0] < 0.5) continue;
			const points = pointsOn(raw, r);
			this.roi = roiOfPoints(points);
			const into = this.feel.getInputs()[0].data();
			EXPRESSIVE.forEach((k, i) => { into[i * 2] = points[k].x; into[i * 2 + 1] = points[k].y; });
			this.feel.infer();
			const out = this.feel.getOutputs()[0].data();
			return { points, expression: EXPRESSIONS.map((categoryName, i) => ({ categoryName, score: out[i] })) };
		}
		return null;
	}
	forget() { this.roi = null; }
	close() { for (const r of [this.find, this.read, this.feel]) try { r?.cleanUp(); } catch { /* gone */ } }
}

/** Who in a picture is the person: how surely, at each of 256 x 256 places. */
export class PersonRunner {
	private run!: Runner; private g!: CanvasRenderingContext2D;
	async load() {
		this.run = (await runner('person')).run;
		const cv = document.createElement('canvas');
		cv.width = cv.height = READ;
		this.g = cv.getContext('2d', { willReadFrequently: true })!;
	}
	find(src: HTMLCanvasElement): { data: Float32Array; w: number; h: number } {
		this.g.drawImage(src, 0, 0, READ, READ);
		const px = this.g.getImageData(0, 0, READ, READ).data, into = this.run.getInputs()[0].data();
		for (let i = 0, j = 0; i < px.length; i += 4) { into[j++] = px[i] / 255; into[j++] = px[i + 1] / 255; into[j++] = px[i + 2] / 255; }
		this.run.infer();
		return { data: Float32Array.from(this.run.getOutputs()[0].data()), w: READ, h: READ };
	}
	close() { try { this.run?.cleanUp(); } catch { /* gone */ } }
}
