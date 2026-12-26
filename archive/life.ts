/**
 * life.ts - small things that live in a town: birds that go up as you come near, a cat about its own business,
 * smoke off the fires, a shop's sign swinging, grass that bends where someone has just walked. Each phone has its
 * own; they are never sent, mean nothing to the game, and are drawn over the lettered map without it being
 * lettered again. Only what is in sight, a few at a time, and on a slow beat.
 *
 * Put away on 26 Dec 2026: with everything else on the map it was too much. Not built into the app. To bring it (or
 * a part of it) back, move this to src/town/ and undo the changes to village.ts in the commit that put it here.
 */
import type { Town } from '../src/town/map.ts';

/** What is before the eye now: `see` says whether a square is in sight. */
export interface Eye { town: Town; see: (x: number, y: number) => boolean; walk: (x: number, y: number) => boolean; folk: { id: string; x: number; y: number }[]; me: { x: number; y: number }; bright: boolean; x0: number; x1: number; y0: number; y1: number }
/** How long a beat is: letters move in steps, not smoothly. */
export const BEAT = 150;

interface Bird { x: number; y: number; vx: number; vy: number; up: number; hop: number; flip: boolean }
let birds: Bird[] = [], nextBirds = 0;
let cat: { x: number; y: number; fx: number; fy: number; at: number; until: number; flip: boolean } | null = null, nextCat = 0;
let bent: { x: number; y: number; at: number }[] = [];
const stood = new Map<string, string>();
let fires: { x: number; y: number }[] = [], signs: { x: number; y: number }[] = [], keyed = '';
let home: Town | null = null, last = 0;
const chance = () => Math.random();

const GRASS = new Set(['grass', 'pasture', 'wheat']);
/** Move everything on by a beat, if one is due. True if there is anything to draw. */
export function live(e: Eye, now: number): boolean {
	const t = e.town, cell = (x: number, y: number) => (x < 0 || y < 0 || x >= t.w || y >= t.h ? null : t.cells[x + y * t.w]);
	if (home !== t) { home = t; birds = []; cat = null; bent = []; stood.clear(); keyed = ''; nextBirds = now + 1500; nextCat = now + 4000; }
	const key = [e.x0, e.x1, e.y0, e.y1, e.me.x, e.me.y].join();
	if (key !== keyed) {
		keyed = key; fires = []; signs = [];
		for (let y = Math.max(0, e.y0); y <= Math.min(t.h - 1, e.y1); y++) for (let x = Math.max(0, e.x0); x <= Math.min(t.w - 1, e.x1); x++) {
			const c = t.cells[x + y * t.w];
			if (!c.things.length || !e.see(x, y)) continue;
			if (fires.length < 5 && (c.things.includes('oven') || c.things.includes('brazier'))) fires.push({ x, y });
			if (c.things.includes('sign')) signs.push({ x, y });
		}
	}
	for (const q of e.folk) {
		const at = q.x + ',' + q.y, was = stood.get(q.id);
		if (was !== undefined && was !== at) { const [x, y] = was.split(',').map(Number), c = cell(x, y); if (c && GRASS.has(c.mat) && !c.things.length && e.see(x, y)) bent.push({ x, y, at: now }); }
		stood.set(q.id, at);
	}
	if (bent.length) bent = bent.filter((b) => now - b.at < 900).slice(-12);
	if (now - last < BEAT) return any();
	last = now;
	const near = (x: number, y: number) => e.folk.reduce((d, q) => Math.min(d, Math.hypot(q.x - x, q.y - y)), 99);
	const open = (x: number, y: number) => { const c = cell(x, y); return !!c && t.room[x + y * t.w] === t.outdoors && !c.things.length && e.walk(x, y) && e.see(x, y); };
	/** An open square in sight, some way off from everybody. */
	const spot = (far: number) => { for (let k = 0; k < 24; k++) { const x = Math.round(e.x0 + chance() * (e.x1 - e.x0)), y = Math.round(e.y0 + chance() * (e.y1 - e.y0)); if (open(x, y) && near(x, y) > far) return { x, y }; } return null; };
	if (!e.bright) birds = birds.filter((b) => b.up);
	else if (!birds.length && now > nextBirds) {
		const s = spot(4);
		if (s) for (let k = 0; k < 2 + Math.floor(chance() * 3); k++) birds.push({ x: s.x + (chance() - 0.5) * 2.4, y: s.y + (chance() - 0.5) * 1.6, vx: 0, vy: 0, up: 0, hop: 0, flip: chance() < 0.5 });
		nextBirds = now + 9000 + chance() * 12000;
	}
	for (const b of birds) {
		if (b.up) { b.x += b.vx; b.y += b.vy; b.vy -= 0.03; b.up++; continue; }
		const d = near(b.x, b.y);
		if (d < 2.7 || birds.some((o) => o.up && o.up < 3)) {
			// All go up together, away from whoever came.
			const q = e.folk.reduce((a, f) => (Math.hypot(f.x - b.x, f.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? f : a), e.folk[0] ?? e.me), a = Math.atan2(b.y - q.y, b.x - q.x) + (chance() - 0.5);
			b.vx = Math.cos(a) * 0.55; b.vy = -0.25 - chance() * 0.25; b.up = 1; b.flip = b.vx < 0;
		} else if (b.hop) b.hop--;
		else if (chance() < 0.12) { b.hop = 1; b.flip = chance() < 0.5; b.x += b.flip ? -0.3 : 0.3; }
	}
	const had = birds.length;
	birds = birds.filter((b) => b.up < 16 && b.x > e.x0 - 2 && b.x < e.x1 + 2 && b.y > e.y0 - 2 && b.y < e.y1 + 2);
	if (had && !birds.length) nextBirds = now + 12000 + chance() * 15000;
	if (!cat && now > nextCat) { const s = spot(3); if (s) cat = { ...s, fx: s.x, fy: s.y, at: now, until: now + 1500, flip: false }; else nextCat = now + 3000; }
	if (cat && now > cat.until) {
		if (Math.hypot(cat.x - e.me.x, cat.y - e.me.y) > 26) { cat = null; nextCat = now + 8000; } else {
			// It sits, or goes on a square; it keeps out from under feet.
			const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: cat!.x + dx, y: cat!.y + dy })).filter((q) => { const c = cell(q.x, q.y); return !!c && !c.things.length && e.walk(q.x, q.y) && t.room[q.x + q.y * t.w] === t.outdoors; });
			const shy = near(cat.x, cat.y) < 1.8, to = shy ? ways.sort((a, b) => near(b.x, b.y) - near(a.x, a.y))[0] : chance() < 0.55 ? ways[Math.floor(chance() * ways.length)] : null;
			cat.fx = cat.x; cat.fy = cat.y; cat.at = now;
			if (to) { cat.flip = to.x < cat.x || to.x === cat.x && cat.flip; cat.x = to.x; cat.y = to.y; cat.until = now + (shy ? 260 : 620); } else cat.until = now + 1200 + chance() * 3500;
		}
	}
	return any();
}
const any = () => !!(birds.length || bent.length || fires.length || signs.length || cat);
/** Forget who stood where: the town is out of sight for now. */
export function rest() { stood.clear(); bent = []; }

