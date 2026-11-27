/**
 * audit-registration.test.ts - audit B1: a Spy or Recluse "might register" to any ability that looks at good and
 * evil or at a character, so where it changes what happens the Storyteller is asked. (Official wiki, Glossary,
 * "Register" and "Might"; read 27 November 2026.)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perform, customScriptId } from '../src/core/index.ts';
import type { Command, GameState, SeatId } from '../src/core/index.ts';
import { gameOn, autoNight, ok } from './helpers.ts';

const SCRIPT = customScriptId(['tea-lady', 'pacifist', 'gambler', 'chef', 'empath', 'soldier', 'washerwoman', 'klutz', 'moonchild', 'recluse', 'spy', 'poisoner', 'imp']);

/** The first day of a game with these characters, the poisoner (if any) poisoning `poison`. */
function day1(characters: string[], poison?: SeatId): GameState {
	const by: Record<string, Command> = poison === undefined ? {} : { poisoner: { type: 'choose', target: poison } };
	return ok(autoNight(gameOn(SCRIPT, characters), by), { type: 'end-night' });
}
/** Put a player on the block (everyone votes). */
const block = (s: GameState, nominee: SeatId) => ok(s, [{ type: 'open-nominations' }, { type: 'nominate', nominator: 0, nominee }, { type: 'vote', voters: s.seats.map((x) => x.id) }]);
/** The question a command raises: its name and wording. */
function asks(s: GameState, cmd: Command): { decision: string; error: string } {
	const r = perform(s, cmd);
	if (r.ok) assert.fail(`expected a question from "${cmd.type}"`);
	assert.ok(r.decision, r.error);
	return { decision: r.decision!, error: r.error };
}
const alive = (s: GameState, id: SeatId) => s.seats[id].alive;

test('PACIFIST: an executed Spy might register as good, so the Storyteller says', () => {
	// 0 imp, 1 spy, 2 pacifist, 3 chef, 4 empath, 5 soldier, 6 washerwoman
	const s = block(day1(['imp', 'spy', 'pacifist', 'chef', 'empath', 'soldier', 'washerwoman']), 1);
	const q = asks(s, { type: 'end-day' });
	assert.equal(q.decision, 'executionSurvives');
	assert.match(q.error, /might register as good/);
	assert.equal(alive(ok(s, { type: 'end-day', executionSurvives: true }), 1), true);
	assert.equal(alive(ok(s, { type: 'end-day', executionSurvives: false }), 1), false);
});

test('PACIFIST: a poisoned Spy is simply evil', () => {
	// 0 imp, 1 spy, 2 pacifist, 3 chef, 4 empath, 5 soldier, 6 poisoner
	const s = block(day1(['imp', 'spy', 'pacifist', 'chef', 'empath', 'soldier', 'poisoner'], 1), 1);
	assert.equal(alive(ok(s, { type: 'end-day' }), 1), false);
});

test('TEA LADY: with a Spy or Recluse beside her, the Storyteller says whether she protects', () => {
	// Her neighbours are seats 1 and 3.
	for (const odd of ['spy', 'recluse']) {
		const s = block(day1(['imp', odd, 'tea-lady', 'chef', 'empath', 'soldier', 'washerwoman']), 3);
		const q = asks(s, { type: 'end-day' });
		assert.equal(q.decision, 'teaLady', odd);
		assert.match(q.error, /Bram might register.*protect Dorn/);
		assert.equal(alive(ok(s, { type: 'end-day', teaLady: true }), 3), true);
		assert.equal(alive(ok(s, { type: 'end-day', teaLady: false }), 3), false);
	}
	// Two plainly good neighbours: no question.
	const plain = block(day1(['imp', 'washerwoman', 'tea-lady', 'chef', 'empath', 'soldier', 'spy']), 3);
	assert.equal(alive(ok(plain, { type: 'end-day' }), 3), true);
});

test('MOONCHILD: a Spy or Recluse chosen is good or evil as the Storyteller says', () => {
	// 0 imp, 1 spy, 2 moonchild, 3 recluse, 4 empath, 5 soldier, 6 washerwoman
	let s = day1(['imp', 'spy', 'moonchild', 'recluse', 'empath', 'soldier', 'washerwoman']);
	s = ok(s, { type: 'adjust', seat: 2, alive: false });
	for (const target of [1, 3]) {
		const cmd: Command = { type: 'moonchild', by: 2, target };
		assert.equal(asks(s, cmd).decision, 'moonchildGood');
		const note = (t: GameState) => t.effects.find((e) => e.kind === 'moonchild')!.note;
		assert.equal(note(ok(s, { ...cmd, moonchildGood: true })), 'good');
		assert.equal(note(ok(s, { ...cmd, moonchildGood: false })), 'evil');
	}
	ok(s, { type: 'moonchild', by: 2, target: 4 });
});

test('KLUTZ: choosing a Recluse or Spy asks; as evil, good loses', () => {
	// 0 imp, 1 spy, 2 klutz, 3 recluse, 4 empath, 5 soldier, 6 washerwoman
	let s = day1(['imp', 'spy', 'klutz', 'recluse', 'empath', 'soldier', 'washerwoman']);
	s = ok(s, { type: 'adjust', seat: 2, alive: false });
	for (const target of [1, 3]) {
		const cmd: Command = { type: 'klutz', by: 2, target };
		assert.equal(asks(s, cmd).decision, 'klutzEvil');
		const lost = ok(s, { ...cmd, klutzEvil: true });
		assert.equal(lost.phase.kind === 'over' && lost.phase.winner, 'evil');
		assert.equal(ok(s, { ...cmd, klutzEvil: false }).phase.kind, 'day');
	}
	assert.equal(ok(s, { type: 'klutz', by: 2, target: 4 }).phase.kind, 'day');
});

test('GAMBLER: a Recluse guessed as a Demon, or a Spy as a Townsfolk, is right or wrong as the Storyteller says', () => {
	// 0 imp, 1 spy, 2 gambler, 3 recluse, 4 empath, 5 soldier, 6 washerwoman
	let s = day1(['imp', 'spy', 'gambler', 'recluse', 'empath', 'soldier', 'washerwoman']);
	s = autoNight(ok(s, [{ type: 'open-nominations' }, { type: 'end-day' }]), {}, 'gambler');
	for (const [target, character] of [[3, 'imp'], [3, 'recluse'], [1, 'chef'], [1, 'spy']] as const) {
		const cmd: Command = { type: 'choose', target, character };
		assert.equal(asks(s, cmd).decision, 'gamblerRight', `${target} as ${character}`);
		assert.equal(alive(ok(s, { ...cmd, gamblerRight: true }), 2), true);
		assert.equal(alive(ok(s, { ...cmd, gamblerRight: false }), 2), false);
	}
	// What neither could register as is simply wrong, and an ordinary right guess is simply right.
	assert.equal(alive(ok(s, { type: 'choose', target: 3, character: 'chef' }), 2), false);
	assert.equal(alive(ok(s, { type: 'choose', target: 4, character: 'empath' }), 2), true);
});
