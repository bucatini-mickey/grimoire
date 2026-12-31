/** Lil' Monsta, Legion, Riot and the Atheist: games that are shaped differently from the start. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { dealable } from '../src/teller/teller.ts';
import { powersOf, riotDue, useIt } from '../src/teller/aloud.ts';
import { play } from '../tools/bots/play.ts';
import { ok, refused } from './helpers.ts';
import { dawn, dusk, execute, kit, over, page, pick, text, until } from './kit.ts';

const FOUR = ['lil-monsta', 'legion', 'riot', 'atheist'];
const GOOD = ['empath', 'clockmaker', 'chef', 'soldier', 'mayor', 'slayer', 'artist', 'fool', 'virgin', 'washerwoman', 'investigator', 'grandmother', 'saint', 'butler', 'klutz', 'recluse', 'drunk'];
const MINIONS = ['poisoner', 'spy', 'baron', 'scarlet-woman', 'witch', 'marionette', 'goblin', 'assassin'];
const { id, begin } = kit([...FOUR.slice(3), ...GOOD, ...MINIONS, 'imp', 'lil-monsta', 'legion', 'riot']);
/** Days and quiet nights, up to the morning of this day. */
const upTo = (s: GameState, day: number): GameState => { while (s.phase.kind !== 'over' && !(s.phase.kind === 'day' && s.phase.n === day)) s = s.phase.kind === 'night' ? dawn(s) : dusk(s); return s; };
const nominate = (nominator: number, nominee: number): Command => ({ type: 'nominate', nominator, nominee });

