// How the app feels, measured, with limits: the rules are tested in tests/, this looks after the hands and eyes.
//   node build.mjs && node tools/feel.mjs [taps] [council] [door] [walk] [still] [once] [back]     (all of them, with none named)
// Needs Playwright (NODE_PATH=$(npm root -g) where it is installed for everyone). Ends 1 if a limit is passed.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { console.error('Playwright is not here: npm i -g playwright, then NODE_PATH=$(npm root -g).'); process.exit(2); }

const FILE = 'file://' + fileURLToPath(new URL('../dist/grimoire.html', import.meta.url));
/** The limits. Loosen one only with a reason in the commit. */
const LIMIT = {
	/** Smallest button either way, smallest lettering, weakest contrast. */
	tap: 44, type: 12.5, contrast: 4.5,
	/** The processor slowed this many times stands in for a cheap phone; frames of a walk there, in ms. */
	slow: 5, walkMedian: 34, walkP90: 75,
	/** The most the main thread may work while nothing moves, in percent, at full speed (18 before the floor was lit and shaded: that costs a big screen a point or two). */
	still: 20
};
const want = process.argv.slice(2), on = (k) => !want.length || want.includes(k);
let bad = 0;
const say = (ok, what, more = '') => { if (!ok) bad++; console.log((ok ? 'ok    ' : 'FAIL  ') + what + (more ? '  ' + more : '')); };
const browser = await playwright.chromium.launch();
const open = async (w, h, hash = '', wait = 1500) => {
	const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
	p.on('pageerror', (e) => say(false, 'error on the page', e.message));
	await p.goto(FILE + hash);
	await p.waitForTimeout(wait);
	return p;
};

/** Every control and every word on the page now, against the limits. */
const audit = (limit) => {
	const nums = (s) => (s.match(/[\d.]+/g) || []).map(Number);
	const light = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
	const out = [];
	for (const e of document.querySelectorAll('#town-ui *, #clean *')) {
		if (!e.getClientRects().length) continue;
		const s = getComputedStyle(e), r = e.getBoundingClientRect(), name = (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24).replace(/\n/g, ' ');
		if (/^(BUTTON|INPUT|SELECT)$/.test(e.tagName) && (r.width < limit.tap - 0.5 || r.height < limit.tap - 0.5)) out.push(`small "${name}" ${r.width | 0}x${r.height | 0}`);
		if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || parseFloat(s.fontSize) === 0) continue;
		if (parseFloat(s.fontSize) < limit.type) out.push(`tiny "${name}" ${s.fontSize}`);
		if (e.closest('button')?.disabled) continue;
		let q = e, bg = null;
		while (q && !bg) { const c = nums(getComputedStyle(q).backgroundColor); if (c.length === 3 || c[3] > 0.6) bg = c; q = q.parentElement; }
		if (!bg) continue;
		// (large lettering is cut out of a wash of ink, src/ui/controls.ts: it is as dark, or light, as its thinnest)
		const ink = s.backgroundClip === 'text' || s.webkitBackgroundClip === 'text' ? (light(bg) > 0.2 ? [98, 74, 55] : [206, 186, 150]) : nums(s.color);
		const a = light(ink), z = light(bg), ratio = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05);
		if (ratio < limit.contrast) out.push(`faint "${name}" ${ratio.toFixed(1)}`);
	}
	if (document.querySelector('#clean') && !document.querySelector('#clean').hidden && document.documentElement.scrollWidth > innerWidth) out.push('wider than the screen');
	return [...new Set(out)];
};
/** Turn to a page by the words on its buttons ("=a,b" writes names), looking at each on the way. */
async function taps(w, h, path) {
	const p = await open(w, h, '', 700);
	await p.mouse.click(w / 2, h / 2);
	await p.waitForTimeout(400);
	const at = [];
	for (const step of ['', ...path]) {
		if (step.startsWith('=')) for (const n of step.slice(1).split(',')) { await p.locator('#clean input').first().fill(n); await p.keyboard.press('Enter'); await p.waitForTimeout(100); }
		else if (step) {
			const hit = await p.evaluate((t) => { const b = [...document.querySelectorAll('#clean button')].find((e) => e.getClientRects().length && (e.innerText + ' ' + (e.getAttribute('aria-label') || '')).includes(t)); b?.click(); return !!b; }, step);
			if (!hit) { say(false, `${w} ${path.join(' > ')}`, `no button "${step}"`); break; }
		}
		await p.waitForTimeout(450);
		if (await p.evaluate(() => document.querySelector('#clean')?.hidden ?? true)) at.push(`"${step}" is not in clean controls`);
		else at.push(...(await p.evaluate(audit, LIMIT)).map((x) => `${step || 'front'}: ${x}`));
	}
	say(!at.length, `taps ${w}x${h} ${path.join(' > ') || 'front'}`, at.slice(0, 8).join('; '));
	await p.context().close();
}

