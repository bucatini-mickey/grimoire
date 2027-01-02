/**
 * sounds.ts - every sound the game makes, worked out from numbers when it is first wanted (no sound files): the bell,
 * and what may go with nightfall, daybreak, a death and the rest. Each moment has a few to choose from and "None";
 * the choice is each phone's own. Nothing here ever marks that somebody is woken at night: a sound would tell the table.
 */
import { audio } from './voice.ts';

export const RATE = 32000;
type Tape = Float32Array;
const TAU = Math.PI * 2;
/** A small repeatable noise: the same sound comes out the same every time. */
function grit(seed: number) { let s = seed | 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; }; }
const tape = (secs: number): Tape => new Float32Array(Math.ceil(secs * RATE));

/** One ringing tone laid on the tape: struck at `at`, dying away to a thousandth over `ring` seconds. */
function tone(t: Tape, at: number, hz: number, amp: number, ring: number, rise = 0.002) {
	const from = Math.floor(at * RATE), n = Math.min(t.length - from, Math.floor(ring * 1.15 * RATE)), w = TAU * hz / RATE, k = 2 * Math.cos(w), fall = Math.exp(-6.9 / (ring * RATE)), up = Math.max(1, rise * RATE);
	let a = 0, b = Math.sin(w), env = amp;
	for (let i = 0; i < n; i++) { t[from + i] += a * env * (i < up ? i / up : 1); const c = k * b - a; a = b; b = c; env *= fall; }
}
/** A burst of noise through a band, dying away: a knock, a rustle, the clapper's touch. */
function hiss(t: Tape, at: number, secs: number, hz: number, wide: number, amp: number, seed = 7, rise = 0.001) {
	const r = grit(seed), from = Math.floor(at * RATE), n = Math.min(t.length - from, Math.floor(secs * RATE)), f = 2 * Math.sin(Math.PI * Math.min(hz, RATE / 6) / RATE), fall = Math.exp(-6.9 / (secs * RATE)), up = Math.max(1, rise * RATE);
	let lo = 0, band = 0, env = amp;
	for (let i = 0; i < n; i++) { const hi = r() - lo - wide * band; band += f * hi; lo += f * band; t[from + i] += band * env * (i < up ? i / up : 1); env *= fall; }
}
/** A voice that glides: `hz` and `amp` follow the note through (0 to 1). */
function glide(t: Tape, at: number, secs: number, hz: (u: number) => number, amp: (u: number) => number, parts: number[] = [1]) {
	const from = Math.floor(at * RATE), n = Math.min(t.length - from, Math.floor(secs * RATE));
	let p = 0;
	for (let i = 0; i < n; i++) { const u = i / n; p += TAU * hz(u) / RATE; let v = 0; for (let k = 0; k < parts.length; k++) v += parts[k] * Math.sin(p * (k + 1)); t[from + i] += v * amp(u); }
}
/** A plucked string (Karplus and Strong's): the lute. */
function pluck(t: Tape, at: number, hz: number, amp: number, secs = 2.2) {
	const r = grit(Math.round(hz * 10)), N = Math.max(2, Math.round(RATE / hz - 0.5)), line = new Float32Array(N), from = Math.floor(at * RATE), n = Math.min(t.length - from, Math.floor(secs * RATE));
	let was = 0; for (let i = 0; i < N; i++) { was = was * 0.45 + r() * 0.55; line[i] = was; }
	const keep = Math.exp(-5 / (secs * hz));
	for (let i = 0, j = 0; i < n; i++) { const v = line[j], next = line[j + 1 === N ? 0 : j + 1]; line[j] = (v + next) * 0.5 * keep; t[from + i] += v * amp * Math.min(1, (n - i) / 800); j = j + 1 === N ? 0 : j + 1; }
}
/** A skin drum: the note falls as it is struck. */
const drum = (t: Tape, at: number, hz: number, amp: number, secs = 0.7) => { glide(t, at, secs, (u) => hz * (1 + 0.9 * Math.exp(-u * 26)), (u) => amp * Math.exp(-u * 6) * Math.min(1, u * 400), [1, 0.25, 0.08]); hiss(t, at, 0.05, hz * 9, 0.8, amp * 0.35, 5); };
/** Wood struck. */
const wood = (t: Tape, at: number, hz: number, amp: number) => { tone(t, at, hz, amp, 0.09, 0.0005); tone(t, at, hz * 2.42, amp * 0.5, 0.05, 0.0005); tone(t, at, hz * 4.1, amp * 0.22, 0.03, 0.0005); hiss(t, at, 0.02, hz * 3, 0.7, amp * 0.6, 11); };
/** Iron touched. */
const iron = (t: Tape, at: number, hz: number, amp: number, ring = 0.25) => { for (const [k, a] of [[1, 1], [1.73, 0.7], [2.61, 0.55], [3.92, 0.35], [5.3, 0.2]]) tone(t, at, hz * k, amp * a * 0.4, ring / Math.sqrt(k), 0.0005); hiss(t, at, 0.03, hz * 3, 0.6, amp * 0.6, 13); };
/** A horn: it swells, and it is never quite steady. */
const horn = (t: Tape, at: number, secs: number, hz: number, amp: number) => glide(t, at, secs, (u) => hz * (1 - 0.05 * Math.exp(-u * 30) + 0.004 * Math.sin(u * secs * 33)), (u) => amp * Math.min(1, u * secs * 14) * Math.min(1, (1 - u) * secs * 7) * (0.8 + 0.2 * u), [0.5, 0.42, 0.34, 0.22, 0.13, 0.08, 0.04]);

