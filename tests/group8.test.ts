/** The Alchemist, Boffin and Hermit: abilities a player has besides their own. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { dealable, rule } from '../src/teller/teller.ts';
import { powersOf, useIt } from '../src/teller/aloud.ts';
import { play } from '../tools/bots/play.ts';
import { ok, refused } from './helpers.ts';
import { dawn, dusk, execute, kit, page, pick, steps, text, until } from './kit.ts';

const THREE = ['alchemist', 'boffin', 'hermit'];
const LIST = [...THREE, 'empath', 'clockmaker', 'chef', 'monk', 'soldier', 'mayor', 'slayer', 'artist', 'savant', 'fool', 'virgin', 'farmer', 'preacher', 'washerwoman', 'saint', 'butler', 'klutz', 'recluse', 'goon', 'moonchild', 'golem',
	'poisoner', 'spy', 'widow', 'wraith', 'marionette', 'mastermind', 'organ-grinder', 'summoner', 'baron', 'evil-twin', 'scarlet-woman', 'vizier', 'witch', 'godfather', 'imp', 'pukka', 'vortox'];
const { id, begin } = kit(LIST);
/** A day later, nobody else dying: the Demon's kills are skipped. */
const quietDawn = (s: GameState) => dawn(s);
/** Who has won, if anybody. */
const over = (s: GameState) => (s.phase.kind === 'over' ? s.phase.winner : null);
const news = (s: GameState, seat: number) => s.news?.find((x) => x.seat === seat);

test('all three are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(id)).characters.map((c) => c.id));
	for (const c of THREE) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('SETUP: every random deal with each of them is one the engine takes, at every table size', () => {
	const met = new Set<string>(), brews = new Set<string>();
	for (let n = 5; n <= 15; n++) for (let seed = 1; seed <= 60; seed++) {
		const deal = G.randomDeal(G.getScript(id), n, seed * 37 + n), s = ok(G.emptyState(), [{ type: 'create', names: deal.characters.map((_, i) => 'P' + i), scriptId: id }, deal]);
		for (const x of s.seats) if (THREE.includes(x.character)) met.add(x.character);
		const a = s.seats.find((x) => x.character === 'alchemist');
		if (a) { assert.ok(a.gained); assert.equal(a.alignment, 'good'); brews.add(a.gained!.character); }
		assert.equal(s.gift !== undefined, s.seats.some((x) => x.character === 'boffin' || x.gained?.character === 'boffin'));
	}
	assert.equal(met.size, 3);
	assert.ok(brews.size > 8, [...brews].join());
});

// ---- the Alchemist ----------------------------------------------------------------------------------

test('ALCHEMIST: has a Minion ability, good all the same; told which, and wakes at that Minion\u2019s place', () => {
	refused(ok(G.emptyState(), [{ type: 'create', names: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], scriptId: id }]), { type: 'assign', characters: ['alchemist', 'empath', 'monk', 'chef', 'soldier', 'witch', 'imp'], redHerring: null, bluffs: ['mayor', 'slayer', 'fool'] }, /Alchemist/);
	const s = begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'witch', 'imp'], { brew: 'poisoner' });
	assert.equal(s.seats[0].alignment, 'good');
	assert.match(text(until(s, 'alchemist')), /ability of.*Poisoner/s);
	const p = until(s, 'poisoner');
	assert.equal(G.nextStep(p)!.seat, 0);
	const wake = V.wakeFor(p, G.nextStep(p)!);
	assert.equal(wake.role, 'alchemist');
	assert.equal(wake.as, 'poisoner');
	assert.ok(G.isPoisoned(ok(p, pick(6)), 6));
});

test('ALCHEMIST: the Minion\u2019s setup counts too (a Baron: two Outsiders more)', () => {
	begin(['alchemist', 'empath', 'monk', 'saint', 'butler', 'witch', 'imp'], { brew: 'baron', allowNonstandard: false });
	assert.throws(() => begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'witch', 'imp'], { brew: 'baron', allowNonstandard: false }));
});

test('ALCHEMIST: the jinxed Minions are in play, and their ability is not the Alchemist\u2019s; there is no Mastermind', () => {
	for (const c of ['spy', 'widow', 'wraith', 'marionette']) {
		assert.ok(G.brewable(id, ['alchemist', c]).includes(c), c);
		assert.ok(!G.brewable(id, ['alchemist']).includes(c), c);
	}
	assert.ok(G.brewable(id, []).includes('mastermind') && !G.brewable(id, ['mastermind']).includes('mastermind'));
	assert.ok(!G.brewable(id, []).includes('organ-grinder'));
	const s = begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'spy', 'imp'], { brew: 'spy' });
	assert.ok(!G.hasAbility(s, 0, 'spy'));
	assert.equal(steps(s).filter((x) => x.startsWith('spy')).join(), 'spy:5');
	assert.match(text(until(s, 'alchemist')), /name|nothing for you/);
});

