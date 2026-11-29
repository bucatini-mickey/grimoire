/**
 * notebook.ts - a player's notebook, and how the Storyteller keeps it.
 *
 * A player keeps notes on every other player, round the circle: what that
 * player claims to be, what this one thinks they are, any of a few marks
 * (suspect, trusted, lying, drunk, poisoned, ability used, dead, vote spent)
 * and short lines of what happened, each stamped with the night or day it was
 * written. NOTHING here is filled in from the game: not a death, not a
 * character, not what the player was told. The player writes all of it.
 *
 * The notebook lives on the player's phone. Each time it changes the phone
 * sends it to the Storyteller's phone, which cleans it (it came over a
 * network), and keeps what changed, stamped with when, beside the Chronicle.
 * It travels only that way, player -> Storyteller: no message to any phone
 * carries a notebook, so one player's guesses never reach another (tests
 * check this). To be told anything true, the player asks the Storyteller for
 * a chat (a `chat` message), and the Storyteller decides what to say.
 *
 * All of it pure, so tests can pin it.
 */
import type { SeatId } from '../core/index.ts';

/** What may be ticked against a player: any of them together, save that nobody is both suspected and trusted. */
export const MARKS = ['suspect', 'trust', 'lying', 'drunk', 'poisoned', 'used', 'dead', 'spent'] as const;
export type Mark = (typeof MARKS)[number];

/** One thing that happened, and when ("N2", "D1"; empty if written before the game). */
export interface NoteLine {
	when: string;
	text: string;
}

/** What a player's notebook holds for one other player. */
export interface SeatNote {
	/** The character they say they are (a name on the script). */
	claim?: string;
	/** The character this player thinks they are. */
	guess?: string;
	marks?: Mark[];
	lines?: NoteLine[];
}

/** A player's notebook: a note per other player they have written on, by seat. */
export type Notebook = Record<number, SeatNote>;

export const MAX_TEXT = 60;
export const MAX_GUESS = 30;
export const MAX_LINES = 12;
const MAX_WHEN = 4;

/** The wording for each mark, and the one sign it shows on a token in the circle. */
export const MARK_LABEL: Record<Mark, string> = { suspect: 'Suspect', trust: 'Trusted', lying: 'Lying?', drunk: 'Drunk?', poisoned: 'Poisoned?', used: 'Ability used', dead: 'Dead', spent: 'Vote spent' };
export const MARK_SIGN: Record<Mark, string> = { suspect: '?', trust: '+', lying: 'L', drunk: 'D', poisoned: 'P', used: '*', dead: '†', spent: 'x' };

const isMark = (x: unknown): x is Mark => typeof x === 'string' && (MARKS as readonly string[]).includes(x);
/** The one mark and the loose tags of earlier versions, as the marks they are nearest. */
const OLD_MARKS = new Map<unknown, Mark>([['suspected', 'suspect'], ['cleared', 'trust'], ['dead', 'dead'], ['Evil?', 'suspect'], ['Lying', 'lying'], ['Trusted', 'trust'], ['Drunk?', 'drunk']]);

/** A mark ticked or unticked (ticking Suspect unticks Trusted, and the other way about). */
export function toggleMark(n: SeatNote, m: Mark): SeatNote {
	const has = new Set(n.marks ?? []);
	if (!has.delete(m)) {
		has.add(m);
		if (m === 'suspect') has.delete('trust');
		if (m === 'trust') has.delete('suspect');
	}
	const { marks: _, ...rest } = n;
	return has.size ? { ...rest, marks: MARKS.filter((x) => has.has(x)) } : rest;
}

/** A line added at the end (`i` null), or line `i` rewritten; no words take it away. */
export function writeLine(n: SeatNote, i: number | null, words: string, when = ''): SeatNote {
	const lines = [...(n.lines ?? [])], text = cleanText(words);
	if (i === null) { if (text && lines.length < MAX_LINES) lines.push({ when, text }); }
	else if (!text) lines.splice(i, 1);
	else if (lines[i]) lines[i] = { ...lines[i], text };
	const { lines: _, ...rest } = n;
	return lines.length ? { ...rest, lines } : rest;
}

