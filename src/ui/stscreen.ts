/**
 * stscreen.ts - the Storyteller's look at a woken player's screen (the village at night): the player's own
 * pages (wakepages.ts), the page, buttons and ticks as their phone has them, headed with whose they are.
 * It is for looking only: no button on their page does anything here.
 */
import { btn, row, txt, wrap } from './ascii.ts';
import type { Row } from './ascii.ts';
import { shownNow } from '../net/stview.ts';
import type { StView } from '../net/stview.ts';
import { NO } from '../net/protocol.ts';
import { bluffsOf } from '../net/views.ts';
import type { SeatId } from '../core/index.ts';
import { CARD_INNER, wakeRows } from './wakepages.ts';
import { beside, voiceHead } from './cardvoice.ts';
import type { CardVoice } from './cardvoice.ts';
import type { Page } from './wakepages.ts';

const PAGE_LABEL: Record<Page, string> = {
	who: 'who they are', pick: 'choosing', wait: 'waiting for you', info: 'what they learn',
	bluffs: 'their bluffs', twin: 'their twin', grimoire: 'the grimoire', done: 'last page'
};

/** Their screen in a few words, for a page that has other things on it. */
export function stScreenLines(view: StView, name: (id: SeatId) => string): { where: string; lines: string[] } {
	const { wake, page, picks, made } = shownNow(view);
	const of = (s?: { lines: string[] }[]) => (s ?? []).flatMap((x) => x.lines);
	const lines = page === 'pick' || page === 'wait' ? [picks.length ? `${made ? 'Chosen' : 'Pointing at'}: ${picks.map((id) => (wake.pick?.choice ? id === NO ? wake.pick.choice.no : wake.pick.choice.yes : name(id))).join(' and ')}` : wake.pick?.prompt ?? '']
		: page === 'info' ? of(wake.info) : page === 'twin' ? of(wake.twin) : page === 'bluffs' ? of(bluffsOf(wake) ? [bluffsOf(wake)!] : []) : page === 'who' ? of(wake.sections).slice(0, 1).map((l) => 'You are ' + l) : [];
	return { where: PAGE_LABEL[page], lines: lines.filter(Boolean) };
}

export interface StScreenDeps {
	name(id: SeatId): string;
	/** Marked dead on their pick list, as their own phone marks it. */
	deadAtDusk(id: SeatId): boolean;
	/** Back to the village. */
	close(): void;
	/** Little room (under the town, on a phone): what they see, without the ways off it. */
	brief?: boolean;
	/** Their phone has dropped: what is shown is the last it said. */
	away: boolean;
	/** The village's voice, as it is towards this player (null: no village, as in the demo). */
	voice: CardVoice | null;
}

const nothing = () => {};

export function stScreenRows(view: StView, d: StScreenDeps): Row[] {
	const { wake, page, picks, made } = shownNow(view);
	const note = (text: string, tone: 'dim' | 'evil' = 'dim') => wrap(text, CARD_INNER - 4).map((l) => row(txt('    ' + l, tone)));
	const [illum, ...theirs] = wakeRows(wake, page, picks, {
		go: nothing, toggle: nothing, confirm: nothing, finish: nothing, ending: 'own-phone',
		name: d.name, deadAtDusk: d.deadAtDusk,
		trail: { back: page === 'who' ? null : nothing, made }
	});
	return [
		// (the way back and Talk or Mute stay at the head of every leaf)
		voiceHead(d.voice, beside(d.name(view.seat)), btn('‹ Close', d.close, { style: 'quiet' })),
		illum,
		// (the page is named here too, so a long page starts again at its head when theirs turns)
		row(txt(`    ${d.name(view.seat)}’s screen: ${PAGE_LABEL[page]}`, 'rubric')),
		...(d.brief ? [] : note('Look only: nothing here acts for them.')),
		...(d.away ? note('Their phone is away: this is the last page it showed.', 'evil') : []),
		...(d.brief ? theirs.filter((r) => r.plain?.k !== 'feet' && !r.foot) : theirs)
	];
}