test('ALCHEMIST with the Spy, Widow or Wraith: guesses aloud, and the Demon must choose a Minion found out', () => {
	let s = quietDawn(begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'spy', 'imp'], { brew: 'spy' }));
	const memo = {};
	assert.ok(powersOf(s, 0, memo).some((p) => p.role === 'alchemist' && p.mine));
	assert.ok(!powersOf(s, 1, memo).some((p) => p.role === 'alchemist'));
	const got = useIt(s, 0, { role: 'alchemist', who: 5 }, memo, 'fair', () => 0.5)!;
	s = ok(s, got.cmds[0]);
	assert.ok(s.effects.some((e) => e.kind === 'demon-must' && e.target === 5));
	refused(s, { type: 'guess-wraith', by: 0, target: 6 }, /already/);
	const night = until(execute(s, 3), 'imp');
	refused(night, pick(1));
	assert.ok(!ok(night, pick(5)).seats[5].alive);
	const wrong = ok(quietDawn(begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'spy', 'imp'], { brew: 'spy' })), { type: 'guess-wraith', by: 0, target: 6 });
	assert.ok(!wrong.effects.some((e) => e.kind === 'demon-must'));
});

test('ALCHEMIST with the Summoner: no Demon, no bluffs; names the Demon but not who; dead before then, evil wins', () => {
	const s = begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'mayor', 'witch'], { brew: 'summoner' });
	assert.ok(!steps(s).some((x) => x.startsWith('summoner-info')));
	const third = until(dusk(quietDawn(dusk(quietDawn(s)))), 'summoner');
	assert.equal(third.night!.n, 3);
	const x = G.perform(third, { type: 'choose', character: 'imp' });
	assert.ok(!x.ok && x.decision === 'summonWho');
	const made = ok(third, { type: 'choose', character: 'imp', summonWho: 6 });
	assert.deepEqual([made.seats[6].character, made.seats[6].alignment, made.phase.kind], ['imp', 'evil', 'night']);
	const lost = execute(quietDawn(s), 0);
	assert.equal(over(lost), 'evil');
});

test('ALCHEMIST with the Evil Twin: an evil player is the twin; the Alchemist executed, evil wins; both alive, good cannot', () => {
	const s = begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'witch', 'imp'], { brew: 'evil-twin', evilTwin: 5 });
	assert.ok(s.effects.some((e) => e.kind === 'twin' && e.by === 0 && e.target === 5));
	const day = quietDawn(s);
	assert.equal(over(execute(day, 0)), 'evil');
	assert.equal(over(execute(day, 6)), null);
	assert.equal(over(execute(day, 5)), null);
});

test('ALCHEMIST and the Organ Grinder, both sober: both drunk, and votes are open', () => {
	const chars = ['alchemist', 'empath', 'monk', 'chef', 'soldier', 'organ-grinder', 'imp'];
	const s = begin(chars, { brew: 'organ-grinder' });
	const day = quietDawn(s);
	assert.equal(G.votesSecret(day), false);
});

test('ALCHEMIST with the Boffin: is not told what the Demon has', () => {
	const s = begin(['alchemist', 'empath', 'monk', 'chef', 'soldier', 'witch', 'imp'], { brew: 'boffin', gift: 'mayor' });
	assert.equal(G.giftOf(s, 6), 'mayor');
	for (const k of ['alchemist', 'boffin']) if (steps(s).some((x) => x.startsWith(k + ':'))) assert.doesNotMatch(text(until(s, k)), /Mayor/);
});

// ---- the Boffin -------------------------------------------------------------------------------------

test('BOFFIN: the Demon has a good character\u2019s ability; both are told which', () => {
	const s = begin(['clockmaker', 'empath', 'monk', 'chef', 'soldier', 'boffin', 'imp'], { gift: 'savant' });
	assert.match(text(until(s, 'boffin')), /Savant/);
	const told = until(ok(until(s, 'boffin'), { type: 'acknowledge' }), 'demon-info');
	assert.equal(G.nextStep(told)!.seat, 6);
	assert.match(text(told), /Boffin gives you.*Savant/s);
	const memo = {};
	assert.ok(powersOf(quietDawn(s), 6, memo).some((p) => p.role === 'savant' && p.mine), 'the Demon asks for their statements by day');
});

