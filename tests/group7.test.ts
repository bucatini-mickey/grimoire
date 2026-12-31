/** The Hatter, Engineer, Summoner, Kazali and Lord of Typhon: who somebody is to be. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { dealable, offered, turn } from '../src/teller/teller.ts';
import { confirmPick, openTrail, tickRole, tickSeat, turnOn } from '../src/ui/wakeflow.ts';
import { play } from '../tools/bots/play.ts';
import { ok, refused } from './helpers.ts';
import { asks, dawn, dusk, execute, kit, over, page, pick, steps, text, until } from './kit.ts';

const FIVE = ['hatter', 'engineer', 'summoner', 'kazali', 'lord-of-typhon'];
const { id, begin } = kit([...FIVE, 'empath', 'clockmaker', 'butler', 'poisoner', 'baron', 'goblin', 'spy', 'witch', 'evil-twin', 'marionette', 'scarlet-woman', 'preacher', 'courtier', 'poppy-grower', 'bounty-hunter', 'lunatic', 'saint', 'imp', 'pukka', 'zombuul', 'no-dashii', 'pit-hag']);
const none: Command = { type: 'choose', none: true };
const names = (character: string, ...targets: number[]): Command => ({ type: 'choose', ...(targets.length ? { targets } : {}), character });
/** The wake as a bot Storyteller sends it: with the characters to choose from. */
const asked = (s: GameState) => { const x = G.nextStep(s)!; return V.wakeFor(s, x, null, offered(s, x.kind)); };
const who = (s: GameState) => s.seats.map((x) => x.character);

test('all five are in the rules, and the bot Storyteller can run them', () => {
	const run = new Set(dealable(G.getScript(id)).characters.map((c) => c.id));
	for (const c of FIVE) { assert.ok(G.isModelled(c), c); assert.ok(run.has(c), c); }
});

test('SETUP: every random deal with each of them is one the engine takes, at every table size', () => {
	const script = G.getScript(id), met = new Set<string>();
	for (let n = 5; n <= 15; n++) for (let seed = 1; seed <= 60; seed++) {
		const deal = G.randomDeal(script, n, seed * 31 + n);
		const s = ok(G.emptyState(), [{ type: 'create', names: deal.characters.map((_, i) => 'P' + i), scriptId: id }, deal]);
		for (const c of FIVE) if (who(s).includes(c)) met.add(c);
		const minions = s.seats.filter((x) => G.teamOf(s, x.character) === 'minion').length, base = G.baseComposition(n).minion;
		if (who(s).includes('kazali')) assert.equal(minions, 0);
		if (who(s).includes('lord-of-typhon')) { assert.equal(minions, base + 1); const at = who(s).indexOf('lord-of-typhon'); for (const d of [1, n - 1]) assert.equal(G.teamOf(s, who(s)[(at + d) % n]), 'minion'); }
		if (who(s).includes('summoner')) assert.ok(!s.seats.some((x) => G.teamOf(s, x.character) === 'demon'));
	}
	assert.equal(met.size, 5);
});

test('KAZALI: chooses which players are which Minions on the first night; they turn evil and are told who they were dealt', () => {
	const s = begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'soldier', 'slayer', 'butler', 'kazali'], { bluffs: ['clockmaker', 'bounty-hunter', 'poppy-grower'] });
	assert.deepEqual(steps(s).slice(0, 2), ['cast-1:9', 'cast-2:9']);
	refused(s, names('poisoner', 9), /another player/);
	refused(s, names('imp', 0), /Minion nobody is/);
	refused(s, pick(0), /character/);
	const one = ok(s, names('poisoner', 0));
	refused(one, names('witch', 0), /not a Minion yet/);
	refused(one, names('poisoner', 1), /nobody is/);
	refused(one, names('marionette', 4), /beside the Demon/);
	const two = ok(one, names('marionette', 8));
	assert.deepEqual([two.seats[0].character, two.seats[0].alignment, two.seats[8].character, two.seats[8].believes, two.seats[8].alignment], ['poisoner', 'evil', 'marionette', 'butler', 'evil']);
	assert.match(text(until(two, 'poisoner')), /Chef/);
	const day = dawn(two);
	assert.equal(day.night, null);
	assert.ok(!steps(dusk(day)).some((x) => x.startsWith('cast')), 'the first night only');
	const kill = until(dusk(day), 'kazali');
	assert.ok(!ok(kill, pick(3)).seats[3].alive);
	refused(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'poisoner', 'kazali']), { type: 'end-night' });
});

