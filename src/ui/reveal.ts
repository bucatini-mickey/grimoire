/**
 * reveal.ts - the end of a game: who was evil, shown. Four ways of showing it, each drawn from letters and square
 * pixels on one canvas, and each ending on the same page: everyone's character, the evil ones in red, and who won.
 * Pure drawing: `drawReveal` is told the time and paints that moment, so it can be skipped, repeated or held still.
 */

export interface Soul { name: string; role: string; evil: boolean; demon: boolean; /** The portrait by pixel, if one is drawn. */ pic: (string | null)[][] | null }
export type Way = 'eyes' | 'ink' | 'thread' | 'shadows';
export const WAYS: Record<Way, { name: string; about: string; secs: number }> = {
	eyes: { name: 'Eyes in the dark', about: 'The candles go out one by one. Then something opens its eyes.', secs: 11 },
	ink: { name: 'The page bleeds', about: 'Red ink creeps across the page and finds the guilty names.', secs: 10 },
	thread: { name: 'The red thread', about: 'A needle passes the innocent by, and ties the conspirators together.', secs: 11 },
	shadows: { name: 'Long shadows', about: 'Everyone stands round the fire. It flares, and some of the shadows are wrong.', secs: 10 }
};
/** When each way has nothing left to show but the last page. */
export const revealOver = (way: Way, t: number) => t >= WAYS[way].secs;

const RED = '#c8402f', HOT = '#ff6a45', BLOOD = '#8c1f18', GOLD = '#d8b25a', CALM = '#8fb3d6', BONE = '#e9dfc9', DIM = '#8d7f6a';
const TITLE = '"Grenze Gotisch","Grimoire Title","Old English Text MT",Georgia,serif', BODY = '"Grimoire Text",Recursive,"Trebuchet MS",sans-serif', MONO = '"Cascadia Mono","SFMono-Regular",Menlo,Consolas,"Courier New",monospace';
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
/** How far through the stretch from `a`, `len` seconds long: 0 before it, 1 after. */
const span = (t: number, a: number, len: number) => clamp((t - a) / len);
const ease = (x: number) => x * x * (3 - 2 * x);
const hash = (x: number, y = 0, z = 0) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise, for ink and smoke. */
function cloud(x: number, y: number, k = 0) { const a = Math.floor(x), b = Math.floor(y), u = ease(x - a), v = ease(y - b); return (hash(a, b, k) * (1 - u) + hash(a + 1, b, k) * u) * (1 - v) + (hash(a, b + 1, k) * (1 - u) + hash(a + 1, b + 1, k) * u) * v; }

interface Stage { g: CanvasRenderingContext2D; W: number; H: number; cast: Soul[]; winner: 'good' | 'evil'; t: number; /** Where each sits, the middle of their portrait. */ at: { x: number; y: number; a: number }[]; size: number; cx: number; cy: number; u: number; cw: number; ch: number }

