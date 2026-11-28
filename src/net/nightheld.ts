// What the Storyteller's page must not forget over a reload, part-way through a night step: the pages out on a
// player's phone, and what that player did on a step the Storyteller has still to finish. Plain data, kept with
// the saved game and taken back only for the very step it was kept for.

import type { Info } from '../core/index.ts';
import type { SeatId } from '../core/types.ts';
import type { Wake } from './views.ts';

/** The pages sent to a player's phone and not yet closed. */
export interface SentPages { wakeId: string; seat: SeatId; answered: boolean; send: string; wake: Wake }

/** A player has chosen, or closed their pages, and the step waits for the Storyteller. */
export interface Held {
	wakeId: string;
	picks: SeatId[];
	/** The answer the Storyteller has settled on, if any (it is recorded when the player closes their pages). */
	info?: Info | null;
	override?: boolean;
}

export interface NightKept { sent?: SentPages; held?: Held }

/** What is on the Storyteller's screen about the step in hand. */
export interface NightScreen {
	remote: SentPages | null;
	held: Held | null;
	picks: SeatId[];
	info: Info | null;
	override: boolean;
	/** A question is on the screen: the picks are put away for it, so they are not read back. */
	asking: boolean;
}

/** What to keep, given the step in hand (its wake id; null by day, at dawn, or before the game). */
export function toKeep(step: string | null, s: NightScreen): NightKept | undefined {
	if (step === null) return undefined;
	const sent = s.remote?.wakeId === step ? s.remote : undefined;
	let held: Held | undefined;
	if (s.held?.wakeId === step) {
		// (their choice as it now stands: the Storyteller may have changed who they pointed at)
		const picks = !s.asking && s.picks.length ? s.picks : s.held.picks;
		held = { wakeId: step, picks: [...picks], ...(s.info ? { info: s.info, override: s.override } : {}) };
	}
	return sent || held ? { ...(sent ? { sent } : {}), ...(held ? { held } : {}) } : undefined;
}

/** What comes back after a reload: only what was kept for this very step. */
export function toRestore(step: string | null, kept: NightKept | undefined): NightKept {
	if (step === null || !kept) return {};
	return {
		...(kept.sent?.wakeId === step ? { sent: kept.sent } : {}),
		...(kept.held?.wakeId === step ? { held: kept.held } : {})
	};
}
