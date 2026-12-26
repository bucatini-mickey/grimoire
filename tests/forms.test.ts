import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMS, FORM_NAME, frameOf, savedForm } from '../src/town/forms.ts';

test('a square walked is one pace of four frames, ending with the feet together', () => {
	assert.deepEqual([0, 0.25, 0.5, 0.75, 1].map(frameOf), [0, 1, 2, 3, 0]);
	for (const at of [3, 7, -2, 40]) assert.equal(frameOf(at), 0);
	for (const at of [-0.25, -3.6, 12.3]) assert.ok(frameOf(at) >= 0 && frameOf(at) < 4);
});

test('every way of drawing people has a name, and the walker is the first', () => {
	assert.ok(FORMS.every((f) => FORM_NAME[f]));
	assert.equal(savedForm(), 'stick');
});
