/** The Widow, Xaan, Lleech, Ojo, Preacher, Lycanthrope, Acrobat, Huntsman, Choirboy, Princess and Heretic. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { dealable, offered } from '../src/teller/teller.ts';
import { nextPage } from '../src/ui/wakepages.ts';
import { play } from '../tools/bots/play.ts';
import { autoNight, ok, refused } from './helpers.ts';

const ELEVEN = ['widow', 'xaan', 'lleech', 'ojo', 'preacher', 'lycanthrope', 'acrobat', 'huntsman', 'choirboy', 'princess', 'heretic'];
const SHEET = [...ELEVEN, 'chef', 'empath', 'monk', 'soldier', 'artist', 'savant', 'king', 'slayer', 'innkeeper', 'damsel', 'recluse', 'drunk', 'poisoner', 'baron', 'mastermind', 'imp'];
const begin = (characters: string[], more: object = {}) => ok(G.emptyState(), [{ type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: G.customScriptId(SHEET) },
	{ type: 'assign', characters, bluffs: characters.length < 7 ? [] : ['chef', 'monk', 'soldier', 'artist', 'savant', 'king', 'slayer'].filter((c) => !characters.includes(c)).slice(0, 3), allowNonstandard: true, ...more } as Command, { type: 'begin' }]);
const dawn = (s: GameState, answers: Record<string, Command> = {}) => ok(autoNight(s, answers), { type: 'end-night' });
const dusk = (s: GameState) => ok(s, { type: 'end-day' });
const until = (s: GameState, kind: string): GameState => { for (let k = 0; k < 60 && G.nextStep(s) && G.nextStep(s)!.kind !== kind; k++) { const a = G.stepAction(G.nextStep(s)!.kind); s = ok(s, a === 'acknowledge' ? { type: 'acknowledge' } : { type: 'skip', reason: 'x' }); } assert.equal(G.nextStep(s)?.kind, kind); return s; };
const execute = (s: GameState, who: number, by = 1) => ok(s, [{ type: 'open-nominations' }, { type: 'nominate', nominator: by, nominee: who }, { type: 'vote', voters: s.seats.filter((x) => x.alive).map((x) => x.id) }, { type: 'end-day' }]);
const page = (s: GameState) => V.wakeFor(s, G.nextStep(s)!);
const pick = (...targets: number[]): Command => ({ type: 'choose', targets });
const asks = (s: GameState, c: Command, d: string) => { const r = G.perform(s, c); assert.ok(!r.ok && r.decision === d, JSON.stringify(r.ok ? 'ok' : r)); };

test('all eleven are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(G.customScriptId(SHEET))).characters.map((c) => c.id));
	for (const c of ELEVEN) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('WIDOW: reads the grimoire, then poisons one for as long as they live; somebody good hears', () => {
	const s = until(begin(['chef', 'empath', 'monk', 'soldier', 'savant', 'widow', 'imp']), 'widow'), w = page(s);
	assert.ok(w.grimoire && w.pick);
	assert.ok(['who', 'grimoire'].includes(nextPage(w, 'who' as never) as string), 'the grimoire comes before the choice');
	asks(s, pick(1), 'widowTold');
	refused(s, { ...pick(1), widowTold: 6 } as Command, /learns/);
	const t = ok(s, { ...pick(1), widowTold: 0 } as Command);
	assert.ok(G.isPoisoned(t, 1));
	assert.match(JSON.stringify(V.wakeFor(until(t, 'chef'), G.nextStep(until(t, 'chef'))!)), /A Widow is in play/);
	const after = execute(dawn(t), 5, 1);
	assert.ok(!G.isPoisoned(after, 1), 'the poison goes with her');
});

test('XAAN: on the night numbered as the Outsiders dealt, every Townsfolk is poisoned until dusk', () => {
	const s = begin(['chef', 'empath', 'recluse', 'heretic', 'soldier', 'xaan', 'imp']);
	assert.ok(!G.nightSteps(s).some((x) => x.kind === 'xaan'), 'two Outsiders: not tonight');
	const n2 = until(dusk(dawn(s)), 'xaan'), on = ok(n2, { type: 'acknowledge' });
	assert.deepEqual(on.seats.filter((x) => G.isPoisoned(on, x.id)).map((x) => x.id), [0, 1, 4]);
	const day = dawn(on);
	assert.ok(G.isPoisoned(day, 0), 'and all day');
	assert.ok(!G.isPoisoned(dusk(day), 0));
});

test('LLEECH: poisons a host, cannot die while they live, and dies with them', () => {
	const s = until(begin(['chef', 'empath', 'monk', 'slayer', 'soldier', 'poisoner', 'lleech']), 'lleech');
	assert.match(page(s).pick!.prompt, /host/);
	refused(s, { type: 'choose', none: true }, /./);
	const t = ok(s, pick(0));
	assert.ok(t.seats[0].alive && G.isPoisoned(t, 0));
	const spared = execute(dawn(t), 6, 1);
	assert.ok(spared.phase.kind === 'night' && spared.seats[6].alive);
	const over = execute(dawn(t), 0, 1);
	assert.ok(over.phase.kind === 'over' && over.phase.winner === 'good' && !over.seats[6].alive);
	const shot = ok(dawn(t), { type: 'slay', by: 3, target: 0 } as Command);
	assert.ok(shot.phase.kind === 'over' && shot.phase.winner === 'good', 'the Slayer finds the host');
	const again = until(dusk(dawn(t)), 'lleech');
	assert.ok(!ok(again, pick(1)).seats[1].alive, 'after that it kills');
});

test('LLEECH: with a living Mastermind, the host executed leaves it alive without its ability', () => {
	const t = ok(until(begin(['chef', 'empath', 'monk', 'slayer', 'soldier', 'mastermind', 'lleech']), 'lleech'), pick(0)), s = execute(dawn(t), 0, 1);
	assert.ok(s.phase.kind === 'night' && s.seats[6].alive && G.isDrunk(s, 6));
});

test('OJO: names a character, and whoever has it dies; nobody has it, and the Storyteller says who', () => {
	const s = until(dusk(dawn(begin(['chef', 'empath', 'monk', 'recluse', 'soldier', 'poisoner', 'ojo']))), 'ojo');
	const w = V.wakeFor(s, G.nextStep(s)!, null, offered(s, 'ojo'));
	assert.ok(w.pick!.characters!.length > 10 && !w.pick!.optional);
	assert.ok(!ok(s, { type: 'choose', character: 'empath' }).seats[1].alive);
	asks(s, { type: 'choose', character: 'savant' }, 'ojoDies');
	assert.ok(!ok(s, { type: 'choose', character: 'savant', ojoDies: 3 }).seats[3].alive);
	const late = until(dusk(dawn(ok(s, { type: 'choose', character: 'empath' }))), 'ojo'), none = ok(late, { type: 'choose', character: 'empath' });
	assert.equal(none.seats.filter((x) => !x.alive).length, 1, 'they are dead already');
});

test('PREACHER: a Minion chosen knows it, and has no ability while the Preacher lives', () => {
	const s = until(begin(['preacher', 'empath', 'monk', 'recluse', 'soldier', 'poisoner', 'imp']), 'preacher'), t = ok(s, pick(5));
	assert.ok(G.isDroisoned(t, 5) && !G.isDrunk(t, 5) && !G.isPoisoned(t, 5));
	assert.match(JSON.stringify(page(until(t, 'told'))), /The Preacher chose you/);
	assert.ok(!G.isDroisoned(ok(s, pick(1)), 1), 'a Townsfolk loses nothing');
	const night = until(dusk(dawn(t)), 'poisoner');
	assert.ok(!G.isPoisoned(ok(night, pick(1)), 1), 'the poison does nothing');
	assert.ok(!G.isDroisoned(execute(dawn(t), 0, 1), 5));
});

test('LYCANTHROPE: a good choice dies and the Demon kills no one; the one who seems evil does not', () => {
	const s = until(dusk(dawn(begin(['lycanthrope', 'empath', 'monk', 'recluse', 'soldier', 'poisoner', 'imp'], { fauxPaw: 2 }))), 'lycanthrope');
	const t = ok(s, pick(1));
	assert.ok(!t.seats[1].alive);
	assert.ok(ok(until(t, 'imp'), pick(2)).seats[2].alive);
	assert.ok(ok(until(t, 'imp'), pick(6)).seats[6].alive, 'nor itself');
	assert.ok(ok(s, pick(2)).seats[2].alive);
	assert.ok(!ok(until(ok(s, pick(2)), 'imp'), pick(4)).effects.some((e) => e.kind === 'no-demon-kill'));
	asks(s, pick(3), 'lycanGood');
	assert.ok(ok(s, { ...pick(3), lycanGood: false } as Command).seats[3].alive);
	const unset = until(dusk(dawn(begin(['lycanthrope', 'empath', 'monk', 'recluse', 'soldier', 'poisoner', 'imp']))), 'lycanthrope');
	asks(unset, pick(1), 'fauxPaw');
	assert.deepEqual(G.registrations(s, 2).alignments, ['evil']);
});

test('ACROBAT: whom they chose is drunk or poisoned that night, before or after, and they die', () => {
	const n2 = dusk(dawn(begin(['acrobat', 'empath', 'innkeeper', 'drunk', 'chef', 'poisoner', 'imp'], { drunkBelieves: 'monk' })));
	assert.ok(!ok(until(n2, 'acrobat'), pick(3)).seats[0].alive, 'the Drunk');
	assert.ok(ok(until(n2, 'acrobat'), pick(4)).seats[0].alive);
	assert.ok(!ok(until(ok(until(n2, 'poisoner'), pick(4)), 'acrobat'), pick(4)).seats[0].alive);
	assert.ok(ok(until(ok(until(n2, 'poisoner'), pick(0)), 'acrobat'), pick(3)).seats[0].alive, 'poisoned themself, nothing happens');
});

test('HUNTSMAN: brings the Damsel, and finding them makes them a Townsfolk not in play', () => {
	const s = until(begin(['huntsman', 'empath', 'monk', 'damsel', 'soldier', 'poisoner', 'imp']), 'huntsman');
	assert.ok(page(s).pick!.optional);
	asks(s, pick(3), 'newTownsfolk');
	refused(s, { ...pick(3), newTownsfolk: 'empath' } as Command, /./);
	const t = ok(s, { ...pick(3), newTownsfolk: 'savant' } as Command);
	assert.equal(t.seats[3].character, 'savant');
	assert.ok(!G.nightSteps(dusk(dawn(t))).some((x) => x.kind === 'huntsman'), 'once');
	const bare = G.perform(ok(G.emptyState(), { type: 'create', names: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], scriptId: G.customScriptId(SHEET) }), { type: 'assign', characters: ['huntsman', 'empath', 'monk', 'chef', 'soldier', 'poisoner', 'imp'], bluffs: ['artist', 'savant', 'king'] });
	assert.ok(!bare.ok && /Damsel/.test(bare.error));
	for (let seed = 1; seed < 400; seed++) {
		const d = G.randomDeal(G.getScript(G.customScriptId(SHEET)), 5 + (seed % 11), seed);
		assert.equal(d.characters.length, 5 + (seed % 11));
		if (d.characters.includes('huntsman')) assert.ok(d.characters.includes('damsel'), String(seed));
		if (d.characters.includes('choirboy')) assert.ok(d.characters.includes('king'), String(seed));
		if (d.characters.includes('xaan')) assert.ok(d.characters.some((c) => G.charDef(G.getScript(G.customScriptId(SHEET)), c).team === 'outsider'));
	}
});

test('CHOIRBOY: the Demon kills the King, and they learn who the Demon is', () => {
	const n2 = until(dusk(dawn(begin(['choirboy', 'king', 'monk', 'recluse', 'soldier', 'poisoner', 'imp']))), 'imp');
	assert.ok(!G.nightSteps(ok(n2, pick(2))).some((x) => x.kind === 'choirboy'));
	const s = until(ok(n2, pick(1)), 'choirboy');
	refused(s, { type: 'tell', info: { kind: 'seen', player: 5 } }, /not the Demon/);
	assert.match(JSON.stringify(V.wakeFor(s, G.nextStep(s)!, { kind: 'seen', player: 6 })), /The Demon that killed the King/);
	ok(s, { type: 'tell', info: { kind: 'seen', player: 6 } });
});

test('PRINCESS: their nominee is executed on day one, and the Demon kills no one that night', () => {
	const day = dawn(begin(['princess', 'empath', 'monk', 'recluse', 'soldier', 'poisoner', 'imp'])), s = execute(day, 5, 0);
	const t = ok(until(s, 'princess'), { type: 'acknowledge' });
	assert.ok(ok(until(t, 'imp'), pick(1)).seats[1].alive);
	assert.ok(!G.nightSteps(execute(day, 5, 1)).some((x) => x.kind === 'princess'), 'somebody else nominated');
});

test('HERETIC: whoever wins has lost, alive or dead, unless drunk or poisoned', () => {
	const s = dawn(begin(['chef', 'empath', 'monk', 'heretic', 'soldier', 'poisoner', 'imp'])), end = execute(s, 6, 1);
	assert.ok(end.phase.kind === 'over' && end.phase.winner === 'evil' && /Heretic/.test(end.phase.reason));
	const dead = execute(dawn(execute(s, 3, 1)), 6, 1);
	assert.ok(dead.phase.kind === 'over' && dead.phase.winner === 'evil');
	const ill = execute(dawn(ok(until(dusk(s), 'poisoner'), pick(3)), { imp: pick(0) }), 6, 1);
	assert.ok(ill.phase.kind === 'over' && ill.phase.winner === 'good');
});

test('whole games with the eleven and the bot Storyteller run to an end', () => {
	for (const seed of [3, 8, 21, 34]) {
		const g = play({ players: 10, seed, script: G.customScriptId([...ELEVEN, 'artist', 'savant', 'empath', 'king', 'damsel', 'recluse', 'drunk', 'poisoner', 'imp']), scheme: 'sly', level: 'veteran' } as never);
		assert.deepEqual((g as { problems: string[] }).problems, []);
	}
});
