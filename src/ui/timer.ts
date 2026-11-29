/**
 * timer.ts - pausable countdowns, as plain data so they can be saved.
 *
 * A timer is never "ticking" in memory: it records when it was last started
 * and how much had elapsed before that. So it survives a page reload, and a
 * phone that sleeps mid-defence wakes up with the right time left.
 */

export interface Timer {
	durationMs: number;
	/** Wall-clock ms when last started; null while paused. */
	startedAt: number | null;
	/** Time used before the current run. */
	usedMs: number;
}

export const newTimer = (durationMs: number): Timer => ({ durationMs, startedAt: null, usedMs: 0 });

export const used = (t: Timer, now: number) => t.usedMs + (t.startedAt === null ? 0 : now - t.startedAt);
export const remaining = (t: Timer, now: number) => Math.max(0, t.durationMs - used(t, now));
export const running = (t: Timer) => t.startedAt !== null;
export const expired = (t: Timer, now: number) => remaining(t, now) === 0;

/** Whether a running clock has just come to its end (not one found long run out, as on opening the app again). */
export const justRanOut = (t: Timer, now: number) => running(t) && expired(t, now) && used(t, now) - t.durationMs < 15_000;
/** One run of a clock to its end: the same until it is started again or given more time. */
export const runKey = (t: Timer) => `${t.startedAt}:${t.usedMs}:${t.durationMs}`;

export function start(t: Timer, now: number): Timer {
	return t.startedAt === null && !expired(t, now) ? { ...t, startedAt: now } : t;
}

export function pause(t: Timer, now: number): Timer {
	return t.startedAt === null ? t : { ...t, startedAt: null, usedMs: used(t, now) };
}

export function toggle(t: Timer, now: number): Timer {
	return running(t) ? pause(t, now) : start(t, now);
}

/** Back to full time, keeping whether it was running. */
export function restart(t: Timer, now: number): Timer {
	return { durationMs: t.durationMs, usedMs: 0, startedAt: running(t) ? now : null };
}

/** Add (or take away) time; never below what is already used. */
export function extend(t: Timer, deltaMs: number, now: number): Timer {
	return { ...t, durationMs: Math.max(used(t, now), t.durationMs + deltaMs) };
}

/**
 * A day's clock fitted to the table as it thins: the whole length with everyone alive, down towards two
 * fifths of it as the living go, to the quarter minute, and never under a minute (nor over what was set).
 */
export function forTheLiving(ms: number, alive: number, seats: number): number {
	if (!seats || alive >= seats) return ms;
	const fitted = Math.round((ms * (0.4 + (0.6 * Math.max(0, alive)) / seats)) / 15_000) * 15_000;
	return Math.min(ms, Math.max(60_000, fitted));
}

/**
 * A length one tap shorter or longer: by five seconds up to a quarter minute, by a quarter minute up to one, and
 * by `coarse` above that; never under five seconds.
 */
export function stepLength(ms: number, dir: 1 | -1, coarse: number): number {
	const under = (limit: number) => (dir < 0 ? ms <= limit : ms < limit);
	const step = under(15_000) ? 5_000 : under(60_000) ? 15_000 : coarse;
	return Math.max(5_000, ms + dir * step);
}

export function clock(ms: number): string {
	const s = Math.ceil(ms / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Whether Start can do anything: a paused clock with time left. (On 0:00 it does nothing, so the button must not look live.) */
export const canStart = (t: Timer, now: number) => t.startedAt === null && !expired(t, now);

/**
 * Remembers what each clock last showed. The screen ticks four times a second, but a clock's face only
 * changes once a second; redrawing the whole page for nothing keeps the phone busy when a tap arrives.
 * `changed` is true when `face` differs from the last one seen for `key` (and records it).
 */
export function faceWatch() {
	const seen = new Map<string, string>();
	return {
		changed(key: string, face: string): boolean {
			if (seen.get(key) === face) return false;
			seen.set(key, face);
			return true;
		},
		forget(key?: string) { if (key === undefined) seen.clear(); else seen.delete(key); }
	};
}