test('KAZALI: a Lunatic made the Marionette thinks they are somebody good; a Bounty Hunter made a Minion leaves no evil Townsfolk', () => {
	const s = begin(['chef', 'empath', 'monk', 'artist', 'fool', 'lunatic', 'kazali'], { lunaticBelieves: 'kazali' });
	asks(s, names('marionette', 5), 'believes:5:marionette');
	assert.equal(ok(s, { ...names('marionette', 5), beliefs: { 5: 'savant' } } as Command).seats[5].believes, 'savant');
	const b = begin(['bounty-hunter', 'empath', 'monk', 'artist', 'fool', 'savant', 'kazali'], { evilTownsfolk: 1 });
	assert.equal(b.seats[1].alignment, 'evil');
	assert.equal(ok(b, names('witch', 0)).seats[1].alignment, 'good');
});

test('SUMMONER: no Demon, three bluffs, and on the third night whoever they choose becomes an evil Demon that acts at once', () => {
	const s = begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'baron', 'summoner', 'butler', 'saint'], { bluffs: ['soldier', 'slayer', 'tea-lady'] });
	const told = until(s, 'summoner-info');
	assert.match(text(told), /Soldier/);
	assert.match(text(until(s, 'minion-info')), /no Demon yet/i);
	const three = until(dusk(dawn(dusk(dawn(s)))), 'summoner');
	assert.equal(three.phase.kind === 'night' && three.phase.n, 3);
	refused(three, none, /must choose/);
	refused(three, names('poisoner', 0), /Demon that nobody is/);
	const made = ok(three, names('imp', 0));
	assert.deepEqual([made.seats[0].character, made.seats[0].alignment, made.seats[0].alive], ['imp', 'evil', true]);
	const news = until(made, 'new-demon');
	assert.match(text(news), /Summoner chose you/);
	assert.ok(!ok(until(news, 'imp'), pick(1)).seats[1].alive, 'and kills that night');
	assert.equal(made.phase.kind, 'night');
	over(execute(dawn(made), 0, 2), 'good');
});

