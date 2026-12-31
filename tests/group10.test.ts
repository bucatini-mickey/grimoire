/** The Amnesiac, whose ability the Storyteller makes up, and the Wizard, who has one wish. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState, Info, Rule } from '../src/core/index.ts';
import { publicView } from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { confirmPick, openTrail, takes, tickRole, tickSeat } from '../src/ui/wakeflow.ts';
import { dealable, turn } from '../src/teller/teller.ts';
import { powersOf, useIt } from '../src/teller/aloud.ts';
import { autoNight, ok, refused } from './helpers.ts';
import { asks, dawn as anyDawn, dusk, execute, kit, page, text, until } from './kit.ts';

const { id, begin } = kit(['amnesiac', 'wizard', 'empath', 'chef', 'soldier', 'saint', 'recluse', 'goon', 'klutz', 'poisoner', 'spy', 'imp', 'vortox', 'pit-hag', 'philosopher', 'mayor']);
const rule = (when: Rule['when'], who: Rule['who'], what: Rule['what'], how: Rule['how']): Rule => ({ when, who, what, how });
const give = (seat: number, r?: Rule): Command => ({ type: 'amnesiac-set', seat, name: 'x', text: r ? G.sayRule(r) : 'Something odd happens.', ...(r ? { rule: r } : {}) });
const says = (players: number[], text_: string): Command => ({ type: 'tell', info: { kind: 'riddle', players, text: text_ } as Info });
const T = ['amnesiac', 'empath', 'chef', 'soldier', 'saint', 'poisoner', 'imp'];
/** To the morning, the soldier the Imp's choice: nobody is lost. */
const dawn = (s: GameState) => anyDawn(s, { imp: { type: 'choose', targets: [3] } });
const NEAR = rule('night', 'neighbours', 'evil', 'count');
/** The Amnesiac's place in the night, with this ability given. */
const at = (r: Rule, cast = T) => { let s = until(begin(cast), 'amnesiac-hand'); s = ok(s, give(0, r)); return s; };

test('both are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(id)).characters.map((c) => c.id));
	for (const c of ['amnesiac', 'wizard']) { assert.ok(G.isModelled(c)); assert.ok(run.has(c)); }
	assert.ok(G.CATALOG.every((c) => G.isModelled(c.id)), 'nobody is left to build');
});

// ---- the Amnesiac -----------------------------------------------------------------------------------

