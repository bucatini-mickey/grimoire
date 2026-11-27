/**
 * stview.ts - what the Storyteller's phone knows of a woken player's screen (the village at night), so that it
 * can show the same pages. Apart from the page, so it can be tested.
 *
 * It is made from what the Storyteller sent (each sending of the wake, exactly as sent) and from where the
 * player's phone says it is. It only ever answers with a new look: it sends nothing, and it is kept nowhere
 * (not saved, not in the log, not in Undo).
 */
import type { SeatId } from '../core/index.ts';
import type { Page } from '../ui/wakepages.ts';
import { bluffsOf } from './views.ts';
import type { Wake } from './views.ts';

export interface StView {
	/** Who holds the pages. */
	seat: SeatId;
	wakeId: string;
	/** Every sending of this wake: the pages, and later perhaps the answer to what they chose. */
	sends: { send: string; wake: Wake }[];
	/** Where their phone is: the page, the sending it is drawn from, who is ticked, and whether that is confirmed. */
	at: { send: string; page: Page; picks: SeatId[]; made: boolean };
}

/** Pages have gone to a player: the answer to their choice joins the look at that wake; anything else begins one. */
export function sent(prev: StView | null, seat: SeatId, wake: Wake, send: string): StView {
	if (prev && prev.seat === seat && prev.wakeId === wake.id && wake.info) {
		return { ...prev, sends: [...prev.sends, { send, wake }], at: { ...prev.at, send, page: 'info' } };
	}
	return { seat, wakeId: wake.id, sends: [{ send, wake }], at: { send, page: 'who', picks: [], made: false } };
}

/** The pages one sending of a wake can be on. */
function pagesOf(w: Wake): Page[] {
	const pages: Page[] = ['who', 'done'];
	if (w.pick) pages.push('pick');
	if (w.pick && w.followUp) pages.push('wait');
	if (w.info) pages.push('info');
	if (bluffsOf(w)) pages.push('bluffs');
	if (w.twin) pages.push('twin');
	if (w.grimoire) pages.push('grimoire');
	return pages;
}

/**
 * A phone says where it is (`msg` is whatever came down the line, from the player in seat `from`). Taken only
 * from the player holding this wake, only for a sending they were sent, a page it has and players it offers.
 * Anything else leaves the look as it was: the same object comes back.
 */
export function turned(view: StView, from: SeatId | null, msg: unknown): StView {
	if (from !== view.seat || typeof msg !== 'object' || !msg) return view;
	const m = msg as { wakeId?: unknown; send?: unknown; page?: unknown; picks?: unknown; made?: unknown };
	if (m.wakeId !== view.wakeId || typeof m.made !== 'boolean') return view;
	const s = view.sends.find((x) => x.send === m.send);
	if (!s || !pagesOf(s.wake).includes(m.page as Page)) return view;
	const pick = view.sends.find((x) => x.wake.pick)?.wake.pick;
	const picks = m.picks;
	if (!Array.isArray(picks) || picks.length > (pick?.count ?? 0) || new Set(picks).size !== picks.length || !picks.every((id) => pick!.allowed.includes(id as SeatId))) return view;
	return { ...view, at: { send: s.send, page: m.page as Page, picks: [...(picks as SeatId[])], made: m.made } };
}

/** The page their phone is on, drawn from the sending it came in. */
export function shownNow(view: StView): { wake: Wake; page: Page; picks: SeatId[]; made: boolean } {
	const s = view.sends.find((x) => x.send === view.at.send) ?? view.sends[view.sends.length - 1];
	return { wake: s.wake, page: view.at.page, picks: view.at.picks, made: view.at.made };
}

/** Pages sent in an earlier night (or before day broke) are no longer being looked at. */
export const ofNight = (view: StView, night: number | null): boolean => night !== null && view.wakeId.startsWith(night + ':');
