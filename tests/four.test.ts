/** The Leviathan, the Goblin, the Damsel, and the Philosopher's choice on their own phone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { offered, tell, turn } from '../src/teller/teller.ts';
import { confirmPick, openTrail, tickRole, turnOn } from '../src/ui/wakeflow.ts';
import { play } from '../tools/bots/play.ts';
import { autoNight, ok, refused } from './helpers.ts';

const REST = ['chef', 'empath', 'monk', 'mayor', 'virgin', 'soldier', 'philosopher', 'fortune-teller', 'damsel', 'saint', 'goblin', 'poisoner', 'scarlet-woman', 'leviathan', 'imp'];
const begin = (characters: string[]) => ok(G.emptyState(), [{ type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: G.customScriptId(REST) },
	{ type: 'assign', characters, bluffs: characters.length < 7 ? [] : REST.slice(0, 10).filter((c) => c !== 'philosopher' && !characters.includes(c)).slice(0, 3), allowNonstandard: true }, { type: 'begin' }]);
const dawn = (s: GameState) => ok(autoNight(s), { type: 'end-night' });
const put = (s: GameState, who: number, by = 1): Command[] => [...(s.day!.stage === 'discussion' ? [{ type: 'open-nominations' } as Command] : []), { type: 'nominate', nominator: by, nominee: who }, { type: 'vote', voters: s.seats.filter((x) => x.alive).map((x) => x.id) }];
const winner = (s: GameState) => (s.phase.kind === 'over' ? s.phase.winner : null);

test('LEVIATHAN: nobody dies by night; the second good player executed loses it, and so does the end of day five', () => {
	let s = dawn(begin(['chef', 'empath', 'mayor', 'soldier', 'virgin', 'goblin', 'leviathan']));
	assert.equal(V.publicView(s).leviathan, true);
	s = ok(s, [...put(s, 0), { type: 'end-day' }]);
	assert.equal(winner(s), null);
	s = dawn(s);
	assert.equal(s.seats.filter((x) => !x.alive).length, 1, 'only the one executed');
	assert.equal(winner(ok(s, [...put(s, 3), { type: 'end-day' }])), 'evil');
	assert.equal(winner(ok(s, [...put(s, 5), { type: 'end-day' }])), null, 'a Minion executed is no mistake');
	for (let d = 2; d < 5; d++) s = dawn(ok(s, { type: 'end-day' }));
	assert.equal(s.day!.n, 5);
	assert.equal(winner(ok(s, [...put(s, 6), { type: 'end-day' }])), 'good', 'found on the last day');
	assert.equal(winner(ok(s, { type: 'end-day' })), 'evil');
});

test('LEVIATHAN: everybody is told, and how long is left', () => {
	const night = autoNight(begin(['chef', 'empath', 'mayor', 'soldier', 'leviathan'])), r = G.perform(night, { type: 'end-night' });
	assert.ok(r.ok && announce(night, r.events, r.state)![0].lines.some((l) => /A Leviathan is in play/.test(l)));
	const other = autoNight(begin(['chef', 'empath', 'mayor', 'soldier', 'imp'])), q = G.perform(other, { type: 'end-night' });
	assert.ok(q.ok && !JSON.stringify(announce(other, q.events, q.state)).includes('Leviathan'));
});

test('GOBLIN: executed the day they said so when nominated, their team wins; not said, or said by another, nothing', () => {
	const s = dawn(begin(['chef', 'empath', 'mayor', 'soldier', 'virgin', 'goblin', 'imp']));
	refused(s, { type: 'claim-goblin', by: 5 }, /when nominated/);
	const run = (who: number, say: boolean) => { const [open, nominate, vote] = put(s, who); return ok(s, [open, nominate, ...(say ? [{ type: 'claim-goblin', by: who } as Command] : []), vote, { type: 'end-day' }]); };
	assert.equal(winner(run(5, true)), 'evil');
	assert.equal(winner(run(5, false)), null);
	assert.equal(winner(run(0, true)), null);
	assert.equal(winner(run(6, true)), 'good', 'the Demon who says it dies all the same');
});

test('DAMSEL: the Minions are told there is one, never who; their first guess counts and no other', () => {
	const night = begin(['damsel', 'empath', 'mayor', 'soldier', 'virgin', 'poisoner', 'scarlet-woman', 'imp']);
	for (const step of G.nightSteps(night)) {
		if (step.seat === null) continue;
		const word = V.wakeFor(night, step).sections.find((x) => x.title === 'A Damsel is in play');
		assert.equal(!!word, [5, 6].includes(step.seat), step.id);
		assert.ok(!JSON.stringify(word ?? '').includes('P0'));
	}
	const s = ok(autoNight(night, { poisoner: { type: 'choose', target: 2 } }), { type: 'end-night' });
	assert.equal(winner(ok(s, { type: 'guess-damsel', by: 6, target: 0 })), 'evil');
	assert.equal(winner(ok(s, { type: 'guess-damsel', by: 1, target: 0 })), null, 'not a Minion');
	const wrong = ok(s, { type: 'guess-damsel', by: 5, target: 2 });
	refused(wrong, { type: 'guess-damsel', by: 5, target: 0 }, /already guessed/);
	assert.equal(winner(ok(wrong, { type: 'guess-damsel', by: 6, target: 0 })), null, 'one guess between them');
});

test('PHILOSOPHER: chooses on their own phone among those the bot can run, or keeps it; and has the ability', () => {
	let s = begin(['philosopher', 'empath', 'mayor', 'soldier', 'imp']);
	const step = G.nextStep(s)!;
	assert.equal(step.kind, 'philosopher');
	assert.equal(V.wakeFor(s, step).pick, undefined, 'told to a Storyteller who is a person, in words');
	const w = V.wakeFor(s, step, null, offered(s, 'philosopher'));
	assert.ok(w.pick!.characters!.includes('fortune-teller') && !w.pick!.characters!.includes('philosopher') && !w.pick!.characters!.includes('imp'));
	const page = turnOn(openTrail(w, 'a')), on = tickRole(page, 'fortune-teller');
	assert.equal(tickRole(page, 'imp').role, undefined);
	assert.equal(confirmPick(on).role, 'fortune-teller');
	assert.ok(confirmPick(on).made);
	const need = () => 0, r = () => 0.5, none = turn(s, [], [], 'fair', r, need), took = turn(s, [], [], 'fair', r, need, 'fortune-teller');
	assert.ok(none.do === 'act' && ok(s, none.cmd).seats[0].character === 'philosopher');
	assert.ok(took.do === 'act');
	s = ok(s, took.cmd);
	assert.deepEqual([s.seats[0].character, s.seats[0].gained?.character], ['philosopher', 'fortune-teller'], 'the Philosopher still, with the ability');
	// (they have no red herring until they are first answered: the bot chooses one)
	while (G.nextStep(s)?.kind !== 'fortune-teller') s = ok(s, { type: 'skip', reason: 'on' });
	s = ok(s, tell(s, { kind: 'fortune', players: [1, 2], yes: false }));
	assert.ok(s.redHerring !== null && s.seats[s.redHerring].alignment === 'good');
});

test('whole games with all four come to an end, by all their ways', () => {
	const id = G.customScriptId('empath fortune-teller chef dreamer seamstress virgin slayer philosopher clockmaker investigator damsel saint recluse goblin poisoner leviathan'.split(' ')), why = new Set<string>();
	for (let seed = 1; seed <= 10; seed++) { const g = play({ players: 8, level: 'regular', seed: seed * 7 + 1, script: id, scheme: 'fair' }); assert.deepEqual(g.problems, []); if (g.state.phase.kind === 'over') why.add(g.state.phase.reason.slice(0, 8)); }
	assert.ok(why.size >= 2);
});
