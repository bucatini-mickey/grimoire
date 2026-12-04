/**
 * portrait-sheet.mjs - the layout of the shareable picture of every portrait: each on its team's ground
 * with its name lettered under it, set out by designation. Pure (pixels in, pixels out), so that
 * tools/portrait-grid.mjs (a PNG here) and the Grimoire Icons page (tools/studio, bundled in) draw the
 * same picture.
 */
import { GROUNDS, glowTone, groundOf } from '../src/ui/backdrop.ts';
import { texturaGlyph } from '../src/ui/textura.ts';

const PAGE = [228, 216, 192], INK = [35, 29, 24], RED = [138, 38, 32], GOLD = [196, 154, 66];
const ACROSS = 6, CELL = 9, PIC = 16 * CELL, PITCH = PIC + 32, MARGIN = 40;
const NAME_H = 56, TILE_H = PIC + 8 + NAME_H + 14, HEAD_H = 56, TITLE_H = 100;
const TEAMS = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demons', 'demon'], ['Travellers', 'traveller'], ['Fabled', 'fabled']];
const rgbOf = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));

/** A word in the book's textura: its letters side by side, the capital marked to be coloured apart. */
function letters(word) {
	let x = 0;
	const at = [];
	[...word].forEach((ch, n) => {
		if (ch === ' ') { x += 4; return; }
		const cap = ch !== ch.toLowerCase() || (n === 0 && /[a-z]/i.test(ch));
		// (the textura has no apostrophe of its own, and a name may have one; anything else it lacks is left out)
		const g = ch === '’' || ch === "'" ? ['..', '##', '.#', '#.'] : texturaGlyph(ch, cap);
		if (!g) return;
		g.forEach((r, y) => [...r].forEach((p, i) => { if (p === '#') at.push([x + i, y, cap && n === 0]); }));
		x += g[0].length + 1;
	});
	return { at, w: x - 1 };
}

/**
 * `cast`: every character in the order to show them, as {id, name, team}. `pictures`: by id, 16 rows of 16
 * colours ('#rrggbb', or null where the ground shows). Returns the picture as RGBA bytes with its size, how
 * many portraits it holds and how many of each designation.
 */
export function portraitSheet(cast, pictures) {
	const drawn = cast.filter((c) => pictures[c.id]?.some((r) => r.some(Boolean)));
	const sections = TEAMS.map(([label, team]) => [label, drawn.filter((c) => c.team === team)]).filter(([, of]) => of.length);
	const w = MARGIN * 2 + ACROSS * PITCH;
	const h = MARGIN + TITLE_H + sections.reduce((k, [, of]) => k + HEAD_H + Math.ceil(of.length / ACROSS) * TILE_H, 0) + MARGIN;
	const rgba = new Uint8Array(w * h * 4);
	const fill = (x, y, bw, bh, c) => {
		for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) rgba.set([c[0], c[1], c[2], 255], (j * w + i) * 4);
	};
	const write = (word, mid, y, scale, colour, capital) => {
		const t = letters(word);
		const x = Math.round(mid - (t.w * scale) / 2);
		for (const [i, j, cap] of t.at) fill(x + i * scale, y + j * scale, scale, scale, cap ? capital : colour);
	};

	fill(0, 0, w, h, PAGE);
	for (const [x, y, bw, bh] of [[12, 12, w - 24, 6], [12, h - 18, w - 24, 6], [12, 12, 6, h - 24], [w - 18, 12, 6, h - 24]]) fill(x, y, bw, bh, GOLD);
	write('Grimoire', w / 2, MARGIN, 6, INK, GOLD);

	let y = MARGIN + TITLE_H;
	for (const [label, of] of sections) {
		write(label, w / 2, y + 8, 3, RED, RED);
		y += HEAD_H;
		for (let k = 0; k < of.length; k += ACROSS) {
			const row = of.slice(k, k + ACROSS);
			// (a short row stands in the middle)
			const x0 = Math.round((w - row.length * PITCH) / 2);
			row.forEach((c, n) => {
				const x = x0 + n * PITCH + (PITCH - PIC) / 2;
				const tones = GROUNDS[groundOf(c.team)];
				fill(x - 4, y - 4, PIC + 8, PIC + 8, GOLD);
				for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
					const hex = pictures[c.id][j]?.[i];
					fill(x + i * CELL, y + j * CELL, CELL, CELL, hex ? rgbOf(hex) : tones[glowTone(i, j, 8, 7, 10)]);
				}
				const words = c.name.split(' ');
				const lines = words.length > 1 && letters(c.name).w * 2 > PITCH - 8 ? [words[0], words.slice(1).join(' ')] : [c.name];
				lines.forEach((l, m) => write(l, x + PIC / 2, y + PIC + 10 + m * 26, letters(l).w * 2 > PITCH - 4 ? 1 : 2, INK, RED));
			});
			y += TILE_H;
		}
	}
	return { w, h, rgba, count: drawn.length, sections: sections.map(([label, of]) => [label, of.length]) };
}
