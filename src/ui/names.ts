/**
 * names.ts - the names this device has played with, so that they are not typed twice: the last table, in its
 * order, and everyone ever seated (the latest first), offered again to be tapped. Kept on the device only.
 */

export interface Names {
	/** The last table set, clockwise. */
	table: string[];
	/** Everyone remembered, the latest first. */
	known: string[];
}

export interface Store {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

const KEY = 'grimoire.names';
const MOST = 60;

const tidy = (list: unknown): string[] => {
	const out: string[] = [], seen = new Set<string>();
	for (const x of Array.isArray(list) ? list : []) {
		const n = typeof x === 'string' ? x.trim().slice(0, 14) : '';
		if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); out.push(n); }
	}
	return out;
};

export function readNames(store: Store): Names {
	try {
		const kept = JSON.parse(store.getItem(KEY) ?? 'null') as Partial<Names> | null;
		return { table: tidy(kept?.table), known: tidy(kept?.known) };
	} catch {
		return { table: [], known: [] };
	}
}

function write(store: Store, names: Names) {
	try { store.setItem(KEY, JSON.stringify(names)); } catch { /* private mode: remembered for this visit only */ }
}

/** This is the table now: kept as the last one, its names remembered. */
export function keepTable(store: Store, table: string[]) {
	const now = tidy(table);
	write(store, { table: now, known: tidy([...now, ...readNames(store).known]).slice(0, MOST) });
}

/** One more name to remember (someone who joined by their own phone). */
export function keepName(store: Store, name: string) {
	const was = readNames(store);
	write(store, { table: was.table, known: tidy([name, ...was.known]).slice(0, MOST) });
}

export function forgetName(store: Store, name: string) {
	const was = readNames(store), not = (n: string) => n.toLowerCase() !== name.toLowerCase();
	write(store, { table: was.table.filter(not), known: was.known.filter(not) });
}

/** Remembered names not already at the table, the latest first. */
export function otherNames(store: Store, present: string[], most = 12): string[] {
	const here = new Set(present.map((n) => n.trim().toLowerCase()));
	return readNames(store).known.filter((n) => !here.has(n.toLowerCase())).slice(0, most);
}