/**
 * A cast bell's partials against its strike note: the hum an octave under, the prime, the minor third that makes a bell
 * a bell, the fifth, the octave, and the clang above, which is loud for an instant and gone. Each as `[ratio, loudness, share of the ring]`.
 */
export const CAST: readonly (readonly [number, number, number])[] = [
	[0.5, 0.5, 1], [1, 0.55, 0.72], [1.189, 0.62, 0.62], [1.506, 0.2, 0.36], [2, 0.85, 0.4], [2.52, 0.3, 0.2], [2.67, 0.28, 0.19], [3.01, 0.42, 0.2], [4.17, 0.34, 0.12], [5.43, 0.24, 0.08], [6.8, 0.16, 0.055], [8.2, 0.1, 0.04]
];
/** A bell struck. `bright`: how much of the clang is let through; `soft`: a muffled clapper. No bell is quite round, so each partial is two a hair apart, and beats. */
function cast(t: Tape, at: number, hz: number, amp: number, ring: number, bright = 1, soft = false) {
	CAST.forEach(([k, a, r], i) => {
		const loud = amp * a * 0.3 * (k > 2 ? bright : 1), apart = 1 + (0.0007 + 0.0004 * ((i * 7) % 5)) * (k < 1 ? 1.4 : 1);
		tone(t, at, hz * k, loud * 0.62, ring * r, soft ? 0.03 : 0.0015);
		tone(t, at, hz * k * apart, loud * 0.38, ring * r * 0.94, soft ? 0.03 : 0.0015);
	});
	if (!soft) { hiss(t, at, 0.05, hz * 6, 0.9, amp * 0.3 * bright, 3); hiss(t, at, 0.012, Math.min(5000, hz * 11), 0.8, amp * 0.3 * bright, 4); }
	else hiss(t, at, 0.09, hz * 2, 1.1, amp * 0.25, 3, 0.01);
}

/** A stone room or an open green round the dry sound: `wet` 0 to 1, `long` seconds. Two ears, a little different. */
function room(dry: Tape, wet: number, long: number): [Tape, Tape] {
	const ear = (shift: number): Tape => {
		const out = new Float32Array(dry.length), sum = new Float32Array(dry.length);
		for (const ms of [29.7, 37.1, 41.1, 43.7, 53.3, 61.7]) {
			const N = Math.round((ms + shift) * RATE / 1000), buf = new Float32Array(N), g = 10 ** (-3 * (N / RATE) / long);
			let low = 0;
			for (let i = 0, j = 0; i < dry.length; i++) { const v = buf[j]; low = v * 0.62 + low * 0.38; buf[j] = dry[i] + low * g; sum[i] += v; j = j + 1 === N ? 0 : j + 1; }
		}
		for (const ms of [5.0, 1.7]) {
			const N = Math.round((ms + shift / 9) * RATE / 1000), buf = new Float32Array(N);
			for (let i = 0, j = 0; i < sum.length; i++) { const v = buf[j], x = sum[i] + v * 0.6; buf[j] = x; sum[i] = v - x * 0.6; j = j + 1 === N ? 0 : j + 1; }
		}
		for (let i = 0; i < out.length; i++) out[i] = dry[i] + sum[i] * wet * 0.16;
		return out;
	};
	return [ear(0), ear(1.3)];
}
/** Made as loud as it should be, never clipped, and brought gently to nothing at its end. */
function finish(ears: [Tape, Tape], peak: number): [Tape, Tape] {
	let top = 0.0001;
	const most = () => { top = 0.0001; for (const e of ears) for (const v of e) if (Math.abs(v) > top) top = Math.abs(v); };
	most();
	// (the first knock is rounded over, so that what rings after it is heard as loud as it should be)
	for (const e of ears) for (let i = 0; i < e.length; i++) e[i] = Math.tanh(e[i] / top * 1.9);
	most();
	const n = ears[0].length, tail = Math.min(n, Math.floor(RATE * 0.35)), k = peak / top;
	for (const e of ears) for (let i = 0; i < n; i++) e[i] *= k * (i > n - tail ? ((n - i) / tail) ** 2 : 1);
	return ears;
}