/** One line of plain words: no control characters, runs of space made one, cut to length. */
export function cleanText(x: unknown, max = MAX_TEXT): string {
	if (typeof x !== 'string') return '';
	// eslint-disable-next-line no-control-regex
	return [...x.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
}

/**
 * Make a notebook safe to keep: only other players' seats that exist, characters
 * only if they are named on the script, marks only from the list, words cut
 * short (`seats` or `characters` null: not known yet, so not checked). Anything else is dropped; a note with nothing left is dropped.
 * A note from an earlier version (one mark, loose tags, a single line of words) is read as the nearest of these.
 */
export function cleanNotebook(raw: unknown, seats: readonly SeatId[] | null, own: SeatId | null, characters: readonly string[] | null): Notebook {
	const out: Notebook = {};
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
	for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
		const seat = Number(k);
		if (!Number.isInteger(seat) || (seats && !seats.includes(seat)) || seat < 0 || seat === own || !v || typeof v !== 'object') continue;
		const r = v as Record<string, unknown>;
		const note: SeatNote = {};
		for (const key of ['claim', 'guess'] as const) {
			const x = r[key];
			if (typeof x === 'string' && x.length <= MAX_GUESS && (!characters || characters.includes(x))) note[key] = x;
		}
		const old = [r.status, ...(Array.isArray(r.tags) ? r.tags : [])].map((x) => OLD_MARKS.get(x));
		const has = new Set([...(Array.isArray(r.marks) ? r.marks : []), ...old].filter(isMark));
		if (has.has('suspect')) has.delete('trust');
		if (has.size) note.marks = MARKS.filter((m) => has.has(m));
		const said: unknown[] = Array.isArray(r.lines) ? r.lines : [{ text: r.text }];
		const lines = said.map((l) => { const x = (l ?? {}) as Record<string, unknown>; return { when: cleanText(x.when, MAX_WHEN), text: cleanText(x.text) }; }).filter((l) => l.text).slice(0, MAX_LINES);
		if (lines.length) note.lines = lines;
		if (hasNote(note)) out[seat] = note;
	}
	return out;
}

/** Is there anything written in this note? */
export const hasNote = (n: SeatNote | undefined): n is SeatNote => !!n && !!(n.claim || n.guess || n.marks?.length || n.lines?.length);

/** A line as it reads: its night or day, then its words. */
export const lineText = (l: NoteLine) => (l.when ? l.when + ' ' : '') + l.text;

/** A note as one line: "suspect, lying? · claims Chef · maybe Poisoner · D1 "words"". */
export function describeNote(n: SeatNote): string {
	return [
		(n.marks ?? []).map((m) => MARK_LABEL[m].toLowerCase()).join(', '), n.claim ? 'claims ' + n.claim : '', n.guess ? 'maybe ' + n.guess : '',
		...(n.lines ?? []).map((l) => (l.when ? l.when + ' ' : '') + `"${l.text}"`)
	].filter(Boolean).join(' · ');
}

/** What changed between two notebooks, one line per player written on: "Bram: suspected · Poisoner" (or "Bram: note rubbed out"). */
export function diffNotebook(prev: Notebook, next: Notebook, nameOf: (seat: SeatId) => string): string[] {
	const out: string[] = [];
	const seats = [...new Set([...Object.keys(prev), ...Object.keys(next)].map(Number))].sort((a, b) => a - b);
	for (const seat of seats) {
		const a = hasNote(prev[seat]) ? describeNote(prev[seat]) : '';
		const b = hasNote(next[seat]) ? describeNote(next[seat]) : '';
		if (a === b) continue;
		// (of what happened, only the lines that are new since the last time)
		const had = new Set((prev[seat]?.lines ?? []).map(lineText));
		const news = b && describeNote({ ...next[seat], lines: next[seat].lines?.filter((l) => !had.has(lineText(l))) });
		out.push(`${nameOf(seat)}: ${news || b || 'note rubbed out'}`);
	}
	return out;
}

