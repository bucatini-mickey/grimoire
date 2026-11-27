/**
 * audit-sage.test.ts - audit C2: with two Demons about, a Sage is shown the one that killed them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Info } from '../src/core/index.ts';
import { gameOn, autoNight, ok, refused } from './helpers.ts';

test('C2: the Sage’s two players include the Demon that killed them, not just any Demon', () => {
	// 0 fang-gu, 1 witch, 2 sage, 3 dreamer, 4 oracle, 5 clockmaker, 6 mutant
	let s = ok(autoNight(gameOn('sects-and-violets', ['fang-gu', 'witch', 'sage', 'dreamer', 'oracle', 'clockmaker', 'mutant'])), { type: 'end-night' });
	// A second Demon, made by hand.
	s = ok(s, [{ type: 'adjust', seat: 4, character: 'no-dashii', alignment: 'evil' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	s = autoNight(s, { 'fang-gu': { type: 'choose', target: 2 }, 'no-dashii': { type: 'choose', target: 6 } }, 'sage');
	assert.equal(s.night!.demonKillers![2], 0);
	const two = (a: number, b: number): Info => ({ kind: 'players', players: [a, b] });
	refused(s, { type: 'tell', info: two(4, 3) }, /Demon that killed/);
	ok(s, { type: 'tell', info: two(0, 3) });
});
