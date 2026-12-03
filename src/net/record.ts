/**
 * record.ts - a record of a game kept on the Storyteller's phone, to download as one file.
 *
 * The host's phone runs the game and hears every player, so it can write down all of it: each command the
 * Storyteller gives (and what it did), every message a player sends in the game, what each was shown, who sat
 * where, and what the Storyteller changed along the way. Not the village (walking, voices, cameras): only the
 * game itself: roles, abilities, nominations, votes, deaths, executions, choices. Nothing leaves the
 * phone: the record is kept in the phone's own storage until it is downloaded (or deleted). The file says
 * what each kind of entry means (FORMAT), so a person or a language model can read it without this code.
 *
 * Pure: storage is behind `Store` (an in-memory one here, the browser's database in recordstore.ts).
 */

/** The file's format number: raised when the shape of an entry changes. */
export const RECORD_VERSION = 1;

/** One thing that happened: when (ms since the record began, and the clock's own time), its kind, and what. */
export interface Entry {
	t: number;
	at: number;
	k: string;
	[field: string]: unknown;
}

/** What is known of a game without reading its entries. */
export interface GameMeta {
	id: string;
	started: number;
	ended?: number;
	/** The group's name, as the Storyteller wrote it, and the Storyteller's. */
	group?: string;
	recorder?: string;
	room?: string;
	script?: string;
	scriptName?: string;
	players?: string[];
	/** Who is what, who won: filled in as the game goes (the file's `game`). */
	summary?: unknown;
	entries: number;
}

/**
 * Where records are kept. Entries are written as batches, each under a key of its own that sorts by time and
 * is never written twice, so nothing ever overwrites an earlier write (two writers cannot lose one another's).
 */
export interface Store {
	saveMeta(meta: GameMeta): Promise<void>;
	loadMeta(id: string): Promise<GameMeta | null>;
	listMeta(): Promise<GameMeta[]>;
	saveBatch(id: string, key: string, entries: Entry[]): Promise<void>;
	/** All the entries of a game, the batches in the order of their keys. */
	loadEntries(id: string): Promise<Entry[]>;
	remove(id: string): Promise<void>;
}

export function memoryStore(): Store {
	const metas = new Map<string, GameMeta>(), batches = new Map<string, Entry[]>();
	return {
		async saveMeta(m) { metas.set(m.id, structuredClone(m)); },
		async loadMeta(id) { const m = metas.get(id); return m ? structuredClone(m) : null; },
		async listMeta() { return [...metas.values()].map((m) => structuredClone(m)).sort((a, b) => b.started - a.started); },
		async saveBatch(id, key, e) { batches.set(`${id}/${key}`, structuredClone(e)); },
		async loadEntries(id) {
			return [...batches.keys()].filter((k) => k.startsWith(id + '/')).sort().flatMap((k) => structuredClone(batches.get(k)!));
		},
		async remove(id) { metas.delete(id); for (const k of [...batches.keys()]) if (k.startsWith(id + '/')) batches.delete(k); }
	};
}

/** The longest text kept whole in an entry (a notebook, a long line); the rest is cut and said so. */
const LONGEST = 4000;

/** Anything as plain data fit to be written: no functions or cycles, long texts cut. */
export function plain(x: unknown): unknown {
	try {
		return JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === 'string' && v.length > LONGEST ? v.slice(0, LONGEST) + '…[cut]' : typeof v === 'function' ? undefined : v)));
	} catch { return null; }
}

/** What the file says of itself, for whoever reads it: every kind of entry, in words. */
export const FORMAT = {
	about: 'A record of one game of Blood on the Clocktower run in Grimoire, written by the Storyteller\'s phone. `game` says who played what and how it ended; `script` lists the characters; `entries` is everything that happened, in order. Times: `t` is milliseconds since the record began, `at` the clock time (milliseconds since 1970). It holds secrets (who is what, what each player was shown): keep it to yourselves.',
	entries: {
		sys: 'The record itself: ev start | end | new-game | undo | resume | recording-off | recording-on.',
		lobby: 'Who is in the game: ev join | rename | drop | reorder (the seating order) | claim (a player took a seat) | release. Fields: who (a name), device (a short mark of the player\'s phone, the same from game to game), seat, order.',
		cmd: 'A command the Storyteller gave the game engine, and what came of it: cmds (the commands, as the engine takes them), ok, error, decision (the engine asked the Storyteller to rule), events (what the engine recorded, in its own terms: deaths, nominations, votes, information told, characters shown).',
		in: 'A message from a player to the Storyteller (from a linked phone, or via "storyteller-phone" when the player used the Storyteller\'s own phone, in which case from.device is null): from (name, seat), msg (their choice at a wake: picks, done; a nomination; a hand up or down; their notebook, sampled; a request for a word; a claim or release of a seat). The notebook is the player\'s own writing: what they claim, suspect and note.',
		out: 'What a player was shown: to (name, seat), msg (a wake: the pages shown them, sleep, an announcement, or card: the character they are shown). The same messages whether a player has a linked phone or is handed the Storyteller\'s (then `via` is "storyteller-phone", to.device null, and an announcement is to "table").',
		st: 'Something the Storyteller changed that is not a command: key settings | bluffNotes (what they noted the evil players claim) | flow (the clocks and the setup being built: which characters they chose and where they placed them) | nomination-declined | remind-me (they handed a player the phone to read their pages again), with value.',
		snapshot: 'The table at a turn of the game: phase, and for each seat its name, character, what they believe they are, alignment, whether alive; with the red herring, bluffs and Fabled.'
	},
	notes: [
		'Seats are numbered from 0, clockwise round the circle from the Storyteller\'s left.',
		'Character ids are as in `script.characters`. Alignment is good or evil.',
		'`events` follow the engine\'s own event types; read them as a log of what the game did.'
	]
};

