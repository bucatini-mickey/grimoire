import test from 'node:test';
import assert from 'node:assert/strict';
import { handKey, onward } from '../src/ui/votehand.ts';

test('the hand goes on clockwise, and never all the way round for a hair', () => {
	assert.ok(Math.abs(onward(6, 0.2, true) - (0.2 + 2 * Math.PI)) < 1e-9);
	assert.ok(onward(1, 0.5, true) > 1 && onward(1, 0.5, false) < 1);
	assert.ok(Math.abs(onward(1, 0.999, true) - 0.999) < 1e-9);
});
test('each leg is a movement of its own; a stop is another', () => {
	const v = { nominee: 1, at: 2, legMs: 2000 };
	assert.notEqual(handKey(v), handKey({ ...v, at: 3 }));
	assert.notEqual(handKey(v), handKey({ ...v, legMs: null }));
});
