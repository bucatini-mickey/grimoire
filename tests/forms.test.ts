import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMS, FORM_NAME, frameOf, gaitOf, savedForm } from '../src/town/forms.ts';

test('a square walked is one pace of four frames, ending with the feet together', () => {
	assert.deepEqual([0, 0.25, 0.5, 0.75, 1].map(frameOf), [0, 1, 2, 3, 0]);
	for (const at of [3, 7, -2, 40]) assert.equal(frameOf(at), 0);
	for (const at of [-0.25, -3.6, 12.3]) assert.ok(frameOf(at) >= 0 && frameOf(at) < 4);
});

test('every way of drawing people has a name, and the cloak is the first', () => {
	assert.ok(FORMS.every((f) => FORM_NAME[f]));
	assert.equal(savedForm(), 'cloak');
});

test('someone drawn a whole square at a time still takes steps, and stands when they stop', () => {
	// (as your own figure is: 80 ms a square, never seen between two)
	let g = gaitOf(undefined, 5, 5, 0).gait;
	const frames: number[] = [];
	for (let t = 1000, x = 5; t < 1800; t += 40) { if ((t - 1000) % 80 === 0) x++; const r = gaitOf(g, x, 5, t); g = r.gait; frames.push(r.frame); }
	assert.ok(frames.includes(1) && frames.includes(3), 'one foot, then the other: ' + frames.join(''));
	assert.ok(frames.every((f) => f > 0));
	assert.equal(gaitOf(g, g.x, 5, 2200).frame, 0);
	assert.equal(gaitOf(g, g.x - 1, 5, 2300).gait.face, -1);
});
test('others, heard of a few times a second, do not stop between one word and the next', () => {
	let g = gaitOf(undefined, 0, 0, 0).gait;
	for (let t = 1000; t < 2500; t += 50) { const r = gaitOf(g, Math.floor((t - 850) / 150), 0, t); g = r.gait; assert.ok(r.frame > 0, String(t)); }
});
