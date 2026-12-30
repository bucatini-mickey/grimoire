/** lobbytalk.ts - talking in the lobby, on every phone in it: the voice, the last words typed, and a line to type on. */
import type { LobbyVoice } from '../town/lobbyvoice.ts';
import type { Word } from '../net/hall.ts';
import { WORD_MAX } from '../net/hall.ts';
import { as, buttonBlock, endPanel, field, INNER, row, rubric, txt, wrap } from './ascii.ts';
import type { Row, Tone } from './ascii.ts';

const para = (text: string, tone?: Tone): Row[] => wrap(text, INNER).map((l, i) => as(i ? { k: 'none' } : { k: 'para', text, tone }, row(txt(l, tone))));

export function talkRowsOf(o: { words: Word[]; voice: LobbyVoice; me: string; say: ((text: string) => void) | null }): Row[] {
	const last = o.words.slice(-8);
	return [rubric('Talk'), as({ k: 'buttons', buttons: o.voice.buttons(), both: true }, buttonBlock(o.voice.buttons())), ...para(o.voice.line(), 'dim'),
		...last.flatMap((w) => para(`${w.by === o.me ? 'You' : w.by}: ${w.text}`, w.by === o.me ? 'dim' : undefined)),
		...(o.say ? [field('lobby-say', 'Or type to everyone', '', (v) => { if (v.trim()) o.say!(v); }, WORD_MAX, 'say something, then Enter')] : []), endPanel()];
}
