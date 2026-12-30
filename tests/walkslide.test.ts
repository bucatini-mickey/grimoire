/** The walk on screen: even, never lurching after a stall, and each new sight of the town melting in over the last. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slideOf, type Slide } from '../src/town/forms.ts';
import { cornerOf, melting, MELT } from '../src/term/brush.ts';

/** The most anyone moves in one frame of a walk, after `stall` squares were taken in the first. */
function most(stall: number, each = 140) {
	let s: Slide | undefined = slideOf(undefined, 0, 0, 0).slide, was = 0, big = 0, behind = 0;
	for (let now = 0, x = 0; now < 1400; now += 16) {
		const at = now === 0 ? stall : stall + Math.floor(now / each); if (at !== x) x = at;
		const r = slideOf(s, x, 0, now, each); s = r.slide;
		big = Math.max(big, r.x - was); was = r.x; if (now > 2.2 * each) behind = Math.max(behind, x - r.x);
	}
	return { big, behind };
}
test('a walk is even, and a stall is made up within a step', () => {
	assert.ok(most(1).big < 0.15);
	const late = most(2);
	assert.ok(late.big < 0.3, `leaps ${late.big}`);
	assert.ok(late.behind < 1.2, `still ${late.behind} behind`);
});
test('the last sight fades from whole to nothing', () => {
	assert.equal(melting(0), 1); assert.equal(melting(MELT), 0); assert.equal(melting(1e9), 0);
	assert.ok(Math.abs(melting(MELT / 2) - 0.5) < 1e-9);
});
test('the corner of a map is told from any floor it shows', () => {
	const cells = Array.from({ length: 24 }, () => ({}) as { floor?: never });
	assert.equal(cornerOf(cells, 8), null);
	(cells[8 + 4] as { floor?: unknown }).floor = { wx: 32, wy: 11 };
	assert.deepEqual(cornerOf(cells, 8), { x: 30, y: 10 });
});
