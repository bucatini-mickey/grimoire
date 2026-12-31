/** The Harpy, Fearmonger, Psychopath, Boomdandy, Alsaahir and Vizier. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { dealable, rule } from '../src/teller/teller.ts';
import { harpyDue, harpyWords, pointed, powersOf, useIt } from '../src/teller/aloud.ts';
import { play } from '../tools/bots/play.ts';
import { autoNight, ok, refused } from './helpers.ts';
import { asks, dawn, dusk, execute, kit, over, page, pick, steps, text, until } from './kit.ts';

const SIX = ['harpy', 'fearmonger', 'psychopath', 'boomdandy', 'alsaahir', 'vizier'];
const { id, begin } = kit([...SIX, 'empath', 'recluse', 'investigator', 'courtier', 'magician', 'zealot', 'poisoner', 'spy', 'imp', 'scarlet-woman']);
const banners = (s: GameState, c: Command) => { const r = G.perform(s, c); assert.ok(r.ok, r.ok ? '' : r.error); return announce(s, r.events, r.state) ?? []; };
/** Nominated, voted for, and not yet the end of the day. */
const put = (s: GameState, by: number, who: number, voters: number[]) => ok(s, [...(s.day?.stage === 'nominations' ? [] : [{ type: 'open-nominations' }]), { type: 'nominate', nominator: by, nominee: who }, { type: 'vote', voters }] as Command[]);

