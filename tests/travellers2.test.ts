/**
 * travellers2.test.ts - the Travellers who act by day: the Scapegoat, the Beggar, the Matron, the Bishop, the Butcher,
 * and the experimental Gangster, Gnome and Cacklejack.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perform, nextStep, bishopWants, butcherMay, gangsterMay } from '../src/core/index.ts';
import type { GameState, SeatId } from '../src/core/index.ts';
import { game, gameOn, autoNight, ok, refused } from './helpers.ts';

const dawn = (s: GameState) => ok(s, { type: 'end-night' });
const alive = (s: GameState, id: SeatId) => s.seats[id].alive;
// 0 imp, 1 poisoner, 2 washerwoman, 3 empath, 4 monk, 5 soldier, 6 mayor; the Traveller is 7, sitting between 0 and 1.
const TB = ['imp', 'poisoner', 'washerwoman', 'empath', 'monk', 'soldier', 'mayor'];
const with_ = (character: string, alignment: 'good' | 'evil' = 'good', chars = TB) => ok(dawn(autoNight(game(chars))), { type: 'traveller-joins', name: 'Tess', character, alignment, after: 0 });
const on = (character: string, alignment: 'good' | 'evil' = 'good', chars = TB) => {
	const script = 'custom:' + [...new Set([...chars, 'drunk', 'baron', 'chef', 'butler', 'librarian', 'investigator', 'fortune-teller', 'undertaker', 'slayer', 'virgin', 'saint', 'recluse'])].join(',');
	return ok(dawn(autoNight(gameOn(script, chars))), { type: 'traveller-joins', name: 'Tess', character, alignment, after: 0 });
};
const open = (s: GameState) => ok(s, { type: 'open-nominations' });
const blocked = (s: GameState, by: SeatId, who: SeatId, voters = [0, 1, 2, 3]) => ok(s, [{ type: 'nominate', nominator: by, nominee: who }, { type: 'vote', voters }]);

test('TRAV-SCAPEGOAT: a player of the same side is executed, and the Scapegoat may be instead; never for the other side', () => {
	const s = blocked(open(with_('scapegoat')), 2, 5);
	assert.equal((perform(s, { type: 'end-day' }) as { decision?: string }).decision, 'scapegoat');
	const taken = ok(s, { type: 'end-day', scapegoat: true });
	assert.deepEqual([alive(taken, 5), alive(taken, 7)], [true, false]);
	assert.equal(taken.lastExecution?.seat, 7);
	assert.deepEqual([alive(ok(s, { type: 'end-day', scapegoat: false }), 5)], [false]);
	const evil = ok(blocked(open(with_('scapegoat')), 2, 1), { type: 'end-day' });
	assert.equal(alive(evil, 1), false, 'the Poisoner is evil: nothing is asked');
});

test('TRAV-BEGGAR: no vote but with a dead player\u2019s token; learns that player\u2019s side; always sober and healthy', () => {
	let s = open(with_('beggar'));
	s = ok(s, { type: 'nominate', nominator: 2, nominee: 5 });
	refused(s, { type: 'vote', voters: [7] }, /only with a vote token/);
	s = ok(s, [{ type: 'vote', voters: [0, 1, 2, 3] }]);
	refused(s, { type: 'give-token', from: 3, to: 7 }, /only the dead/);
	s = dawn(autoNight(ok(s, { type: 'end-day' }), { imp: { type: 'choose', target: 2 }, poisoner: { type: 'choose', target: 7 } }));
	s = ok(s, { type: 'give-token', from: 5, to: 7 });
	assert.deepEqual(s.seats[7].learned, [{ from: 5, shows: 'good' }]);
	assert.equal(s.seats[5].ghostVote, false);
	refused(s, { type: 'give-token', from: 5, to: 7 }, /no vote token/);
	s = blocked(open(s), 3, 6, [7, 0, 1]);
	assert.equal(s.day!.nominations[0].votes, 3);
	assert.equal(s.seats[7].tokens ?? 0, 0);
	s = ok(s, { type: 'nominate', nominator: 4, nominee: 3 });
	refused(s, { type: 'vote', voters: [7] }, /only with a vote token/);
});

test('TRAV-MATRON: three pairs a day change seats, and three more tomorrow', () => {
	let s = on('matron');
	const was = [...s.order];
	s = ok(s, { type: 'matron', by: 7, a: 2, b: 5 });
	assert.equal(s.order[was.indexOf(2)], 5);
	s = ok(s, [{ type: 'matron', by: 7, a: 2, b: 5 }, { type: 'matron', by: 7, a: 1, b: 3 }]);
	refused(s, { type: 'matron', by: 7, a: 1, b: 3 }, /3 pairs/);
	s = dawn(autoNight(ok(open(s), { type: 'end-day' }), { imp: { type: 'choose', target: 5 } }));
	ok(s, { type: 'matron', by: 7, a: 1, b: 3 });
});

test('TRAV-BISHOP: only the Storyteller nominates, and at least one of the other side before dusk', () => {
	let s = open(on('bishop'));
	refused(s, { type: 'nominate', nominator: 2, nominee: 3 }, /only the Storyteller/);
	assert.deepEqual(bishopWants(s), [0, 1]);
	s = blocked(s, -1, 3, []);
	refused(s, { type: 'end-day' }, /at least one player of the other side/);
	s = blocked(s, -1, 1);
	s = ok(s, { type: 'end-day' });
	assert.equal(alive(s, 1), false);
	refused(open(with_('thief')), { type: 'nominate', nominator: -1, nominee: 3 }, /only where there is a Bishop/);
});

test('TRAV-BUTCHER: after the first execution the Butcher nominates once more, and there may be a second', () => {
	let s = ok(blocked(open(on('butcher')), 2, 5), { type: 'end-day' });
	assert.equal(alive(s, 5), false);
	assert.equal(s.phase.kind, 'day', 'the day stays open for the Butcher');
	assert.equal(butcherMay(s, 7), true);
	refused(s, { type: 'nominate', nominator: 3, nominee: 4 }, /no more nominations/);
	assert.equal(ok(s, { type: 'end-day' }).phase.kind, 'night', 'they need not');
	s = blocked(s, 7, 4);
	refused(s, { type: 'nominate', nominator: 3, nominee: 6 }, /no more nominations/);
	s = ok(s, { type: 'end-day' });
	assert.deepEqual([alive(s, 4), s.phase.kind], [false, 'night'], 'and never a third');
});

test('EXP-GANGSTER: once a day kills a living neighbour, whose other living neighbour agrees; the Soldier dies to it', () => {
	let s = on('gangster');
	assert.deepEqual(gangsterMay(s, 7).map((x) => x.target).sort(), [0, 1]);
	refused(s, { type: 'gangster', by: 7, target: 3 }, /living neighbour/);
	s = ok(s, { type: 'gangster', by: 7, target: 1 });
	assert.equal(alive(s, 1), false);
	refused(s, { type: 'gangster', by: 7, target: 2 }, /once a day/);
	assert.equal(ok(on('gangster'), { type: 'gangster', by: 7, target: 0 }).phase.kind, 'over', 'the Demon dies by day');
});

test('EXP-GNOME: everyone knows one of the Gnome\u2019s side; whoever nominates them may be killed, and the vote goes on', () => {
	let s = on('gnome');
	refused(s, { type: 'gnome-amigo', by: 7, target: 1 }, /good, as they are/);
	s = open(ok(s, { type: 'gnome-amigo', by: 7, target: 5 }));
	refused(s, { type: 'gnome-amigo', by: 7, target: 4 }, /already/);
	s = ok(s, { type: 'nominate', nominator: 2, nominee: 4 });
	refused(s, { type: 'gnome', by: 7 }, /just nominated their friend/);
	s = ok(s, [{ type: 'vote', voters: [] }, { type: 'nominate', nominator: 3, nominee: 5 }, { type: 'gnome', by: 7 }]);
	assert.deepEqual([alive(s, 3), alive(s, 5)], [false, true]);
	s = ok(s, { type: 'vote', voters: [0, 1, 2, 4] });
	assert.equal(s.day!.block, 5);
});

test('EXP-CACKLEJACK: by day they choose a player, and at night somebody else changes character', () => {
	let s = ok(on('cacklejack'), { type: 'cacklejack', by: 7, target: 5 });
	refused(s, { type: 'cacklejack', by: 7, target: 4 }, /has chosen/);
	s = ok(open(s), { type: 'end-day' });
	for (let i = 0; i < 20 && nextStep(s)?.kind !== 'cacklejack'; i++) s = ok(s, nextStep(s)!.kind === 'poisoner' ? { type: 'choose', target: 6 } : { type: 'skip', reason: 'x' });
	assert.equal(nextStep(s)?.kind, 'cacklejack');
	refused(s, { type: 'choose', target: 5, character: 'chef' }, /./);
	refused(s, { type: 'choose', target: 4, character: 'monk' }, /already/);
	s = ok(s, { type: 'choose', target: 4, character: 'chef' });
	assert.equal(s.seats[4].character, 'chef');
	assert.equal(s.seats[4].alignment, 'good');
});
