import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLook } from '../src/town/avatar.ts';
import { DYE, DYES, FORMS, FORM_NAME, gaitOf, HATS, HAT_NAME, paceFor, slideOf, TURN, WALK } from '../src/town/forms.ts';

/** Someone walked over `squares`, one every `each` ms, drawn sixty times a second till `after` ms past the last. */
function walked(squares: [number, number][], each: number, after = 900, known?: number) {
	let x = 0, y = 0, sl = slideOf(undefined, 0, 0, 0), g = gaitOf(undefined, 0, 0, 0, 0, 0).gait;
	const seen: { t: number; x: number; y: number; stride: number; way: string; busy: boolean }[] = [];
	for (let t = 1000, n = 0; t < 1000 + squares.length * each + after; t += 1000 / 60) {
		if (n < squares.length && t >= 1000 + n * each) { x += squares[n][0]; y += squares[n][1]; n++; }
		sl = slideOf(sl.slide, x, y, t, known);
		const r = gaitOf(g, x, y, sl.x, sl.y, t);
		g = r.gait;
		seen.push({ t: t - 1000, x: sl.x, y: sl.y, stride: r.stride, way: g.way, busy: r.busy });
	}
	return seen;
}
const right = (n: number) => Array.from({ length: n }, (): [number, number] => [1, 0]);

test('every figure has a name, and the one picked is kept and sent; a made-up one is the first', () => {
	const l = { figure: 1, face: 1 };
	for (const f of FORMS) { assert.ok(FORM_NAME[f]); assert.equal(cleanLook({ ...l, form: f }).form ?? FORMS[0], f); }
	// (whoever has not chosen wears a tunic, and so do those who wore what is gone)
	assert.equal(FORMS[0], 'tunic');
	assert.equal(cleanLook({ ...l, form: 'walker' }).form ?? FORMS[0], 'tunic');
	assert.equal(cleanLook({ ...l, form: 'cloak' }).form, 'cloak');
	for (const form of ['dragon', 'toString', 3, null, undefined]) assert.equal(cleanLook({ ...l, form }).form, undefined);
});

test('they face the way they go, on the stairs too, and turn to you once they have stopped', () => {
	const ways = (steps: [number, number][]) => { const s = walked(steps, 180); return steps.map((_, i) => s.filter((q) => q.t < (i + 1) * 180).at(-1)!.way); };
	assert.deepEqual(ways([[0, -1]]), ['up']);
	assert.deepEqual(ways([[1, 0], [-1, 0]]), ['right', 'left']);
	assert.deepEqual(ways([[1, 0], [0, 1], [1, 0], [0, 1]]), ['right', 'right', 'right', 'right']);
	assert.deepEqual(ways([[1, 0], [0, -1], [0, -1]]), ['right', 'right', 'up']);
	const s = walked([[0, -1], [0, -1]], 180, 1200);
	assert.equal(s.find((q) => q.t > 180 + 200 + TURN / 2)!.way, 'up', 'not at once');
	assert.equal(s.at(-1)!.way, 'down');
	assert.equal(s.at(-1)!.busy, false, 'and then nothing is left to draw');
});

test('a walk is at an even speed, with no stop or jump at a square, for you and for those heard of over the line', () => {
	for (const [each, known] of [[180, 180], [95, 95], [140, 140], [180, undefined], [95, undefined], [160, undefined]] as const) {
		const s = walked(right(14), each, 900, known), usual = 1000 / 60 / each;
		// (the first squares are where a pace not known beforehand is learnt)
		const going = s.filter((q) => q.t > each * 4 && q.t < each * 13).map((q, i, all) => (i ? q.x - all[i - 1].x : usual));
		for (const d of going) assert.ok(d > usual * 0.5 && d < usual * 1.6, `${each}/${known}: ${(d / usual).toFixed(2)} of the usual`);
		assert.equal(s.at(-1)!.x, 14);
		for (let i = 1; i < s.length; i++) assert.ok(s[i].x >= s[i - 1].x && s[i].x - s[i - 1].x < 0.45);
	}
});

test('a square is a step, the next is the other foot, and they stop with their feet together', () => {
	const one = walked(right(1), 180), two = walked(right(2), 180);
	assert.ok(Math.max(...one.map((q) => Math.abs(q.stride))) > 0.9);
	assert.ok(Math.max(...two.map((q) => q.stride)) > 0.9 && Math.min(...two.map((q) => q.stride)) < -0.9);
	for (const s of [one, two, walked(right(9), 95)]) assert.ok(Math.abs(s.at(-1)!.stride) < 1e-9);
	// (no foot leaps from one picture to the next)
	for (let i = 1; i < two.length; i++) assert.ok(Math.abs(two[i].stride - two[i - 1].stride) < 0.4);
});

test('one who is sent far off is there at once, and does not run there', () => {
	const s = walked([[30, 4]], WALK);
	assert.ok(s.every((q) => q.x === 30 && q.y === 4 && q.stride === 0));
});

test('quicker on their way, but no quicker on their feet: the paces are longer', () => {
	const swings = (each: number) => { const s = walked(right(8), each).map((q) => Math.sign(Math.round(q.stride * 1e6))).filter(Boolean); return s.filter((q, i) => i && q !== s[i - 1]).length / (8 * each); };
	// (when a square took 180 ms, there was a pace to each)
	assert.ok(swings(WALK) <= 1.05 / 180, `${swings(WALK)}`);
});

test('a short way is walked briskly, not strolled, and a long one hurried', () => {
	assert.equal(paceFor(1), paceFor(4));
	assert.ok(paceFor(4) >= 150 && paceFor(4) <= 180 && paceFor(12) < paceFor(4) && paceFor(40) < paceFor(12) && paceFor(400) >= 90);
});

test('every hat has a name and is kept and sent; a made-up one is none', () => {
	const l = { figure: 1, face: 1 };
	for (const h of HATS) { assert.ok(HAT_NAME[h]); assert.equal(cleanLook({ ...l, hat: h }).hat ?? 'none', h); }
	for (const d of DYES) { assert.ok(DYE[d].name); assert.equal(cleanLook({ ...l, dye: d }).dye ?? 'own', d); }
	assert.equal(cleanLook({ ...l, dye: 'puce' }).dye, undefined);
	for (const hat of ['fez', 2, null]) assert.equal(cleanLook({ ...l, hat }).hat, undefined);
});
