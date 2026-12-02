/**
 * outline.ts - a game in short, read off its event log: who it was won by, how many nights and days, what each
 * player started as and how they ended, and round by round who died and who was executed. Kept with each recorded
 * game (see ui/recording.ts) so a game, or a night of several, can be summarised without replaying it.
 */
import type { Alignment, CharacterId, DeathCause, GameEvent, GameState, SeatId } from './types.ts';

export interface OutlinePlayer {
	seat: SeatId;
	name: string;
	/** What they started as (the true character, at the deal). */
	started: CharacterId | null;
	/** What they are at the end. */
	character: CharacterId;
	alignment: Alignment;
	alive: boolean;
	traveller: boolean;
	/** When and how they died (the first time), if they did. */
	fate: { when: string; cause: DeathCause } | null;
}

export interface OutlineRound {
	kind: 'night' | 'day';
	n: number;
	/** Who died in it, in order. */
	died: { seat: SeatId; cause: DeathCause }[];
	/** Who was executed (whether or not they died of it). */
	executed: SeatId | null;
	nominations: number;
}

export interface Outline {
	winner: Alignment | null;
	reason: string | null;
	nights: number;
	days: number;
	players: OutlinePlayer[];
	rounds: OutlineRound[];
}

/** The game in short. Safe on a game not yet over (the winner is then null). */
export function outlineOf(s: GameState, events: GameEvent[]): Outline {
	const rounds: OutlineRound[] = [];
	let at: OutlineRound | null = null;
	const first = new Map<SeatId, { when: string; cause: DeathCause }>();
	let dealt: { character: CharacterId }[] = [];
	let winner: Alignment | null = null, reason: string | null = null;
	for (const e of events) {
		switch (e.type) {
			case 'characters-assigned': dealt = e.seats; break;
			case 'night-began': at = { kind: 'night', n: e.n, died: [], executed: null, nominations: 0 }; rounds.push(at); break;
			case 'day-began': at = { kind: 'day', n: e.n, died: [], executed: null, nominations: 0 }; rounds.push(at); break;
			case 'died':
				at?.died.push({ seat: e.seat, cause: e.cause });
				if (!first.has(e.seat)) first.set(e.seat, { when: at ? `${at.kind === 'night' ? 'N' : 'D'}${at.n}` : '', cause: e.cause });
				break;
			case 'executed': if (at) at.executed = e.seat; break;
			case 'nominated': if (at) at.nominations++; break;
			case 'game-over': winner = e.winner; reason = e.reason; break;
			default: break;
		}
	}
	const players = s.order.map((id): OutlinePlayer => {
		const x = s.seats[id];
		return { seat: id, name: x.name, started: dealt[id]?.character ?? null, character: x.character, alignment: x.alignment, alive: x.alive && !x.undead, traveller: !!x.traveller, fate: first.get(id) ?? null };
	});
	return {
		winner, reason,
		nights: rounds.filter((r) => r.kind === 'night').length,
		days: rounds.filter((r) => r.kind === 'day').length,
		players, rounds
	};
}
