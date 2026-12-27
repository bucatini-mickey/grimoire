import test from 'node:test';
import assert from 'node:assert/strict';
import { advise, infoCandidates, isDroisoned, judgeInfo, LEANS, nextStep, standing, stepAction, vortoxForces, afterGoon, emptyState, perform, type GameState, type Info, type SeatId } from '../src/core/index.ts';
import { playerPicks } from '../src/net/views.ts';
import { emptyDraft, formOf, made, type Draft } from '../src/ui/compose.ts';
import { game } from './helpers.ts';
import { play } from './sim/sim.ts';

/** Every information step of a run of random games: where it stands, who learns, and somebody they might have chosen. */
function* steps(from: number, n: number): Generator<{ s: GameState; kind: string; to: SeatId; chosen: SeatId[] }> {
	for (let seed = from; seed < from + n; seed++) {
		let s = emptyState();
		for (const c of play(seed).commands) {
			const step = s.phase.kind === 'night' ? nextStep(s) : null;
			if (step && step.seat !== null && stepAction(step.kind) === 'tell') {
				const need = playerPicks(step.kind, s, step.seat), others = s.order.filter((x) => x !== step.seat && (step.kind === 'ravenkeeper' || s.seats[x].alive) && !s.seats[x].traveller);
				if (others.length >= need) yield { s, kind: step.kind, to: step.seat, chosen: others.slice(0, need) };
			}
			const r = perform(s, c); if (r.ok) s = r.state;
		}
	}
}
const sick = (s: GameState, to: SeatId) => { const q = structuredClone(s); q.effects.push({ kind: 'poisoned', target: to, by: 2, role: 'poisoner', until: 'dusk', endsWithSource: true }); return q; };

test('every suggestion may be told, is marked right, and there is always one to give', () => {
	let seen = 0; const kinds = new Set<string>();
	for (const { s, kind, to, chosen } of steps(100, 60)) {
		const a = advise(s, kind, to, chosen), at = afterGoon(s, kind, to, chosen), all = LEANS.flatMap((l) => a.by[l]);
		assert.ok(all.length, `${kind}: something to say`);
		for (const c of all) {
			const v = judgeInfo(at, to, kind, c.info);
			assert.ok(v.wellFormed); assert.equal(v.truthful, c.truthful);
			if (vortoxForces(at, to, kind)) assert.equal(c.truthful, false); else if (!isDroisoned(at, to)) assert.equal(c.truthful, true, `${kind}: ${JSON.stringify(c.info)}`);
			assert.doesNotMatch(c.why, /undefined|\s\s/);
		}
		assert.equal(new Set(all.map((c) => JSON.stringify(c.info))).size, all.length, 'none twice');
		seen++; kinds.add(kind);
	}
	assert.ok(seen > 150 && kinds.size > 14, `${seen} steps of ${kinds.size} kinds`);
});

test('an answer of the Storyteller\u2019s own can be made for every ability, true ones and false', () => {
	const met = new Map<string, Set<boolean>>();
	for (const { s, kind, to, chosen } of steps(300, 60)) {
		const f = formOf(s, kind, to), at = afterGoon(s, kind, to, chosen);
		const players = f.players ? s.order.filter((x) => x !== to) : chosen;
		const sets: SeatId[][] = f.players === 1 ? players.map((x) => [x]) : f.players === 2 ? players.flatMap((a, i) => players.slice(i + 1).map((b) => [a, b])) : f.players === 3 ? players.flatMap((a, i) => players.slice(i + 1).flatMap((b, j) => players.slice(i + j + 2).map((c) => [a, b, c]))) : [chosen];
		const drafts: Draft[] = [...(f.values?.from.map(({ value }) => ({ chars: [], value })) ?? []), ...(f.chars ? f.chars[0].from.flatMap((x) => (f.chars![1] ? f.chars![1].from.map((y) => ({ chars: [x, y] })) : [{ chars: [x] }])) : []), ...(f.several ? [emptyDraft(), ...f.several.from.map((x) => ({ chars: [x] }))] : []), ...(!f.values && !f.chars && !f.several ? [emptyDraft()] : [])];
		assert.ok(drafts.length, `${kind} has something to fill in`);
		const infos = sets.flatMap((p) => drafts.map((d) => made(kind, p, d))).filter((i): i is Info => !!i);
		assert.ok(infos.length, `${kind} comes to an answer`);
		for (const i of infos) { const v = judgeInfo(at, to, kind, i); if (v.wellFormed) (met.get(kind) ?? met.set(kind, new Set()).get(kind)!).add(v.truthful); }
	}
	for (const [kind, both] of met) { assert.ok(both.has(true), `${kind}: a true one`); if (kind !== 'mathematician') assert.ok(both.has(false), `${kind}: a false one`); }
	assert.ok(met.size > 14);
});

test('the leans: catching evil helps good, hiding the Demon helps evil', () => {
	const s = game(['imp', 'washerwoman', 'poisoner', 'empath', 'monk', 'soldier', 'fortune-teller', 'recluse', 'spy', 'investigator'], { redHerring: 5 });
	const ft = advise(sick(s, 6), 'fortune-teller', 6, [0, 4]);
	assert.equal(ft.must, 'any');
	assert.deepEqual(ft.by.good.map((c) => c.info), [{ kind: 'fortune', players: [0, 4], yes: true }]);
	assert.match(ft.by.evil[0].why, /^False\. It hides the Demon/);
	const inv = advise(s, 'investigator', 9).by;
	assert.ok(inv.good.every((c) => c.info.kind === 'pair' && c.info.players.some((p) => s.seats[p].alignment === 'evil')));
	assert.ok(inv.evil.every((c) => c.info.kind === 'pair' && c.info.players.some((p) => s.seats[p].alignment === 'good')));
	assert.ok(LEANS.every((l) => inv[l].length), 'something of each');
	assert.ok(infoCandidates(s, 'investigator', 9).every((c) => c.truthful));
});

test('one true thing to say leaves nothing to choose', () => {
	const s = game(['imp', 'washerwoman', 'poisoner', 'empath', 'monk', 'soldier', 'fortune-teller'], { redHerring: 5 });
	assert.deepEqual(advise(s, 'empath', 3).only?.info, { kind: 'number', value: 1 });
	assert.equal(advise(sick(s, 3), 'empath', 3).only, null);
});

test('an answer against an earlier one says so', () => {
	const s = sick(game(['imp', 'washerwoman', 'poisoner', 'empath', 'monk', 'soldier', 'fortune-teller'], { redHerring: 5 }), 6);
	const before: Info[] = [{ kind: 'fortune', players: [4, 1], yes: false }], by = advise(s, 'fortune-teller', 6, [1, 4], { before }).by, all = LEANS.flatMap((l) => by[l]);
	assert.match(all.find((c) => c.info.kind === 'fortune' && c.info.yes)!.why, /told otherwise before/);
	assert.doesNotMatch(all.find((c) => c.info.kind === 'fortune' && !c.info.yes)!.why, /told otherwise/);
});

test('who is ahead: the side with more left than it began with', () => {
	const s = game(['imp', 'washerwoman', 'poisoner', 'empath', 'monk', 'soldier', 'fortune-teller'], { redHerring: 5 });
	assert.equal(standing(s).lean, 'neutral');
	const late = structuredClone(s); for (const i of [1, 3, 4]) late.seats[i].alive = false;
	assert.equal(standing(late).lean, 'good');
	const caught = structuredClone(s); caught.seats[2].alive = false;
	assert.equal(standing(caught).lean, 'evil');
});