test('all four are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(id)).characters.map((c) => c.id));
	for (const c of FOUR) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('SETUP: random deals with each of them are ones the engine takes, at every table size', () => {
	const met = new Set<string>();
	for (const one of FOUR) {
		const sc = kit([one, ...GOOD, ...MINIONS, ...(one === 'atheist' ? ['imp'] : [])]).id;
		for (let n = 7; n <= 15; n++) for (let seed = 1; seed <= 25; seed++) {
			const deal = G.randomDeal(G.getScript(sc), n, seed * 41 + n), s = ok(G.emptyState(), [{ type: 'create', names: Array.from({ length: n }, (_, i) => 'P' + i), scriptId: sc }, deal]);
			if (s.monsta) { met.add('lil-monsta'); assert.ok(!s.seats.some((x) => x.character === 'lil-monsta'), 'it is nobody\u2019s'); }
			if (s.seats.some((x) => x.character === 'legion')) { met.add('legion'); assert.ok(s.seats.filter((x) => x.character === 'legion').length > n / 2, 'most are Legion'); }
			if (s.seats.some((x) => x.character === 'riot')) met.add('riot');
			if (s.seats.some((x) => x.character === 'atheist')) { met.add('atheist'); assert.ok(s.seats.every((x) => x.alignment === 'good'), 'nobody is evil'); }
		}
	}
	assert.equal(met.size, 4, [...met].join());
});

// ---- the Atheist ------------------------------------------------------------------------------------

const quiet = ['atheist', 'empath', 'chef', 'soldier', 'slayer', 'saint', 'butler'];
test('ATHEIST: the Storyteller is executed with half the living voting, and good wins, though the Atheist is dead', () => {
	const s = upTo(begin(quiet), 1);
	over(execute(s, -1, 1, {}), 'good');
	const dead = execute(s, 0);
	assert.equal(dead.phase.kind === 'day' || dead.phase.kind === 'night', true);
	over(execute(upTo(dead.phase.kind === 'day' ? dusk(dead) : dead, 2), -1), 'good');
});
test('ATHEIST: where there is none, the Storyteller\u2019s execution is evil\u2019s win; where there cannot be one, it is refused', () => {
	over(execute(upTo(begin(['mayor', 'empath', 'chef', 'soldier', 'slayer', 'poisoner', 'imp']), 1), -1), 'evil');
	const other = kit([...GOOD, ...MINIONS, 'imp']).begin(['mayor', 'empath', 'chef', 'soldier', 'slayer', 'poisoner', 'imp']);
	refused(ok(upTo(other, 1), { type: 'open-nominations' }), nominate(1, -1));
});

// ---- Legion -----------------------------------------------------------------------------------------

const swarm = ['empath', 'legion', 'legion', 'saint', 'legion', 'legion', 'soldier'];
test('LEGION: a nomination only evil voted for counts as none; with a good vote it counts', () => {
	const s = ok(upTo(begin(swarm), 1), { type: 'open-nominations' });
	const only = ok(s, [nominate(1, 6), { type: 'vote', voters: [1, 2, 4, 5] }]);
	assert.equal(only.day!.block, null);
	const mixed = ok(s, [nominate(1, 6), { type: 'vote', voters: [1, 2, 4, 5, 0] }]);
	assert.equal(mixed.day!.block, 6);
});
test('LEGION: they know each other, one death of theirs is not the end, and the last is', () => {
	const s = begin(swarm);
	assert.match(text(until(s, 'demon-info')), /Legion too.*P2.*P4.*P5/s);
	let t = upTo(s, 1);
	for (const who of [1, 2, 4]) { t = execute(t, who, 0); if (t.phase.kind === 'day') t = dusk(t); assert.equal(t.phase.kind, 'night'); t = dawn(t); }
	over(execute(t, 5, 0), 'good');
});
test('LEGION: the Storyteller\u2019s own hand kills by night, and nobody is woken for it', () => {
	const s = until(dusk(upTo(begin(swarm), 1)), 'legion');
	assert.equal(G.wakesPlayer('legion'), false);
	assert.equal(ok(s, pick(0)).seats[0].alive, false);
});

// ---- Riot -------------------------------------------------------------------------------------------

const mob = ['empath', 'mayor', 'chef', 'soldier', 'slayer', 'fool', 'poisoner', 'riot', 'artist'];
const riotous = () => ok(upTo(begin(mob), 3), { type: 'open-nominations' });
test('RIOT: on day 3 the Minions are Riot, whoever is nominated dies, and must nominate at once', () => {
	const early = ok(upTo(begin(mob), 2), { type: 'open-nominations' });
	assert.equal(G.rioting(early), false);
	const s = riotous();
	assert.equal(s.seats[6].character, 'riot');
	assert.ok(G.rioting(s));
	const a = ok(s, nominate(0, 2));
	assert.equal(a.seats[2].alive, false);
	assert.equal(V.publicView(a).riot!.next, 2);
	refused(a, nominate(0, 4));
	refused(a, { type: 'end-day' });
	const b = ok(a, nominate(2, 6));
	assert.equal(b.seats[6].alive, false);
	over(ok(b, nominate(6, 7)), 'good');
});
test('RIOT: two left alive, and evil has won', () => {
	let s = riotous();
	for (const [by, who] of [[0, 2], [2, 4], [4, 8], [8, 1], [1, 6]]) s = ok(s, nominate(by, who));
	assert.equal(s.phase.kind, 'day');
	// (the Fool lives the first time, and it is for them to nominate all the same)
	s = ok(s, nominate(6, 5));
	assert.ok(s.seats[5].alive);
	s = ok(s, nominate(5, 0));
	if (s.phase.kind !== 'over') s = ok(s, nominate(0, 5));
	over(s, 'evil');
});
test('RIOT: a Riot who nominates the Soldier loses it, and the Mayor may stop it (the official jinxes)', () => {
	over(ok(riotous(), nominate(7, 3)), 'good');
	const s = ok(riotous(), nominate(0, 2));
	assert.ok(powersOf(s, 1, {}).some((p) => p.role === 'mayor'));
	const use = useIt(s, 1, { role: 'mayor' }, {}, 'fair', () => 0.5)!;
	over(ok(s, use.cmds), 'evil');
	over(ok(ok(s, nominate(2, 6)), { type: 'stop-riot', by: 1 }), 'good');
	refused(s, { type: 'stop-riot', by: 0 });
});
test('RIOT: when nobody goes on with it, the bot Storyteller does, for whoever\u2019s turn it is', () => {
	const s = ok(riotous(), nominate(0, 2)), on = riotDue(s, () => 0.4)!;
	assert.ok(on.type === 'nominate' && on.nominator === 2 && s.seats[on.nominee].alive);
	ok(s, on);
	assert.equal(riotDue(ok(upTo(begin(mob), 2), { type: 'open-nominations' }), () => 0.4), null);
});

// ---- Lil' Monsta ------------------------------------------------------------------------------------

const cot = ['empath', 'chef', 'soldier', 'slayer', 'saint', 'poisoner', 'witch'];
const cradle = () => begin(cot, { monsta: true });
/** The first who is asked takes it (or this one does). */
const minded = (s: GameState, who: number): GameState => { for (let k = 0; k < 4 && s.monsta!.seat === null; k++) { s = until(s, 'lil-monsta'); s = ok(s, G.nextStep(s)!.seat === who || k ? pick(G.nextStep(s)!.seat!) : { type: 'choose', none: true }); } return s; };
test('LIL\u2019 MONSTA: nobody\u2019s character; the Minions choose who minds it, and that player is the Demon', () => {
	const s = cradle();
	assert.ok(s.monsta);
	const t = minded(s, 5), who = t.monsta!.seat!;
	assert.ok([5, 6].includes(who));
	assert.ok(G.isDemon(t, who));
	assert.equal(t.seats[who].character, cot[who], 'and they keep their own');
	const d = dawn(t);
	over(execute(d, who), 'good');
	const other = execute(d, 11 - who);
	assert.notEqual(other.phase.kind, 'over');
});
test('LIL\u2019 MONSTA: the kill each night after the first is the Storyteller\u2019s own', () => {
	const s = until(dusk(dawn(minded(cradle(), 5))), 'monsta-kill');
	assert.equal(G.wakesPlayer('monsta-kill'), false);
	assert.equal(ok(s, pick(0)).seats[0].alive, false);
});
test('LIL\u2019 MONSTA: the Minions are told what the Demon is, and are asked in the words of a yes and a no', () => {
	const s = until(cradle(), 'lil-monsta');
	assert.match(JSON.stringify(page(s)), /mind/i);
	assert.ok(text(s));
});

test('BOTS: whole games of each, run by the bot Storyteller, come to an end with nothing it could not rule', () => {
	const town = ['empath', 'chef', 'soldier', 'mayor', 'slayer', 'artist', 'fool', 'virgin', 'washerwoman', 'grandmother', 'saint', 'butler', 'klutz', 'recluse'], bad = ['poisoner', 'spy', 'baron', 'witch'];
	for (const one of FOUR) for (let seed = 1; seed <= 4; seed++) {
		const g = play({ players: 6 + seed * 2, seed, script: G.customScriptId([one, ...town, ...bad, ...(one === 'atheist' ? ['imp'] : [])]), scheme: 'fair', level: 'regular' });
		assert.deepEqual(g.problems, [], `${one}, ${seed}`);
		assert.ok(g.winner, `${one}, ${seed}`);
	}
});
