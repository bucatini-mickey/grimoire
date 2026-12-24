/**
 * rulingdemos.test.ts - the ruling demos (src/ui/rulingdemos.ts, tasks grim-059 and grim-060): each is a whole game made ready,
 * and what its words say the app does is played out here with the commands its steps name, so the words cannot
 * drift from the engine. Also the Storyteller's notes on them (rulingnotes.ts) and their pages (demopages.ts).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as G from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import { DemoTable, RULING_DEMOS, isRulingDemo, rulingDemo } from '../src/ui/rulingdemos.ts';
import { isDemo } from '../src/ui/demo.ts';
import { wakeFor } from '../src/net/views.ts';
import { announce } from '../src/net/announce.ts';
import { ok, refused } from './helpers.ts';

const open = (id: string): GameState => rulingDemo(id)!.build().state;
/** The rest of a night, harmless answers but those given. */
const finish = (s: GameState, by: Record<string, Command> = {}): GameState => { const t = new DemoTable('test'); t.state = s; return t.night(null, by).state; };
const asks = (s: GameState, cmd: Command): string | undefined => { const r = G.perform(s, cmd); assert.ok(!r.ok, `${cmd.type} should have asked`); return r.ok ? undefined : r.decision; };
const alive = (s: GameState, id: number) => s.seats[id].alive;
const everyone = (s: GameState) => s.seats.filter((x) => x.alive).map((x) => x.id);

// ---- all of them -------------------------------------------------------------------------------------

test('the demos have their own short names, and no address of the single-screen demos', () => {
	const ids = RULING_DEMOS.map((d) => d.id);
	assert.equal(new Set(ids).size, ids.length);
	assert.equal(RULING_DEMOS.length, 13);
	for (const d of RULING_DEMOS) {
		assert.match(d.id, /^[a-z]+(-[a-z]+)*$/);
		assert.ok(isRulingDemo(d.id) && rulingDemo(d.id) === d);
		assert.ok(!isDemo(d.id), `${d.id} is also a screen demo`);
		// (the list shows a title and a line whole, on the narrowest page)
		assert.ok(d.title.length <= 36, `${d.id}: title too long for the list`);
		assert.ok(d.about.length <= 72, `${d.id}: about too long for the list`);
		assert.ok(d.steps.length >= 2 && d.now.length >= 2 && d.question.length > 40);
	}
	assert.ok(!isRulingDemo('') && !isRulingDemo('constructor') && !isRulingDemo('bluffs'));
});

test('every demo is built by the commands play uses: its log replays to the same game, and it builds the same each time', () => {
	for (const d of RULING_DEMOS) {
		const a = d.build(), b = d.build();
		assert.deepEqual(G.replay(a.events), a.state, d.id);
		assert.deepEqual(a.state, b.state, d.id);
		assert.notEqual(a.state.phase.kind, 'setup');
		assert.notEqual(a.state.phase.kind, 'over', `${d.id} opens with the game still to play`);
	}
});

test('every demo opens where its steps begin', () => {
	const at: Record<string, [string, number, string | null]> = {
		'spy-recluse-night': ['night', 1, 'washerwoman:4'],
		'spy-recluse-day': ['day', 1, null],
		'pit-hag-evil-twin': ['night', 2, 'pit-hag:1'],
		'exorcist-pukka': ['night', 2, 'exorcist:4'],
		'exorcist-shabaloth': ['night', 3, 'exorcist:4'],
		'mastermind-day': ['day', 1, null],
		'goon-turns': ['night', 2, 'sailor:4'],
		'madness': ['day', 1, null],
		'mayor-vortox': ['day', 2, null],
		'fang-gu-innkeeper': ['night', 2, 'innkeeper:3'],
		'courtier-mastermind': ['day', 1, null],
		'shabaloth-demon': ['night', 3, 'shabaloth:1'],
		'pit-hag-zombuul': ['night', 3, 'pit-hag:1']
	};
	for (const d of RULING_DEMOS) {
		const s = d.build().state, want = at[d.id];
		assert.ok(want, `${d.id} is not in this table`);
		const p = s.phase as { kind: string; n: number };
		assert.deepEqual([p.kind, p.n, s.phase.kind === 'night' ? G.nextStep(s)?.id ?? null : null], want, d.id);
	}
});