test('BOFFIN: it works though the Demon is poisoned; not while the Boffin is, nor once they are dead', () => {
	const s = until(begin(['clockmaker', 'empath', 'monk', 'chef', 'artist', 'poisoner', 'boffin', 'imp'], { gift: 'soldier' }), 'poisoner');
	const demon = ok(s, pick(7)), boffin = ok(s, pick(6));
	assert.ok(G.isPoisoned(demon, 7) && G.hasWorkingAbility(demon, 7, 'soldier') && !G.hasWorkingAbility(demon, 7, 'imp'));
	assert.ok(!G.hasWorkingAbility(boffin, 7, 'soldier') && G.hasWorkingAbility(boffin, 7, 'imp'));
	assert.ok(!G.hasAbility(execute(quietDawn(demon), 6), 7, 'soldier'));
});

test('BOFFIN: never the Drunk, Heretic, Ogre or Politician; nor what is in play', () => {
	const from = G.giftable(id, ['boffin', 'mayor']);
	for (const c of ['drunk', 'heretic', 'ogre', 'politician', 'mayor', 'poisoner', 'imp', 'hermit']) assert.ok(!from.includes(c), c);
	assert.ok(from.includes('empath') && from.includes('saint'));
});

test('BOFFIN: the Demon with the Empath\u2019s ability wakes for it as well as to kill', () => {
	const s = begin(['clockmaker', 'chef', 'monk', 'fool', 'soldier', 'boffin', 'imp'], { gift: 'empath' });
	assert.ok(steps(s).includes('empath:6'));
	const n2 = dusk(quietDawn(s));
	assert.ok(steps(n2).includes('imp:6') && steps(n2).includes('empath:6'));
	const at = until(n2, 'empath');
	refused(at, { type: 'tell', info: { kind: 'number', value: 2 } }, /./);
});

test('BOFFIN: the Goon\u2019s ability never turns the Demon good', () => {
	const s = until(begin(['monk', 'empath', 'chef', 'fool', 'soldier', 'boffin', 'imp'], { gift: 'goon' }), 'reveal');
	const n2 = until(dusk(quietDawn(s)), 'monk'), after = ok(n2, pick(6));
	assert.equal(after.seats[6].alignment, 'evil');
	assert.ok(G.isDrunk(after, 0));
});

test('BOFFIN: a Saint for a Demon loses it for evil, and a Mayor wins it for them', () => {
	const saint = quietDawn(begin(['monk', 'empath', 'chef', 'fool', 'soldier', 'boffin', 'imp'], { gift: 'saint' }));
	assert.equal(over(execute(saint, 6)), 'good');
	let s = quietDawn(begin(['monk', 'empath', 'chef', 'boffin', 'imp'], { gift: 'mayor' }));
	s = quietDawn(ok(until(execute(s, 0), 'imp'), pick(1)));
	assert.equal(s.seats.filter((x) => x.alive).length, 3);
	assert.equal(over(ok(s, { type: 'end-day' })), 'evil');
});

test('BOFFIN: a new Demon has it from then on; made in the game, the Boffin\u2019s gift is asked for', () => {
	const s = begin(['clockmaker', 'chef', 'monk', 'empath', 'soldier', 'fool', 'boffin', 'scarlet-woman', 'pukka', 'washerwoman'], { gift: 'savant' });
	const day = execute(quietDawn(s), 8);
	assert.equal(day.seats[7].character, 'pukka');
	assert.equal(G.giftOf(day, 7), 'savant');
	assert.equal(G.giftOf(day, 8), null);
	const plain = quietDawn(begin(['clockmaker', 'chef', 'monk', 'empath', 'soldier', 'witch', 'imp']));
	const x = G.perform(plain, { type: 'adjust', seat: 5, character: 'boffin' });
	assert.ok(!x.ok && x.decision === 'gift');
	const y = rule(plain, { type: 'adjust', seat: 5, character: 'boffin' }, 'fair', () => 0.4)!;
	const z = ok(plain, y);
	assert.ok(z.gift && G.giftOf(z, 6) === z.gift);
	assert.ok(news(z, 6)?.words?.includes('boffin'));
});

// ---- the Hermit -------------------------------------------------------------------------------------

