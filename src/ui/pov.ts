/**
 * pov.ts - a circle of seats as the one looking at it sits in it: themself at six o'clock, the others clockwise
 * from them, as round a real table. A player stands at their own place; the Storyteller (who has none) in the gap
 * between the last seat and the first, so that seat one is on their left.
 */

/** Where seat 0 of `n` stands, as a fraction of the way round clockwise from the top. `me`: the viewer's own seat, or -1. */
export function ringStart(n: number, me = -1): number {
	const s = me >= 0 && me < n ? 0.5 - me / n : 0.5 + 0.5 / Math.max(1, n);
	return ((s % 1) + 1) % 1;
}

/** The angle of seat `i` of `n`, in radians clockwise from the top. */
export const seatAngle = (i: number, n: number, me = -1): number => 2 * Math.PI * (ringStart(n, me) + i / Math.max(1, n));
