/**
 * bell.test.ts - the bell: one short strike by default, everything in it silent by the end of its tail,
 * and nothing that repeats or drones on (it is asked for once and plays once).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

/** Just enough of the web audio API to see what a bell sets going and when it all ends. */
function fakeAudio() {
	const made = { oscillators: [] as { hz: number; start: number; stop: number }[], noises: 0, loops: 0, ends: [] as number[] };
	const param = (initial = 0) => ({ value: initial, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
	const node = (extra: object = {}) => {
		const n: Record<string, unknown> = { connect: (to: unknown) => to, ...extra };
		return n;
	};
	const ctx = {
		currentTime: 10, sampleRate: 8000, state: 'running', destination: node(),
		createGain: () => node({ gain: param(1) }),
		createDynamicsCompressor: () => node(),
		createBiquadFilter: () => node({ frequency: param(), Q: param(), type: '' }),
		createOscillator: () => {
			const rec = { hz: 0, start: 0, stop: 0 };
			made.oscillators.push(rec);
			return node({
				frequency: { set value(v: number) { rec.hz = v; }, get value() { return rec.hz; } },
				start: (t: number) => { rec.start = t; }, stop: (t: number) => { rec.stop = t; made.ends.push(t); }
			});
		},
		createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len) }),
		createBufferSource: () => { made.noises++; const s: Record<string, unknown> = node({ start() {}, set loop(v: boolean) { if (v) made.loops++; } }); return s; },
		resume: () => Promise.resolve()
	};
	(globalThis as Record<string, unknown>).AudioContext = function () { return ctx; };
	return made;
}

// (the page keeps one audio context, so one stand-in serves every test, emptied between them)
const audioMade = fakeAudio();
function fresh() {
	audioMade.oscillators.length = 0; audioMade.ends.length = 0; audioMade.noises = 0; audioMade.loops = 0;
	return audioMade;
}

test('BELL: one strike by default, silent within its tail, and it never loops', async () => {
	const made = fresh();
	const { bell, BELL_TAIL, BELL_PARTIALS } = await import('../src/town/voice.ts');
	bell();
	assert.equal(made.noises, 1, 'one clapper knock: one strike');
	assert.equal(made.loops, 0, 'nothing loops');
	assert.ok(made.oscillators.length >= BELL_PARTIALS.length, 'a bell is many partials, not a single note');
	for (const o of made.oscillators) assert.ok(o.stop - 10 <= BELL_TAIL, `every partial ends within ${BELL_TAIL}s (${o.stop - 10})`);
	const lowest = Math.min(...made.oscillators.map((o) => o.hz)), highest = Math.max(...made.oscillators.map((o) => o.hz));
	assert.ok(lowest < 330 && highest > 330 * 3, `partials span the strike note (${lowest} to ${highest})`);
});

test('BELL: the low partials ring longest, the high ones are gone first', async () => {
	const { BELL_PARTIALS } = await import('../src/town/voice.ts');
	const byRatio = [...BELL_PARTIALS].sort((a, b) => a.ratio - b.ratio);
	assert.ok(byRatio[0].ring >= byRatio[byRatio.length - 1].ring * 3, 'the hum outlasts the top partial');
	for (const p of BELL_PARTIALS) assert.ok(p.ring > 0 && p.amp > 0 && p.amp <= 1);
});

test('BELL: asked for several, it is a few separate strikes, never more than three', async () => {
	const made = fresh();
	const { bell } = await import('../src/town/voice.ts');
	bell(9);
	assert.equal(made.noises, 3, 'three knocks at most');
});
