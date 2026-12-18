/**
 * recording.ts - the Storyteller's phone writing the game down (net/record.ts is the record itself). The
 * app calls this at the places it already hears everything: each command, each message from a phone, each
 * sent back, the lobby, the village, and whenever the game is saved. Nothing here is ever sent anywhere:
 * a record stays in this device's storage until downloaded or deleted.
 */
import * as G from '../core/index.ts';
import type { GameState } from '../core/index.ts';
import { Recorder, buildFile, fileName, plain, sampler } from '../net/record.ts';
import type { GameMeta } from '../net/record.ts';
import { browserStore } from '../net/recordstore.ts';

/** What the app lends: the game as it stands, what it keeps of the Storyteller's own, and the room. */
export interface RecContext {
	state(): GameState;
	/** The Storyteller's own parts of the saved game that are watched for change (by key). */
	watched(): Record<string, unknown>;
	/** Each player's notebook as the Storyteller holds it, to be written in the summary. */
	notebooks(): unknown;
	/** The game's event log, from which its outline is read. */
	events(): G.GameEvent[];
	room(): string | undefined;
}

const KEY = { on: 'grimoire.record.on', group: 'grimoire.record.group', name: 'grimoire.record.name', active: 'grimoire.record.active' };
const ls = {
	get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
	set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
	del: (k: string) => { try { localStorage.removeItem(k); } catch { /* private mode */ } }
};

/** The table as it stands: each seat's name, character, what they believe, side, whether alive. */
export function seatTable(s: GameState) {
	return s.order.map((id, position) => {
		const x = s.seats[id];
		return { seat: id, position, name: x.name, character: x.character ?? null, believes: x.believes ?? null, alignment: x.alignment ?? null, alive: x.alive };
	});
}

/** The game in short, kept with the record: the script, who was what, how it stands or ended. */
export function summaryOf(s: GameState, notebooks?: unknown, events: G.GameEvent[] = []) {
	let script: unknown = null;
	try {
		const sc = G.getScript(s.scriptId);
		script = { id: sc.id, name: sc.name, characters: sc.characters.map((c) => ({ id: c.id, name: c.name, team: c.team, ability: c.ability })) };
	} catch { /* no script yet */ }
	return {
		script,
		players: seatTable(s),
		phase: s.phase,
		redHerring: s.redHerring,
		bluffs: s.bluffs,
		fabled: s.fabled ?? [],
		/** The game in short (who won, how long, who started as what and how each ended): what a summary is drawn from. */
		outline: s.seats.length ? G.outlineOf(s, events) : null,
		...(notebooks ? { notebooks } : {})
	};
}

