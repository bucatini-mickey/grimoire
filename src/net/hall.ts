/**
 * hall.ts - the lobby that lasts. A Storyteller has one, with one code for good: friends come in by it once and stay,
 * whatever games begin and end in it. It is kept on the Storyteller's phone: who has come, and the last words typed.
 * Nothing of any game is in it.
 */
export interface Friend { client: string; name: string; /** When they were last here. */ seen: number }
export interface Word { n: number; by: string; text: string }
export interface Hall { code: string; people: Friend[]; words: Word[] }

export const WORDS_KEPT = 40, WORD_MAX = 200;
/** Those who were here this lately are brought into a new game's lobby. */
const LATELY = 12 * 3600_000;
const KEY = 'grimoire.lobby';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadHall(store: Store | null, fresh: () => string): Hall {
	try {
		const h = JSON.parse(store?.getItem(KEY) ?? 'null') as Hall | null;
		if (h && /^[A-Z]{4}$/.test(h.code)) return { code: h.code, people: (h.people ?? []).filter((p) => p?.client && p.name), words: (h.words ?? []).slice(-WORDS_KEPT) };
	} catch { /* none, or not to be read */ }
	return { code: fresh(), people: [], words: [] };
}
export function saveHall(store: Store | null, h: Hall) { try { store?.setItem(KEY, JSON.stringify(h)); } catch { /* private mode: until the page closes */ } }

/** Somebody is here, under this name. A name another friend goes by is still theirs. */
export function came(h: Hall, client: string, raw: string, now: number): Friend | null {
	const name = raw.trim().slice(0, 14), was = h.people.find((p) => p.client === client);
	const other = h.people.find((p) => p.client !== client && p.name.toLowerCase() === name.toLowerCase());
	// (the same name on another phone, long after: they have changed phones)
	if (other && now - other.seen > LATELY) h.people = h.people.filter((p) => p !== other);
	else if (other) { if (was) was.seen = now; return was ?? null; }
	if (was) { if (name) was.name = name; was.seen = now; return was; }
	if (!name) return null;
	const f = { client, name, seen: now };
	h.people.push(f);
	return f;
}
export const lately = (h: Hall, now: number) => h.people.filter((p) => now - p.seen < LATELY);
export const gone = (h: Hall, client: string) => { h.people = h.people.filter((p) => p.client !== client); };

/** Something typed, kept with the last of them. Nothing, if there was nothing in it. */
export function said(h: Hall, by: string, raw: unknown): Word | null {
	const text = typeof raw === 'string' ? [...raw.replace(/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]+/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, WORD_MAX).join('') : '';
	if (!text) return null;
	const w = { n: (h.words.at(-1)?.n ?? 0) + 1, by, text };
	h.words = [...h.words, w].slice(-WORDS_KEPT);
	return w;
}
