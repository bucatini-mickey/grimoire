/**
 * grunt.ts - those who never say a word where they come from: a grunt or two is heard instead, and what they mean is
 * read in their speech box. Pure sums, like voice/tone.ts, so the page they are judged on hears the same.
 */

/** By who they are in the cast. */
export const GRUNTS: ReadonlySet<string> = new Set(['wile']);
export const GRUNT_RATE = 24000;

/** One to three grunts: more for more to say, rising where it is a question. The same words grunt alike. */
export function grunt(text: string): Float32Array {
	const rate = GRUNT_RATE;
	let seed = 7;
	for (const c of text) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
	const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
	const asks = /\?\s*$/.test(text), n = Math.min(3, 1 + Math.floor(text.length / 38)), out: number[] = [];
	for (let k = 0; k < n; k++) {
		const last = k === n - 1, long = Math.floor(rate * (0.15 + 0.13 * r() + (last ? 0.08 : 0))), f0 = 112 + 34 * r(), bend = last && asks ? 0.5 : -0.3 - 0.15 * r();
		// (a mouth nearly shut, or opened a little: "mm" to "uh")
		const open = r(), forms: [number, number, number][] = [[300 + 290 * open, 90, 1], [950 + 230 * open, 130, 0.22 + 0.3 * open], [2350, 260, 0.05 + 0.06 * open]];
		const poles = forms.map(([f, w, g]) => { const q = Math.exp(-Math.PI * w / rate); return { a: 2 * q * Math.cos(2 * Math.PI * f / rate), b: -q * q, in: (1 - q) * g * 2, y1: 0, y2: 0 }; });
		let phase = 0, wander = 0, prev = 0;
		for (let i = 0; i < long; i++) {
			const t = i / long;
			if (i % 160 === 0) wander += (r() * 2 - 1 - wander) * 0.4;
			phase += f0 * (1 + bend * t) * (1 + 0.05 * wander) / rate;
			if (phase >= 1) phase -= 1;
			// The folds open slowly and shut at once; a little breath goes with it.
			const flow = phase < 0.6 ? Math.sin(Math.PI * phase / 0.6) ** 2 * (1 - 0.35 * phase) : 0, push = (flow - prev) * 6 + (r() - 0.5) * 0.12 * (0.3 + flow);
			prev = flow;
			let y = 0;
			for (const p of poles) { const v = push * p.in * 8 + p.a * p.y1 + p.b * p.y2; p.y2 = p.y1; p.y1 = v; y += v; }
			out.push(y * Math.min(1, t / 0.12) * Math.min(1, (1 - t) / 0.35));
		}
		if (!last) for (let i = Math.floor(rate * (0.07 + 0.08 * r())); i > 0; i--) out.push(0);
	}
	const top = out.reduce((m, x) => Math.max(m, Math.abs(x)), 1e-6);
	return Float32Array.from(out, (x) => Math.tanh(x / top * 1.3) * 0.5);
}
