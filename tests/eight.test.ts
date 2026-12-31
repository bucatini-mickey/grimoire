/** The Cannibal, General, Farmer, Golem, Snitch, Nightwatchman, King and Ogre: the rules, the night pages, the bot Storyteller, whole games. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { answer, dealable, feed, offered } from '../src/teller/teller.ts';
import { powersOf, useIt } from '../src/teller/aloud.ts';
import { readWake } from '../src/bots/clue.ts';
import { FORMS, wants } from '../src/bots/tap.ts';
import { play } from '../tools/bots/play.ts';
import { autoNight, ok, refused } from './helpers.ts';

const SHEET = ['chef', 'empath', 'monk', 'soldier', 'artist', 'savant', 'philosopher', 'cannibal', 'general', 'farmer', 'nightwatchman', 'king', 'golem', 'snitch', 'ogre', 'recluse', 'poisoner', 'baron', 'marionette', 'imp'];
const EIGHT = ['cannibal', 'general', 'farmer', 'golem', 'snitch', 'nightwatchman', 'king', 'ogre'];
const begin = (characters: string[], more: object = {}) => ok(G.emptyState(), [{ type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: G.customScriptId(SHEET) },
	{ type: 'assign', characters, bluffs: characters.length < 7 && !characters.includes('snitch') ? [] : ['chef', 'monk', 'soldier', 'artist', 'savant', 'philosopher', 'recluse'].filter((c) => !characters.includes(c)).slice(0, 3), allowNonstandard: true, ...more } as Command, { type: 'begin' }]);
const dawn = (s: GameState, answers: Record<string, Command> = {}) => ok(autoNight(s, answers), { type: 'end-night' });
const steps = (s: GameState) => G.nightSteps(s).map((x) => x.id);
/** Tonight's steps, played until this one is next. */
const until = (s: GameState, kind: string): GameState => { for (let k = 0; k < 60 && G.nextStep(s) && G.nextStep(s)!.kind !== kind; k++) { const a = G.stepAction(G.nextStep(s)!.kind); s = ok(s, a === 'acknowledge' ? { type: 'acknowledge' } : { type: 'skip', reason: 'x' }); } assert.equal(G.nextStep(s)?.kind, kind); return s; };
const execute = (s: GameState, who: number, by = 1) => ok(s, [{ type: 'open-nominations' }, { type: 'nominate', nominator: by, nominee: who }, { type: 'vote', voters: s.seats.filter((x) => x.alive).map((x) => x.id) }, { type: 'end-day' }]);
const page = (s: GameState) => V.wakeFor(s, G.nextStep(s)!);

