// What stands in the village as the game draws it, a picture of each thing on one square of ground, for the art editor
// to trace from: node tools/village-guides.mjs out-folder   (writes village.png and village.json; needs Playwright)
import * as esbuild from 'esbuild';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = resolve(import.meta.dirname, '..'), out = resolve(process.argv[2] ?? 'guides');

// [id, name, what stands there, the ground under it]
const T = (id, name, thing, mat = 'wood') => [id, name, { things: [thing], mat }];
const G = (mat, name) => ['ground-' + mat.replace(' ', '-'), name, { things: [], mat }];
const W = (id, name, mat, o = {}) => ['wall-' + id, name, { things: [], mat, tile: 'wall', ...o }];
const THINGS = [
	T('in-table', 'Table', 'table'), T('in-chair', 'Stool', 'chair'), T('in-bed', 'Bed', 'bed'), T('in-chest', 'Chest', 'chest'), T('in-barrel', 'Barrel', 'barrel'), T('in-bookshelf', 'Bookshelf', 'bookshelf'),
	T('in-oven', 'Oven', 'oven', 'stone block'), T('in-brazier', 'Hearth', 'brazier', 'stone block'), T('in-candle', 'Candle', 'candle'), T('in-altar', 'Altar', 'altar', 'stone block'), T('in-pew', 'Pew', 'pew', 'stone block'),
	T('in-coffin', 'Coffin', 'coffin', 'stone block'), T('in-anvil', 'Anvil', 'anvil'), T('in-loom', 'Loom', 'loom'), T('in-lamp', 'Lamp', 'lamp'), T('in-piano', 'Piano', 'piano'),
	['in-stair-up', 'Stairs up', { things: [], mat: 'wood', tile: 'stair-up' }], ['in-stair-down', 'Stairs down', { things: [], mat: 'wood', tile: 'stair-down' }],
	T('out-well', 'Well', 'well', 'cobble'), T('out-torch', 'Torch', 'torch', 'soil'), T('out-sign', 'Signpost', 'sign', 'soil'), T('out-statue', 'Cross', 'statue', 'cobble'), T('out-hay', 'Hay bale', 'hay bale', 'soil'),
	T('out-cart', 'Cart', 'cart', 'soil'), T('out-oak', 'Oak', 'oak', 'grass'), ['out-tree', 'Woodland tree', { things: [], mat: 'leaves', tile: 'wall' }], ['out-pine', 'Pine', { things: [], mat: 'pine', tile: 'wall' }], T('out-bare', 'Bare tree', 'bare tree', 'grass'),
	T('out-fern', 'Fern', 'fern', 'grass'), T('out-flowers', 'Flowers', 'flowers', 'grass'), T('out-crops', 'Crops', 'crops', 'tilled'), T('out-reeds', 'Reeds', 'reeds', 'water'), T('out-bridge', 'Plank bridge', 'plank bridge', 'water'),
	T('out-gaslamp', 'Gas lamp', 'gas lamp', 'cobble'), T('out-beacon', 'Beacon', 'beacon', 'cobble'), T('out-rail', 'Ship’s rail', 'rail', 'teak'), T('out-lifeboat', 'Lifeboat', 'lifeboat', 'teak'), T('out-wheel', 'Ship’s wheel', 'wheel', 'teak'),
	W('stone', 'Stone wall', 'stone block'), W('stone-side', 'Stone wall, side', 'stone block', { side: 1 }), W('timber', 'Timber wall', 'wood'), W('timber-side', 'Timber wall, side', 'wood', { side: 1 }),
	W('window', 'Window', 'glass', { by: 'stone block' }), W('window-side', 'Window, side', 'glass', { by: 'stone block', side: 1 }),
	['wall-door', 'Door, open', { things: ['door'], mat: 'wood', by: 'wood' }], ['wall-door-shut', 'Door, barred', { things: ['door'], mat: 'wood', by: 'wood', shut: 1 }], W('fence', 'Fence', 'paling'), W('fence-side', 'Fence, side', 'paling', { side: 1 }), W('rock', 'Rock', 'granite'),
	G('grass', 'Grass'), G('soil', 'Earth'), G('mud', 'Mud'), G('gravel', 'Gravel'), G('cobble', 'Cobbles'), G('wood', 'Floorboards'), G('stone block', 'Flagstones'), G('water', 'Water'), G('pasture', 'Pasture'), G('tilled', 'Tilled plot'), G('wheat', 'Wheat'), G('sand', 'Sand'), G('snow', 'Snow'), G('ice', 'Ice'), G('carpet', 'Carpet'), G('teak', 'Ship’s deck')
];
const entry = `
import { Brush } from ${JSON.stringify(root + '/src/term/brush.ts')};
import { Grid } from ${JSON.stringify(root + '/src/term/pterm.ts')};
import { lookAt } from ${JSON.stringify(root + '/src/town/look.ts')};
import { upOf } from ${JSON.stringify(root + '/src/town/village.ts')};
window.guides = (THINGS, face) => {
	// (a phone's square, eight dots of the picture to one of the drawing; sixteen of those to a square's width)
	const CW = 12.04, LH = 20, k = 128 / (2 * CW), N = 5, PER = 16, sheet = document.createElement('canvas');
	sheet.width = PER * 192; sheet.height = Math.ceil(THINGS.length / PER) * 224;
	const sg = sheet.getContext('2d');
	THINGS.forEach(([id, , c], n) => {
		const cells = Array.from({ length: N * N }, () => ({ tile: 'open', mat: 'soil', things: [] })), mid = 2 * N + 2, wall = id.startsWith('wall-');
		cells[mid] = { tile: 'open', ...c };
		// (a piece of wall is one of a run)
		if (wall && id !== 'wall-rock') for (const d of c.side ? [-2 * N, -N, N, 2 * N] : [-2, -1, 1, 2]) cells[mid + d] = { tile: 'wall', mat: c.by ?? c.mat, things: [] };
		const t = { w: N, h: N, cells, locked: new Set(c.shut ? [mid] : []) }, grid = new Grid(), inks = ['#000000'], ink = (v) => inks.push('#' + v.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')) - 1;
		grid.resize(2 * N, N); grid.clear(0, 0);
		for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
			const at = x + y * N, near = at === mid || cells[at].tile === 'wall'; if (!near) continue;
			const l = lookAt(t, x, y), fg = ink(l.fg), bg = ink(l.bg);
			if (l.wall || l.glass) { grid.set(2 * x, y, l.ch, fg, bg); grid.set(2 * x + 1, y, ' ', fg, bg); } else grid.setWide(2 * x, y, l.ch, fg, bg);
			const up = upOf(cells[at], l); if (up) grid.lift(2 * x, y, up);
		}
		const b = new Brush(document); b.fit(2 * N, N, CW, LH, face, 20, 20, k); b.paint(grid.cells, (i) => inks[i] ?? '#000000');
		const X = (n % PER) * 192, Y = Math.floor(n / PER) * 224, foot = Math.round(3 * LH * k), left = Math.round(4 * CW * k), deep = Math.round(LH * k);
		// the square itself, then what stands on it, which may lean over its edges
		sg.drawImage(b.canvas, left, foot - deep, 128, deep, X + 32, Y + 224 - deep, 128, deep);
		if (wall) sg.drawImage(b.above, left, foot - 224, 128, 224, X + 32, Y, 128, 224); else sg.drawImage(b.above, left - 32, foot - 224, 192, 224, X, Y, 192, 224);
	});
	return sheet.toDataURL('image/png').split(',')[1];
};`;
const built = await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'iife', loader: { '.tbp': 'text' }, define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error' });
const b = await chromium.launch(), p = await b.newPage();
await p.goto('file://' + root + '/dist/grimoire.html'); await p.waitForTimeout(1200);
const face = await p.evaluate(async () => { const f = globalThis.__term?.pre?.style.fontFamily || '"Grimoire Hand", monospace'; await document.fonts.load('20px ' + f); return f; });
await p.evaluate(built.outputFiles[0].text);
mkdirSync(out, { recursive: true });
writeFileSync(out + '/village.png', Buffer.from(await p.evaluate(([T, f]) => window.guides(T, f), [THINGS, face]), 'base64'));
writeFileSync(out + '/village.json', JSON.stringify(THINGS.map(([id, name]) => [id, name])));
await b.close();
console.log(THINGS.length + ' guides in ' + out);
