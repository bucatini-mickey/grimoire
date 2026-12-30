/** Real players and made-up ones at one table: what is tapped, what is answered, and what is kept from whom. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { FORMS, cleanTap, toTap, wants } from '../src/bots/tap.ts';
import type { Draft, Tap } from '../src/bots/tap.ts';
import { gather, Table } from '../src/bots/table.ts';
import type { PlayerMsg } from '../src/net/protocol.ts';

/** Five real players (seats 0 to 4) and bots in the rest, on the first day. */
function table(seed: number, characters = ['washerwoman', 'empath', 'monk', 'poisoner', 'butler', 'chef', 'imp']) {
	const kept = gather(characters.length - 5, 'regular', seed), out: PlayerMsg[] = [], t = new Table(kept, (_, m) => out.push(m));
	const names = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve', ...t.sitters.map((s) => s.mind.folk.name)];
	const r = G.performAll(G.emptyState(), [{ type: 'create', names, scriptId: 'trouble-brewing' }, { type: 'assign', characters, bluffs: ['soldier', 'slayer', 'librarian'], redHerring: 0, allowNonstandard: true }, { type: 'begin' }] as G.Command[]);
	assert.ok(r.ok, r.ok ? '' : r.error);
	const st = r.state, view = { ...V.publicView(st), phase: 'day' as const, n: 1 };
	t.sitters.forEach((s, i) => {
		const seat = 5 + i, send = (m: Parameters<typeof t.link.send>[1]) => t.link.send(s.peer, m);
		send({ t: 'welcome', room: 'X', seats: [], you: seat }); send({ t: 'script', chars: V.scriptSheet(st) }); send({ t: 'card', card: V.cardFor(st, seat) });
		if (characters[seat] === 'imp') Object.assign(s.mind.m, { mates: [3], demon: seat });
		send({ t: 'public', view, clock: { label: 'day', remainingMs: 1, running: true, sentAt: 0 } });
	});
	t.tick(0);
	return { t, st, sheet: V.scriptSheet(st), run: (ms: number) => { for (let k = 0; k < ms; k += 200) t.tick(200); } };
}

