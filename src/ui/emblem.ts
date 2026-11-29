/**
 * emblem.ts - the little painted badges of the script menus: one for each way of choosing, one for each
 * of the book's own scripts, and for every other script a coat of arms of its own, made from its name.
 * Plain data, ten pixels by seven: each letter an ink (EMBLEM_INKS).
 */
export const EMBLEM_INKS: Record<string, [number, number, number]> = {
	r: [158, 38, 32], d: [92, 24, 22], g: [214, 168, 66], b: [42, 64, 128], l: [122, 162, 208], v: [128, 78, 150],
	n: [78, 118, 62], w: [238, 224, 192], k: [30, 22, 16], t: [112, 78, 48], s: [172, 170, 162], e: [34, 90, 96]
};

/** A badge drawn with '.' for its field. */
const on = (field: string, rows: string[]): string[] => rows.map((r) => r.replaceAll('.', field));

/** The ways of choosing a script. */
export const SECTION_EMBLEMS = {
	// a crown
	official: on('r', ['..........', '.g..gg..g.', '.gg.gg.gg.', '.gggggggg.', '.gbgrrgbg.', '.gggggggg.', '..........']),
	// a heart
	popular: on('b', ['..........', '..rr..rr..', '.rwrrrrrr.', '.rrrrrrrr.', '..rrrrrr..', '...rrrr...', '....rr....']),
	// a quill and its ink
	mine: on('n', ['.......ww.', '.....wwww.', '....wwwg..', '...wwwg...', '..wwg.....', '..tg......', '.t..kkkk..']),
	// a die
	random: on('v', ['..........', '.wwwwwwww.', '.wkwwwwkw.', '.wwwkkwww.', '.wkwwwwkw.', '.wwwwwwww.', '..........']),
	// a reading glass
	search: on('t', ['..gggg....', '.gwwllg...', '.gwlllg...', '.gllllg...', '..ggggw...', '.......ww.', '........ww']),
	// an open book
	editions: on('d', ['..........', '.www..www.', '.wkkwwkkw.', '.wwwwwwww.', '.wkkwwkkw.', '.wwwwwwww.', '.gggggggg.']),
	// a cottage
	teensy: on('b', ['....rr....', '..rrrrrr..', '.rrrrrrrr.', '..wwwwww..', '..wlwwtw..', '..wwwwtw..', 'nnnnnnnnnn']),
	// a star
	featured: on('k', ['....gg....', '...gggg...', 'gggggggggg', '.gggwwggg.', '..gggggg..', '.ggg..ggg.', '.g......g.'])
};

/** The book's own scripts: a cauldron, a red moon over the pines, a violet, a lighthouse. */
const OWN: Record<string, string[]> = {
	'trouble-brewing': on('r', ['...n..n...', '.n...n....', 'kkkkkkkkkk', '.kwkkkkkk.', '.kkkkkkkk.', '..kkkkkk..', '..k.gg.k..']),
	'bad-moon-rising': on('b', ['...rrr....', '..rr....w.', '..rr......', '..rrr.....', '.n.rrr..n.', 'nnn.n..nnn', 'nnnnnnnnnn']),
	'sects-and-violets': on('k', ['....vv....', '.vvvvvvvv.', '.vvvggvvv.', '..vvggvv..', '..vv..vv..', '....nn....', '..nnnn....']),
	'laissez-un-faire': on('e', ['....gg....', 'ww..kk..ww', '....ww....', '....rr....', '...wwww...', '...rrrr...', 'llllllllll'])
};

