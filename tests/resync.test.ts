/** Resync takes the face at rest from a moment after the press, so the look toward the button is not kept. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { RAW_ZERO, Resync, RESYNC, rigOf, GAINS } from '../src/avatar/trackers.ts';

const at = (pitch: number) => ({ ...RAW_ZERO, pitch });

test('resync ignores the head tipped toward the button, and a stray frame', () => {
	const r = new Resync(1000);
	// looking down at the button
	for (let t = 1000; t < 1000 + RESYNC.settle; t += 100) assert.equal(r.push(at(-15), t), null);
	// then at the screen, with one glance away
	let rest = null, i = 0;
	for (let t = 1000 + RESYNC.settle; !rest; t += 100) rest = r.push(at(i++ === 4 ? -20 : 3), t);
	assert.equal(rest.pitch, 3);
	assert.equal(rigOf(at(3), GAINS, rest).pitch, 8, 'the usual pose draws level');
});

test('resync on a slow phone still waits for a few frames', () => {
	const r = new Resync(0);
	assert.equal(r.push(at(1), RESYNC.settle), null);
	assert.equal(r.push(at(2), 4000), null);
	assert.equal(r.push(at(9), 6000)?.pitch, 2);
});