// ---- what the Storyteller's phone keeps ------------------------------------------------------

/** One thing worth reading in the Chronicle: a change to a notebook, or a request for a chat. */
export interface NotebookEntry {
	/** The game's event count when it happened, so it sits in the Chronicle where it was written. */
	at: number;
	/** "Night 2", "Day 1": when, in the game's own words. */
	when: string;
	/** Order within this player's own entries. */
	seq: number;
	kind: 'notes' | 'chat';
	line: string;
}

/** One player's notebook as the Storyteller's phone holds it. */
export interface StoredNotebook {
	/** As it stands now. */
	now: Notebook;
	history: NotebookEntry[];
}

export const MAX_HISTORY = 300;

const sameBook = (a: Notebook, b: Notebook) => JSON.stringify(a) === JSON.stringify(b);

/** A player's notebook arrived: keep it as it now stands, and add a line per change to the history (nothing if nothing changed). */
export function recordNotebook(stored: StoredNotebook | undefined, next: Notebook, ctx: { at: number; when: string; nameOf: (seat: SeatId) => string }): StoredNotebook {
	const prev = stored ?? { now: {}, history: [] };
	if (sameBook(prev.now, next)) return prev;
	let seq = prev.history.reduce((m, e) => Math.max(m, e.seq), 0);
	const added = diffNotebook(prev.now, next, ctx.nameOf).map((line): NotebookEntry => ({ at: ctx.at, when: ctx.when, seq: ++seq, kind: 'notes', line }));
	return { now: next, history: [...prev.history, ...added].slice(-MAX_HISTORY) };
}

/** A player asked the Storyteller for a chat (about someone, perhaps): noted in the history. */
export function recordChat(stored: StoredNotebook | undefined, about: SeatId | null, ctx: { at: number; when: string; nameOf: (seat: SeatId) => string; valid: boolean }): StoredNotebook {
	const prev = stored ?? { now: {}, history: [] };
	const seq = prev.history.reduce((m, e) => Math.max(m, e.seq), 0) + 1;
	const line = about !== null && ctx.valid ? `asks for a chat, about ${ctx.nameOf(about)}` : 'asks for a chat';
	return { now: prev.now, history: [...prev.history, { at: ctx.at, when: ctx.when, seq, kind: 'chat' as const, line }].slice(-MAX_HISTORY) };
}

/**
 * The entries from every player's notebook, grouped by the event they follow
 * (an entry whose time has gone, because of Undo, joins the end), each as the
 * Chronicle prints it: "Ada's notebook, Night 2. Bram: suspected".
 */
export function chronicleLines(books: Record<number, StoredNotebook> | undefined, eventCount: number, nameOf: (seat: SeatId) => string): Map<number, string[]> {
	const all: { at: number; who: number; seq: number; text: string }[] = [];
	for (const [k, b] of Object.entries(books ?? {})) {
		const who = Number(k);
		for (const e of b.history) {
			const text = e.kind === 'chat' ? `${nameOf(who)} ${e.line} (${e.when})` : `${nameOf(who)}'s notebook (${e.when}). ${e.line}`;
			all.push({ at: Math.min(e.at, eventCount), who, seq: e.seq, text });
		}
	}
	all.sort((a, b) => a.at - b.at || a.who - b.who || a.seq - b.seq);
	const out = new Map<number, string[]>();
	for (const e of all) out.set(e.at, [...(out.get(e.at) ?? []), e.text]);
	return out;
}

/** Every player's notebook as it stands now, for the Storyteller to read: player, then a line per player they wrote on. */
export function notebooksNow(books: Record<number, StoredNotebook> | undefined, nameOf: (seat: SeatId) => string): { who: string; lines: string[] }[] {
	const out: { who: string; lines: string[] }[] = [];
	for (const [k, b] of Object.entries(books ?? {})) {
		const lines = Object.entries(b.now).filter(([, n]) => hasNote(n)).map(([seat, n]) => `${nameOf(Number(seat))}: ${describeNote(n)}`);
		if (lines.length) out.push({ who: nameOf(Number(k)), lines });
	}
	return out;
}
