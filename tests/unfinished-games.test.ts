/**
 * unfinished-games.test.ts - faults found by looking into simulator games that
 * never ended (grim-049): votes under the Voudon, random deals the engine
 * refused, and a kept ability outliving a change made by hand.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, perform, canVote, votesNeeded, allowedCompositions, customScriptId, getScript, randomDeal } from '../src/core/index.ts';
import { publicView } from '../src/net/views.ts';
import { gameOn, autoNight, ok, refused, NAMES } from './helpers.ts';

// 0 po, 1 godfather, 2 grandmother, 3 chambermaid, 4 fool, 5 tinker, 6 sailor
const BMR = ['po', 'godfather', 'grandmother', 'chambermaid', 'fool', 'tinker', 'sailor'];
const day1 = () => ok(autoNight(gameOn('bad-moon-rising', BMR), { grandmother: { type: 'tell', info: { kind: 'reveal', player: 3, character: 'chambermaid' } } }), { type: 'end-night' });

test('TRAV-VOUDON: a dead player whose vote token is spent still votes, and spends nothing', () => {
	const dead = ok(day1(), [{ type: 'adjust', seat: 3, alive: false, ghostVote: false }, { type: 'open-nominations' }]);
	refused(ok(dead, { type: 'nominate', nominator: 2, nominee: 6 }), { type: 'vote', voters: [3] }, /used their vote/);
	assert.equal(publicView(dead).freeDeadVotes, undefined);

	let s = ok(dead, { type: 'traveller-joins', name: 'Tess', character: 'voudon', alignment: 'good', after: 0 });
	assert.equal(votesNeeded(s), 1);
	assert.equal(canVote(s, 3), true, 'the dead');
	assert.equal(canVote(s, 7), true, 'the Voudon');
	assert.equal(canVote(s, 2), false, 'the living');
	assert.equal(publicView(s).freeDeadVotes, true, 'their phones offer a hand');
	s = ok(s, [{ type: 'nominate', nominator: 2, nominee: 6 }, { type: 'vote', voters: [3, 7] }, { type: 'nominate', nominator: 4, nominee: 5 }, { type: 'vote', voters: [3] }]);
	assert.equal(s.day!.block, 6);
	assert.equal(s.seats[3].ghostVote, false, 'still no token, none spent');
});

test('SETUP: the Godfather’s one more Outsider may cancel the Vigormortis’s one fewer at a table with none', () => {
	const script = getScript(customScriptId(['washerwoman', 'chef', 'empath', 'butler', 'godfather', 'vigormortis', 'baron', 'spy', 'imp']));
	const counts = (chosen: string[]) => allowedCompositions(script, 13, chosen).map((c) => `${c.townsfolk}/${c.outsider}`).sort();
	assert.deepEqual(counts(['godfather', 'vigormortis']), ['8/1', '9/0']);
	assert.deepEqual(counts(['godfather']), ['8/1'], 'alone, the Godfather cannot take one from none');
	assert.deepEqual(counts(['vigormortis']), ['9/0']);
});

/** The app's random deal, taken by the engine as it stands. */
function dealt(ids: string[], players: number, seed: number) {
	const scriptId = customScriptId(ids);
	const s = ok(emptyState(), { type: 'create', names: NAMES.slice(0, players), scriptId });
	return perform(s, randomDeal(getScript(scriptId), players, seed));
}

test('SETUP: the random deal is one the engine takes, on small and odd scripts', () => {
	// The Godfather and the Vigormortis together, at counts with no or one Outsider.
	const both = ['washerwoman', 'librarian', 'investigator', 'chef', 'empath', 'monk', 'soldier', 'mayor', 'slayer', 'virgin', 'undertaker', 'ravenkeeper', 'butler', 'recluse', 'saint', 'godfather', 'poisoner', 'spy', 'vigormortis'];
	// No Townsfolk to spare for the Drunk to believe, with another Outsider to take instead.
	const full = ['washerwoman', 'librarian', 'investigator', 'drunk', 'saint', 'poisoner', 'imp'];
	for (let seed = 1; seed <= 60; seed++) {
		for (const players of [5, 6, 8, 10, 13]) {
			const r = dealt(both, players, seed);
			assert.ok(r.ok, `${players} players, seed ${seed}: ${r.ok ? '' : r.error}`);
		}
		const r = dealt(full, 6, seed);
		assert.ok(r.ok, `6 players, seed ${seed}: ${r.ok ? '' : r.error}`);
	}
});

test('VIGORMORTIS: a kept Minion changed by hand into something else keeps nothing', () => {
	// 0 vigormortis, 1 witch, 2 clockmaker, 3 dreamer, 4 oracle, 5 sage, 6 mutant
	let s = gameOn('sects-and-violets', ['vigormortis', 'witch', 'clockmaker', 'dreamer', 'oracle', 'sage', 'mutant']);
	s = ok(autoNight(s), { type: 'end-night' });
	s = ok(s, [{ type: 'open-nominations' }, { type: 'end-day' }]);
	s = autoNight(s, { vigormortis: { type: 'choose', target: 1, poisoned: 2 } as never });
	const kept = (x: typeof s) => x.effects.some((e) => e.kind === 'keeps-ability' && e.target === 1);
	assert.ok(kept(s), 'the Witch the Vigormortis killed keeps their ability');
	assert.ok(kept(ok(s, { type: 'adjust', seat: 1, character: 'witch' })), 'no change, nothing lost');
	assert.ok(!kept(ok(s, { type: 'adjust', seat: 1, character: 'barber' })));
});