test('all six are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(id)).characters.map((c) => c.id));
	for (const c of SIX) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('HARPY: the first must have it that the second is evil, or either or both might die; for that day', () => {
	const at = until(begin(['chef', 'empath', 'monk', 'soldier', 'fool', 'harpy', 'imp']), 'harpy');
	refused(at, pick(0), /2 players/);
	const day = dawn(ok(at, pick(0, 1)));
	assert.deepEqual(G.harpied(day), [{ by: 5, mad: 0, about: 1 }]);
	assert.match(harpyWords(day, { about: 1 }).lines.join(' '), /P1 is evil/);
	refused(day, { type: 'harpy', by: 5, kill: [2] }, /Only the two/);
	const both = ok(day, { type: 'harpy', by: 5, kill: [0, 1] });
	assert.ok(!both.seats[0].alive && !both.seats[1].alive);
	assert.deepEqual(banners(day, { type: 'harpy', by: 5, kill: [0] }).map((b) => b.title), ['A death'], 'nobody is told why');
	refused(both, { type: 'harpy', by: 5, kill: [] }, /dealt with/);
	assert.equal(G.harpied(dusk(day)).length, 0);
	// The bot Storyteller leaves alone whoever kept it up, and does not end the game by it.
	assert.equal(harpyDue(day, [{ by: 0, who: 1 }], 'devious', () => 0), null);
	assert.deepEqual(harpyDue(day, [], 'devious', () => 0), { type: 'harpy', by: 5, kill: [0] });
	const ill = begin(['chef', 'empath', 'monk', 'soldier', 'fool', 'harpy', 'poisoner', 'imp']);
	assert.equal(G.harpied(dawn(ill, { poisoner: pick(5), harpy: pick(0, 1) })).length, 0);
});

test('FEARMONGER: whom they nominate and have executed loses it for their team, die or not; a new choice is told to all', () => {
	const s = until(begin(['chef', 'empath', 'monk', 'soldier', 'fool', 'fearmonger', 'imp']), 'fearmonger'), first = ok(s, pick(4));
	const eve = autoNight(first);
	assert.ok(banners(eve, { type: 'end-night' }).some((b) => b.title === 'A Fearmonger' && !/P4/.test(JSON.stringify(b))));
	const day = dawn(first);
	assert.equal(execute(day, 4, 0).phase.kind, 'night', 'somebody else nominated them');
	over(execute(day, 4, 5), 'evil');
	const same = ok(until(dusk(day), 'fearmonger'), pick(4));
	assert.ok(!same.night!.fearChanged);
	const other = ok(until(dusk(day), 'fearmonger'), pick(6));
	assert.ok(other.night!.fearChanged);
	const next = dawn(other, { imp: pick(3) });
	over(execute(next, 6, 5), 'good');
	assert.equal(execute(next, 4, 5).phase.kind, 'night', 'the old choice is forgotten');
});

test('PSYCHOPATH: kills by day before nominations, once a day; executed, dies only if they lose', () => {
	const day = dawn(begin(['chef', 'empath', 'monk', 'soldier', 'savant', 'psychopath', 'imp']));
	const hit = ok(day, { type: 'psychopath', by: 5, target: 0 });
	assert.ok(!hit.seats[0].alive);
	refused(hit, { type: 'psychopath', by: 5, target: 1 }, /already struck/);
	assert.ok(ok(day, { type: 'psychopath', by: 1, target: 0 }).seats[0].alive, 'one who only says so');
	refused(ok(day, { type: 'open-nominations' }), { type: 'psychopath', by: 5, target: 0 }, /before nominations/);
	const up = put(day, 0, 5, [0, 1, 2, 3, 4]);
	asks(up, { type: 'end-day' }, 'psychoLoses');
	assert.ok(ok(up, { type: 'end-day', psychoLoses: false }).seats[5].alive);
	assert.ok(!ok(up, { type: 'end-day', psychoLoses: true }).seats[5].alive);
	assert.match(JSON.stringify(banners(up, { type: 'end-day', psychoLoses: false })), /rock-paper-scissors.*win.*does not die/);
});

test('BOOMDANDY: executed, all but three die, the Demon among them; then everyone points', () => {
	const up = put(dawn(begin(['chef', 'empath', 'monk', 'artist', 'savant', 'boomdandy', 'imp'])), 0, 5, [0, 1, 2, 3, 4]);
	asks(up, { type: 'end-day' }, 'boomSurvivors');
	refused(up, { type: 'end-day', boomSurvivors: [0, 1, 2] }, /The Demon is one of them/);
	const left = ok(up, { type: 'end-day', boomSurvivors: [0, 1, 6] });
	assert.equal(left.phase.kind, 'day');
	assert.deepEqual(left.seats.filter((x) => x.alive).map((x) => x.id), [0, 1, 6]);
	refused(left, { type: 'end-day' }, /everyone points/);
	refused(left, { type: 'point', target: 2 }, /living/);
	over(ok(left, { type: 'point', target: 6 }), 'good');
	over(ok(left, { type: 'point', target: 0 }), 'evil');
	assert.equal(ok(left, [{ type: 'point', target: null }, { type: 'end-day' }]).phase.kind, 'night');
	assert.ok(V.publicView(left).pointing);
	// With the bot Storyteller: everyone may point, the dead too, and the most pointed at dies.
	const memo = {};
	assert.deepEqual(powersOf(left, 2, memo).map((p) => p.role), ['boomdandy']);
	for (const [by, who] of [[0, 6], [1, 6], [2, 6], [3, 0], [4, 0], [5, 0]]) assert.deepEqual(useIt(left, by, { role: 'boomdandy', who }, memo, 'fair', () => 0)!.cmds, []);
	assert.deepEqual(useIt(left, 6, { role: 'boomdandy', who: 0 }, memo, 'fair', () => 0)!.cmds, [{ type: 'point', target: 0 }]);
	assert.deepEqual(pointed(left, {}, 'fair', () => 0), { type: 'point', target: null });
});

test('ALSAAHIR: every Minion and the Demon named, dead or alive, and good wins; once a day', () => {
	const day = dawn(begin(['alsaahir', 'chef', 'monk', 'soldier', 'recluse', 'spy', 'imp']), {});
	const guess = (minions: number[], demons: number[], by = 0): Command => ({ type: 'guess-evil', by, minions, demons });
	over(ok(day, guess([5], [6])), 'good');
	const wrong = ok(day, guess([5], [1]));
	assert.equal(wrong.phase.kind, 'day');
	refused(wrong, guess([5], [6]), /already guessed/);
	asks(day, guess([5, 4], [6]), 'guessRight');
	assert.equal(ok(day, guess([5], [6], 1)).phase.kind, 'day', 'one who is not the Alsaahir');
	const gone = dawn(ok(until(ok(put(day, 0, 5, [0, 1, 2, 3]), { type: 'end-day' }), 'imp'), pick(1)));
	over(ok(gone, guess([5], [6])), 'good');
	refused(day, guess([], []), /Name the Minions/);
});

test('VIZIER: known to all, safe by day, and has a nominee executed if anybody good voted', () => {
	const night = begin(['chef', 'empath', 'monk', 'soldier', 'fool', 'vizier', 'imp']);
	const day = dawn(night);
	assert.deepEqual(V.publicView(day).crowned, [5]);
	const up = put(day, 0, 5, [0, 1, 2, 3]);
	assert.ok(ok(up, { type: 'end-day' }).seats[5].alive);
	const one = put(day, 1, 0, [1]);
	const now = ok(one, { type: 'force-execution', by: 5 });
	assert.ok(!now.seats[0].alive && now.day!.executed === 0);
	assert.ok(ok(put(day, 1, 0, [5, 6]), { type: 'force-execution', by: 5 }).seats[0].alive, 'no good player voted');
	refused(ok(put(day, 1, 0, [5]), { type: 'force-execution', by: 5 }), { type: 'force-execution', by: 5 }, /already/);
	refused(day, { type: 'force-execution', by: 5 }, /Count the hands/);
	assert.ok(powersOf(one, 5, {}).some((p) => p.role === 'vizier') && !powersOf(one, 1, {}).some((p) => p.role === 'vizier'));
});

test('VIZIER, the official jinxes: not declared with an Investigator or an Alsaahir; the Courtier, the Fearmonger, the Magician, the Zealot', () => {
	assert.equal(V.publicView(dawn(begin(['investigator', 'chef', 'monk', 'soldier', 'fool', 'vizier', 'imp']))).crowned, undefined);
	const court = until(begin(['courtier', 'chef', 'monk', 'soldier', 'empath', 'vizier', 'imp']), 'courtier'), drunk = ok(court, { type: 'choose', character: 'vizier' });
	assert.match(text(until(drunk, 'told')), /The Courtier chose the Vizier/);
	const day = dawn(drunk);
	assert.ok(ok(put(day, 0, 5, [0, 1, 2, 3]), { type: 'end-day' }).seats[5].alive, 'they still cannot die by day');
	assert.ok(ok(put(day, 1, 0, [1]), { type: 'force-execution', by: 5 }).seats[0].alive, 'and have no ability');
	const fear = begin(['chef', 'empath', 'monk', 'soldier', 'fool', 'artist', 'savant', 'vizier', 'fearmonger', 'imp'], { bluffs: ['slayer', 'tea-lady', 'courtier'] }), chosen = ok(until(fear, 'fearmonger'), pick(0));
	assert.equal(page(until(chosen, 'told')).seat, 7);
	assert.match(text(until(chosen, 'told')), /The Fearmonger chose.*P0/);
	const lit = dawn(chosen);
	assert.ok(ok(put(lit, 1, 0, [1]), { type: 'force-execution', by: 7 }).seats[0].alive);
	assert.ok(!ok(put(lit, 1, 2, [1]), { type: 'force-execution', by: 7 }).seats[2].alive);
	const trick = begin(['magician', 'empath', 'monk', 'soldier', 'zealot', 'vizier', 'imp']);
	assert.doesNotMatch(text(until(trick, 'demon-info')), /"Your Minions","lines":\["P0"/);
	assert.ok(ok(put(dawn(trick), 1, 0, [1]), { type: 'force-execution', by: 5 }).seats[0].alive, 'out of the Vizier\u2019s reach');
	asks(put(dawn(trick), 1, 2, [4]), { type: 'force-execution', by: 5 }, 'goodVoted');
});

test('whole games with the six and the bot Storyteller run to an end, and what they do happens', () => {
	const seen = new Set<string>();
	for (const seed of [2, 3, 5, 9, 16]) {
		const lines: string[] = [];
		const g = play({ players: 10, seed, script: G.customScriptId([...SIX, 'artist', 'savant', 'empath', 'chef', 'monk', 'soldier', 'slayer', 'recluse', 'drunk', 'saint', 'imp', 'pukka']), scheme: 'sly', level: 'veteran', tell: (l: string) => lines.push(l) } as never) as { problems: string[]; table: { save: { log: { say: { k: string; role?: string } }[] } } };
		assert.deepEqual(g.problems, []);
		for (const u of g.table.save.log) if (u.say.k === 'use') seen.add(u.say.role!);
	}
	for (const c of ['psychopath', 'alsaahir', 'vizier']) assert.ok(seen.has(c), `no bot used the ${c}: ${[...seen]}`);
	assert.ok(!steps(dusk(dawn(begin(['chef', 'empath', 'monk', 'soldier', 'fool', 'vizier', 'imp'])))).some((x) => x.startsWith('vizier')));
});

test('a Boomdandy at a table of fifteen does not hold up the bot Storyteller', () => {
	const s = put(dawn(begin(['chef', 'empath', 'monk', 'soldier', 'artist', 'savant', 'fool', 'slayer', 'courtier', 'recluse', 'zealot', 'boomdandy', 'poisoner', 'spy', 'imp'], { bluffs: ['alsaahir', 'magician', 'investigator'] })), 0, 11, [0, 1, 2, 3, 4, 5, 6, 7]);
	const from = Date.now(), cmd = rule(s, { type: 'end-day' }, 'fair', () => 0.5);
	assert.ok(Date.now() - from < 3000, `${Date.now() - from} ms`);
	const left = ok(s, cmd!);
	assert.ok(left.boom && left.seats[14].alive);
});
