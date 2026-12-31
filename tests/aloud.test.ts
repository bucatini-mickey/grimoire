/** What is done by day with the Storyteller who is nobody (teller/aloud.ts), and naming a character by night. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { broke, holds, madToday, overdue, powersOf, useIt, wakeUp } from '../src/teller/aloud.ts';
import type { Memo } from '../src/teller/aloud.ts';
import { dealable, leftOut, offered, turn } from '../src/teller/teller.ts';
import { confirmPick, openTrail, tickRole, tickSeat, turnOn } from '../src/ui/wakeflow.ts';
import { autoNight, ok } from './helpers.ts';

const ALL = 'savant artist fisherman gossip juggler gambler courtier chef empath mutant klutz moonchild saint cerenovus pit-hag poisoner imp vortox'.split(' ');
const begin = (characters: string[]) => ok(G.emptyState(), [{ type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: G.customScriptId(ALL) }, { type: 'assign', characters, bluffs: ALL.slice(0, 13).filter((c) => !characters.includes(c)).slice(0, 3), allowNonstandard: true } as Command, { type: 'begin' }]);
// (nobody poisoned who matters)
const dawn = (s: GameState) => ok(autoNight(s, { poisoner: { type: 'choose', target: 5 } } as never), { type: 'end-night' });
const r = () => 0.5, roles = (s: GameState, by: number, m: Memo = {}) => powersOf(s, by, m).map((p) => p.role + (p.mine ? '*' : ''));
const after = (s: GameState, cmds: Command[]) => cmds.reduce((x, c) => ok(x, c), s);

test('nobody on the three scripts is left out by the bot any more', () => {
	for (const id of ['trouble-brewing', 'bad-moon-rising', 'sects-and-violets']) assert.deepEqual(leftOut(G.getScript(id)), [], id);
	assert.equal(dealable(G.getScript(G.customScriptId(ALL))).characters.length, ALL.length);
});

test('who may do what by day: their own, and what they might pretend to; the private ones only their owners see', () => {
	const s = dawn(begin(['savant', 'juggler', 'gossip', 'klutz', 'chef', 'poisoner', 'imp']));
	assert.deepEqual(roles(s, 0), ['juggler', 'gossip', 'savant*']);
	assert.deepEqual(roles(s, 1), ['juggler*', 'gossip']);
	assert.deepEqual(roles(s, 3), ['juggler', 'gossip'], 'a living Klutz has nothing to do yet');
});

test('KLUTZ: chooses once dead; the evil lose them the game, the good do not; left too long, it is chosen for them', () => {
	const died = (who: number) => { const s = dawn(begin(['klutz', 'chef', 'empath', 'saint', 'moonchild', 'poisoner', 'imp'])); return dawn(ok(s, [{ type: 'open-nominations' }, { type: 'nominate', nominator: 1, nominee: who }, { type: 'vote', voters: [0, 1, 2, 3, 4] }, { type: 'end-day' }])); };
	const s = died(0), m: Memo = {};
	assert.ok(roles(s, 0, m).includes('klutz*'));
	const bad = useIt(s, 0, { role: 'klutz', who: 6 }, {}, 'fair', r)!, fine = useIt(s, 0, { role: 'klutz', who: 1 }, m, 'fair', r)!;
	const end = after(s, bad.cmds);
	assert.ok(end.phase.kind === 'over' && end.phase.winner === 'evil');
	const on = after(s, fine.cmds);
	assert.equal(on.phase.kind, 'day');
	assert.ok(fine.aloud!.lines.includes('Nothing happens.'));
	assert.equal(useIt(on, 0, { role: 'klutz', who: 2 }, m, 'fair', r), null, 'only once');
	assert.equal(overdue(s, {}, r)!.by, 0);
	assert.equal(overdue(on, m, r), null);
	// the Moonchild: somebody good dies that night
	const c = died(4), cursed = after(c, useIt(c, 4, { role: 'moonchild', who: 1 }, {}, 'fair', r)!.cmds);
	const night = autoNight(ok(cursed, { type: 'end-day' }), { imp: { type: 'choose', target: 2 } } as never);
	assert.equal(night.seats[1].alive, false);
});

test('JUGGLER: says up to five on the first day, and learns the number that night; GOSSIP: what is true kills', () => {
	const s = dawn(begin(['juggler', 'gossip', 'chef', 'empath', 'saint', 'poisoner', 'imp'])), m: Memo = {};
	const j = useIt(s, 0, { role: 'juggler', guesses: [{ player: 2, character: 'chef' }, { player: 3, character: 'imp' }, { player: 2, character: 'imp' }] }, m, 'fair', r)!;
	assert.equal(j.aloud!.lines.length, 3, 'one guess for each player');
	const t = after(s, j.cmds);
	assert.ok(t.effects.some((e) => e.kind === 'juggled' && e.note === 'chef'));
	const yes = useIt(t, 1, { role: 'gossip', who: 6, is: 'demon' }, m, 'fair', r)!, no = useIt(t, 1, { role: 'gossip', who: 2, is: 'demon' }, {}, 'fair', r)!, lie = useIt(t, 2, { role: 'gossip', who: 6, is: 'demon' }, {}, 'fair', r)!;
	assert.deepEqual([yes.cmds, no.cmds, lie.cmds], [[{ type: 'gossip', by: 1, true: true }], [{ type: 'gossip', by: 1, true: false }], []]);
	assert.deepEqual(lie.aloud!.lines, ['P2 says: \u201cP6 is the Demon.\u201d'], 'a pretender sounds the same');
	const night = ok(after(t, yes.cmds), { type: 'end-day' });
	assert.ok(G.nightSteps(night).some((x) => x.kind === 'gossip'));
	const later = dawn(ok(t, { type: 'end-day' }));
	assert.ok(!roles(later, 0).some((x) => x.startsWith('juggler')), 'only the first day');
	// one who becomes the Juggler has a first day too
	const memo: Memo = {}; wakeUp(t, memo);
	const now = { ...later, seats: later.seats.map((x) => (x.id === 2 ? { ...x, character: 'juggler', believes: 'juggler' } : x)) };
	wakeUp(now, memo);
	assert.ok(powersOf(now, 2, memo).some((p) => p.role === 'juggler' && p.mine));
});

test('ARTIST, SAVANT, FISHERMAN: the truth to the sober, once; and only the false under a Vortox', () => {
	const s = dawn(begin(['artist', 'savant', 'fisherman', 'chef', 'saint', 'poisoner', 'imp'])), clean = { ...s, effects: [] } as GameState;
	const ask = (g: GameState, who: number, is: string) => useIt(g, 0, { role: 'artist', who, is }, {}, 'devious', r)!.told!.yes;
	assert.deepEqual([ask(clean, 6, 'demon'), ask(clean, 5, 'evil'), ask(clean, 3, 'chef'), ask(clean, 3, 'imp'), ask(clean, 4, 'outsider')], [true, true, true, false, true]);
	const m: Memo = {};
	assert.ok(useIt(clean, 0, { role: 'artist', who: 6, is: 'demon' }, m, 'fair', r));
	assert.equal(useIt(clean, 0, { role: 'artist', who: 5, is: 'demon' }, m, 'fair', r), null);
	const v = dawn(begin(['artist', 'savant', 'fisherman', 'chef', 'saint', 'poisoner', 'vortox'])), vx = { ...v, effects: [] } as GameState;
	assert.deepEqual([ask(vx, 6, 'demon'), ask(vx, 3, 'evil')], [false, true]);
	const says = useIt(clean, 1, { role: 'savant' }, m, 'fair', r)!.told!;
	assert.equal(says.says!.length, 2);
	assert.equal(says.lines.length, 3);
	assert.equal(useIt(clean, 1, { role: 'savant' }, m, 'fair', r), null, 'once a day');
	assert.ok(useIt(clean, 2, { role: 'fisherman' }, m, 'fair', r)!.told!.lines[1].length > 5);
	assert.equal(useIt(clean, 3, { role: 'artist', who: 6, is: 'demon' }, {}, 'fair', r), null, 'not theirs to ask');
	assert.equal(holds(clean, 6, 'minion'), 'no');
});

test('MADNESS: the Cerenovus\u2019s victim is told, and one who breaks it may be executed; so may a Mutant who says so', () => {
	let s = begin(['mutant', 'chef', 'empath', 'saint', 'savant', 'cerenovus', 'imp']);
	while (G.nextStep(s)?.kind !== 'cerenovus') s = ok(s, { type: 'skip', reason: 'on' });
	const step = G.nextStep(s)!, w = V.wakeFor(s, step, null, offered(s, step.kind));
	assert.ok(w.pick!.count === 1 && w.pick!.characters!.includes('savant') && !w.pick!.characters!.includes('imp'), 'a good character');
	// on their own phone: a player, then a character, and not without both
	const who = tickSeat(turnOn(openTrail(w, 'a')), 1);
	assert.equal(confirmPick(who).made, false);
	const both = confirmPick(tickRole(who, 'savant'));
	assert.ok(both.made && both.role === 'savant');
	const did = turn(s, [1], [], 'fair', r, () => 1, 'savant');
	assert.ok(did.do === 'act');
	s = dawn(ok(s, did.cmd));
	assert.deepEqual(madToday(s), [{ seat: 1, as: 'savant' }]);
	const low = () => 0.1;
	assert.equal(broke(s, [{ by: 1, role: 'savant' }, { by: 0, role: 'chef' }], 'fair', low), null);
	assert.equal(broke(s, [{ by: 1, role: 'chef' }], 'fair', low), 1);
	assert.equal(broke(s, [{ by: 0, role: 'mutant' }], 'fair', low), 0);
	assert.equal(broke(s, [{ by: 2, role: 'mutant' }], 'fair', low), null, 'not the Mutant');
	const x = ok(s, [{ type: 'madness', seat: 0 }, { type: 'end-day' }]);
	assert.equal(x.phase.kind, 'night');
});

test('PIT-HAG, GAMBLER, COURTIER: named by tapping; one already in play comes to nothing', () => {
	const s = dawn(begin(['gambler', 'courtier', 'empath', 'saint', 'savant', 'pit-hag', 'imp'])), at = (g: GameState, kind: string) => { let x = ok(g, { type: 'end-day' }); while (G.nextStep(x)?.kind !== kind) x = ok(x, { type: 'skip', reason: 'on' }); return x; };
	const go = (g: GameState, heard: number[], c?: string) => { const t = turn(g, heard, [], 'fair', r, () => 0, c); assert.ok(t.do === 'act'); return ok(g, t.cmd); };
	assert.equal(go(at(s, 'pit-hag'), [2], 'chef').seats[2].character, 'chef');
	assert.equal(go(at(s, 'pit-hag'), [2], 'saint').seats[2].character, 'empath');
	assert.equal(go(at(s, 'gambler'), [2], 'chef').seats[0].alive, false);
	assert.equal(go(at(s, 'gambler'), [2], 'empath').seats[0].alive, true);
	let c = begin(['courtier', 'chef', 'empath', 'saint', 'savant', 'poisoner', 'imp']);
	while (G.nextStep(c)?.kind !== 'courtier') c = ok(c, { type: 'skip', reason: 'on' });
	assert.equal(V.wakeFor(c, G.nextStep(c)!, null, offered(c, 'courtier')).pick!.optional, true);
	assert.ok(go(c, [], 'imp').effects.some((e) => e.kind === 'drunk' && e.target === 6));
});