/** The file: a game's meta, its script and its entries. */
export interface RecordFile {
	grimoire_record: number;
	format: typeof FORMAT;
	exported: string;
	group: string | null;
	recorder: string | null;
	game: { id: string; started: string; ended: string | null; room: string | null; summary: unknown };
	script: unknown;
	entries: Entry[];
}

export function buildFile(meta: GameMeta, entries: Entry[], script: unknown, now = Date.now()): RecordFile {
	return {
		grimoire_record: RECORD_VERSION,
		format: FORMAT,
		exported: new Date(now).toISOString(),
		group: meta.group ?? null,
		recorder: meta.recorder ?? null,
		game: { id: meta.id, started: new Date(meta.started).toISOString(), ended: meta.ended ? new Date(meta.ended).toISOString() : null, room: meta.room ?? null, summary: meta.summary ?? null },
		script: script ?? null,
		entries
	};
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** A file's name: the group, the day and hour, the script. */
export function fileName(meta: GameMeta): string {
	const d = new Date(meta.started), p = (n: number) => String(n).padStart(2, '0');
	const when = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
	return [slug(meta.group ?? ''), when, slug(meta.scriptName ?? meta.script ?? ''), 'record'].filter(Boolean).join('-') + '.json';
}

/** Lets through one in each `ms` for each key: how often a position is written down. */
export function sampler(ms: number, now: () => number = Date.now) {
	const last = new Map<string, number>();
	return (key: string) => {
		const t = now();
		if (t - (last.get(key) ?? -Infinity) < ms) return false;
		last.set(key, t);
		return true;
	};
}

export interface Begin {
	group?: string;
	recorder?: string;
	room?: string;
	script?: string;
	scriptName?: string;
}

/** Writes a game down as it happens. */
export class Recorder {
	private meta: GameMeta | null = null;
	private pending: Entry[] = [];
	private writing: Promise<void> = Promise.resolve();
	private t0 = 0;
	private count = 0;
	private seq = 0;
	private store: Store;
	private now: () => number;
	private newId: () => string;
	constructor(store: Store, now: () => number = Date.now, newId: () => string = () => Math.random().toString(36).slice(2, 10)) {
		this.store = store;
		this.now = now;
		this.newId = newId;
	}

	get active(): GameMeta | null { return this.meta; }

	/** Start a record now (what is added from here on goes into it). */
	begin(info: Begin): GameMeta {
		const t = this.now();
		this.meta = { id: new Date(t).toISOString().slice(0, 10) + '-' + this.newId(), started: t, ...info, entries: 0 };
		this.t0 = t;
		this.count = 0;
		this.add('sys', { ev: 'start' });
		return this.meta;
	}

	/** Take up a record left unfinished (a reload), if it is there and not ended and none is open now. False if not. */
	async resume(id: string, info: Begin = {}): Promise<boolean> {
		if (this.meta) return false;
		await this.flush();
		const old = await this.store.loadMeta(id);
		// (a record begun while this was being asked is not taken from)
		if (!old || old.ended || this.meta) return false;
		this.meta = Object.assign(old, info);
		this.t0 = old.started;
		this.count = old.entries;
		this.add('sys', { ev: 'resume' });
		return true;
	}

	/** Write one thing down (nothing, if there is no record). */
	add(k: string, data: Record<string, unknown> = {}) {
		if (!this.meta) return;
		const at = this.now();
		this.pending.push({ t: at - this.t0, at, k, ...(plain(data) as Record<string, unknown>) });
	}

	/** What the file will say of the game now (who is what, the end). */
	update(patch: Partial<GameMeta>) {
		if (this.meta) Object.assign(this.meta, patch);
	}

	/** Put what is waiting into storage (the one write at a time, in order). */
	flush(): Promise<void> {
		this.writing = this.writing.then(() => this.write()).catch(() => {});
		return this.writing;
	}

	private async write() {
		const m = this.meta;
		if (!m) return;
		const todo = this.pending;
		this.pending = [];
		if (todo.length) {
			// A key of its own for this batch: the time, then a count, then a mark of this writer.
			const key = String(todo[0].at).padStart(15, '0') + '-' + String(this.seq++).padStart(6, '0') + '-' + this.newId();
			await this.store.saveBatch(m.id, key, todo);
			this.count += todo.length;
		}
		m.entries = this.count;
		await this.store.saveMeta(m);
	}

	/** End the record: no more is written to it. */
	async end(result?: unknown) {
		if (!this.meta) return;
		this.add('sys', { ev: 'end' });
		if (result !== undefined) this.meta.summary = result;
		this.meta.ended = this.now();
		await this.flush();
		this.meta = null;
	}

	async list(): Promise<GameMeta[]> {
		await this.flush();
		return this.store.listMeta();
	}

	async entriesOf(id: string): Promise<Entry[]> {
		await this.flush();
		return this.store.loadEntries(id);
	}

	async remove(id: string) {
		await this.flush();
		if (this.meta?.id === id) this.meta = null;
		await this.store.remove(id);
	}
}
