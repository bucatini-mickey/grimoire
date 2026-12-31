/** Every script of the library can be played with the bot telling it, at every size of table it is made for; and the characters it was taught for that. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { answer, dealFor, dealable, lending, onLoan } from '../src/teller/teller.ts';
import { readWake, fits, madeUp } from '../src/bots/clue.ts';
import { clueText } from '../src/bots/talk.ts';
import { play } from '../tools/bots/play.ts';

const GGG = 'lib:gaslight-gatekeep-giggle';
const sit = (characters: string[], more: object = {}) => {
	const id = G.customScriptId([...new Set([...characters, 'steward', 'knight', 'shugenja', 'high-priestess', 'balloonist', 'village-idiot', 'chef', 'empath', 'saint', 'recluse', 'marionette', 'imp', 'poisoner', 'monk', 'mayor', 'slayer'])]);
	const r = G.performAll(G.emptyState(), [{ type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: id }, { type: 'assign', characters, bluffs: characters.length < 7 ? [] : ['monk', 'mayor', 'slayer'], allowNonstandard: true, ...more } as G.Command, { type: 'begin' }]);
	assert.ok(r.ok, r.ok ? '' : r.error);
	return r.state;
};

test('a small script is for five or six, a full one for up to fifteen', () => {
	assert.deepEqual(G.playerRange(G.getScript(GGG)), [5, 6]);
	assert.deepEqual(G.playerRange(G.getScript('laissez-un-faire')), [5, 6]);
	assert.deepEqual(G.playerRange(G.getScript('trouble-brewing')), [5, 15]);
});

test('the bot can deal every script at every size it is for, and says who sits in', () => {
	for (const e of G.LIBRARY) {
		const sc = G.getScript(e.id), [a, b] = G.playerRange(sc);
		for (let n = a; n <= b; n++) {
			const l = onLoan(sc, n);
			assert.ok(l, `${e.name} ${n}`);
			assert.ok(dealFor(l.script, n, 'fair', n * 31), `${e.name} ${n}`);
			assert.equal(l.script.name, sc.name);
			assert.equal(!!lending(l), l.lent.length > 0);
			// (whoever leaves it is one it could not run)
			for (const x of l.lent) if (x.out) assert.ok(!dealable(sc).characters.some((c) => c.name === x.out), x.out);
		}
	}
});

test('Gaslight, Gatekeep, Giggle is played as written, by five and by six', () => {
	for (const n of [5, 6]) assert.deepEqual(onLoan(G.getScript(GGG), n)!.lent, []);
	for (let i = 0; i < 8; i++) {
		const g = play({ players: 5 + i % 2, level: 'regular', seed: 40 + i, script: GGG, scheme: 'fair' });
		assert.ok(g.winner); assert.deepEqual(g.problems, []);
		assert.ok(g.state.seats.some((s) => s.character === 'marionette' && s.believes !== 'lunatic'));
	}
});

test('asked for a side, nobody is dealt one who would be told the other', () => {
	for (let i = 0; i < 30; i++) for (const side of ['good', 'evil'] as const) {
		const d = dealFor(G.getScript(GGG), 6, 'fair', i, { seat: i % 6, side })!;
		assert.equal(d.characters[i % 6] === 'imp', side === 'evil');
		assert.notEqual(d.characters[i % 6], 'lunatic');
	}
});

test('at a small table the Demon is told of the Marionette and nothing else; the Marionette of nothing', () => {
	const s = sit(['imp', 'marionette', 'chef', 'empath', 'steward'], { marionetteBelieves: 'knight' });
	const steps = G.nightSteps(s), demon = steps.find((x) => x.seat === 0)!, w = V.wakeFor(s, demon);
	assert.equal(demon.kind, G.DEMON_INFO);
	assert.deepEqual(w.sections.find((x) => x.title === 'Your Minions')?.lines, ['P1 (the Marionette)']);
	assert.ok(!w.sections.some((x) => x.title === 'Not in play'));
	const own = V.wakeFor(s, steps.find((x) => x.seat === 1)!);
	assert.ok(!/Marionette|Demon'|Your Demon|Evil/.test(JSON.stringify(own.sections)));
});

test('what each learns is true, and a bot reads its page as it was meant', () => {
	const s = sit(['imp', 'poisoner', 'steward', 'knight', 'shugenja', 'high-priestess', 'village-idiot']), names = s.seats.map((x) => ({ id: x.id, name: x.name })), sheet = V.scriptSheet(s);
	const seen = { order: s.order, dead: [], voters: [], nominators: [], executed: null }, E = 0b11, D = 0b1, team = (c: string) => sheet.find((x) => x.id === c)?.team ?? '';
	for (const [role, to, picks] of [['steward', 2, []], ['knight', 3, []], ['shugenja', 4, []], ['high-priestess', 5, []], ['village-idiot', 6, [0]], ['village-idiot', 6, [3]]] as const) for (let k = 0; k < 12; k++) {
		const info = answer(s, role, to, [...picks], [], 'devious', G.rng(k))!;
		assert.ok(info && G.judgeInfo(s, to, role, info).truthful, role);
		const c = readWake(V.wakeFor(s, { id: `${role}:${to}`, kind: role, seat: to, order: 1, done: false }, info), 1, names, sheet, seen);
		assert.ok(c, role);
		assert.notEqual(fits(c, to, E, D, team), false, `${role} ${JSON.stringify(info)}`);
		assert.ok(clueText(c, { seat: (x) => 'P' + x, char: (x) => x, me: to, to: null }).length > 10);
		const lie = madeUp(role, to, 1, { evil: [3, 4].includes(to) ? [2, 5] : [3, 4], demon: [3, 4].includes(to) ? 2 : 3, claims: new Map() }, seen, sheet, G.rng(k));
		assert.ok(lie, role);
	}
	// the Shugenja: the nearest evil, whichever way round it is
	const at = (order: string[]) => { const g = sit(order), to = order.indexOf('shugenja'); return [true, false].filter((clockwise) => G.judgeInfo(g, to, 'shugenja', { kind: 'way', clockwise }).truthful); };
	assert.deepEqual(at(['shugenja', 'imp', 'chef', 'empath', 'steward', 'poisoner', 'knight']), [true]);
	assert.deepEqual(at(['shugenja', 'chef', 'empath', 'imp', 'steward', 'knight', 'poisoner']), [false]);
	assert.deepEqual(at(['shugenja', 'imp', 'chef', 'empath', 'steward', 'knight', 'poisoner']), [true, false]);
});

test('the Balloonist is never shown two of a kind on nights together', () => {
	const s = sit(['imp', 'poisoner', 'balloonist', 'saint', 'chef', 'empath', 'steward']), kind = (x: number) => G.teamOf(s, s.seats[x].character);
	for (let k = 0; k < 40; k++) { const last = k % 7 === 2 ? 0 : k % 7, i = answer(s, 'balloonist', 2, [], [{ kind: 'seen', player: last }], 'sly', G.rng(k)); assert.ok(i?.kind === 'seen'); assert.notEqual(kind(i.player), kind(last)); }
});

test('a Demon among the made-up never tells the Marionette what they are', () => {
	for (let i = 1; i <= 12; i++) {
		const g = play({ players: 6, level: 'regular', seed: i, script: GGG, scheme: 'fair' }), m = g.state.seats.find((s) => s.character === 'marionette')!.id;
		for (const u of g.table.save.log) if (u.to.includes(m) || u.by === m) assert.ok(!['bluffs', 'cover', 'frame'].includes(u.say.k), JSON.stringify(u.say));
	}
});