test('the words only name players of that game, and say what each is', () => {
	const NAMES = ['Ada', 'Bram', 'Cael', 'Dorn', 'Esme', 'Fenn', 'Gwen', 'Hal', 'Isolde', 'Juno'];
	for (const d of RULING_DEMOS) {
		const s = d.build().state;
		const words = [d.question, ...d.steps, ...d.now, ...(d.options ?? [])].join('\n');
		for (const m of words.matchAll(/\b(Ada|Bram|Cael|Dorn|Esme|Fenn|Gwen|Hal|Isolde|Juno)\b/g)) assert.ok(NAMES.indexOf(m[1]) < s.seats.length, `${d.id}: ${m[1]} is not at this table`);
		// "Esme (the Exorcist)": the character in brackets is the one that player is.
		for (const m of words.matchAll(/\b([A-Z][a-z]+) \(the ([^)]+)\)/g)) {
			const seat = s.seats.find((x) => x.name === m[1]);
			if (!seat) continue;
			assert.equal(G.charDef(G.getScript(s.scriptId), seat.character).name, m[2], `${d.id}: ${m[1]}`);
		}
	}
});

// ---- the Spy and the Recluse ---------------------------------------------------------------------------

test('spy-recluse-night: the answers on offer follow how a Spy and a Recluse may register', () => {
	const s = open('spy-recluse-night');
	// 1 Bram the Spy, 2 Cael the Recluse; 3 Empath, 4 Washerwoman, 5 Investigator, 6 Chef, 7 Fortune Teller
	const tb = G.getScript('trouble-brewing');
	const ww = G.infoCandidates(s, 'washerwoman', 4, []);
	assert.ok(ww.some((c) => c.truthful && c.info.kind === 'pair' && c.info.players.includes(1) && c.info.character !== 'spy' && G.charDef(tb, c.info.character).team === 'townsfolk' && /registration/.test(c.why)), 'the Spy shown as a Townsfolk');
	const inv = G.infoCandidates(s, 'investigator', 5, []);
	assert.ok(inv.some((c) => c.truthful && c.info.kind === 'pair' && c.info.players.includes(2) && G.charDef(tb, c.info.character).team === 'minion' && !s.seats.some((x) => x.character === (c.info as { character: string }).character)), 'the Recluse shown as a Minion that is not in play');
	for (const c of [...ww, ...inv]) assert.ok(['neutral', 'good', 'evil'].includes(c.lean) && c.why.length > 5, 'every answer says who it helps and why');
	assert.deepEqual(G.chefNumbers(s), [0, 1, 2]);
	assert.deepEqual(G.empathNumbers(s, 3), [0, 1]);
	assert.deepEqual(G.fortuneAnswers(s, [2, 5]), [true, false], 'the Recluse may read as the Demon: yes and no are both true');
	// a drunk or poisoned Spy or Recluse counts only as themself
	const p = ok(s, [{ type: 'set-poison', target: 1 }]);
	assert.deepEqual(G.registrations(p, 1).characters, ['spy']);
	const q = ok(s, [{ type: 'set-poison', target: 2 }]);
	assert.deepEqual(G.registrations(q, 2).alignments, ['good']);
	// and the night can be played through with any of the answers
	const done = finish(s);
	assert.equal(G.nextStep(done), null);
});

