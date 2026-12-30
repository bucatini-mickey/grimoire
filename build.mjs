// Bundles the grimoire into ONE self-contained HTML file: dist/grimoire.html
// (and dist/index.html). It runs from file://, a phone's Downloads folder, or
// any static host. Beside it go the pieces that make it an installable app
// when served over https: a manifest, icons drawn by src/ui/appicon.ts,
// and a service worker that keeps it working offline.
//   node build.mjs          build once
//   node build.mjs --serve  rebuild on change and serve on http://localhost:5317
import * as esbuild from 'esbuild';
import { cpSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, readdirSync } from 'node:fs';
import { decodePng } from './tools/art.mjs';
import { DEFAULT_ICON, renderIcon } from './src/ui/appicon.ts';
import { CLOCK_INKS, CLOCK_PLACES, CLOCK_SIDE, clockCase, clockHands } from './src/ui/clock.ts';

process.chdir(dirname(fileURLToPath(import.meta.url)));

const serve = process.argv.includes('--serve');
mkdirSync('dist', { recursive: true });

const inline = {
	name: 'inline-html',
	setup(build) {
		build.onEnd((result) => {
			if (result.errors.length) return;
			const js = result.outputFiles.find((f) => f.path.endsWith('.js')).text;
			const html = readFileSync('src/ui/index.html', 'utf8')
				.replace('<!--CLOCK-->', clockMarkup)
				.replace('/*JS*/', () => js.replace(/<\/script/gi, '<\/script'));
			writeFileSync('dist/grimoire.html', html);
			writeFileSync('dist/index.html', html);
			writeAppFiles();
			console.log(`built dist/grimoire.html (${(html.length / 1024).toFixed(0)} KB)`);
		});
	}
};

/**
 * The loading veil's clock as pictures laid on one another: its case, then the hands in each of their places
 * in turn (index.html shows them one at a time, each a moment after the last).
 */
function clockMarkup() {
	const hex = (ink) => '#' + CLOCK_INKS[ink].map((v) => v.toString(16).padStart(2, '0')).join('');
	const dot = ({ x, y, ink }) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${hex(ink)}"/>`;
	const svg = (dots, wait) => `<svg viewBox="0 0 ${CLOCK_SIDE} ${CLOCK_SIDE}" shape-rendering="crispEdges"${wait === undefined ? '' : ` style="animation-delay:${wait}s"`}>${dots.map(dot).join('')}</svg>`;
	const face = clockCase().flatMap((r, y) => [...r].flatMap((ink, x) => (ink === '.' ? [] : [{ x, y, ink }])));
	return svg(face) + Array.from({ length: CLOCK_PLACES }, (_, k) => svg(clockHands(k), +((k * 1.2) / CLOCK_PLACES).toFixed(2))).join('');
}

// ---- the installable app ------------------------------------------------------------

