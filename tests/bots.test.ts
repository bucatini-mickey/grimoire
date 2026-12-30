/** The practice table's players: what they read, what they believe, how they lie, and whole games of it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as G from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { fits, madeUp, readWake } from '../src/bots/clue.ts';
import type { Seen } from '../src/bots/clue.ts';
import { CAST, LEVELS, WEAR } from '../src/bots/cast.ts';
import { Mind, newMemory } from '../src/bots/mind.ts';
import { gather, Table } from '../src/bots/table.ts';
import { words } from '../src/bots/talk.ts';
import { GAPS, MANNER } from '../src/bots/manner.ts';
import { cleanLook } from '../src/town/avatar.ts';
import type { Look } from '../src/town/avatar.ts';
import { play } from '../tools/bots/play.ts';

const seen = (n: number, dead: number[] = []): Seen => ({ order: Array.from({ length: n }, (_, i) => i), dead, voters: [], nominators: [], executed: null });
const deal = (characters: string[]) => {
	const names = characters.map((_, i) => CAST[i].name);
	const r = G.performAll(G.emptyState(), [{ type: 'create', names, scriptId: 'trouble-brewing' }, { type: 'assign', characters, bluffs: ['soldier', 'chef', 'librarian'], redHerring: 0, allowNonstandard: true }, { type: 'begin' }]);
	assert.ok(r.ok, r.ok ? '' : r.error);
	return r.state;
};

test('a clue is read off the page as the player would read it', () => {
	const s = deal(['washerwoman', 'empath', 'fortune-teller', 'monk', 'virgin', 'poisoner', 'imp']), sheet = V.scriptSheet(s);
	const read = (kind: string, info: G.Info) => { const step = G.nightSteps(s).find((x) => x.kind === kind)!; return readWake(V.wakeFor(s, step, info), 1, s.seats, sheet, seen(7)); };
	const pair = read('washerwoman', { kind: 'pair', players: [1, 3], character: 'empath' })!;
	assert.deepEqual([pair.kind, [...pair.players].sort(), pair.characters], ['pair', [1, 3], ['empath']]);
	assert.equal(read('empath', { kind: 'number', value: 1 })!.value, 1);
	const f = read('fortune-teller', { kind: 'fortune', players: [4, 6], yes: true })!;
	assert.deepEqual([f.kind, [...f.players].sort(), f.yes], ['fortune', [4, 6], true]);
});

test('a made-up clue is true of the story it was made for', () => {
	const s = deal(['washerwoman', 'empath', 'fortune-teller', 'monk', 'virgin', 'poisoner', 'imp']), sheet = V.scriptSheet(s), team = (id: string) => sheet.find((c) => c.id === id)!.team;
	let n = 0;
	for (let seed = 1; seed < 60; seed++) for (const role of ['washerwoman', 'investigator', 'chef', 'empath', 'fortune-teller']) {
		const story = { evil: [1, 3], demon: 1, claims: new Map() }, c = madeUp(role, 6, 1, story, seen(7), sheet, G.rng(seed));
		if (!c) continue;
		n++;
		assert.notEqual(fits(c, 6, (1 << 1) | (1 << 3), 1 << 1, team), false, `${role} ${JSON.stringify(c)}`);
		assert.ok(!c.players.includes(6), 'a liar does not name themselves');
	}
	assert.ok(n > 200);
});

test('everyone in the cast can sit at a table: short names, their own words, clothes that exist', () => {
	assert.equal(new Set(CAST.map((c) => c.name)).size, CAST.length);
	for (const c of CAST) {
		assert.ok(c.name.length <= 14, c.name);
		for (const k of ['guile', 'loyal', 'bold', 'chatty', 'trusting', 'grudge', 'wits'] as const) assert.ok(c[k] >= 0 && c[k] <= 1, `${c.name} ${k}`);
		const look = cleanLook({ figure: 0, face: 0, ...WEAR[c.id] } as Look);
		assert.equal(look.form ?? 'tunic', WEAR[c.id].form, c.name);
		assert.equal(look.hat, WEAR[c.id].hat, c.name);
	}
	assert.ok(CAST.length >= 15, 'enough for the biggest table');
	// (each has a manner of their own, and every line of it says something in the game)
	for (const c of CAST) {
		const own = Object.entries(MANNER[c.id] ?? {});
		assert.ok(own.length >= 2, c.name);
		for (const [k, l] of own) {
			const gaps = [...l.matchAll(/\{(\w)\}/g)].map((m) => m[1]), may = GAPS[k as keyof typeof GAPS];
			assert.ok(gaps.every((g) => may.includes(g)), `${c.name} ${k}`);
			assert.ok(!may.includes('x') || gaps.includes('x'), `${c.name} ${k} leaves out why`);
			assert.ok(!may.includes('c') || gaps.includes('c'), `${c.name} ${k} leaves out who`);
		}
	}
});

test('whole games end, by the rules, with nothing left undone', () => {
	for (const level of Object.keys(LEVELS) as (keyof typeof LEVELS)[]) for (const [players, seed] of [[5, 1], [7, 2], [8, 3], [10, 4]]) {
		const g = play({ players, level, seed });
		assert.ok(g.winner, `${level} ${players} ${seed} did not end`);
		assert.deepEqual(g.problems.filter((p) => !/might register/.test(p)), []);
		assert.ok(g.table.save.log.length > 20);
	}
});

test('they lie, and only as liars would: the good hide or bait, the evil keep to one story', () => {
	let evilClaims = 0, honest = 0, goodLies = 0;
	for (let seed = 1; seed <= 12; seed++) {
		const g = play({ players: 8, level: 'regular', seed });
		for (const u of g.table.save.log) {
			assert.ok(u.text.length > 2 && !/\{|undefined|\bnull\b|NaN/.test(u.text), u.text);
			if (u.say.k !== 'claim') continue;
			const s = g.state.seats[u.by];
			if (s.alignment === 'evil') { evilClaims++; assert.ok(u.lie || u.say.role === s.believes, u.text); }
			else if (u.lie) goodLies++; else honest++;
		}
	}
	assert.ok(evilClaims > 20 && honest > 50 && goodLies < honest / 3, `${evilClaims} ${honest} ${goodLies}`);
});

test('a mind knows only what its phone was told', () => {
	// Nothing in src/bots reads the game itself: no state, no engine, only the messages and views a player gets.
	for (const f of readdirSync(new URL('../src/bots/', import.meta.url))) {
		const src = readFileSync(new URL(`../src/bots/${f}`, import.meta.url), 'utf8');
		assert.doesNotMatch(src, /GameState|core\/(state|engine|rules|night)|publicView|wakeFor|cardFor/, f);
	}
	const g = play({ players: 8, level: 'veteran', seed: 9 });
	for (const s of g.table.sitters) if (!s.mind.evil) assert.deepEqual(s.mind.m.mates, [], 'a good player has no list of the evil');
});

test('a table put away and taken up again plays on', () => {
	const save = gather(8, 'regular', 5), t = new Table(JSON.parse(JSON.stringify(save)), () => {});
	assert.equal(t.sitters.length, 8);
	const g = play({ players: 8, level: 'regular', seed: 5 }), again = new Table(JSON.parse(JSON.stringify(g.table.save)), () => {});
	assert.deepEqual(again.sitters.map((s) => s.mind.m.facts.length), g.table.sitters.map((s) => s.mind.m.facts.length));
	assert.equal(new Set(save.bots.map((b) => b.mem.folk)).size, 8, 'nobody comes twice');
});

test('every line can be said in every voice', () => {
	const n = { seat: (s: number) => CAST[s].name, char: (c: string) => c, me: 0, to: 1 }, r = G.rng(3);
	for (const f of CAST) for (const k of ['hail', 'bye', 'dodge', 'ask', 'nothing', 'calm'] as const) assert.ok(words({ k }, f, n, r).length > 2);
	for (const f of CAST) for (const k of ['trust', 'plan', 'agree', 'doubt', 'mourn', 'back', 'spare', 'frame'] as const) assert.match(words({ k, who: 1 }, f, n, r), /\S/);
	const m = new Mind(newMemory('joan', 'regular'), r);
	assert.deepEqual(m.seek(), [], 'nobody to talk to before there is a table');
});

test('what is called out to everyone is what matters; the rest is said to whoever is near', () => {
	let aloud = 0, near = 0;
	for (let seed = 1; seed <= 8; seed++) for (const u of play({ players: 9, level: 'regular', seed }).table.save.log) {
		if (['accuse', 'defend', 'back', 'spare'].includes(u.say.k)) continue; // (at a nomination, before the town)
		if (!u.open) { if (u.to.length) near++; continue; }
		aloud++;
		assert.ok(['use', 'claim', 'counter', 'clue', 'suspect'].includes(u.say.k), `${u.say.k}: ${u.text}`);
		if (u.say.k === 'suspect') assert.notEqual(u.say.why, 'quiet', u.text);
	}
	assert.ok(aloud > 10 && near > aloud * 10, `${aloud} aloud, ${near} near`);
});