const pictures = new WeakMap<object, Map<string, HTMLCanvasElement>>();
function picture(s: Soul, shade?: string): HTMLCanvasElement | null {
	if (!s.pic) return null;
	let m = pictures.get(s.pic); if (!m) pictures.set(s.pic, (m = new Map()));
	const k = shade ?? '', had = m.get(k); if (had) return had;
	const c = document.createElement('canvas'); c.width = s.pic[0].length; c.height = s.pic.length;
	const g = c.getContext('2d')!;
	s.pic.forEach((r, y) => r.forEach((ink, x) => { if (ink) { g.fillStyle = shade ?? ink; g.fillRect(x, y, 1, 1); } }));
	m.set(k, c); return c;
}
function words(o: Stage, s: string, x: number, y: number, size: number, ink: string, face = BODY, weight = 700, most = o.W * 0.94) {
	const g = o.g; g.font = `${weight} ${size}px ${face}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.fillText(s, x, y, most);
}
/** One letter of the picture, in its square of the page. */
function glyph(o: Stage, cx: number, cy: number, ch: string, ink: string) { o.g.fillStyle = ink; if (ch === '█') o.g.fillRect(cx * o.cw, cy * o.ch, o.cw + 0.6, o.ch + 0.6); else o.g.fillText(ch, cx * o.cw, cy * o.ch); }
function letters(o: Stage) { o.g.font = `700 ${o.ch}px ${MONO}`; o.g.textAlign = 'left'; o.g.textBaseline = 'top'; }

/** A portrait on its ground in a square frame; `turn` from -1 (its back) to 1 (its face). */
function card(o: Stage, i: number, ground: string, frame: string, show = 1, turn = 1) {
	const g = o.g, { x, y } = o.at[i], s = o.size, w = s * Math.max(0.04, Math.abs(turn)), b = Math.max(2, o.u), pic = picture(o.cast[i]);
	g.save(); g.globalAlpha *= show;
	g.fillStyle = frame; g.fillRect(x - w / 2 - b, y - s / 2 - b, w + 2 * b, s + 2 * b);
	g.fillStyle = turn < 0 ? '#3a2b20' : ground; g.fillRect(x - w / 2, y - s / 2, w, s);
	if (turn < 0) { g.fillStyle = '#6b5232'; for (let j = 0; j < 7; j++) for (let k = 0; k < 7; k++) if ((j + k) % 2 === 0 && Math.abs(j - 3) + Math.abs(k - 3) < 4) g.fillRect(x - w / 2 + (w * (k + 0.5)) / 8, y - s / 2 + (s * (j + 0.5)) / 8, w / 9, s / 9); }
	else if (pic) { g.imageSmoothingEnabled = false; g.drawImage(pic, x - w / 2, y - s / 2, w, s); }
	else words(o, o.cast[i].role[0] ?? '?', x, y, s * 0.6, BONE, TITLE, 800, w);
	g.restore();
}
function label(o: Stage, i: number, ink: string, role = 0, roleInk = DIM) {
	const { x, y } = o.at[i], f = clamp(o.size * 0.24, 11, 17), room = Math.min(o.size * 1.75, 2 * Math.min(x, o.W - x));
	words(o, o.cast[i].name, x, y + o.size / 2 + f * 1.05, f, ink, BODY, 800, room);
	if (role > 0) { o.g.save(); o.g.globalAlpha *= role; words(o, o.cast[i].role, x, y + o.size / 2 + f * 2.15, f * 0.9, roleInk, BODY, 700, room); o.g.restore(); }
}
/** The last words, in the middle of the ring. */
function verdict(o: Stage, k: number, paper = false) {
	if (k <= 0) return;
	// (as large as the ring has room for, between the portraits at its sides)
	const room = Math.max(90, 2 * (Math.max(...o.at.map((p) => p.x)) - o.cx) - o.size - 16); o.g.font = `800 100px ${TITLE}`;
	const big = Math.min((room / o.g.measureText('Good wins').width) * 100, 84), evil = o.winner === 'evil', demon = o.cast.find((s) => s.demon), lift = (1 - ease(k)) * 10;
	o.g.save(); o.g.globalAlpha = k;
	words(o, evil ? 'Evil wins' : 'Good wins', o.cx, o.cy - big * 0.25 + lift, big, evil ? (paper ? BLOOD : HOT) : paper ? '#2f4b6c' : CALM, TITLE, 800, room);
	if (demon) words(o, `${demon.name} was the ${demon.role}`, o.cx, o.cy + big * 0.5 + lift, clamp(big * 0.32, 14, 20), paper ? '#3a2d22' : BONE, BODY, 700, room);
	o.g.restore();
}
/** The evil seats, the Demon's last. */
const guilty = (o: Stage) => o.cast.map((_, i) => i).filter((i) => o.cast[i].evil).sort((a, b) => +o.cast[a].demon - +o.cast[b].demon);
/** The page everything ends on. */
function ending(o: Stage, k: number) {
	const beat = 0.5 + 0.5 * Math.sin(o.t * 2.4);
	o.cast.forEach((s, i) => {
		if (s.evil) { const { x, y } = o.at[i], r = o.size * (s.demon ? 1.5 : 1.1), g = o.g, lit = g.createRadialGradient(x, y, 0, x, y, r); lit.addColorStop(0, `rgba(255,70,35,${(0.3 + 0.16 * beat) * k})`); lit.addColorStop(1, 'rgba(255,70,35,0)'); g.fillStyle = lit; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
		card(o, i, s.evil ? '#4a1512' : '#26343f', s.evil ? RED : '#56697a', k);
	});
	cast_(o, k);
}
function cast_(o: Stage, k: number) {
	o.cast.forEach((s, i) => {
		label(o, i, s.evil ? HOT : BONE, k, s.evil ? RED : DIM);
	});
}

// ---- the four ways --------------------------------------------------------------------------

function flame(o: Stage, x: number, y: number, k: number, red = false) {
	const g = o.g, p = Math.max(2, Math.round(o.size / 14)), sway = Math.round(Math.sin(o.t * 7 + x) * 0.7), r = o.size * 1.15 * k;
	const lit = g.createRadialGradient(x, y, 0, x, y, r || 1); lit.addColorStop(0, red ? 'rgba(255,60,30,.34)' : 'rgba(255,190,90,.34)'); lit.addColorStop(1, 'rgba(255,160,60,0)');
	g.fillStyle = lit; g.fillRect(x - r, y - r, r * 2, r * 2);
	const rows = ['..1..', '..1..', '.121.', '.121.', '12321', '12321', '.131.'], inks = red ? ['', '#a11d12', '#ff5a36', '#ffc19a'] : ['', '#d9722a', '#f5b748', '#fff2c4'], from = Math.round(rows.length * (1 - k));
	rows.forEach((row, j) => { if (j < from) return; [...row].forEach((c, i) => { if (c !== '.') { g.fillStyle = inks[+c]; g.fillRect(x + (i - 2.5 + (j < 3 ? sway : 0)) * p, y + (j - 6) * p, p + 0.5, p + 0.5); } }); });
}
function candle(o: Stage, i: number, lit: number, red = false) {
	const g = o.g, { x, y } = o.at[i], p = Math.max(2, Math.round(o.size / 14));
	g.fillStyle = lit > 0 ? '#d9cba8' : '#2a241f'; g.fillRect(x - 2.5 * p, y + p, 5 * p, 6 * p); g.fillStyle = lit > 0 ? '#a8946a' : '#1f1a16'; g.fillRect(x + 1.5 * p, y + p, p, 6 * p); g.fillRect(x - 4 * p, y + 7 * p, 8 * p, p);
	if (lit > 0) flame(o, x, y + p * 0.5, lit, red);
}
/** A pair of eyes: lids `open` from 0 to 1. */
function eyes(o: Stage, x: number, y: number, s: number, open: number, demon: boolean) {
	const g = o.g, p = Math.max(1.5, s / 16), shape = demon ? ['33..........33', '2233......3322', '122233..332221', '.1224....4221.', '..122....221..', '...11....11...'] : ['.222....222.', '2244....4422', '.222....222.'];
	const mid = shape.length / 2, blink = Math.sin(o.t * 1.7 + x) > 0.985 ? 0.1 : 1, k = open * blink, inks = ['', '#7c150d', '#e2361f', '#ff7b3d', '#fff1b0'];
	const r = s * (demon ? 1.5 : 0.9), lit = g.createRadialGradient(x, y, 0, x, y, r); lit.addColorStop(0, `rgba(255,50,20,${0.3 * open})`); lit.addColorStop(1, 'rgba(255,50,20,0)'); g.fillStyle = lit; g.fillRect(x - r, y - r, 2 * r, 2 * r);
	shape.forEach((row, j) => { if (Math.abs(j + 0.5 - mid) > mid * k) return; [...row].forEach((c, i) => { if (c !== '.') { g.fillStyle = inks[+c]; g.fillRect(x + (i - row.length / 2) * p, y + (j - mid) * p, p + 0.5, p + 0.5); } }); });
}
function eyesWay(o: Stage) {
	const { g, t, cast } = o, n = cast.length, bad = guilty(o), snuff = (i: number) => 1.1 + (i * 2.3) / n, wake = (k: number) => 4.3 + k * 0.75 + (k === bad.length - 1 ? 0.55 : 0), last = wake(bad.length - 1), end = Math.max(last + 1.5, 7.6), k = span(t, end, 0.9);
	g.fillStyle = '#0a0807'; g.fillRect(0, 0, o.W, o.H);
	cast.forEach((_, i) => {
		const lit = 1 - span(t, snuff(i), 0.22);
		if (k < 1) { g.save(); g.globalAlpha = (1 - k) * (lit > 0 ? 1 : 1 - span(t, snuff(i) + 0.3, 1.2)); candle(o, i, lit); label(o, i, BONE); g.restore(); }
		const smoke = span(t, snuff(i) + 0.15, 1.5);
		if (smoke > 0 && smoke < 1) { letters(o); for (let q = 0; q < 5; q++) { g.globalAlpha = (1 - smoke) * 0.6; g.fillStyle = '#8b8178'; g.fillText('·°~\u2019.'[q], o.at[i].x - o.cw / 2 + Math.sin(smoke * 6 + q * 2) * o.cw * 1.2, o.at[i].y - o.size * (0.1 + smoke * 0.8 + q * 0.12)); } g.globalAlpha = 1; }
	});
	if (t > 4 && k < 1) bad.forEach((i, q) => { const open = ease(span(t, wake(q), 0.35)); if (open > 0) { g.save(); g.globalAlpha = 1 - k; eyes(o, o.at[i].x, o.at[i].y, o.size * (cast[i].demon ? 1.25 + 0.5 * ease(span(t, wake(q), 1.4)) : 1), open, cast[i].demon); g.restore(); } });
	if (k > 0) ending(o, k);
	verdict(o, span(t, end + 0.9, 0.7));
}

/** A crooked way from the middle to a seat, the same each time. */
function vein(o: Stage, i: number, k: number) { const { x, y } = o.at[i], w = Math.min(o.W, o.H) * 0.09 * Math.sin(Math.PI * k); return { x: o.cx + (x - o.cx) * k + (cloud(k * 7, i * 9.1, 3) - 0.5) * 2 * w, y: o.cy + (y - o.cy) * k + (cloud(k * 7, i * 5.7, 8) - 0.5) * 2 * w }; }
function inkWay(o: Stage) {
	const { g, t, cast } = o, bad = guilty(o), start = (q: number) => 1.3 + q * 0.7 + (q === bad.length - 1 ? 0.7 : 0), run = 1.7, end = Math.max(start(bad.length - 1) + run + 0.9, 6.6), k = span(t, end, 0.9);
	const paper = g.createLinearGradient(0, 0, o.W, o.H); paper.addColorStop(0, '#e6dcc6'); paper.addColorStop(1, '#cdbf9f'); g.fillStyle = paper; g.fillRect(0, 0, o.W, o.H);
	for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(110,80,40,${0.03 + hash(i, 5) * 0.06})`; const s = (1 + Math.floor(hash(i, 6) * 3)) * 3; g.fillRect(hash(i, 1) * o.W, hash(i, 2) * o.H, s, s); }
	g.strokeStyle = '#a8883f'; g.lineWidth = 3; g.strokeRect(8, 8, o.W - 16, o.H - 16); g.lineWidth = 1; g.strokeRect(14, 14, o.W - 28, o.H - 28);
	letters(o);
	const wet = new Map<number, number>(), drop = (x: number, y: number, r: number, power = 1) => { const c0 = Math.floor((x - r) / o.cw), c1 = Math.ceil((x + r) / o.cw), r0 = Math.floor((y - r) / o.ch), r1 = Math.ceil((y + r) / o.ch); for (let b = r0; b <= r1; b++) for (let a = c0; a <= c1; a++) { const d = Math.hypot((a + 0.5) * o.cw - x, (b + 0.5) * o.ch - y) / r, v = (1.25 - d - cloud(a * 0.55, b * 0.8) * 0.75) * power; if (v > 0) { const key = b * 1000 + a; if (v > (wet.get(key) ?? 0)) wet.set(key, v); } } };
	const well = ease(span(t, 0.5, 1.6)); if (well > 0) drop(o.cx, o.cy, Math.min(o.W, o.H) * 0.14 * well);
	bad.forEach((i, q) => { const far = ease(span(t, start(q), run)); for (let m = 0; m <= far; m += 0.02) { const at = vein(o, i, m); drop(at.x, at.y, o.cw * (cast[i].demon ? 2.3 : 1.6)); } const pool = ease(span(t, start(q) + run - 0.1, 1)); if (pool > 0) drop(o.at[i].x, o.at[i].y, o.size * (cast[i].demon ? 1.25 : 0.95) * pool, 1.3); });
	for (const [key, v] of wet) glyph(o, key % 1000, Math.floor(key / 1000), v > 0.42 ? '█' : v > 0.26 ? '▓' : v > 0.12 ? '▒' : '░', v > 0.42 ? (cloud((key % 1000) * 0.4, key / 2500, 4) > 0.55 ? '#7c1913' : '#8c211a') : '#8c211a');
	cast.forEach((s, i) => {
		const q = bad.indexOf(i), hit = q >= 0 ? span(t, start(q) + run + 0.1, 0.5) : 0, show = Math.max(hit, k);
		if (show < 1) { g.save(); g.globalAlpha = 1 - show; words(o, s.name, o.at[i].x, o.at[i].y, clamp(o.size * 0.42, 15, 28), '#2a2018', TITLE, 700, Math.min(o.size * 1.8, 2 * Math.min(o.at[i].x, o.W - o.at[i].x) - 8)); g.restore(); }
		if (show > 0) { g.save(); g.globalAlpha = show; card(o, i, s.evil ? '#4a1512' : '#ded1b2', s.evil ? '#e0543c' : '#8a7448'); g.restore(); }
	});
	cast.forEach((s, i) => {
		const q = bad.indexOf(i), show = Math.max(q >= 0 ? span(t, start(q) + run + 0.1, 0.5) : 0, k); if (show <= 0) return;
		const f = clamp(o.size * 0.24, 11, 17), w = o.size * 1.14; g.save(); g.globalAlpha = show; if (s.evil) { g.fillStyle = '#4a1512'; g.fillRect(o.at[i].x - w / 2, o.at[i].y + o.size / 2 + f * 0.35, w, f * 2.45); } label(o, i, s.evil ? '#ffe3cf' : '#2a2018', 1, s.evil ? '#ffb496' : '#5f5138'); g.restore();
	});
	// (the well dries as the last words are written over it)
	if (k > 0) { g.save(); g.globalAlpha = k; g.fillStyle = '#e2d7bf'; const w = Math.max(...o.at.map((p) => p.x)) - o.cx - o.size / 2 - 6, h = Math.min(w * 0.62, 90); g.fillRect(o.cx - w, o.cy - h / 1.3, 2 * w, h * 1.6); g.strokeStyle = BLOOD; g.lineWidth = 3; g.strokeRect(o.cx - w, o.cy - h / 1.3, 2 * w, h * 1.6); g.restore(); }
	verdict(o, span(t, end + 0.6, 0.7), true);
}