/** One tap on the shut cover, anywhere, opens the first page and presses nothing on it. */
async function once(fy) {
	const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage(), s = await c.newCDPSession(p);
	await p.goto(FILE); await p.waitForTimeout(700);
	const front = () => p.evaluate(() => !document.querySelector('#clean')?.hidden && /Join a game[^]*Run a game/.test(document.querySelector('#clean')?.innerText ?? ''));
	await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 844 * fy }] });
	await p.waitForTimeout(80);
	await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await p.waitForTimeout(500);
	const ok = await front().catch(() => false);
	await c.close();
	return ok ? null : fy;
}
if (on('once')) { const lost = (await Promise.all([0.25, 0.45, 0.55, 0.68, 0.8, 0.92].map(once))).filter((x) => x !== null); say(!lost.length, 'once: a tap on the cover presses nothing beneath it', lost.join(' ')); }

/** The phone's own Back goes back a page, and does not shut the app from the middle of it. */
if (on('back')) {
	const p = await open(390, 844, '', 700), words = () => p.evaluate(() => document.querySelector('#clean:not([hidden])')?.innerText ?? '').catch(() => 'left');
	await p.mouse.click(195, 420); await p.waitForTimeout(400);
	await p.locator('#clean button', { hasText: 'Codex' }).first().click(); await p.waitForTimeout(300);
	await p.locator('#clean button', { hasText: 'The characters' }).first().click(); await p.waitForTimeout(300);
	const back = async () => { await p.evaluate(() => history.back()).catch(() => {}); await p.waitForTimeout(400); return words(); };
	const one = await back(), two = await back();
	say(/When abilities meet/.test(one) && /Join a game/.test(two), 'back: the phone\u2019s own Back goes back a page');
	await p.context().close();
}

const NAMES = '=Maud,Tobin,Isolde,Wat,Perrin,Agnes,Hob';
if (on('taps')) for (const [w, h] of [[390, 844], [1440, 900]]) await Promise.all([
	['Run a game', 'Grimoire', 'Next: the players', NAMES, 'Next: the char', 'Random set', 'Next: the seats', 'Shuffle', 'Begin'],
	['Run a game', 'Grimoire', 'Official', 'The three'],
	['Run a game', 'Village'],
	['Codex', 'The characters', 'Washerwoman'],
	['Join a game']
].map((path) => taps(w, h, path)));