test('spy-recluse-day: the Virgin and the Slayer ask whether the Spy is a Townsfolk and the Recluse the Demon', () => {
	const s = open('spy-recluse-day');
	// 1 Bram the Spy, 2 Cael the Recluse, 3 Dorn the Virgin, 4 Esme the Slayer
	assert.equal(s.day!.stage, 'nominations');
	assert.equal(everyone(s).length, 8);
	const nominate: Command = { type: 'nominate', nominator: 1, nominee: 3 };
	assert.equal(asks(s, nominate), 'nominatorIsTownsfolk');
	const yes = ok(s, { ...nominate, nominatorIsTownsfolk: true });
	assert.ok(!alive(yes, 1) && yes.day!.executed === 1 && yes.spent.includes('3:virgin'));
	refused(yes, { type: 'nominate', nominator: 0, nominee: 5 }, /no more nominations/);
	const no = ok(s, { ...nominate, nominatorIsTownsfolk: false });
	assert.ok(alive(no, 1) && no.day!.executed === null && no.spent.includes('3:virgin'), 'spent either way');
	const shoot: Command = { type: 'slay', by: 4, target: 2 };
	assert.equal(asks(s, shoot), 'targetIsDemon');
	const hit = ok(s, { ...shoot, targetIsDemon: true });
	assert.ok(!alive(hit, 2) && hit.phase.kind === 'day' && hit.spent.includes('4:slayer'));
	const miss = ok(s, { ...shoot, targetIsDemon: false });
	assert.ok(alive(miss, 2) && miss.spent.includes('4:slayer'), 'spent either way');
	// drunk or poisoned: simply themself, no question
	ok(ok(s, { type: 'set-poison', target: 1 }), nominate);
	ok(ok(s, { type: 'set-poison', target: 2 }), shoot);
});

// ---- the Pit-Hag and the Evil Twin -----------------------------------------------------------------------

test('pit-hag-evil-twin: the new Evil Twin keeps their side, any other good player may be the twin, and both are told once', () => {
	const s = open('pit-hag-evil-twin');
	// 1 Bram the Pit-Hag; Esme (4) becomes the Evil Twin; Fenn (5) is their twin
	const hag: Command = { type: 'choose', target: 4, character: 'evil-twin' };
	assert.equal(asks(s, hag), 'newTwin:4');
	assert.deepEqual(G.twinOptions(s, 4), [2, 3, 5, 6], 'any other good player');
	refused(s, { ...hag, evilTwin: 0 } as Command, /good player/);
	refused(s, { ...hag, evilTwin: 4 } as Command, /good player/);
	const t = ok(s, { ...hag, evilTwin: 5 } as Command);
	assert.equal(t.seats[4].character, 'evil-twin');
	assert.equal(t.seats[4].alignment, 'good', 'a Pit-Hag changes a character, not a side');
	assert.deepEqual(G.twinsOf(t, 4), [5]);
	// each is told on their own wake, once: the name and the character, or the name only
	const twinLines = (state: GameState, seat: number) => { const w = wakeFor(state, G.nightSteps(state).find((x) => x.seat === seat && !x.done)!); return w.twin?.flatMap((x) => x.lines) ?? null; };
	assert.deepEqual(twinLines(t, 4), ['Fenn', 'Clockmaker']);
	assert.deepEqual(twinLines(t, 5), ['Esme', 'Evil Twin']);
	const names = ok(t, { type: 'set-twin-info', namesOnly: true });
	assert.deepEqual([twinLines(names, 4), twinLines(names, 5)], [['Fenn'], ['Esme']]);
	const told = G.nightSteps(t).filter((x) => !x.done && x.kind === 'told').map((x) => x.seat).sort();
	assert.deepEqual(told, [4, 5]);
	// no one else is told anything of twins
	for (const x of G.nightSteps(t)) if (!x.done && x.seat !== 4 && x.seat !== 5) assert.equal(wakeFor(t, x).twin, undefined, x.id);
	// ...and it is the end of the night with them told once each
	const dawn = ok(finish(t, { 'no-dashii': { type: 'choose', target: 2 } }), { type: 'end-night' });
	assert.ok(!G.hasNews(dawn, 4) && !G.hasNews(dawn, 5));
	// good cannot win while both live; the good twin executed: evil wins
	const day = ok(dawn, { type: 'open-nominations' });
	const out = ok(day, [{ type: 'nominate', nominator: 6, nominee: 5 }, { type: 'vote', voters: everyone(day) }, { type: 'end-day' }]);
	assert.ok(out.phase.kind === 'over' && out.phase.winner === 'evil' && /good twin/.test(out.phase.reason));
	// ...and with both twins alive, the Demon's execution does not give good the game
	const demon = ok(day, [{ type: 'nominate', nominator: 6, nominee: 0 }, { type: 'vote', voters: everyone(day) }, { type: 'end-day' }]);
	assert.equal(demon.phase.kind, 'night', 'good cannot win while both twins live');
});

// ---- the Exorcist ---------------------------------------------------------------------------------------

