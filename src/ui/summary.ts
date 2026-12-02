/**
 * summary.ts - a game, or a night of several, in short: what the recorded games' outlines (core/outline.ts, kept in each
 * record's summary) add up to. Pure: the pages and the shareable picture are drawn from these.
 */
import type { GameMeta } from '../net/record.ts';
import type { Outline } from '../core/index.ts';

/** One recorded game in a line. */
export interface GameLine {
	id: string;
	started: number;
	scriptName: string;
	players: number;
	winner: 'good' | 'evil' | null;
	reason: string | null;
	/** Days played (nights too if not known). */
	days: number;
	alive: number;
	/** Each seat's side and whether still alive at the end, in seating order. */
	seats: { alignment: 'good' | 'evil'; alive: boolean }[];
	outline: Outline | null;
}

/** What each person did over the night. */
export interface PersonLine { name: string; games: number; wins: number; evilGames: number; died: number }

export interface NightSummary {
	title: string;
	from: number;
	to: number;
	games: GameLine[];
	good: number;
	evil: number;
	unfinished: number;
	people: PersonLine[];
	/** The characters that came up most, as ids with how many times they were played. */
	characters: { id: string; count: number }[];
	longest: GameLine | null;
	quickest: GameLine | null;
}

type Kept = { outline?: Outline | null; players?: { name: string; character: string | null; alignment: 'good' | 'evil' | null; alive: boolean }[]; phase?: { kind?: string; winner?: 'good' | 'evil'; reason?: string } } | null | undefined;

/** A recorded game as a line, or null if it never got as far as a table. */
export function lineOf(meta: GameMeta): GameLine | null {
	const k = meta.summary as Kept;
	if (!k) return null;
	const o = k.outline ?? null;
	const players = o ? o.players.map((p) => ({ alignment: p.alignment, alive: p.alive })) : (k.players ?? []).filter((p) => p.alignment).map((p) => ({ alignment: p.alignment!, alive: p.alive }));
	if (!players.length) return null;
	const winner = o?.winner ?? (k.phase?.kind === 'over' ? k.phase.winner ?? null : null);
	return {
		id: meta.id, started: meta.started, scriptName: meta.scriptName ?? meta.script ?? 'a script', players: players.length,
		winner, reason: o?.reason ?? (k.phase?.kind === 'over' ? k.phase.reason ?? null : null),
		days: o?.days ?? 0, alive: players.filter((p) => p.alive).length, seats: players, outline: o
	};
}

/** A night's games added up (the oldest first). */
export function nightOf(metas: GameMeta[], title: string): NightSummary {
	const games = metas.map(lineOf).filter((g): g is GameLine => !!g).sort((a, b) => a.started - b.started);
	const people = new Map<string, PersonLine>();
	const chars = new Map<string, number>();
	for (const g of games) {
		for (const p of g.outline?.players ?? []) {
			if (p.traveller) continue;
			const x = people.get(p.name) ?? { name: p.name, games: 0, wins: 0, evilGames: 0, died: 0 };
			x.games++;
			if (g.winner && p.alignment === g.winner) x.wins++;
			if (p.alignment === 'evil') x.evilGames++;
			if (p.fate) x.died++;
			people.set(p.name, x);
			if (p.started) chars.set(p.started, (chars.get(p.started) ?? 0) + 1);
		}
	}
	const done = games.filter((g) => g.winner);
	return {
		title, from: games[0]?.started ?? Date.now(), to: games.length ? games[games.length - 1].started : Date.now(), games,
		good: games.filter((g) => g.winner === 'good').length, evil: games.filter((g) => g.winner === 'evil').length, unfinished: games.length - done.length,
		people: [...people.values()].sort((a, b) => b.wins - a.wins || b.games - a.games || a.name.localeCompare(b.name)),
		characters: [...chars.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)).slice(0, 6),
		longest: done.length > 1 ? done.reduce((a, b) => (b.days > a.days ? b : a)) : null,
		quickest: done.length > 1 ? done.reduce((a, b) => (b.days < a.days ? b : a)) : null
	};
}

/** The games to put in a night's summary: those finished, begun within half a day of the latest one (a night's play). */
export function recentNight(metas: GameMeta[], within = 12 * 3600_000): GameMeta[] {
	const done = metas.filter((m) => lineOf(m)?.winner);
	if (!done.length) return [];
	const last = Math.max(...done.map((m) => m.started));
	return done.filter((m) => last - m.started <= within);
}
