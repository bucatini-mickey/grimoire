/**
 * rules-each.test.ts - the written rules (docs/rules/INTERACTIONS.md) that no other test takes one by one: each is set up
 * on its own, from its own words.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState, Info } from '../src/core/index.ts';
import { cardFor, publicView } from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { autoNight, ok, refused } from './helpers.ts';
import { dawn, dusk, execute, kit, over, pick, steps, tells, until } from './kit.ts';

const { begin: deal } = kit(['imp', 'poisoner', 'spy', 'baron', 'scarlet-woman', 'washerwoman', 'librarian', 'investigator', 'empath', 'fortune-teller', 'undertaker', 'ravenkeeper', 'virgin', 'mayor', 'butler', 'drunk', 'recluse', 'saint',
	'grandmother', 'sailor', 'chambermaid', 'exorcist', 'innkeeper', 'gambler', 'gossip', 'courtier', 'professor', 'minstrel', 'pacifist', 'tinker', 'moonchild', 'goon', 'godfather', 'devils-advocate', 'assassin', 'pukka', 'shabaloth', 'po', 'zombuul',
	'clockmaker', 'dreamer', 'snake-charmer', 'mathematician', 'flowergirl', 'oracle', 'seamstress', 'philosopher', 'juggler', 'sage', 'mutant', 'sweetheart', 'barber', 'klutz', 'witch', 'pit-hag', 'fang-gu', 'no-dashii', 'vigormortis',
	'steward', 'knight', 'noble', 'shugenja', 'high-priestess', 'general', 'village-idiot', 'lil-monsta', 'puzzlemaster', 'nightwatchman']);
const begin = (chars: string[], more: Record<string, unknown> = {}) => deal(chars, { ...(chars.length < 7 ? {} : { bluffs: ['fool', 'tea-lady', 'pacifist', 'courtier'].filter((c) => !chars.includes(c) && more.drunkBelieves !== c).slice(0, 3) }), ...more });
const alive = (s: GameState, id: number) => s.seats[id].alive;
/** Night n, begun: quiet nights and days until then, with these answers every night. */
const night = (s: GameState, answers: Record<string, Command> = {}, n = 2) => { for (let k = 0; k < 9 && !(s.phase.kind === 'night' && s.phase.n === n); k++) s = s.phase.kind === 'night' ? dawn(s, answers) : dusk(s); return s; };
const truth = (s: GameState, to: number, role: string, info: Info) => G.judgeInfo(s, to, role, info).truthful;
const num = (value: number): Info => ({ kind: 'number', value });
const none: Command = { type: 'choose', none: true };
const vote = (s: GameState, by: number, who: number, voters: number[]) => ok(s, [...(s.day?.stage === 'nominations' ? [] : [{ type: 'open-nominations' }]), { type: 'nominate', nominator: by, nominee: who }, { type: 'vote', voters }] as Command[]);
const works = (s: GameState, id: number, c: string) => G.abilityWorks(s, id, c);
/** Night 2 of seven, the Imp first and the Poisoner second; the first night's poison goes to `on`. */
const imps = (rest: string[], on = 1) => night(begin(['imp', 'poisoner', ...rest]), { poisoner: pick(on) });

// ---- general -----------------------------------------------------------------------------------------

test('GEN-EXEC-DEAD: a dead player may be executed: it is the day\u2019s execution, and kills nobody', () => {
	let s = dawn(imps(['chef', 'soldier', 'monk', 'artist', 'savant', 'slayer']), { poisoner: pick(3), monk: pick(5), imp: pick(2) });
	assert.equal(alive(s, 2), false);
	const r = G.perform(vote(s, 3, 2, [0, 1, 3, 4, 5]), { type: 'end-day' });
	assert.ok(r.ok && r.events.some((e) => e.type === 'executed' && e.seat === 2));
	s = r.state;
	assert.equal(s.phase.kind, 'night');
	assert.equal(s.seats.filter((x) => x.alive).length, 7);
});

test('GEN-DIE-ONCE: an attack on the dead is no death, and no news at dawn', () => {
	let s = dawn(imps(['chef', 'soldier', 'artist', 'savant', 'slayer']), { poisoner: pick(3), imp: pick(2) });
	s = autoNight(dusk(s), { poisoner: pick(3), imp: pick(2) });
	assert.deepEqual(s.night!.deaths, []);
	const r = G.perform(s, { type: 'end-night' });
	assert.ok(r.ok);
	assert.match(JSON.stringify(announce(s, r.events, r.state)), /Nobody died in the night/);
});

test('GEN-ONCE-WASTED: a once a game ability used while poisoned is gone', () => {
	let s = ok(dawn(begin(['imp', 'poisoner', 'slayer', 'chef', 'monk', 'artist', 'savant']), { poisoner: pick(2) }), { type: 'slay', by: 2, target: 0 });
	assert.equal(alive(s, 0), true, 'poisoned: nothing happens');
	s = dawn(dusk(s), { poisoner: pick(3), imp: pick(5) });
	const again = G.perform(s, { type: 'slay', by: 2, target: 0 });
	assert.ok(!again.ok || again.state.seats[0].alive, 'and it is not there tomorrow');
});

test('GEN-DROISON-RESUME: the Tea Lady\u2019s protection stops while she is poisoned, and comes back', () => {
	// 3 the Tea Lady, between 2 and 4, both good
	const s = night(begin(['imp', 'poisoner', 'chef', 'tea-lady', 'artist', 'savant', 'slayer']), { poisoner: pick(3) });
	assert.equal(alive(dawn(s, { poisoner: pick(3), imp: pick(2) }), 2), false, 'poisoned');
	assert.equal(alive(dawn(s, { poisoner: pick(5), imp: pick(2) }), 2), true, 'healthy again');
});

test('GEN-DROISON-TRIGGER: a Sweetheart who dies poisoned makes nobody drunk, then or later', () => {
	const s = execute(dawn(begin(['imp', 'poisoner', 'sweetheart', 'chef', 'monk', 'artist', 'savant']), { poisoner: pick(2) }), 2, 3);
	assert.ok(!steps(s).some((x) => x.startsWith('sweetheart')));
	assert.ok(!s.seats.some((x) => G.isDrunk(s, x.id)));
});

