/**
 * portrait-grid.mjs - one picture of every portrait drawn so far, to share: each on its team's ground
 * with its name lettered under it, set out by designation. Writes dist/share/grimoire-portraits.png.
 *   npm run grid                  makes it and opens it
 *   node tools/portrait-grid.mjs  makes it only
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { SCRIPTS, FABLED } from '../src/core/index.ts';
import { EXPERIMENTAL } from '../src/core/scripts/experimental.ts';
import { GROUNDS, glowTone, groundOf } from '../src/ui/backdrop.ts';
import { texturaGlyph } from '../src/ui/textura.ts';

const { ink, figures } = JSON.parse(readFileSync(new URL('../art/portraits.json', import.meta.url), 'utf8'));
const rgbOf = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));

// Everyone, once each, in the order the scripts give them.
const all = new Map();
for (const c of [...Object.values(SCRIPTS).flatMap((s) => [...s.characters, ...(s.travellers ?? [])]), ...EXPERIMENTAL, ...FABLED])
	if (!all.has(c.id)) all.set(c.id, { id: c.id, name: c.name, team: c.team ?? 'fabled' });
const drawn = [...all.values()].filter((c) => figures[c.id]?.some((r) => /[^.]/.test(r)));
const TEAMS = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demons', 'demon'], ['Travellers', 'traveller'], ['Fabled', 'fabled']];
const sections = TEAMS.map(([label, team]) => [label, drawn.filter((c) => c.team === team)]).filter(([, of]) => of.length);

const PAGE = [228, 216, 192], INK = [35, 29, 24], RED = [138, 38, 32], GOLD = [196, 154, 66];
const ACROSS = 6, CELL = 9, PIC = 16 * CELL, PITCH = PIC + 32, MARGIN = 40;
const NAME_H = 56, TILE_H = PIC + 8 + NAME_H + 14, HEAD_H = 56, TITLE_H = 100;
const W = MARGIN * 2 + ACROSS * PITCH;
const H = MARGIN + TITLE_H + sections.reduce((k, [, of]) => k + HEAD_H + Math.ceil(of.length / ACROSS) * TILE_H, 0) + MARGIN;

const rgba = Buffer.alloc(W * H * 4);
const fill = (x, y, w, h, c) => {
	for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) rgba.set([...c, 255], (j * W + i) * 4);
};

/** A word in the book's textura: its letters side by side, the capital marked to be coloured apart. */
function letters(word) {
	let x = 0;
	const at = [];
	[...word].forEach((ch, n) => {
		if (ch === ' ') { x += 4; return; }
		const cap = ch !== ch.toLowerCase() || (n === 0 && /[a-z]/i.test(ch));
		const g = texturaGlyph(ch, cap);
		if (!g) throw new Error(`the textura has no "${ch}" (${word})`);
		g.forEach((r, y) => [...r].forEach((p, i) => { if (p === '#') at.push([x + i, y, cap && n === 0]); }));
		x += g[0].length + 1;
	});
	return { at, w: x - 1 };
}
function write(word, mid, y, scale, colour, capital) {
	const t = letters(word);
	const x = Math.round(mid - (t.w * scale) / 2);
	for (const [i, j, cap] of t.at) fill(x + i * scale, y + j * scale, scale, scale, cap ? capital : colour);
}

fill(0, 0, W, H, PAGE);
for (const [x, y, w, h] of [[12, 12, W - 24, 6], [12, H - 18, W - 24, 6], [12, 12, 6, H - 24], [W - 18, 12, 6, H - 24]]) fill(x, y, w, h, GOLD);
write('Grimoire', W / 2, MARGIN, 6, INK, GOLD);

let y = MARGIN + TITLE_H;
for (const [label, of] of sections) {
	write(label, W / 2, y + 8, 3, RED, RED);
	y += HEAD_H;
	for (let k = 0; k < of.length; k += ACROSS) {
		const row = of.slice(k, k + ACROSS);
		// (a short row stands in the middle)
		const x0 = Math.round((W - row.length * PITCH) / 2);
		row.forEach((c, n) => {
			const x = x0 + n * PITCH + (PITCH - PIC) / 2;
			const tones = GROUNDS[groundOf(c.team)];
			fill(x - 4, y - 4, PIC + 8, PIC + 8, GOLD);
			for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
				const hex = ink[figures[c.id][j]?.[i]];
				fill(x + i * CELL, y + j * CELL, CELL, CELL, hex ? rgbOf(hex) : tones[glowTone(i, j, 8, 7, 10)]);
			}
			const words = c.name.split(' ');
			const lines = words.length > 1 && letters(c.name).w * 2 > PITCH - 8 ? [words[0], words.slice(1).join(' ')] : [c.name];
			lines.forEach((l, m) => write(l, x + PIC / 2, y + PIC + 10 + m * 26, letters(l).w * 2 > PITCH - 4 ? 1 : 2, INK, RED));
		});
		y += TILE_H;
	}
}

const chunk = (k, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(k, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(b) >>> 0); return Buffer.concat([l, b, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let j = 0; j < H; j++) rgba.copy(raw, j * (W * 4 + 1) + 1, j * W * 4, (j + 1) * W * 4);
mkdirSync(new URL('../dist/share/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/share/grimoire-portraits.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`dist/share/grimoire-portraits.png ${W}x${H}: ${drawn.length} portraits (${sections.map(([l, of]) => `${l} ${of.length}`).join(', ')})`);
console.log('drawn but not a character:', Object.keys(figures).filter((id) => !all.has(id)).join(' ') || 'none');
// (--open: shown in whatever opens pictures here)
if (process.argv.includes('--open')) {
	const file = fileURLToPath(new URL('../dist/share/grimoire-portraits.png', import.meta.url));
	const by = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
	spawn(by, [file], { detached: true, stdio: 'ignore' }).unref();
}
