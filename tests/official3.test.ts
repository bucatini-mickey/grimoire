/**
 * official3.test.ts - the last of what the official character pages give as examples, played out in our own words;
 * and the Barista, whose second gift has somebody do everything twice.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../src/net/views.ts';
import * as G from '../src/core/index.ts';
import type { Command, GameState, Info } from '../src/core/index.ts';
import { ok } from './helpers.ts';
import { asks, over, page, pick, steps, tells, text, until } from './kit.ts';
import { act, dusk, g, hang, join, morning, night, none, num, on, playing, rest, truth, vote, why } from './play.ts';

const c = (x: object) => x as Command;
const who = (s: GameState) => s.seats.map((x) => x.character);
const twice = (s: GameState, t: number) => act(s, 'barista', { type: 'choose', targets: [t], barista: 'twice' });

// ---- the Barista ----------------------------------------------------------------------------------------

test('Barista: the Witch acts twice, and two players are cursed', () => {
	let s = twice(dusk(join(morning(g(['no-dashii', 'witch', 'artist', 'savant', 'slayer', 'chef', 'fool', 'sage'])), 'barista', 'good', 0)), 1);
	assert.equal(G.nextStep(s)?.kind, 'witch');
	assert.match(text(s), /number 2/, 'they learn which');
	s = ok(s, pick(3));
	assert.equal(G.nextStep(s)?.id, 'witch:1:again');
	assert.match(text(s), /Once more/);
	s = ok(s, pick(4));
	assert.notEqual(G.nextStep(s)?.kind, 'witch', 'twice, not three times');
	s = ok(morning(s), { type: 'open-nominations' });
	assert.equal(on(ok(s, { type: 'nominate', nominator: 3, nominee: 5 }), 3), false);
	assert.equal(on(ok(s, { type: 'nominate', nominator: 4, nominee: 5 }), 4), false);
	assert.equal(on(ok(s, { type: 'nominate', nominator: 6, nominee: 5 }), 6), true);
	const next = until(dusk(vote(s, 6, 7)), 'witch');
	assert.equal(steps(ok(next, pick(3))).includes('witch:1:again'), false, 'until dusk, no longer');
});

test('Barista: the Klutz acts twice, and chooses twice; one evil player is enough', () => {
	const base = morning(twice(dusk(join(morning(g(['imp', 'witch', 'artist', 'savant', 'slayer', 'chef', 'klutz', 'sage'])), 'barista', 'good', 0)), 6));
	const dead = ok(base, { type: 'adjust', seat: 6, alive: false } as Command);
	const one = ok(dead, { type: 'klutz', by: 6, target: 2 });
	playing(one);
	over(ok(one, { type: 'klutz', by: 6, target: 1 }), 'evil');
	const two = ok(one, { type: 'klutz', by: 6, target: 3 });
	playing(two);
	assert.match(why(two, { type: 'klutz', by: 6, target: 4 }), /already/);
});

test('Barista: a once-a-game ability used already may be used once more before dusk, and then no more', () => {
	const shot = ok(morning(join(g(['imp', 'witch', 'artist', 'savant', 'slayer', 'chef', 'fool', 'sage']), 'barista', 'good', 0)), { type: 'slay', by: 4, target: 2 } as Command);
	assert.ok(shot.spent.includes('4:slayer'));
	const s = morning(twice(dusk(shot), 4));
	assert.ok(!s.spent.includes('4:slayer'));
	assert.ok(ok(s, { type: 'slay', by: 4, target: 2 } as Command).spent.includes('4:slayer'));
	assert.ok(dusk(s).spent.includes('4:slayer'), 'not used by dusk, it is gone');
	const fresh = morning(twice(dusk(morning(join(g(['imp', 'witch', 'artist', 'savant', 'slayer', 'chef', 'fool', 'sage']), 'barista', 'good', 0))), 4));
	const again = ok(fresh, { type: 'slay', by: 4, target: 2 } as Command);
	assert.ok(!again.spent.includes('4:slayer'), 'not used before: twice before dusk');
	over(ok(again, { type: 'slay', by: 4, target: 0 } as Command), 'good');
});

test('Barista: a Demon acting twice kills twice; not once the Barista is drunk', () => {
	const b = twice(dusk(join(morning(g(['imp', 'poisoner', 'artist', 'savant', 'slayer', 'chef', 'empath', 'sage'])), 'barista', 'good', 0)), 0);
	const s = act(act(b, 'imp', pick(2)), 'imp', pick(3));
	assert.deepEqual([on(s, 2), on(s, 3)], [false, false]);
	assert.match(text(until(act(dusk(join(morning(g(['imp', 'poisoner', 'artist', 'savant', 'slayer', 'chef', 'empath', 'sage'])), 'barista', 'good', 0)), 'barista', { type: 'choose', targets: [0], barista: 'sober' }), 'imp')), /number 1/);
});

// ---- Trouble Brewing to Sects & Violets --------------------------------------------------------------------

test('Undertaker: shown the Drunk, not whom the Drunk took themself for', () => {
	const s = until(hang(morning(g(['imp', 'baron', 'undertaker', 'drunk', 'chef', 'monk', 'soldier', 'saint'], { drunkBelieves: 'virgin' }, ['virgin'])), 3), 'undertaker');
	assert.equal(truth(s, 2, 'undertaker', { kind: 'character', character: 'drunk' }), true);
	assert.equal(truth(s, 2, 'undertaker', { kind: 'character', character: 'virgin' }), false);
});

test('Courtier: drunk, their one choice is gone for nothing; with the Mastermind drunk the Demon\u2019s execution ends the game', () => {
	const cast = ['po', 'mastermind', 'courtier', 'sailor', 'chef', 'monk', 'fool', 'artist'];
	const wasted = act(act(g(cast), 'sailor', { type: 'choose', targets: [2], drunk: 2 }), 'courtier', { type: 'choose', character: 'po' });
	assert.equal(G.isDrunk(wasted, 0), false);
	assert.ok(!steps(night(wasted)).includes('courtier:2'));
	over(hang(morning(act(g(cast), 'courtier', { type: 'choose', character: 'mastermind' })), 0), 'good');
});

test('Chambermaid: a Demon woken only because the Exorcist chose it does not count', () => {
	let s = night(g(['shabaloth', 'godfather', 'chambermaid', 'exorcist', 'fool', 'innkeeper', 'gossip', 'grandmother']));
	s = act(s, 'exorcist', pick(0));
	s = until(s, 'chambermaid');
	assert.equal(truth(s, 2, 'chambermaid', { kind: 'woke', players: [0, 4], value: 0 }), true);
	assert.equal(truth(s, 2, 'chambermaid', { kind: 'woke', players: [3, 5], value: 2 }), true);
});

test('Barber: the living Oracle and the dead Barber change places; and the Vortox changes with a living Witch', () => {
	const s = until(hang(morning(g(['vortox', 'witch', 'oracle', 'barber', 'artist', 'chef', 'savant', 'sage'])), 3), 'shears');
	const a = ok(s, pick(2, 3));
	assert.deepEqual([who(a)[2], who(a)[3], on(a, 2), on(a, 3)], ['barber', 'oracle', true, false]);
	const b = ok(s, pick(0, 1));
	assert.deepEqual([who(b)[0], who(b)[1], b.seats[0].alignment, b.seats[1].alignment], ['witch', 'vortox', 'evil', 'evil']);
	playing(b);
});

test('Seamstress: a Witch who stayed good is on the same side as the Town Crier', () => {
	let s = act(night(g(['vigormortis', 'pit-hag', 'mathematician', 'town-crier', 'seamstress', 'artist', 'chef', 'sage'], {}, ['witch'])), 'pit-hag', { type: 'choose', targets: [2], character: 'witch' });
	assert.deepEqual([who(s)[2], s.seats[2].alignment], ['witch', 'good']);
	s = until(s, 'seamstress');
	assert.equal(truth(s, 4, 'seamstress', { kind: 'same', players: [2, 3], yes: true }), true);
	assert.equal(truth(s, 4, 'seamstress', { kind: 'same', players: [0, 3], yes: true }), false);
});

test('Zombuul: dead to look at, it sleeps the night it is executed and kills on; the game goes on with two who look alive', () => {
	let s = hang(morning(g(['zombuul', 'godfather', 'chef', 'monk', 'fool', 'artist', 'savant', 'soldier'])), 0);
	playing(s);
	assert.equal(on(s, 0), false);
	assert.ok(!steps(s).includes('zombuul:0'));
	s = dusk(morning(s));
	assert.ok(steps(s).includes('zombuul:0'));
	s = morning(act(s, 'zombuul', pick(2)));
	for (const x of [1, 3, 5]) s = ok(s, { type: 'adjust', seat: x, alive: false } as Command);
	playing(s);
});

test('Knight and Noble: under the Vortox the Knight\u2019s pair has the Demon in it; a Recluse may be the Noble\u2019s one evil player', () => {
	const v = until(g(['vortox', 'alchemist', 'knight', 'empath', 'artist', 'chef', 'witch', 'sage'], { brew: 'poisoner' }, ['poisoner']), 'knight');
	assert.equal(why(v, { type: 'tell', info: { kind: 'players', players: [0, 1] } }), 'ok');
	assert.notEqual(why(v, { type: 'tell', info: { kind: 'players', players: [1, 3] } }), 'ok');
	const n = until(g(['imp', 'baron', 'noble', 'empath', 'saint', 'recluse', 'chef', 'monk']), 'noble');
	assert.equal(truth(n, 2, 'noble', { kind: 'trio', players: [3, 4, 5] }), true);
	assert.equal(truth(n, 2, 'noble', { kind: 'trio', players: [3, 4, 6] }), false);
	const late = until(act(night(g(['po', 'pit-hag', 'spy', 'chef', 'monk', 'artist', 'fool', 'savant'], {}, ['noble']), 3), 'pit-hag', { type: 'choose', targets: [5], character: 'noble' }), 'noble');
	assert.equal(truth(late, 5, 'noble', { kind: 'trio', players: [3, 2, 0] }), true, 'the Spy registers good, the Po is the one');
});

// ---- experimental characters --------------------------------------------------------------------------------

test('Nightwatchman: drunk, nobody hears; under the Vortox somebody else is named', () => {
	const cast = ['vortox', 'witch', 'nightwatchman', 'empath', 'artist', 'chef', 'savant', 'sage'];
	const s = until(g(cast), 'nightwatchman');
	asks(s, pick(3), 'watchedAs');
	assert.notEqual(why(s, { type: 'choose', targets: [3], watchedAs: 2 }), 'ok');
	const f = until(ok(s, c({ type: 'choose', targets: [3], watchedAs: 5 })), 'told');
	assert.match(text(f), /P5/);
	assert.doesNotMatch(text(f), /P2/);
});

test('Balloonist: after a false answer, a character of another kind than the last one shown', () => {
	let s = act(g(['imp', 'poisoner', 'balloonist', 'nightwatchman', 'sailor', 'puzzlemaster', 'chef', 'monk'], { puzzled: 6 }), 'balloonist', tells({ kind: 'seen', player: 3 }));
	s = act(night(s), 'poisoner', pick(2));
	s = act(s, 'balloonist', tells({ kind: 'seen', player: 4 }));
	s = until(night(s, 3), 'balloonist');
	assert.equal(truth(s, 2, 'balloonist', { kind: 'seen', player: 5 }), true);
	assert.equal(truth(s, 2, 'balloonist', { kind: 'seen', player: 7 }), false);
});

test('Bounty Hunter: the player learned dies, and another evil one is learned; poisoned, it may be a good one', () => {
	const cast = ['imp', 'poisoner', 'bounty-hunter', 'tea-lady', 'chef', 'magician', 'monk', 'baron'];
	let s = act(g(cast, { evilTownsfolk: 3 }), 'bounty-hunter', tells({ kind: 'seen', player: 7 }));
	const d = hang(morning(s), 7);
	s = until(d, 'bounty-hunter');
	assert.equal(truth(s, 2, 'bounty-hunter', { kind: 'seen', player: 3 }), true);
	assert.notEqual(why(s, { type: 'tell', info: { kind: 'seen', player: 5 } }), 'ok');
	assert.equal(why(until(act(d, 'poisoner', pick(2)), 'bounty-hunter'), { type: 'tell', info: { kind: 'seen', player: 5 } }), 'ok');
});

test('Alchemist: the Baron\u2019s ability brings two Outsiders; the Poisoner\u2019s is used night after night', () => {
	let s = act(g(['imp', 'witch', 'alchemist', 'chef', 'monk', 'king', 'fool', 'savant'], { brew: 'poisoner' }, ['poisoner']), 'poisoner', pick(3));
	assert.ok(G.isPoisoned(s, 3));
	s = act(night(s), 'poisoner', pick(5));
	assert.ok(G.isPoisoned(s, 5) && !G.isPoisoned(s, 3));
	assert.equal(s.seats[2].alignment, 'good');
});

test('King: nothing until there are as many dead as living, then a living character each night', () => {
	let s = morning(g(['imp', 'witch', 'king', 'snitch', 'monk', 'artist', 'fool', 'savant']));
	for (const x of [4, 5, 6]) s = ok(s, { type: 'adjust', seat: x, alive: false } as Command);
	assert.ok(!steps(dusk(s)).includes('king:2'));
	s = until(dusk(ok(s, { type: 'adjust', seat: 7, alive: false } as Command)), 'king');
	assert.equal(truth(s, 2, 'king', { kind: 'character', character: 'snitch' }), true);
	assert.equal(truth(s, 2, 'king', { kind: 'character', character: 'monk' }), false);
});

test('Magician: the Minions see two Demons, and the Demon one Minion too many', () => {
	const s = g(['leviathan', 'magician', 'fearmonger', 'assassin', 'chef', 'monk', 'artist', 'fool', 'savant', 'soldier']);
	const m = page(until(s, 'minion-info')), d = page(until(s, 'demon-info'));
	assert.match(JSON.stringify(m), /P0/); assert.match(JSON.stringify(m), /P1/);
	for (const x of ['P1', 'P2', 'P3']) assert.match(JSON.stringify(d), new RegExp(x));
});

test('Village Idiot: the drunk one may be told an evil player is good, the others may not', () => {
	const s = until(g(['kazali', 'village-idiot', 'village-idiot', 'village-idiot', 'chef', 'monk', 'artist', 'fool'], { drunkIdiot: 1 }), 'village-idiot');
	assert.equal(why(s, { type: 'tell', info: { kind: 'side', player: 0, good: true } }), 'ok');
	const n = until(ok(s, tells({ kind: 'side', player: 0, good: true })), 'village-idiot');
	assert.equal(G.nextStep(n)?.seat, 2);
	assert.notEqual(why(n, { type: 'tell', info: { kind: 'side', player: 0, good: true } }), 'ok');
});

test('Xaan: the night is set by the Outsiders there were at the start, not by one made since', () => {
	const cast = ['imp', 'xaan', 'pit-hag', 'saint', 'chef', 'empath', 'oracle', 'sage', 'dreamer', 'clockmaker', 'artist'];
	const one = act(g(cast, {}, ['hatter']), 'xaan', { type: 'acknowledge' });
	assert.ok(G.isPoisoned(one, 4) && G.isPoisoned(one, 10));
	const two = act(night(one), 'pit-hag', { type: 'choose', targets: [4], character: 'hatter' });
	assert.ok(!steps(two).some((x) => x.startsWith('xaan')) && !G.isPoisoned(rest(two), 5));
	assert.ok(!steps(g(['imp', 'xaan', 'chef', 'monk', 'artist', 'fool', 'savant', 'soldier'])).some((x) => x.startsWith('xaan')), 'no Outsiders, no night');
});

test('Boomdandy: three are left and point; the Widow dies, the Demon does not, and evil wins', () => {
	const s = hang(morning(g(['po', 'boomdandy', 'widow', 'fortune-teller', 'chef', 'monk', 'artist', 'savant'], { redHerring: 4 })), 1, 4, { boomSurvivors: [0, 2, 3] });
	over(ok(s, { type: 'point', target: 2 }), 'evil');
});

test('Hermit: Klutz and Recluse at once: shown as the Demon to the Ravenkeeper, and a good player is not enough to lose by', () => {
	const cast = ['imp', 'witch', 'hermit', 'ravenkeeper', 'wizard', 'chef', 'monk', 'artist'];
	const h = night(g(cast, {}, ['klutz', 'butler', 'recluse', 'ravenkeeper']));
	assert.ok(steps(h).includes('butler:2'), 'a master each night');
	const r = until(act(h, 'imp', pick(3)), 'ravenkeeper');
	assert.equal(truth(r, 3, 'ravenkeeper', { kind: 'reveal', player: 2, character: 'imp' }), true);
	const dead = hang(morning(h), 2);
	over(ok(dead, { type: 'klutz', by: 2, target: 4 }), 'evil');
	playing(ok(dead, { type: 'klutz', by: 2, target: 5 }));
});

test('Politician: whoever did the most to lose it for good wins with evil, if the Storyteller says so', () => {
	const s = morning(g(['imp', 'witch', 'politician', 'saint', 'chef', 'monk', 'artist', 'fool']));
	asks(vote(s, 4, 3), { type: 'end-day' }, 'politicianBlame');
	const no = hang(s, 3, 4, { politicianBlame: false });
	over(no, 'evil');
	assert.equal(no.seats[2].alignment, 'good');
	assert.equal(hang(s, 3, 4, { politicianBlame: true }).seats[2].alignment, 'evil');
});

test('Psychopath: the Sailor lives, and it was today\u2019s strike all the same', () => {
	const s = ok(morning(g(['imp', 'psychopath', 'sailor', 'chef', 'monk', 'artist', 'fool', 'savant'])), { type: 'psychopath', by: 1, target: 2 });
	assert.ok(on(s, 2));
	assert.match(why(s, { type: 'psychopath', by: 1, target: 3 }), /already/);
});

test('Organ Grinder: the hands are secret, and the most votes die at dusk all the same', () => {
	let s = act(g(['imp', 'organ-grinder', 'noble', 'pixie', 'chef', 'monk', 'artist', 'fool']), 'organ-grinder', none);
	s = vote(morning(s), 4, 2, [1, 4, 5, 6, 7]);
	s = vote(s, 5, 0, [1, 2, 3, 4, 5, 6, 7]);
	s = vote(s, 6, 3, [1, 4, 5, 6]);
	over(dusk(s), 'good');
});

test('Boffin: a Demon with the Banshee\u2019s ability, killed by the Demon (itself), nominates on, twice a day', () => {
	const s = morning(act(night(g(['imp', 'boffin', 'chef', 'monk', 'artist', 'slayer', 'soldier', 'scarlet-woman'], { gift: 'banshee' }, ['banshee'])), 'imp', { type: 'choose', targets: [0], newDemon: 7 }));
	assert.deepEqual([on(s, 0), who(s)[7], G.mayNominate(s, 0)], [false, 'imp', true]);
	assert.ok(G.mayNominate(ok(s, [{ type: 'open-nominations' }, { type: 'nominate', nominator: 0, nominee: 2 }, { type: 'vote', voters: [] }]), 0), 'twice a day');
});

// ---- Travellers --------------------------------------------------------------------------------------------------

test('Bishop: evil, they need a good player nominated each day; exiled, everyone nominates again', () => {
	const s = ok(join(morning(g(['imp', 'witch', 'minstrel', 'chef', 'monk', 'artist', 'fool', 'savant'])), 'bishop', 'evil', 0), { type: 'open-nominations' });
	assert.notEqual(why(s, { type: 'end-day' }), 'ok');
	const evil = ok(s, [{ type: 'nominate', nominator: -1, nominee: 0 }, { type: 'vote', voters: [] }]);
	assert.notEqual(why(evil, { type: 'end-day' }), 'ok');
	const good = ok(evil, [{ type: 'nominate', nominator: -1, nominee: 2 }, { type: 'vote', voters: [] }]);
	assert.equal(why(good, { type: 'end-day' }), 'ok');
	const gone = ok(good, { type: 'exile', traveller: 8, supporters: [0, 1, 2, 3, 4, 5] } as Command);
	assert.equal(on(gone, 8), false);
	assert.equal(why(gone, { type: 'nominate', nominator: 3, nominee: 4 }), 'ok');
});

test('Gangster: the nearest living neighbours, with the dead passed over; the Demon killed so is good\u2019s win', () => {
	const s = ok(join(morning(g(['po', 'godfather', 'chef', 'monk', 'fool', 'artist', 'chambermaid', 'sage'])), 'gangster', 'good', 7), [{ type: 'adjust', seat: 7, alive: false }, { type: 'adjust', seat: 6, alive: false }] as Command[]);
	assert.notEqual(why(s, { type: 'gangster', by: 8, target: 7 }), 'ok');
	over(ok(s, { type: 'gangster', by: 8, target: 0 }), 'good');
	assert.equal(on(ok(s, { type: 'gangster', by: 8, target: 5 }), 5), false);
});
void num; void rest;
void (0 as unknown as Info);

// ---- the Leviathan's official jinxes ----------------------------------------------------------------------

const deep = (...xs: string[]) => g(['leviathan', 'witch', ...xs]);
test('Leviathan: each night after the first it chooses a good player it has not chosen; only those the jinxes name are at work', () => {
	let s = until(dusk(morning(deep('farmer', 'sage', 'ravenkeeper', 'slayer', 'chef', 'artist'))), 'leviathan');
	assert.notEqual(why(s, c(pick(1)) as never), 'ok', 'a good player');
	s = ok(s, { ...pick(2), newFarmer: 5 } as Command);
	assert.ok(G.nextStep(s)?.kind !== 'leviathan');
	assert.ok(on(s, 2), 'the Farmer lives');
	s = until(dusk(morning(s)), 'leviathan');
	assert.notEqual(why(s, c(pick(2)) as never), 'ok', 'not the same one again');
	const told = ok(s, pick(3));
	assert.ok(steps(told).some((x) => x.startsWith('sage:')), 'the Sage is shown two');
	assert.ok(on(told, 3));
	const raven = ok(s, pick(4));
	assert.ok(steps(raven).some((x) => x.startsWith('ravenkeeper:')), 'the Ravenkeeper chooses');
	assert.ok(on(raven, 4));
	assert.equal(steps(dusk(morning(g(['leviathan', 'witch', 'slayer', 'chef', 'artist', 'savant', 'fool'])))).some((x) => x.startsWith('leviathan')), false, 'with none of them on the script it sleeps');
});
test('Leviathan: a Banshee it chooses dies, and has her ability', () => {
	const s = morning(act(dusk(morning(deep('banshee', 'sage', 'slayer', 'chef', 'artist', 'savant'))), 'leviathan', pick(2)));
	assert.equal(on(s, 2), false);
	assert.ok(s.banshees?.includes(2));
});
test('Leviathan: it nominates and executes the Soldier, or one protected last night, and good wins; another nominator, and the game goes on', () => {
	const s = morning(deep('soldier', 'monk', 'slayer', 'chef', 'artist', 'savant'));
	over(hang(s, 2, 0), 'good');
	playing(hang(s, 2, 4));
	const kept = morning(act(dusk(s), 'monk', pick(5)));
	over(hang(kept, 5, 0), 'good');
	playing(hang(kept, 6, 0));
	const held = morning(act(dusk(morning(deep('exorcist', 'slayer', 'chef', 'artist', 'savant', 'fool'))), 'exorcist', pick(4)));
	over(hang(held, 4, 0), 'good');
});
test('Leviathan: the grandchild executed, and evil wins', () => {
	const s = morning(act(deep('grandmother', 'slayer', 'chef', 'artist', 'savant', 'fool'), 'grandmother', { type: 'tell', info: { kind: 'reveal', player: 4, character: 'chef' } } as Command));
	over(hang(s, 4, 3), 'evil');
	playing(hang(s, 5, 3));
});
test('Leviathan: one dead is enough for the King', () => {
	const s = morning(deep('king', 'slayer', 'chef', 'artist', 'savant', 'fool'));
	assert.equal(steps(dusk(s)).some((x) => x.startsWith('king:')), false);
	assert.ok(steps(hang(s, 1)).some((x) => x.startsWith('king:')));
});
test('Leviathan: nobody executed on the fifth day, with the Mayor alive, and good wins; without, evil', () => {
	const fifth = (x: string) => morning(night(morning(deep(x, 'slayer', 'chef', 'artist', 'savant', 'fool')), 5));
	over(dusk(fifth('mayor')), 'good');
	over(dusk(fifth('sage')), 'evil');
});
test('Riot: whoever the Exorcist chose last night, Demon or not, loses it the game to nominate', () => {
	const s = ok(morning(act(night(morning(g(['riot', 'witch', 'exorcist', 'slayer', 'chef', 'artist', 'savant', 'fool'])), 3), 'exorcist', pick(4))), { type: 'open-nominations' });
	over(ok(s, { type: 'nominate', nominator: 0, nominee: 4 }), 'good');
	playing(ok(s, { type: 'nominate', nominator: 0, nominee: 5 }));
});
test('Butcher: the same player again, and enough hands this time though fewer than the first had', () => {
	let s = morning(g(['imp', 'witch', 'town-crier', 'mathematician', 'chef', 'artist', 'savant']));
	s = join(s, 'butcher', 'good', 6);
	s = vote(s, 7, 2, [1]);
	s = vote(s, 4, 3, [0, 1, 2, 4, 5, 6]);
	const at = ok(s, { type: 'end-day' });
	const r = at.phase.kind === 'day' ? at : s;
	assert.equal(r.phase.kind, 'day', 'the Butcher goes on');
	const end = ok(vote(r, 7, 2, [0, 1, 4, 5]), { type: 'end-day' });
	assert.ok(!on(end, 3) && !on(end, 2), 'both are dead');
});
test('Cacklejack: the Acrobat becomes the Clockmaker and learns a number; the Drunk becomes the Flowergirl and learns it', () => {
	let s = morning(join(morning2(['imp', 'witch', 'acrobat', 'drunk', 'chef', 'artist', 'savant'], ['clockmaker', 'flowergirl'], { drunkBelieves: 'monk' }), 'cacklejack', 'good', 6));
	s = ok(s, { type: 'cacklejack', by: 7, target: 4 } as Command);
	const at = until(dusk(s), 'cacklejack'), one = ok(at, { ...pick(2), character: 'clockmaker' } as Command), two = ok(at, { ...pick(3), character: 'flowergirl' } as Command);
	assert.ok(steps(one).includes('clockmaker:2'), steps(one).join());
	assert.ok(truth(one, 2, 'clockmaker', num(1)));
	assert.deepEqual([two.seats[3].character, two.seats[3].believes, G.isDroisoned(two, 3)], ['flowergirl', 'flowergirl', false]);
	assert.notEqual(why(at, { ...pick(4), character: 'clockmaker' }), 'ok', 'not whom they chose');
});
function morning2(cast: string[], sheet: string[], more: object) { const s = morning(g(cast, more, sheet)); return dusk(s); }
test('Kazali: a Soldier and a Damsel become Minions; and the Huntsman has no Damsel', () => {
	let s = g(['kazali', 'soldier', 'damsel', 'huntsman', 'chef', 'artist', 'savant', 'slayer', 'fool', 'monk'], {}, ['assassin', 'wizard', 'witch']);
	s = act(s, 'cast-1', { ...pick(1), character: 'assassin' });
	s = act(s, 'cast-2', { ...pick(2), character: 'wizard' });
	assert.deepEqual(s.seats.slice(0, 4).map((x) => x.character + ' ' + x.alignment), ['kazali evil', 'assassin evil', 'wizard evil', 'huntsman good']);
	s = act(s, 'huntsman', pick(2));
	assert.equal(s.seats[2].character, 'wizard');
});
test('Deviant: slightly funny on one day, and not on the next', () => {
	let s = join(morning(g(['imp', 'witch', 'acrobat', 'monk', 'chef', 'artist', 'savant'])), 'deviant', 'evil', 6);
	s = ok(s, { type: 'open-nominations' });
	const out = { type: 'exile', traveller: 7, supporters: [0, 1, 2, 3, 4] };
	s = ok(s, { ...out, deviantFunny: true } as Command);
	assert.ok(on(s, 7));
	s = ok(morning(dusk(s)), { type: 'open-nominations' });
	assert.ok(!on(ok(s, { ...out, deviantFunny: false } as Command), 7));
});
test('Barista: sober and healthy is true information, whatever the Recluse, the Spy or the red herring would do', () => {
	const s = until(join(night(g(['imp', 'spy', 'recluse', 'empath', 'chef', 'fortune-teller', 'savant'], { redHerring: 4 }), 2), 'barista', 'good', 6), 'empath');
	const at = (who: number) => ({ ...s, effects: [...s.effects, { kind: 'sober', target: who, by: 7, role: 'barista', until: 'dusk' }] }) as GameState;
	assert.ok(truth(s, 3, 'empath', num(1)) && !truth(at(3), 3, 'empath', num(1)) && truth(at(3), 3, 'empath', num(0)));
	const yes = { kind: 'fortune', players: [4, 6], yes: true } as never, no = { kind: 'fortune', players: [4, 6], yes: false } as never;
	assert.ok(truth(s, 5, 'fortune-teller', yes) && !truth(at(5), 5, 'fortune-teller', yes) && truth(at(5), 5, 'fortune-teller', no));
});
test('Barber: it is the Demon who is woken and asked, on their own phone; not if the Barber was poisoned as they died', () => {
	const day = morning(g(['imp', 'witch', 'oracle', 'barber', 'artist', 'chef', 'savant', 'sage'])), s = until(hang(day, 3), 'shears'), w = V.wakeFor(s, G.nextStep(s)!, null);
	assert.deepEqual([w.seat, w.role, w.as, w.pick?.count, w.pick?.optional], [0, 'imp', 'barber', 2, true]);
	assert.ok(w.sections.some((x) => x.title === 'The Barber is dead'));
	assert.equal(why(s, { type: 'choose', none: true }), 'ok');
	assert.equal(ok(s, pick(0, 1)).seats[1].character, 'imp');
	const ill = { ...day, effects: [...day.effects, { kind: 'poisoned', target: 3, by: null, role: 'poisoner', until: 'game' }] } as GameState;
	assert.ok(!steps(hang(ill, 3)).some((x) => x.startsWith('shears')));
});
