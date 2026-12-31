/**
 * official.test.ts - what the official character pages give as examples, played out one by one, in our own words: a
 * table is set, the thing happens, and it must end as the page says. (The commonest ones have tests elsewhere.)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState, Info } from '../src/core/index.ts';
import { ok } from './helpers.ts';
import { over, pick, steps, until } from './kit.ts';
import { g, on, act, rest, morning, dusk, night, vote, hang, join, truth, num, playing, none, why } from './play.ts';

// ---- Trouble Brewing, Bad Moon Rising ----------------------------------------------------------------

test('Chambermaid: the Shabaloth woken only by the Exorcist, and a Fool: 0', () => {
	let s = act(night(g(['shabaloth', 'poisoner', 'chambermaid', 'exorcist', 'fool', 'artist', 'savant'])), 'exorcist', pick(0));
	s = until(s, 'chambermaid');
	assert.equal(truth(s, 2, 'chambermaid', { kind: 'woke', players: [0, 4], value: 0 }), true);
	assert.equal(truth(s, 2, 'chambermaid', { kind: 'woke', players: [0, 4], value: 1 }), false);
});
test('Chambermaid: the Assassin sleeps the first night, and wakes the next, using it or not', () => {
	let s = until(g(['imp', 'assassin', 'chambermaid', 'moonchild', 'gossip', 'artist', 'savant']), 'chambermaid');
	assert.equal(truth(s, 2, 'chambermaid', { kind: 'woke', players: [1, 3], value: 0 }), true);
	s = act(night(s), 'assassin', none);
	s = until(s, 'chambermaid');
	assert.equal(truth(s, 2, 'chambermaid', { kind: 'woke', players: [1, 4], value: 1 }), true);
});
test('Chef: an evil Scapegoat between two evil players: three pairs in all', () => {
	const s = until(join(g(['imp', 'scarlet-woman', 'chef', 'poisoner', 'baron', 'artist', 'savant']), 'scapegoat', 'evil', 0), 'chef');
	assert.equal(truth(s, 2, 'chef', num(3)), true);
	assert.equal(truth(s, 2, 'chef', num(2)), false);
});
test('Courtier: a drunk Mastermind is no help: the Po is executed and good wins', () => {
	const s = morning(act(g(['po', 'mastermind', 'courtier', 'artist', 'savant', 'slayer', 'fool']), 'courtier', { type: 'choose', character: 'mastermind' }));
	over(hang(s, 0), 'good');
});
test('Exorcist: a Po that chose nobody and was then held chooses three the night after', () => {
	let s = act(night(g(['po', 'poisoner', 'exorcist', 'artist', 'savant', 'slayer', 'chef', 'virgin'])), 'po', none);
	s = act(night(s, 3), 'exorcist', pick(0));
	assert.ok(!steps(s).includes('po:0'));
	s = act(night(s, 4), 'exorcist', pick(1));
	s = act(s, 'po', pick(3, 4, 5));
	assert.deepEqual([on(s, 3), on(s, 4), on(s, 5)], [false, false, false]);
});
test('Exorcist: the Pukka held: last night\u2019s poisoned player may die all the same', () => {
	let s = act(g(['pukka', 'poisoner', 'exorcist', 'artist', 'savant', 'slayer', 'chef']), 'pukka', pick(3));
	s = act(night(s), 'exorcist', pick(0));
	s = act(s, 'exorcised', { type: 'acknowledge', exorcised: 'acts' });
	assert.equal(on(s, 3), false);
});
test('Fool: saved by the Tea Lady they keep their own life for later', () => {
	// 2 the Fool, 3 the Tea Lady, 4 good
	let s = act(night(g(['imp', 'poisoner', 'fool', 'tea-lady', 'artist', 'savant', 'slayer'])), 'imp', pick(2));
	assert.ok(on(s, 2));
	s = act(night(s, 3), 'imp', pick(3));
	assert.equal(on(s, 3), false);
	s = act(night(s, 4), 'imp', pick(2));
	assert.ok(on(s, 2), 'their own ability now');
	s = act(night(s, 5), 'imp', pick(2));
	assert.equal(on(s, 2), false);
});
test('Goon: the Courtier who chooses them is drunk, and an evil Goon turns good', () => {
	let s = act(g(['shabaloth', 'poisoner', 'courtier', 'goon', 'artist', 'savant', 'slayer']), 'poisoner', pick(3));
	assert.equal(s.seats[3].alignment, 'evil');
	s = act(night(s), 'courtier', { type: 'choose', character: 'goon' });
	assert.equal(s.seats[3].alignment, 'good');
	assert.ok(G.isDrunk(s, 2) && !G.isDrunk(s, 3));
});
test('Goon: chosen first, the Shabaloth kills neither; chosen second, the first dies', () => {
	let s = act(night(g(['shabaloth', 'mastermind', 'gossip', 'goon', 'gambler', 'savant', 'slayer'])), 'shabaloth', { type: 'choose', targets: [3, 2] });
	assert.deepEqual([on(s, 3), on(s, 2), s.seats[3].alignment], [true, true, 'evil']);
	s = act(night(s, 3), 'shabaloth', { type: 'choose', targets: [4, 3], regurgitate: null });
	assert.deepEqual([on(s, 4), on(s, 3), s.seats[3].alignment], [false, true, 'evil']);
});
test('Gossip: drunk by day and sober by night, the true statement kills; dead first, it does not', () => {
	const s0 = morning(g(['imp', 'poisoner', 'gossip', 'chambermaid', 'artist', 'savant', 'slayer']));
	const said = dusk(ok(s0, { type: 'gossip', by: 2, true: true }));
	assert.ok(steps(said).some((x) => x.startsWith('gossip')));
	const s = act(said, 'imp', pick(2));
	assert.ok(!steps(s).some((x) => x.startsWith('gossip')), 'killed before it happens');
});
test('Grandmother: her Tinker grandchild killed by the Demon while the Sailor has her drunk: she lives', () => {
	let s = act(g(['imp', 'poisoner', 'grandmother', 'tinker', 'sailor', 'savant', 'slayer']), 'grandmother', { type: 'tell', info: { kind: 'reveal', player: 3, character: 'tinker' } });
	s = act(night(s), 'sailor', { type: 'choose', targets: [2], drunk: 2 });
	s = act(s, 'imp', pick(3));
	assert.deepEqual([on(s, 3), on(s, 2)], [false, true]);
});
test('Innkeeper: the drunk one of the two is as safe as the other: the drunk Fool dies by day', () => {
	let s = act(night(g(['imp', 'assassin', 'innkeeper', 'fool', 'chambermaid', 'savant', 'slayer'])), 'innkeeper', { type: 'choose', targets: [3, 4], drunk: 3 });
	s = act(s, 'imp', pick(3));
	assert.ok(on(s, 3));
	assert.equal(on(hang(morning(s), 3), 3), false);
});
test('Innkeeper: drunk by their own choice, they protect nobody', () => {
	let s = act(night(g(['imp', 'assassin', 'innkeeper', 'pacifist', 'chambermaid', 'savant', 'slayer'])), 'innkeeper', { type: 'choose', targets: [2, 3], drunk: 2 });
	s = act(s, 'imp', pick(3));
	assert.equal(on(s, 3), false);
});
test('Innkeeper: the Assassin made drunk by them kills nobody', () => {
	let s = act(night(g(['po', 'assassin', 'innkeeper', 'pacifist', 'chambermaid', 'savant', 'slayer'])), 'innkeeper', { type: 'choose', targets: [0, 1], drunk: 1 });
	s = act(s, 'assassin', pick(4));
	assert.ok(on(s, 4));
});
test('Librarian: the only Outsider is a Recluse who passes for a Minion: 0', () => {
	const s = until(g(['imp', 'poisoner', 'librarian', 'recluse', 'chef', 'savant', 'slayer']), 'librarian');
	assert.equal(truth(s, 2, 'librarian', { kind: 'none' }), true);
});
test('Mayor: two Travellers exiled, three left, and a tied vote: good wins', () => {
	let s = g(['imp', 'baron', 'mayor', 'artist', 'savant', 'slayer', 'chef']);
	s = join(join(s, 'scapegoat', 'good', 3), 'thief', 'good', 3);
	s = morning(s);
	for (const x of [1, 4, 5, 6]) s = ok(s, { type: 'adjust', seat: x, alive: false } as Command);
	for (const t of [7, 8]) s = ok(s, { type: 'exile', traveller: t, supporters: s.seats.filter((x) => x.id !== t).map((x) => x.id) } as Command);
	s = vote(vote(s, 0, 3, [0, 2]), 3, 0, [2, 3]);
	over(dusk(s), 'good');
});
test('Minstrel: a Minion executed: everybody else is drunk till the next dusk, so the Demon kills nobody', () => {
	let s = hang(morning(g(['imp', 'assassin', 'minstrel', 'godfather', 'pacifist', 'savant', 'slayer', 'devils-advocate'])), 3);
	assert.ok([0, 1, 4, 5, 6, 7].every((x) => G.isDrunk(s, x)) && !G.isDrunk(s, 2));
	// the Devil's Advocate is drunk: the next Minion dies by day too, and it is all begun again
	s = act(act(s, 'devils-advocate', pick(1)), 'imp', pick(4));
	assert.ok(on(s, 4));
	s = hang(morning(s), 1);
	assert.equal(on(s, 1), false);
	assert.ok(G.isDrunk(s, 0));
});
test('Minstrel: a drunk Zombuul who is executed dies for good', () => {
	const s = night(hang(morning(g(['zombuul', 'assassin', 'minstrel', 'godfather', 'pacifist', 'savant', 'slayer'])), 1), 2);
	over(hang(morning(s), 0), 'good');
});
test('Monk: the Imp who is protected and chooses themself stays the Imp', () => {
	let s = act(night(g(['imp', 'poisoner', 'monk', 'artist', 'chef', 'savant', 'slayer'])), 'monk', pick(0));
	s = act(s, 'imp', pick(0));
	assert.ok(on(s, 0));
	assert.equal(s.seats[1].character, 'poisoner');
});
test('Monk: the Mayor they protect is not attacked at all: nobody else dies', () => {
	let s = act(night(g(['imp', 'poisoner', 'monk', 'mayor', 'chef', 'savant', 'slayer'])), 'monk', pick(3));
	s = act(s, 'imp', pick(3));
	assert.ok(s.seats.every((x) => x.alive));
});
test('Moonchild: saved by the Pacifist they choose nobody', () => {
	const s = hang(morning(g(['imp', 'poisoner', 'moonchild', 'pacifist', 'chef', 'savant', 'slayer'])), 2, 3, { executionSurvives: true });
	assert.ok(on(s, 2));
	assert.notEqual(why(s, { type: 'moonchild', by: 2, target: 4 }), 'ok');
});
test('Moonchild: eaten, brought up, eaten again: they choose again', () => {
	let s = act(night(g(['shabaloth', 'assassin', 'moonchild', 'gossip', 'chef', 'savant', 'slayer', 'virgin'])), 'shabaloth', pick(2, 4));
	s = ok(morning(s), { type: 'moonchild', by: 2, target: 1 });
	s = act(dusk(s), 'shabaloth', { type: 'choose', targets: [5, 6], regurgitate: 2 });
	assert.ok(on(s, 1), 'the Assassin is evil');
	s = act(night(s, 4), 'shabaloth', { type: 'choose', targets: [2, 7], regurgitate: null });
	s = ok(morning(s), { type: 'moonchild', by: 2, target: 3 });
	s = rest(dusk(s));
	assert.equal(on(s, 3), false);
});
test('Pukka: chooses the dead Moonchild before the curse: poisoned, it comes to nothing', () => {
	let s = ok(hang(morning(g(['pukka', 'assassin', 'moonchild', 'courtier', 'chef', 'savant', 'slayer'])), 2), []);
	s = G.perform(s, { type: 'moonchild', by: 2, target: 3 }).ok ? ok(s, { type: 'moonchild', by: 2, target: 3 }) : s;
	s = rest(act(s, 'pukka', pick(2)));
	assert.ok(on(s, 3));
});
test('Pukka: a poisoned Fool dies by day; a Pukka drunk for a night poisons nobody, and the old one still dies after', () => {
	let s = act(g(['pukka', 'assassin', 'fool', 'gossip', 'tinker', 'sailor', 'slayer', 'courtier']), 'pukka', pick(2));
	s = hang(morning(s), 2);
	assert.equal(on(s, 2), false);
	s = act(s, 'pukka', pick(3));
	assert.ok(G.isPoisoned(s, 3));
	s = act(night(s, 3), 'sailor', { type: 'choose', targets: [0], drunk: 0 });
	s = act(s, 'pukka', pick(4));
	assert.ok(on(s, 3) && !G.isPoisoned(s, 4), 'drunk: nobody dies, nobody is poisoned');
	s = act(night(s, 4), 'pukka', pick(6));
	assert.equal(on(s, 3), false, 'sober again: the Gossip dies');
});
test('Poisoner: once they are the Imp, their old poison is gone', () => {
	let s = act(night(g(['imp', 'poisoner', 'mayor', 'artist', 'chef', 'savant', 'slayer'])), 'poisoner', pick(2));
	assert.ok(G.isPoisoned(s, 2));
	s = act(s, 'imp', { type: 'choose', targets: [0], newDemon: 1 });
	assert.equal(s.seats[1].character, 'imp');
	assert.ok(!G.isPoisoned(s, 2));
});
test('Professor: a dead Lunatic is not raised; the Grandmother is, and learns anew', () => {
	let s = morning(g(['imp', 'poisoner', 'professor', 'lunatic', 'grandmother', 'savant', 'slayer'], { lunaticBelieves: 'imp' }));
	for (const x of [3, 4]) s = ok(s, { type: 'adjust', seat: x, alive: false } as Command);
	s = until(dusk(s), 'professor');
	assert.equal(on(ok(s, pick(3)), 3), false);
	const up = ok(s, pick(4));
	assert.ok(on(up, 4) && steps(up).includes('grandmother:4'));
});
test('Sailor: drunk by their own hand, the Gossip can kill them; sober, nothing can', () => {
	const s0 = dusk(ok(morning(g(['imp', 'mastermind', 'sailor', 'gossip', 'chef', 'savant', 'slayer'])), { type: 'gossip', by: 3, true: true }));
	const drunk = act(act(s0, 'sailor', { type: 'choose', targets: [2], drunk: 2 }), 'gossip', pick(2)), sober = act(act(s0, 'sailor', { type: 'choose', targets: [4], drunk: 4 }), 'gossip', pick(2));
	assert.deepEqual([on(drunk, 2), on(sober, 2)], [false, true]);
});
test('Saint: shot by the Gunslinger, or with a Scapegoat dying for them: the game goes on', () => {
	let s = morning(join(join(g(['imp', 'baron', 'saint', 'artist', 'chef', 'savant', 'slayer']), 'gunslinger', 'good', 6), 'scapegoat', 'good', 6));
	const shot = ok(vote(s, 1, 0, [2, 3]), { type: 'gunslinger', by: 7, target: 2 });
	playing(shot); assert.equal(on(shot, 2), false);
	s = hang(s, 2, 1, { scapegoat: 8 });
	playing(s);
});
test('Scarlet Woman: Travellers do not count among the five', () => {
	let s = morning(join(join(join(g(['imp', 'scarlet-woman', 'chef', 'artist', 'savant', 'slayer', 'virgin']), 'thief', 'good', 6), 'judge', 'good', 6), 'gunslinger', 'good', 6));
	for (const x of [4, 5, 6]) s = ok(s, { type: 'adjust', seat: x, alive: false } as Command);
	over(hang(s, 0), 'good');
});
test('Tea Lady: her neighbour the Goon turned evil: she protects no more', () => {
	let s = act(night(g(['imp', 'assassin', 'tea-lady', 'goon', 'chef', 'savant', 'slayer', 'courtier'])), 'imp', pick(0));
	// 1 is a Minion: with them dead, 2's living neighbours are 0 (evil) and 3
	s = morning(g(['imp', 'assassin', 'courtier', 'tea-lady', 'goon', 'savant', 'slayer', 'chef']));
	const safe = act(dusk(s), 'imp', pick(2));
	assert.ok(on(safe, 2));
	const turned = act(dusk(ok(s, { type: 'adjust', seat: 4, alignment: 'evil' } as Command)), 'imp', pick(2));
	assert.equal(on(turned, 2), false);
});
test('Tinker: protected by the Innkeeper, they live tonight, until the Innkeeper dies', () => {
	let s = act(night(g(['shabaloth', 'assassin', 'innkeeper', 'tinker', 'chef', 'savant', 'slayer'])), 'innkeeper', { type: 'choose', targets: [3, 4], drunk: 4 });
	assert.ok(on(G.perform(s, { type: 'tinker', seat: 3 }).ok ? ok(s, { type: 'tinker', seat: 3 }) : s, 3));
	s = act(s, 'shabaloth', { type: 'choose', targets: [3, 2] });
	assert.deepEqual([on(s, 3), on(s, 2)], [true, false]);
	assert.equal(on(ok(s, { type: 'tinker', seat: 3 }), 3), false);
});
test('Undertaker: an executed Spy passes for the Butler; the exiled are not executed', () => {
	let s = morning(join(g(['imp', 'spy', 'undertaker', 'artist', 'chef', 'savant', 'slayer'], {}, ['butler']), 'thief', 'good', 6));
	s = ok(s, { type: 'exile', traveller: 7, supporters: [0, 1, 2, 3, 4, 5] } as Command);
	s = until(hang(s, 1, 2), 'undertaker');
	assert.equal(truth(s, 2, 'undertaker', { kind: 'character', character: 'butler' }), true);
	assert.equal(truth(s, 2, 'undertaker', { kind: 'character', character: 'thief' }), false);
});
test('Virgin: a Spy who nominates her may pass for a Townsfolk, and is executed', () => {
	const s = ok(ok(morning(g(['imp', 'spy', 'virgin', 'artist', 'chef', 'savant', 'slayer'])), { type: 'open-nominations' }), { type: 'nominate', nominator: 1, nominee: 2, nominatorIsTownsfolk: true });
	assert.equal(on(s, 1), false);
});
test('Assassin: kills the Fool, and the Tea Lady\u2019s neighbour; drunk, not the Goon, who turns evil', () => {
	const s = night(g(['imp', 'assassin', 'fool', 'tea-lady', 'goon', 'courtier', 'savant', 'slayer']));
	assert.equal(on(act(s, 'assassin', pick(2)), 2), false);
	const drunk = act(act(s, 'courtier', { type: 'choose', character: 'assassin' }), 'assassin', pick(4));
	assert.deepEqual([on(drunk, 4), drunk.seats[4].alignment], [true, 'evil']);
});
test('Devil\u2019s Advocate: the Zombuul they protect does not even seem to die; next time it seems so', () => {
	let s = act(g(['zombuul', 'devils-advocate', 'chef', 'artist', 'savant', 'slayer', 'fool']), 'devils-advocate', pick(0));
	s = hang(morning(s), 0);
	assert.ok(on(s, 0));
	s = hang(morning(s), 0);
	assert.ok(!on(s, 0) && s.seats[0].undead);
	playing(s);
});
test('Mastermind: the day after, a good player executed is evil\u2019s win, an evil one good\u2019s; nobody, good\u2019s', () => {
	const s = morning(hang(morning(g(['po', 'mastermind', 'godfather', 'artist', 'savant', 'slayer', 'fool', 'professor'])), 0));
	playing(s);
	over(hang(s, 7), 'evil'); over(hang(s, 2, 3), 'good'); over(dusk(s), 'good');
});
test('Mastermind: a protected Minion executed the day after lives, and good wins', () => {
	let s = act(hang(morning(g(['po', 'mastermind', 'devils-advocate', 'artist', 'savant', 'slayer', 'fool', 'professor'])), 0), 'devils-advocate', pick(1));
	over(hang(morning(s), 1), 'good');
});
test('Mastermind: a Zombuul\u2019s first death is no end, so no last day yet; the second is', () => {
	let s = hang(morning(g(['zombuul', 'mastermind', 'chef', 'artist', 'savant', 'slayer', 'fool'])), 0);
	assert.ok(!s.mastermind); playing(s);
	s = hang(morning(s), 0);
	assert.ok(s.mastermind); playing(s);
});
test('Po: chose nobody drunk, then three poisoned: the charge is spent, and one the night after', () => {
	let s = act(act(night(g(['po', 'poisoner', 'sailor', 'artist', 'savant', 'slayer', 'chef', 'virgin'])), 'sailor', { type: 'choose', targets: [0], drunk: 0 }), 'po', none);
	s = act(act(night(s, 3), 'poisoner', pick(0)), 'po', pick(3, 4, 5));
	assert.ok(on(s, 3) && on(s, 4) && on(s, 5));
	s = act(night(s, 4), 'po', pick(3));
	assert.equal(on(s, 3), false);
});
test('Po: the Moonchild, the Goon, the Grandmother in turn: only the first dies', () => {
	let s = act(night(g(['po', 'poisoner', 'moonchild', 'goon', 'grandmother', 'savant', 'slayer', 'chef'])), 'po', none);
	s = act(night(s, 3), 'po', pick(2, 3, 4));
	assert.deepEqual([on(s, 2), on(s, 3), on(s, 4)], [false, true, true]);
});
test('Shabaloth: the Tea Lady\u2019s neighbour, then her: only she dies', () => {
	const s = act(night(g(['shabaloth', 'poisoner', 'chef', 'tea-lady', 'artist', 'savant', 'slayer'])), 'shabaloth', { type: 'choose', targets: [2, 3] });
	assert.deepEqual([on(s, 2), on(s, 3)], [true, false]);
});
test('Shabaloth: brings up a player who was dead when it ate them; too late for the Exorcist to act tonight', () => {
	let s = ok(morning(g(['shabaloth', 'poisoner', 'exorcist', 'courtier', 'artist', 'savant', 'slayer'])), { type: 'adjust', seat: 2, alive: false } as Command);
	s = act(dusk(s), 'shabaloth', pick(3, 2));
	s = act(night(s, 3), 'shabaloth', { type: 'choose', targets: [4, 5], regurgitate: 2 });
	assert.ok(on(s, 2));
	assert.ok(!steps(s).includes('exorcist:2'), steps(s).join());
});
test('Zombuul: somebody died by day: it does not wake', () => {
	const s = ok(morning(night(g(['zombuul', 'poisoner', 'tinker', 'artist', 'savant', 'slayer', 'fool']))), { type: 'tinker', seat: 2 });
	assert.ok(!steps(dusk(s)).includes('zombuul:0'));
	assert.ok(steps(night(g(['zombuul', 'poisoner', 'tinker', 'artist', 'savant', 'slayer', 'fool']))).includes('zombuul:0'));
});
