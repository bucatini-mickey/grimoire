/**
 * wakeflow.ts - the order a player has gone through one wake's pages on their own phone, apart from the page,
 * so it can be tested.
 *
 * A trail is the pages this wake has shown, each with the sending of the wake it was shown from. In the village
 * Back and Next only walk along it: nothing is sent, nothing is worked out again, and a confirmed choice stays
 * as it was made. A page is only added at the end, by Next, by Confirm, or by the Storyteller's answer.
 */
import type { SeatId } from '../core/index.ts';
import type { Wake } from '../net/views.ts';
import { tapInto, whole } from '../core/words.ts';
import { isDemon, nextPage } from './wakepages.ts';
import type { Page } from './wakepages.ts';

/** One page as it was shown: which page, and the sending of the wake it is drawn from. */
export interface Leaf { page: Page; wake: Wake; send: string }

export interface Trail {
	leaves: Leaf[];
	/** Where the player is. */
	at: number;
	/** The players ticked on the pick page. */
	picks: SeatId[];
	/** The character chosen, where one is. */
	role?: string | null;
	/** The choice has been confirmed (and sent). */
	made: boolean;
	/** The latest sending of this wake the phone has had (the host gives each its own mark, and keeps it on a resend). */
	send: string;
}

/** A wake just sent: its first page. */
export const openTrail = (wake: Wake, send: string): Trail => ({ leaves: [{ page: 'who', wake, send }], at: 0, picks: [], made: false, send });

/** The page the player is on. */
export const here = (t: Trail): Leaf => t.leaves[t.at];

export const canGoBack = (t: Trail): boolean => t.at > 0;

/** Back to the page they came from. */
export const turnBack = (t: Trail): Trail => (canGoBack(t) ? { ...t, at: t.at - 1 } : t);

/**
 * Next: forward again along the pages already shown, else on to the wake's next page. An unconfirmed choice
 * waits for Confirm; the waiting page and the last page have nothing after them.
 */
export function turnOn(t: Trail): Trail {
	if (t.at < t.leaves.length - 1) return { ...t, at: t.at + 1 };
	const { page, wake, send } = here(t);
	if ((page === 'pick' && !t.made) || page === 'wait' || page === 'done') return t;
	return { ...t, leaves: [...t.leaves, { page: nextPage(wake, page), wake, send }], at: t.at + 1 };
}

/** How many players this choice takes: as many as the wish chosen is about, else as the page says. */
export const takes = (wake: Wake, role: string | null | undefined): number => (wake.pick?.wishes ? wake.pick.wishes.find((x) => x.id === role)?.needs ?? 0 : wake.pick?.count ?? 0);

/** Tick or untick a player (only on the pick page, before it is confirmed, and only someone who may be chosen). */
export function tickSeat(t: Trail, id: SeatId): Trail {
	const { page, wake } = here(t);
	if (page !== 'pick' || t.made || !wake.pick?.allowed.includes(id)) return t;
	// One more than the ability takes pushes the first one out.
	const picks = t.picks.includes(id) ? t.picks.filter((p) => p !== id) : [...t.picks, id].slice(-(takes(wake, t.role) || 99)).slice(takes(wake, t.role) ? 0 : 99);
	// (another player: a character that had to sit where the last one does is chosen again)
	return { ...t, picks, ...(wake.pick.only ? { role: null } : {}) };
}

/** Choose a character (again: none), where the page asks for one. */
export function tickRole(t: Trail, id: string | null): Trail {
	const { page, wake } = here(t);
	if (page !== 'pick' || t.made || (id !== null && !wake.pick?.characters?.includes(id))) return t;
	if (id !== null && wake.pick?.only?.[id] && !t.picks.every((x) => wake.pick!.only![id].includes(x))) return t;
	if (id !== null && wake.pick?.minions !== undefined) return { ...t, role: tapInto(t.role, id, wake.pick.minions, isDemon) };
	return { ...t, role: t.role === id ? null : id, ...(wake.pick?.wishes ? { picks: [] } : {}) };
}

/** Confirm: the choice is made, once. The same trail back means there was nothing to send. */
export function confirmPick(t: Trail): Trail {
	const { page, wake, send } = here(t);
	if (page !== 'pick' || t.made || !wake.pick || t.picks.length !== takes(wake, t.role) || (wake.pick.must !== undefined && !t.picks.includes(wake.pick.must)) || (wake.pick.characters && !wake.pick.optional && !t.role) || (wake.pick.minions !== undefined && t.role && !whole(t.role, wake.pick.minions, isDemon))) return t;
	const after: Leaf = { page: wake.followUp ? 'wait' : nextPage(wake, 'pick'), wake, send };
	return { ...t, made: true, leaves: [...t.leaves.slice(0, t.at + 1), after], at: t.at + 1 };
}

/**
 * The Storyteller's answer to what was chosen: the player is taken to it, wherever they were. Behind it stay the
 * pages they came through (their first page, and the choice if they confirmed one), not the page that said to wait.
 */
export function answered(t: Trail, wake: Wake, send: string): Trail {
	const kept = t.leaves.filter((l) => l.page === 'who' || (l.page === 'pick' && t.made));
	const leaves: Leaf[] = [...kept, { page: 'info', wake, send }];
	return { leaves, at: leaves.length - 1, picks: t.made ? t.picks : [], made: t.made, send };
}

/**
 * A wake arrives on a phone that may already hold it (`t` is that trail, or null).
 *
 *   the same sending again (the line dropped)  the player stays where they are; if they had confirmed a choice
 *                                              and the Storyteller is still waiting for it, it never arrived,
 *                                              so `resend` is that choice, to send as it was made
 *   a new sending that carries the answer      the player is taken to the answer
 *   anything else (a first sending, or again   its first page, and the choice is theirs to make afresh
 *   after Take it back or Undo)
 */
export function arrive(t: Trail | null, wake: Wake, send: string): { trail: Trail; resend: SeatId[] | null } {
	if (t && here(t).wake.id === wake.id) {
		if (send && send === t.send) return { trail: t, resend: t.made && wake.pick ? [...t.picks] : null };
		if (wake.info) return { trail: answered(t, wake, send), resend: null };
	}
	return { trail: openTrail(wake, send), resend: null };
}