/** The same four drawn finer, for a script's logo (eighteen by twelve; the frame goes round them). */
const FINE: Record<string, string[]> = {
	'trouble-brewing': on('r', [
		'......n...........', '....nn.....n......', '..........nn......', '.......n..........', '..ssssssssssssss..', '...nnnnnnnnnnnn...',
		'.kkkkkkkkkkkkkkkk.', '.kswkkkkkkkkkkkkk.', '.kskkkkkkkkkkkkkk.', '..kkkkkkkkkkkkkk..', '...kk...gg...kk...', '..kk...gwwg...kk..']),
	'bad-moon-rising': on('b', [
		'.....rrrr.........', '...rrrr.......w...', '..rrr.............', '..rrr....w........', '..rrr...........w.', '..rrrr............',
		'...rrrrr..........', '.....rrrr.....n...', '...n.........nnn..', '..nnn....n..nnnnn.', '.nnnnn..nnn.nnnnn.', 'nnnnnnnnnnnnnnnnnn']),
	'sects-and-violets': on('k', [
		'.......vvvv.......', '......vvvvvv......', '..vvv.vvvvvv.vvv..', '.vvvvvvvggvvvvvvv.', '.vvvvvvggggvvvvvv.', '..vvvvggwwggvvvv..',
		'.....vvggggvv.....', '....vvvv..vvvv....', '....vvv.nn.vvv....', '........nn........', '...nnn..nn..nnn...', '.....nnnnnnnn.....']),
	'laissez-un-faire': on('e', [
		'........rr........', 'ww.....rrrr.....ww', '..www..kggk..www..', '.....wwkggkww.....', '.......kkkk.......', '.......wwww.......',
		'.......rrrr.......', '......wwwwww......', '......rrrrrr......', '.....wwwwwwww.....', '.l.tttttttttttt.l.', 'llllllllllllllllll'])
};

/** Twice the size, its slanting edges rounded (the "scale2x" rule): a corner takes its two neighbours' ink where they agree. */
function doubled(art: string[]): string[] {
	const at = (x: number, y: number) => art[Math.max(0, Math.min(art.length - 1, y))][Math.max(0, Math.min(art[0].length - 1, x))];
	return art.flatMap((r, y) => {
		let top = '', bottom = '';
		for (let x = 0; x < r.length; x++) {
			const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
			top += (c === a && c !== d && a !== b ? a : p) + (a === b && a !== c && b !== d ? b : p);
			bottom += (d === c && d !== b && c !== a ? c : p) + (b === d && b !== a && d !== c ? d : p);
		}
		return [top, bottom];
	});
}

/** A script's logo, twenty by fourteen: its badge drawn large, in a rule of gold with dark corners. */
export function scriptLogoArt(id: string): string[] {
	const fine = FINE[id];
	// (a shield is a little tall for the frame: two of its middle rows are left out, so its point stays)
	const art = fine ?? doubled(scriptEmblem(id)).filter((_, y) => y !== 3 && y !== 7).map((r) => r.slice(1, 19));
	const rule = 'k' + 'g'.repeat(18) + 'k';
	return [rule, ...art.map((r) => 'g' + r + 'g'), rule];
}

/** A shield's outline: where its field lies. */
const SHIELD = ['.########.', '.########.', '.########.', '.########.', '..######..', '...####...', '....##....'];
/** What may be laid on a shield's field (u across 0-7, v down 0-6). */
const CHARGES: ((u: number, v: number) => boolean)[] = [
	(u) => u === 3 || u === 4,
	(_, v) => v === 2 || v === 3,
	(u, v) => u === 3 || u === 4 || v === 2,
	(u, v) => Math.abs(u - v * 1.2) < 0.9 || Math.abs(7 - u - v * 1.2) < 0.9,
	(u, v) => Math.abs(u - v) <= 1,
	(u, v) => v === 4 - Math.min(u, 7 - u) || v === 5 - Math.min(u, 7 - u),
	(_, v) => v <= 1,
	(u) => u >= 4,
	(u, v) => (u >= 4) !== (v >= 3),
	(u, v) => (u - 3.5) ** 2 + (v - 2.5) ** 2 <= 4.6,
	(u, v) => (((u >> 1) + (v >> 1)) & 1) === 1,
	(_, v) => v === 1 || v === 4
];

/** The badge of a script: its own if the book has one, else arms made from its name (a custom script keeps them while its name stays). */
export function scriptEmblem(id: string): string[] {
	const own = OWN[id];
	if (own) return own;
	const name = id.startsWith('custom:') && id.includes('|') ? id.slice(id.indexOf('|') + 1) : id;
	const h = [...name].reduce((k, ch) => Math.imul(k ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;
	// A metal on a colour, as heralds have it, so the charge always shows.
	const colour = 'rbnvk'[h % 5], metal = 'gws'[(h >>> 8) % 3];
	const charge = CHARGES[(h >>> 16) % CHARGES.length];
	const swap = (h >>> 24) % 4 === 0;
	return SHIELD.map((r, v) => [...r].map((p, x) => (p === '#' ? (charge(x - 1, v) !== swap ? metal : colour) : 't')).join(''));
}
