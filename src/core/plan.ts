/**
 * plan.ts - the Storyteller's thinking ahead: who will have something to be told, tonight or on the night to come,
 * and what was planned for them, looked at again when the time comes.
 */
import type { Info, GameState, SeatId } from './types.ts';
import type { Lean } from './advise.ts';
import { nightSteps, stepAction } from './night.ts';
import { afterGoon, offFor, judgeInfo, vortoxForces } from './rules.ts';

export interface Plan {
	kind: string;
	/** The very thing to say, if it may be said when the time comes. */
	info?: Info;
	/** Or only whom to help. */
	lean?: Lean;
	note?: string;
}

/** The game as if the night to come had fallen, with everyone as they are now (tonight, if it is night). */
export function tonight(s: GameState): GameState {
	if (s.night && s.phase.kind === 'night') return s;
	const n = s.phase.kind === 'day' ? s.phase.n + 1 : 1, day = s.day;
	return {
		...s, phase: { kind: 'night', n }, day: null,
		night: {
			n, done: [], deaths: [], aliveAtDusk: s.seats.filter((x) => x.alive).map((x) => x.id), demonMadeTonight: null, dayDeaths: day?.deaths ?? [], gossip: [], revived: [],
			dayExecuted: day?.executed ?? day?.earlier ?? null, dayVoters: [...new Set(day?.nominations.flatMap((x) => x.voters) ?? [])], dayNominators: [...new Set(day?.nominations.map((x) => x.nominator).filter((x) => x >= 0) ?? [])]
		}
	};
}

/** Those still to be told something on this night or the next, in the order they wake. */
export function toPlan(s: GameState): { seat: SeatId; kind: string }[] {
	if (s.phase.kind !== 'night' && s.phase.kind !== 'day') return [];
	const at = tonight(s), left = nightSteps(at).filter((x) => !x.done && x.seat !== null && stepAction(x.kind) === 'tell');
	return left.map((x) => ({ seat: x.seat!, kind: x.kind }));
}

/** The same table with this player as if poisoned: whatever might be said to them, true or false, for planning. */
export function anyhow(s: GameState, seat: SeatId): GameState {
	const at = tonight(s);
	return { ...at, effects: [...at.effects, { kind: 'poisoned', target: seat, by: null, role: 'storyteller', until: 'game' }] };
}

/** Whether what was planned may still be said, and if not, why. */
export function planHolds(s: GameState, kind: string, to: SeatId, info: Info): { ok: boolean; truthful: boolean; why: string } {
	const at = afterGoon(s, kind, to, []), v = judgeInfo(at, to, kind, info), lie = vortoxForces(at, to, kind);
	if (!v.wellFormed) return { ok: false, truthful: false, why: v.reason };
	if (lie) return { ok: !v.truthful, truthful: v.truthful, why: v.truthful ? 'It is true, and the Vortox asks for something false.' : '' };
	return v.truthful || offFor(at, to, kind) ? { ok: true, truthful: v.truthful, why: '' } : { ok: false, truthful: false, why: `It is false, and they are sober and healthy. ${v.reason}` };
}