test('AMNESIAC: the night waits until they have an ability; it wakes them, and says what is true', () => {
	let s = until(begin(T), 'amnesiac-hand');
	refused(s, { type: 'acknowledge' });
	s = ok(s, give(0, NEAR));
	assert.equal(G.nextStep(s)!.kind, 'amnesiac');
	refused(s, says([], '0'));
	refused(s, says([], 'Purple'));
	const wake = text(s, { kind: 'riddle', players: [], text: '1' });
	assert.match(wake, /"1"/);
	assert.doesNotMatch(wake, /neighbour|evil/i, 'they are not told what was asked');
	s = ok(s, says([], '1'));
	// Every night, for this one.
	assert.equal(G.nextStep(until(dusk(dawn(s)), 'amnesiac'))!.kind, 'amnesiac');
});
test('AMNESIAC: poisoned, they may be told anything; under the Vortox, only what is false', () => {
	const s = ok(G.emptyState(), [{ type: 'create', names: T.map((_, i) => 'P' + i), scriptId: id }, { type: 'assign', characters: T, bluffs: ['mayor', 'fool', 'monk'], allowNonstandard: true } as Command, { type: 'begin' }]);
	const sick = ok(ok(until(s, 'poisoner'), { type: 'choose', targets: [0] }), []);
	ok(ok(until(sick, 'amnesiac-hand'), give(0, NEAR)), says([], '0'));
	const v = at(NEAR, ['amnesiac', 'empath', 'chef', 'soldier', 'saint', 'spy', 'vortox']);
	refused(v, says([], '1'));
	ok(v, says([], '0'));
	// (there is always something false to say, though there is nobody to say it of)
	const none = at(rule('night', 'dead', 'evil', 'count'), ['amnesiac', 'empath', 'chef', 'soldier', 'saint', 'spy', 'vortox']);
	ok(none, says([], '1'));
});
test('AMNESIAC: an ability for once a game, or the first night, is used up; another in its place is not', () => {
	let s = ok(at(rule('once', 'one', 'evil', 'any')), says([6], 'Yes'));
	assert.ok(!G.nightSteps(dusk(dawn(s))).some((x) => x.kind === 'amnesiac'));
	s = ok(dawn(s), give(0, NEAR));
	assert.equal(G.nextStep(until(dusk(s), 'amnesiac'))!.kind, 'amnesiac');
	const p = page(at(rule('once', 'two', 'demon', 'any')));
	assert.equal(p.pick?.count, 2);
	assert.equal(p.pick?.optional, true, 'they may keep it');
});
test('AMNESIAC: one the Storyteller runs by hand does not wake them; they are shown who they are', () => {
	let s = ok(until(begin(T), 'amnesiac-hand'), [give(0), { type: 'acknowledge' }]);
	assert.ok(G.nightSteps(s).some((x) => x.kind === G.REVEAL && x.seat === 0));
	s = dawn(s);
	refused(s, { type: 'amnesiac-ask', by: 0, players: [], text: 'Yes' });
	ok(s, { type: 'amnesiac-guess', by: 0, text: 'it rains', heat: 'Cold' });
});
test('AMNESIAC: a guess a day, answered as near as it is', () => {
	const s = dawn(ok(at(NEAR), says([], '1'))), guess = (r: Rule, heat: G.Heat): Command => ({ type: 'amnesiac-guess', by: 0, text: G.sayRule(r), rule: r, heat });
	refused(s, guess(NEAR, 'Hot'));
	refused(s, guess(rule('day', 'dead', 'townsfolk', 'any'), 'Hot'));
	ok(s, guess(NEAR, 'Bingo'));
	const once = ok(s, guess(rule('night', 'neighbours', 'demon', 'count'), 'Hot'));
	refused(once, guess(NEAR, 'Bingo'));
	ok(dawn(dusk(once)), guess(NEAR, 'Bingo'));
	assert.equal(once.riddles![0].guesses!.length, 1);
	// (the same ability, however it is put together)
	assert.equal(G.heatOf(rule('once', 'one', 'evil', 'character'), rule('once', 'two', 'sick', 'character')), 'Bingo');
	assert.equal(new Set(G.ALL_RULES.map(G.sayRule)).size, G.ALL_RULES.length, 'no two of them say the same');
	assert.doesNotMatch(JSON.stringify(publicView(once)), /riddle|neighbour/i);
});
test('AMNESIAC: an ability used by day is asked for by day, once', () => {
	let s = dawn(at(rule('day', 'one', 'demon', 'any')));
	const ask = (who: number, t: string): Command => ({ type: 'amnesiac-ask', by: 0, players: [who], text: t });
	refused(s, ask(6, 'No'));
	s = ok(s, ask(6, 'Yes'));
	refused(s, ask(5, 'No'));
	ok(dawn(dusk(s)), ask(5, 'No'));
});
test('AMNESIAC: somebody else now, what was made for them is gone; a Philosopher who takes it is given one', () => {
	const cast = ['amnesiac', 'empath', 'chef', 'soldier', 'philosopher', 'pit-hag', 'imp'];
	let s = until(begin(cast), 'philosopher');
	s = ok(s, { type: 'choose', character: 'amnesiac' });
	s = ok(until(s, 'amnesiac-hand'), give(G.nextStep(until(s, 'amnesiac-hand'))!.seat!, NEAR));
	s = dawn(s);
	assert.equal(s.riddles!.length, 2);
	s = ok(until(dusk(s), 'pit-hag'), { type: 'choose', targets: [0], character: 'mayor' });
	assert.deepEqual(s.riddles!.map((x) => x.seat), [4]);
});
test('AMNESIAC: the bot Storyteller makes one, hears the guess, and answers it', () => {
	const r = G.rng(5), s0 = until(begin(T), 'amnesiac-hand'), made = turn(s0, undefined, [], 'fair', r, () => 0);
	assert.ok(made.do === 'act' && made.cmd.type === 'amnesiac-set' && made.cmd.rule);
	const s = dawn(ok(at(NEAR), says([], '1')));
	assert.ok(powersOf(s, 0, {}).some((p) => p.role === 'amnesiac' && p.mine));
	const out = useIt(s, 0, { role: 'amnesiac', guess: NEAR }, {}, 'devious', r)!;
	assert.equal(out.told!.heat, 'Bingo');
	assert.ok(!powersOf(ok(s, out.cmds), 0, {}).some((p) => p.role === 'amnesiac'));
	assert.equal(useIt(s, 0, { role: 'amnesiac', guess: { when: 'x' } as unknown as Rule }, {}, 'fair', r), null);
});

// ---- the Wizard -------------------------------------------------------------------------------------

const W = ['empath', 'chef', 'mayor', 'soldier', 'goon', 'wizard', 'imp'];
const wish = (character: string, targets: number[] = [], more: object = {}): Command => ({ type: 'choose', character, targets, wishGranted: true, wishPrice: 'none', wishClue: '', ...more } as Command);
const second = (cast = W) => until(dusk(dawn(begin(cast))), 'wizard');

