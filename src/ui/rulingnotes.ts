/**
 * rulingnotes.ts - the Storyteller's rulings on the demos (rulingdemos.ts), kept on this device and never sent
 * anywhere. Each is a verdict and a few words, written for Claude to read: what to copy to a note on the
 * Switchboard comes from here. They are kept apart from any game, so a demo (which is never saved) can leave
 * one behind, and a game cannot lose it.
 */
import type { RulingDemo } from './rulingdemos.ts';

export type Verdict = 'right' | 'change' | 'unsure';

export interface RulingNote {
	verdict: Verdict | null;
	/** What they wrote. */
	text: string;
	/** When it was last changed. */
	at: number;
}

export type RulingNotes = Record<string, RulingNote>;

export interface Store {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

/** The verdicts, in the order they are offered, and what each button says. */
export const VERDICTS: [Verdict, string][] = [['right', 'Right as it is'], ['change', 'Change it'], ['unsure', 'Not sure']];
/** What each says in the note that is copied. */
const VERDICT_WORDS: Record<Verdict, string> = { right: 'the app has it right', change: 'it should be changed', unsure: 'not sure yet' };

const KEY = 'grimoire.rulings';
/** The longest a note may be: a few sentences, as the typing box allows. */
export const NOTE_MAX = 600;

const isVerdict = (v: unknown): v is Verdict => v === 'right' || v === 'change' || v === 'unsure';

/** Everything kept, whatever state it is in (a store that is missing, or holds something else, gives none). */
export function readNotes(store: Store): RulingNotes {
	try {
		const raw = JSON.parse(store.getItem(KEY) ?? 'null') as Record<string, Partial<RulingNote>> | null;
		const out: RulingNotes = {};
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
		for (const [id, n] of Object.entries(raw)) {
			if (!n || typeof n !== 'object') continue;
			const text = typeof n.text === 'string' ? n.text.slice(0, NOTE_MAX) : '';
			const verdict = isVerdict(n.verdict) ? n.verdict : null;
			if (text || verdict) out[id] = { verdict, text, at: typeof n.at === 'number' ? n.at : 0 };
		}
		return out;
	} catch {
		return {};
	}
}

function write(store: Store, notes: RulingNotes) {
	try { store.setItem(KEY, JSON.stringify(notes)); } catch { /* private mode: kept for this visit only */ }
}

/** Change one demo's note (a verdict, the words, or both); a note left with neither is dropped. Returns what is kept now. */
export function keepNote(store: Store, id: string, change: { verdict?: Verdict | null; text?: string }, now = Date.now()): RulingNotes {
	const all = readNotes(store);
	const was = all[id] ?? { verdict: null, text: '', at: 0 };
	const next: RulingNote = {
		verdict: change.verdict === undefined ? was.verdict : change.verdict,
		text: change.text === undefined ? was.text : change.text.trim().slice(0, NOTE_MAX),
		at: now
	};
	if (next.verdict || next.text) all[id] = next; else delete all[id];
	write(store, all);
	return all;
}

/** Take one demo's note away. */
export function clearNote(store: Store, id: string): RulingNotes {
	const all = readNotes(store);
	delete all[id];
	write(store, all);
	return all;
}

export const hasNote = (notes: RulingNotes, id: string): boolean => !!notes[id] && (!!notes[id].text || !!notes[id].verdict);

/** The letter a way of ruling goes under, on the pages and in the note: a, b, c... */
export const letter = (i: number): string => String.fromCharCode(97 + i);

/** What a note needs of a demo. */
type Asked = Pick<RulingDemo, 'id' | 'title' | 'on' | 'question' | 'options'>;

/** One ruling as it is written to be pasted into a note for Claude: it says which demo, the question (with the ways it could go, where it is open), and the Storyteller's answer. */
export function noteText(demo: Asked, note: RulingNote | undefined): string {
	const lines = [`Grimoire ruling on a demo: ${demo.title} (${demo.on}, address #demo=${demo.id}).`, `The question: ${demo.question}`];
	if (demo.options) lines.push(...demo.options.map((o, i) => `${letter(i)}) ${o}`));
	if (note?.verdict) lines.push(`My ruling: ${VERDICT_WORDS[note.verdict]}.`);
	if (note?.text) lines.push(`In my words: ${note.text}`);
	if (!note || (!note.verdict && !note.text)) lines.push('(No ruling written yet.)');
	return lines.join('\n');
}

/** Every demo with a ruling, one after another, for one paste. Empty when there is none. */
export function allNotesText(demos: Asked[], notes: RulingNotes): string {
	return demos.filter((d) => hasNote(notes, d.id)).map((d) => noteText(d, notes[d.id])).join('\n\n');
}