test('exorcist-pukka: the Pukka does not wake, and the Storyteller rules whether its earlier victim dies', () => {
	const s = open('exorcist-pukka');
	// 0 Ada the Pukka, 2 Cael its victim of night 1, 4 Esme the Exorcist
	assert.ok(G.isPoisoned(s, 2));
	const c = ok(s, { type: 'choose', target: 0 });
	assert.equal(G.nextStep(c)?.id, 'exorcised:0');
	assert.equal(asks(c, { type: 'acknowledge' }), 'exorcised');
	// the first button: stays poisoned, no death; it dies on the Pukka's next turn as usual
	const idle = ok(c, { type: 'acknowledge', exorcised: 'idle' });
	assert.ok(alive(idle, 2) && G.isPoisoned(idle, 2));
	assert.ok(!idle.night!.done.includes('pukka:0'), 'the Pukka did not wake');
	assert.equal(idle.effects.filter((e) => e.kind === 'poisoned' && e.role === 'pukka').length, 1, 'no one new is poisoned');
	const next = finish(ok(finish(idle), [{ type: 'end-night' }, { type: 'end-day' }]), { pukka: { type: 'choose', target: 6 }, exorcist: { type: 'choose', target: 5 } });
	assert.ok(!alive(next, 2), 'dead on the Pukka’s next turn');
	// the other: the earlier victim dies now, and the poison ends
	const acts = ok(c, { type: 'acknowledge', exorcised: 'acts' });
	assert.ok(!alive(acts, 2) && !G.isPoisoned(acts, 2));
	// no question with no earlier victim (they died some other way) or for a drunk or poisoned Pukka
	ok(ok(s, [{ type: 'adjust', seat: 2, alive: false }, { type: 'choose', target: 0 }]), { type: 'acknowledge' });
	const drunk = ok(s, [{ type: 'set-poison', target: 0 }, { type: 'choose', target: 0 }]);
	ok(drunk, { type: 'acknowledge' });
});

test('exorcist-shabaloth: the Shabaloth does not wake, and the Storyteller rules whether one of last night’s dead comes back', () => {
	const s = open('exorcist-shabaloth');
	// 0 Ada the Shabaloth killed Cael (2) and Gwen (6) last night; 4 Esme the Exorcist
	assert.ok(!alive(s, 2) && !alive(s, 6) && alive(s, 0));
	const c = ok(s, { type: 'choose', target: 0 });
	assert.equal(asks(c, { type: 'acknowledge' }), 'exorcised');
	const idle = ok(c, { type: 'acknowledge', exorcised: 'idle' });
	assert.ok(!alive(idle, 2) && !alive(idle, 6));
	assert.ok(!idle.effects.some((e) => e.kind === 'chose-last' && e.role === 'shabaloth'), 'it forgets whom it chose last night');
	assert.equal(asks(c, { type: 'acknowledge', exorcised: 'acts' }), 'regurgitate');
	assert.ok(alive(ok(c, { type: 'acknowledge', exorcised: 'acts', regurgitate: 2 }), 2));
	assert.ok(alive(ok(c, { type: 'acknowledge', exorcised: 'acts', regurgitate: 6 }), 6));
	const none = ok(c, { type: 'acknowledge', exorcised: 'acts', regurgitate: null });
	assert.ok(!alive(none, 2) && !alive(none, 6));
	refused(c, { type: 'acknowledge', exorcised: 'acts', regurgitate: 4 }, /Only a dead player the Shabaloth chose/);
	assert.ok(!c.night!.done.includes('shabaloth:0'), 'the Shabaloth did not wake');
	// no question when none of them is dead, or when the Shabaloth is drunk or poisoned
	const living = ok(s, [{ type: 'adjust', seat: 2, alive: true }, { type: 'adjust', seat: 6, alive: true }, { type: 'choose', target: 0 }]);
	ok(living, { type: 'acknowledge' });
	ok(ok(s, [{ type: 'set-poison', target: 0 }, { type: 'choose', target: 0 }]), { type: 'acknowledge' });
});

// ---- the Mastermind ---------------------------------------------------------------------------------------

