/** marks.ts - the two small signs by a player's name that must never be taken for each other: a raised hand (gold, open) and a skull (the dead). */
const ART = {
	hand: ['..#.#...', '..#.#.#.', '#.#.#.#.', '#.#.#.#.', '#.#####.', '#######.', '.######.', '..####..', '..####..'],
	skull: ['.#######.', '#########', '#..###..#', '#..###..#', '####.####', '.#######.', '.#.#.#.#.', '.#.#.#.#.']
};
export type Sign = keyof typeof ART;
/** What the painted pages write for them. */
export const signOf = (t: string | undefined): Sign | null => (t === '\u2191' ? 'hand' : t === '\u2020' ? 'skull' : null);
/** The sign as a picture, in the ink of the words round it. */
export function sign(s: Sign, size = 18): SVGSVGElement {
	const art = ART[s], w = art[0].length, h = art.length, t = document.createElement('template');
	t.innerHTML = `<svg class="sign ${s}" viewBox="0 0 ${w} ${h}" width="${size}" height="${Math.round((size * h) / w)}" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${art.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `<path d="M${x} ${y}h1v1h-1z"/>` : ''))).join('')}</svg>`;
	return t.content.firstChild as SVGSVGElement;
}
