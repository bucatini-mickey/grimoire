/**
 * hatcam.ts - a hat on the camera's own picture, for those seen as video. It is put on here, on this phone, before the
 * picture goes anywhere: what is sent is the picture with the hat in it, so it sits the same for everyone.
 */
import { drawHat, type Hat } from './forms.ts';
import { mix } from './letterface.ts';

/** Where a head is in the picture: its middle and the width of its face, in the picture's own pixels, and how far it leans (radians, clockwise). */
export interface Head { x: number; y: number; w: number; lean: number }

/** The bench a hat is cut on: its size, the middle of the head, and the head's half width, in blocks. */
const WIDE = 44, HIGH = 46, MIDX = 22, MIDY = 28, R = 8;
/** These come down over the face: it is left open. */
const SHUT = new Set<string>(['coif', 'sallet', 'bascinet', 'helmet', 'liripipe', 'veil']);
const cut = new Map<string, HTMLCanvasElement>();
/** The hat in blocks, a dark edge round it so it stands clear of whatever is behind. */
function blocks(hat: Hat, ink: string): HTMLCanvasElement {
	const key = hat + ink, had = cut.get(key);
	if (had) return had;
	const c = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH }), g = c.getContext('2d', { willReadFrequently: true })!;
	drawHat(g, MIDX, MIDY, R, hat, 'down', ink, mix(ink, '#15100d', 0.75), true);
	if (SHUT.has(hat)) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); const low = hat === 'coif' ? 1 : 2.6; g.ellipse(MIDX, MIDY + low, R * 0.82, R * (hat === 'coif' ? 0.9 : 1.08), 0, 0, 2 * Math.PI); g.fill(); g.globalCompositeOperation = 'source-over'; }
	const im = g.getImageData(0, 0, WIDE, HIGH), px = im.data, was = px.slice();
	const on = (x: number, y: number) => x >= 0 && y >= 0 && x < WIDE && y < HIGH && was[(x + y * WIDE) * 4 + 3] > 120;
	for (let y = 0; y < HIGH; y++) for (let x = 0; x < WIDE; x++) {
		const i = (x + y * WIDE) * 4, here = on(x, y), edge = !here && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1));
		// (lit from the left: the last block of each row is in shade, and what is under a block's edge)
		const k = here ? (!on(x + 1, y) || !on(x, y + 1) ? 0.72 : !on(x - 1, y) || !on(x, y - 1) ? 1.08 : 1) : 0;
		for (let q = 0; q < 3; q++) px[i + q] = edge ? [21, 16, 13][q] : Math.min(255, was[i + q] * k);
		px[i + 3] = here || edge ? 255 : 0;
	}
	g.putImageData(im, 0, 0);
	if (cut.size > 11) cut.delete(cut.keys().next().value!);
	cut.set(key, c);
	return c;
}
/** Put a hat on a head in a picture. */
export function hatOn(g: CanvasRenderingContext2D, h: Head, hat: Hat, ink: string) {
	if (hat === 'none') return;
	// (a face as it is found stops at the brow and the cheeks: the head is wider, and its middle higher)
	const k = (h.w * 0.62) / R;
	g.save();
	g.imageSmoothingEnabled = false;
	g.translate(h.x, h.y); g.rotate(h.lean); g.translate(0, -h.w * 0.16);
	g.drawImage(blocks(hat, ink), -MIDX * k, -MIDY * k, WIDE * k, HIGH * k);
	g.restore();
}

/** The camera's picture with a hat in it, drawn afresh for every frame. */
export class HatCam {
	readonly canvas = document.createElement('canvas');
	private stream: MediaStream | null = null;
	private going = 0;
	private head: Head | null = null;
	private seen = 0;
	get on() { return !!this.going; }
	/** What to send: the picture with the hat; null where a page cannot make a stream of what it draws. */
	get media(): MediaStream | null { return this.on ? this.stream : null; }
	/** Where the head was just found. */
	found(h: Head) {
		const was = performance.now() - this.seen < 500 ? this.head : null, near = (a: number, b: number, k: number) => a + (b - a) * k;
		// (follows at once when they move, and holds still when they do)
		const far = was ? Math.hypot(h.x - was.x, h.y - was.y) / h.w : 1, k = Math.min(1, 0.35 + far * 6);
		this.head = was ? { x: near(was.x, h.x, k), y: near(was.y, h.y, k), w: near(was.w, h.w, 0.3), lean: near(was.lean, h.lean, 0.45) } : h;
		this.seen = performance.now();
	}
	/** Begin, or go on; `picture` is the camera's, `worn` what is worn just now. */
	start(picture: () => HTMLVideoElement | null, worn: () => { hat: Hat; ink: string }) {
		if (this.going) return;
		const g = this.canvas.getContext('2d')!, c = this.canvas;
		const draw = () => {
			this.going = requestAnimationFrame(draw);
			const v = picture();
			if (!v?.videoWidth) return;
			if (c.width !== v.videoWidth || c.height !== v.videoHeight) { c.width = v.videoWidth; c.height = v.videoHeight; }
			g.drawImage(v, 0, 0);
			const w = worn();
			if (this.head && performance.now() - this.seen < 900) hatOn(g, this.head, w.hat, w.ink);
		};
		draw();
		try { this.stream = c.captureStream?.(30) ?? null; } catch { this.stream = null; }
	}
	stop() {
		if (!this.going) return;
		cancelAnimationFrame(this.going);
		this.going = 0;
		for (const t of this.stream?.getTracks() ?? []) t.stop();
		this.stream = null; this.head = null; this.seen = 0;
		this.canvas.width = 0;
	}
}
