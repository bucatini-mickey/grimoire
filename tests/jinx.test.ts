/** The official jinxes between two characters that are not in a test of their own elsewhere. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import type { Command, GameState } from '../src/core/index.ts';
import { act, g, hang, morning, night, why } from './play.ts';
import { asks, pick, steps, text, until } from './kit.ts';
import { randomDeal } from '../src/core/deal.ts';
import { ok } from './helpers.ts';
const c = (x: object) => x as Command;
const words = (s: GameState, id: number) => s.news?.find((x) => x.seat === id)?.words ?? [];

test('Damsel with the Spy or the Widow: poisoned, and still so once they are gone', () => {
	for (const m of ['spy', 'widow']) {
		const s = g(['imp', m, 'damsel', 'chef', 'monk', 'artist', 'savant', 'pit-hag']);
		assert.ok(G.isPoisoned(s, 2), m);
	}
	let s = g(['imp', 'spy', 'damsel', 'chef', 'monk', 'artist', 'savant', 'pit-hag'], {}, ['witch']);
	s = until(night(s, 2), 'pit-hag');
	s = ok(s, c({ ...pick(1), character: 'witch' }));
	assert.equal(s.seats[1].character, 'witch');
	assert.ok(G.isPoisoned(s, 2), 'one has been in play');
	assert.ok(!G.isPoisoned(g(['imp', 'witch', 'damsel', 'chef', 'monk', 'artist', 'savant']), 2));
});
test('Magician with the Spy and the Widow: their token and the Demon\u2019s are out of the grimoire', () => {
	for (const m of ['spy', 'widow']) {
		const s = until(g(['imp', m, 'magician', 'chef', 'monk', 'artist', 'savant']), m), lines = V.wakeFor(s, G.nextStep(s)!, null).grimoire!.lines;
		assert.deepEqual(lines.map((l) => l.character === 'No token'), [true, false, true, false, false, false, false], m);
		assert.ok(!lines[0].evil);
	}
});
test('Magician with the Marionette: the Demon is not told which neighbour it is', () => {
	const s = until(g(['imp', 'marionette', 'magician', 'slayer', 'monk', 'artist', 'savant'], { marionetteBelieves: 'fool' }), 'demon-info'), t = text(s);
	assert.ok(!t.includes('(the Marionette)') && t.includes('one of your two neighbours'), t);
	assert.ok(text(until(g(['imp', 'marionette', 'chef', 'slayer', 'monk', 'artist', 'savant'], { marionetteBelieves: 'fool' }), 'demon-info')).includes('P1 (the Marionette)'));
});
test('Ogre with the Recluse is told they are evil; with the Spy there is no choice about it', () => {
	const s = until(g(['imp', 'spy', 'ogre', 'recluse', 'monk', 'artist', 'savant']), 'ogre');
	assert.equal(ok(s, pick(1)).seats[2].alignment, 'evil');
	asks(s, pick(3), 'ogreEvil');
	const evil = ok(s, c({ ...pick(3), ogreEvil: true })), good = ok(s, c({ ...pick(3), ogreEvil: false }));
	assert.equal(evil.seats[2].alignment, 'evil');
	assert.deepEqual(words(evil, 2), ['ogre-evil']);
	assert.deepEqual(words(good, 2), []);
});
test('Cerenovus with the Goblin: mad that they are the Goblin, but no other Minion', () => {
	const s = until(g(['imp', 'cerenovus', 'slayer', 'monk', 'artist', 'savant', 'chef'], {}, ['goblin', 'witch']), 'cerenovus');
	assert.equal(why(s, { ...pick(3), character: 'goblin' }), 'ok');
	assert.notEqual(why(s, { ...pick(3), character: 'witch' }), 'ok');
});
test('Cannibal: told of the Butler or the Zealot; shown what the Juggler guessed right', () => {
	for (const o of ['butler', 'zealot']) assert.deepEqual(words(hang(morning(g(['imp', 'witch', o, 'cannibal', 'monk', 'artist', 'savant', 'chef'])), 2), 3), ['ate-' + o]);
	assert.deepEqual(words(hang(morning(g(['imp', 'witch', 'recluse', 'cannibal', 'monk', 'artist', 'savant', 'chef'])), 2), 3), []);
	const day = morning(g(['imp', 'witch', 'juggler', 'cannibal', 'monk', 'artist', 'savant', 'chef']));
	const s = hang(ok(day, c({ type: 'juggle', by: 2, guesses: [{ player: 0, character: 'imp' }, { player: 1, character: 'chef' }] })), 2);
	assert.ok(steps(s).includes('juggler:3'), steps(s).join());
	const at = until(s, 'juggler');
	assert.ok(G.judgeInfo(at, 3, 'juggler', { kind: 'number', value: 1 }).truthful, 'one was right');
	assert.ok(!steps(hang(day, 2)).includes('juggler:3'), 'nothing was guessed');
});
test('Cannibal with the Princess: the Cannibal had them executed, and the Demon kills nobody', () => {
	const day = morning(g(['imp', 'witch', 'princess', 'cannibal', 'monk', 'artist', 'savant', 'chef']));
	assert.ok(steps(hang(day, 2, 3)).includes('princess:3'));
	assert.ok(!steps(hang(day, 2, 4)).includes('princess:3'));
});
test('Philosopher with the Bounty Hunter: a Townsfolk might turn evil', () => {
	const s = until(g(['imp', 'witch', 'philosopher', 'slayer', 'monk', 'artist', 'savant'], {}, ['bounty-hunter']), 'philosopher'), take = { type: 'choose', targets: [], character: 'bounty-hunter' };
	asks(s, take, 'turnsEvil');
	assert.equal(ok(s, c({ ...take, turnsEvil: 4 })).seats[4].alignment, 'evil');
	assert.ok(ok(s, c({ ...take, turnsEvil: null })).seats.slice(2).every((x) => x.alignment === 'good'));
});
test('Pit-Hag: the Storyteller says who the Damsel is; another Village Idiot while there are fewer than three', () => {
	let s = until(night(g(['imp', 'pit-hag', 'witch', 'chef', 'monk', 'artist', 'savant'], {}, ['damsel']), 2), 'pit-hag');
	asks(s, { ...pick(3), character: 'damsel' }, 'damselIs');
	s = ok(s, c({ ...pick(3), character: 'damsel', damselIs: 5 }));
	assert.deepEqual([s.seats[3].character, s.seats[5].character], ['chef', 'damsel']);
	s = until(night(g(['imp', 'pit-hag', 'witch', 'village-idiot', 'monk', 'artist', 'savant']), 2), 'pit-hag');
	asks(s, { ...pick(4), character: 'village-idiot' }, 'drunkIdiot');
	s = ok(s, c({ ...pick(4), character: 'village-idiot', drunkIdiot: 3 }));
	assert.deepEqual([s.seats[4].character, G.isDrunk(s, 3), G.isDrunk(s, 4)], ['village-idiot', true, false]);
});
test('Pit-Hag: somebody evil made the Goon, the Ogre, the Cult Leader or the Politician does not turn good by it', () => {
	let s = until(night(g(['imp', 'pit-hag', 'witch', 'gambler', 'monk', 'artist', 'savant'], {}, ['goon']), 2), 'pit-hag');
	s = ok(s, c({ ...pick(2), character: 'goon' }));
	assert.equal(s.seats[2].alignment, 'evil');
	s = act(night(s, 3), 'gambler', { ...pick(2), character: 'goon' });
	assert.equal(s.seats[2].alignment, 'evil', 'chosen first by somebody good, and evil still');
	assert.ok(G.isDrunk(s, 3));
});
test('The Heretic is not dealt with those the jinxes name', () => {
	for (const other of ['baron', 'godfather', 'pit-hag', 'spy', 'widow', 'lleech']) {
		const id = G.customScriptId(['heretic', 'recluse', 'saint', 'butler', 'mutant', other, other === 'lleech' ? 'witch' : 'imp', 'chef', 'monk', 'soldier', 'artist', 'savant', 'slayer', 'fool', 'tea-lady']);
		for (let k = 0; k < 40; k++) { const d = randomDeal(G.getScript(id), 10, k); assert.ok(!d.characters.includes('heretic') || !d.characters.includes(other), other); }
	}
});
test('Mastermind and Vigormortis: killed by it and with the ability kept, the Mastermind has the last day still', () => {
	let s = until(night(g(['vigormortis', 'mastermind', 'slayer', 'monk', 'artist', 'savant', 'chef', 'fool']), 2), 'vigormortis');
	s = morning(ok(s, c({ ...pick(1), poisonNeighbour: 2 })));
	assert.ok(!s.seats[1].alive);
	s = hang(s, 0);
	assert.ok(s.phase.kind !== 'over' && s.mastermind, JSON.stringify(s.phase));
});
test('Vortox and the Banshee: the town is told all the same', () => {
	const s = act(hang(morning(g(['vortox', 'witch', 'banshee', 'slayer', 'monk', 'artist', 'savant', 'fool'])), 7), 'vortox', pick(2));
	assert.ok(!s.seats[2].alive && JSON.stringify(s).includes('banshee'));
});