/** A PNG from RGBA bytes: just enough of the format for an icon. */
function png(w, h, rgba) {
	const crcTable = Array.from({ length: 256 }, (_, n) => {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		return c >>> 0;
	});
	const crc = (buf) => {
		let c = 0xffffffff;
		for (const x of buf) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type, data) => {
		const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
		const td = Buffer.concat([Buffer.from(type), data]);
		const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
		return Buffer.concat([len, td, c]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
	return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * The icon files, the same for everyone: the first figure in art/app-icon.json (drawn in
 * tools/margin-editor.html, "App icon"), each pixel a square block, its empty cells the first ink.
 * Without that file, the default design that src/ui/appicon.ts draws.
 */
function icon(size) {
	if (!existsSync('art/app-icon.json')) return png(size, size, Buffer.from(renderIcon(DEFAULT_ICON, size).rgba));
	const { ink, figures } = JSON.parse(readFileSync('art/app-icon.json', 'utf8'));
	const rows = Object.values(figures)[0];
	const n = Math.max(rows.length, ...rows.map((r) => r.length));
	const hex = (c) => ink[c] ?? Object.values(ink)[0];
	const rgba = Buffer.alloc(size * size * 4);
	for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
		const h = hex(rows[Math.floor((y * n) / size)]?.[Math.floor((x * n) / size)]);
		rgba.write(h.slice(1) + 'ff', (y * size + x) * 4, 'hex');
	}
	return png(size, size, rgba);
}

function writeAppFiles() {
	// The webcam avatar's test page (one self-contained file, from queue/grimoire-avatar) rides along, so a laptop
	// with a camera can open it over https: <site>/avatar-test.html. The game itself does not load it.
	if (existsSync('tools/avatar-test.html')) copyFileSync('tools/avatar-test.html', 'dist/avatar-test.html');
	// The face models and what runs them (src/avatar/facerun.ts): fetched when a camera is first used, and kept.
	cpSync('tools/face', 'dist/face', { recursive: true });
	writeFileSync('dist/icon-192.png', icon(192));
	writeFileSync('dist/icon-512.png', icon(512));
	writeFileSync('dist/manifest.webmanifest', JSON.stringify({
		name: 'Grimoire',
		short_name: 'Grimoire',
		description: 'A Storyteller companion for Blood on the Clocktower',
		start_url: './',
		scope: './',
		display: 'standalone',
		orientation: 'portrait',
		background_color: '#16110c',
		theme_color: '#16110c',
		icons: [
			{ src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
			{ src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
		]
	}, null, 2));
	// The offline cache: the page itself first from the network (so new versions arrive), falling back to the
	// kept copy when there is no network, or when it has not all come in a few seconds (a weak signal; the
	// download carries on and is kept for next time); fonts kept once fetched.
	writeFileSync('dist/sw.js', `const CACHE = 'grimoire-${Date.now()}';
const FACES = 'grimoire-faces-1', VOICES = 'grimoire-voices-1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const PATIENCE_MS = 3500;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
	e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FACES && k !== VOICES).map((k) => caches.delete(k)))));
	self.clients.claim();
});
self.addEventListener('fetch', (e) => {
	const req = e.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
		e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
		return;
	}
	if (url.origin !== location.origin) return;
	// (what makes the natural voices is large, and wanted by few: kept by the browser as it sees fit)
	if (url.pathname.includes('/voice/')) return;
	// (the face models never change under one name: kept once fetched, and kept from one version of the app to the next)
	if (url.pathname.includes('/face/')) {
		e.respondWith(caches.open(FACES).then((c) => c.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) e.waitUntil(c.put(req, res.clone())); return res; }))));
		return;
	}
	const net = fetch(req).then((res) => {
		const copy = res.ok ? res.clone() : null;
		return { res, stored: copy ? caches.open(CACHE).then((c) => c.put(req, copy)) : Promise.resolve() };
	});
	e.waitUntil(net.then((n) => n.stored).catch(() => {}));
	e.respondWith(caches.match(req).then((hit) => {
		if (!hit) return net.then((n) => n.res).catch(() => caches.match('./index.html'));
		const whole = net.then((n) => n.stored.then(() => (n.res.ok ? n.res : hit)));
		return Promise.race([whole, new Promise((done) => setTimeout(done, PATIENCE_MS, hit))]).catch(() => hit);
	}));
});
`);
}

/**
 * The logo: art/logo.png, read at build time and handed to the page as pixels (hex colours,
 * null for transparent). Edit the PNG in any pixel editor; restart `npm run dev` to see it.
 */
function logoPixels() {
	try {
		if (!existsSync('art/logo.png')) return null;
		const { w, h, rgba } = decodePng(readFileSync('art/logo.png'));
		const px = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
			const o = (y * w + x) * 4;
			return rgba[o + 3] < 128 ? null : '#' + [rgba[o], rgba[o + 1], rgba[o + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
		}));
		return { w, h, px };
	} catch (e) {
		console.warn('art/logo.png could not be read; using the built-in logo:', e.message);
		return null;
	}
}

/** The margin pictures: art/margin-*.png (drolleries; transparent where the page shows through). */
function margins() {
	const out = {};
	for (const f of existsSync('art') ? readdirSync('art').filter((n) => /^margin-.*.png$/.test(n)) : []) {
		try {
			const { w, h, rgba } = decodePng(readFileSync('art/' + f));
			out[f.slice(7, -4)] = { w, h, px: Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
				const o = (y * w + x) * 4;
				return rgba[o + 3] < 128 ? null : '#' + [rgba[o], rgba[o + 1], rgba[o + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
			})) };
		} catch (e) { console.warn(`art/${f} could not be read:`, e.message); }
	}
	return out;
}

/** Which books each margin figure is painted in (art/margins.json "themes"; a figure not listed is in all). */
function marginThemes() {
	try { return JSON.parse(readFileSync('art/margins.json', 'utf8')).themes ?? {}; } catch { return {}; }
}

/** The characters' portraits as drawn so far (art/portraits.json): inks by letter, each portrait rows of letters; empty ones left out. */
function portraits() {
	try {
		const { ink, figures } = JSON.parse(readFileSync('art/portraits.json', 'utf8'));
		return { ink, figures: Object.fromEntries(Object.entries(figures).filter(([, f]) => f.some((r) => /[^.]/.test(r)))) };
	} catch { return null; }
}

/** The book's ornaments (art/ornaments.json: the star that asks for the phone back): inks by letter, each rows of letters. */
function ornaments() {
	try { const { ink, figures, off = [] } = JSON.parse(readFileSync('art/ornaments.json', 'utf8')); return { ink, figures, off }; } catch { return null; }
}

/** The lettering (art/fonts), as base64 (src/ui/typeface.ts). */
function face(file = 'recursive-casual') {
	try { return readFileSync(`art/fonts/${file}.woff2`).toString('base64'); } catch { return null; }
}

/** The title: art/title.png, its alpha (0-255) by pixel; the page gilds and stains it. */
function titleAlpha() {
	try {
		if (!existsSync('art/title.png')) return null;
		const { w, h, rgba } = decodePng(readFileSync('art/title.png'));
		return { w, h, a: Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => rgba[(y * w + x) * 4 + 3])) };
	} catch (e) {
		console.warn('art/title.png could not be read:', e.message);
		return null;
	}
}