test('SUMMONER: dead before the third night, or drunk on it, there is no Demon and good wins; two alive and evil wins', () => {
	const s = dawn(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner']));
	over(execute(s, 6), 'good');
	const p = begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner', 'tea-lady', 'poisoner', 'butler'], { bluffs: ['clockmaker', 'bounty-hunter', 'poppy-grower'] });
	let t = dusk(dawn(dusk(dawn(p, { poisoner: pick(0) })), { poisoner: pick(0) }));
	t = until(ok(until(t, 'poisoner'), pick(6)), 'summoner');
	over(ok(t, names('imp', 0)), 'good');
});

test('SUMMONER: the jinxes (the Pukka early; the Poppy Grower; the Preacher; the Lord of Typhon; the Clockmaker; a dead Zombuul)', () => {
	const two = until(dusk(dawn(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner']))), 'summoner');
	refused(two, names('imp', 0), /Pukka/);
	assert.equal(ok(two, names('pukka', 0)).seats[0].character, 'pukka');
	assert.ok(steps(dusk(dawn(ok(two, none)))).includes('summoner:6'), 'or wait');
	const poppy = until(dusk(dawn(dusk(dawn(begin(['poppy-grower', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner']))))), 'summoner');
	assert.equal(asked(poppy).pick!.count, 0);
	asks(poppy, names('imp'), 'summonWho');
	assert.equal(ok(poppy, { ...names('imp'), summonWho: 3 } as Command).seats[3].character, 'imp');
	const preached = dusk(dawn(dusk(dawn(begin(['preacher', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner']), { preacher: pick(6) })), { preacher: pick(6) }));
	assert.ok(steps(ok(until(preached, 'preacher'), pick(6))).includes('hand-summoner:6'));
	assert.ok(!steps(ok(until(preached, 'preacher'), pick(6))).includes('summoner:6'));
	const lord = until(dusk(dawn(dusk(dawn(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner']))))), 'summoner');
	refused(lord, names('lord-of-typhon', 3), /beside a Minion/);
	asks(lord, names('lord-of-typhon', 0), 'typhonMinion');
	const typhon = ok(lord, { ...names('lord-of-typhon', 0), typhonMinion: 'witch' } as Command);
	assert.deepEqual([typhon.seats[1].character, typhon.seats[1].alignment], ['witch', 'evil']);
	const clock = until(begin(['clockmaker', 'empath', 'monk', 'artist', 'fool', 'savant', 'baron', 'summoner', 'butler', 'saint']), 'clockmaker');
	ok(clock, { type: 'tell', info: { kind: 'number', value: 1 } });
	refused(clock, { type: 'tell', info: { kind: 'number', value: 3 } });
	const body = until(dusk(dawn(execute(dawn(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner', 'tea-lady'], { bluffs: ['clockmaker', 'bounty-hunter', 'poppy-grower'] })), 0))), 'summoner');
	const zom = ok(body, names('zombuul', 0));
	assert.ok(zom.phase.kind !== 'over' && !zom.seats[0].alive && zom.seats[0].undead);
});

test('ENGINEER: once a game, the Demon there is, or all the Minions there are; the players stay as they are', () => {
	const s = until(begin(['engineer', 'empath', 'monk', 'artist', 'fool', 'savant', 'baron', 'witch', 'saint', 'imp']), 'engineer');
	refused(s, names('spy'), /2 Minions/);
	refused(s, names('spy+imp'), /one Demon, or/);
	refused(s, names('chef'), /one Demon, or/);
	const d = ok(s, names('no-dashii'));
	assert.deepEqual([d.seats[9].character, d.seats[9].alignment, d.seats[6].character], ['no-dashii', 'evil', 'baron']);
	assert.ok(!steps(dusk(dawn(d))).some((x) => x.startsWith('engineer')), 'once a game');
	const m = ok(s, names('witch+spy'));
	assert.deepEqual([m.seats[6].character, m.seats[7].character], ['spy', 'witch']);
	asks(s, names('spy+poisoner'), 'engineered');
	assert.deepEqual(who(ok(s, { ...names('spy+poisoner'), engineered: { 6: 'poisoner', 7: 'spy' } } as Command)).slice(6, 8), ['poisoner', 'spy']);
	assert.deepEqual(who(ok(s, names('imp'))), who(s), 'in play already: spent, and nothing changes');
	assert.ok(!steps(dusk(dawn(ok(s, names('imp'))))).some((x) => x.startsWith('engineer')));
	assert.ok(steps(dusk(dawn(ok(s, none)))).some((x) => x.startsWith('engineer')));
});

test('HATTER: when they die, the Minions and the Demon may each become another; nobody wakes for a living one', () => {
	const s = dawn(begin(['hatter', 'empath', 'monk', 'artist', 'fool', 'savant', 'baron', 'saint', 'marionette', 'imp'], { marionetteBelieves: 'chef' }));
	assert.ok(!steps(dusk(s)).some((x) => /hatter|tea/.test(x)));
	const night = execute(s, 0), tea = until(night, 'tea');
	assert.deepEqual(steps(night).filter((x) => x.startsWith('tea')), ['tea:6', 'tea:9'], 'not the Marionette');
	assert.match(text(tea), /Hatter is dead/);
	refused(tea, names('no-dashii'), /./);
	refused(tea, names('marionette'), /./);
	const t = ok(ok(tea, names('witch')), names('pukka'));
	assert.deepEqual([t.seats[6].character, t.seats[9].character], ['witch', 'pukka']);
	assert.deepEqual(who(ok(ok(tea, none), none)).slice(6), ['baron', 'saint', 'marionette', 'imp']);
	assert.ok(!steps(dusk(dawn(t))).some((x) => x.startsWith('tea')), 'that night only');
	assert.ok(steps(dusk(dawn(t))).some((x) => x.startsWith('witch')));
	const ill = dawn(begin(['hatter', 'empath', 'monk', 'artist', 'fool', 'savant', 'poisoner', 'baron', 'saint', 'imp']), { poisoner: pick(0) });
	assert.ok(!steps(execute(ill, 0)).some((x) => x.startsWith('tea')), 'poisoned as they died');
});

test('LORD OF TYPHON: every evil character sits in a line, with one more Minion, and it kills at night', () => {
	const order = ['chef', 'baron', 'lord-of-typhon', 'witch', 'saint', 'empath', 'monk'];
	const s = dawn(begin(order));
	assert.ok(!ok(until(dusk(s), 'lord-of-typhon'), pick(0)).seats[0].alive);
	const line = (characters: string[]) => G.perform(ok(G.emptyState(), { type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: id }), { type: 'assign', characters, bluffs: ['slayer', 'artist', 'fool'] } as Command);
	assert.ok(!line(['baron', 'chef', 'lord-of-typhon', 'witch', 'saint', 'butler', 'monk']).ok, 'not in a line');
	assert.ok(!line(['chef', 'empath', 'lord-of-typhon', 'witch', 'saint', 'butler', 'monk']).ok, 'one Minion too few');
});

test('THE PAGES: a Minion for a neighbour only where it suits; the Engineer names as many Minions as there are', () => {
	const s = begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'soldier', 'slayer', 'butler', 'kazali'], { bluffs: ['clockmaker', 'bounty-hunter', 'poppy-grower'] }), w = asked(s);
	assert.deepEqual(w.pick!.only!.marionette.slice().sort(), [0, 8]);
	let t = turnOn(openTrail(w, 'a'));
	t = tickRole(tickSeat(t, 4), 'marionette');
	assert.equal(t.role ?? null, null);
	t = tickRole(tickSeat(t, 0), 'marionette');
	assert.equal(t.role, 'marionette');
	assert.ok(confirmPick(t).made);
	const e = asked(until(begin(['engineer', 'empath', 'monk', 'artist', 'fool', 'savant', 'baron', 'witch', 'saint', 'imp']), 'engineer'));
	let u = tickRole(turnOn(openTrail(e, 'a')), 'spy');
	assert.ok(!confirmPick(u).made, 'one of two');
	u = tickRole(u, 'poisoner');
	assert.equal(u.role, 'spy+poisoner');
	assert.ok(confirmPick(u).made);
	assert.equal(tickRole(u, 'pukka').role, 'pukka', 'a Demon in their place');
	assert.ok(confirmPick(tickRole(u, 'pukka')).made);
});

test('the bot Storyteller chooses for a Summoner who lost the ability, and never early', () => {
	const go = (days: number) => { let s = begin(['preacher', 'empath', 'monk', 'artist', 'fool', 'savant', 'summoner']); for (let i = 0; i < days; i++) s = dusk(dawn(s, { preacher: pick(6) })); return until(ok(until(s, 'preacher'), pick(6)), 'hand-summoner'); };
	const t = turn(go(2), undefined, [], 'fair', G.rng(3), () => 0);
	assert.ok(t.do === 'act' && t.cmd.type === 'choose' && t.cmd.character, JSON.stringify(t));
	if (t.do === 'act') assert.ok(ok(go(2), t.cmd).seats.some((x) => x.character === (t.cmd as { character?: string }).character));
});

test('whole games of bots with the five end, with nothing the bot Storyteller cannot rule', () => {
	for (let seed = 1; seed <= 12; seed++) { const t = Date.now(), g = play({ players: 7 + (seed % 7), seed, script: id, scheme: 'fair', level: 'veteran' } as never); assert.ok(Date.now() - t < 20000, `seed ${seed} took too long over a ruling`); assert.deepEqual(g.problems, [], `seed ${seed}`); assert.ok(g.winner, `seed ${seed}`); }
});

test('EXILE: a Traveller who has become somebody else dies as anybody does: the Hatter, the Poppy Grower', () => {
	const go = (character: string) => {
		let s = dawn(begin(['chef', 'empath', 'monk', 'artist', 'fool', 'savant', 'baron', 'imp'], {}));
		s = ok(s, { type: 'traveller-joins', name: 'T', character: 'thief', alignment: 'good', after: 0 } as Command);
		return ok(ok(s, { type: 'adjust', seat: 8, character } as Command), [{ type: 'exile', traveller: 8, supporters: [0, 1, 2, 3, 4, 5] }, { type: 'end-day' }] as Command[]);
	};
	assert.deepEqual(steps(go('hatter')).filter((x) => x.startsWith('tea')), ['tea:6', 'tea:7']);
	const p = go('poppy-grower');
	assert.ok(p.news?.some((x) => x.seat === 6 && x.words?.includes('poppy-grower')));
});