test('mastermind-day: the Demon’s execution does not end the game; the next day’s execution loses it for the executed team', () => {
	const s = open('mastermind-day');
	// 0 Ada the Po on the block, 1 Bram the Mastermind, 4 Esme the Pacifist, 5 Fenn the Fool
	assert.deepEqual([s.day!.block, s.day!.highest], [0, 4]);
	const dusk = G.perform(s, { type: 'end-day' });
	assert.ok(dusk.ok);
	if (!dusk.ok) return;
	const night = dusk.state;
	assert.ok(!alive(night, 0));
	assert.equal(night.phase.kind, 'night', 'the game goes on');
	assert.deepEqual(night.mastermind, { day: 2 });
	// the room is told of the execution, and nothing more
	const said = (announce(s, dusk.events, night) ?? []).flatMap((b) => b.lines).join(' ');
	assert.ok(said.includes('Ada'), 'told Ada was executed');
	assert.ok(!/mastermind|extra|one more day/i.test(said));
	assert.equal(G.nextStep(night)?.kind, 'chambermaid');
	const day2 = ok(finish(night), [{ type: 'end-night' }, { type: 'open-nominations' }]);
	assert.equal(day2.phase.kind, 'day');
	const execute = (nominee: number) => ok(day2, [{ type: 'nominate', nominator: 2, nominee }, { type: 'vote', voters: [2, 3, 4, 5] }, { type: 'end-day' }]);
	const winner = (st: GameState) => (st.phase.kind === 'over' ? st.phase.winner : null);
	assert.equal(winner(execute(4)), 'evil', 'a good player, even the Pacifist');
	assert.equal(winner(execute(5)), 'evil', 'a good player, even the Fool');
	assert.equal(winner(execute(1)), 'good', 'the Mastermind');
	assert.equal(winner(ok(day2, { type: 'end-day' })), 'good', 'no one');
	// a poisoned Mastermind gives no extra day
	const frail = ok(s, [{ type: 'set-poison', target: 1 }, { type: 'end-day' }]);
	assert.equal(winner(frail), 'good');
});

// ---- the Goon ----------------------------------------------------------------------------------------------

test('goon-turns: only the first to choose the Goon each night is caught', () => {
	const s = open('goon-turns');
	// 0 Ada the Pukka (poisoned Gwen, 6, on night 1), 1 Bram the Devil's Advocate, 3 Dorn the Goon, 4 Esme the Sailor
	assert.ok(G.isPoisoned(s, 6));
	const drunk = (st: GameState, id: number, by: string) => st.effects.some((e) => e.kind === 'drunk' && e.target === id && e.role === by);
	const sailor = (target: number): Command => ({ type: 'choose', target, drunk: 4 });
	// (a) the Sailor, the Devil's Advocate and the Pukka all choose the Goon
	const a = finish(s, { sailor: sailor(3), 'devils-advocate': { type: 'choose', target: 3 }, pukka: { type: 'choose', target: 3 } });
	assert.ok(drunk(a, 4, 'goon') && !drunk(a, 1, 'goon') && !drunk(a, 0, 'goon'));
	assert.equal(a.seats[3].alignment, 'good');
	// (b) the Sailor chooses Fenn, the Devil's Advocate the Goon
	const b = finish(s, { sailor: sailor(5), 'devils-advocate': { type: 'choose', target: 3 }, pukka: { type: 'choose', target: 2 } });
	assert.ok(drunk(b, 1, 'goon') && b.seats[3].alignment === 'evil');
	assert.ok(!alive(b, 6), 'the Pukka works: its earlier victim dies');
	// (c) only the Pukka chooses the Goon: drunk, nothing poisoned, the earlier victim lives
	const c = finish(s, { sailor: sailor(5), 'devils-advocate': { type: 'choose', target: 2 }, pukka: { type: 'choose', target: 3 } });
	assert.ok(drunk(c, 0, 'goon') && c.seats[3].alignment === 'evil');
	assert.ok(alive(c, 6), 'its earlier victim lives');
	assert.deepEqual(c.effects.filter((e) => e.kind === 'poisoned' && e.role === 'pukka').map((e) => e.target), [6], 'no one new is poisoned (and the old poison waits while the Pukka is drunk)');
	// caught even if already poisoned
	const frail = finish(ok(s, { type: 'set-poison', target: 1 }), { sailor: sailor(5), 'devils-advocate': { type: 'choose', target: 3 }, pukka: { type: 'choose', target: 2 } });
	assert.ok(drunk(frail, 1, 'goon') && frail.seats[3].alignment === 'evil');
	// the Goon is not told
	for (const st of [a, b, c]) {
		assert.ok(!G.hasNews(st, 3));
		assert.ok(!G.nightSteps(st).some((x) => x.kind === 'told' && x.seat === 3));
	}
});