/** Natural voices (src/voice/worker.ts): a thread of their own, fetched only by those who ask for them. */
async function voices() {
	mkdirSync('dist/voice', { recursive: true });
	const from = 'node_modules/onnxruntime-web/dist/';
	for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) copyFileSync(from + f, 'dist/voice/' + f);
	await esbuild.build({ entryPoints: ['src/voice/worker.ts'], bundle: true, format: 'esm', target: 'es2022', minify: true, outfile: 'dist/voice/worker.js', logLevel: 'error', external: ['node:*', 'fs', 'path', 'url', 'module', 'worker_threads'] });
}
await voices();

const options = {
	absWorkingDir: process.cwd(),
	entryPoints: ['src/ui/main.ts'],
	bundle: true,
	format: 'iife',
	target: 'es2020',
	minify: !serve,
	write: false,
	outdir: 'dist/.js',
	loader: { '.tbp': 'text' },
	define: { __LOGO__: JSON.stringify(logoPixels()), __TITLE__: JSON.stringify(titleAlpha()), __MARGINS__: JSON.stringify(margins()), __MARGIN_THEMES__: JSON.stringify(marginThemes()), __PORTRAITS__: JSON.stringify(portraits()), __ORNAMENTS__: JSON.stringify(ornaments()), __FACE__: JSON.stringify(face()), __FACE_SANS__: JSON.stringify(face('recursive-sans')), __FACE_TITLE__: JSON.stringify(face('fondamento')), __FACE_TEXT__: JSON.stringify(face('alegreya')), __FACE_COUNT__: JSON.stringify(face('count')) },
	plugins: [inline],
	logLevel: 'warning'
};

if (serve) {
	const ctx = await esbuild.context(options);
	await ctx.watch();
	const { port } = await ctx.serve({ servedir: 'dist', port: 5317 });
	console.log(`serving http://localhost:${port}`);
} else {
	await esbuild.build(options);
}