test('all eight are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(G.customScriptId(SHEET))).characters.map((c) => c.id));
	for (const c of EIGHT) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('GENERAL: wakes every night, and learns who is winning as the Storyteller thinks', () => {
	const s = begin(['chef', 'general', 'monk', 'soldier', 'empath', 'poisoner', 'imp']);
	assert.ok(steps(s).includes('general:1'));
	const now = until(s, 'general'), told = ok(now, { type: 'tell', info: { kind: 'winning', side: 'evil' } });
	assert.ok(steps(ok(dawn(told), { type: 'end-day' })).includes('general:1'));
	refused(now, { type: 'tell', info: { kind: 'number', value: 1 } }, /who is winning/);
	const wake = V.wakeFor(now, G.nextStep(now)!, { kind: 'winning', side: 'evil' });
	assert.ok(JSON.stringify(wake.info).includes('Evil'));
	const clue = readWake(wake, 1, [], G.getScript(now.scriptId).characters, { order: [0, 1, 2, 3, 4, 5, 6], dead: [], voters: [], nominators: [], executed: null } as never);
	assert.equal(clue?.kind, 'winning');
	assert.equal(clue?.value, -1);
	const said = answer(now, 'general', 1, [], [], 'gentle', () => 0.5);
	assert.equal(said?.kind, 'winning');
});

test('FARMER: dying at night, a living good player becomes the Farmer, and is told; dying by day, nobody does', () => {
	const night = until(ok(dawn(begin(['chef', 'farmer', 'monk', 'soldier', 'empath', 'poisoner', 'imp'])), { type: 'end-day' }), 'imp');
	const kill: Command = { type: 'choose', targets: [1] };
	const asked = G.perform(night, kill);
	assert.ok(!asked.ok && asked.decision === 'newFarmer');
	refused(night, { ...kill, newFarmer: 5 } as Command, /Farmer/);
	const s = ok(night, { ...kill, newFarmer: 0 } as Command);
	assert.equal(s.seats[0].character, 'farmer');
	assert.ok(JSON.stringify(V.wakeFor(until(s, 'told'), G.nextStep(until(s, 'told'))!)).includes('Farmer'));
	const next = until(ok(dawn(s), { type: 'end-day' }), 'imp');
	assert.equal(ok(next, { type: 'choose', targets: [0], newFarmer: 4 }).seats[4].character, 'farmer', 'and so on');
	assert.ok(!execute(dawn(begin(['chef', 'farmer', 'monk', 'soldier', 'empath', 'poisoner', 'imp'])), 1, 0).seats.some((x) => x.alive && x.character === 'farmer'));
	const poisoned = until(ok(dawn(begin(['chef', 'farmer', 'monk', 'soldier', 'empath', 'poisoner', 'imp'])), { type: 'end-day' }), 'poisoner');
	assert.ok(!ok(until(ok(poisoned, { type: 'choose', targets: [1] }), 'imp'), kill).seats.some((x) => x.alive && x.character === 'farmer'), 'a poisoned one is the last');
});

test('GOLEM: whoever they nominate dies, but the Demon; and they nominate once', () => {
	const day = ok(dawn(begin(['chef', 'golem', 'monk', 'recluse', 'empath', 'poisoner', 'imp'])), { type: 'open-nominations' });
	const r = G.perform(day, { type: 'nominate', nominator: 1, nominee: 5 });
	assert.ok(r.ok);
	assert.equal(r.state.seats[5].alive, false);
	assert.ok(announce(day, r.events, r.state)!.some((b) => b.lines.includes('P5 dies.')), 'the room hears it');
	const after = ok(r.state, { type: 'vote', voters: [] }), tomorrow = ok(dawn(ok(after, { type: 'end-day' })), { type: 'open-nominations' });
	refused(tomorrow, { type: 'nominate', nominator: 1, nominee: 4 }, /already made the one nomination/);
	assert.equal(ok(day, { type: 'nominate', nominator: 1, nominee: 6 }).seats[6].alive, true);
	const either = G.perform(day, { type: 'nominate', nominator: 1, nominee: 3 });
	assert.ok(!either.ok && either.decision === 'nomineeIsDemon', 'the Recluse may count as the Demon');
	assert.equal(ok(day, { type: 'nominate', nominator: 1, nominee: 3, nomineeIsDemon: false }).seats[3].alive, false);
});

test('SNITCH: the Minions see the three characters not in play, even at a small table; the Marionette does not', () => {
	for (const chars of [['chef', 'snitch', 'empath', 'poisoner', 'imp'], ['chef', 'snitch', 'empath', 'monk', 'recluse', 'general', 'poisoner', 'baron', 'imp']]) {
		const s = begin(chars), shown = G.nightSteps(s).filter((x) => x.seat !== null && V.wakeFor(s, x).sections.some((q) => q.title === 'Not in play' && q.lines.length === 3)).map((x) => chars[x.seat!]);
		assert.ok(shown.includes('poisoner'));
		assert.ok(shown.every((c) => ['poisoner', 'baron', 'imp'].includes(c)), shown.join());
	}
	const without = begin(['chef', 'farmer', 'empath', 'poisoner', 'imp']);
	assert.ok(!G.nightSteps(without).some((x) => x.seat !== null && V.wakeFor(without, x).sections.some((q) => q.title === 'Not in play')));
	const deal = G.randomDeal(G.getScript(G.customScriptId(['chef', 'empath', 'monk', 'general', 'king', 'farmer', 'snitch', 'poisoner', 'baron', 'imp'])), 6, 4);
	if (deal.characters.includes('snitch')) assert.equal(deal.bluffs.length, 3);
});

test('NIGHTWATCHMAN: once a game, on a night they choose, a player learns who they are', () => {
	const s = until(begin(['chef', 'nightwatchman', 'monk', 'soldier', 'empath', 'poisoner', 'imp']), 'nightwatchman');
	assert.equal(page(s).pick?.optional, true);
	assert.deepEqual(page(s).pick?.allowed.includes(1), false, 'not themself');
	const kept = ok(s, { type: 'choose', none: true });
	assert.ok(steps(ok(dawn(kept), { type: 'end-day' })).includes('nightwatchman:1'));
	const used = ok(s, { type: 'choose', targets: [4] }), wake = G.nextStep(used)!;
	const told = G.nightSteps(used).find((x) => x.seat === 4 && V.wakeFor(used, x).sections.some((q) => q.title === 'The Nightwatchman is' && q.lines[0] === 'P1'));
	assert.ok(told, JSON.stringify(wake));
	assert.ok(!steps(ok(dawn(used), { type: 'end-day' })).includes('nightwatchman:1'));
	const mad = until(ok(until(begin(['chef', 'nightwatchman', 'monk', 'soldier', 'empath', 'poisoner', 'imp']), 'poisoner'), { type: 'choose', targets: [1] }), 'nightwatchman');
	assert.ok(!JSON.stringify(ok(mad, { type: 'choose', targets: [4] }).news ?? '').includes('nightwatchman'), 'poisoned, nobody hears');
});

test('KING: the Demon is told who; the King wakes once as many are dead as alive', () => {
	const s = begin(['chef', 'king', 'monk', 'soldier', 'empath', 'poisoner', 'imp']);
	assert.ok(!steps(s).includes('king:1'));
	const demon = G.nightSteps(s).find((x) => x.seat === 6)!;
	assert.ok(V.wakeFor(s, demon).sections.some((q) => q.title === 'The King is' && q.lines[0] === 'P1'));
	let g = ok(dawn(s), { type: 'end-day' });
	assert.ok(!steps(g).includes('king:1'));
	g = JSON.parse(JSON.stringify(g)) as GameState;
	for (const x of [0, 2, 3, 5]) g.seats[x].alive = false;
	assert.ok(steps(g).includes('king:1'));
	g = until(g, 'king');
	assert.equal(ok(g, { type: 'tell', info: { kind: 'character', character: 'empath' } }).seats.length, 7);
	refused(g, { type: 'tell', info: { kind: 'character', character: 'chef' } }, /./);
	assert.ok(JSON.stringify(V.wakeFor(g, G.nextStep(g)!, { kind: 'character', character: 'imp' }).info).includes('Alive tonight'));
});

test('OGRE: on the side of whoever they chose, poisoned or not, and never told', () => {
	const s = begin(['chef', 'ogre', 'monk', 'recluse', 'empath', 'poisoner', 'imp']);
	for (const poison of [1, 0]) {
		const at = until(ok(until(s, 'poisoner'), { type: 'choose', targets: [poison] }), 'ogre');
		assert.equal(ok(at, { type: 'choose', targets: [6] }).seats[1].alignment, 'evil');
		assert.equal(ok(at, { type: 'choose', targets: [0] }).seats[1].alignment, 'good');
		const r = G.perform(at, { type: 'choose', targets: [3] });
		assert.ok(!r.ok && r.decision === 'ogreEvil');
		const evil = ok(at, { type: 'choose', targets: [6] });
		assert.equal(G.knownSide(evil, 1, 'ogre'), 'good', 'what they know is unchanged');
		refused(at, { type: 'choose', targets: [1] }, /./);
	}
});

test('CANNIBAL: has what they ate; is not told what; and one who ate evil is given something false by the bot Storyteller', () => {
	const s = dawn(begin(['chef', 'cannibal', 'monk', 'soldier', 'empath', 'poisoner', 'imp']));
	const fed = until(execute(s, 2, 0), 'monk');
	assert.equal(page(fed).role, 'cannibal');
	assert.equal(page(fed).as, 'monk');
	assert.ok(!page(fed).sections.some((x) => x.lines.some((l) => /You are the Monk|^the Monk$/.test(l))), JSON.stringify(page(fed).sections));
	const bad = execute(s, 5, 0), cmd = feed(bad, 'sly', () => 0.3);
	assert.equal(cmd?.type, 'cannibal-tell');
	const after = ok(bad, cmd!);
	assert.equal(G.isDroisoned(after, 1), true);
	assert.equal(feed(after, 'sly', () => 0.3), null, 'once');
	assert.equal(feed(execute(s, 0, 2), 'sly', () => 0.3), null, 'nor when it was somebody good');
});

test('CANNIBAL: a Philosopher eaten gives them one more ability until the next meal, and they stay the Cannibal', () => {
	const s = until(execute(dawn(begin(['chef', 'cannibal', 'philosopher', 'soldier', 'empath', 'poisoner', 'imp'])), 2, 0), 'philosopher');
	const g = ok(s, { type: 'choose', character: 'monk' });
	assert.equal(g.seats[1].character, 'cannibal');
	assert.equal(G.hasAbility(g, 1, 'monk'), true);
	assert.ok(steps(g).includes('monk:1'));
});

test('CANNIBAL by day: may try to ask a question; it answers only if that is what they ate', () => {
	const at = (who: number) => dawn(execute(dawn(begin(['artist', 'cannibal', 'monk', 'soldier', 'empath', 'poisoner', 'imp'])), who, 3));
	for (const [who, works] of [[0, true], [2, false]] as const) {
		const s = at(who), memo = { used: [] } as never;
		assert.ok(powersOf(s, 1, memo).some((p) => p.role === 'artist' && p.tries));
		const r = useIt(s, 1, { role: 'artist', who: 6, is: 'demon' }, memo, 'fair', () => 0.5);
		assert.equal(/Nothing comes of it/.test(JSON.stringify(r)), !works, JSON.stringify(r));
		assert.ok(!powersOf(s, 1, memo).some((p) => p.role === 'artist' && p.tries), 'once for each meal');
	}
	assert.ok(!powersOf(at(0), 3, { used: [] } as never).some((p) => p.tries));
});

test('what the General and King learn can be said by tapping', () => {
	assert.deepEqual(FORMS.general.words, ['Evil', 'Neither', 'Good']);
	assert.equal(wants({ k: 'clue', role: 'general', players: [], characters: [] })?.k, 'number');
	assert.equal(wants({ k: 'clue', role: 'king', players: [], characters: [] })?.k, 'role');
	assert.ok(offered);
});

test('whole games with the eight and the bot Storyteller run to an end', () => {
	for (const seed of [3, 8, 21]) {
		const g = play({ players: 9, seed, script: G.customScriptId([...EIGHT, 'artist', 'savant', 'empath', 'recluse', 'poisoner', 'baron', 'scarlet-woman', 'imp', 'fang-gu']), scheme: 'sly', level: 'veteran' } as never);
		assert.deepEqual((g as { problems: string[] }).problems, []);
	}
});

test('EVIL TWIN: with one dead and another made since for the same twin, executing the good twin still loses it for good', () => {
	const names = ['chef', 'empath', 'monk', 'soldier', 'poisoner', 'evil-twin', 'imp'];
	let s = ok(G.emptyState(), [{ type: 'create', names: names.map((_, i) => 'P' + i), scriptId: G.customScriptId([...names, 'saint', 'mayor', 'virgin', 'butler']) },
		{ type: 'assign', characters: names, evilTwin: 0, bluffs: ['saint', 'mayor', 'virgin'], allowNonstandard: true } as Command, { type: 'begin' }]);
	s = dawn(execute(dawn(s), 5, 1), { imp: { type: 'choose', targets: [3] } });
	s = ok(s, { type: 'adjust', seat: 4, character: 'evil-twin', evilTwin: 0 } as Command);
	const end = execute(s, 0, 1);
	assert.ok(end.phase.kind === 'over' && end.phase.winner === 'evil');
});
