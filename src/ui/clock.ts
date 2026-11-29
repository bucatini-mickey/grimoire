/**
 * clock.ts - the pixel clock that turns while something loads or is waited for: over the page before the app
 * has run (build.mjs draws it into index.html) and on the grid while a phone looks for its game. A gold rim,
 * a parchment face with the four quarters marked, a short hand that rests and a long one that goes round.
 * Plain data, so it imports nothing.
 */
export const CLOCK_SIDE = 15;
/** How many places the long hand stands in, once round. */
export const CLOCK_PLACES = 8;

/** The inks: the rim's light, gold and shade, the face, the quarter marks, the hands and the pin. */
export const CLOCK_INKS: Record<string, [number, number, number]> = {
	l: [232, 186, 82], r: [190, 144, 54], d: [128, 92, 30], f: [232, 220, 188], m: [150, 128, 88], h: [42, 32, 26], p: [154, 42, 34]
};

const MID = (CLOCK_SIDE - 1) / 2;
export type ClockDot = { x: number; y: number; ink: string };

/** The clock without its hands: rows of ink letters, '.' for nothing. */
export function clockCase(): string[] {
	return Array.from({ length: CLOCK_SIDE }, (_, y) => Array.from({ length: CLOCK_SIDE }, (_, x) => {
		const dx = x - MID, dy = y - MID, far = Math.hypot(dx, dy);
		if (far > MID + 0.4) return '.';
		if (far > MID - 1.6) return dx + dy < -4 ? 'l' : dx + dy > 4 ? 'd' : 'r';
		return Math.max(Math.abs(dx), Math.abs(dy)) === 4 && (dx === 0 || dy === 0) ? 'm' : 'f';
	}).join(''));
}

/** The hands and their pin, the long hand in its place number `step` (counted round from twelve). */
export function clockHands(step: number): ClockDot[] {
	const turn = (((step % CLOCK_PLACES) + CLOCK_PLACES) % CLOCK_PLACES) * 2 * Math.PI / CLOCK_PLACES;
	const aslant = Math.abs(Math.sin(2 * turn)) > 0.5;
	// (a slanting hand takes fewer steps to reach as far)
	const long = Array.from({ length: aslant ? 3 : 4 }, (_, k) => ({ x: MID + Math.round(Math.sin(turn)) * (k + 1), y: MID - Math.round(Math.cos(turn)) * (k + 1), ink: 'h' }));
	// The short hand rests at about ten o'clock.
	const short = [{ x: MID - 1, y: MID, ink: 'h' }, { x: MID - 2, y: MID - 1, ink: 'h' }];
	return [...short, ...long, { x: MID, y: MID, ink: 'p' }];
}

/** The whole clock with its long hand at `step`. */
export function clockPixels(step: number): string[] {
	const rows = clockCase().map((r) => [...r]);
	for (const { x, y, ink } of clockHands(step)) rows[y][x] = ink;
	return rows.map((r) => r.join(''));
}