interface Recipe { name: string; secs: number; peak: number; wet: number; long: number; /** Between one stroke and the next, when it is rung more than once. */ gap?: number; play: (t: Tape) => void }
const r = (name: string, secs: number, peak: number, wet: number, long: number, play: (t: Tape) => void, gap?: number): Recipe => ({ name, secs, peak, wet, long, play, gap });
const NOTE = { D3: 146.8, F3: 174.6, G3: 196, A3: 220, Bb3: 233.1, C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, Fs4: 370, G4: 392, A4: 440, B4: 493.9, D5: 587.3 };
const lute = (t: Tape, notes: number[], step: number, amp = 0.5) => notes.forEach((hz, i) => pluck(t, i * step, hz, amp * (i ? 0.85 : 1), 2.4));
/** One chirp of a small bird. */
const chirp = (t: Tape, at: number, hz: number, to: number, secs: number, amp: number) => glide(t, at, secs, (u) => hz + (to - hz) * u + 180 * Math.sin(u * 40), (u) => amp * Math.sin(Math.PI * u) ** 1.5);

/** A few small birds, some way off, with rests between them. */
function birds(t: Tape, from: number, until: number, amp: number) {
	const s = grit(21);
	for (let at = from; at < until;) { const hz = 2100 + 700 * Math.abs(s()), n = 2 + Math.floor(Math.abs(s()) * 3), a = amp * (0.55 + 0.45 * Math.abs(s())); for (let i = 0; i < n; i++) chirp(t, at + i * 0.11, hz, hz + 400 * s(), 0.085, a); at += n * 0.11 + 0.3 + 0.4 * Math.abs(s()); }
}
const drone = (t: Tape) => { for (const [hz, a] of [[73.4, 1], [110, 0.6], [146.8, 0.5], [174.6, 0.28]]) glide(t, 0, 5.2, (u) => hz * (1 + 0.002 * Math.sin(u * 30)), (u) => a * 0.3 * Math.sin(Math.PI * u), [1, 0.5, 0.3, 0.15]); };
const matins = (t: Tape) => { cast(t, 0, 587, 1, 4, 0.5); cast(t, 0.7, 784, 0.7, 3.5, 0.45); };

