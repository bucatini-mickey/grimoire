/**
 * recordstore.ts - the browser's own database (IndexedDB) as a place for records (record.ts Store): two
 * shelves, one for what is known of each game and one for its entries in batches (each written once, under a key of its own). It lives on this device
 * alone and survives a reload. Where there is no such database (some private windows) it gives back an
 * in-memory one, so the game is still written down and can be downloaded, just not kept across a reload.
 */
import { memoryStore } from './record.ts';
import type { Entry, GameMeta, Store } from './record.ts';

const DB = 'grimoire-records-2';

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const r = indexedDB.open(DB, 1);
		r.onupgradeneeded = () => {
			r.result.createObjectStore('games', { keyPath: 'id' });
			r.result.createObjectStore('batches');
		};
		r.onsuccess = () => resolve(r.result);
		r.onerror = () => reject(r.error);
	});
}

function done<T>(req: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
}

function idbStore(): Store {
	let db: Promise<IDBDatabase> | null = null;
	const get = () => (db ??= open());
	const tx = async (stores: string[], mode: IDBTransactionMode) => (await get()).transaction(stores, mode);
	return {
		async saveMeta(m) { await done((await tx(['games'], 'readwrite')).objectStore('games').put(m)); },
		async loadMeta(id) { return ((await done((await tx(['games'], 'readonly')).objectStore('games').get(id))) as GameMeta | undefined) ?? null; },
		async listMeta() { return ((await done((await tx(['games'], 'readonly')).objectStore('games').getAll())) as GameMeta[]).sort((a, b) => b.started - a.started); },
		async saveBatch(id, key, entries) { await done((await tx(['batches'], 'readwrite')).objectStore('batches').put(entries, `${id}/${key}`)); },
		async loadEntries(id) {
			const all = (await done((await tx(['batches'], 'readonly')).objectStore('batches').getAll(IDBKeyRange.bound(`${id}/`, `${id}/\uffff`)))) as Entry[][];
			return all.flat();
		},
		async remove(id) {
			const t = await tx(['games', 'batches'], 'readwrite');
			t.objectStore('games').delete(id);
			t.objectStore('batches').delete(IDBKeyRange.bound(`${id}/`, `${id}/￿`));
			await new Promise<void>((resolve, reject) => { t.oncomplete = () => resolve(); t.onerror = () => reject(t.error); });
		}
	};
}

/** The browser's database, or, where it cannot be used (or stops working), memory for this visit. */
export function browserStore(): Store {
	if (typeof indexedDB === 'undefined') return memoryStore();
	const real = idbStore();
	let memory: Store | null = null;
	const use = async <T>(f: (s: Store) => Promise<T>): Promise<T> => {
		if (!memory) {
			try { return await f(real); } catch { memory = memoryStore(); }
		}
		return f(memory);
	};
	return {
		saveMeta: (m) => use((s) => s.saveMeta(m)),
		loadMeta: (id) => use((s) => s.loadMeta(id)),
		listMeta: () => use((s) => s.listMeta()),
		saveBatch: (id, k, e) => use((s) => s.saveBatch(id, k, e)),
		loadEntries: (id) => use((s) => s.loadEntries(id)),
		remove: (id) => use((s) => s.remove(id))
	};
}