function threadWay(o: Stage) {
	const { g, t, cast } = o, n = cast.length, bad = guilty(o), demon = bad[bad.length - 1];
	g.fillStyle = '#17110d'; g.fillRect(0, 0, o.W, o.H); letters(o);
	for (let b = 0; b < o.H / o.ch; b++) for (let a = 0; a < o.W / o.cw; a++) { const v = cloud(a * 0.12, b * 1.3, 2); if (v > 0.58) glyph(o, a, b, v > 0.74 ? '=' : '-', '#241a13'); }
	// The needle's road: to each of the guilty in turn, hovering on the way at somebody innocent.
	const good = cast.map((_, i) => i).filter((i) => !cast[i].evil), stops: { i: number; tie: boolean }[] = [];
	bad.forEach((i, q) => { if (good.length) stops.push({ i: good[Math.floor(((q + 0.5) * good.length) / bad.length) % good.length], tie: false }); stops.push({ i, tie: true }); });
	const each = Math.min(1, 5.2 / stops.length), when = (q: number) => 0.9 + q * each, done = when(stops.length), pull = ease(span(t, done, 0.35)), end = Math.max(done + 1.2, 7), k = span(t, end, 0.8);
	const spot = (q: number) => { const p = o.at[stops[q].i]; return stops[q].tie ? p : { x: p.x + (o.cx - p.x) * 0.42, y: p.y + (o.cy - p.y) * 0.42 }; };
	const line = (a: { x: number; y: number }, b: { x: number; y: number }, f: number, slack: number, ink: string, wide: number) => { const len = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(2, Math.ceil(len / wide)); g.fillStyle = ink; for (let j = 0; j <= m * f; j++) { const u = j / m, sag = Math.sin(Math.PI * u) * slack * len * 0.16; g.fillRect(Math.round((a.x + (b.x - a.x) * u) / wide) * wide, Math.round((a.y + (b.y - a.y) * u + sag) / wide) * wide, wide, wide); } };
	const wide = Math.max(2, Math.round(o.u)), now = clamp((t - 0.9) / each, 0, stops.length), leg = Math.min(stops.length - 1, Math.floor(now)), f = ease(clamp((now - leg) * 1.35));
	cast.forEach((s, i) => {
		const q = stops.findIndex((x) => x.i === i && x.tie), tied = q >= 0 && now >= q + 0.75, flip = s.evil ? span(t, done + 0.15 + (s.demon ? 0.55 : 0), 0.45) : span(t, end, 0.5), turn = -Math.cos(Math.PI * flip);
		const passed = stops.findIndex((x) => x.i === i && !x.tie), near = passed >= 0 && Math.abs(now - passed - 0.8) < 0.35;
		const beat = s.evil && flip >= 1 ? 0.5 + 0.5 * Math.sin(t * 2.4) : 0;
		if (beat) { const r = o.size * (s.demon ? 1.5 : 1.1), lit = g.createRadialGradient(o.at[i].x, o.at[i].y, 0, o.at[i].x, o.at[i].y, r); lit.addColorStop(0, `rgba(255,70,35,${0.28 + 0.16 * beat})`); lit.addColorStop(1, 'rgba(255,70,35,0)'); g.fillStyle = lit; g.fillRect(o.at[i].x - r, o.at[i].y - r, 2 * r, 2 * r); }
		card(o, i, s.evil ? '#4a1512' : '#26343f', tied || (s.evil && flip > 0.5) ? RED : near ? GOLD : flip > 0.5 ? '#56697a' : '#6b5232', 1, turn);
	});
	cast.forEach((s, i) => { const flip = s.evil ? span(t, done + 0.15 + (s.demon ? 0.55 : 0), 0.45) : span(t, end, 0.5); label(o, i, s.evil && flip > 0.5 ? HOT : BONE, flip, s.evil ? RED : DIM); });
	// Loose behind the needle at first; then pulled tight, every one of them to the Demon.
	const a0 = leg ? spot(leg - 1) : { x: o.cx, y: o.cy }, b0 = spot(leg), tip = { x: a0.x + (b0.x - a0.x) * f, y: a0.y + (b0.y - a0.y) * f - Math.sin(Math.PI * f) * o.size * 0.3 };
	const legs = now >= stops.length ? stops.length - 1 : leg - 1, fade = 1 - span(t, end + 0.1, 0.8) * 0.55;
	g.save(); g.globalAlpha = (1 - pull) * 0.95;
	for (let q = 0; q < legs; q++) line(spot(q), spot(q + 1), 1, 1, RED, wide);
	if (now < stops.length && t > 0.9) line(a0, tip, 1, 1 - f * 0.4, RED, wide);
	g.restore();
	if (pull > 0) { g.save(); g.globalAlpha = pull * fade; const edge = (a: number, b: number) => { const p = o.at[a], r = o.at[b], len = Math.hypot(r.x - p.x, r.y - p.y) || 1, c = o.size * 0.56 / len; const shake = Math.sin(t * 60) * (1 - span(t, done, 0.7)) * 3; line({ x: p.x + (r.x - p.x) * c, y: p.y + (r.y - p.y) * c + shake }, { x: r.x - (r.x - p.x) * c, y: r.y - (r.y - p.y) * c + shake }, 1, 0, pull < 1 ? HOT : RED, wide); }; for (const i of bad) if (i !== demon) edge(demon, i); const rest = bad.filter((i) => i !== demon); rest.forEach((i, q) => { if (q + 1 < rest.length) edge(i, rest[q + 1]); }); g.restore(); }
	if (now < stops.length && t > 0.5) {
		const a = leg ? spot(leg - 1) : { x: o.cx, y: o.cy }, b = spot(leg), x = tip.x, y = tip.y, dir = Math.atan2(b.y - a.y, b.x - a.x);
		g.fillStyle = '#f2ead6'; for (let j = 0; j < 9; j++) g.fillRect(Math.round((x + Math.cos(dir) * j * wide * 1.2) / wide) * wide, Math.round((y + Math.sin(dir) * j * wide * 1.2) / wide) * wide, wide * (j < 3 ? 1.6 : 1), wide * (j < 3 ? 1.6 : 1));
	}
	if (k > 0) { g.save(); g.globalAlpha = k * 0.86; g.fillStyle = '#17110d'; const w = o.W * 0.26, h = Math.min(o.W * 0.13, 76); g.fillRect(o.cx - w, o.cy - h * 0.75, 2 * w, h * 1.5); g.restore(); }
	verdict(o, span(t, end + 0.5, 0.7)); void n;
}