export type Moment = 'bell' | 'night' | 'dawn' | 'death' | 'nominate' | 'tick' | 'hand' | 'end' | 'word' | 'door' | 'steps' | 'page';
export interface Choice { id: string; name: string }
interface MomentDef { label: string; about: string; first: string; sounds: Record<string, Recipe> }
export const MOMENTS: Record<Moment, MomentDef> = {
	bell: {
		label: 'The bell', about: 'Rung to call everyone back, and when time is up.', first: 'great', sounds: {
			church: r('Village church', 6, 0.9, 0.5, 2.2, (t) => cast(t, 0, 392, 1, 10, 0.6), 1.9),
			great: r('Cathedral', 9, 0.92, 0.7, 3.6, (t) => cast(t, 0, 208, 1, 16, 0.6), 2.6),
			peal: r('Three bells', 6.5, 0.9, 0.5, 2.2, (t) => { cast(t, 0, 523.3, 0.8, 7, 0.5); cast(t, 0.42, 440, 0.85, 8, 0.5); cast(t, 0.84, 349.2, 1, 9, 0.5); }, 2.3),
			knell: r('Muffled knell', 7, 0.9, 0.7, 3.2, (t) => cast(t, 0, 233, 1, 12, 0.12, true), 2.4),
			crier: r('Crier\u2019s hand bell', 2.8, 0.75, 0.2, 0.9, (t) => { for (let i = 0; i < 6; i++) cast(t, i * 0.19 + (i % 2) * 0.02, i % 2 ? 1174 : 1190, i % 2 ? 0.7 : 1, 1.5, 0.55); }, 1.6),
			chapel: r('Small chapel bell', 4, 0.8, 0.5, 1.8, (t) => { cast(t, 0, 740, 1, 3.4, 0.6); cast(t, 0.62, 740, 0.75, 3.2, 0.5); }, 1.8),
			horn: r('Watchman\u2019s horn', 3.2, 0.75, 0.6, 2.2, (t) => { horn(t, 0, 0.5, NOTE.D3, 0.6); horn(t, 0.52, 1.6, NOTE.A3, 0.8); }, 2.4),
			clapper: r('Wooden clapper', 1.6, 0.8, 0.3, 0.9, (t) => { for (const [i, at] of [0, 0.16, 0.32, 0.62].entries()) wood(t, at, 610 + (i % 2) * 60, 1); }, 1.3)
		}
	},
	night: {
		label: 'Nightfall', about: 'When the town goes to sleep.', first: 'dusk', sounds: {
			dusk: r('Low drone and curfew bell', 8, 0.42, 0.8, 3.4, (t) => { drone(t); cast(t, 1.6, 294, 0.42, 7, 0.12, true); }),
			owl: r('An owl', 4.2, 0.45, 0.7, 2.6, (t) => { const hoot = (at: number, secs: number, a: number) => { glide(t, at, secs, (u) => 330 + 26 * Math.sin(Math.PI * u), (u) => a * Math.sin(Math.PI * u) ** 0.8, [1, 0.12, 0.05]); hiss(t, at, secs, 340, 0.3, a * 0.12, 9, 0.1); }; hoot(0, 0.34, 0.8); hoot(0.75, 0.16, 0.55); hoot(0.98, 0.16, 0.6); hoot(1.24, 0.85, 1); }),
			lute: r('Lute, falling', 4.2, 0.55, 0.5, 2, (t) => lute(t, [NOTE.A4, NOTE.F4, NOTE.E4, NOTE.D4, NOTE.A3], 0.34)),
			drone: r('Low drone', 5.5, 0.5, 0.8, 3.4, drone),
			curfew: r('Curfew bell', 6.5, 0.5, 0.8, 3, (t) => cast(t, 0, 294, 1, 6.5, 0.2, true))
		}
	},
	dawn: {
		label: 'Daybreak', about: 'When the town wakes.', first: 'matins', sounds: {
			matins: r('Matins bell and birds', 5.5, 0.4, 0.6, 2.2, (t) => { matins(t); birds(t, 1.1, 4.4, 0.07); }),
			cock: r('A cockerel', 2.8, 0.45, 0.4, 1.6, (t) => { const crow = (at: number, secs: number, a: number, f: (u: number) => number) => glide(t, at, secs, (u) => f(u) * (1 + 0.012 * Math.sin(u * secs * 190)), (u) => a * Math.min(1, u * 14) * Math.min(1, (1 - u) * 5), [0.4, 0.6, 0.45, 0.35, 0.2, 0.12]); crow(0, 0.16, 0.7, () => 430); crow(0.21, 0.13, 0.7, () => 560); crow(0.38, 0.22, 0.9, (u) => 600 + 90 * u); crow(0.62, 1.05, 1, (u) => 720 - 60 * u - 230 * u ** 4); }),
			birds: r('Morning birds', 4, 0.16, 0.6, 1.8, (t) => birds(t, 0, 3.2, 0.6)),
			lute: r('Lute, rising', 4.2, 0.55, 0.5, 2, (t) => lute(t, [NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.D5], 0.27)),
			bell: r('Matins bell', 4.5, 0.5, 0.6, 2.2, matins)
		}
	},
	death: {
		label: 'A death', about: 'Read out at dawn, or at the end of an execution.', first: 'drum', sounds: {
			drum: r('Slow drum', 3, 0.8, 0.5, 2.2, (t) => { drum(t, 0, 62, 1, 1.1); drum(t, 0.85, 56, 0.9, 1.5); }),
			toll: r('One deep toll', 8, 0.75, 0.8, 3.6, (t) => cast(t, 0, 165, 1, 14, 0.25, true)),
			strings: r('Low strings', 4, 0.55, 0.7, 2.6, (t) => { for (const hz of [NOTE.D3 / 2, NOTE.F3 / 2 * 1, NOTE.A3 / 2 * 0.944]) glide(t, 0, 3.6, (u) => hz * (1 + 0.004 * Math.sin(u * 60)), (u) => 0.4 * Math.min(1, u * 9) * (1 - u) ** 1.2, [0.7, 0.5, 0.42, 0.3, 0.24, 0.16, 0.1]); }),
			crow: r('A crow', 2, 0.5, 0.4, 1.4, (t) => { for (const [at, a] of [[0, 1], [0.5, 0.85]]) { const s = grit(31); glide(t, at, 0.34, (u) => 520 - 110 * u + 45 * s(), (u) => a * Math.min(1, u * 18) * (1 - u) ** 0.6, [0.5, 0.6, 0.7, 0.5, 0.35, 0.2]); } })
		}
	},
	nominate: {
		label: 'A nomination', about: 'Someone is put up before the town.', first: 'gavel', sounds: {
			gavel: r('Gavel', 1.2, 0.38, 0.5, 1.4, (t) => { wood(t, 0, 290, 1); wood(t, 0.24, 280, 0.75); }),
			roll: r('Drum roll', 2, 0.6, 0.4, 1.4, (t) => { for (let i = 0; i < 17; i++) hiss(t, i * 0.055, 0.09, 900, 0.9, 0.25 + i * 0.035, 40 + i); drum(t, 0.98, 95, 1, 0.8); }),
			horn: r('Herald\u2019s horn', 2.2, 0.55, 0.5, 1.8, (t) => { horn(t, 0, 0.22, NOTE.D4, 0.7); horn(t, 0.24, 0.9, NOTE.A4, 0.8); })
		}
	},
	tick: {
		label: 'The vote clock', about: 'Each time the hand comes to a player.', first: 'wood', sounds: {
			wood: r('Wooden tick', 0.35, 0.4, 0.2, 0.5, (t) => wood(t, 0, 880, 1)),
			iron: r('Clockwork', 0.45, 0.38, 0.25, 0.6, (t) => { iron(t, 0, 1450, 0.8, 0.1); wood(t, 0.012, 420, 0.8); }),
			heart: r('Heartbeat', 0.8, 0.6, 0.2, 0.7, (t) => { drum(t, 0, 58, 1, 0.3); drum(t, 0.2, 52, 0.7, 0.35); })
		}
	},
	hand: {
		label: 'Your hand', about: 'Raised and lowered: up is the higher of the two.', first: 'tap', sounds: {
			tap: r('Knuckle on wood', 0.4, 0.4, 0.2, 0.5, (t) => wood(t, 0, 520, 1)),
			lute: r('Lute string', 1.4, 0.4, 0.3, 1, (t) => pluck(t, 0, NOTE.A4, 0.6, 1.2)),
			cloth: r('Sleeve', 0.5, 0.25, 0.1, 0.4, (t) => hiss(t, 0, 0.32, 2400, 0.9, 1, 17, 0.09))
		}
	},
	end: {
		label: 'The end', about: 'Bright when good wins, dark when evil does.', first: 'horns', sounds: {
			lute: r('Lute', 5, 0.65, 0.5, 2.4, (t) => { lute(t, [NOTE.D4, NOTE.A4, NOTE.D5], 0.2); for (const [i, hz] of [NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.D5].entries()) pluck(t, 0.85 + i * 0.03, hz, 0.5, 3.4); }),
			horns: r('Horns', 4, 0.65, 0.6, 2.4, (t) => { horn(t, 0, 0.3, NOTE.D4, 0.7); horn(t, 0.32, 0.3, NOTE.D4, 0.7); for (const hz of [NOTE.D4, NOTE.Fs4, NOTE.A4]) horn(t, 0.66, 1.9, hz, 0.5); }),
			bells: r('Bells', 7, 0.8, 0.6, 2.6, (t) => [523.3, 493.9, 440, 392, 349.2, 329.6, 293.7, 261.6].forEach((hz, i) => cast(t, i * 0.24, hz, 0.7 + i * 0.04, 4 + i * 0.2, 0.5)))
		}
	},
	word: {
		label: 'Someone wants a word', about: 'They have come to you, or ask you to meet.', first: 'knock', sounds: {
			knock: r('A knock', 0.9, 0.5, 0.3, 0.8, (t) => { for (const at of [0, 0.17]) { drum(t, at, 150, 0.6, 0.12); wood(t, at, 260, 0.8); } }),
			psst: r('Psst', 0.7, 0.28, 0.1, 0.4, (t) => { hiss(t, 0, 0.03, 1500, 0.7, 1, 19); hiss(t, 0.04, 0.34, 4800, 0.5, 1, 23, 0.03); }),
			chime: r('Shop bell', 1.6, 0.4, 0.2, 0.8, (t) => { cast(t, 0, 1320, 0.8, 1.2, 0.4); cast(t, 0.13, 1568, 0.6, 1.2, 0.4); })
		}
	},
	door: {
		label: 'Your doors', about: 'When you lock or unlock one.', first: 'bolt', sounds: {
			bolt: r('Wooden bolt', 0.7, 0.45, 0.3, 0.7, (t) => { hiss(t, 0, 0.2, 700, 0.8, 0.5, 27, 0.05); drum(t, 0.19, 120, 0.7, 0.14); wood(t, 0.19, 240, 1); }),
			iron: r('Iron key', 0.9, 0.4, 0.35, 0.9, (t) => { iron(t, 0, 900, 0.5, 0.12); iron(t, 0.12, 1100, 0.35, 0.08); iron(t, 0.27, 520, 1, 0.3); drum(t, 0.27, 130, 0.5, 0.12); })
		}
	},
	steps: {
		label: 'Your footsteps', about: 'As you walk about the town: grass, earth, stone and boards each have their own.', first: 'earth', sounds: {
			earth: r('Soft', 0.2, 0.2, 0.1, 0.3, (t) => { drum(t, 0, 85, 0.6, 0.09); hiss(t, 0, 0.09, 520, 1, 0.7, 29, 0.008); }),
			boots: r('Boots', 0.25, 0.25, 0.25, 0.4, (t) => { wood(t, 0, 210, 0.7); drum(t, 0, 105, 0.6, 0.08); hiss(t, 0.05, 0.05, 1400, 0.9, 0.3, 37, 0.01); })
		}
	},
	page: {
		label: 'Buttons', about: 'Each button you press.', first: 'quill', sounds: {
			page: r('Parchment', 0.4, 0.22, 0.05, 0.3, (t) => { hiss(t, 0, 0.12, 3200, 0.9, 0.8, 41, 0.02); hiss(t, 0.09, 0.2, 2300, 0.9, 1, 43, 0.05); }),
			tap: r('Wooden tap', 0.2, 0.25, 0.05, 0.3, (t) => wood(t, 0, 700, 1)),
			quill: r('Quill', 0.22, 0.07, 0.05, 0.3, (t) => { hiss(t, 0, 0.06, 3000, 0.9, 1, 47, 0.02); hiss(t, 0.06, 0.08, 2600, 0.9, 0.6, 49, 0.025); })
		}
	}
};
/** What is underfoot, as far as the ear goes. */
export type Ground = 'grass' | 'earth' | 'stone' | 'wood' | 'soft' | 'wet';
const UNDER: Record<string, Ground> = {
	grass: 'grass', pasture: 'grass', wheat: 'grass', leaves: 'grass', reeds: 'grass', pine: 'grass', paling: 'grass', thatch: 'grass', soil: 'earth', sand: 'earth', gravel: 'earth', clay: 'earth', tilled: 'earth',
	wood: 'wood', teak: 'wood', carpet: 'soft', snow: 'soft', mud: 'wet', water: 'wet'
};
/** (anything else that is laid or hewn is stone) */
export const groundOf = (mat: string, things: readonly string[] = []): Ground => (things.includes('plank bridge') ? 'wood' : things.includes('rug') ? 'soft' : UNDER[mat] ?? 'stone');
export const GROUNDS: Ground[] = ['grass', 'earth', 'stone', 'wood', 'soft', 'wet'];
/** How many ways a foot falls on each. */
export const TREADS = 4;
/** One footfall: heel, then sole, no two quite alike. `n`: which of them. */
function tread(t: Tape, on: Ground, n: number, boots: boolean) {
	const s = grit(61 + n * 17), wob = (k: number) => 1 + k * s(), seed = 70 + n * 3, late = 0.045 * wob(0.3), a = boots ? 1.25 : 1;
	if (on === 'wood') { drum(t, 0, 118 * wob(0.12), 0.55 * a, 0.09); wood(t, 0, 205 * wob(0.12), (boots ? 0.5 : 0.22) * wob(0.2)); hiss(t, late, 0.05, 700, 1, 0.22, seed, 0.008); }
	else if (on === 'stone') { hiss(t, 0, 0.035, 1500 * wob(0.15), 0.8, 0.5 * a, seed, 0.002); drum(t, 0, 135 * wob(0.1), 0.22 * a, 0.05); if (boots) wood(t, 0, 520 * wob(0.12), 0.3); hiss(t, late, 0.06, 2300 * wob(0.15), 1, 0.2 * wob(0.3), seed + 1, 0.01); }
	else if (on === 'grass') { hiss(t, 0, 0.1, 1900 * wob(0.2), 1.1, 0.42, seed, 0.022); hiss(t, late, 0.09, 2900 * wob(0.2), 1.1, 0.26 * wob(0.3), seed + 1, 0.03); drum(t, 0, 72, 0.28 * a, 0.07); }
	else if (on === 'soft') { drum(t, 0, 78 * wob(0.1), 0.42 * a, 0.08); hiss(t, 0, 0.09, 380, 1.2, 0.28, seed, 0.02); }
	else if (on === 'wet') { hiss(t, 0, 0.07, 620 * wob(0.2), 0.6, 0.6, seed, 0.008); glide(t, late, 0.05, (u) => 260 * wob(0) + 260 * u, (u) => 0.12 * Math.sin(Math.PI * u)); drum(t, 0, 70, 0.4 * a, 0.08); }
	else { drum(t, 0, 85 * wob(0.12), 0.6 * a, 0.09); hiss(t, 0, 0.09, 520 * wob(0.2), 1, 0.7, seed, 0.008); hiss(t, late, 0.05, 1500 * wob(0.2), 0.9, 0.18 * wob(0.4), seed + 1, 0.012); }
}
/** Loud enough to be there and no more, each ground at its own level. */
const TROD: Record<Ground, number> = { grass: 0.13, earth: 0.18, stone: 0.17, wood: 0.2, soft: 0.11, wet: 0.17 };
/** A footfall as it is heard: indoors and on stone it rings a little. */
export function madeStep(id: string, on: Ground, n: number): [Tape, Tape] | null {
	if (id !== 'earth' && id !== 'boots') return null;
	const t = tape(0.24);
	tread(t, on, n, id === 'boots');
	return finish(room(t, on === 'stone' ? 0.3 : on === 'wood' ? 0.2 : 0.06, 0.35), TROD[on] * (id === 'boots' ? 1.3 : 1));
}
export const ORDER = Object.keys(MOMENTS) as Moment[];
export const NONE = 'none';
export const choicesOf = (m: Moment): Choice[] => [...Object.entries(MOMENTS[m].sounds).map(([id, s]) => ({ id, name: s.name })), { id: NONE, name: 'None' }];