test('every sentence can be finished by tapping, and what is made is understood', () => {
	const { sheet, st } = table(1);
	const finish = (d: Draft) => {
		for (let k = 0, w = wants(d); w; w = wants(d), k++) {
			assert.ok(k < 8);
			if (w.k === 'player') d.players = [...d.players, [1, 2, 3][d.players.length]];
			else if (w.k === 'number') d.value = w.upTo;
			else if (w.k === 'yes') d.yes = true;
			else { const c = sheet.find((x) => w.of.includes(x.team) && !d.characters.includes(x.id))!; if (d.k === 'clue') d.characters = [...d.characters, c.id]; else d.role = c.id; }
		}
		return toTap(d);
	};
	for (const k of ['ask', 'learnt', 'whom', 'of', 'claim', 'suspect', 'trust', 'plan', 'rumour'] as Tap['k'][]) { const t = finish({ k, players: [], characters: [] }); assert.deepEqual(cleanTap(t, st.order, sheet), t, k); }
	const all = [...sheet, ...Object.keys(FORMS).filter((id) => !sheet.some((c) => c.id === id)).map((id) => ({ id, team: 'townsfolk' }))];
	for (const role of Object.keys(FORMS)) { const t = finish({ k: 'clue', role, players: [], characters: [] }); assert.deepEqual(cleanTap(t, st.order, all), t, role); }
	for (const bad of [null, 'ask', { k: 'of' }, { k: 'suspect', who: 99 }, { k: 'claim', role: 'nobody' }, { k: 'clue', role: 'chef', players: [], characters: [], value: 40 }, { k: 'clue', role: 'constructor', players: [], characters: [] }, { k: 'clue', role: 'washerwoman', players: [1, 1], characters: ['chef'] }]) assert.equal(cleanTap(bad, st.order, sheet), null);
});
test('whatever they are asked, they answer, and only to whoever asked', () => {
	for (let seed = 1; seed < 25; seed++) for (const say of [{ k: 'ask' }, { k: 'learnt' }, { k: 'whom' }, { k: 'of', who: 2 }, { k: 'of', who: 5 }, { k: 'claim', role: 'washerwoman' }, { k: 'suspect', who: 1 }, { k: 'plan', who: 5 }, { k: 'trust', who: 4 }, { k: 'rumour', who: 1, role: 'empath' }] as Tap[]) {
		const { t, run } = table(seed);
		assert.ok(t.tap(0, 5, say));
		const from = t.save.n;
		run(3000);
		const said = t.heardBy(0).filter((l) => l.n > from && l.by === 5 && l.to === 0);
		assert.ok(said.length, `${seed} ${say.k}`);
		for (const l of said) assert.ok(l.text.length > 2 && !/undefined|\{|\?\?/.test(l.text), l.text);
		assert.ok(!t.heardBy(1).some((l) => l.to === 0), 'nobody else is sent it');
	}
});
test('asking again and again gets no more out of them in a day', () => {
	for (let seed = 1; seed < 40; seed++) {
		const { t, run } = table(seed), kinds: string[] = [];
		for (let k = 0; k < 6; k++) { t.tap(0, 5, { k: 'ask' }); run(3000); kinds.push(t.save.log.filter((u) => u.by === 5 && u.to[0] === 0 && ['claim', 'three', 'dodge'].includes(u.say.k)).at(-1)!.say.k); }
		// (unless they have told the whole table meanwhile)
		if (t.save.log.some((u) => u.by === 5 && u.open && (u.say.k === 'claim' || u.say.k === 'counter' || u.say.k === 'use'))) continue;
		const no = kinds.findIndex((k) => k !== 'claim');
		if (no >= 0) assert.ok(kinds.slice(no).every((k) => k !== 'claim'), `${seed}: ${kinds}`);
		assert.ok(kinds.filter((k) => k === 'three').length <= 1, kinds.join());
	}
});
test('what is tapped is believed or weighed, and said to all is heard by all', () => {
	const { t } = table(3);
	t.tap(1, null, { k: 'claim', role: 'empath' });
	t.tap(1, null, { k: 'clue', role: 'empath', players: [], characters: [], value: 1 });
	assert.ok(t.sitters.some((s) => s.mind.claims().get(1) === 'empath'));
	assert.ok(t.sitters.some((s) => s.mind.m.facts.some((f) => f.k === 'clue' && f.by === 1 && f.clue.value === 1)));
	assert.ok(t.heardBy(4).some((l) => l.by === 1 && l.to === null));
});
test('a Demon with a real Minion tells them what is safe to claim, and nobody else', () => {
	const { t, run } = table(4);
	t.tap(3, 6, { k: 'ask' }); t.tap(0, 6, { k: 'ask' }); run(200);
	t.sitters[1].mind.m.bluffs = ['soldier', 'slayer', 'librarian']; t.tap(3, 6, { k: 'ask' }); run(5000);
	const kinds = (s: number) => t.save.log.filter((u) => u.by === 6 && u.to[0] === s).map((u) => u.say.k);
	assert.ok(kinds(3).includes('bluffs') && !kinds(0).some((k) => ['bluffs', 'cover', 'frame'].includes(k)), `${kinds(3)} | ${kinds(0)}`);
});
test('nobody answers at night, and one of them goes to a real player now and then', () => {
	const { t, run } = table(5);
	let came = 0;
	for (let seed = 1; seed < 12; seed++) { const x = table(seed); x.run(60000); came += Number([0, 1, 2, 3, 4].some((s) => x.t.heardBy(s).some((l) => l.to === s))); }
	assert.ok(came > 5, `${came} of 11`);
	run(200);
	t.link.send(t.sitters[0].peer, { t: 'public', view: { ...t.sitters[0].mind.view!, phase: 'night', n: 2 }, clock: null }); run(200);
	assert.equal(t.tap(0, 5, { k: 'ask' }), false);
});

/** The same table in a village: who stands where is settled here, by who would catch what. */
function town(seed: number, hears: (bot: number, by: number) => boolean, alongside: number[] = []) {
	const x = table(seed), peer = (seat: number) => x.t.sitters.find((s) => s.mind.me === seat)!.peer, seatOf = (p: string) => x.t.sitters.find((s) => s.peer === p)!.mind.me;
	(x.t as unknown as { walkers: unknown }).walkers = {
		hears: (p: string, by: number) => hears(seatOf(p), by), about: (by: number) => x.t.sitters.filter((s) => hears(s.mind.me, by)).map((s) => s.peer), hearers: (p: string) => alongside.filter((s) => s !== seatOf(p)).map(peer),
		beside: (p: string, by: number) => hears(seatOf(p), by), seek: () => true, meets: () => false, leave() {}, pair: () => false, part() {}, spoke() {}, tick() {}, together: () => false
	};
	return x;
}
test('in the village nobody is spoken to from afar', () => {
	const { t } = town(3, () => false), n = t.save.log.length;
	assert.equal(t.tap(0, 5, { k: 'ask' }), false);
	assert.equal(t.save.log.length, n, 'nothing was said');
});
test('in the village whoever stands by hears it too, and the evil will not speak of it before them', () => {
	const { t, run } = town(3, () => true, [5, 6]);
	assert.ok(t.tap(3, 6, { k: 'ask' }));
	assert.deepEqual(t.save.log.at(-1)!.to, [6, 5], 'the one beside them heard it');
	run(4000);
	const said = t.save.log.filter((u) => u.by === 6 && u.to[0] === 3).map((u) => u.say.k);
	assert.ok(said.includes('aside'), 'not here: ' + said); assert.ok(!said.some((k) => ['bluffs', 'cover', 'frame'].includes(k)));
});
test('in a room by themselves they speak freely', () => {
	const { t, run } = town(3, (bot) => bot === 6);
	assert.ok(t.tap(3, 6, { k: 'ask' })); run(6000);
	const said = t.save.log.filter((u) => u.by === 6 && u.to[0] === 3);
	assert.ok(said.some((u) => u.say.k === 'bluffs' || u.say.k === 'cover')); assert.ok(said.every((u) => u.to.length === 1));
});
