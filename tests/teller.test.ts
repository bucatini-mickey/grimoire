/** The Storyteller bot: it deals what it can run, never says what the rules forbid, and the more it schemes the worse it goes for good. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import { SCHEME_KEYS, answer, dealFor, leaning, leftOut, rule } from '../src/teller/teller.ts';
import { cleanLook } from '../src/town/avatar.ts';
import { decodeStyle, encodeStyle } from '../src/avatar/rig.ts';
import { CAST, MIXES, WEAR, restyled, wearOf, company, difficulty, folkOf } from '../src/bots/cast.ts';
import type { Mix } from '../src/bots/cast.ts';
import { play } from '../tools/bots/play.ts';

const TB = 'trouble-brewing';
const table = (characters: string[]) => {
	const r = G.performAll(G.emptyState(), [{ type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: TB }, { type: 'assign', characters, bluffs: ['ravenkeeper', 'slayer', 'librarian'], redHerring: 0, allowNonstandard: true }, { type: 'begin' }]);
	assert.ok(r.ok, r.ok ? '' : r.error);
	return r.state;
};

test('it deals every size of table, and never anyone it cannot run', () => {
	for (const id of [TB, 'bad-moon-rising', 'sects-and-violets']) for (let n = 5; n <= (id === 'sects-and-violets' ? 12 : 15); n++) for (const k of SCHEME_KEYS) {
		const d = dealFor(G.getScript(id), n, k, n * 7);
		assert.ok(d, `${id} ${n} ${k}`);
		const out = new Set(leftOut(G.getScript(id)));
		for (const c of d.characters) assert.ok(!out.has(G.getScript(id).characters.find((x) => x.id === c)!.name), c);
	}
	// (there is nobody it cannot run)
	assert.deepEqual(leftOut(G.getScript(G.customScriptId(G.CATALOG.map((c) => c.id)))), []);
});

test('sober and healthy, they are told the truth, however much it schemes', () => {
	const s = table(['washerwoman', 'empath', 'chef', 'monk', 'poisoner', 'soldier', 'imp']);
	for (const k of SCHEME_KEYS) for (let i = 0; i < 25; i++) for (const [role, to] of [['empath', 1], ['chef', 2], ['washerwoman', 0]] as const) {
		const info = answer(s, role, to, [], [], k, G.rng(i))!;
		assert.ok(info);
		const v = G.advise(s, role, to, [], {}), all = v.only ? [v.only] : G.LEANS.flatMap((l) => v.by[l]);
		assert.ok(all.some((c) => c.truthful && JSON.stringify(c.info) === JSON.stringify(info)), `${k} ${role}`);
	}
});

test('what it is free to decide goes as it schemes', () => {
	// The Imp kills the Mayor on the second night: whose death is it?
	let s = table(['mayor', 'empath', 'chef', 'monk', 'poisoner', 'soldier', 'imp']);
	const go = (c: G.Command) => { const r = G.perform(s, c); assert.ok(r.ok, r.ok ? '' : r.error); s = r.state; };
	while (G.nextStep(s)) go({ type: 'skip', reason: 'x' });
	go({ type: 'end-night' }); go({ type: 'end-day' });
	while (G.nextStep(s)!.kind !== 'imp') go({ type: 'skip', reason: 'x' });
	const died = (k: 'gentle' | 'devious', seed: number) => { const c = rule(s, { type: 'choose', target: 0 }, k, G.rng(seed))!, r = G.perform(s, c); assert.ok(r.ok); assert.notEqual(r.state.phase.kind, 'over'); return r.state.seats.find((x) => !x.alive); };
	for (let i = 0; i < 12; i++) assert.notEqual(died('devious', i)?.alignment, 'evil');
	// With good all but beaten, every one of them comes to its help.
	s = { ...s, seats: s.seats.map((x) => ([1, 2, 5].includes(x.id) ? { ...x, alive: false } : x)) };
	for (const k of SCHEME_KEYS) for (let i = 0; i < 6; i++) { const c = rule(s, { type: 'choose', target: 0 }, k, G.rng(i)), r = c && G.perform(s, c); assert.ok(r?.ok, k); assert.equal(r.state.seats[4].alive, false, k); }
});

test('whoever is behind is helped, however devious it is', () => {
	const s = table(['washerwoman', 'empath', 'chef', 'monk', 'poisoner', 'soldier', 'imp', 'mayor', 'virgin']), without = (...out: number[]) => ({ ...s, seats: s.seats.map((x) => (out.includes(x.id) ? { ...x, alive: false } : x)) });
	for (const k of SCHEME_KEYS) {
		assert.equal(leaning(s, k), 'evil', k);
		assert.equal(leaning(without(4), k), 'evil', k);
		assert.equal(leaning(without(0, 1, 2, 3, 5), k), 'good', k);
	}
});

test('the more it schemes, the less often the poisoned hear what is true', () => {
	const s0 = table(['washerwoman', 'empath', 'chef', 'monk', 'poisoner', 'soldier', 'imp']);
	const s = { ...s0, seats: s0.seats.map((x) => (x.id === 1 ? { ...x, character: 'drunk', believes: 'empath' } : x)) } as G.GameState;
	const honest = (k: 'gentle' | 'fair' | 'sly' | 'devious') => { let n = 0; for (let i = 0; i < 300; i++) { const v = answer(s, 'empath', 1, [], [], k, G.rng(i))!; n += Number(v.kind === 'number' && v.value === 0); } return n; };
	const [a, b, c, d] = SCHEME_KEYS.map(honest);
	assert.ok(a > b && b > c && c > d && d === 0, `${a} ${b} ${c} ${d}`);
});

test('a table is as hard as it is asked to be, and nobody comes twice', () => {
	const mean = (m: Mix) => { let n = 0; for (let i = 0; i < 40; i++) { const ids = company(8, m, G.rng(i + 1)); assert.equal(new Set(ids).size, 8); n += ids.reduce((a, id) => a + difficulty(folkOf(id)!), 0) / 8; } return n / 40; };
	const [e, m, h] = (Object.keys(MIXES) as Mix[]).map(mean);
	assert.ok(e + 1 < m && m + 1 < h, `${e} ${m} ${h}`);
	assert.deepEqual(company(3, 'easy', G.rng(1), ['maddy', 'ruben']).slice(0, 2), ['maddy', 'ruben']);
	assert.ok(!company(CAST.length, 'mixed', G.rng(1), [], ['lucy']).includes('lucy'));
});

for (const scheme of SCHEME_KEYS) test(`whole games told by a ${scheme} one come to an end`, () => {
	for (let i = 0; i < 6; i++) {
		const g = play({ players: 6 + i, level: 'regular', seed: 300 + i, script: [TB, TB, 'sects-and-violets'][i % 3], scheme });
		assert.ok(g.winner, 'unfinished');
		assert.deepEqual(g.problems, []);
	}
});

test('everyone is dressed as somebody, in things there are', () => {
	for (const f of CAST) {
		const w = WEAR[f.id];
		assert.ok(w?.tint && w.style, f.name);
		const l = cleanLook({ figure: 0, face: 0, ...w });
		assert.equal(l.form ?? 'tunic', w.form, f.name); assert.equal(l.hat, w.hat, f.name); assert.equal(l.dye ?? 'own', w.dye, f.name); assert.equal(l.tint, w.tint, f.name); assert.equal(l.tint2, w.tint2, f.name); assert.ok(l.tint2 && l.tint2 !== l.tint, f.name);
		assert.equal(encodeStyle(decodeStyle(l.style)), w.style, f.name);
	}
	const seen = CAST.map((f) => JSON.stringify(WEAR[f.id]));
	assert.ok(new Set(seen).size > CAST.length * 0.9, 'too many alike');
});

test('a look given by hand is the one they wear, and can be taken back', () => {
	const was = wearOf('vivec');
	restyled.set('vivec', { form: 'plates', tint: 'red' });
	assert.deepEqual(wearOf('vivec'), { form: 'plates', tint: 'red' });
	assert.equal(cleanLook({ figure: 0, face: 0, ...wearOf('vivec') }).hat, undefined);
	restyled.delete('vivec');
	assert.equal(wearOf('vivec'), was);
});

test('asked for a side, a player is dealt it at any seat, and is otherwise dealt as luck has it', () => {
	const sc = G.getScript(TB), side = (c: string) => G.teamAlignment(G.charDef(sc, c).team);
	for (const n of [5, 8, 12, 15]) for (let i = 0; i < 12; i++) for (const want of ['good', 'evil'] as const) for (const k of ['fair', 'devious'] as const) {
		const d = dealFor(sc, n, k, i * 991 + n, { seat: i % n, side: want });
		assert.ok(d); assert.equal(side(d.characters[i % n]), want);
	}
});