/** A sound as it is heard: two ears of samples at `RATE`. */
export function made(m: Moment, id: string): [Tape, Tape] | null {
	const s = Object.hasOwn(MOMENTS[m].sounds, id) ? MOMENTS[m].sounds[id] : null;
	if (!s) return null;
	const t = tape(s.secs);
	s.play(t);
	return finish(room(t, s.wet, s.long), s.peak);
}

// ---- this phone's own choice -------------------------------------------------------------------------------------

export type Volume = 0 | 1 | 2;
/** What has a volume of its own, under the one over all: the voices, and the moments by kind. */
export const KINDS = { bots: 'The bots\u2019 voices', people: 'Other players\u2019 voices', bells: 'Bells, nightfall, dawn and deaths', votes: 'Nominations and votes', town: 'Footsteps, doors and knocks', buttons: 'Buttons' } as const;
export type Kind = keyof typeof KINDS;
const KIND_OF: Record<Moment, Kind> = { bell: 'bells', night: 'bells', dawn: 'bells', death: 'bells', end: 'bells', nominate: 'votes', tick: 'votes', hand: 'votes', word: 'town', door: 'town', steps: 'town', page: 'buttons' };
/** Off, low, half and full; full is as loud as it was made to be. */
export const LEVELS = [0, 0.2, 0.5, 1] as const;
export type Level = 0 | 1 | 2 | 3;
interface Kept { /** Unset, it is full. */ levels?: Partial<Record<Kind, Level>>; /** Unset, it is quiet. */ vol?: Volume; /** Which set of first choices it was made against. */ v?: number; pick: Partial<Record<Moment, string>> }
const KEY = 'grimoire.sounds', OLD_BELL = 'grimoire.bell-sound', NOW = 2;
let kept: Kept | null = null, village = false, main = false, night = false, seated = false;
function mine(): Kept {
	if (kept) return kept;
	kept = { pick: {}, v: NOW };
	try {
		const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
		// (what was tapped while the first set was being tried out is let go, once: silence is kept)
		if (x && typeof x === 'object' && x.v !== NOW) { if (x.vol === 0) kept.vol = 0; for (const m of ORDER) if (x.pick?.[m] === NONE) kept.pick[m] = NONE; }
		else if (x && typeof x === 'object') { if (x.vol === 0 || x.vol === 1 || x.vol === 2) kept.vol = x.vol; for (const k of Object.keys(KINDS) as Kind[]) { const l = x.levels?.[k]; if (l === 0 || l === 1 || l === 2 || l === 3) (kept.levels ??= {})[k] = l; } for (const m of ORDER) { const id = x.pick?.[m]; if (id === NONE || (typeof id === 'string' && Object.hasOwn(MOMENTS[m].sounds, id))) kept.pick[m] = id; } }
		else if (localStorage.getItem(OLD_BELL) === 'off') kept.pick.bell = NONE;
	} catch { /* the first of each */ }
	return kept;
}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mine())); } catch { /* for this visit */ } };
// (the player's page and the Storyteller's are two pages on one phone at the practice table)
globalThis.addEventListener?.('storage', (e) => { if ((e as StorageEvent).key === KEY) kept = null; });
export const picked = (m: Moment): string => mine().pick[m] ?? MOMENTS[m].first;
export const pickSound = (m: Moment, id: string) => { mine().pick[m] = id; keep(); };
export const volume = (): Volume => mine().vol ?? 1;
export const setVolume = (v: Volume) => { mine().vol = v; keep(); };
export const levelAt = (k: Kind): Level => mine().levels?.[k] ?? 3;
export const setLevel = (k: Kind, l: Level) => { (mine().levels ??= {})[k] = l; keep(); };
/** How much of its loudness this kind is given, 0 to 1. */
export const level = (k: Kind): number => LEVELS[levelAt(k)];
const levelOf = (m: Moment) => level(KIND_OF[m]);
/** Back to the first of each, and quiet. */
export const asFirst = () => { kept = { pick: {}, v: NOW }; keep(); };
export const isFirst = () => mine().vol === undefined && !Object.values(mine().levels ?? {}).some((l) => l !== 3) && !Object.keys(mine().pick).length;
/** In the village each is on a phone of their own, and hears the town. */
export const inVillage = (on: boolean) => { village = on; };
/** The Storyteller's own phone, or a game played alone: the one that sounds for the whole room. */
export const mainPhone = () => { main = true; };
/** Whether the one here has a player's page of their own open over this one: then that page is what is heard, and this only for its buttons. */
export const heardFromSeat = (on: boolean) => { seated = on; };
/** At night a button or a step would tell the table who is awake. */
export const atNight = (on: boolean) => { night = on; };
/** What everybody sees at once: round one table a dozen phones would all sound it, so only the main one does, unless a phone's owner has set its volume. */
const SHARED: Moment[] = ['night', 'dawn', 'death', 'nominate', 'tick', 'end'], GIVES_AWAY: Moment[] = ['page', 'steps', 'door'];
export const heardHere = (m: Moment) => !(seated && m !== 'page') && !(night && GIVES_AWAY.includes(m)) && (village || main || mine().vol !== undefined || !SHARED.includes(m));
export const wantsSound = () => volume() > 0;

