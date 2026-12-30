import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocksOf, headOf, posed, spareRows } from '../src/town/blocky.ts';
import { DRAWN } from '../src/town/drawn.ts';

const GROUND = [20, 10, 10], INK = [200, 60, 50], FINE = 4;
/** One block, `FINE` samples across, each sample given by `at`: null is nothing there. */
const block = (at: (n: number) => number[] | null) => blocksOf(Array.from({ length: FINE * FINE }, (_, n) => { const c = at(n); return c ? [...c, 255] : [0, 0, 0, 0]; }).flat(), 1, FINE, [GROUND, INK], 1)[0];

test('a block is there when half of it is covered', () => {
	assert.equal(block((n) => n < 7 ? INK : null), -1);
	assert.equal(block((n) => n < 8 ? INK : null), 1);
});
test('a block is one flat colour, whatever is mixed at an edge', () => {
	assert.equal(block((n) => n < 12 ? INK : [150, 45, 38]), 1);
});
test('an eye or a gap that fills nearly half of a block takes it', () => {
	assert.equal(block((n) => n < 7 ? GROUND : INK), 0);
	assert.equal(block((n) => n < 5 ? GROUND : INK), 1);
});

const FORMS = Object.keys(DRAWN) as (keyof typeof DRAWN)[], WAYS = ['down', 'up', 'left', 'right'] as const;
const square = (rows: string[], what: string) => { assert.equal(rows.length, 24, what); for (const r of rows) assert.match(r, /^[.0126]{24}$/, what); };
test('everybody is drawn from the front, the side and the back, 24 by 24', () => {
	for (const f of FORMS) { assert.equal(DRAWN[f].length, 3); DRAWN[f].forEach((v) => square(v, f)); }
});
test('they stay whole at every point of a step, with a hat and without', () => {
	for (const f of FORMS) for (const way of WAYS) for (const hat of [false, true]) for (const a of [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1]) for (const b of [-1, 0, 1]) square(posed(f, way, a, b, hat), `${f} ${way} ${a} ${b}`);
});
test('standing still they are as they were drawn, and a step moves nothing but the feet', () => {
	for (const f of FORMS) {
		assert.deepEqual(posed(f, 'down'), DRAWN[f][0]);
		if (f === 'pawn' || f === 'bishop') continue;
		const one = posed(f, 'down', 1), other = posed(f, 'down', -1);
		assert.notDeepEqual(one, other, f); assert.deepEqual(one.slice(0, 20), DRAWN[f][0].slice(0, 20));
		assert.notDeepEqual(posed(f, 'right', 1, 0), DRAWN[f][1], f);
	}
});
test('a hat finds the head, and room is made for it in the body', () => {
	for (const f of FORMS) for (const way of WAYS) {
		const h = headOf(posed(f, way, 0, 0, true));
		assert.ok(h.x >= 10 && h.x <= 14 && h.y > 4 && h.y < 8 && h.r >= 3.4 && h.r <= 3.9, `${f} ${way} ${JSON.stringify(h)}`);
		assert.ok(spareRows(f).every((y) => y > 9 && y < 21));
	}
});

test('the Storyteller is a spirit: no feet, and a gown that drifts', async () => {
	const { posed, trailing } = await import('../src/town/blocky.ts');
	for (const way of ['down', 'up', 'left', 'right'] as const) {
		const rows = posed('habit', way), [l, m, r] = [-1, 0, 1].map((s) => trailing(rows, s));
		for (const t of [l, m, r]) { assert.equal(t.length, 24); assert.ok(t.every((q) => q.length === 24)); assert.ok(t.slice(21).every((q) => /^\.+$/.test(q)), 'nothing touches the ground'); }
		assert.notDeepEqual(l, r); assert.deepEqual(m.slice(0, 16), rows.slice(0, 16));
	}
});
test('TWO COLOURS: every outfit has some of both, from every side, and is the same shape as in one', async () => {
	const { DRAWN } = await import('../src/town/drawn.ts'), { twoToned, posed } = await import('../src/town/blocky.ts');
	for (const form of Object.keys(DRAWN) as (keyof typeof DRAWN)[]) for (const [i, way] of (['down', 'right', 'up'] as const).entries()) {
		const one = DRAWN[form][i].join('\n'), two = twoToned(form)[i].join('\n'), count = (r: RegExp) => (two.match(r) ?? []).length;
		assert.equal(two.replace(/[^.\n]/g, '0'), one.replace(/[^.\n]/g, '0'));
		assert.ok(count(/[789]/g) >= (i === 2 ? 0 : 8) && count(/[016]/g) >= 40, `${form} ${way}: ${count(/[789]/g)}`);
		assert.deepEqual(posed(form, way, 0.5, 1, true, true).map((r) => r.replace(/[^.]/g, '0')), posed(form, way, 0.5, 1, true).map((r) => r.replace(/[^.]/g, '0')));
	}
});
