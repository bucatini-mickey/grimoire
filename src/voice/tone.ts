/**
 * tone.ts - what is done to a voice once it is made: raised or lowered, roughened, or warmed. Pure sums, so that the
 * worker, the tests and the sheet the voices are judged on all hear the same thing.
 */
export interface Tone { /** 1 is the reader's own; the pace is kept by asking for it the other way (`paced`). */ pitch?: number; /** 0 to 1: a rough throat. */ grit?: number; /** 0 to 1: velvet. */ warm?: number }
/** The pace to ask of the reader, so that it is right once the pitch is moved. */
export const paced = (speed: number, t: Tone) => speed / (t.pitch ?? 1);
export function toned(a: Float32Array, rate: number, t: Tone): Float32Array {
	const p = t.pitch ?? 1, grit = t.grit ?? 0, warm = t.warm ?? 0;
	if (p === 1 && !grit && !warm) return a;
	const out = new Float32Array(Math.max(1, Math.floor((a.length - 1) / p)));
	for (let i = 0; i < out.length; i++) { const x = i * p, k = Math.floor(x), f = x - k; out[i] = a[k] * (1 - f) + (a[k + 1] ?? 0) * f; }
	if (warm) {
		// (more below 250, less above 3000)
		const lo = 1 - Math.exp(-2 * Math.PI * 250 / rate), hi = 1 - Math.exp(-2 * Math.PI * 3000 / rate);
		let l = 0, h = 0;
		for (let i = 0; i < out.length; i++) { l += lo * (out[i] - l); h += hi * (out[i] - h); out[i] = (out[i] * (1 - 0.6 * warm) + h * 0.6 * warm) + l * 0.9 * warm; }
	}
	if (grit) {
		// The folds of a rough throat close unevenly, some thirty to sixty times a second: the sound catches, and breaks a little.
		let phase = 0, wander = 0, seed = 7, top = 1e-6;
		for (const x of out) top = Math.max(top, Math.abs(x));
		const drive = 1 + 3 * grit, back = 1 / Math.tanh(drive);
		for (let i = 0; i < out.length; i++) {
			if (i % 240 === 0) { seed = (seed * 1664525 + 1013904223) >>> 0; wander += ((seed / 4294967296) * 2 - 1 - wander) * 0.5; }
			phase = (phase + (46 + 16 * wander) / rate) % 1;
			out[i] = Math.tanh(out[i] / top * drive) * back * top * (1 - 0.6 * grit * phase);
		}
	}
	return out;
}