test('GEN-DROISON-SEPARATE: drunk and poisoned at once: the end of one leaves the other', () => {
	// the Sailor makes 4 drunk until dusk; the Poisoner poisons 4 too
	let s = dawn(begin(['imp', 'poisoner', 'sailor', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(4), sailor: { type: 'choose', targets: [4], drunk: 4 } as Command });
	assert.deepEqual([G.isDrunk(s, 4), G.isPoisoned(s, 4)], [true, true]);
	s = ok(s, { type: 'adjust', seat: 1, alive: false });
	assert.deepEqual([G.isDrunk(s, 4), G.isPoisoned(s, 4), works(s, 4, 'artist')], [true, false, false], 'the Poisoner dies: still drunk');
});

test('GEN-STATE-FOLLOWS-PLAYER: poisoned, and turned into somebody else: still poisoned', () => {
	const s = until(ok(until(night(begin(['imp', 'poisoner', 'pit-hag', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), 'pit-hag': none }), 'poisoner'), pick(3)), 'pit-hag');
	const t = ok(s, { type: 'choose', targets: [3], character: 'empath' });
	assert.equal(t.seats[3].character, 'empath');
	assert.equal(G.isPoisoned(t, 3), true);
	assert.equal(works(t, 3, 'empath'), false);
});

test('GEN-ALIGN-INDEPENDENT: a good player made a Minion is good; an evil one made a Townsfolk is evil', () => {
	const s = until(night(begin(['imp', 'poisoner', 'pit-hag', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), 'pit-hag': none }), 'pit-hag');
	assert.equal(ok(s, { type: 'choose', targets: [3], character: 'witch' }).seats[3].alignment, 'good');
	assert.equal(ok(s, { type: 'choose', targets: [1], character: 'empath' }).seats[1].alignment, 'evil');
});

test('GEN-RESURRECT: brought back, a player has their once a game ability again, and a first night ability acts that night', () => {
	let s = ok(dawn(begin(['imp', 'poisoner', 'professor', 'slayer', 'clockmaker', 'artist', 'savant', 'chef']), { poisoner: pick(1), professor: none }), { type: 'slay', by: 3, target: 5 });
	const dead = (who: number) => until(night(dawn(dusk(s), { poisoner: pick(1), professor: none, imp: pick(who) }), { poisoner: pick(1) }, 3), 'professor');
	const back = dawn(ok(dead(3), pick(3)), { imp: pick(7) });
	assert.equal(alive(back, 3), true);
	assert.equal(ok(back, { type: 'slay', by: 3, target: 0 }).phase.kind, 'over', 'the Slayer shoots again');
	s = ok(dead(4), pick(4));
	assert.ok(steps(s).includes('clockmaker:4'), 'the Clockmaker learns tonight: ' + steps(s));
});

test('GEN-PERSISTENT-ENDS: the Poisoner dies and their poison with them', () => {
	const s = dawn(begin(['imp', 'poisoner', 'chef', 'artist', 'savant', 'slayer', 'monk']), { poisoner: pick(3) });
	assert.equal(G.isPoisoned(s, 3), true);
	assert.equal(G.isPoisoned(execute(s, 1, 2), 3), false);
});

test('GEN-GHOST-VOTE: the dead vote once more, in all the rest of the game', () => {
	let s = vote(dawn(imps(['chef', 'soldier', 'artist', 'savant', 'slayer']), { poisoner: pick(1), imp: pick(2) }), 3, 4, [2]);
	assert.equal(s.seats[2].ghostVote, false);
	refused(ok(s, { type: 'nominate', nominator: 5, nominee: 6 }), { type: 'vote', voters: [2] }, /used their vote/);
	s = dawn(dusk(s), { poisoner: pick(1), imp: pick(3) });
	refused(ok(s, [{ type: 'open-nominations' }, { type: 'nominate', nominator: 5, nominee: 6 }]), { type: 'vote', voters: [2] }, /used their vote/);
});

test('GEN-EXECUTE-BLOCK: dusk executes whoever is on the block, and nobody when it is empty', () => {
	const day = dawn(begin(['imp', 'poisoner', 'chef', 'artist', 'savant', 'slayer', 'monk']), { poisoner: pick(1) });
	assert.equal(dusk(day).lastExecution ?? null, null);
	const few = vote(day, 2, 3, [0, 1, 2]);
	assert.equal(few.day!.block, null, '3 of 7 is not half');
	const on = vote(few, 3, 4, [0, 1, 2, 3]);
	assert.equal(on.day!.block, 4);
	const tie = vote(on, 4, 5, [0, 1, 2, 3]);
	assert.equal(tie.day!.block, null, 'a tie frees them');
	assert.equal(dusk(tie).seats.filter((x) => !x.alive).length, 0);
	assert.equal(alive(dusk(vote(on, 4, 5, [0, 1, 2, 3, 4])), 5), false, 'more votes take the block');
});

test('GEN-ANNOUNCE: a save is not explained, and a poisoned Slayer\u2019s miss looks like any other', () => {
	const said = (s: GameState, c: Command) => { const r = G.perform(s, c); assert.ok(r.ok, JSON.stringify(r)); return JSON.stringify(announce(s, r.events, r.state)); };
	const saved = autoNight(imps(['monk', 'soldier', 'artist', 'savant', 'slayer']), { poisoner: pick(1), monk: pick(4), imp: pick(4) });
	assert.doesNotMatch(said(saved, { type: 'end-night' }), /Monk|protect|saved/i);
	const s = dawn(begin(['imp', 'poisoner', 'slayer', 'chef', 'monk', 'artist', 'savant']), { poisoner: pick(2) }), h = dawn(begin(['imp', 'poisoner', 'slayer', 'chef', 'monk', 'artist', 'savant']), { poisoner: pick(3) });
	assert.equal(said(s, { type: 'slay', by: 2, target: 0 }), said(h, { type: 'slay', by: 2, target: 1 }).replace('P1', 'P0'));
});

test('GEN-CIRCLE-AT-NIGHT: until dawn the circle on the phones is as it was at dusk', () => {
	const s = imps(['chef', 'soldier', 'artist', 'savant', 'slayer']), after = autoNight(s, { poisoner: pick(1), imp: pick(2) });
	assert.equal(alive(after, 2), false);
	assert.deepEqual(publicView(after).seats, publicView(s).seats);
	assert.equal(publicView(ok(after, { type: 'end-night' })).seats[2].alive, false);
});

test('GEN-DEMON-DEAD: the Demon dies and good has won, unless somebody takes over', () => {
	over(execute(dawn(begin(['imp', 'poisoner', 'chef', 'artist', 'savant', 'slayer', 'monk']), { poisoner: pick(3) }), 0, 2), 'good');
	const s = execute(dawn(begin(['imp', 'scarlet-woman', 'chef', 'artist', 'savant', 'slayer', 'monk'])), 0, 2);
	assert.equal(s.phase.kind, 'night');
	assert.equal(s.seats[1].character, 'imp');
});

test('GEN-INFO-RULES-TRUE: the drunk and poisoned read the true rules of their character', () => {
	const s = until(begin(['imp', 'poisoner', 'empath', 'drunk', 'savant', 'slayer', 'monk'], { drunkBelieves: 'chef' }), 'empath');
	const p = ok(until(begin(['imp', 'poisoner', 'empath', 'drunk', 'savant', 'slayer', 'monk'], { drunkBelieves: 'chef' }), 'poisoner'), pick(2));
	for (const [x, id, c] of [[p, 2, 'empath'], [s, 3, 'chef']] as const) assert.equal(cardFor(x, id)!.ability, G.charDef(G.getScript(x.scriptId), c).ability);
});

test('GEN-LEARN-OWN-CHANGE: a poisoned player who is changed is told truly who they are now', () => {
	let s = until(ok(until(night(begin(['imp', 'poisoner', 'pit-hag', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), 'pit-hag': none }), 'poisoner'), pick(3)), 'pit-hag');
	s = autoNight(ok(s, { type: 'choose', targets: [3], character: 'empath' }), { imp: pick(5) });
	assert.equal(cardFor(s, 3)!.id, 'empath');
});

// ---- Trouble Brewing -----------------------------------------------------------------------------------

test('TB-WASHER-SPY: the Spy may be shown to the Washerwoman as any Townsfolk', () => {
	const s = begin(['imp', 'spy', 'washerwoman', 'chef', 'artist', 'savant', 'slayer']);
	assert.equal(truth(s, 2, 'washerwoman', { kind: 'pair', character: 'monk', players: [1, 3] }), true);
	assert.equal(truth(s, 2, 'washerwoman', { kind: 'pair', character: 'monk', players: [4, 3] }), false);
});
test('TB-INVEST-RECLUSE: the Recluse may be shown to the Investigator as any Minion, in play or not', () => {
	const s = begin(['imp', 'poisoner', 'investigator', 'recluse', 'artist', 'savant', 'slayer']);
	for (const c of ['poisoner', 'witch', 'baron']) assert.equal(truth(s, 2, 'investigator', { kind: 'pair', character: c, players: [3, 4] }), true, c);
	assert.equal(truth(s, 2, 'investigator', { kind: 'pair', character: 'witch', players: [5, 4] }), false);
});
test('TB-LIBRARIAN-DRUNK: the Drunk is shown as the Drunk; \u201Cno Outsiders\u201D is false', () => {
	const s = begin(['imp', 'poisoner', 'librarian', 'drunk', 'artist', 'savant', 'slayer'], { drunkBelieves: 'chef' });
	assert.equal(truth(s, 2, 'librarian', { kind: 'pair', character: 'drunk', players: [3, 4] }), true);
	assert.equal(truth(s, 2, 'librarian', { kind: 'none' }), false);
	assert.equal(truth(begin(['imp', 'poisoner', 'librarian', 'chef', 'artist', 'savant', 'slayer']), 2, 'librarian', { kind: 'none' }), true);
});
test('TB-CHEF-PAIRS: three evil in a row are two pairs, and the circle closes', () => {
	const at = (chars: string[]) => { const s = begin(chars); return [0, 1, 2, 3].filter((n) => truth(s, chars.indexOf('chef'), 'chef', num(n))); };
	assert.deepEqual(at(['imp', 'poisoner', 'witch', 'chef', 'monk', 'artist', 'savant']), [2]);
	assert.deepEqual(at(['imp', 'monk', 'chef', 'artist', 'savant', 'slayer', 'poisoner']), [1]);
	assert.deepEqual(at(['imp', 'monk', 'poisoner', 'chef', 'artist', 'savant', 'slayer']), [0]);
});
test('TB-EMPATH-LIVING: the nearest living player each way, after the Demon has killed', () => {
	// 3 the Empath; 2 beside them dies, and the Poisoner is next
	const s = until(ok(until(imps(['chef', 'empath', 'artist', 'savant', 'slayer']), 'imp'), pick(2)), 'empath');
	assert.deepEqual([0, 1, 2].map((n) => truth(s, 3, 'empath', num(n))), [false, true, false]);
});
test('TB-FT-ANY: the Fortune Teller may choose the dead and themself, and a dead Demon is a yes', () => {
	const s = begin(['imp', 'poisoner', 'fortune-teller', 'chef', 'artist', 'savant', 'slayer'], { redHerring: 5 });
	const d = ok(s, { type: 'adjust', seat: 0, alive: false });
	const at = d.phase.kind === 'over' ? { ...d, phase: s.phase } as GameState : d;
	assert.equal(truth(at, 2, 'fortune-teller', { kind: 'fortune', players: [0, 2], yes: true }), true);
	assert.equal(truth(s, 2, 'fortune-teller', { kind: 'fortune', players: [2, 3], yes: false }), true);
});
test('TB-FT-SW: a Scarlet Woman become the Demon is one to the Fortune Teller', () => {
	const chars = ['imp', 'scarlet-woman', 'fortune-teller', 'chef', 'artist', 'savant', 'slayer'], before = begin(chars, { redHerring: 5 });
	const ask: Info = { kind: 'fortune', players: [1, 3], yes: true };
	assert.equal(truth(before, 2, 'fortune-teller', ask), false);
	assert.equal(truth(execute(dawn(before), 0, 2), 2, 'fortune-teller', ask), true);
});
test('TB-UNDERTAKER-NONE: nobody executed: the Undertaker does not wake', () => {
	const day = dawn(begin(['imp', 'poisoner', 'undertaker', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1) });
	assert.ok(!steps(dusk(day)).includes('undertaker:2'));
	assert.ok(steps(execute(day, 3, 4)).includes('undertaker:2'));
});
test('TB-MONK-NOT-SELF: the Monk protects somebody else', () => {
	refused(until(imps(['monk', 'chef', 'artist', 'savant', 'slayer']), 'monk'), pick(2), /another player/);
});
test('TB-MONK-NO-RETARGET: the Demon attacks whom the Monk protects: nobody dies, and no second choice', () => {
	const s = ok(until(ok(until(imps(['monk', 'chef', 'artist', 'savant', 'slayer']), 'monk'), pick(3)), 'imp'), pick(3));
	assert.ok(!steps(s).includes('imp:0'));
	assert.equal(s.seats.every((x) => x.alive), true);
});
test('TB-SOLDIER-POISONED: poisoned, or only the Drunk who thinks so, the Soldier dies to the Demon', () => {
	const s = imps(['soldier', 'recluse', 'artist', 'savant', 'slayer']);
	assert.equal(alive(dawn(s, { poisoner: pick(1), imp: pick(2) }), 2), true);
	assert.equal(alive(dawn(s, { poisoner: pick(2), imp: pick(2) }), 2), false);
	const d = night(begin(['imp', 'poisoner', 'drunk', 'chef', 'artist', 'savant', 'slayer'], { drunkBelieves: 'soldier', bluffs: ['monk', 'fool', 'tea-lady'] }), { poisoner: pick(1) });
	assert.equal(alive(dawn(d, { poisoner: pick(1), imp: pick(2) }), 2), false);
});
test('TB-SOLDIER-EXECUTE: an execution kills the Soldier', () => {
	assert.equal(alive(execute(dawn(begin(['imp', 'poisoner', 'soldier', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1) }), 2, 3), 2), false);
});
test('TB-RAVENKEEPER-ANY-NIGHT-DEATH: they wake when the Mayor\u2019s death comes to them, and may choose the dead', () => {
	let s = dawn(imps(['ravenkeeper', 'mayor', 'artist', 'savant', 'slayer', 'chef']), { poisoner: pick(1), imp: pick(4) });
	s = ok(until(ok(until(dusk(s), 'poisoner'), pick(1)), 'imp'), { type: 'choose', targets: [3], mayorRedirect: 2 });
	assert.equal(alive(s, 2), false);
	assert.equal(G.nextStep(s)?.id, 'ravenkeeper:2');
	ok(s, tells({ kind: 'reveal', player: 4, character: 'artist' } as Info));
});
test('TB-RAVENKEEPER-RECLUSE: a Recluse, dead too, may show as a Minion', () => {
	const s = ok(begin(['imp', 'poisoner', 'ravenkeeper', 'recluse', 'artist', 'savant', 'slayer']), { type: 'adjust', seat: 3, alive: false });
	assert.equal(truth(s, 2, 'ravenkeeper', { kind: 'reveal', player: 3, character: 'witch' } as Info), true);
	assert.equal(truth(s, 2, 'ravenkeeper', { kind: 'reveal', player: 4, character: 'witch' } as Info), false);
});
test('TB-MAYOR-BOUNCE: another may die for the Mayor; the Soldier, the protected or the dead, and nobody does', () => {
	const s = ok(until(imps(['mayor', 'soldier', 'monk', 'artist', 'savant', 'chef']), 'monk'), pick(5)), at = until(s, 'imp');
	const to = (x: number | null) => ok(at, { type: 'choose', targets: [2], mayorRedirect: x }).seats.filter((q) => !q.alive).map((q) => q.id);
	assert.deepEqual([to(7), to(3), to(5), to(null)], [[7], [], [], [2]]);
	assert.equal((G.perform(at, pick(2)) as { decision?: string }).decision, 'mayorRedirect', 'the Storyteller is asked');
});
test('TB-VIRGIN-TOWNSFOLK: a Townsfolk who nominates her is executed; the Drunk is not one', () => {
	const chars = ['imp', 'poisoner', 'virgin', 'drunk', 'artist', 'savant', 'slayer'], s = ok(dawn(begin(chars, { drunkBelieves: 'chef' }), { poisoner: pick(1) }), { type: 'open-nominations' });
	assert.equal(alive(ok(s, { type: 'nominate', nominator: 4, nominee: 2 }), 4), false);
	assert.equal(alive(ok(s, { type: 'nominate', nominator: 3, nominee: 2 }), 3), true);
});
test('TB-VIRGIN-SPENT: her first nomination is the only one, poisoned or not', () => {
	let s = ok(dawn(begin(['imp', 'poisoner', 'virgin', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(2) }), [{ type: 'open-nominations' }, { type: 'nominate', nominator: 4, nominee: 2 }, { type: 'vote', voters: [] }]);
	assert.equal(alive(s, 4), true);
	s = ok(dawn(dusk(s), { poisoner: pick(1), imp: pick(6) }), [{ type: 'open-nominations' }, { type: 'nominate', nominator: 5, nominee: 2 }]);
	assert.equal(alive(s, 5), true);
});
test('TB-VIRGIN-DEAD-NOMINATOR: the dead cannot nominate her, so nothing is spent', () => {
	const s = ok(dawn(imps(['virgin', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), imp: pick(3) }), { type: 'open-nominations' });
	refused(s, { type: 'nominate', nominator: 3, nominee: 2 }, /./);
	assert.equal(alive(ok(s, { type: 'nominate', nominator: 4, nominee: 2 }), 4), false);
});
test('TB-VIRGIN-ENDS-DAY: that is the day\u2019s execution', () => {
	const s = ok(dawn(begin(['imp', 'poisoner', 'virgin', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1) }), [{ type: 'open-nominations' }, { type: 'nominate', nominator: 4, nominee: 2 }]);
	refused(s, { type: 'nominate', nominator: 5, nominee: 6 }, /executed today/);
	assert.equal(dusk(s).seats.filter((x) => !x.alive).length, 1);
});
test('TB-SLAYER-DEAD-IMP: a shot at a dead Imp does nothing', () => {
	const s = execute(dawn(begin(['imp', 'scarlet-woman', 'slayer', 'chef', 'artist', 'savant', 'monk'])), 0, 3);
	const t = ok(dawn(s, { monk: pick(3), imp: pick(3) }), { type: 'slay', by: 2, target: 0 });
	assert.equal(t.phase.kind, 'day');
	assert.equal(t.seats.filter((x) => !x.alive).length, 1);
});
test('TB-SLAYER-RECLUSE: the Recluse may die to the Slayer, and the game goes on', () => {
	const s = dawn(begin(['imp', 'poisoner', 'slayer', 'recluse', 'artist', 'savant', 'monk']), { poisoner: pick(1) }), shot: Command = { type: 'slay', by: 2, target: 3 };
	const q = (G.perform(s, shot) as { decision?: string }).decision!;
	assert.ok(q, 'the Storyteller is asked');
	const [yes, no] = [true, false].map((x) => ok(s, { ...shot, [q]: x } as Command));
	assert.deepEqual([alive(yes, 3), yes.phase.kind, alive(no, 3)], [false, 'day', true]);
});
test('TB-BUTLER-DEAD: a dead Butler votes as they like', () => {
	const s = vote(dawn(imps(['butler', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), butler: pick(3), imp: pick(2) }), 4, 5, [2]);
	assert.equal(s.day!.nominations[0].votes, 1);
});
test('TB-BUTLER-DEAD-MASTER: the Butler\u2019s dead master votes, and the Butler with them', () => {
	const s = vote(dawn(ok(until(imps(['chef', 'butler', 'artist', 'savant', 'slayer']), 'imp'), pick(2)), { butler: pick(2) }), 4, 5, [2, 3]);
	assert.equal(s.day!.nominations[0].votes, 2);
	assert.equal(s.seats[2].ghostVote, false);
});
test('TB-RECLUSE-ANY-PART: evil to one ability and good to another on the same night', () => {
	// 2 the Empath, 3 the Recluse, 4 the Chef beside them
	const s = begin(['imp', 'monk', 'empath', 'recluse', 'chef', 'artist', 'poisoner']);
	for (const n of [0, 1]) assert.equal(truth(s, 2, 'empath', num(n)), true);
	for (const n of [1]) assert.equal(truth(s, 4, 'chef', num(n)), true);
	assert.equal(truth(s, 2, 'empath', num(2)), false);
});
test('TB-SAINT-OTHER-DEATH: the Saint killed by night: the game goes on', () => {
	const s = dawn(imps(['saint', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), imp: pick(2) });
	assert.deepEqual([alive(s, 2), s.phase.kind], [false, 'day']);
	over(execute(dawn(begin(['imp', 'poisoner', 'saint', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1) }), 2, 3), 'evil');
});
test('TB-POISONER-DUSK: the poison lasts the night and the day, and ends at dusk', () => {
	const s = dawn(begin(['imp', 'poisoner', 'chef', 'artist', 'savant', 'slayer', 'monk']), { poisoner: pick(3) });
	assert.deepEqual([G.isPoisoned(s, 3), G.isPoisoned(dusk(s), 3)], [true, false]);
});
test('TB-SW-STARPASS: five or more alive: an Imp who kills themself passes to the Scarlet Woman', () => {
	const s = ok(until(night(begin(['imp', 'poisoner', 'scarlet-woman', 'chef', 'artist', 'savant', 'slayer', 'monk']), { poisoner: pick(1) }), 'imp'), pick(0));
	assert.deepEqual([s.seats[2].character, s.seats[1].character, alive(s, 0)], ['imp', 'poisoner', false]);
});
test('TB-IMP-NEW-NO-KILL: the new Imp does not kill tonight', () => {
	const s = ok(until(imps(['chef', 'artist', 'savant', 'slayer', 'monk']), 'imp'), pick(0));
	assert.equal(s.seats[1].character, 'imp');
	assert.ok(!steps(s).some((x) => x.startsWith('imp:')));
});
test('TB-IMP-DRUNK-SELF: a poisoned Imp who chooses themself: nobody dies and nobody becomes the Imp', () => {
	const s = ok(until(ok(until(imps(['scarlet-woman', 'chef', 'artist', 'savant', 'slayer', 'monk']), 'poisoner'), pick(0)), 'imp'), pick(0));
	assert.equal(s.seats.every((x) => x.alive), true);
	assert.deepEqual(s.seats.slice(0, 3).map((x) => x.character), ['imp', 'poisoner', 'scarlet-woman']);
});
test('TB-BARON-SETUP: two more Outsiders in place of Townsfolk', () => {
	const script = G.getScript('trouble-brewing');
	let seen = 0;
	for (let k = 0; k < 300; k++) {
		const d = G.randomDeal(script, 7, k) as Extract<Command, { type: 'assign' }>, team = (t: string) => d.characters.filter((c) => G.charDef(script, c).team === t).length;
		if (d.characters.includes('baron')) seen++;
		assert.deepEqual([team('townsfolk'), team('outsider')], d.characters.includes('baron') ? [3, 2] : [5, 0]);
	}
	assert.ok(seen > 20);
});
test('TB-SPY-GRIMOIRE: the Spy wakes every night to read the grimoire', () => {
	const s = begin(['imp', 'spy', 'chef', 'artist', 'savant', 'slayer', 'monk']);
	assert.ok(steps(s).includes('spy:1'));
	const n = until(night(s), 'spy'), r = G.perform(n, { type: 'acknowledge' });
	assert.ok(r.ok && r.events.some((e) => e.type === 'grimoire-shown' && e.to === 1));
});

// ---- Bad Moon Rising ------------------------------------------------------------------------------------

const gran = (rest: string[], child = 3): GameState => begin(['imp', 'poisoner', 'grandmother', ...rest], {});
const kin = (s: GameState, id: number): Record<string, Command> => ({ grandmother: tells({ kind: 'reveal', player: id, character: s.seats[id].character } as Info), poisoner: pick(1) });
test('BMR-GRANDMOTHER-DEMON-ONLY: she dies with her grandchild if the Demon kills them; not by execution, nor poisoned', () => {
	const g = gran(['chef', 'artist', 'savant', 'slayer', 'monk']), s = night(g, kin(g, 3));
	assert.deepEqual([2, 3].map((x) => alive(dawn(s, { poisoner: pick(1), monk: pick(5), imp: pick(3) }), x)), [false, false]);
	assert.deepEqual([2, 3].map((x) => alive(dawn(s, { poisoner: pick(2), monk: pick(5), imp: pick(3) }), x)), [true, false]);
	assert.deepEqual([2, 3].map((x) => alive(execute(dawn(g, kin(g, 3)), 3, 4), x)), [true, false]);
});
test('BMR-GRANDMOTHER-CHILD: a good Townsfolk or Outsider, shown as who they are', () => {
	const s = gran(['chef', 'saint', 'savant', 'slayer', 'monk']), as = (player: number, character: string) => truth(s, 2, 'grandmother', { kind: 'reveal', player, character } as Info);
	assert.deepEqual([as(3, 'chef'), as(4, 'saint'), as(3, 'saint'), as(1, 'poisoner')], [true, true, false, false]);
	refused(until(s, 'grandmother'), tells({ kind: 'reveal', player: 1, character: 'poisoner' } as Info), /./);
});
const sail = () => until(night(begin(['imp', 'poisoner', 'sailor', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), sailor: { type: 'choose', targets: [3], drunk: 3 } as Command }), 'sailor');
test('BMR-SAILOR-DRUNK-CHOICE: the Storyteller says which of the two is drunk; the dead are not chosen', () => {
	const s = sail();
	assert.equal((G.perform(s, pick(3)) as { decision?: string }).decision, 'drunk');
	for (const d of [2, 3]) assert.deepEqual([2, 3].filter((x) => G.isDrunk(ok(s, { type: 'choose', targets: [3], drunk: d }), x)), [d]);
	refused(ok(s, { type: 'adjust', seat: 4, alive: false }), { type: 'choose', targets: [4], drunk: 4 }, /./);
});
test('BMR-SAILOR-CANT-DIE: sober, not by the Demon nor by execution; drunk, they can', () => {
	const s = sail(), n = (d: number) => dawn(ok(s, { type: 'choose', targets: [3], drunk: d }), { poisoner: pick(1), imp: pick(2) });
	assert.deepEqual([alive(n(3), 2), alive(n(2), 2)], [true, false]);
	assert.equal(alive(execute(n(3), 2, 4), 2), true);
});
test('BMR-CHAMBERMAID-ABILITY-WAKES: only for their own ability: not the evil team\u2019s first page, nor a Gossip; the poisoned count', () => {
	// 3 the Empath wakes; 0 the Imp only to learn their Minions; 4 the Gossip never
	const s = until(begin(['imp', 'poisoner', 'chambermaid', 'empath', 'gossip', 'savant', 'slayer']), 'chambermaid');
	const n = (a: number, b: number) => [0, 1, 2].filter((value) => truth(s, 2, 'chambermaid', { kind: 'woke', players: [a, b], value } as Info));
	assert.deepEqual([n(0, 4), n(3, 4), n(1, 3)], [[0], [1], [2]]);
	const p = until(ok(until(begin(['imp', 'poisoner', 'chambermaid', 'empath', 'gossip', 'savant', 'slayer']), 'poisoner'), pick(3)), 'chambermaid');
	assert.equal(truth(p, 2, 'chambermaid', { kind: 'woke', players: [3, 4], value: 1 } as Info), true);
});
test('BMR-CHAMBERMAID-ALIVE: two living players, not themself', () => {
	const s = until(begin(['imp', 'poisoner', 'chambermaid', 'empath', 'gossip', 'savant', 'slayer']), 'chambermaid');
	refused(s, tells({ kind: 'woke', players: [2, 3], value: 1 } as Info), /./);
	refused(ok(s, { type: 'adjust', seat: 4, alive: false }), tells({ kind: 'woke', players: [4, 3], value: 1 } as Info), /./);
});
test('BMR-GODFATHER-SETUP: one Outsider more or fewer', () => {
	const script = G.getScript('bad-moon-rising'), seen = new Set<number>();
	for (let k = 0; k < 400; k++) {
		const d = G.randomDeal(script, 8, k) as Extract<Command, { type: 'assign' }>, n = d.characters.filter((c) => G.charDef(script, c).team === 'outsider').length;
		if (d.characters.includes('godfather')) seen.add(n); else assert.equal(n, 1);
	}
	assert.deepEqual([...seen].sort(), [0, 2]);
	assert.ok(steps(begin(['imp', 'godfather', 'saint', 'empath', 'gossip', 'savant', 'slayer'])).includes('godfather-info:1'), 'learns them on the first night: ' + steps(begin(['imp', 'godfather', 'saint', 'empath', 'gossip', 'savant', 'slayer'])));
});
test('BMR-GODFATHER-KILL: an Outsider died by day: one kill tonight; not for one who died by night', () => {
	const s = dawn(begin(['imp', 'godfather', 'saint', 'klutz', 'recluse', 'savant', 'slayer', 'chef', 'monk']));
	const t = until(execute(s, 4, 5), 'godfather'), k = ok(t, pick(7));
	assert.equal(alive(k, 7), false);
	assert.ok(!steps(k).includes('godfather-info:1'), 'once');
	const n = dawn(dusk(s), { monk: pick(5), imp: pick(4) });
	assert.ok(!steps(dusk(n)).includes('godfather-info:1'));
});
test('BMR-MOONCHILD-ONCE: one choice for one death', () => {
	let s = execute(dawn(begin(['imp', 'poisoner', 'moonchild', 'empath', 'artist', 'savant', 'slayer', 'chef']), { poisoner: pick(1) }), 2, 3);
	s = ok(s, { type: 'moonchild', by: 2, target: 5 });
	refused(s, { type: 'moonchild', by: 2, target: 6 }, /./);
	s = dawn(s, { poisoner: pick(1), imp: pick(7) });
	assert.equal(alive(s, 5), false);
	refused(s, { type: 'moonchild', by: 2, target: 6 }, /./);
});

// ---- Sects & Violets ---------------------------------------------------------------------------------------

test('SNV-MATHEMATICIAN / SNV-MODEL-MATHEMATICIAN: a number, which is the Storyteller\u2019s to say', () => {
	const s = until(begin(['imp', 'poisoner', 'mathematician', 'empath', 'artist', 'savant', 'slayer']), 'mathematician');
	for (const n of [0, 1, 2]) ok(s, tells(num(n)));
});
test('SNV-NO-DASHII: the nearest Townsfolk each way are poisoned, dead or not, and it moves when they change', () => {
	const s = begin(['no-dashii', 'poisoner', 'saint', 'chef', 'artist', 'savant', 'slayer', 'pit-hag']);
	const ill = (x: GameState) => x.seats.filter((q) => G.isPoisoned(x, q.id)).map((q) => q.id);
	assert.deepEqual(ill(s), [3, 6]);
	assert.deepEqual(ill(ok(s, { type: 'adjust', seat: 3, alive: false })), [3, 6]);
	assert.deepEqual(ill(ok(s, { type: 'adjust', seat: 3, character: 'klutz' })), [4, 6]);
	assert.deepEqual(ill(ok(s, { type: 'adjust', seat: 0, alive: false })), []);
});
test('SNV-MODEL-PHILOSOPHER: takes a good character, wakes for it tonight, and whoever has it is drunk', () => {
	const s = until(begin(['imp', 'poisoner', 'philosopher', 'empath', 'artist', 'savant', 'slayer']), 'philosopher'), t = ok(s, { type: 'choose', character: 'empath' });
	assert.equal(G.isDrunk(t, 3), true);
	assert.equal(works(t, 2, 'empath'), true);
	assert.ok(steps(t).some((x) => x.startsWith('empath') && x.endsWith(':2')), steps(t).join());
	refused(s, { type: 'choose', character: 'witch' }, /good character/);
});
test('SNV-MODEL-BARBER: two players swap characters and keep their sides', () => {
	const s = until(execute(dawn(begin(['imp', 'witch', 'barber', 'empath', 'artist', 'savant', 'slayer', 'chef']), { witch: pick(4) }), 2, 5), 'shears');
	const t = ok(s, pick(1, 3));
	assert.deepEqual([t.seats[1].character, t.seats[3].character, t.seats[1].alignment, t.seats[3].alignment], ['empath', 'witch', 'evil', 'good']);
	assert.ok(G.perform(s, none).ok, 'or nobody');
});
test('SNV-MODEL-PIT-HAG: a new Demon beside the old one, and the Storyteller may kill as they please that night', () => {
	const s = until(night(begin(['imp', 'pit-hag', 'saint', 'empath', 'artist', 'savant', 'slayer', 'chef']), { 'pit-hag': none }), 'pit-hag'), t = ok(s, { type: 'choose', targets: [3], character: 'no-dashii' });
	assert.equal(t.seats[3].character, 'no-dashii');
	assert.equal(t.seats[0].character, 'imp');
	assert.equal(alive(ok(t, { type: 'storyteller-kill', seat: 5 }), 5), false);
	refused(ok(s, { type: 'choose', targets: [3], character: 'juggler' }), { type: 'storyteller-kill', seat: 5 }, /./);
});
test('SNV-FANG-GU-PROTECTED: the Monk keeps the Outsider: no jump, nobody dies, and it can still come', () => {
	const s = until(night(begin(['fang-gu', 'poisoner', 'monk', 'saint', 'artist', 'savant', 'slayer', 'chef']), { poisoner: pick(1) }), 'monk');
	const kept = ok(until(ok(s, pick(3)), 'fang-gu'), pick(3));
	assert.deepEqual([kept.seats[3].character, alive(kept, 0), alive(kept, 3)], ['saint', true, true]);
	const later = dawn(dusk(ok(autoNight(kept), { type: 'end-night' })), { poisoner: pick(1), monk: pick(4), 'fang-gu': pick(3) });
	assert.deepEqual([later.seats[3].character, later.seats[3].alignment, alive(later, 0), alive(later, 3)], ['fang-gu', 'evil', false, true]);
});
test('SNV-MODEL-SAVANT-ARTIST: they never wake; what they are told by day is written down', () => {
	const s = begin(['imp', 'poisoner', 'savant', 'artist', 'empath', 'slayer', 'monk']);
	assert.ok(!steps(s).some((x) => /^(savant|artist)/.test(x)));
	ok(dawn(s, { poisoner: pick(1) }), { type: 'note', text: 'P2 was told two things' });
});
test('SNV-MODEL-SWEETHEART: the Storyteller chooses who is drunk, from then on', () => {
	const s = until(execute(dawn(begin(['imp', 'poisoner', 'sweetheart', 'empath', 'artist', 'savant', 'slayer', 'chef']), { poisoner: pick(1) }), 2, 3), 'sweetheart');
	let t = ok(s, pick(4));
	assert.equal(G.isDrunk(t, 4), true);
	t = dusk(dawn(t, { poisoner: pick(1), imp: pick(5) }));
	assert.equal(G.isDrunk(t, 4), true);
});

// ---- the others ---------------------------------------------------------------------------------------------

test('EXP-STEWARD / EXP-KNIGHT / EXP-NOBLE / EXP-SHUGENJA: once, and truly; made mid-game, that night', () => {
	const s = begin(['imp', 'poisoner', 'steward', 'knight', 'noble', 'shugenja', 'pit-hag', 'chef', 'saint'], { bluffs: ['monk', 'soldier', 'artist'] });
	for (const c of ['steward:2', 'knight:3', 'noble:4', 'shugenja:5']) assert.ok(steps(s).includes(c), c);
	assert.deepEqual([truth(s, 2, 'steward', { kind: 'seen', player: 7 } as Info), truth(s, 2, 'steward', { kind: 'seen', player: 1 } as Info)], [true, false]);
	const two = night(s, { poisoner: pick(1), 'pit-hag': none });
	assert.ok(!steps(two).some((x) => /^(steward|knight|noble|shugenja)/.test(x)), 'never again');
	const made = ok(until(night(begin(['imp', 'poisoner', 'pit-hag', 'chef', 'artist', 'savant', 'slayer']), { poisoner: pick(1), 'pit-hag': none }), 'pit-hag'), { type: 'choose', targets: [3], character: 'steward' });
	assert.ok(steps(made).includes('steward:3'), steps(made).join());
	const kinds = (role: string, seat: number) => G.infoCandidates(s, role, seat, []).filter((c) => truth(s, seat, role, c.info));
	for (const { info } of kinds('knight', 3)) assert.ok(!JSON.stringify(info).match(/"players":\[[^\]]*\b0\b/), 'neither is the Demon');
	for (const { info } of kinds('noble', 4)) assert.equal((info as { players: number[] }).players.filter((x) => s.seats[x].alignment === 'evil').length, 1);
});
test('EXP-HIGH-PRIESTESS / EXP-GENERAL: any answer is the Storyteller\u2019s to give', () => {
	const s = begin(['imp', 'poisoner', 'high-priestess', 'general', 'artist', 'savant', 'slayer']);
	for (const player of [0, 1, 3, 4]) assert.equal(truth(s, 2, 'high-priestess', { kind: 'seen', player } as Info), true);
	for (const side of ['good', 'evil', 'neither'] as const) assert.equal(truth(s, 3, 'general', { kind: 'winning', side } as Info), true);
	assert.ok(steps(night(s, { poisoner: pick(1) })).includes('general:3'), 'every night');
});
test('EXP-VILLAGE-IDIOT: with more than one, exactly one of them is drunk', () => {
	const id = G.customScriptId(['village-idiot', 'chef', 'monk', 'artist', 'savant', 'slayer', 'soldier', 'empath', 'fool', 'saint', 'klutz', 'poisoner', 'witch', 'imp']);
	let more = 0;
	for (let k = 0; k < 200; k++) {
		const r = G.performAll(G.emptyState(), [{ type: 'create', names: Array.from({ length: 9 }, (_, i) => 'P' + i), scriptId: id }, G.randomDeal(G.getScript(id), 9, k)]);
		assert.ok(r.ok);
		const idiots = r.state.seats.filter((x) => x.character === 'village-idiot').map((x) => x.id);
		if (idiots.length > 1) more++;
		assert.ok(idiots.length <= 3);
		if (idiots.length) assert.equal(idiots.filter((x) => G.isDrunk(r.state, x)).length, idiots.length > 1 ? 1 : 0);
	}
	assert.ok(more > 5);
});
test('EXP-LIL-MONSTA: whoever minds it is the Demon: executed, evil has lost', () => {
	let s = begin(['poisoner', 'witch', 'chef', 'monk', 'artist', 'savant', 'slayer', 'empath'], { monsta: true, bluffs: ['fool', 'soldier', 'tea-lady'] });
	s = dawn(s, { 'lil-monsta': pick(1), poisoner: pick(4), witch: pick(5) });
	assert.equal(s.monsta?.seat, 1);
	assert.equal(truth(s, 7, 'fortune-teller', { kind: 'fortune', players: [1, 2], yes: true }), true);
	over(execute(s, 1, 2), 'good');
});

test('GEN-CHANGE-FIRST-NIGHT: whoever becomes a character who acts only at the start acts that night, once, whichever character it is', () => {
	const once = G.CATALOG.filter((c) => c.firstNight !== null && c.otherNight === null && G.isModelled(c.id) && !['evil-twin', 'marionette', 'boffin'].includes(c.id)).map((c) => c.id);
	assert.ok(once.length >= 14);
	for (const c of once) {
		const { begin: deal } = kit(['imp', 'poisoner', 'pit-hag', 'empath', c]);
		let s = deal(['imp', 'poisoner', 'pit-hag', 'empath', 'artist', 'savant', 'slayer']);
		s = ok(autoNight(s, { poisoner: pick(1), 'pit-hag': { type: 'choose', none: true } } as never), [{ type: 'end-night' }, { type: 'end-day' }]);
		s = ok(until(s, 'pit-hag'), { type: 'choose', targets: [3], character: c } as never);
		assert.ok(steps(s).includes(`${c}:3`), `${c}: ${steps(s)}`);
	}
	// (the Godfather learns the Outsiders)
	const { begin: deal } = kit(['imp', 'poisoner', 'pit-hag', 'empath', 'godfather']);
	let s = deal(['imp', 'poisoner', 'pit-hag', 'empath', 'artist', 'savant', 'slayer']);
	s = ok(autoNight(s, { poisoner: pick(1), 'pit-hag': { type: 'choose', none: true } } as never), [{ type: 'end-night' }, { type: 'end-day' }]);
	s = ok(until(s, 'pit-hag'), { type: 'choose', targets: [3], character: 'godfather' } as never);
	assert.ok(steps(s).includes('godfather-info:3'), String(steps(s)));
});

test('EXP-VILLAGE-IDIOT: the drunk one is chosen, stays drunk when dead, and one more cannot be dealt', () => {
	const { begin: deal } = kit(['imp', 'poisoner', 'village-idiot', 'empath']);
	const at = ['imp', 'poisoner', 'village-idiot', 'village-idiot', 'village-idiot', 'empath', 'savant'];
	assert.throws(() => deal(at, {}), /drunk/);
	const s = deal(at, { drunkIdiot: 3 });
	assert.deepEqual([2, 3, 4].map((x) => G.isDrunk(s, x)), [false, true, false]);
	assert.throws(() => deal(['imp', 'poisoner', 'village-idiot', 'village-idiot', 'village-idiot', 'village-idiot', 'savant'], { drunkIdiot: 3 }), /three/);
});

const at2 = (sheet: string[], cast: string[], c: string, seat: number) => {
	const { begin: deal } = kit(sheet);
	let s = ok(autoNight(deal(cast), { 'pit-hag': { type: 'choose', none: true } } as never), [{ type: 'end-night' }, { type: 'end-day' }]);
	s = ok(until(s, 'pit-hag'), { type: 'choose', targets: [seat], character: c } as never);
	return s;
};
test('SNV-BARBER: one who dies and is made the Barber afterwards gives no swap', () => {
	const { begin: deal } = kit(['imp', 'pit-hag', 'barber', 'empath']);
	let s = execute(ok(autoNight(deal(['imp', 'pit-hag', 'empath', 'artist', 'savant', 'slayer', 'fool'])), { type: 'end-night' }), 3);
	s = ok(until(s, 'pit-hag'), { type: 'choose', targets: [3], character: 'barber' } as never);
	assert.ok(!steps(s).some((x) => x.startsWith('barber') || x.startsWith('shears')), String(steps(s)));
});
test('EXP-PRINCESS: made mid-game, her first day is the day after', () => {
	let s = at2(['imp', 'pit-hag', 'princess', 'empath'], ['imp', 'pit-hag', 'empath', 'artist', 'savant', 'slayer', 'fool'], 'princess', 2);
	s = ok(autoNight(s, { imp: pick(6) } as never), { type: 'end-night' });
	s = execute(s, 3, 2);
	assert.ok(steps(s).includes('princess:2'), String(steps(s)));
});
test('SNV-EVIL-TWIN: twins who come to be on one side: the Evil Twin has another', () => {
	const { begin: deal } = kit(['imp', 'evil-twin', 'empath']);
	const s = ok(autoNight(deal(['imp', 'evil-twin', 'empath', 'artist', 'savant', 'slayer', 'fool'], { evilTwin: 2 })), { type: 'end-night' });
	const q = G.perform(s, { type: 'adjust', seat: 2, alignment: 'evil' });
	assert.equal(!q.ok && q.decision, 'newTwin:1');
	const t = ok(s, { type: 'adjust', seat: 2, alignment: 'evil', evilTwin: 4 });
	assert.deepEqual(t.effects.filter((e) => e.kind === 'twin').map((e) => [e.by, e.target]), [[1, 4]]);
});

const phil = (sheet: string[], cast: string[], c: string) => ok(until(kit(sheet).begin(cast), 'philosopher'), { type: 'choose', character: c } as never);
test('SNV-PHILOSOPHER: they stay the Philosopher, and wake with the ability', () => {
	const s = phil(['imp', 'philosopher', 'empath', 'poisoner'], ['imp', 'philosopher', 'poisoner', 'artist', 'savant', 'slayer', 'fool'], 'empath');
	assert.deepEqual([s.seats[1].character, s.seats[1].believes, s.seats[1].gained?.character], ['philosopher', 'philosopher', 'empath']);
	assert.ok(steps(s).includes('empath:1'), String(steps(s)));
});
test('SNV-PHILOSOPHER: whoever is made the chosen character later is drunk', () => {
	let s = phil(['imp', 'philosopher', 'empath', 'pit-hag'], ['imp', 'philosopher', 'pit-hag', 'artist', 'savant', 'slayer', 'fool'], 'empath');
	s = ok(autoNight(s), [{ type: 'end-night' }, { type: 'end-day' }]);
	s = ok(until(s, 'pit-hag'), { type: 'choose', targets: [4], character: 'empath' } as never);
	assert.equal(s.seats[4].character, 'empath');
	assert.ok(G.isDrunk(s, 4));
});
test('SNV-PHILOSOPHER: poisoned when choosing, they gain nothing, and nobody is drunk by it', () => {
	// (the No Dashii's neighbour)
	const s = phil(['no-dashii', 'philosopher', 'empath', 'poisoner'], ['no-dashii', 'philosopher', 'poisoner', 'empath', 'savant', 'slayer', 'fool'], 'empath');
	assert.equal(s.seats[1].gained?.idle, true);
	assert.ok(!G.hasAbility(s, 1, 'empath') && !G.isDrunk(s, 3));
});
test('SNV-JUGGLER: the same player may be guessed twice; guesses after the first day come to nothing', () => {
	const { begin: deal } = kit(['imp', 'poisoner', 'juggler', 'empath']);
	const day1 = ok(autoNight(deal(['imp', 'poisoner', 'juggler', 'artist', 'savant', 'slayer', 'fool'])), { type: 'end-night' });
	const two: G.Command = { type: 'juggle', by: 2, guesses: [{ player: 0, character: 'imp' }, { player: 0, character: 'poisoner' }] } as never;
	assert.equal(ok(day1, two).effects.filter((e) => e.kind === 'juggled').length, 2);
	assert.ok(!G.perform(day1, { type: 'juggle', by: 2, guesses: [{ player: 0, character: 'imp' }, { player: 0, character: 'imp' }] } as never).ok);
	const day2 = ok(autoNight(ok(day1, { type: 'end-day' }), { imp: pick(6) } as never), { type: 'end-night' });
	assert.equal(ok(day2, two).effects.filter((e) => e.kind === 'juggled').length, 0);
});
test('EXP-FARMER: a Spy may pass for good and become the Farmer, still evil', () => {
	const { begin: deal } = kit(['imp', 'spy', 'farmer', 'empath']);
	let s = ok(autoNight(deal(['imp', 'spy', 'farmer', 'artist', 'savant', 'slayer', 'fool'])), [{ type: 'end-night' }, { type: 'end-day' }]);
	s = ok(until(s, 'imp'), { type: 'choose', targets: [2], newFarmer: 1 } as never);
	assert.deepEqual([s.seats[1].character, s.seats[1].alignment], ['farmer', 'evil']);
});
test('TRAVELLER-SCAPEGOAT: executed in another’s place, the Undertaker sees the Scapegoat, and it is suggested', () => {
	const { begin: deal } = kit(['imp', 'poisoner', 'undertaker', 'empath']);
	let s = ok(autoNight(deal(['imp', 'poisoner', 'undertaker', 'artist', 'savant', 'slayer', 'fool']), { poisoner: pick(6) } as never), { type: 'end-night' });
	s = ok(s, [{ type: 'traveller-joins', name: 'Trav', character: 'scapegoat', alignment: 'good', after: 6 } as never]);
	s = { ...s, lastExecution: { day: 1, seat: 7 } } as typeof s;
	const by = G.advise(s, 'undertaker', 2, []).by;
	assert.deepEqual([...new Set([...by.good, ...by.neutral, ...by.evil].map((c) => c.info.kind === 'character' && c.info.character))], ['scapegoat']);
});
test('a player brought back by hand has their dead vote again, for when they next die', () => {
	const { begin: deal } = kit(['imp', 'poisoner', 'undertaker', 'empath']);
	let s = ok(autoNight(deal(['imp', 'poisoner', 'undertaker', 'artist', 'savant', 'slayer', 'fool'])), { type: 'end-night' });
	s = ok(s, [{ type: 'adjust', seat: 4, alive: false }, { type: 'adjust', seat: 4, ghostVote: false }, { type: 'adjust', seat: 4, alive: true }] as never);
	assert.deepEqual([s.seats[4].alive, s.seats[4].ghostVote], [true, true]);
});