if (on('council')) for (const [w, h] of [[390, 844], [360, 640], [1280, 800]]) {
	const p = await open(w, h, '#village:talmberg:st'), over = [];
	for (let n = 5; n <= 15; n++) {
		await p.evaluate((n) => { const S = __village.S; while ([...S.people.values()].filter((q) => !q.st).length < n) __village.act('bot'); __village.act('phase-day'); __village.act('phase-circle'); }, n);
		await p.waitForTimeout(220);
		const r = await p.evaluate(() => {
			const box = (e) => e.getBoundingClientRect(), note = document.querySelector('#town-ui .slip'), seats = [...document.querySelectorAll('#town-ui .council .seat .frame')];
			const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
			return { note: !!note, seats: seats.length, hit: note ? seats.filter((s) => hit(box(note), box(s))).length : 0 };
		});
		if (!r.note || !r.seats || r.hit) over.push(`${n}: ${JSON.stringify(r)}`);
	}
	say(!over.length, `council ${w}x${h}: the notice covers no seat, 5 to 15`, over.join(' '));
	await p.context().close();
}

if (on('door')) for (const [w, h] of [[390, 844], [1280, 800]]) {
	const p = await open(w, h, '#village:talmberg:player', 6500);
	// (where the town's letters stand is where you stand: neither may move for what comes and goes beside a door)
	const at = () => p.evaluate(() => { const c = document.querySelector('#town-folk'), r = c.getBoundingClientRect(); return [r.top, r.height, document.querySelector('#town-ui .foot').offsetHeight].join(); });
	const plain = await at();
	await p.evaluate(() => { const S = __village.S, m = S.people.get(S.me), t = S.town, i = t.cells.findIndex((c) => c.things.includes('door')); S.route = []; m.x = i % t.w; m.y = Math.floor(i / t.w); S.dirty = true; });
	await p.waitForTimeout(700);
	const door = await at(), lock = await p.evaluate(() => [...document.querySelectorAll('#town-ui .acts button')].some((b) => /ock/.test(b.textContent)));
	say(door === plain && lock, `door ${w}x${h}: the scene stays put`, door === plain ? (lock ? '' : 'no Lock button') : `${plain} then ${door}`);
	await p.context().close();
}

const cdp = async (p) => { const c = await p.context().newCDPSession(p); await c.send('Performance.enable'); return { c, read: async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])) }; };
if (on('walk')) {
	const p = await open(390, 844, '#village:talmberg:player', 2500), { c } = await cdp(p);
	await p.evaluate(() => { for (let i = 0; i < 7; i++) __village.act('bot'); });
	await p.waitForTimeout(4500);
	await c.send('Emulation.setCPUThrottlingRate', { rate: LIMIT.slow });
	const frames = p.evaluate(() => new Promise((done) => {
		const S = __village.S, out = [], start = performance.now(); let last = start, x = '';
		const f = () => { const n = performance.now(), t = document.querySelector('#app pre').style.transform; if (t !== x) out.push(n - last); x = t; last = n; if (n - start < 9000) requestAnimationFrame(f); else done(out); };
		requestAnimationFrame(f);
	}));
	for (const q of [[195, 640], [60, 395], [195, 200], [330, 395], [300, 560], [80, 250]]) { await p.mouse.click(...q); await p.waitForTimeout(1400); }
	const d = (await frames).sort((a, b) => a - b), q = (k) => Math.round(d[Math.floor(d.length * k)] ?? 0);
	say(d.length > 60 && q(0.5) <= LIMIT.walkMedian && q(0.9) <= LIMIT.walkP90, `walk, ${LIMIT.slow} times slowed: ${d.length} frames, half within ${q(0.5)} ms, nine in ten within ${q(0.9)}, worst ${q(0.999)}`);
	await p.context().close();
}
if (on('still')) for (const [w, h] of [[390, 844], [1440, 900]]) {
	const p = await open(w, h, '#village:talmberg:player', 9000), { read } = await cdp(p);
	const a = await read(); await p.waitForTimeout(4000); const z = await read();
	const busy = Math.round((z.TaskDuration - a.TaskDuration) / (z.Timestamp - a.Timestamp) * 100);
	say(busy <= LIMIT.still, `still ${w}x${h}: the main thread ${busy}% busy`);
	await p.context().close();
}
await browser.close();
console.log(bad ? `${bad} past the limit` : 'all within the limits');
process.exit(bad ? 1 : 0);