// ---- madness ----------------------------------------------------------------------------------------------

test('madness: an ordinary execution and the day’s one, by day or at night', () => {
	const s = open('madness');
	// 0 Ada the Fang Gu, 1 Bram the Cerenovus, 2 Cael the Mutant, 3 Dorn made mad as the Sage
	assert.deepEqual(s.effects.filter((e) => e.kind === 'mad').map((e) => [e.target, e.note]), [[3, 'sage']]);
	const day = ok(s, { type: 'madness', seat: 2 });
	assert.ok(!alive(day, 2) && day.day!.executed === 2);
	refused(day, { type: 'madness', seat: 3 }, /already been executed/);
	// a Demon executed for madness ends the game
	const won = ok(s, { type: 'madness', seat: 0 });
	assert.ok(won.phase.kind === 'over' && won.phase.winner === 'good');
	// at night it counts for the day just ended
	const night = ok(s, { type: 'end-day', executionSurvives: false });
	assert.equal(night.night!.dayExecuted, null);
	const exe = G.perform(night, { type: 'madness', seat: 2 });
	assert.ok(exe.ok);
	if (!exe.ok) return;
	const t = exe.state;
	assert.ok(!alive(t, 2) && t.night!.dayExecuted === 2 && t.lastExecution?.day === 1 && t.lastExecution.seat === 2);
	refused(t, { type: 'madness', seat: 3 }, /already executed on the day/);
	// the room hears at dawn
	const late = finish(t, { cerenovus: { type: 'choose', target: 5, character: 'dreamer' }, 'fang-gu': { type: 'choose', target: 6 } });
	assert.equal(announce(night, exe.events, t), null, 'nothing is said at night');
	const morning = G.perform(late, { type: 'end-night' });
	assert.ok(morning.ok);
	if (morning.ok) assert.ok((announce(late, morning.events, morning.state) ?? []).flatMap((b) => b.lines).join(' ').includes('Cael'), 'told at dawn');
	// and a day that already had its execution cannot have it at night
	const executed = ok(s, [{ type: 'madness', seat: 2 }, { type: 'end-day', executionSurvives: false }]);
	refused(executed, { type: 'madness', seat: 3 }, /already executed on the day/);
	// not on night 1
	const first = new DemoTable('first').deal('sects-and-violets', ['fang-gu', 'cerenovus', 'mutant', 'dreamer', 'oracle', 'sage', 'clockmaker']).state;
	refused(first, { type: 'madness', seat: 2 }, /No day has passed/);
});

// ---- the questions the rules leave open (grim-060) ---------------------------------------------------------

test('the open questions list the ways they could go, one of them what the app does; the first eight list none', () => {
	const asked = RULING_DEMOS.filter((d) => d.options);
	assert.deepEqual(asked.map((d) => d.id), ['mayor-vortox', 'fang-gu-innkeeper', 'courtier-mastermind', 'shabaloth-demon', 'pit-hag-zombuul']);
	for (const d of asked) {
		assert.ok(d.options!.length >= 2 && d.options!.length <= 4, d.id);
		assert.equal(d.options!.filter((o) => o.includes('(what the app does)')).length, 1, d.id);
	}
});

test('none of the pairs asked about has an official jinx', () => {
	const jinxes = JSON.parse(readFileSync(new URL('../docs/rules/jinx-pairs.json', import.meta.url), 'utf8')) as { id: string; with: string[] }[];
	const jinxed = (a: string, b: string) => jinxes.some((j) => (j.id === a && j.with.includes(b)) || (j.id === b && j.with.includes(a)));
	for (const [a, b] of [['mayor', 'vortox'], ['fanggu', 'innkeeper'], ['courtier', 'mastermind'], ['shabaloth', 'scarletwoman'], ['pithag', 'zombuul']]) assert.ok(!jinxed(a, b), `${a} and ${b}`);
});