test('HERMIT: every Outsider\u2019s ability at once', () => {
	const chars = ['hermit', 'empath', 'monk', 'chef', 'soldier', 'witch', 'imp'], s = begin(chars);
	for (const c of ['saint', 'butler', 'klutz', 'recluse', 'goon', 'moonchild', 'golem']) assert.ok(G.hasWorkingAbility(s, 0, c), c);
	assert.ok(!G.hasAbility(s, 0, 'drunk') && !G.hasAbility(s, 0, 'empath'));
	assert.ok(steps(s).includes('butler:0'));
	const w = until(s, 'butler');
	assert.equal(V.wakeFor(w, G.nextStep(w)!).role, 'hermit');
	assert.ok(G.canRegisterAsTeam(s, 0, 'demon'), 'registers as the Recluse does');
	assert.equal(over(execute(quietDawn(until(s, 'reveal')), 0)), 'evil', 'executed, as the Saint');
});

test('HERMIT: chosen first at night, the Goon in them catches the chooser and they change sides', () => {
	const s = begin(['hermit', 'empath', 'monk', 'chef', 'soldier', 'witch', 'imp']), n = until(s, 'witch'), t = ok(n, pick(0));
	assert.equal(t.seats[0].alignment, 'evil');
	assert.ok(G.isDrunk(t, 5));
});

test('HERMIT: dead, the Klutz and the Moonchild in them both choose', () => {
	const { begin } = kit(['hermit', 'klutz', 'moonchild', 'recluse', 'empath', 'mayor', 'witch', 'imp']);
	const night = until(dusk(quietDawn(begin(['hermit', 'empath', 'monk', 'chef', 'soldier', 'fool', 'mayor', 'witch', 'imp']))), 'imp'), day = quietDawn(ok(night, pick(0)));
	assert.ok(!day.seats[0].alive);
	const memo = {}, roles = powersOf(day, 0, memo).filter((p) => p.mine).map((p) => p.role);
	assert.ok(roles.includes('klutz') && roles.includes('moonchild'), roles.join());
	assert.equal(over(ok(day, { type: 'klutz', by: 0, target: 8 })), 'evil');
	assert.ok(ok(day, { type: 'moonchild', by: 0, target: 1 }).effects.some((e) => e.kind === 'moonchild'));
});

test('HERMIT: with the Drunk on the script they think they are a Townsfolk; with the Lunatic, a Demon', () => {
	const D = kit(['hermit', 'drunk', 'recluse', 'empath', 'chef', 'monk', 'soldier', 'mayor', 'slayer', 'fool', 'witch', 'imp']);
	assert.throws(() => D.begin(['hermit', 'chef', 'monk', 'soldier', 'mayor', 'witch', 'imp']));
	const s = D.begin(['hermit', 'chef', 'monk', 'soldier', 'mayor', 'witch', 'imp'], { hermitBelieves: 'empath' });
	assert.equal(s.seats[0].believes, 'empath');
	const e = until(s, 'empath');
	assert.doesNotMatch(text(e), /Hermit/);
	ok(e, { type: 'tell', info: { kind: 'number', value: 2 } });
	assert.ok(G.canRegisterAsTeam(s, 0, 'minion'), 'a Recluse all the same');
	const L = kit(['hermit', 'lunatic', 'recluse', 'empath', 'chef', 'monk', 'soldier', 'mayor', 'slayer', 'fool', 'witch', 'imp']), l = L.begin(['hermit', 'chef', 'monk', 'soldier', 'mayor', 'empath', 'imp', 'witch']);
	assert.equal(l.seats[0].believes, 'imp');
	assert.ok(steps(l).includes('lunatic-info:0'));
	const n2 = dusk(quietDawn(l));
	assert.ok(steps(n2).includes('lunatic:0'));
	assert.ok(ok(until(n2, 'lunatic'), pick(1)).seats[1].alive, 'and kills no one');
});

test('HERMIT: one Outsider fewer, or not', () => {
	const c = G.allowedCompositions(G.getScript(id), 9, ['hermit']).map((x) => x.outsider).sort().join();
	assert.equal(c, '1,2');
});

test('whole games of bots with all three finish, with nothing the bot Storyteller could not rule', () => {
	for (const [i, players] of [7, 9, 10, 12, 13, 8].entries()) {
		const g = play({ players, seed: 900 + i, script: id, scheme: (['fair', 'sly', 'devious', 'gentle'] as const)[i % 4], level: 'veteran' } as never) as { winner: string | null; problems: string[] };
		assert.ok(g.winner, `game ${i}`);
		assert.deepEqual(g.problems, [], `game ${i}`);
	}
});
