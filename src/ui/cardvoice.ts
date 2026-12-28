/**
 * cardvoice.ts - the head of a night page laid over the village. The page covers the village's bar, so Talk or
 * Mute goes on the page itself, with a line on whether the one to talk to is in earshot. It is kept at the head
 * of every leaf of a long page (ascii.ts, 'keep').
 */
import { as, blockRow, btn, drawButton, wrap } from './ascii.ts';
import type { Button, Row } from './ascii.ts';

/** The voice as the village has it (village.ts voice()). */
export interface CardVoice {
	/** Talk, Mute or Unmute: the same choice as the village bar's. */
	button: Button;
	/** The one to talk to may be heard from here (the village's own rule: at night, only in a visit). */
	near: boolean;
	mine: 'off' | 'listening' | 'muted' | 'on';
	/** Their voice is on. */
	theirs: boolean;
}

/** Who the page's holder would talk to, said both ways. */
export interface CardWho { near: string; far: string }
export const WITH_STORYTELLER: CardWho = { near: 'The Storyteller is with you.', far: 'The Storyteller is not with you.' };
export const beside = (name: string): CardWho => ({ near: `You are beside ${name}.`, far: `You are not beside ${name}.` });

/** Two short lines: where they are, and what can be heard. */
export function voiceWords(v: CardVoice, who: CardWho): [string, string] {
	const mine = v.mine === 'off' ? 'Your voice is off.' : v.mine === 'listening' ? 'You are only listening.' : v.mine === 'muted' ? 'You are muted.'
		: v.near && !v.theirs ? 'Their voice is off.' : 'Your voice is on.';
	return [v.near ? who.near : who.far, mine];
}

/** A key that changes whenever the head would read differently. */
export const voiceKey = (v: CardVoice | null): string => (v ? [v.button.label, v.near, v.mine, v.theirs].join('|') : '');

/**
 * The head: with `back` (the Storyteller's look), the way back at the left and Talk or Mute at the right, the two
 * lines under them; without, the lines at the left and the button at the right.
 */
export function voiceHead(v: CardVoice | null, who: CardWho, back?: Button): Row {
	const lines = v ? voiceWords(v, who) : [];
	const under = back && v ? lines.length : 0;
	return as({ k: 'voice', lines, button: v?.button, back }, blockRow(4 + under, (c) => {
		// (a line clear above, so the buttons are not against the top of the screen)
		const y0 = c.y + 1;
		const bw = v ? Math.max(10, [...v.button.label].length + 4) : 0;
		if (back) drawButton(c, c.x, y0, Math.min([...back.label].length + 4, c.w - bw - 1), back);
		if (!v) return;
		drawButton(c, c.x + c.w - bw, y0, bw, v.button);
		if (back) lines.forEach((l, i) => c.g.text(c.x + 4, y0 + 3 + i, l.slice(0, c.w - 4), i ? 3 : 6));
		else lines.flatMap((l, i) => wrap(l, c.w - bw - 5).map((w) => [w, i] as const)).slice(0, 3)
			.forEach(([w, i], y) => c.g.text(c.x + 4, y0 + y, w, i ? 3 : 6));
	}, 'keep'));
}
