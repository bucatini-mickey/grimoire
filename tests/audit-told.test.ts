/**
 * audit-told.test.ts - the rules audit's B2, B6 and B7 (docs/RULES_AUDIT.md):
 * the Storyteller chooses which holder of a duplicated character the Courtier
 * or Philosopher makes drunk; a Sweetheart drunk or poisoned when they died
 * makes no one drunk; a Fortune Teller made mid-game gets a red herring before
 * the first answer. Each also has a saved game in tests/regressions (audit-*.json).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perform, reduce, nightSteps, nextStep, isDrunk, customScriptId, holdersOf, needsRedHerring } from '../src/core/index.ts';
import type { Command, GameState, SeatId } from '../src/core/index.ts';
import { gameOn, autoNight, ok, refused } from './helpers.ts';

const SCRIPT = customScriptId([
	'philosopher', 'courtier', 'chef', 'soldier', 'monk', 'mayor', 'slayer', 'fortune-teller', 'empath', 'ravenkeeper',
	'sweetheart', 'saint', 'butler', 'barber', 'drunk',
	'poisoner', 'pit-hag', 'baron',
	'imp'
]);
const dawn = (s: GameState) => ok(s, { type: 'end-night' });
const dusk = (s: GameState) => ok(s, { type: 'end-day' });
const drunkBy = (s: GameState, role: string) => s.effects.filter((e) => e.kind === 'drunk' && e.role === role).map((e) => e.target);
const asked = (s: GameState, cmd: Command, decision: string) => {
	const r = perform(s, cmd);
	assert.ok(!r.ok, `${cmd.type} should ask`);
	assert.equal(r.decision, decision, r.error);
	return r.error;
};
/** Nominate and execute `nominee` today, then dusk. */
const executeAndSleep = (s: GameState, nominee: SeatId, nominator: SeatId) => {
	let t = ok(s, [{ type: 'open-nominations' }].filter(() => s.day!.stage !== 'nominations') as Command[]);
	t = ok(t, { type: 'nominate', nominator, nominee });
	t = ok(t, { type: 'vote', voters: t.seats.filter((x) => x.alive).map((x) => x.id) });
	return dusk(t);
};
/** Play to dawn with the given choices, then into the day with nominations open. */
const firstDay = (s: GameState, by: Record<string, Command> = {}) => ok(dawn(autoNight(s, by)), { type: 'open-nominations' });

// ---- B2: duplicates --------------------------------------------------------------------------

// 0 imp, 1 poisoner, 2 philosopher, 3 courtier, 4 chef, 5 soldier, 6 monk
const DUP = ['imp', 'poisoner', 'philosopher', 'courtier', 'chef', 'soldier', 'monk'];
const MAKE_SECOND_CHEF: Record<string, Command> = { philosopher: { type: 'choose', character: 'chef' }, poisoner: { type: 'choose', target: 5 } };

test('B2: with two holders the Storyteller says which one the Courtier makes drunk', () => {
	// (a Philosopher with the Chef's ability is not the Chef: seat 5 is made a second one)
	const s = ok(autoNight(gameOn(SCRIPT, DUP), { poisoner: { type: 'choose', target: 6 } }, 'courtier'), { type: 'adjust', seat: 5, character: 'chef' });
	assert.equal(nextStep(s)!.kind, 'courtier');
	assert.deepEqual(holdersOf(s, 'courtier', 3, 'chef'), [4, 5]);
	const cmd: Command = { type: 'choose', character: 'chef' };
	assert.match(asked(s, cmd, 'drunk'), /each hold the Chef/);
	asked(s, { ...cmd, drunk: 2 }, 'drunk');
	assert.deepEqual(drunkBy(ok(s, { ...cmd, drunk: 5 }), 'courtier'), [5], 'the second seat when the Storyteller says so');
	assert.deepEqual(drunkBy(ok(s, { ...cmd, drunk: 4 }), 'courtier'), [4]);
});

test('B2: one holder, or a drunk or poisoned Courtier, raises no question', () => {
	let s = autoNight(gameOn(SCRIPT, DUP), MAKE_SECOND_CHEF, 'courtier');
	assert.deepEqual(drunkBy(ok(s, { type: 'choose', character: 'monk' }), 'courtier'), [6]);
	// Poisoned: the ability is wasted, and nothing is asked.
	s = autoNight(gameOn(SCRIPT, DUP), { ...MAKE_SECOND_CHEF, poisoner: { type: 'choose', target: 3 } }, 'courtier');
	const after = ok(s, { type: 'choose', character: 'chef' });
	assert.deepEqual(drunkBy(after, 'courtier'), []);
	assert.ok(after.spent.includes('3:courtier'));
});

test('B2: the Philosopher too: the Storyteller says which holder is drunk', () => {
	let s = autoNight(gameOn(SCRIPT, DUP), {}, 'philosopher');
	s = ok(s, { type: 'adjust', seat: 5, character: 'chef' });
	const cmd: Command = { type: 'choose', character: 'chef' };
	asked(s, cmd, 'drunk');
	asked(s, { ...cmd, drunk: 2 }, 'drunk'); // not the Philosopher themself
	const after = ok(s, { ...cmd, drunk: 5 });
	assert.deepEqual(drunkBy(after, 'philosopher'), [5]);
	assert.ok(!isDrunk(after, 4));
});

// ---- B6: the Sweetheart ----------------------------------------------------------------------