test('WIZARD: the Storyteller grants it or not, names the price, and what everyone hears at dawn', () => {
	const s = second();
	asks(s, { type: 'choose', character: 'cup', targets: [0] }, 'wishGranted');
	asks(s, { type: 'choose', character: 'cup', targets: [0], wishGranted: true }, 'wishPrice');
	asks(s, { type: 'choose', character: 'cup', targets: [0], wishGranted: true, wishPrice: 'none' }, 'wishClue');
	refused(s, { type: 'choose', character: 'cup' });
	refused(s, { type: 'choose', character: 'own:' });
	const no = ok(s, { type: 'choose', character: 'cup', targets: [0], wishGranted: false });
	assert.ok(!G.isDroisoned(no, 0));
	assert.ok(!G.nightSteps(dusk(dawn(no))).some((x) => x.kind === 'wizard'), 'it was their one wish');
	const yes = ok(s, wish('cup', [0], { wishClue: 'A cup is bitter.' }));
	assert.ok(G.isDroisoned(dusk(dawn(yes)), 0), 'for the rest of the game');
	const last = autoNight(yes), day = G.perform(last, { type: 'end-night' });
	assert.ok(day.ok && JSON.stringify(announce(last, day.events, day.state)).includes('A cup is bitter.'));
});
test('WIZARD: kept for another night, it is still theirs', () => {
	const s = dusk(dawn(ok(second(), { type: 'choose', none: true })));
	assert.equal(G.nextStep(until(s, 'wizard'))!.kind, 'wizard');
});
test('WIZARD: a fever until dusk; a rope that will not hold; a death; and what they cost', () => {
	const fever = dawn(ok(second(), wish('fever')));
	assert.deepEqual([0, 1, 2, 3, 5, 6].map((x) => G.isDroisoned(fever, x)), [true, true, true, true, false, false]);
	assert.ok(!G.isDroisoned(dusk(fever), 0));
	const rope = execute(dawn(ok(second(), wish('rope'))), 6);
	assert.ok(rope.seats[6].alive);
	assert.ok(!execute(dawn(dusk(dawn(ok(second(), wish('rope'))))), 6).seats[6].alive, 'only the one day');
	assert.ok(!ok(second(), wish('doom', [0])).seats[0].alive);
	assert.ok(!ok(second(), wish('fever', [], { wishPrice: 'life' })).seats[5].alive);
	const quiet = ok(until(ok(second(), wish('fever', [], { wishPrice: 'sleep' })), 'imp'), { type: 'choose', targets: [0] });
	assert.ok(quiet.seats[0].alive);
});
test('WIZARD: poisoned, it is spent for nothing; and the Goon they name makes them drunk first', () => {
	const cast = ['empath', 'chef', 'mayor', 'soldier', 'goon', 'wizard', 'imp', 'saint', 'poisoner', 'klutz'];
	let s = ok(until(dusk(dawn(begin(cast))), 'poisoner'), { type: 'choose', targets: [5] });
	s = ok(until(s, 'wizard'), { type: 'choose', character: 'cup', targets: [0] });
	assert.ok(!G.isDroisoned(s, 0));
	assert.ok(s.spent.includes('5:wizard'));
	const g = ok(second(), wish('doom', [4]));
	assert.ok(g.seats[4].alive && g.seats[4].alignment === 'evil' && G.isDroisoned(g, 5));
});
test('WIZARD: in their own words it is the Storyteller\u2019s to carry out', () => {
	const r = G.perform(second(), wish('own:No bells tomorrow', [], { wishPrice: 'They lose their vote' }));
	assert.ok(r.ok && r.events.some((e) => e.type === 'wish-made' && e.text === 'No bells tomorrow' && e.granted && e.price === 'They lose their vote'));
});
test('WIZARD: on their phone, a wish and then as many players as it is about', () => {
	const w = page(second());
	assert.equal(w.pick!.wishes!.length, 5);
	let t = openTrail(w, 'a');
	while (t.leaves[t.at].page !== 'pick') t = { ...t, leaves: [...t.leaves, { page: 'pick', wake: w, send: 'a' }], at: t.at + 1 };
	t = tickRole(t, 'cup');
	assert.equal(takes(w, 'cup'), 1);
	assert.equal(confirmPick(t).made, false, 'whose cup?');
	t = tickSeat(tickSeat(t, 0), 1);
	assert.deepEqual(t.picks, [1]);
	assert.equal(confirmPick(t).made, true);
	assert.deepEqual(tickRole(t, 'fever').picks, []);
	assert.equal(confirmPick(tickRole(t, 'fever')).made, true);
});
