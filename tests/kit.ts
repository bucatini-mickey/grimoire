/** What the tests of the newer characters share: a sheet to deal from, and short words for playing a night or a day. */
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState, Info } from '../src/core/index.ts';
import * as V from '../src/net/views.ts';
import { autoNight, ok } from './helpers.ts';

const SPARE = ['chef', 'monk', 'soldier', 'artist', 'savant', 'slayer', 'fool', 'tea-lady'];
export const kit = (sheet: string[]) => {
	const id = G.customScriptId([...new Set([...sheet, ...SPARE])]);
	return {
		id,
		begin: (characters: string[], more: object = {}) => ok(G.emptyState(), [{ type: 'create', names: characters.map((_, i) => 'P' + i), scriptId: id },
			{ type: 'assign', characters, bluffs: characters.length < 7 ? [] : SPARE.filter((c) => !characters.includes(c)).slice(0, 3), allowNonstandard: true, ...more } as Command, { type: 'begin' }])
	};
};
export const dawn = (s: GameState, answers: Record<string, Command> = {}) => ok(autoNight(s, answers), { type: 'end-night' });
export const dusk = (s: GameState) => ok(s, { type: 'end-day' });
export const steps = (s: GameState) => G.nightSteps(s).filter((x) => !x.done).map((x) => x.id);
/** Tonight's steps, played until this one is next. */
export const until = (s: GameState, kind: string): GameState => { for (let k = 0; k < 60 && G.nextStep(s) && G.nextStep(s)!.kind !== kind; k++) { const a = G.stepAction(G.nextStep(s)!.kind); s = ok(s, a === 'acknowledge' ? { type: 'acknowledge' } : { type: 'skip', reason: 'x' }); } assert.equal(G.nextStep(s)?.kind, kind); return s; };
export const execute = (s: GameState, who: number, by = 1, more: object = {}) => ok(s, [...(s.day?.stage === 'nominations' ? [] : [{ type: 'open-nominations' }]), { type: 'nominate', nominator: by, nominee: who }, { type: 'vote', voters: s.seats.filter((x) => x.alive).map((x) => x.id) }, { type: 'end-day', ...more }] as Command[]);
export const page = (s: GameState, info: Info | null = null) => V.wakeFor(s, G.nextStep(s)!, info);
export const text = (s: GameState, info: Info | null = null) => JSON.stringify([page(s, info).sections, page(s, info).info ?? null]);
export const pick = (...targets: number[]): Command => ({ type: 'choose', targets });
export const tells = (info: Info): Command => ({ type: 'tell', info });
export const asks = (s: GameState, c: object, d: string) => { const r = G.perform(s, c as Command); assert.ok(!r.ok && r.decision === d, JSON.stringify(r.ok ? 'ok' : [r.error, r.decision])); };
export const over = (s: GameState, winner: 'good' | 'evil') => assert.ok(s.phase.kind === 'over' && s.phase.winner === winner, JSON.stringify(s.phase));