export function createRecording(ctx: RecContext) {
	const recorder = new Recorder(browserStore());
	let on = ls.get(KEY.on) !== 'off';
	/** Things written while an unfinished record was still being taken up after a reload. */
	let early: [string, Record<string, unknown>][] | null = [];
	let last: Record<string, string> = {};
	let phaseKey = '';
	let flushTimer: ReturnType<typeof setTimeout> | null = null;
	const sparse = sampler(20_000);
	let persisted = false;

	const info = () => {
		let name = '';
		try { name = G.getScript(ctx.state().scriptId).name; } catch { /* none */ }
		return { group: ls.get(KEY.group) ?? undefined, recorder: ls.get(KEY.name) ?? undefined, room: ctx.room(), script: ctx.state().scriptId || undefined, scriptName: name || undefined };
	};

	function ensure(): boolean {
		if (!on) return false;
		if (recorder.active) return true;
		if (early) return true;
		const m = recorder.begin(info());
		ls.set(KEY.active, m.id);
		if (!persisted && typeof navigator !== 'undefined') { persisted = true; void navigator.storage?.persist?.().catch(() => {}); }
		// A record begun partway through a game (the first thing heard): the table as it stands, to start from.
		if (ctx.state().seats.length) { recorder.add('snapshot', { phase: ctx.state().phase, seats: seatTable(ctx.state()) }); phaseKey = key(ctx.state()); }
		// ...and what the Storyteller has set, to begin with (later changes are written as they come).
		last = {};
		for (const [k, v] of Object.entries(ctx.watched())) { recorder.add('st', { key: k, value: v, initial: true }); last[k] = JSON.stringify(v ?? null); }
		return true;
	}

	const key = (s: GameState) => s.phase.kind + ':' + ((s.phase as { n?: number }).n ?? '');

	function schedule() {
		if (flushTimer) return;
		flushTimer = setTimeout(() => { flushTimer = null; void recorder.flush(); }, 1500);
	}

	const api = {
		get on() { return on; },
		setOn(v: boolean) {
			if (v === on) return;
			if (!v) { recorder.add('sys', { ev: 'recording-off' }); void recorder.flush(); }
			on = v;
			ls.set(KEY.on, v ? 'on' : 'off');
			if (v) { recorder.add('sys', { ev: 'recording-on' }); ensure(); }
		},
		get group() { return ls.get(KEY.group) ?? ''; },
		setGroup(v: string) { ls.set(KEY.group, v.trim().slice(0, 40)); recorder.update({ group: v.trim().slice(0, 40) || undefined }); },
		get name() { return ls.get(KEY.name) ?? ''; },
		setName(v: string) { ls.set(KEY.name, v.trim().slice(0, 30)); recorder.update({ recorder: v.trim().slice(0, 30) || undefined }); },
		/** Whether a record is open now. */
		get active() { return !!recorder.active; },
		/** The id of the record being written, if any. */
		get activeId() { return recorder.active?.id ?? null; },

		/** Write something down. */
		add(k: string, data: Record<string, unknown> = {}) {
			if (!ensure()) return;
			if (early) { early.push([k, data]); return; }
			recorder.add(k, data);
			schedule();
		},
		/** Something that changes a lot and says little (a notebook), at most every so often a key. */
		sparsely(key2: string, k: string, data: Record<string, unknown>) {
			if (sparse(key2)) api.add(k, data);
		},
		/** A command given to the engine, and what came of it. */
		cmd(cmds: unknown, r: { ok: boolean; error?: string; decision?: unknown; events?: unknown }) {
			api.add('cmd', { cmds, ok: r.ok, ...(r.ok ? { events: r.events } : { error: r.error, ...(r.decision ? { decision: r.decision } : {}) }) });
		},
		/** The game was saved: note what the Storyteller changed, a turn of the game, and keep the summary current. */
		saved() {
			if (!on || !recorder.active && !early) return;
			const s = ctx.state();
			for (const [k, v] of Object.entries(ctx.watched())) {
				const now = JSON.stringify(v ?? null);
				if (last[k] !== undefined && last[k] !== now) api.add('st', { key: k, value: v });
				last[k] = now;
			}
			const pk = s.seats.length ? key(s) : '';
			if (pk && pk !== phaseKey) {
				phaseKey = pk;
				api.add('snapshot', { phase: s.phase, seats: seatTable(s), redHerring: s.redHerring, bluffs: s.bluffs, fabled: s.fabled ?? [] });
			}
			recorder.update({ summary: summaryOf(s, ctx.notebooks(), ctx.events()), script: s.scriptId || undefined, players: s.order.map((id) => s.seats[id].name), room: ctx.room(), ...(info().scriptName ? { scriptName: info().scriptName } : {}) });
			schedule();
		},
		/** This game is over for the record (a new game, or the Storyteller left it). */
		async close() {
			if (!recorder.active) return;
			recorder.update({ summary: summaryOf(ctx.state(), ctx.notebooks(), ctx.events()) });
			ls.del(KEY.active);
			phaseKey = '';
			last = {};
			await recorder.end();
		},
		/** Put what is waiting into storage now (the page is going). */
		flush() { return recorder.flush(); },
		list(): Promise<GameMeta[]> { return recorder.list(); },
		async file(id: string): Promise<{ name: string; text: string } | null> {
			const [meta] = (await recorder.list()).filter((m) => m.id === id);
			if (!meta) return null;
			const entries = await recorder.entriesOf(id);
			const summary = meta.summary as { script?: unknown } | null | undefined;
			return { name: fileName(meta), text: JSON.stringify(buildFile(meta, entries, summary?.script ?? null), null, 1) };
		},
		/** Every record in one file. */
		async all(): Promise<{ name: string; text: string } | null> {
			const metas = await recorder.list();
			if (!metas.length) return null;
			const files = [];
			for (const m of metas) files.push(buildFile(m, await recorder.entriesOf(m.id), (m.summary as { script?: unknown } | null | undefined)?.script ?? null));
			const g = (ls.get(KEY.group) ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
			return { name: (g ? g + '-' : '') + 'all-records.json', text: JSON.stringify({ grimoire_records: files.length, records: files }, null, 1) };
		},
		async remove(id: string) {
			if (recorder.active?.id === id) ls.del(KEY.active);
			await recorder.remove(id);
		},
		/** After a reload: take up the record that was open, if any, then write what came in the meantime. */
		async start() {
			const id = ls.get(KEY.active);
			const queued = early ?? [];
			let resumed = false;
			if (on && id) resumed = await recorder.resume(id, info()).catch(() => false);
			if (!resumed) ls.del(KEY.active);
			early = null;
			if (resumed) last = {};
			for (const [k, d] of queued) api.add(k, d);
		},
		plain
	};
	return api;
}

export type Recording = ReturnType<typeof createRecording>;

/**
 * A recording that writes nothing and touches no storage, for a demo (#demo=...): it is not a game of this device,
 * so it must not begin a record, join the one a real game has open, or put that one away.
 */
export function quietRecording(): Recording {
	return {
		get on() { return false; },
		setOn() {},
		get group() { return ''; },
		setGroup() {},
		get name() { return ''; },
		setName() {},
		get active() { return false; },
		get activeId() { return null; },
		add() {},
		sparsely() {},
		cmd() {},
		saved() {},
		async close() {},
		async flush() {},
		async list() { return []; },
		async file() { return null; },
		async all() { return null; },
		async remove() {},
		async start() {},
		plain
	};
}
