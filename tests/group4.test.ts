/** The Magician, Poppy Grower, Bounty Hunter, Pixie, Puzzlemaster, Cult Leader, Politician, Zealot and Banshee. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { dealable } from '../src/teller/teller.ts';
import { powersOf, useIt } from '../src/teller/aloud.ts';
import { play } from '../tools/bots/play.ts';
import { autoNight, ok, refused } from './helpers.ts';
import { asks, dawn, dusk, execute, kit, over, page, pick, steps, tells, text, until } from './kit.ts';

const NINE = ['magician', 'poppy-grower', 'bounty-hunter', 'pixie', 'puzzlemaster', 'cult-leader', 'politician', 'zealot', 'banshee'];
const { id, begin } = kit([...NINE, 'empath', 'recluse', 'poisoner', 'spy', 'pukka', 'imp', 'marionette']);

test('all nine are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(id)).characters.map((c) => c.id));
	for (const c of NINE) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('a Demon who acts on the first night is shown their Minions and bluffs in that one wake', () => {
	const s = until(begin(['chef', 'empath', 'monk', 'soldier', 'slayer', 'poisoner', 'pukka']), 'pukka');
	assert.match(text(s), /Your Minions.*P5.*Not in play/);
	const later = until(dusk(dawn(s)), 'pukka');
	assert.doesNotMatch(text(later), /Your Minions|Not in play/);
});

test('MAGICIAN: the Demon takes them for a Minion, and the Minions for a Demon', () => {
	const s = begin(['chef', 'magician', 'monk', 'soldier', 'empath', 'poisoner', 'imp']);
	assert.match(JSON.stringify(page(until(s, 'poisoner')).sections), /"Your Demon","lines":\["P1","P6"\]/);
	assert.match(JSON.stringify(page(until(s, 'demon-info')).sections), /"Your Minions","lines":\["P1","P5"\]/);
	const ill = ok(until(s, 'poisoner'), pick(1));
	assert.match(JSON.stringify(page(until(ill, 'demon-info')).sections), /"Your Minions","lines":\["P5"\]/, 'poisoned, no trick');
});

test('POPPY GROWER: the evil team do not know each other until they die, and then they learn it', () => {
	const s = begin(['chef', 'poppy-grower', 'monk', 'soldier', 'empath', 'poisoner', 'imp']);
	assert.doesNotMatch(text(until(s, 'poisoner')), /Your Demon/);
	assert.doesNotMatch(text(until(s, 'demon-info')), /Your Minions/);
	assert.match(text(until(s, 'demon-info')), /Not in play/);
	const night = execute(dawn(s), 1, 0);
	assert.match(text(until(night, 'poisoner')), /Your Demon.*P6/);
	assert.match(text(until(night, 'imp')), /Your Minions.*P5/);
	const ill = execute(dawn(ok(until(s, 'poisoner'), pick(1))), 1, 0);
	assert.doesNotMatch(text(until(ill, 'poisoner')), /Your Demon/, 'poisoned as they died: never');
	const spy = until(begin(['chef', 'poppy-grower', 'monk', 'soldier', 'empath', 'spy', 'imp']), 'spy');
	assert.equal(page(spy).grimoire, undefined);
});

test('BOUNTY HUNTER: a Townsfolk is evil, and another evil player is shown each time the last one dies', () => {
	const bare = ok(G.emptyState(), { type: 'create', names: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], scriptId: id });
	asks(bare, { type: 'assign', characters: ['bounty-hunter', 'chef', 'monk', 'soldier', 'empath', 'poisoner', 'imp'], bluffs: ['artist', 'savant', 'slayer'] }, 'evilTownsfolk');
	const s = begin(['bounty-hunter', 'chef', 'monk', 'soldier', 'empath', 'poisoner', 'imp'], { evilTownsfolk: 2 });
	assert.equal(s.seats[2].alignment, 'evil');
	assert.match(text(until(s, 'reveal')), /evil/i);
	const at = until(s, 'bounty-hunter');
	refused(at, tells({ kind: 'seen', player: 1 }), /good/);
	const told = dawn(ok(at, tells({ kind: 'seen', player: 2 })));
	assert.ok(!steps(dusk(told)).includes('bounty-hunter:0'), 'they live');
	const next = until(execute(told, 2, 1), 'bounty-hunter');
	refused(next, tells({ kind: 'seen', player: 2 }), /already/);
	assert.match(text(next, { kind: 'seen', player: 5 }), /This player is evil/);
	ok(next, tells({ kind: 'seen', player: 5 }));
	for (let seed = 1; seed < 300; seed++) {
		const d = G.randomDeal(G.getScript(id), 7 + (seed % 9), seed) as { characters: string[]; evilTownsfolk?: number; puzzled?: number };
		if (d.characters.includes('bounty-hunter')) assert.ok(d.evilTownsfolk !== undefined && ok(G.emptyState(), [{ type: 'create', names: d.characters.map((_, i) => 'P' + i), scriptId: id }, d as unknown as Command]).seats[d.evilTownsfolk].alignment === 'evil');
		if (d.characters.includes('puzzlemaster')) assert.ok(d.puzzled !== undefined);
	}
});

test('PIXIE: learns a Townsfolk in play, and has their ability once they die, if they have pretended', () => {
	const at = until(begin(['pixie', 'empath', 'monk', 'soldier', 'recluse', 'poisoner', 'imp']), 'pixie');
	refused(at, tells({ kind: 'character', character: 'chef' }), /No player/);
	refused(at, tells({ kind: 'character', character: 'imp' }), /Townsfolk/);
	const day = dawn(ok(at, tells({ kind: 'character', character: 'empath' })));
	const said: Command[] = [{ type: 'open-nominations' }, { type: 'nominate', nominator: 2, nominee: 1 }, { type: 'vote', voters: [0, 1, 2, 3, 4] }];
	asks(ok(day, said), { type: 'end-day' }, 'pixieMad');
	const night = until(execute(day, 1, 2, { pixieMad: true }), 'empath');
	assert.equal(G.nextStep(night)!.seat, 0);
	assert.equal(night.seats[0].believes, 'pixie');
	assert.match(text(night), /Your wish has come true/);
	ok(night, tells({ kind: 'number', value: 1 }));
	assert.ok(!steps(execute(day, 1, 2, { pixieMad: false })).includes('empath:0'));
});

test('PUZZLEMASTER: one player is drunk for good, and one guess at who it is', () => {
	const s = begin(['puzzlemaster', 'empath', 'monk', 'soldier', 'fool', 'poisoner', 'imp'], { puzzled: 1 });
	assert.ok(G.isDrunk(s, 1));
	const day = dawn(s, { poisoner: pick(3) });
	asks(day, { type: 'guess-puzzle', by: 0, target: 1 }, 'puzzleShown');
	refused(day, { type: 'guess-puzzle', by: 0, target: 1, puzzleShown: 2 } as Command, /must be told the Demon/);
	refused(day, { type: 'guess-puzzle', by: 0, target: 2, puzzleShown: 6 } as Command, /must not be told/);
	const done = ok(day, { type: 'guess-puzzle', by: 0, target: 1, puzzleShown: 6 } as Command);
	refused(done, { type: 'guess-puzzle', by: 0, target: 2, puzzleShown: 1 } as Command, /one guess/);
	assert.ok(G.isDrunk(execute(done, 0, 2), 1), 'even once they are dead');
	const memo = {}, use = useIt(day, 0, { role: 'puzzlemaster', who: 1 }, memo, 'fair', () => 0.4)!;
	assert.equal(use.told?.who, 6);
	assert.ok(!powersOf(ok(day, use.cmds), 0, memo).some((p) => p.role === 'puzzlemaster'));
	asks(dawn(begin(['chef', 'empath', 'monk', 'soldier', 'fool', 'poisoner', 'imp'])), { type: 'adjust', seat: 0, character: 'puzzlemaster' }, 'puzzled');
});

test('CULT LEADER: takes a living neighbour\u2019s side each night; and every good player joining wins it', () => {
	const at = until(begin(['cult-leader', 'empath', 'monk', 'soldier', 'recluse', 'poisoner', 'imp']), 'cult-leader');
	const evil = ok(at, tells({ kind: 'side', player: 0, good: false }));
	assert.equal(evil.seats[0].alignment, 'evil');
	assert.match(text(at, { kind: 'side', player: 0, good: false }), /You are evil/);
	const lone = until(begin(['cult-leader', 'empath', 'monk', 'soldier', 'poisoner', 'imp', 'chef']), 'cult-leader');
	refused(lone, tells({ kind: 'side', player: 0, good: false }), /Neither living neighbour/);
	const day = dawn(ok(at, tells({ kind: 'side', player: 0, good: true }))), called = ok(day, { type: 'cult', by: 0 });
	refused(called, { type: 'cult', by: 0 }, /already asked/);
	assert.deepEqual(powersOf(called, 3, {}).filter((p) => p.joins !== undefined).map((p) => p.joins), [0]);
	const most = ok(called, [1, 2, 3].map((seat): Command => ({ type: 'join-cult', by: 0, seat })));
	assert.equal(most.phase.kind, 'day');
	over(ok(most, { type: 'join-cult', by: 0, seat: 4 }), 'good');
	const sham = ok(day, [{ type: 'cult', by: 1 }, ...[0, 2, 3, 4].map((seat): Command => ({ type: 'join-cult', by: 1, seat }))]);
	assert.equal(sham.phase.kind, 'day', 'a false one wins nothing');
});

test('POLITICIAN: most to blame for the loss, they change sides and win', () => {
	const s = dawn(begin(['politician', 'empath', 'monk', 'poisoner', 'imp']), { poisoner: pick(2) });
	const day = dawn(ok(until(execute(s, 1, 2), 'imp'), pick(2))), last = ok(day, [{ type: 'open-nominations' }, { type: 'nominate', nominator: 0, nominee: 3 }, { type: 'vote', voters: [0, 3, 4] }]);
	asks(last, { type: 'end-day' }, 'politicianBlame');
	const end = ok(last, { type: 'end-day', politicianBlame: true } as Command);
	over(end, 'evil');
	assert.equal(end.seats[0].alignment, 'evil');
	assert.equal(ok(last, { type: 'end-day', politicianBlame: false } as Command).seats[0].alignment, 'good');
});

test('ZEALOT: not voting with five or more alive is noted for the Storyteller, and nobody else hears', () => {
	const s = ok(dawn(begin(['zealot', 'empath', 'monk', 'soldier', 'recluse', 'poisoner', 'imp'])), [{ type: 'open-nominations' }, { type: 'nominate', nominator: 1, nominee: 2 }]);
	const r = G.perform(s, { type: 'vote', voters: [1] });
	assert.ok(r.ok && r.events.some((e) => e.type === 'note' && /Zealot/.test(e.text)));
	assert.doesNotMatch(JSON.stringify(announce(s, r.events, r.state)), /Zealot/);
	const did = G.perform(s, { type: 'vote', voters: [0] });
	assert.ok(did.ok && !did.events.some((e) => e.type === 'note'));
});

test('BANSHEE: killed by the Demon, everyone hears; dead, they nominate twice and count twice, for nothing', () => {
	const night = until(dusk(dawn(begin(['banshee', 'empath', 'monk', 'soldier', 'recluse', 'poisoner', 'imp']), { poisoner: pick(3) })), 'imp'), dead = autoNight(ok(night, pick(0)));
	assert.ok(!V.publicView(dead).seats[0].wails, 'not before dawn');
	const r = G.perform(dead, { type: 'end-night' });
	assert.ok(r.ok && announce(dead, r.events, r.state)!.some((b) => b.title === 'The Banshee'));
	const day = ok(r.ok ? r.state : dead, { type: 'open-nominations' });
	assert.ok(V.publicView(day).seats[0].wails);
	const one = ok(day, [{ type: 'nominate', nominator: 0, nominee: 1 }, { type: 'vote', voters: [0, 2] }]);
	assert.equal(one.day!.highest, 3);
	assert.ok(one.seats[0].ghostVote);
	const two = ok(one, [{ type: 'nominate', nominator: 0, nominee: 2 }, { type: 'vote', voters: [] }]);
	refused(two, { type: 'nominate', nominator: 0, nominee: 3 }, /already nominated/);
	const plain = execute(dawn(begin(['banshee', 'empath', 'monk', 'soldier', 'recluse', 'poisoner', 'imp'])), 0, 1);
	assert.ok(!plain.banshees?.length, 'an execution wakes no Banshee');
});

test('whole games with the nine and the bot Storyteller run to an end', () => {
	for (const seed of [3, 8, 21, 34]) {
		const g = play({ players: 10, seed, script: G.customScriptId([...NINE, 'artist', 'savant', 'empath', 'chef', 'monk', 'recluse', 'drunk', 'poisoner', 'baron', 'imp', 'pukka']), scheme: 'sly', level: 'veteran' } as never);
		assert.deepEqual((g as { problems: string[] }).problems, []);
	}
});