const BIRD = [['..#..', '.###.', '..#.#'], ['#...#', '.###.', '..#..'], ['..#..', '.###.', '#...#']];
const CAT = [['......#.#', '......###', '#.#######', '.#######.', '..#...#..', '..#...#..'], ['......#.#', '......###', '#.#######', '.#######.', '...#.#...', '..#...#..'], ['....#.#', '....###', '...###.', '#..####', '.######', '..#####']];
function stamp(g: CanvasRenderingContext2D, px: string[], x: number, y: number, u: number, flip: boolean) {
	const w = px[0].length, x0 = Math.round(x - w * u / 2), y0 = Math.round(y - px.length * u);
	px.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') g.fillRect(x0 + (flip ? w - 1 - i : i) * u, y0 + j * u, u, u); }));
}
/** Draw it all: X and Y give where the middle of a square is, `s` its height, in the canvas's own pixels. */
export function paintLife(g: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, s: number, now: number, see: (x: number, y: number) => boolean) {
	const u = Math.max(1, Math.round(s / 14)), beat = Math.floor(now / BEAT);
	g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${s * 0.8}px ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace`;
	for (const b of bent) {
		g.globalAlpha = 0.75 * (1 - (now - b.at) / 900); g.fillStyle = '#9ac45e';
		g.fillText('\\', X(b.x) - s * 0.22, Y(b.y) + s * 0.12); g.fillText('/', X(b.x) + s * 0.22, Y(b.y) + s * 0.12);
	}
	for (const f of fires) for (let k = 0; k < 3; k++) {
		const a = ((beat / 16 + k / 3 + f.x * 0.37) % 1);
		g.globalAlpha = 0.5 * (1 - a) * Math.min(1, a * 6); g.fillStyle = '#cfc6b8';
		g.fillText(a < 0.35 ? '.' : a < 0.7 ? 'o' : 'O', X(f.x) + Math.round(Math.sin(a * 5 + f.y + k) * 2) * s * 0.12, Y(f.y) - s * (0.5 + Math.round(a * 8) / 8 * 1.9));
	}
	g.globalAlpha = 1;
	for (const p of signs) {
		// A board on its two chains.
		const lean = [0, 1, 1, 0, -1, -1][Math.floor(beat / 3) % 6] * u, x = X(p.x), y = Y(p.y), w = s * 0.62;
		g.fillStyle = '#2a1d12'; g.fillRect(Math.round(x - w / 2 - u), Math.round(y - s * 0.42), Math.round(w + 2 * u), Math.round(s * 0.84));
		g.fillStyle = '#8a6438'; g.fillRect(Math.round(x - w / 2), Math.round(y - s * 0.4), Math.round(w), u);
		g.fillStyle = '#cc9050'; g.fillRect(Math.round(x - w / 2 + lean), Math.round(y - s * 0.16), Math.round(w), Math.round(s * 0.46));
		g.fillStyle = '#8a6438'; g.fillRect(Math.round(x - w / 2 + lean / 2 + u), Math.round(y - s * 0.34), u, Math.round(s * 0.2)); g.fillRect(Math.round(x + w / 2 + lean / 2 - 2 * u), Math.round(y - s * 0.34), u, Math.round(s * 0.2));
	}
	if (cat && see(cat.x, cat.y)) {
		const moving = cat.fx !== cat.x || cat.fy !== cat.y, a = moving ? Math.min(1, Math.round((now - cat.at) / BEAT) * BEAT / 600) : 1;
		g.fillStyle = '#d9b27a';
		stamp(g, moving ? CAT[beat % 2] : CAT[2], X(cat.fx + (cat.x - cat.fx) * a), Y(cat.fy + (cat.y - cat.fy) * a) + s * 0.4, u, cat.flip);
	}
	g.fillStyle = '#e8e0cc';
	for (const b of birds) if (b.up || see(Math.round(b.x), Math.round(b.y))) { g.globalAlpha = b.up ? Math.max(0.2, 1 - b.up / 18) : 0.95; stamp(g, b.up ? BIRD[1 + b.up % 2] : BIRD[0], X(b.x), Y(b.y) + s * 0.3 - (b.hop ? u * 2 : 0), u, b.flip); }
	g.globalAlpha = 1;
}
