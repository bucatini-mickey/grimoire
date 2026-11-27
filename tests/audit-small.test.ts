/**
 * audit-small.test.ts - audit C3 to C6: the Dreamer and Travellers, a Chambermaid with no one to choose, a
 * Doomsayer's choice who cannot die, and Travellers counting for the Mayor's three.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perform, nightSteps } from '../src/core/index.ts';
import type { GameState } from '../src/core/index.ts';
import { pickAllowed } from '../src/net/views.ts';
import { game, gameOn, autoNight, ok, refused } from './helpers.ts';

const dawn = (s: GameState) => ok(autoNight(s), { type: 'end-night' });
const join = (s: GameState, character: string) => ok(s, { type: 'traveller-joins', name: 'Tess', character, alignment: 'good', after: 0 });

test('C3: the Dreamer cannot choose a Traveller', () => {
	// 0 fang-gu, 1 witch, 2 dreamer, 3 clockmaker, 4 oracle, 5 sage, 6 mutant
	let s = dawn(gameOn('sects-and-violets', ['fang-gu', 'witch', 'dreamer', 'clockmaker', 'oracle', 'sage', 'mutant']));
	s = ok(join(s, 'deviant'), [{ type: 'open-nominations' }, { type: 'end-day' }]);
	s = autoNight(s, {}, 'dreamer');
	assert.equal(pickAllowed(s, 'dreamer', 2, 7), false);
	refused(s, { type: 'tell', info: { kind: 'dream', player: 7, characters: ['clockmaker', 'witch'] }, override: true }, /cannot choose a Traveller/);
});

test('C4: a Chambermaid with fewer than two other players alive is not woken', () => {
	// 0 zombuul, 1 godfather, 2 chambermaid, 3 fool, 4 tinker. Only a Zombuul that seems dead leaves so few to choose.
	const s = ok(dawn(gameOn('bad-moon-rising', ['zombuul', 'godfather', 'chambermaid', 'fool', 'tinker'])), [{ type: 'adjust', seat: 1, alive: false }, { type: 'adjust', seat: 4, alive: false }]);
	const night = (x: GameState) => ok(x, [{ type: 'open-nominations' }, { type: 'end-day' }]);
	assert.ok(nightSteps(night(s)).some((x) => x.kind === 'chambermaid'));
	const seeming: GameState = { ...s, seats: s.seats.map((x) => (x.id === 0 ? { ...x, alive: false, undead: true } : x)) };
	assert.ok(!nightSteps(night(seeming)).some((x) => x.kind === 'chambermaid'));
});

test('C5: the Doomsayer’s choice must be able to die; a refused choice spends nothing', () => {
	// 0 po, 1 godfather, 2 sailor, 3 chambermaid, 4 fool, 5 tinker, 6 grandmother
	let s = dawn(gameOn('bad-moon-rising', ['po', 'godfather', 'sailor', 'chambermaid', 'fool', 'tinker', 'exorcist']));
	s = { ...s, fabled: [{ id: 'doomsayer' }] };
	// (a sober Sailor cannot die)
	const sober = { ...s, effects: s.effects.filter((e) => e.target !== 2) };
	refused(sober, { type: 'doomsayer', by: 3, victim: 2 }, /cannot die/);
	assert.ok(!sober.spent.includes('3:doomsayer'));
	const r = perform(sober, { type: 'doomsayer', by: 3, victim: 5 });
	assert.ok(r.ok && !r.state.seats[5].alive);
});

test('C6: a living Traveller is a fourth player, so the Mayor does not win yet', () => {
	// 0 imp, 1 poisoner, 2 washerwoman, 3 empath, 4 mayor
	let s = dawn(game(['imp', 'poisoner', 'washerwoman', 'empath', 'mayor']));
	s = ok(s, [{ type: 'adjust', seat: 2, alive: false }, { type: 'adjust', seat: 3, alive: false }]);
	// Three live: no execution, and good wins.
	const won = ok(s, [{ type: 'open-nominations' }, { type: 'end-day' }]);
	assert.equal(won.phase.kind === 'over' && won.phase.winner, 'good');
	const four = ok(join(s, 'scapegoat'), [{ type: 'open-nominations' }, { type: 'end-day' }]);
	assert.equal(four.phase.kind, 'night');
});
