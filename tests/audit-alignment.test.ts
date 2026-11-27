/**
 * audit-alignment.test.ts - audit B4: a new character changes no one's side. Official wiki, Pit-Hag ("Your ability
 * changes a player's character, but not their alignment"; a good player made a Demon is a good Demon) and Barber
 * (alignments stay when characters swap), read 27 November 2026.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, reduce } from '../src/core/index.ts';
import type { GameState, SeatId } from '../src/core/index.ts';
import { cardFor, wakeFor } from '../src/net/views.ts';
import { gameOn, autoNight, ok } from './helpers.ts';

// 0 fang-gu, 1 pit-hag, 2 clockmaker, 3 dreamer, 4 oracle, 5 snake-charmer, 6 mutant
const CHARS = ['fang-gu', 'pit-hag', 'clockmaker', 'dreamer', 'oracle', 'snake-charmer', 'mutant'];
const nightTwo = () => ok(ok(autoNight(gameOn('sects-and-violets', CHARS), { 'snake-charmer': { type: 'choose', target: 2 } }), { type: 'end-night' }), [{ type: 'open-nominations' }, { type: 'end-day' }]);
const team = (s: GameState, id: SeatId) => wakeFor(s, nextStep(s)!).sections.find((x) => x.title === 'Your team')?.lines[0];

test('B4: the Pit-Hag turns a good player into a Demon, and they are a good Demon, and are told', () => {
	let s = autoNight(nightTwo(), { 'snake-charmer': { type: 'choose', target: 2 } }, 'pit-hag');
	s = ok(s, { type: 'choose', target: 3, character: 'vortox' });
	assert.equal(s.seats[3].character, 'vortox');
	assert.equal(s.seats[3].alignment, 'good');
	assert.equal(cardFor(s, 3)!.team, 'good');
	s = autoNight(s, {}, 'new-demon');
	assert.equal(nextStep(s)?.id, 'new-demon:3');
	assert.equal(team(s, 3), 'Good');
});

test('B4: the Pit-Hag turns a good player into a Minion, and they stay good', () => {
	let s = autoNight(nightTwo(), { 'snake-charmer': { type: 'choose', target: 2 } }, 'pit-hag');
	s = ok(s, { type: 'choose', target: 3, character: 'witch' });
	assert.deepEqual([s.seats[3].character, s.seats[3].alignment, cardFor(s, 3)!.team === 'good' || cardFor(s, 3)!.id === 'dreamer'], ['witch', 'good', true]);
});

test('B4: the Snake Charmer and the Demon swap sides, whichever they were', () => {
	// The Demon made good by hand: the charmer becomes a good Demon, and the old Demon (now the charmer) turns to the charmer's side.
	let s = ok(nightTwo(), { type: 'adjust', seat: 0, alignment: 'good' });
	s = ok(s, { type: 'adjust', seat: 5, alignment: 'evil' });
	s = autoNight(s, {}, 'snake-charmer');
	s = ok(s, { type: 'choose', target: 0 });
	assert.deepEqual([s.seats[5].character, s.seats[5].alignment, s.seats[0].character, s.seats[0].alignment], ['fang-gu', 'good', 'snake-charmer', 'evil']);
});

test('B4: a new token by hand keeps the side; the side is turned apart', () => {
	const day = ok(autoNight(gameOn('sects-and-violets', CHARS), { 'snake-charmer': { type: 'choose', target: 2 } }), { type: 'end-night' });
	const made = ok(day, { type: 'adjust', seat: 2, character: 'witch' });
	assert.equal(made.seats[2].alignment, 'good');
	assert.equal(ok(made, { type: 'adjust', seat: 2, alignment: 'evil' }).seats[2].alignment, 'evil');
});

test('B4: a game saved before the side was recorded plays back as it was', () => {
	const day = ok(autoNight(gameOn('sects-and-violets', CHARS), { 'snake-charmer': { type: 'choose', target: 2 } }), { type: 'end-night' });
	// (as the old engine logged them: no side on the event)
	assert.equal(reduce(day, { type: 'adjusted', seat: 2, character: 'witch' }).seats[2].alignment, 'evil');
	assert.equal(reduce(day, { type: 'became-demon', seat: 2, character: 'vortox', via: 'pit-hag' }).seats[2].alignment, 'evil');
});
