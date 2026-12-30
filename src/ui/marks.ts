/** marks.ts - the two small signs by a player's name that must never be taken for each other: a raised hand (gold, open) and a cross (the dead), bone edged in black so it stands out on anything. */
const ART = {
	hand: ['..#.#...', '..#.#.#.', '#.#.#.#.', '#.#.#.#.', '#.#####.', '#######.', '.######.', '..####..', '..####..'],
	cross: ['...###...', '...###...', '...###...', '#########', '#########', '#########', '...###...', '...###...', '...###...', '...###...', '...###...', '...###...']
};
export type Sign = keyof typeof ART;
/** What the painted pages write for them. */
export const signOf = (t: string | undefined): Sign | null => (t === '\u2191' ? 'hand' : t === '\u2020' ? 'cross' : null);
/** The sign as a picture, in the ink of the words round it. */
export function sign(s: Sign, size = 18): SVGSVGElement {
	const art = ART[s], w = art[0].length, h = art.length, t = document.createElement('template'), edge = s === 'cross' ? 1.4 : 0;
	// (a run of squares at a time, so no seam shows between them)
	const dots = (more: number) => art.flatMap((r, y) => [...r.matchAll(/#+/g)].map((m) => `<path d="M${m.index - more} ${y - more}h${m[0].length + 2 * more}v${1 + 2 * more}h-${m[0].length + 2 * more}z"/>`)).join('');
	t.innerHTML = `<svg class="sign ${s}" viewBox="${-edge} ${-edge} ${w + 2 * edge} ${h + 2 * edge}" width="${size}" height="${Math.round((size * (h + 2 * edge)) / (w + 2 * edge))}" fill="currentColor" shape-rendering="${edge ? 'geometricPrecision' : 'crispEdges'}" aria-hidden="true">${edge ? `<g fill="#120d0a">${dots(edge)}</g>` : ''}${dots(edge ? 0.2 : 0)}</svg>`;
	return t.content.firstChild as SVGSVGElement;
}