test('mayor-vortox: three alive and no execution: the Mayor wins before the Vortox’s rule is looked at', () => {
	const s = open('mayor-vortox');
	// 0 Ada the Vortox, 2 Cael the Mayor, 3 Dorn the Slayer
	assert.deepEqual(everyone(s), [0, 2, 3]);
	assert.deepEqual([s.day!.stage, s.day!.block, s.day!.executed], ['nominations', null, null]);
	const end = (st: GameState) => { const over = ok(st, { type: 'end-day' }).phase; assert.ok(over.kind === 'over'); return over.kind === 'over' ? [over.winner, over.reason] : []; };
	const [winner, reason] = end(s);
	assert.ok(winner === 'good' && /Mayor/.test(reason));
	// the Vortox's rule on its own: the Mayor poisoned
	const [alone, why] = end(ok(s, { type: 'set-poison', target: 2 }));
	assert.ok(alone === 'evil' && /Vortox/.test(why));
	// a drunk or poisoned Vortox has no such rule: the Mayor does
	assert.equal(end(ok(s, { type: 'set-poison', target: 0 }))[0], 'good');
});

test('fang-gu-innkeeper: a Fang Gu kept safe still jumps and dies; an Outsider kept safe does not turn', () => {
	const s = open('fang-gu-innkeeper');
	// 0 Ada the Fang Gu, 2 Cael the Klutz, 3 Dorn the Innkeeper, 4 Esme the Soldier (the drunk one)
	const keep = (who: number, drunk = 4): Command => ({ type: 'choose', targets: [who, 4], drunk });
	const jump: Command = { type: 'choose', target: 2 };
	const on = ok(s, [keep(0), jump]);
	assert.ok(!alive(on, 0), 'the Fang Gu dies, kept safe or not');
	assert.deepEqual([on.seats[2].character, on.seats[2].alignment, alive(on, 2)], ['fang-gu', 'evil', true]);
	// the Outsider kept safe: no death, no turn, and the jump still to come
	const safe = ok(s, [keep(2), jump]);
	assert.ok(alive(safe, 0) && alive(safe, 2) && safe.seats[2].character === 'klutz');
	assert.ok(!safe.spent.some((x) => x.endsWith(':fang-gu')));
	// the Fang Gu made the drunk one: nothing at all
	const dull = ok(s, [keep(0, 0), jump]);
	assert.ok(alive(dull, 0) && alive(dull, 2) && dull.seats[2].character === 'klutz');
	// for comparison: an Imp the Innkeeper keeps safe may choose itself, and nothing comes of it
	const cast = ['imp', 'scarlet-woman', 'innkeeper', 'slayer', 'virgin', 'mayor', 'monk'];
	const t = new DemoTable('imp').deal(G.customScriptId([...cast, 'soldier', 'chef', 'sage']), cast);
	const itself = ok(t.night(null).dawn().dusk().night('innkeeper').state, { type: 'choose', targets: [0, 3], drunk: 3 });
	const after = ok(finish(itself, { monk: { type: 'choose', target: 4 }, imp: { type: 'choose', target: 0 } }), { type: 'end-night' });
	assert.ok(alive(after, 0) && after.seats[1].character === 'scarlet-woman');
});

test('courtier-mastermind: the Pukka’s death frees the Courtier before the Mastermind is looked at', () => {
	const s = open('courtier-mastermind');
	// 0 Ada the Pukka on the block, 1 Bram the Mastermind, 2 Cael the Courtier
	assert.ok(G.isPoisoned(s, 2) && !G.isDroisoned(s, 1), 'the Courtier poisoned, the Mastermind sober');
	assert.deepEqual([s.day!.block, s.day!.highest], [0, 4]);
	const out = ok(s, { type: 'end-day' });
	assert.ok(out.phase.kind === 'over' && out.phase.winner === 'good');
	assert.ok(G.isDrunk(out, 1) && !G.isPoisoned(out, 2), 'the Courtier well again, and the Mastermind drunk');
	// the Courtier killed by hand: the drunkenness is gone, and play goes on
	const on = ok(s, [{ type: 'adjust', seat: 2, alive: false }, { type: 'end-day' }]);
	assert.ok(on.phase.kind === 'night' && !!on.mastermind);
	// the like case: a poisoned Minstrel, and the Poisoner executed
	const cast = ['imp', 'poisoner', 'minstrel', 'slayer', 'virgin', 'soldier', 'chef'];
	const t = new DemoTable('minstrel').deal(G.customScriptId([...cast, 'mayor', 'monk', 'empath']), cast);
	t.night(null, { poisoner: { type: 'choose', target: 2 } }).dawn().do({ type: 'open-nominations' }, { type: 'nominate', nominator: 3, nominee: 1 }, { type: 'vote', voters: [2, 3, 4, 5] });
	assert.ok(G.isPoisoned(t.state, 2));
	assert.ok(ok(t.state, { type: 'end-day' }).effects.some((e) => e.kind === 'drunk' && e.role === 'minstrel'), 'the Minstrel’s ability works');
});

