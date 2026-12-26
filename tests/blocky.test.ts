import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocksOf } from '../src/town/blocky.ts';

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