const ready = new Map<string, AudioBuffer>();
function bufferOf(ctx: BaseAudioContext, m: Moment, id: string, under?: { on: Ground; n: number }): AudioBuffer | null {
	const k = m + ':' + id + (under ? `:${under.on}:${under.n}` : ''), had = ready.get(k);
	if (had) return had;
	const ears = under ? madeStep(id, under.on, under.n) : made(m, id);
	if (!ears) return null;
	const b = ctx.createBuffer(2, ears[0].length, RATE);
	ears.forEach((e, i) => b.getChannelData(i).set(e));
	ready.set(k, b);
	return b;
}
/** Everything of the last sound of each kind still to be heard: trying another cuts it short. */
const sounding = new Map<Moment, { gain: GainNode; srcs: AudioBufferSourceNode[] }>();
function hush(m: Moment, ctx: AudioContext) {
	const s = sounding.get(m);
	if (!s) return;
	s.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
	for (const x of s.srcs) try { x.stop(ctx.currentTime + 0.3); } catch { /* over already */ }
	sounding.delete(m);
}
/**
 * Once the phone's sound is running. While it is held (the microphone being asked for, a call, the page just
 * opened) its clock stands still, and whatever was started would all burst out together when it woke: so a
 * sound waits a moment for it, only the latest of its kind, and is let go if the moment has passed.
 */
