/** The Mezepheles, Yaggababble, Plague Doctor, Wraith, Organ Grinder and Al-Hadikhia. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { dealable } from '../src/teller/teller.ts';
import { play } from '../tools/bots/play.ts';
import { autoNight, ok, refused } from './helpers.ts';
import { asks, dawn, dusk, execute, kit, over, page, pick, steps, tells, text, until } from './kit.ts';

const SIX = ['mezepheles', 'yaggababble', 'plague-doctor', 'wraith', 'organ-grinder', 'al-hadikhia'];
const { id, begin } = kit([...SIX, 'empath', 'butler', 'magician', 'poisoner', 'baron', 'goblin', 'evil-twin', 'marionette', 'scarlet-woman', 'mastermind', 'recluse', 'courtier', 'cannibal', 'saint', 'imp', 'ojo', 'sage', 'mayor', 'virgin']);
const banners = (s: GameState, c: Command) => { const r = G.perform(s, c); assert.ok(r.ok, r.ok ? '' : r.error); return announce(s, r.events, r.state) ?? []; };
const none: Command = { type: 'choose', none: true };
const secret = (words: string) => tells({ kind: 'secret', text: words });
const nominated = (s: GameState, by: number, who: number) => ok(s, [...(s.day?.stage === 'nominations' ? [] : [{ type: 'open-nominations' }]), { type: 'nominate', nominator: by, nominee: who }] as Command[]);

test('all six are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(id)).characters.map((c) => c.id));
	for (const c of SIX) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('MEZEPHELES: the first good player to say the word turns evil that night, once, and is told; not if the Mezepheles is dead or poisoned by then', () => {
	const s = until(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'mezepheles', 'imp']), G.WORD);
	refused(s, secret(' '), /word|phrase/i);
	const day = dawn(ok(s, secret('lantern')));
	assert.equal(G.secretOf(day, 5), 'lantern');
	refused(day, { type: 'said-secret', by: 6, whose: 5 }, /good player/);
	const said = ok(day, { type: 'said-secret', by: 0, whose: 5 });
	refused(said, { type: 'said-secret', by: 1, whose: 5 }, /already/);
	const night = dusk(said), after = until(night, 'told');
	assert.equal(after.seats[0].alignment, 'evil');
	assert.match(text(after), /evil/);
	assert.ok(!steps(dusk(dawn(night))).some((x) => x.startsWith('mezepheles')), 'once a game');
	assert.equal(dawn(execute(said, 5)).seats[0].alignment, 'good', 'the Mezepheles died first');
	const ill = dawn(ok(until(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'soldier', 'slayer', 'mezepheles', 'poisoner', 'imp'], { bluffs: ['sage', 'mayor', 'virgin'] }), G.WORD), secret('lantern')));
	assert.equal(autoNight(dusk(ok(ill, { type: 'said-secret', by: 0, whose: 8 })), { poisoner: pick(8) }).seats[0].alignment, 'good', 'poisoned that night');
});

test('YAGGABABBLE: as many may die as they said their phrase that day, or fewer; none if they never said it', () => {
	const day = dawn(ok(until(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'baron', 'yaggababble']), G.WORD), secret('the truth will out')));
	refused(day, { type: 'said-secret', by: 0, whose: 6 }, /Only the Yaggababble/);
	assert.ok(!steps(dusk(day)).some((x) => x.startsWith('yaggababble')));
	const s = until(dusk(ok(day, [{ type: 'said-secret', by: 6, whose: 6 }, { type: 'said-secret', by: 6, whose: 6 }])), 'yaggababble');
	refused(s, pick(0, 1, 2), /up to 2/);
	assert.deepEqual(ok(s, pick(0, 1)).seats.slice(0, 3).map((x) => x.alive), [false, false, true]);
	assert.ok(ok(s, pick(0)).seats[1].alive);
	assert.ok(ok(s, none).seats.every((x) => x.alive));
	assert.ok(!steps(dusk(dawn(s, { yaggababble: none }))).some((x) => x.startsWith('yaggababble')), 'a day at a time');
	assert.equal(V.wakeFor(s, G.nextStep(s)!).seat === null || !G.wakesPlayer('yaggababble'), true, 'nobody is woken');
});

test('PLAGUE DOCTOR: dying sober, the Storyteller gains a Minion ability not in play, and it works until the end', () => {
	const day = dawn(begin(['chef', 'empath', 'monk', 'artist', 'plague-doctor', 'baron', 'imp']));
	const up = ok(nominated(day, 0, 4), { type: 'vote', voters: [0, 1, 2, 3, 4] });
	asks(up, { type: 'end-day' }, 'plague');
	asks(up, { type: 'end-day', plague: { character: 'baron' } }, 'plague');
	const s = ok(up, { type: 'end-day', plague: { character: 'poisoner' } });
	assert.ok(steps(s).includes('hand-poisoner:4'));
	const ill = ok(until(s, 'hand-poisoner'), pick(1));
	assert.ok(G.isPoisoned(ill, 1));
	assert.ok(G.isPoisoned(dawn(ill), 1), 'through the day');
	assert.ok(!G.isPoisoned(dusk(dawn(ill)), 1));
	assert.equal(ill.seats[4].alignment, 'good');
	assert.ok(!V.wakeFor(until(s, 'hand-poisoner'), G.nextStep(until(s, 'hand-poisoner'))!).seat || !G.wakesPlayer('hand-poisoner'));
	// (the jinxes) A Minion gains the Goblin's ability and is told; somebody evil becomes the Evil Twin; a neighbour of the Demon the Marionette, unknowing.
	const gob = ok(up, { type: 'end-day', plague: { character: 'goblin', to: 5 } });
	assert.match(text(until(gob, 'told')), /Goblin/);
	const next = nominated(dawn(gob), 0, 5);
	over(ok(next, [{ type: 'vote', voters: [0, 1, 2, 3, 5] }, { type: 'claim-goblin', by: 5 }, { type: 'end-day' }]), 'evil');
	const twin = ok(up, { type: 'end-day', plague: { character: 'evil-twin', to: 5, twin: 0 } });
	assert.equal(twin.seats[5].character, 'evil-twin');
	const puppet = ok(up, { type: 'end-day', plague: { character: 'marionette', to: 0 } });
	assert.deepEqual([puppet.seats[0].character, puppet.seats[0].believes, puppet.seats[0].alignment], ['marionette', 'chef', 'evil']);
	assert.ok(!steps(puppet).includes('told:0'), 'they do not know');
	// Dead while poisoned: nothing.
	const sick = begin(['chef', 'empath', 'monk', 'artist', 'fool', 'plague-doctor', 'poisoner', 'imp']);
	assert.equal(execute(dawn(sick, { poisoner: pick(5) }), 5).seats[5].lent, undefined);
});

test('WRAITH: at the end of each night they learn which evil players woke, and whom they chose; found out by the Magician, the Demon must choose them', () => {
	const eve = dusk(dawn(begin(['chef', 'magician', 'monk', 'artist', 'fool', 'savant', 'soldier', 'wraith', 'poisoner', 'imp'], { bluffs: ['sage', 'mayor', 'virgin'] })));
	const s = until(ok(until(ok(until(eve, 'poisoner'), pick(2)), 'imp'), pick(3)), 'wraith');
	const seen = text(s);
	assert.match(seen, /P8/); assert.match(seen, /P9/); assert.match(seen, /P3/);
	assert.doesNotMatch(seen, /P5/);
	const day = dawn(begin(['chef', 'magician', 'monk', 'artist', 'fool', 'wraith', 'imp']));
	const wrong = ok(day, { type: 'guess-wraith', by: 1, target: 6 }), right = ok(day, { type: 'guess-wraith', by: 1, target: 5 });
	refused(right, { type: 'guess-wraith', by: 1, target: 0 }, /already/);
	assert.deepEqual(banners(day, { type: 'guess-wraith', by: 1, target: 5 })[0].lines.at(-1), banners(day, { type: 'guess-wraith', by: 1, target: 6 })[0].lines.at(-1), 'nobody hears if it was right');
	assert.equal(G.mustChoose(dusk(right)), null, 'nobody was executed');
	const due = until(execute(right, 0), 'imp');
	refused(due, pick(2), /must choose/);
	assert.equal(page(due).pick!.must, 5);
	assert.ok(!ok(due, pick(5)).seats[5].alive);
	assert.equal(G.mustChoose(until(execute(wrong, 0), 'imp')), null);
});

test('ORGAN GRINDER: votes in secret, and nobody told the count, unless they made themself drunk', () => {
	const eve = until(begin(['chef', 'butler', 'monk', 'artist', 'fool', 'organ-grinder', 'imp'], {}), 'organ-grinder');
	const dark = dawn(ok(eve, none)), light = dawn(ok(eve, pick(5)));
	assert.ok(V.publicView(dark).hush); assert.ok(!V.publicView(light).hush);
	assert.ok(!G.isDrunk(dusk(light), 5), 'only until dusk');
	const vote: Command = { type: 'vote', voters: [0, 2, 3, 4] };
	const up = nominated(dark, 0, 4), told = banners(up, vote);
	assert.doesNotMatch(JSON.stringify(told), /block|\d votes?/);
	const after = ok(up, vote);
	assert.equal(after.day!.block, 4);
	assert.equal(V.publicView(after).block, null, 'nobody sees who is on the block');
	assert.match(JSON.stringify(banners(nominated(light, 0, 4), vote)), /4 votes/);
	assert.ok(!dusk(after).seats[4].alive || after.seats[4].character === 'fool');
	// (the jinx: the Butler's hand counts for nothing without their master's)
	const m = ok(until(dark.phase.kind === 'day' ? begin(['chef', 'butler', 'monk', 'artist', 'fool', 'organ-grinder', 'imp']) : dark, 'butler'), pick(0));
	const b = nominated(dawn(m, { 'organ-grinder': none }), 0, 4);
	assert.equal(ok(b, { type: 'vote', voters: [1, 2, 3] }).day!.nominations[0].votes, 2);
	assert.equal(ok(b, { type: 'vote', voters: [0, 1, 2] }).day!.nominations[0].votes, 3);
});

test('AL-HADIKHIA: three choose to live or to die; the dead may come back; all living, all die', () => {
	const eve = until(dusk(dawn(begin(['chef', 'empath', 'monk', 'artist', 'savant', 'baron', 'al-hadikhia']))), 'al-hadikhia');
	assert.ok(ok(eve, none).seats.every((x) => x.alive));
	const s = ok(eve, pick(0, 1, 2)), say = (...xs: boolean[]) => ok(s, xs.map((yes, i) => (yes ? pick(i) : none)));
	assert.deepEqual(steps(s).slice(0, 3), ['life:0', 'life:1', 'life:2']);
	refused(s, pick(1), /alone/);
	assert.deepEqual(say(true, false, true).seats.slice(0, 3).map((x) => x.alive), [true, false, true]);
	assert.deepEqual(say(true, true, true).seats.slice(0, 3).map((x) => x.alive), [false, false, false]);
	assert.deepEqual(say(false, false, true).seats.slice(0, 3).map((x) => x.alive), [false, false, true]);
	const said = banners(autoNight(say(true, false, true)), { type: 'end-night' });
	assert.ok(said.some((b) => b.title === 'The Al-Hadikhia'));
	// The dead: chosen, and living again.
	const back = ok(until(dusk(dawn(say(true, false, true))), 'al-hadikhia'), pick(1, 2, 3));
	const again = ok(back, [pick(1), pick(2), none]);
	assert.deepEqual([1, 2, 3].map((x) => again.seats[x].alive), [true, true, false]);
	assert.equal(ok(back, [none, pick(2), none]).seats[1].alive, false, 'dead, and stays so');
	// Nobody answers for them, and the night still goes on.
	assert.equal(ok(s, [{ type: 'skip', reason: 'gone to bed' }, none, none]).seats[0].alive, true);
});

test('AL-HADIKHIA and the MASTERMIND: executed, they choose three good players once more, and it is settled by whether all would live', () => {
	const night = execute(dawn(begin(['chef', 'empath', 'monk', 'artist', 'savant', 'slayer', 'mastermind', 'al-hadikhia'])), 7);
	const s = until(night, 'al-hadikhia');
	refused(s, pick(0, 1, 6), /good players/);
	over(ok(s, [pick(0, 1, 2), pick(0), pick(1), pick(2)]), 'evil');
	over(ok(s, [pick(0, 1, 2), pick(0), none, pick(2)]), 'good');
});

test('CANNIBAL: with a new meal, what the last one\u2019s ability was doing ends', () => {
	let s = dawn(begin(['cannibal', 'courtier', 'monk', 'artist', 'savant', 'chef', 'soldier', 'slayer', 'empath', 'baron', 'imp'], { bluffs: ['sage', 'mayor', 'virgin'] }), { courtier: none });
	s = until(execute(s, 1), 'courtier');
	s = dawn(ok(s, { type: 'choose', character: 'empath' }), { imp: pick(7) });
	assert.ok(G.isDrunk(s, 8));
	assert.ok(!G.isDrunk(execute(s, 2, 0), 8), 'the Monk eaten: the Courtier\u2019s ability is gone');
});

test('whole games of bots with all six go to the end, with nothing refused', () => {
	const mix = G.customScriptId([...SIX, 'magician', 'baron', 'poisoner', 'empath', 'chef', 'monk', 'soldier', 'slayer', 'artist', 'recluse', 'saint', 'butler', 'imp']);
	for (const seed of [3, 11, 12]) { const g = play({ players: 7 + (seed % 6), seed, script: mix, scheme: 'sly', level: 'veteran' }); assert.ok(g.winner, `seed ${seed}`); assert.deepEqual(g.problems, [], `seed ${seed}`); }
});
