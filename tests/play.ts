/** Short words for playing a table through, for the tests of the official examples: nights, votes, hangings, who is told what. */
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import type { Command, GameState, Info } from '../src/core/index.ts';
import { ok } from './helpers.ts';
import { kit, until } from './kit.ts';

export type C = Record<string, unknown>;
export const g = (cast: string[], more: object = {}, sheet: string[] = []) => kit([...cast, ...sheet]).begin(cast, more);
export const on = (s: GameState, id: number) => s.seats[id].alive;
/** One step of tonight, everything before it passed over. */
export const act = (s: GameState, kind: string, c: C | Command) => ok(until(s, kind), c as unknown as Command);
/** The rest of the night passed over, and the day. */
export const rest = (s: GameState): GameState => { for (let k = 0; k < 60 && G.nextStep(s); k++) s = ok(s, G.stepAction(G.nextStep(s)!.kind) === 'acknowledge' ? { type: 'acknowledge' } : { type: 'skip', reason: 'x' }); return s; };
export const morning = (s: GameState) => ok(rest(s), { type: 'end-night' });
export const dusk = (s: GameState, more: C = {}) => ok(s, { type: 'end-day', ...more } as Command);
/** Night n begun, with nothing done by anybody before. */
export const night = (s: GameState, n = 2) => { while (!(s.phase.kind === 'night' && s.phase.n === n)) s = s.phase.kind === 'night' ? morning(s) : dusk(s); return s; };
export const vote = (s: GameState, by: number, who: number, voters?: number[], more: C = {}) => ok(s, [...(s.day?.stage === 'nominations' ? [] : [{ type: 'open-nominations' }]), { type: 'nominate', nominator: by, nominee: who, ...more }, { type: 'vote', voters: voters ?? s.seats.filter((x) => x.alive).map((x) => x.id) }] as Command[]);
/** Voted on by everybody, and dusk. */
export const hang = (s: GameState, who: number, by?: number, more: C = {}) => dusk(vote(s, by ?? s.seats.find((x) => x.alive && x.id !== who)!.id, who), more);
export const join = (s: GameState, character: string, alignment: string, after: number) => ok(s, { type: 'traveller-joins', name: 'T' + character, character, alignment, after } as Command);
export const truth = (s: GameState, to: number, role: string, info: Info) => G.judgeInfo(s, to, role, info).truthful;
export const num = (value: number): Info => ({ kind: 'number', value });
export const playing = (s: GameState) => assert.notEqual(s.phase.kind, 'over', JSON.stringify(s.phase));
export const none = { type: 'choose', none: true };
export const why = (s: GameState, c: C) => { const r = G.perform(s, c as unknown as Command); return r.ok ? 'ok' : r.error; };
