/**
 * portrait-grid.mjs - one picture of every portrait drawn so far, to share (laid out by
 * portrait-sheet.mjs). Writes dist/share/grimoire-portraits.png.
 *   npm run grid                  makes it and opens it
 *   node tools/portrait-grid.mjs  makes it only
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { CAST } from './cast.mjs';
import { portraitSheet } from './portrait-sheet.mjs';

const { ink, figures } = JSON.parse(readFileSync(new URL('../art/portraits.json', import.meta.url), 'utf8'));
const pictures = Object.fromEntries(Object.entries(figures).map(([id, rows]) => [id, rows.map((r) => [...r].map((ch) => ink[ch] ?? null))]));
const sheet = portraitSheet(CAST, pictures);
const { w: W, h: H } = sheet, rgba = Buffer.from(sheet.rgba);

const chunk = (k, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(k, 'latin1'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(b) >>> 0); return Buffer.concat([l, b, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let j = 0; j < H; j++) rgba.copy(raw, j * (W * 4 + 1) + 1, j * W * 4, (j + 1) * W * 4);
mkdirSync(new URL('../dist/share/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/share/grimoire-portraits.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(`dist/share/grimoire-portraits.png ${W}x${H}: ${sheet.count} portraits (${sheet.sections.map(([l, n]) => `${l} ${n}`).join(', ')})`);
console.log('drawn but not a character:', Object.keys(figures).filter((id) => !CAST.some((c) => c.id === id)).join(' ') || 'none');
// (--open: shown in whatever opens pictures here)
if (process.argv.includes('--open')) {
	const file = fileURLToPath(new URL('../dist/share/grimoire-portraits.png', import.meta.url));
	const by = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
	spawn(by, [file], { detached: true, stdio: 'ignore' }).unref();
}
