/** What goes round the head on the letters camera is cut to the head, hair and all, and keeps its size. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { steady, wrapFor } from '../src/town/letterface.ts';
import { SIL } from '../src/town/silhouette.ts';
const head = (half: number, top: number) => Array.from({ length: SIL * SIL }, (_, i) => { const x = i % SIL, y = Math.floor(i / SIL); return y >= top && x >= 10 - half && x < 10 + half ? '8' : '0'; }).join('');
test('cloth covers the whole head, never less than the face, and never makes a tent', () => {
	const r = wrapFor(head(4, 3), 10, 8, 3.5);
	assert.ok(r * 1.2 >= 4 && r * 1.35 >= 5, `too small: ${r}`);
	assert.equal(wrapFor(head(2, 6), 10, 8, 3.5), 3.5);
	assert.ok(wrapFor(head(9, 0), 10, 8, 3.5) <= 3.5 * 1.5);
	assert.equal(wrapFor('0'.repeat(SIL * SIL), 10, 8, 3.5), 3.5);
});
test('a trembling outline does not make it swell', () => { assert.equal(steady(1.2, 1.3), 1.2); assert.equal(steady(1.2, 1.4), 1.4); assert.equal(steady(undefined, 1.1), 1.1); });
