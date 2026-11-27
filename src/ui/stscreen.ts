/**
 * stscreen.ts - the Storyteller's look at a woken player's screen (the village at night): the player's own
 * pages (wakepages.ts), the page, buttons and ticks as their phone has them, headed with whose they are.
 * It is for looking only: no button on their page does anything here.
 */
import { blank, btn, navRow, row, txt, wrap } from './ascii.ts';
import type { Row } from './ascii.ts';
import { shownNow } from '../net/stview.ts';
import type { StView } from '../net/stview.ts';
import type { SeatId } from '../core/index.ts';
import { CARD_INNER, cardButtons, wakeRows } from './wakepages.ts';
import type { Page } from './wakepages.ts';

const PAGE_LABEL: Record<Page, string> = {
	who: 'who they are', pick: 'choosing', wait: 'waiting for you', info: 'what they learn',
	bluffs: 'their bluffs', twin: 'their twin', grimoire: 'the grimoire', done: 'last page'
};

export interface StScreenDeps {
	name(id: SeatId): string;
	/** Marked dead on their pick list, as their own phone marks it. */
	deadAtDusk(id: SeatId): boolean;
	/** Back to the village. */
	close(): void;
	/** Their phone has dropped: what is shown is the last it said. */
	away: boolean;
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
		illum,
		navRow('Back to the village', d.close),
		// (the page is named here too, so a long page starts again at its head when theirs turns)
		row(txt(`    ${d.name(view.seat)}’s screen: ${PAGE_LABEL[page]}`, 'rubric')),
		...note('Look only: nothing here acts for them.'),
		...(d.away ? note('Their phone is away: this is the last page it showed.', 'evil') : []),
		...theirs,
		blank(),
		...cardButtons([btn('Back to the village', d.close, { style: 'quiet' })])
	];
}