test('shabaloth-demon: the dead first Shabaloth may come back, is woken that night, and both must die', () => {
	const s = open('shabaloth-demon');
	// 0 Ada the first Shabaloth (executed), 1 Bram the Shabaloth now (the Scarlet Woman), 2 Cael the Slayer
	assert.ok(!alive(s, 0) && !alive(s, 2) && s.seats[1].character === 'shabaloth');
	const pick: Command = { type: 'choose', targets: [3, 4] };
	assert.equal(asks(s, pick), 'regurgitate');
	const back = ok(s, { ...pick, regurgitate: 0 } as Command);
	assert.deepEqual([alive(back, 0), back.seats[0].character, back.seats[0].alignment], [true, 'shabaloth', 'evil']);
	assert.equal(G.nextStep(back)?.id, 'shabaloth:0', 'woken this same night');
	const twice = ok(back, { type: 'choose', targets: [5, 6] });
	assert.ok([3, 4, 5, 6].every((i) => !alive(twice, i)), 'four in one night');
	// the Slayer instead, or no one
	assert.ok(alive(ok(s, { ...pick, regurgitate: 2 } as Command), 2));
	assert.ok(!alive(ok(s, { ...pick, regurgitate: null } as Command), 0));
	// good must kill both: either one executed, the game goes on
	const day = ok(back, [{ type: 'skip', reason: 'test' }, { type: 'end-night' }, { type: 'open-nominations' }]);
	for (const nominee of [0, 1]) assert.equal(ok(day, [{ type: 'nominate', nominator: 5, nominee }, { type: 'vote', voters: everyone(day) }, { type: 'end-day' }]).phase.kind, 'night');
});

test('pit-hag-zombuul: a seeming-dead Zombuul made the Soldier is not safe, though a living player is', () => {
	const s = open('pit-hag-zombuul');
	// 0 Ada the Zombuul (seems dead), 1 Bram the Pit-Hag, 2 Cael the Imp, 3 Dorn the Slayer
	assert.ok(!alive(s, 0) && s.seats[0].undead && s.seats[2].character === 'imp');
	const hag = (target: number, character = 'soldier'): Command => ({ type: 'choose', target, character });
	/** On to the Imp's turn, and its choice. */
	const imp = (from: GameState, target: number): GameState => { const t = new DemoTable('test'); t.state = from; return ok(t.night('imp').state, { type: 'choose', target }); };
	const made = ok(s, hag(0));
	assert.ok(made.seats[0].character === 'soldier' && made.seats[0].undead, 'still seems dead');
	assert.equal(G.nextStep(made)?.id, 'told:0', 'told of the change');
	assert.ok(!G.reallyAlive(imp(made, 0), 0), 'the Imp kills them');
	// until then they are one of the living: Imp, Minstrel, Mayor and they; one killed leaves three, and the game goes on
	const few = ok(made, [1, 3, 4, 5, 6, 7].map((seat): Command => ({ type: 'adjust', seat, alive: false })));
	assert.notEqual(imp(few, 8).phase.kind, 'over');
	// a living player made the Soldier is safe
	assert.ok(alive(imp(ok(s, hag(3)), 3), 3));
	// the Sailor and the Fool do save one who seems dead
	for (const role of ['sailor', 'fool']) assert.ok(G.reallyAlive(imp(ok(s, hag(0, role)), 0), 0), role);
});