// 0 imp, 1 poisoner, 2 sweetheart, 3 chef, 4 soldier, 5 monk, 6 mayor
const SWEET = ['imp', 'poisoner', 'sweetheart', 'chef', 'soldier', 'monk', 'mayor'];
const poison = (target: SeatId): Record<string, Command> => ({ poisoner: { type: 'choose', target } });

test('B6: a Sweetheart poisoned when executed makes no one drunk, now or later', () => {
	let s = executeAndSleep(firstDay(gameOn(SCRIPT, SWEET), poison(2)), 2, 3);
	assert.ok(!s.seats[2].alive);
	assert.ok(!nightSteps(s).some((x) => x.kind === 'sweetheart'), 'no step tonight');
	// Later nights, sober again (the poison ended at dusk), still nothing.
	s = dusk(firstDay(s, { ...poison(3), monk: { type: 'choose', target: 3 }, imp: { type: 'choose', target: 5 } }));
	assert.ok(!nightSteps(s).some((x) => x.kind === 'sweetheart'));
	assert.deepEqual(drunkBy(s, 'sweetheart'), []);
	// Nor may the Bone Collector's restoring of used abilities bring it back.
	assert.ok(!nightSteps(reduce(s, { type: 'abilities-restored', seat: 2 })).some((x) => x.kind === 'sweetheart'));
});

test('B6: killed at night while poisoned, or by the Storyteller’s hand: still nothing', () => {
	let s = dusk(firstDay(gameOn(SCRIPT, SWEET), poison(3)));
	s = autoNight(s, { ...poison(2), monk: { type: 'choose', target: 3 }, imp: { type: 'choose', target: 2 } });
	assert.ok(!s.seats[2].alive);
	assert.ok(!nightSteps(s).some((x) => x.kind === 'sweetheart'));

	let byHand = ok(firstDay(gameOn(SCRIPT, SWEET), poison(3)), { type: 'set-poison', target: 2 });
	byHand = ok(byHand, { type: 'adjust', seat: 2, alive: false });
	assert.ok(byHand.spent.includes('2:sweetheart-wasted'));
});

test('B6: judged at the moment of death: sober then, drunk is chosen even if they are poisoned later', () => {
	let s = executeAndSleep(firstDay(gameOn(SCRIPT, SWEET), poison(3)), 2, 3);
	s = ok(s, { type: 'set-poison', target: 2 });
	s = autoNight(s, { ...poison(2), monk: { type: 'choose', target: 3 }, imp: { type: 'choose', target: 5 } }, 'sweetheart');
	assert.equal(nextStep(s)?.kind, 'sweetheart');
	s = ok(s, { type: 'choose', target: 4 });
	assert.deepEqual(drunkBy(s, 'sweetheart'), [4]);
});

// ---- B7: a Fortune Teller made mid-game --------------------------------------------------------

// 0 imp, 1 pit-hag, 2 soldier, 3 chef, 4 monk, 5 mayor, 6 slayer
const MADE = ['imp', 'pit-hag', 'soldier', 'chef', 'monk', 'mayor', 'slayer'];
const night2 = () => dusk(firstDay(gameOn(SCRIPT, MADE)));
const toFortune = (s: GameState, hag: SeatId = 2) => autoNight(s, { 'pit-hag': { type: 'choose', target: hag, character: 'fortune-teller' }, monk: { type: 'choose', target: 3 }, imp: { type: 'choose', target: 6 } }, 'fortune-teller');
const answer = (players: [SeatId, SeatId], yes: boolean) => ({ type: 'tell', info: { kind: 'fortune', players, yes } }) as const;

test('B7: the Pit-Hag’s new Fortune Teller is not answered until there is a red herring', () => {
	const s = toFortune(night2());
	assert.equal(nextStep(s)!.kind, 'fortune-teller');
	assert.equal(s.redHerring, null);
	assert.ok(needsRedHerring(s, 2));
	asked(s, answer([3, 4], false), 'redHerring');
	refused(s, { ...answer([3, 4], false), redHerring: 0 }, /good player/);
	// The herring comes first, and the answer is judged with it.
	refused(s, { ...answer([3, 4], false), redHerring: 3 }, /false/);
	const t = ok(s, { ...answer([3, 4], true), redHerring: 3 });
	assert.equal(t.redHerring, 3);
	// Set by the Storyteller beforehand, the answer goes straight through.
	const u = ok(s, [{ type: 'set-red-herring', seat: 4 }, answer([3, 4], true)]);
	assert.equal(u.redHerring, 4);
});

test('B7: the same for a Fortune Teller the Philosopher or the Storyteller’s hand makes; a herring already set is kept', () => {
	const p = autoNight(gameOn(SCRIPT, DUP), { philosopher: { type: 'choose', character: 'fortune-teller' } }, 'fortune-teller');
	assert.equal(nextStep(p)!.seat, 2);
	asked(p, answer([4, 5], false), 'redHerring');

	const a = ok(night2(), { type: 'adjust', seat: 3, character: 'fortune-teller' });
	assert.ok(needsRedHerring(a, 3));
	const kept = ok(a, { type: 'set-red-herring', seat: 4 });
	assert.ok(!needsRedHerring(kept, 3));
});

test('B7: a Drunk who only believes they are the Fortune Teller raises no question', () => {
	const s = ok(night2(), { type: 'adjust', seat: 3, character: 'drunk', believes: 'fortune-teller' });
	assert.ok(!needsRedHerring(s, 3));
});
