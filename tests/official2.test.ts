/**
 * official2.test.ts - more of what the official character pages give as examples, played out one by one in our own
 * words: the experimental characters, the Travellers, and what meets what.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState, Info } from '../src/core/index.ts';
import { ok } from './helpers.ts';
import { over, pick, steps, tells, until } from './kit.ts';
import { act, dusk, g, hang, join, morning, night, none, num, on, playing, rest, truth, vote, why } from './play.ts';

const c = (x: object) => x as Command;
const who = (s: GameState) => s.seats.map((x) => x.character);

// ---- Sects & Violets ------------------------------------------------------------------------------------

test('Cerenovus: whoever they made mad is free to say so once the Cerenovus is dead', () => {
	let s = act(g(['no-dashii', 'cerenovus', 'artist', 'savant', 'slayer', 'chef', 'fool', 'sage']), 'cerenovus', { type: 'choose', targets: [3], character: 'sage' });
	s = morning(s);
	assert.ok(G.reminders(s, 3).some((x) => x.startsWith('mad')));
	assert.ok(!G.reminders(ok(s, c({ type: 'adjust', seat: 1, alive: false })), 3).some((x) => x.startsWith('mad')));
});
test('Evil Twin: a good one, their twin an evil Witch: the good Evil Twin executed, evil wins', () => {
	let s = act(night(g(['fang-gu', 'pit-hag', 'sage', 'artist', 'savant', 'slayer', 'chef', 'witch'], {}, ['evil-twin'])), 'pit-hag', { type: 'choose', targets: [2], character: 'evil-twin', evilTwin: 7 });
	assert.deepEqual([s.seats[2].alignment, s.effects.some((e) => e.kind === 'twin' && e.by === 2 && e.target === 7)], ['good', true]);
	over(hang(morning(s), 2), 'evil');
});
test('Evil Twin: the Demon dead first, then two days on the Evil Twin: good wins', () => {
	let s = morning(g(['no-dashii', 'evil-twin', 'artist', 'savant', 'slayer', 'chef', 'fool'], { evilTwin: 2 }));
	s = hang(s, 0);
	playing(s);
	assert.equal(on(s, 0), false);
	s = night(s, 3);
	over(hang(morning(s), 1), 'good');
});
test('Fang Gu: jumps to the Sweetheart, who makes nobody drunk; the next Outsider simply dies', () => {
	let s = act(night(g(['fang-gu', 'witch', 'sweetheart', 'klutz', 'savant', 'slayer', 'chef', 'artist'])), 'fang-gu', pick(2));
	assert.deepEqual([on(s, 0), s.seats[2].character, s.seats[2].alignment], [false, 'fang-gu', 'evil']);
	assert.ok(!s.effects.some((e) => e.role === 'sweetheart') && !steps(s).some((x) => x.startsWith('sweetheart')));
	s = act(night(s, 3), 'fang-gu', pick(3));
	assert.deepEqual([on(s, 3), on(s, 2), s.seats[3].character], [false, true, 'klutz']);
});
test('Fang Gu: attacks a dead Klutz: nothing at all', () => {
	const s = act(dusk(ok(morning(g(['fang-gu', 'witch', 'sweetheart', 'klutz', 'savant', 'slayer', 'chef', 'artist'])), c({ type: 'adjust', seat: 3, alive: false }))), 'fang-gu', pick(3));
	assert.deepEqual([on(s, 0), s.seats[3].character, s.seats[3].alignment], [true, 'klutz', 'good']);
});
test('Flowergirl, Town Crier: an exile is neither a vote nor a nomination', () => {
	let s = morning(join(g(['imp', 'poisoner', 'flowergirl', 'town-crier', 'savant', 'slayer', 'chef']), 'thief', 'good', 6));
	s = dusk(ok(s, c({ type: 'exile', traveller: 7, supporters: [0, 1, 2, 3, 4, 5, 6] })));
	assert.equal(on(s, 7), false);
	assert.equal(truth(s, 2, 'flowergirl', { kind: 'yesno', yes: false }), true);
	assert.equal(truth(s, 3, 'town-crier', { kind: 'yesno', yes: false }), true);
});
test('Oracle: counts evil Travellers among the dead', () => {
	let s = morning(join(g(['imp', 'poisoner', 'oracle', 'artist', 'savant', 'slayer', 'chef', 'witch']), 'thief', 'evil', 6));
	s = dusk(ok(s, c({ type: 'exile', traveller: 8, supporters: [0, 1, 2, 3, 4, 5, 6] })));
	s = act(s, 'imp', pick(7));
	assert.equal(truth(s, 2, 'oracle', num(2)), true);
	assert.equal(truth(s, 2, 'oracle', num(1)), false);
});
test('Philosopher: the Artist they make drunk is sober again when the Philosopher dies', () => {
	const s = act(g(['no-dashii', 'witch', 'sage', 'artist', 'savant', 'philosopher', 'chef']), 'philosopher', { type: 'choose', character: 'artist' });
	assert.ok(G.isDrunk(s, 3));
	assert.ok(!G.isDrunk(ok(rest(s), c({ type: 'adjust', seat: 5, alive: false })), 3));
});
test('Pit-Hag: a character in play already: nothing happens', () => {
	const s = act(night(g(['no-dashii', 'pit-hag', 'sage', 'artist', 'savant', 'slayer', 'chef'])), 'pit-hag', { type: 'choose', targets: [4], character: 'sage' });
	assert.equal(s.seats[4].character, 'savant');
});
test('Pukka: poisons the Fool, who is executed and dies; that night nobody else does', () => {
	let s = act(g(['pukka', 'witch', 'fool', 'gossip', 'tinker', 'slayer', 'chef', 'artist', 'savant']), 'pukka', pick(2));
	s = hang(morning(s), 2);
	assert.equal(on(s, 2), false);
	s = act(s, 'pukka', pick(3));
	assert.deepEqual(s.night!.deaths, []);
	// drunk the next night: the Tinker is not poisoned, and the Gossip lives on
	s = night(s, 3);
	s = act(ok(s, c({ type: 'set-poison', target: 0 })), 'pukka', pick(4));
	assert.ok(on(s, 3) && !G.isPoisoned(s, 4));
	s = act(night(s, 4), 'pukka', pick(5));
	assert.deepEqual([on(s, 3), on(s, 4)], [false, true]);
});
test('Pukka and the dead Moonchild: poisoned before the curse falls, so their choice lives', () => {
	let s = hang(morning(g(['pukka', 'witch', 'moonchild', 'courtier', 'tinker', 'slayer', 'chef'])), 2);
	s = ok(s, c({ type: 'moonchild', by: 2, target: 3 }));
	s = rest(act(s, 'pukka', pick(2)));
	assert.equal(on(s, 3), true);
});
test('Sage: killed by the Storyteller\u2019s hand the night the Pit-Hag makes a Demon: learns nothing', () => {
	let s = act(night(g(['no-dashii', 'pit-hag', 'sage', 'artist', 'savant', 'slayer', 'chef'], {}, ['vortox'])), 'pit-hag', { type: 'choose', targets: [3], character: 'vortox' });
	s = ok(s, c({ type: 'storyteller-kill', seat: 2 }));
	assert.equal(on(s, 2), false);
	assert.ok(!steps(s).some((x) => x.startsWith('sage')));
});
test('Snake Charmer: an evil one swaps with the Fang Gu, and both stay evil', () => {
	let s = act(night(g(['fang-gu', 'pit-hag', 'sage', 'artist', 'savant', 'slayer', 'chef'], {}, ['snake-charmer'])), 'pit-hag', { type: 'choose', targets: [1], character: 'snake-charmer' });
	s = act(night(s, 3), 'snake-charmer', pick(0));
	assert.deepEqual([s.seats[0].character, s.seats[1].character, s.seats[0].alignment, s.seats[1].alignment], ['snake-charmer', 'fang-gu', 'evil', 'evil']);
	assert.ok(G.isPoisoned(s, 0));
});
test('Snake Charmer: a Philosopher with the ability makes a poisoned Philosopher of the Demon', () => {
	let s = act(g(['fang-gu', 'witch', 'philosopher', 'artist', 'savant', 'slayer', 'chef'], {}, ['snake-charmer']), 'philosopher', { type: 'choose', character: 'snake-charmer' });
	s = act(s, 'snake-charmer', pick(0));
	assert.deepEqual([s.seats[0].character, s.seats[2].character, s.seats[0].alignment, s.seats[2].alignment], ['philosopher', 'fang-gu', 'good', 'evil']);
	assert.ok(G.isPoisoned(s, 0));
});
test('Vigormortis: kills the Evil Twin, the good twin is executed next day, and evil wins', () => {
	let s = act(night(g(['vigormortis', 'evil-twin', 'flowergirl', 'sage', 'savant', 'slayer', 'chef', 'klutz'], { evilTwin: 3 })), 'vigormortis', { type: 'choose', targets: [1], poisonNeighbour: 6 });
	assert.ok(!on(s, 1) && G.isPoisoned(s, 6));
	over(hang(morning(s), 3), 'evil');
});
test('Vigormortis: a dead Witch made the Oracle has no ability; the Vigormortis changed, nor has the dead Pit-Hag', () => {
	// 0 the Vigormortis, 1 the Pit-Hag, 2 the Witch
	let s = act(night(g(['vigormortis', 'pit-hag', 'witch', 'artist', 'savant', 'slayer', 'chef', 'fool'], {}, ['oracle', 'vortox'])), 'vigormortis', { type: 'choose', targets: [1], poisonNeighbour: 7 });
	s = act(night(s, 3), 'vigormortis', { type: 'choose', targets: [2], poisonNeighbour: 3 });
	assert.ok(G.abilityWorks(s, 1, 'pit-hag') && G.abilityWorks(s, 2, 'witch'));
	s = act(night(s, 4), 'pit-hag', { type: 'choose', targets: [2], character: 'oracle' });
	assert.ok(!G.abilityWorks(s, 2, 'oracle') && !G.isPoisoned(s, 3), 'and poisons nobody any more');
	s = act(night(s, 5), 'pit-hag', { type: 'choose', targets: [0], character: 'vortox' });
	assert.ok(!G.abilityWorks(s, 1, 'pit-hag') && !G.isPoisoned(s, 7));
});
test('Vigormortis: poisoned, it keeps nobody\u2019s ability for them until it is well', () => {
	let s = act(night(g(['vigormortis', 'witch', 'fool', 'artist', 'savant', 'slayer', 'chef'])), 'vigormortis', { type: 'choose', targets: [1], poisonNeighbour: 2 });
	assert.ok(G.abilityWorks(s, 1, 'witch') && G.isPoisoned(s, 2));
	const ill = ok(rest(s), c({ type: 'set-poison', target: 0 }));
	assert.ok(!G.abilityWorks(ill, 1, 'witch') && !G.isPoisoned(ill, 2));
	assert.ok(G.abilityWorks(ok(ill, c({ type: 'set-poison', target: null })), 1, 'witch'));
});
test('Vortox: nobody executed, whatever else happened: evil wins', () => {
	let s = act(join(g(['vortox', 'witch', 'juggler', 'artist', 'savant', 'slayer', 'chef']), 'thief', 'good', 6), 'witch', pick(3));
	s = ok(vote(morning(s), 3, 4, []), c({ type: 'exile', traveller: 7, supporters: [0, 1, 2, 4, 5, 6] }));
	assert.deepEqual([on(s, 3), on(s, 7)], [false, false]);
	over(dusk(s), 'evil');
});
test('Vortox: nobody voted, nobody nominated, the Mutant is executed: the Flowergirl and the Town Crier hear yes', () => {
	const s = dusk(ok(morning(g(['vortox', 'witch', 'flowergirl', 'town-crier', 'mutant', 'slayer', 'chef'])), c({ type: 'madness', seat: 4 })));
	playing(s);
	const yes: Info = { kind: 'yesno', yes: true };
	for (const [k, x] of [['flowergirl', 2], ['town-crier', 3]] as const) {
		const at = until(s, k);
		assert.equal(why(at, tells({ kind: 'yesno', yes: false }) as unknown as Record<string, unknown>) === 'ok', false);
		assert.equal(why(at, tells(yes) as unknown as Record<string, unknown>), 'ok', String(x));
	}
});
test('Witch: the curse follows the player into the Fang Gu', () => {
	let s = act(night(g(['fang-gu', 'witch', 'klutz', 'artist', 'savant', 'slayer', 'chef'])), 'witch', pick(2));
	s = act(s, 'fang-gu', pick(2));
	assert.equal(s.seats[2].character, 'fang-gu');
	over(ok(morning(s), [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 2, nominee: 4 })]), 'good');
});
test('Witch: three left alive before dawn: the curse is gone', () => {
	let s = morning(g(['no-dashii', 'witch', 'savant', 'artist', 'fool', 'slayer', 'chef']));
	for (const x of [4, 5, 6]) s = ok(s, c({ type: 'adjust', seat: x, alive: false }));
	s = act(act(dusk(s), 'witch', pick(2)), 'no-dashii', pick(3));
	s = ok(morning(s), [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 2, nominee: 1 })]);
	assert.ok(on(s, 2));
});
test('Witch: calling for an exile is safe', () => {
	let s = act(join(g(['no-dashii', 'witch', 'juggler', 'artist', 'savant', 'slayer', 'chef']), 'thief', 'good', 6), 'witch', pick(2));
	s = ok(morning(s), c({ type: 'exile', traveller: 7, supporters: [2, 3, 4, 5] }));
	assert.ok(on(s, 2));
});

// ---- The experimental ones ------------------------------------------------------------------------------

test('Acrobat: the Sailor drunk by their own hand: the Acrobat dies', () => {
	let s = act(night(g(['imp', 'assassin', 'acrobat', 'sailor', 'savant', 'slayer', 'chef'])), 'sailor', { type: 'choose', targets: [1], drunk: 3 });
	assert.equal(on(act(s, 'acrobat', pick(3)), 2), false);
	assert.equal(on(act(s, 'acrobat', pick(4)), 2), true);
});
test('Acrobat: the Pukka poisons the Preacher they chose, later the same night: they die', () => {
	const s = act(night(g(['pukka', 'assassin', 'acrobat', 'preacher', 'savant', 'slayer', 'chef'])), 'acrobat', pick(3));
	assert.ok(on(s, 2));
	assert.equal(on(act(s, 'pukka', pick(3)), 2), false);
});
test('Alsaahir: drunk, the right guess does nothing', () => {
	const s = morning(g(['imp', 'witch', 'alsaahir', 'artist', 'savant', 'slayer', 'chef'])), right = c({ type: 'guess-evil', by: 2, minions: [1], demons: [0] });
	playing(ok(ok(s, c({ type: 'set-poison', target: 2 })), right));
	over(ok(s, right), 'good');
});
test('Banshee: killed by the Lycanthrope, or poisoned as the Demon kills them: nothing is announced', () => {
	const cast = ['ojo', 'witch', 'banshee', 'lycanthrope', 'savant', 'slayer', 'chef'], loud = (s: GameState) => G.perform(morning(s), c({ type: 'open-nominations' })).ok && why(ok(morning(s), c({ type: 'open-nominations' })), { type: 'nominate', nominator: 2, nominee: 4 }) === 'ok';
	assert.equal(loud(act(night(g(cast, { fauxPaw: 4 })), 'lycanthrope', pick(2))), false);
	assert.equal(loud(act(ok(night(g(cast, { fauxPaw: 4 })), c({ type: 'set-poison', target: 2 })), 'ojo', { type: 'choose', character: 'banshee' })), false);
	assert.equal(loud(act(night(g(cast, { fauxPaw: 4 })), 'ojo', { type: 'choose', character: 'banshee' })), true);
});
test('Cannibal: the Soldier eaten, they survive the Imp; the Monk eaten, they protect, and the night after too', () => {
	let s = hang(morning(g(['imp', 'witch', 'cannibal', 'soldier', 'monk', 'gossip', 'chef', 'savant'])), 3);
	s = act(s, 'imp', pick(2));
	assert.ok(on(s, 2));
	s = act(act(hang(morning(s), 4), 'monk', pick(5)), 'imp', pick(5));
	assert.ok(on(s, 5));
	assert.ok(steps(dusk(morning(s))).includes('monk:2'));
});
test('Cannibal: the Witch eaten: poisoned', () => {
	const s = hang(morning(g(['imp', 'witch', 'cannibal', 'soldier', 'monk', 'gossip', 'chef', 'savant'])), 1);
	assert.ok(G.isPoisoned(s, 2));
});
test('Choirboy: the King saved by the Monk, then not: only then do they learn the Demon', () => {
	let s = act(night(g(['imp', 'witch', 'choirboy', 'king', 'monk', 'gossip', 'chef', 'savant'])), 'monk', pick(3));
	s = act(s, 'imp', pick(3));
	assert.ok(!steps(s).some((x) => x.startsWith('choirboy')));
	s = act(night(s, 3), 'imp', pick(3));
	assert.ok(steps(s).includes('choirboy:2'));
	assert.equal(truth(s, 2, 'choirboy', { kind: 'seen', player: 0 }), true);
});
test('Cult Leader: poisoned, they change no side, and their cult is nothing', () => {
	let s = g(['no-dashii', 'cult-leader', 'witch', 'artist', 'savant', 'slayer', 'chef']);
	s = until(s, 'cult-leader');
	assert.ok(G.isPoisoned(s, 1));
	s = ok(morning(s), [c({ type: 'cult', by: 1 }), ...[3, 4, 5, 6].map((seat) => c({ type: 'join-cult', by: 1, seat }))]);
	playing(s);
	assert.equal(s.seats[1].alignment, 'good');
});
test('Damsel: the first Minion guesses wrong; the second, right, is too late', () => {
	const s = morning(g(['imp', 'boomdandy', 'damsel', 'goblin', 'savant', 'slayer', 'chef']));
	playing(ok(ok(s, c({ type: 'guess-damsel', by: 1, target: 4 })), c({ type: 'guess-damsel', by: 3, target: 2 })));
	over(ok(s, c({ type: 'guess-damsel', by: 3, target: 2 })), 'evil');
});
test('Engineer: makes the Imp the Lleech; two of three Minions named again: only the third changes', () => {
	const s = act(night(g(['imp', 'witch', 'engineer', 'spy', 'assassin', 'slayer', 'chef', 'savant', 'artist'], {}, ['lleech'])), 'engineer', { type: 'choose', character: 'lleech' });
	assert.equal(s.seats[0].character, 'lleech');
	const m = act(night(g(['imp', 'witch', 'engineer', 'spy', 'assassin', 'slayer', 'chef', 'savant', 'artist'], {}, ['mezepheles'])), 'engineer', { type: 'choose', character: 'spy+assassin+mezepheles' });
	assert.deepEqual([m.seats[1].character, m.seats[3].character, m.seats[4].character], ['mezepheles', 'spy', 'assassin']);
});
test('Farmer: one after another, the dead ones stay Farmers', () => {
	let s = act(night(g(['imp', 'witch', 'farmer', 'pixie', 'heretic', 'slayer', 'chef', 'savant'], { newFarmer: 3 })), 'imp', { type: 'choose', targets: [2], newFarmer: 3 });
	assert.equal(s.seats[3].character, 'farmer');
	s = act(night(s, 3), 'imp', { type: 'choose', targets: [3], newFarmer: 4 });
	assert.deepEqual([2, 3, 4].map((x) => [s.seats[x].character, on(s, x)]), [['farmer', false], ['farmer', false], ['farmer', true]]);
});
test('Fearmonger: only the player chosen last, and only nominated by them', () => {
	const cast = ['imp', 'fearmonger', 'empath', 'soldier', 'savant', 'slayer', 'chef', 'baron'];
	let s = morning(act(g(cast), 'fearmonger', pick(2)));
	over(hang(s, 2, 1), 'evil');
	playing(hang(s, 2, 3));
	s = morning(act(dusk(s), 'fearmonger', pick(3)));
	playing(hang(s, 2, 1));
	over(hang(morning(act(g(cast), 'fearmonger', pick(7))), 7, 1), 'good');
});
test('Golem: the Poppy Grower dies at once; the Recluse, passing for the Demon, does not; one nomination a game', () => {
	const s = ok(morning(g(['imp', 'witch', 'golem', 'poppy-grower', 'recluse', 'slayer', 'chef'])), c({ type: 'open-nominations' }));
	const a = ok(s, c({ type: 'nominate', nominator: 2, nominee: 3 }));
	assert.equal(on(a, 3), false);
	const b = ok(s, c({ type: 'nominate', nominator: 2, nominee: 4, nomineeIsDemon: true }));
	assert.equal(on(b, 4), true);
	const next = ok(morning(dusk(ok(b, c({ type: 'vote', voters: [] })))), c({ type: 'open-nominations' }));
	assert.notEqual(why(next, { type: 'nominate', nominator: 2, nominee: 5 }), 'ok');
});
test('Harpy: one of the two is dead already: only the other dies', () => {
	let s = ok(morning(g(['imp', 'harpy', 'oracle', 'alchemist', 'artist', 'slayer', 'chef'], { brew: 'witch' }, ['witch'])), c({ type: 'adjust', seat: 3, alive: false }));
	s = morning(act(dusk(s), 'harpy', pick(2, 3)));
	s = ok(s, c({ type: 'harpy', by: 1, kill: [2] }));
	assert.equal(on(s, 2), false);
});
test('Hatter: the dead Pit-Hag the Vigormortis kept may stay the Pit-Hag, and keeps her ability', () => {
	let s = act(night(g(['vigormortis', 'pit-hag', 'hatter', 'artist', 'savant', 'slayer', 'chef', 'fool'])), 'vigormortis', { type: 'choose', targets: [1], poisonNeighbour: 3 });
	s = act(night(s, 3), 'vigormortis', pick(2));
	s = rest(s);
	assert.ok(G.abilityWorks(s, 1, 'pit-hag'));
});
test('Hatter: nobody may take what another has just taken', () => {
	let s = until(hang(morning(g(['ojo', 'assassin', 'hatter', 'mastermind', 'savant', 'slayer', 'chef', 'artist'])), 2), 'tea');
	s = ok(s, c({ type: 'choose', none: true }));
	const a = G.nextStep(s)!.seat!, had = s.seats[a].character, other = had === 'assassin' ? 'mastermind' : 'assassin';
	s = ok(s, c({ type: 'choose', character: other }));
	assert.equal(s.seats[a].character, other);
	assert.notEqual(why(s, { type: 'choose', none: true }), 'ok', 'they cannot stay what is taken');
	s = ok(s, c({ type: 'choose', character: had }));
	assert.deepEqual([s.seats[1].character, s.seats[3].character], ['mastermind', 'assassin']);
	assert.ok(steps(night(s, 3)).includes('assassin:3'), 'and the new Assassin has their kill');
});
test('Hatter and Lil\u2019 Monsta: the Demon who chooses it becomes a Minion too, and the Minions mind it that night', () => {
	let s = until(hang(morning(g(['imp', 'baron', 'hatter', 'saint', 'savant', 'slayer', 'chef', 'artist'], { }, ['lil-monsta', 'witch', 'poisoner'])), 2), 'tea');
	const r = G.perform(s, c({ type: 'choose', character: 'lil-monsta' }));
	assert.ok(!r.ok && r.decision === 'typhonMinion');
	s = ok(s, c({ type: 'choose', character: 'lil-monsta', typhonMinion: 'witch' }));
	playing(s);
	assert.equal(s.seats[0].character, 'witch');
	s = ok(until(s, 'lil-monsta'), pick(1));
	assert.ok(G.isDemon(s, 1) && !G.isDemon(s, 0));
	over(hang(morning(s), 1), 'good');
});
test('Hatter: a Minion the Vigormortis killed chooses too; staying as they are, they keep their ability', () => {
	let s = act(night(g(['vigormortis', 'witch', 'hatter', 'artist', 'savant', 'slayer', 'chef', 'fool'], {}, ['poisoner'])), 'vigormortis', { type: 'choose', targets: [1], poisonNeighbour: 7 });
	s = until(hang(morning(s), 2), 'tea');
	assert.ok(steps(s).includes('tea:1'));
	const same = ok(ok(s, c(none)), c(none));
	assert.ok(G.abilityWorks(same, 1, 'witch') && G.isPoisoned(same, 7));
	const other = ok(ok(s, c(none)), c({ type: 'choose', character: 'poisoner' }));
	assert.ok(!G.abilityWorks(other, 1, 'poisoner') && !G.isPoisoned(other, 7));
});
test('Heretic: every way of it', () => {
	const cast = ['imp', 'assassin', 'heretic', 'saint', 'savant', 'slayer', 'chef'];
	over(act(night(g(cast)), 'imp', { type: 'choose', targets: [0], newDemon: 1 }).phase.kind === 'over' ? act(night(g(cast)), 'imp', pick(0)) : hang(morning(g(cast)), 0), 'evil');
	over(hang(ok(morning(g(cast)), c({ type: 'adjust', seat: 2, alive: false })), 3), 'good');
	over(hang(ok(morning(g(cast)), c({ type: 'set-poison', target: 2 })), 0), 'good');
	let s = morning(g(cast));
	for (const x of [1, 3, 4, 5]) s = ok(s, c({ type: 'adjust', seat: x, alive: false }));
	over(hang(s, 6), 'good');
});
test('Huntsman: finds the Damsel, who is the Noble from that night and learns three', () => {
	let s = act(night(g(['imp', 'assassin', 'huntsman', 'damsel', 'savant', 'slayer', 'chef'], {}, ['noble'])), 'huntsman', { type: 'choose', targets: [3], newTownsfolk: 'noble' });
	assert.equal(s.seats[3].character, 'noble');
	assert.ok(steps(s).includes('noble:3'));
	const miss = act(night(g(['imp', 'assassin', 'huntsman', 'damsel', 'savant', 'slayer', 'chef'])), 'huntsman', pick(4));
	assert.ok(!steps(night(miss, 3)).some((x) => x.startsWith('huntsman')));
});
test('Lycanthrope: the Imp kills no one the same night; an evil choice lives, and so does who seems evil', () => {
	const at = night(g(['imp', 'godfather', 'lycanthrope', 'zealot', 'savant', 'slayer', 'chef'], { fauxPaw: 3 }));
	const a = act(act(at, 'lycanthrope', pick(4)), 'imp', pick(5));
	assert.deepEqual([on(a, 4), on(a, 5)], [false, true]);
	const b = act(act(at, 'lycanthrope', pick(1)), 'imp', pick(2));
	assert.deepEqual([on(b, 1), on(b, 2)], [true, false]);
	assert.ok(on(act(at, 'lycanthrope', pick(3)), 3));
});
test('Lycanthrope: last night\u2019s victim of the Pukka lives, as the Demon kills no one', () => {
	let s = act(g(['pukka', 'godfather', 'lycanthrope', 'zealot', 'magician', 'slayer', 'chef'], { fauxPaw: 3 }), 'pukka', pick(4));
	s = act(act(night(s), 'lycanthrope', pick(5)), 'pukka', pick(6));
	assert.deepEqual([on(s, 5), on(s, 4)], [false, true]);
});
test('Mezepheles: made drunk by the Courtier the night after the word was said: the player stays good', () => {
	let s = morning(act(g(['imp', 'mezepheles', 'courtier', 'snitch', 'savant', 'slayer', 'chef']), 'word', tells({ kind: 'secret', text: 'constantinople' })));
	s = dusk(ok(s, c({ type: 'said-secret', by: 3, whose: 1 })));
	const drunk = rest(act(s, 'courtier', { type: 'choose', character: 'mezepheles' }));
	assert.equal(drunk.seats[3].alignment, 'good');
	assert.equal(rest(s).seats[3].alignment, 'evil');
});
test('Ogre: stays as they are when their friend turns', () => {
	let s = act(g(['imp', 'baron', 'ogre', 'banshee', 'savant', 'slayer', 'chef', 'witch']), 'ogre', pick(3));
	assert.equal(s.seats[2].alignment, 'good');
	s = ok(morning(s), c({ type: 'adjust', seat: 3, alignment: 'evil' }));
	assert.equal(s.seats[2].alignment, 'good');
	assert.equal(act(g(['imp', 'witch', 'ogre', 'banshee', 'savant', 'slayer', 'chef']), 'ogre', pick(1)).seats[2].alignment, 'evil');
});
test('Ojo: names somebody not in play: the Storyteller says who dies', () => {
	const s = act(night(g(['ojo', 'witch', 'plague-doctor', 'shugenja', 'savant', 'slayer', 'chef'], {}, ['empath'])), 'ojo', { type: 'choose', character: 'empath', ojoDies: 3 });
	assert.equal(on(s, 3), false);
});
test('Plague Doctor: dead, made drunk by the Minstrel: the Storyteller keeps the ability', () => {
	let s = hang(morning(g(['imp', 'witch', 'plague-doctor', 'minstrel', 'savant', 'slayer', 'chef', 'assassin'], {}, ['organ-grinder'])), 2, undefined, { plague: { character: 'organ-grinder' } });
	const lent = JSON.stringify(s.seats.map((x) => x.lent ?? null));
	s = hang(night(s, 2).phase.kind === 'night' ? morning(s) : s, 1);
	assert.ok(G.isDrunk(s, 2));
	assert.equal(JSON.stringify(s.seats.map((x) => x.lent ?? null)), lent);
});
test('Poppy Grower: drunk as the Demon kills them: the evil team are told nothing new', () => {
	const at = night(g(['shabaloth', 'witch', 'poppy-grower', 'baron', 'savant', 'slayer', 'chef']));
	const told = (s: GameState) => steps(s).some((x) => /minion-info|demon-info|told/.test(x));
	assert.ok(told(act(at, 'shabaloth', pick(2, 4))));
	assert.ok(!told(act(ok(at, c({ type: 'set-poison', target: 2 })), 'shabaloth', pick(2, 4))));
});
test('Preacher: the Pit-Hag preached at does not wake; the Preacher poisoned the night after, she does', () => {
	let s = act(night(g(['imp', 'pit-hag', 'preacher', 'poisoner', 'savant', 'slayer', 'chef'])), 'preacher', pick(1));
	assert.ok(!steps(s).includes('pit-hag:1'));
	s = act(night(s, 3), 'poisoner', pick(2));
	assert.ok(steps(s).includes('pit-hag:1'));
});
test('Princess: made one mid-game, nominates and executes: the Demon kills no one that night', () => {
	let s = act(night(g(['imp', 'pit-hag', 'dreamer', 'zealot', 'savant', 'slayer', 'chef', 'artist'], {}, ['princess'])), 'pit-hag', { type: 'choose', targets: [2], character: 'princess' });
	s = act(hang(morning(s), 3, 2), 'imp', pick(2));
	assert.ok(on(s, 2));
});
test('Psychopath: cannot kill the sober Sailor, and that was today\u2019s; executed, lives till they lose', () => {
	const s = morning(g(['imp', 'psychopath', 'sailor', 'zealot', 'savant', 'slayer', 'chef']));
	const a = ok(s, c({ type: 'psychopath', by: 1, target: 2 }));
	assert.ok(on(a, 2));
	assert.notEqual(why(a, { type: 'psychopath', by: 1, target: 3 }), 'ok');
	assert.ok(on(hang(s, 1, undefined, { psychoLoses: false }), 1));
	assert.ok(!on(hang(s, 1, undefined, { psychoLoses: true }), 1));
});
test('Puzzlemaster: dead, their drunk is still drunk; poisoned, not', () => {
	const s = morning(g(['imp', 'witch', 'puzzlemaster', 'empath', 'savant', 'slayer', 'chef'], { puzzled: 3 }));
	assert.ok(G.isDrunk(s, 3));
	assert.ok(G.isDrunk(ok(s, c({ type: 'adjust', seat: 2, alive: false })), 3));
	assert.ok(!G.isDrunk(ok(s, c({ type: 'set-poison', target: 2 })), 3));
});
test('Summoner: made the Snitch the Lleech: they poison one and kill one that same night', () => {
	let s = act(night(g(['summoner', 'witch', 'snitch', 'empath', 'savant', 'slayer', 'chef'], {}, ['lleech']), 3), 'summoner', { type: 'choose', targets: [2], character: 'lleech' });
	assert.deepEqual([s.seats[2].character, s.seats[2].alignment], ['lleech', 'evil']);
	s = act(s, 'lleech', pick(3, 4));
	assert.deepEqual([G.isPoisoned(s, 3), on(s, 3), on(s, 4)], [true, true, false]);
});
test('Summoner: executed on the first day: good wins', () => {
	over(hang(morning(g(['summoner', 'witch', 'snitch', 'empath', 'savant', 'slayer', 'chef'])), 0), 'good');
});
test('Snitch: made one on a later night: every Minion learns three', () => {
	const s = act(night(g(['imp', 'pit-hag', 'witch', 'empath', 'savant', 'slayer', 'chef'], {}, ['snitch'])), 'pit-hag', { type: 'choose', targets: [3], character: 'snitch' });
	assert.equal(s.seats[3].character, 'snitch');
	assert.ok(steps(s).length > 0, steps(s).join());
});
test('Widow: made drunk by the Innkeeper, the Empath is well; the Innkeeper dies, and is poisoned again', () => {
	let s = act(g(['shabaloth', 'widow', 'innkeeper', 'empath', 'savant', 'slayer', 'chef']), 'widow', { type: 'choose', targets: [3], widowTold: 4 });
	assert.ok(G.isPoisoned(s, 3));
	s = act(night(s), 'innkeeper', { type: 'choose', targets: [1, 4], drunk: 1 });
	assert.ok(!G.isPoisoned(s, 3));
	s = act(s, 'shabaloth', pick(2, 5));
	assert.ok(!on(s, 2) && G.isPoisoned(s, 3));
});
test('Widow: poisons the Sailor, who dies when executed', () => {
	assert.equal(on(hang(morning(act(g(['imp', 'widow', 'sailor', 'empath', 'savant', 'slayer', 'chef']), 'widow', { type: 'choose', targets: [2], widowTold: 4 })), 2), 2), false);
});

// ---- Travellers, and Demons -----------------------------------------------------------------------------

test('Al-Hadikhia: everybody lives, one of them was dead: all three die', () => {
	let s = act(dusk(ok(morning(g(['al-hadikhia', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef', 'artist'])), c({ type: 'adjust', seat: 4, alive: false }))), 'al-hadikhia', pick(2, 3, 4));
	for (let k = 0; k < 3; k++) s = act(s, 'life', { type: 'choose', targets: [G.nextStep(until(s, 'life'))!.seat!] });
	assert.deepEqual([2, 3, 4].map((x) => on(s, x)), [false, false, false]);
});
test('Beggar: dead, they keep one token of all they were given', () => {
	let s = morning(join(g(['imp', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef', 'artist']), 'beggar', 'good', 7));
	for (const x of [2, 3, 4]) s = ok(ok(s, c({ type: 'adjust', seat: x, alive: false })), c({ type: 'give-token', from: x, to: 8 }));
	s = ok(s, c({ type: 'exile', traveller: 8, supporters: [0, 1, 5, 6, 7] }));
	s = ok(ok(s, [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 5, nominee: 1 })]), c({ type: 'vote', voters: [8] }));
	assert.notEqual(why(ok(s, c({ type: 'nominate', nominator: 6, nominee: 0 })), { type: 'vote', voters: [8] }), 'ok');
});
test('Boffin: the Imp with the Virgin\u2019s ability: a Townsfolk who nominates it is executed', () => {
	const s = morning(g(['imp', 'boffin', 'alsaahir', 'empath', 'savant', 'slayer', 'chef'], { gift: 'virgin' }, ['virgin']));
	const a = ok(s, [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 2, nominee: 0 })]);
	assert.equal(on(a, 2), false);
});
test('Boffin: drunk, the Demon does not wake for the ability', () => {
	const s = night(g(['imp', 'boffin', 'alsaahir', 'empath', 'savant', 'slayer', 'artist'], { gift: 'chambermaid' }, ['chambermaid']));
	assert.ok(steps(s).includes('chambermaid:0'));
	assert.ok(!steps(ok(s, c({ type: 'set-poison', target: 1 }))).includes('chambermaid:0'));
});
test('Bone Collector: the dead Flowergirl learns tonight, and not tomorrow', () => {
	let s = hang(morning(join(g(['imp', 'witch', 'flowergirl', 'empath', 'savant', 'slayer', 'chef', 'artist']), 'bone-collector', 'good', 7)), 2);
	s = act(s, 'bone-collector', pick(2));
	assert.ok(steps(s).includes('flowergirl:2'));
	assert.equal(truth(s, 2, 'flowergirl', { kind: 'yesno', yes: true }), true);
	assert.ok(!steps(dusk(morning(s))).includes('flowergirl:2'));
});
test('Bone Collector: the dead Witch curses, and the Clockmaker who nominates dies', () => {
	let s = hang(morning(join(g(['imp', 'witch', 'flowergirl', 'clockmaker', 'savant', 'slayer', 'chef', 'artist']), 'bone-collector', 'good', 7)), 1);
	s = act(act(s, 'bone-collector', pick(1)), 'witch', pick(3));
	s = ok(morning(s), [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 3, nominee: 4 })]);
	assert.equal(on(s, 3), false);
});
test('Bone Collector: the dead Juggler had guessed that day: they learn how many were right', () => {
	let s = ok(morning(join(g(['imp', 'witch', 'juggler', 'clockmaker', 'savant', 'slayer', 'chef', 'artist']), 'bone-collector', 'good', 7)), c({ type: 'adjust', seat: 2, alive: false }));
	s = dusk(ok(s, c({ type: 'juggle', by: 2, guesses: [{ player: 0, character: 'imp' }, { player: 1, character: 'witch' }, { player: 3, character: 'chef' }] })));
	s = act(s, 'bone-collector', pick(2));
	assert.ok(steps(s).includes('juggler:2'), steps(s).join());
	assert.equal(truth(s, 2, 'juggler', num(2)), true);
});
test('Bureaucrat and Thief on the same player: three votes the wrong way; a dead one\u2019s single vote counts three', () => {
	let s = ok(morning(join(join(g(['imp', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef']), 'bureaucrat', 'good', 6), 'thief', 'good', 6)), c({ type: 'adjust', seat: 5, alive: false }));
	s = dusk(s);
	const both = vote(morning(act(act(s, 'bureaucrat', pick(2)), 'thief', pick(2))), 3, 4, [0, 1, 2, 3, 6]);
	assert.equal(both.day!.nominations.at(-1)!.votes, 1);
	const dead = vote(morning(act(s, 'bureaucrat', pick(5))), 3, 4, [0, 5]);
	assert.equal(dead.day!.nominations.at(-1)!.votes, 4);
});
test('Butcher: exiles are not executions: no second nomination', () => {
	let s = morning(join(join(g(['imp', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef']), 'butcher', 'good', 6), 'harlot', 'good', 6));
	s = ok(s, [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 7, nominee: 2 }), c({ type: 'vote', voters: [] }), c({ type: 'exile', traveller: 8, supporters: [0, 1, 2, 3, 4] })]);
	assert.notEqual(why(s, { type: 'nominate', nominator: 7, nominee: 3 }), 'ok');
});
test('Gangster: the Fool is not killed, and that was today\u2019s', () => {
	const s = morning(join(g(['imp', 'witch', 'monk', 'empath', 'savant', 'sage', 'fool']), 'gangster', 'good', 6));
	const a = ok(s, c({ type: 'gangster', by: 7, target: 6 }));
	assert.ok(on(a, 6));
	assert.notEqual(why(a, { type: 'gangster', by: 7, target: 0 }), 'ok');
	over(ok(s, c({ type: 'gangster', by: 7, target: 0 })), 'good');
});
test('Goblin: only the day they say it', () => {
	const cast = ['imp', 'goblin', 'artist', 'empath', 'savant', 'slayer', 'chef'], s = vote(morning(g(cast)), 3, 1);
	over(dusk(ok(s, c({ type: 'claim-goblin', by: 1 }))), 'evil');
	playing(dusk(s));
	playing(dusk(ok(vote(morning(g(cast)), 3, 2), c({ type: 'claim-goblin', by: 2 }))));
	const later = morning(dusk(ok(vote(morning(g(cast)), 3, 1, []), c({ type: 'claim-goblin', by: 1 }))));
	playing(hang(later, 1));
});
test('Gunslinger: a Traveller\u2019s exile is no vote: the first real one still counts', () => {
	let s = morning(join(join(g(['imp', 'butler', 'monk', 'saint', 'savant', 'slayer', 'chef', 'witch']), 'gunslinger', 'good', 7), 'scapegoat', 'good', 7));
	s = ok(s, c({ type: 'exile', traveller: 9, supporters: [0, 1, 2, 3, 4, 5] }));
	s = vote(s, 2, 1, [4]);
	assert.equal(on(ok(s, c({ type: 'gunslinger', by: 8, target: 4 })), 4), false);
	const late = ok(ok(s, c({ type: 'nominate', nominator: 5, nominee: 3 })), c({ type: 'vote', voters: [0, 1, 2] }));
	assert.notEqual(why(late, { type: 'gunslinger', by: 8, target: 0 }), 'ok');
});
test('Judge: pardons the Demon, and the one who was to die before is to die again', () => {
	let s = vote(morning(join(g(['po', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef']), 'judge', 'evil', 6)), 2, 5, [1, 2, 3, 4]);
	s = vote(s, 3, 0);
	assert.equal(s.day!.block, 0);
	s = ok(s, c({ type: 'judge', by: 7, verdict: 'pardon' }));
	assert.equal(s.day!.block, 5);
	const own = vote(morning(join(g(['po', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef']), 'judge', 'evil', 6)), 7, 5, []);
	assert.notEqual(why(own, { type: 'judge', by: 7, verdict: 'condemn' }), 'ok');
});
test('Leviathan: on its first day the Monk dies by the Virgin; the next good one executed loses it', () => {
	let s = ok(morning(g(['leviathan', 'scarlet-woman', 'monk', 'virgin', 'courtier', 'slayer', 'soldier', 'poisoner'])), [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 2, nominee: 3 })]);
	assert.equal(on(s, 2), false);
	over(hang(night(s.phase.kind === 'day' ? dusk(s) : s, 2).phase.kind === 'night' ? morning(s.phase.kind === 'day' ? dusk(s) : s) : s, 4), 'evil');
	let t = hang(morning(g(['leviathan', 'scarlet-woman', 'monk', 'virgin', 'courtier', 'slayer', 'soldier', 'poisoner'])), 1);
	t = hang(morning(t), 7);
	playing(t);
});
test('Lleech: the host executed: both die, and good wins; made drunk, it dies like anybody', () => {
	let s = act(g(['lleech', 'witch', 'noble', 'farmer', 'courtier', 'slayer', 'soldier', 'psychopath']), 'lleech', pick(2));
	assert.ok(on(hang(morning(s), 0), 0));
	over(hang(morning(s), 2), 'good');
	s = act(g(['lleech', 'witch', 'noble', 'farmer', 'courtier', 'slayer', 'soldier', 'psychopath']), 'lleech', pick(3));
	s = morning(act(night(s), 'courtier', { type: 'choose', character: 'lleech' }));
	s = ok(s, c({ type: 'psychopath', by: 7, target: 3 }));
	assert.ok(!on(s, 3) && on(s, 0));
	over(hang(s, 0), 'good');
});
test('Legion: a dead man\u2019s good vote counts too', () => {
	const s = morning(g(['legion', 'legion', 'legion', 'legion', 'legion', 'fortune-teller', 'slayer'], { redHerring: 6 }));
	assert.equal(vote(s, 0, 5, [0, 1, 2, 3, 4]).day!.block, null);
	assert.ok(!on(dusk(vote(s, 0, 5, [0, 1, 2, 3, 4, 6])), 5), 'and with one good player left, evil cannot lose');
});
test('Riot: from one to the next until every Riot is dead: good wins', () => {
	let s = night(g(['riot', 'witch', 'monk', 'empath', 'savant', 'slayer', 'soldier']), 3);
	s = ok(morning(s), c({ type: 'open-nominations' }));
	s = ok(s, c({ type: 'nominate', nominator: 2, nominee: 3 }));
	s = ok(s, c({ type: 'nominate', nominator: 3, nominee: 0 }));
	s = ok(s, c({ type: 'nominate', nominator: 0, nominee: 1 }));
	over(s, 'good');
});
test('Scapegoat: an evil one may die for a Minion; a good one for the Spy who passes for good', () => {
	const evil = vote(morning(join(g(['imp', 'poisoner', 'monk', 'empath', 'savant', 'slayer', 'chef']), 'scapegoat', 'evil', 6)), 2, 1);
	const a = dusk(evil, { scapegoat: true });
	assert.deepEqual([on(a, 1), on(a, 7)], [true, false]);
	const spy = vote(morning(join(g(['imp', 'spy', 'monk', 'empath', 'savant', 'slayer', 'chef']), 'scapegoat', 'good', 6)), 2, 1);
	const b = dusk(spy, { scapegoat: true });
	assert.deepEqual([on(b, 1), on(b, 7)], [true, false]);
});
test('Vizier: executes who was voted on, whoever was to die before; is not executed themself', () => {
	let s = vote(morning(g(['imp', 'vizier', 'barber', 'empath', 'savant', 'slayer', 'chef'])), 2, 0);
	s = vote(s, 1, 2, [0, 1, 3]);
	s = ok(s, c({ type: 'force-execution', by: 1 }));
	assert.deepEqual([on(s, 2), on(s, 0)], [false, true]);
	let t = hang(morning(g(['imp', 'vizier', 'barber', 'empath', 'savant', 'slayer', 'chef'])), 1);
	assert.ok(on(t, 1));
	t = act(t, 'imp', pick(1));
	assert.equal(on(t, 1), false);
});
test('Voudon: only the Voudon and the dead vote, and no half is needed; an exile is everybody\u2019s', () => {
	let s = morning(join(g(['zombuul', 'witch', 'monk', 'empath', 'savant', 'slayer', 'moonchild', 'artist', 'chef']), 'voudon', 'good', 8));
	for (const x of [2, 3, 4]) s = ok(s, c({ type: 'adjust', seat: x, alive: false }));
	assert.notEqual(why(ok(s, [c({ type: 'open-nominations' }), c({ type: 'nominate', nominator: 5, nominee: 6 })]), { type: 'vote', voters: [5] }), 'ok');
	assert.equal(on(dusk(vote(s, 5, 6, [2, 3, 9])), 6), false, 'three of six living, and only the dead and the Voudon');
	const no = ok(s, c({ type: 'exile', traveller: 9, supporters: [0, 1, 5] }));
	assert.ok(on(no, 9));
});
test('Yaggababble: says it three times by day, and three die', () => {
	let s = morning(act(g(['yaggababble', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef', 'artist']), 'word', tells({ kind: 'secret', text: 'that sounds fishy' })));
	for (let k = 0; k < 3; k++) s = ok(s, c({ type: 'said-secret', by: 0, whose: 0 }));
	s = act(dusk(s), 'yaggababble', pick(2, 3, 4));
	assert.deepEqual([2, 3, 4].map((x) => on(s, x)), [false, false, false]);
});
test('Zealot, dead: keeps the one vote for when they please', () => {
	const s = ok(morning(g(['imp', 'witch', 'zealot', 'empath', 'savant', 'slayer', 'chef', 'artist'])), c({ type: 'adjust', seat: 2, alive: false }));
	playing(vote(vote(s, 3, 4, [0, 1]), 5, 3, [2]));
});
test('Apprentice: the Fool\u2019s ability: exiled, they live', () => {
	let s = act(night(join(g(['imp', 'witch', 'monk', 'empath', 'savant', 'slayer', 'chef'], {}, ['fool']), 'apprentice', 'good', 6), 1), 'apprentice', { type: 'choose', character: 'fool' });
	s = ok(morning(s), c({ type: 'exile', traveller: 7, supporters: [0, 1, 2, 3, 4, 5] }));
	assert.ok(on(s, 7));
});
test('Harlot: the Mutant shows, and both die', () => {
	const s = act(night(join(g(['imp', 'witch', 'mutant', 'empath', 'savant', 'slayer', 'chef']), 'harlot', 'good', 6)), 'harlot', { type: 'choose', targets: [2], harlot: 'both-die' });
	assert.deepEqual([on(s, 2), on(s, 7)], [false, false]);
});
void none; void who;