/** Is this place in a shadow? `u` runs out from the feet, `v` across; `wrong` is how far it has turned into something else. */
function inShadow(u: number, v: number, wrong: number, demon: boolean, t: number): boolean {
	const a = Math.abs(v); if (u < 0) return false;
	if (u < 0.3 && a > 0.05 && a < 0.19) return true;
	if (u >= 0.28 && u < 0.64 && a < 0.2 + 0.1 * (u - 0.28)) return true;
	if (Math.hypot((u - 0.73) / 0.13, v / 0.21) < 1) return true;
	if (wrong <= 0) return false;
	// (horns, curving out; arms that end in claws; and for the Demon, wings)
	const horn = wrong * (demon ? 0.36 : 0.25); if (u > 0.78 && u < 0.78 + horn) { const q = (u - 0.78) / horn; if (Math.abs(a - (0.13 + 0.2 * Math.sin(q * 1.9))) < 0.085 * (1 - q * 0.8)) return true; }
	const reach = wrong * 0.55; if (a > 0.18 && a < 0.22 + reach) { const q = (a - 0.22) / (reach || 1), arm = 0.56 + q * 0.12 + 0.015 * Math.sin(t * 3); if (Math.abs(u - arm) < 0.035) return true; if (q > 0.62 && u > arm && u < arm + 0.16 && Math.floor((a - 0.22) * 15) % 2 === 1) return true; }
	// (ribs of a wing, scalloped along its lower edge)
	if (demon && a > 0.2 && a < 0.2 + wrong * 0.95) { const q = (a - 0.2) / 0.95, top = 0.62 + 0.16 * Math.sin(q * 2.6), low = 0.24 + 0.34 * q + 0.07 * Math.abs(Math.sin(q * 9.4)); if (u > low && u < top) return true; }
	return false;
}
function shadowsWay(o: Stage) {
	const { g, t, cast } = o, n = cast.length, bad = guilty(o), demon = bad[bad.length - 1], flare = span(t, 2.2, 0.25) * (1 - span(t, 2.6, 1)), end = 7.2, k = span(t, end, 0.9);
	const R = Math.min(o.W, o.H) * 0.235, lit = 0.8 + 0.2 * span(t, 0, 0.8) + 0.5 * flare + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23), turned = (i: number) => (i === demon ? ease(span(t, 4.3, 1.3)) : ease(span(t, 2.5 + bad.indexOf(i) * 0.35, 0.9)));
	g.fillStyle = '#0b0907'; g.fillRect(0, 0, o.W, o.H); o.ch = Math.max(7, Math.round(o.ch * 0.62)); o.cw = o.ch * 0.6; letters(o); g.save(); g.globalAlpha = 1 - k;
	const cols = Math.ceil(o.W / o.cw), rows = Math.ceil(o.H / o.ch), feet = cast.map((_, i) => o.at[i].a), long = (i: number) => R * (0.8 + (cast[i].evil ? (i === demon ? 1.05 : 0.5) * turned(i) : 0) + 0.05 * Math.sin(t * 8 + i)), broad = (i: number) => R * 0.42 * (1 + (i === demon ? 0.9 : cast[i].evil ? 0.35 : 0) * (cast[i].evil ? turned(i) : 0));
	const order = cast.map((_, i) => i).sort((a, b) => +(b === demon) - +(a === demon) || +cast[b].evil - +cast[a].evil);
	for (let b = 0; b < rows; b++) for (let a = 0; a < cols; a++) {
		const x = (a + 0.5) * o.cw - o.cx, y = (b + 0.5) * o.ch - o.cy, d = Math.hypot(x, y), light = clamp(lit * 1.15 - d / (Math.max(o.W, o.H) * 0.62)) ;
		let dark = -1; if (d > R * 0.9) for (const i of order) { const c = Math.cos(feet[i]), s = Math.sin(feet[i]), along = x * c + y * s - R * 1.02; if (along < 0) continue; if (inShadow(along / long(i), (-x * s + y * c) / broad(i), cast[i].evil ? turned(i) : 0, i === demon, t)) { dark = i; break; } }
		if (dark >= 0) { const w = cast[dark].evil ? turned(dark) : 0; if (w <= 0.05) { if (light > 0.04) glyph(o, a, b, '▒', `rgba(58,40,26,${light * 0.9})`); } else glyph(o, a, b, '▓', `rgba(${Math.round(90 + 60 * w)},${Math.round(22)},18,${0.35 + 0.5 * w})`); continue; }
		if (light > 0.04) { const q = hash(a, b), ch = q > 0.72 ? '"' : q > 0.5 ? ',' : q > 0.28 ? '.' : '\u2019'; glyph(o, a, b, ch, `rgba(${Math.round(210 + 40 * flare)},${Math.round(130 + 30 * flare)},60,${light * 0.75})`); }
	}
	// The fire.
	const fr = R * (0.42 + 0.3 * flare), up = fr * 1.5; for (let y = o.cy - up; y < o.cy + fr * 0.5; y += o.ch) for (let x = o.cx - fr; x < o.cx + fr; x += o.cw) { const v = (x + o.cw / 2 - o.cx) / fr, h = (o.cy + fr * 0.5 - y) / (up + fr * 0.5), heat = 1.15 - h * 1.1 - Math.abs(v) * (0.75 + h) + (cloud(x / o.cw * 0.6, y / o.ch * 0.5 + t * 6, 5) - 0.5) * 0.9; if (heat > 0) { g.fillStyle = heat > 0.75 ? '#fff0b8' : heat > 0.5 ? '#ffc34d' : heat > 0.25 ? '#f0812a' : '#a63a16'; g.fillText(heat > 0.6 ? '#' : heat > 0.35 ? '*' : heat > 0.15 ? '^' : '\u2019', x, y); } }
	g.fillStyle = '#5a3a20'; g.fillRect(o.cx - fr * 0.7, o.cy + fr * 0.5, fr * 1.4, o.u * 2);
	cast.forEach((s, i) => { const c = Math.cos(feet[i]), q = Math.sin(feet[i]), x = o.cx + c * R, y = o.cy + q * R, z = clamp(R * 0.36, 14, 46), w = s.evil ? turned(i) : 0, p = z / 9; ['..111..', '..111..', '...1...', '.11111.', '1.111.1', '..111..', '..1.1..', '.11.11.'].forEach((row, j) => [...row].forEach((ch, m) => { if (ch === '1') { g.fillStyle = w > 0.5 ? '#e2452c' : j < 2 ? '#e9c79a' : '#b98a55'; g.fillRect(x + (m - 3.5) * p, y + (j - 5) * p, p + 0.5, p + 0.5); } })); const f = clamp(z * 0.42, 10, 15); words(o, s.name, x, y + z * 0.62, f, w > 0.5 ? HOT : BONE, BODY, 800, 2 * Math.PI * R / n); letters(o); });
	g.restore();
	if (k > 0) ending(o, k);
	verdict(o, span(t, end + 0.9, 0.7));
}

/** Paint the moment `t` seconds in, over the whole of a canvas `W` by `H` (in the page's own pixels). */
export function drawReveal(g: CanvasRenderingContext2D, W: number, H: number, way: Way, cast: Soul[], winner: 'good' | 'evil', t: number) {
	const n = cast.length, short = Math.min(W, H * 0.9), size = Math.round(clamp(Math.min(short / (n > 12 ? 7.6 : n > 9 ? 6.6 : 5.4), (2.6 * (W + H)) / 2 / n / 1.75), 32, 120) / 2) * 2, cx = W / 2, cy = H / 2 - size * 0.12;
	const rx = Math.min(W / 2 - size * 0.78, H * 0.62), ry = Math.min(H / 2 - size * 1.05, W * 0.82), at = cast.map((_, i) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, a }; });
	const ch = clamp(Math.round(Math.sqrt((W * H) / 2600)), 10, 20), o: Stage = { g, W, H, cast, winner, t, at, size, cx, cy, u: Math.max(2, size / 24), cw: ch * 0.6, ch };
	g.save(); ({ eyes: eyesWay, ink: inkWay, thread: threadWay, shadows: shadowsWay })[way](o); g.restore();
}
