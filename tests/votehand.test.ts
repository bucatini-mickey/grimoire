import test from 'node:test';
import assert from 'node:assert/strict';
import { firstPane, goal, handKey, onward, roomFor } from '../src/ui/votehand.ts';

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
test('the window is the largest that touches nobody, and moves up or down for the room', () => {
	const at = roomFor([[0, 0, 200, 20], [0, 220, 200, 260]], 100, 100, 170);
	assert.ok(at.r >= 98 && at.r <= 100 && Math.abs(at.y - 120) <= 2, JSON.stringify(at));
	assert.equal(roomFor([], 100, 100, 170).r, 170);
	assert.equal(roomFor([[90, 90, 110, 110]], 100, 100, 170, 0).r, 0);
});
test('panes of one width lie towards their seats, wherever the first one sits', () => {
	for (const turn of [0, 1, 3, 5.5]) {
		const seats = Array.from({ length: 7 }, (_, i): [number, number] => { const a = turn + i * 2 * Math.PI / 7; return [100 + 80 * Math.sin(a), 100 - 80 * Math.cos(a)]; });
		assert.ok(Math.abs(Math.cos(firstPane(seats, 100, 100) - turn) - 1) < 1e-9);
	}
});
test('the hand crosses the whole pane before the vote is taken, and stays where it is stopped', () => {
	const mid = 1, half = 0.3, near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} for ${b}`);
	near(goal(0.7, mid, half, true), 1.3); // from the end of the pane before to the end of this one
	near(goal(1.1, mid, half, true), 1.3); // stopped part of the way, and on again
	near(goal(1.1, mid, half, false), 1.1);
	near(goal(1.3, mid, half, false), 1.3); // waiting at the edge for an answer
	near(goal(1.3 + 2 * Math.PI, mid, half, false), 1.3 + 2 * Math.PI);
	near(goal(1.9, mid, half, false), 1); // sent back one
});