const waitingFor = new Map<Moment, number>();
function whenRunning(ctx: AudioContext, m: Moment, play: () => void) {
	if (ctx.state === 'running') return play();
	const asked = Date.now(), late = m === 'page' || m === 'steps' ? 150 : 1000;
	waitingFor.set(m, asked);
	void ctx.resume().then(() => {
		if (waitingFor.get(m) !== asked || Date.now() - asked > late || ctx.state !== 'running') return;
		waitingFor.delete(m);
		play();
	}, () => { /* no sound here */ });
}
/** The page is about to be busy or to go: nothing is left sounding to stutter. */
export function hushButtons() { const s = sounding.get('page'); if (s) try { hush('page', audio()); } catch { /* no sound here */ } }
let lastAt = 0;
function start(m: Moment, id: string, gain: number, times = 1, rate = 1, wait = 0) {
	if (m === 'page' && Date.now() - lastAt < 80) return;
	lastAt = Date.now();
	try {
		const ctx = audio();
		// (a page not yet touched may make no sound: nothing is saved up to burst out later)
		if (ctx.state === 'suspended' && !globalThis.navigator?.userActivation?.hasBeenActive) return;
		const b = bufferOf(ctx, m, id);
		if (!b) return;
		whenRunning(ctx, m, () => {
		hush(m, ctx);
		const g = ctx.createGain(), srcs: AudioBufferSourceNode[] = [];
		g.gain.value = gain;
		g.connect(ctx.destination);
		for (let i = 0; i < times; i++) { const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(g); s.start(ctx.currentTime + 0.02 + wait + i * (MOMENTS[m].sounds[id].gap ?? 1)); srcs.push(s); }
		sounding.set(m, { gain: g, srcs });
		});
	} catch { /* no sound here */ }
}
/** Ring this phone's bell: once, or a call of up to three. */
export function bell(times = 1, loud = false) { const v = volume(); const k = levelOf('bell'); if (v && k) start('bell', picked('bell'), k * (v === 2 ? (loud ? 0.9 : 0.55) : loud ? 0.35 : 0.25), Math.max(1, Math.min(3, Math.floor(times)))); }
/** The sound of this moment, if this phone has one for it. `rate` lifts or lowers it; `wait` holds it back. */
export function sound(m: Exclude<Moment, 'bell'>, o: { rate?: number; wait?: number } = {}) { const v = volume(); const k = levelOf(m); if (v && k && heardHere(m)) start(m, picked(m), k * (v === 2 ? 1 : 0.45), 1, o.rate, o.wait); }
let lastTread = -1;
/** A footstep of mine on this ground: never the same one twice running, and none quite as high or as loud as the last. */
export function step(on: Ground) {
	const v = volume(), id = picked('steps');
	const k = levelOf('steps');
	if (v && k && id !== NONE && heardHere('steps')) fall(id, on, k * (v === 2 ? 1 : 0.45), 0);
}
function fall(id: string, on: Ground, gain: number, wait: number) {
	try {
		const ctx = audio();
		if (ctx.state === 'suspended' && !globalThis.navigator?.userActivation?.hasBeenActive) return;
		const n = lastTread = (lastTread + 1 + Math.floor(Math.random() * (TREADS - 1))) % TREADS, b = bufferOf(ctx, 'steps', id, { on, n });
		// (a footfall missed is not made up for)
		if (!b || (ctx.state !== 'running' && !wait)) return;
		const g = ctx.createGain(), s = ctx.createBufferSource();
		g.gain.value = gain * (0.8 + 0.2 * Math.random());
		s.buffer = b; s.playbackRate.value = 0.94 + 0.12 * Math.random();
		s.connect(g); g.connect(ctx.destination);
		s.start(ctx.currentTime + 0.01 + wait);
	} catch { /* no sound here */ }
}
/** Tried on the page of sounds, as loud as it will be. */
export function tryOut(m: Moment, id: string) { try { const ctx = audio(); for (const k of ORDER) hush(k, ctx); } catch { /* no sound here */ } const full = volume() === 2, k = levelOf(m) || LEVELS[1];
	// (a few paces over grass, a path, boards and flagstones)
	if (m === 'steps') { if (id !== NONE) (['grass', 'grass', 'earth', 'earth', 'wood', 'wood', 'stone', 'stone'] as Ground[]).forEach((on, i) => fall(id, on, k * (full ? 1 : 0.45), i * 0.34)); lastAt = Date.now(); return; }
	start(m, id, k * (m === 'bell' ? (full ? 0.9 : 0.35) : full ? 1 : 0.45)); }
