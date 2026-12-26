/**
 * mock.ts - paints a piece of a real town with the pictures in sprites.ts, in three finishes, under the game's own
 * light and line of sight. A mock-up to choose from; nothing here is in the app.
 */
import { parseBlueprint } from '../../src/town/blueprint.ts';
import { makeWorld, visibleCells, isWindow } from '../../src/town/map.ts';
import type { Town } from '../../src/town/map.ts';
import { lightMap } from '../../src/town/look.ts';
import { DOOR, FLOWER, N, PALE, PERSON, PIGMENT, THINGS } from './sprites.ts';
import { PEOPLE, walk } from './people.ts';
import { SMALL, walkSmall } from './small.ts';
import talmberg from '../../town/talmberg.tbp';

export type Finish = 'woodcut' | 'limner' | 'carved';
type C3 = [number, number, number];
const rgb = (h: string): C3 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as C3;
const INK: Record<string, C3> = Object.fromEntries(Object.entries(PIGMENT).map(([k, v]) => [k, rgb(v)]));
const hash = (x: number, y: number, k: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return (h ^ (h >>> 16)) >>> 0; };
const mix = (a: C3, b: C3, t: number): C3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const luma = (c: C3) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

export const town: Town = makeWorld(parseBlueprint(talmberg));
// Two houses are given a stove, which the town has not got yet.
for (const [x, y] of [[21, 23], [35, 8], [19, 17], [44, 10]]) { const i = x + y * town.w; if (town.cells[i].tile === 'floor') town.cells[i] = { ...town.cells[i], things: ['stove'] }; }
const cell = (x: number, y: number) => (x < 0 || y < 0 || x >= town.w || y >= town.h ? null : town.cells[x + y * town.w]);
const matAt = (x: number, y: number) => cell(x, y)?.mat ?? 'leaves';
const isWall = (x: number, y: number) => { const c = cell(x, y); return !c || c.tile === 'wall'; };
const built = (x: number, y: number) => { const c = cell(x, y); return !!c && c.tile === 'wall' && (c.mat === 'wood' || c.mat === 'stone block' || isWindow(c)); };
const door = (x: number, y: number) => !!cell(x, y)?.things.includes('door');

/** The grounds: their own colour, a darker and a lighter of it. */
const GROUND: Record<string, C3[]> = {
	grass: ['#46592c', '#394a24', '#5f7638'], pasture: ['#4d602e', '#3e4e26', '#667c3c'], leaves: ['#3c5028', '#2f4020', '#4f6630'],
	soil: ['#6b563e', '#5f4b35', '#7d6749'], mud: ['#594530', '#4c3a28', '#6b543b'], gravel: ['#59544c', '#474239', '#777063'],
	water: ['#27455c', '#1f394d', '#46708c'], wood: ['#6e5236', '#5b432b', '#7f6142'], 'stone block': ['#6c665c', '#5a544b', '#7d766a'],
	carpet: ['#6d2a28', '#571f1e', '#8a3d36'], paling: ['#46592c', '#394a24', '#5f7638']
};
const rgbs = Object.fromEntries(Object.entries(GROUND).map(([k, v]) => [k, v.map(rgb)])) as Record<string, C3[]>;
/** Which ground creeps over the edge of which. */
const OVER: Record<string, number> = { grass: 5, paling: 5, leaves: 6, gravel: 3, soil: 2, mud: 1, water: 0 };
const COBBLE = ['............', '.ooo.oooo.oo', '.ooo.oooo.oo', '.ooo.oooo...', '......oo..oo', 'oo.oo....ooo', 'oo.ooo.oo.oo', 'oo.ooo.ooo..', '.........o..', '.oooo.oo...o', '.oooo.ooo.oo', '..oo..ooo.oo'];

function groundAt(mat: string, x: number, y: number, px: number, py: number, f: Finish): C3 {
	const [base, low, high] = rgbs[mat] ?? rgbs.soil, X = x * N + px, Y = y * N + py, h = hash(X, Y, 1), busy = f === 'carved' ? 2.2 : f === 'woodcut' ? 0.45 : 1;
	if (mat === 'wood') {
		// Boards two hands wide, butted where the joists are.
		const row = Math.floor(py / 4), joint = (hash(x, y * 3 + row, 5) % 24);
		if (py % 4 === 3) return f === 'woodcut' ? mix(base, low, 0.6) : low;
		if (px === joint) return low;
		return f !== 'woodcut' && hash(Math.floor(X / 5), y * 3 + row, 6) % (f === 'carved' ? 4 : 9) === 0 ? mix(base, high, 0.55) : base;
	}
	if (mat === 'stone block') {
		// Flags, laid broken-jointed.
		const row = py < 6 ? 0 : 1, off = row ? 6 : 0, jx = (px + off) % 12;
		if (py % 6 === 5 || jx === 11) return low;
		return hash(x * 2 + (px + off >= 12 ? 1 : 0), y * 2 + row, 7) % 4 === 0 ? mix(base, high, f === 'carved' ? 0.8 : 0.45) : base;
	}
	if (mat === 'gravel') {
		// Cobbles: fieldstone set in earth, worn smooth down the middle. Turned about so no two squares match.
		const r = hash(x, y, 8), qx = r & 1 ? 11 - px : px, qy = r & 2 ? 11 - py : py, on = COBBLE[r & 4 ? qx : qy][r & 4 ? qy : qx] === 'o';
		if (f === 'woodcut') return on && (hash(x, y, 9) % 3 === 0) && COBBLE[qy][Math.max(0, qx - 1)] !== 'o' ? mix(base, high, 0.8) : base;
		if (!on) return f === 'carved' ? mix(base, low, 0.9) : mix(base, low, 0.5);
		const lit = COBBLE[Math.max(0, qy - 1)]?.[qx] !== 'o';
		return lit ? mix(base, high, f === 'carved' ? 0.7 : 0.5) : mix(base, high, (hash(X >> 2, Y >> 2, 10) % 3) * 0.12);
	}
	if (mat === 'water') {
		const w = (px + (hash(0, Y >> 1, 3) % 12)) % 12;
		return Y % 4 === 1 && w < 5 ? mix(base, high, 0.7) : Y % 4 === 3 && w > 7 ? low : base;
	}
	if (mat === 'carpet') return py === 0 || py === 6 ? high : (px + py) % 6 === 0 ? low : base;
	// Earth and turf: broad worn patches, and a few marks.
	const patch = (hash(X >> 3, Y >> 2, 2) % 7 === 0 ? 0.5 : 0) + (hash((X + 5) >> 4, (Y + 3) >> 3, 12) % 4 === 0 ? 0.35 : 0);
	let c = f === 'woodcut' ? base : mix(base, low, patch);
	if (mat === 'grass' || mat === 'paling' || mat === 'leaves' || mat === 'pasture') {
		// Tufts: two or three blades from one root.
		const many = f === 'carved' ? 3 : 1;
		for (let k = 0; k < many; k++) {
			const r = hash(x, y, 20 + k); if (r % 100 > (f === 'woodcut' ? 34 : 52)) continue;
			const bx = 2 + (r >> 8) % 8, by = 3 + (r >> 12) % 8, dx = px - bx, dy = py - by;
			if ((dx === 0 && (dy === 0 || dy === -1)) || (dx === -1 && dy === -1) || (dx === 1 && (dy === -1 || dy === -2))) c = high;
			if (dy === 1 && Math.abs(dx) < 2 && f !== 'woodcut') c = low;
		}
		return c;
	}
	const speck = h % 1000;
	if (speck < 14 * busy) return high;
	if (speck < 34 * busy && f !== 'woodcut') return low;
	return c;
}

const buf = { w: 0, h: 0, px: new Float32Array(0) };
const put = (x: number, y: number, c: C3) => { if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return; const i = (y * buf.w + x) * 3; buf.px[i] = c[0]; buf.px[i + 1] = c[1]; buf.px[i + 2] = c[2]; };
const get = (x: number, y: number): C3 => { const i = (Math.min(buf.h - 1, Math.max(0, y)) * buf.w + Math.min(buf.w - 1, Math.max(0, x))) * 3; return [buf.px[i], buf.px[i + 1], buf.px[i + 2]]; };

/** A picture laid on the ground: whole colour, or (woodcut) one ink cut from it; with its shadow, or an edge round it. */
function stamp(art: string[], ox: number, oy: number, f: Finish, o: { glow?: Set<number>; self?: Set<number>; dye?: C3; flat?: boolean } = {}) {
	const at = (x: number, y: number) => (y < 0 || y >= art.length || x < 0 || x >= N ? '.' : art[y][x]);
	const own = (ch: string): C3 => (ch === '*' ? o.dye! : ch === '+' ? mix(o.dye!, [0, 0, 0], 0.32) : INK[ch]);
	if (!o.flat && f !== 'woodcut') {
		// The shadow it stands on, to the right and below.
		for (let y = 0; y < art.length; y++) for (let x = 0; x < N; x++) if (at(x, y) === '.' && (at(x - 1, y) !== '.' && y > art.length - 8 || at(x, y - 1) !== '.' && y > art.length - 4)) put(ox + x, oy + y, mix(get(ox + x, oy + y), [0, 0, 0], 0.32));
	}
	if (f === 'carved' && !o.flat) for (let y = -1; y <= art.length; y++) for (let x = -1; x <= N; x++) if (at(x, y) === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) !== '.')) put(ox + x, oy + y, mix(get(ox + x, oy + y), INK.k, 0.72));
	let lo = 255, hi = 0, n = 0; const mean: C3 = [0, 0, 0];
	if (f === 'woodcut') for (const r of art) for (const ch of r) if (ch !== '.') { const o = own(ch), l = luma(o); lo = Math.min(lo, l); hi = Math.max(hi, l); }
	if (f === 'woodcut') { for (const r of art) for (const ch of r) if (ch !== '.' && !'FGHI'.includes(ch) && luma(own(ch)) > lo + (hi - lo) * 0.42) { n++; own(ch).forEach((v, k) => { mean[k] += v; }); } mean.forEach((v, k) => { mean[k] = v / (n || 1); }); }
	for (let y = 0; y < art.length; y++) for (let x = 0; x < N; x++) {
		const ch = at(x, y);
		if (ch === '.') continue;
		let c = own(ch);
		const hot = 'FGHI'.includes(ch);
		if (f === 'woodcut' && !hot) {
			// Two values: what the knife left, and what it took.
			const up = luma(c) > lo + (hi - lo) * 0.42;
			c = up ? mix(mix(c, mean, 0.55), [255, 240, 210], 0.16) : INK.k;
		}
		put(ox + x, oy + y, c);
		if (o.self) o.self.add((oy + y) * buf.w + ox + x);
		if (hot && o.glow) o.glow.add((oy + y) * buf.w + ox + x);
	}
}

/** A built wall: its top, and where it faces us the wall itself. */
function wallPx(x: number, y: number, px: number, py: number, f: Finish): C3 {
	const c = cell(x, y)!, side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => cell(x + dx, y + dy)).find((q) => q?.tile === 'wall' && !isWindow(q));
	const stone = (isWindow(c) ? side?.mat : c.mat) === 'stone block', faces = !built(x, y + 1) && !door(x, y + 1);
	const X = x * N + px, Y = y * N + py;
	const TOP: C3[] = stone ? [INK[5], INK[4], INK[6]] : [INK.b, INK.a, INK.c];
	if (!faces || py < 4) {
		const edge = (px === 0 && !built(x - 1, y) && !door(x - 1, y)) || (px === N - 1 && !built(x + 1, y) && !door(x + 1, y)) || (py === 0 && !built(x, y - 1) && !door(x, y - 1));
		if (edge) return TOP[2];
		if (faces && py === 3) return TOP[1];
		if (stone) return (py % 6 === 5 || (px + (py < 6 ? 0 : 6)) % 12 === 11) && f !== 'woodcut' ? TOP[1] : TOP[0];
		return f !== 'woodcut' && (built(x - 1, y) || built(x + 1, y)) && !built(x, y + 1) ? (py === 2 && hash(X >> 2, y, 3) % 3 === 0 ? TOP[1] : TOP[0]) : hash(px, Y >> 2, 4) % 9 === 0 && f !== 'woodcut' ? TOP[1] : TOP[0];
	}
	if (isWindow(c)) {
		if (px > 2 && px < 9 && py > 4 && py < 10) return (px === 5 || px === 6) && f !== 'woodcut' && px === 5 ? INK.a : py === 7 ? INK.a : mix(INK.D, INK[9], 0.35);
		if (px > 1 && px < 10 && py > 3 && py < 11) return INK.a;
	}
	if (stone) {
		// Ashlar in courses, four high, the joints broken.
		const row = Math.floor((py - 4) / 4), off = (row + y) & 1 ? 5 : 0, jx = (X + off) % 10;
		if ((py - 4) % 4 === 3 || jx === 9) return f === 'woodcut' ? INK[5] : INK[4];
		if (f === 'woodcut') return INK[4];
		return (py - 4) % 4 === 0 ? INK[7] : hash(Math.floor((X + off) / 10), y * 2 + row, 5) % 3 === 0 ? INK[5] : INK[6];
	}
	// Limewashed daub between oak posts, on a sill.
	const post = (px < 2 && (!built(x - 1, y) || x % 2 === 0)) || (px > 9 && !built(x + 1, y) && !door(x + 1, y));
	if (py === 11) return INK.a;
	if (post) return px % 10 === 0 ? INK.b : INK.a;
	const brace = f !== 'woodcut' && x % 4 === 1 && Math.abs(px - 2 - (py - 4)) < 1;
	if (brace) return INK.b;
	if (f === 'woodcut') return INK[8];
	return py === 4 ? INK[8] : hash(X >> 1, Y >> 1, 6) % 11 === 0 ? mix(INK[9], INK[8], 0.6) : INK[9];
}

export interface Scene { x: number; y: number; w: number; h: number; eye?: { x: number; y: number }; phase: 'day' | 'dusk' | 'night'; finish: Finish; folk?: { x: number; y: number; dye?: string; as?: string; small?: string; step?: number }[]; frame?: number; locked?: [number, number][] }
const SKY: Record<string, { sun: C3; in: C3; flame: number }> = {
	day: { sun: [1.3, 1.24, 1.12], in: [1.0, 0.93, 0.82], flame: 0.2 },
	dusk: { sun: [0.74, 0.5, 0.42], in: [0.34, 0.28, 0.3], flame: 0.95 },
	night: { sun: [0.17, 0.22, 0.34], in: [0.1, 0.12, 0.18], flame: 0.95 }
};
const KIND: Record<string, { k: C3; i: number; reach: number }> = {
	torch: { k: [1, 0.56, 0.22], i: 1.3, reach: 12 }, brazier: { k: [1, 0.5, 0.18], i: 1.5, reach: 13 }, candle: { k: [1, 0.62, 0.28], i: 0.6, reach: 6 }, oven: { k: [1, 0.45, 0.15], i: 0.8, reach: 6 }, stove: { k: [1, 0.45, 0.15], i: 0.7, reach: 5 }, altar: { k: [1, 0.62, 0.28], i: 0.6, reach: 6 }
};

export function paint(cv: HTMLCanvasElement, s: Scene) {
	const f = s.finish, W = s.w * N, H = s.h * N;
	cv.width = W; cv.height = H;
	Object.assign(buf, { w: W, h: H, px: new Float32Array(W * H * 3) });
	const glow = new Set<number>(), self = new Set<number>(), shut = new Set((s.locked ?? []).map(([x, y]) => x + ',' + y));
	const over = (m: string) => OVER[m] ?? 9;
	for (let cy = 0; cy < s.h; cy++) for (let cx = 0; cx < s.w; cx++) {
		const x = s.x + cx, y = s.y + cy, c = cell(x, y), wall = built(x, y);
		let mat = c?.mat ?? 'leaves';
		if (door(x, y) && !rgbs[mat]) mat = 'soil';
		for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
			let col: C3;
			if (wall) col = wallPx(x, y, px, py, f);
			else {
				let m = mat;
				if (m in OVER && !(c!.tile === 'wall' && m === 'leaves')) {
					// Turf creeps over the edge of a path, path over mud: never a ruled line between them.
					const X = x * N + px, Y = y * N + py, creep = (n: number, k: number) => n < 1 + hash(k >> 1, x + y, 30) % 3 + (hash(k, x * 3 + y, 31) & 1);
					for (const [dx, dy, n, k] of [[-1, 0, px, Y], [1, 0, N - 1 - px, Y], [0, -1, py, X], [0, 1, N - 1 - py, X]]) {
						const o = matAt(x + dx, y + dy), q = o === 'leaves' ? 'grass' : o;
						if (!built(x + dx, y + dy) && q in OVER && over(q) > over(m) && (m === 'mud' ? n < 2 + (hash(k >> 2, x + y, 30) & 1) : creep(n, k))) m = q;
					}
				}
				col = groundAt(m, x, y, px, py, f);
				// Under a wall, and along its shaded side, the ground is darker.
				if (built(x, y - 1) && py < 3 && f !== 'woodcut') col = mix(col, [0, 0, 0], [0.42, 0.3, 0.16][py]);
				if (built(x - 1, y) && px < 2 && f === 'carved') col = mix(col, [0, 0, 0], 0.28);
			}
			if (f === 'woodcut') col = wall ? mix(col, INK.k, py > 3 && !built(x, y + 1) && !door(x, y + 1) ? 0.62 : 0.2) : mix(col, INK.k, 0.52);
			put(cx * N + px, cy * N + py, col);
		}
	}
	for (let cy = 0; cy < s.h; cy++) for (let cx = 0; cx < s.w; cx++) {
		const x = s.x + cx, y = s.y + cy, c = cell(x, y), ox = cx * N, oy = cy * N;
		if (!c) continue;
		if (c.tile === 'wall' && c.mat === 'leaves') {
			// Crowns of the wood: round clumps, the light on their shoulders.
			const r = hash(x, y, 40), jx = (r % 5) - 2, jy = ((r >> 4) % 3) - 1, R = 5.6 + ((r >> 7) % 3) * 0.5;
			for (let py = -1; py <= N; py++) for (let px = -1; px <= N; px++) {
				const dx = px - 5.5 - jx * 0.6, dy = py - 5.2 - jy, d = Math.hypot(dx, dy * 1.08) + ((hash(px + ox, py + oy, 41) & 1) ? 0.45 : 0);
				if (d > R + 0.7) continue;
				const k = (dx + dy * 1.3) / R;
				put(ox + px, oy + py, f === 'woodcut' ? (d > R - 0.7 && k < 0.1 ? INK.L : INK.J) : d > R - 0.2 ? INK.J : k < -0.75 && hash(px >> 1, py >> 1, r & 7) % 3 ? INK.M : k < -0.1 ? INK.L : k < 0.75 ? INK.K : INK.J);
			}
			continue;
		}
		if (c.tile === 'wall' && c.mat === 'paling') { stamp(PALE, ox, oy, f); continue; }
		if (c.tile.startsWith('stair')) { for (let k = 0; k < 4; k++) for (let px = 1; px < 11; px++) for (let q = 0; q < 3; q++) put(ox + px, oy + k * 3 + q, q === 2 ? INK.a : mix(q ? INK.c : INK.d, INK.a, (c.tile === 'stair-up' ? 3 - k : k) * 0.2)); continue; }
		const name = c.things.at(-1);
		if (!name) continue;
		if (name === 'door') {
			const across = built(x - 1, y) || built(x + 1, y), lock = shut.has(x + ',' + y);
			stamp(across ? (lock ? DOOR.shut : DOOR.open) : lock ? DOOR.sideShut : DOOR.sideOpen, ox, oy, f, { flat: true });
			continue;
		}
		if (name === 'flowers') {
			const r = hash(x, y, 50), [a, b] = FLOWER[r % FLOWER.length];
			for (let k = 0; k < 3; k++) {
				const fx = 2 + (hash(x, y, 51 + k) % 8), fy = 2 + (hash(x, y, 55 + k) % 7);
				put(ox + fx, oy + fy, INK[a]); put(ox + fx + 1, oy + fy, INK[a]); put(ox + fx, oy + fy + 1, INK[b]); put(ox + fx + 1, oy + fy + 1, INK[a]);
				put(ox + fx, oy + fy + 2, INK.M); if (f !== 'woodcut') put(ox + fx, oy + fy + 3, INK.K);
			}
			continue;
		}
		const set = THINGS[name];
		if (!set) continue;
		const v = 'torch candle brazier'.includes(name) ? (s.frame ?? 0) : hash(x, y, 60);
		stamp(set[v % set.length], ox, oy, f, { glow });
	}
	for (const q of [...(s.folk ?? [])].sort((a, b) => a.y - b.y)) if (q.as) stamp(walk(PEOPLE[q.as])[q.step ?? 0], (q.x - s.x) * N, (q.y - s.y) * N - 7, f, { self, glow }); else if (q.small) { const w = walkSmall(SMALL[q.small]); stamp(w[(q.step ?? 0) % w.length], (q.x - s.x) * N, (q.y - s.y) * N - 1, f, { dye: rgb(q.dye!), self }); } else stamp(PERSON, (q.x - s.x) * N, (q.y - s.y) * N - 1, f, { dye: rgb(q.dye!), self });

	// ---- light: the game's own map of its flames, spread smoothly in small steps
	const sky = SKY[s.phase], srcs: { x: number; y: number; reach: number; c: C3 }[] = [];
	town.cells.forEach((c, i) => { for (const n of c.things) { const k = KIND[n]; if (k) srcs.push({ x: i % town.w, y: Math.floor(i / town.w), reach: k.reach, c: k.k.map((v) => v * k.i) as C3 }); } });
	const dyn = flames(srcs);
	const lightOf = (x: number, y: number): C3 => {
		if (x < 0 || y < 0 || x >= town.w || y >= town.h) return sky.sun;
		// (a wall is lit from the side we see)
		let yy = y; if (isWall(x, y) && !isWall(x, y + 1)) yy = y + 1;
		const i = x + yy * town.w, r = town.room[i], out = r === town.outdoors || r === -1 || (r === -2 && !(town.doorRooms.get(i) ?? []).every((q) => q !== town.outdoors)), b = out ? sky.sun : sky.in;
		return [0, 1, 2].map((k) => b[k] + dyn[i * 3 + k] * sky.flame) as C3;
	};
	const vis = s.eye ? visibleCells(town, s.eye, 'day') : null;
	const img = new ImageData(W, H);
	for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
		const j = (py * W + px), cx = Math.floor(px / N), cy = Math.floor(py / N), x = s.x + cx, y = s.y + cy;
		// between the middles of squares, in steps of three pixels, so light is blocky too
		const qx = (Math.floor((px % N) / 3) * 3 + 1.5) / N - 0.5, qy = (Math.floor((py % N) / 3) * 3 + 1.5) / N - 0.5, nx = x + Math.sign(qx), ny = y + Math.sign(qy);
		const l = lightOf(x, y), soft = (a: number, b: number) => (built(x, y) && built(a, b) && b === y) || !isWall(x, y) && !isWall(a, b) && town.room[a + b * town.w] === town.room[x + y * town.w];
		const lx = soft(nx, y) ? lightOf(nx, y) : l, ly = soft(x, ny) ? lightOf(x, ny) : l, ld = soft(nx, ny) && soft(nx, y) && soft(x, ny) ? lightOf(nx, ny) : null, ax = Math.abs(qx), ay = Math.abs(qy);
		let c: C3 = [0, 1, 2].map((k) => { const L = l[k] + (lx[k] - l[k]) * ax + (ly[k] - l[k]) * ay + ((ld ? ld[k] : lx[k] + ly[k] - l[k]) - lx[k] - ly[k] + l[k]) * ax * ay, a = buf.px[j * 3 + k], v = glow.has(j) ? Math.max(a, a * L) : self.has(j) ? a * Math.max(L, 0.75) : a * L; // (people are never lost in the dark)
			return v > 200 ? 200 + (v - 200) * 0.4 : v; }) as C3;
		if (vis && !vis.has(x + y * town.w)) {
			// Seen before, not now: grey, low and still, as the town has it.
			const g = luma([buf.px[j * 3], buf.px[j * 3 + 1], buf.px[j * 3 + 2]]) * (s.phase === 'night' ? 0.26 : 0.3);
			c = [g, g * 0.99, g * 1.03];
		}
		img.data[j * 4] = c[0]; img.data[j * 4 + 1] = c[1]; img.data[j * 4 + 2] = c[2]; img.data[j * 4 + 3] = 255;
	}
	cv.getContext('2d')!.putImageData(img, 0, 0);
}
let lamps: Float32Array | null = null;
function flames(srcs: { x: number; y: number; reach: number; c: C3 }[]): Float32Array {
	return lamps ??= lightMap(town, srcs as never);
}
/** The pieces in a row, for the sheet: each on nothing, 12 pixels to a picture. */
export function strip(cv: HTMLCanvasElement, list: string[]) {
	const all: Record<string, string[]> = { ...Object.fromEntries(Object.entries(THINGS).map(([k, v]) => [k, v[0]])), 'bed 2': THINGS.bed[1], 'door shut': DOOR.shut, 'door open': DOOR.open, paling: PALE, person: PERSON };
	cv.width = list.length * N; cv.height = N; const g = cv.getContext('2d')!;
	list.forEach((n, i) => all[n].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; const c = ch === '*' ? '#93322a' : ch === '+' ? '#64201c' : PIGMENT[ch]; g.fillStyle = c; g.fillRect(i * N + x, y, 1, 1); })));
}
/** A square patch of one ground. */
export function ground(cv: HTMLCanvasElement, mat: string, w: number, h: number, f: Finish) {
	cv.width = w * N; cv.height = h * N; const g = cv.getContext('2d')!, k = f === 'woodcut' ? 1 : 1.2;
	for (let y = 0; y < h * N; y++) for (let x = 0; x < w * N; x++) { const c = groundAt(mat, (x / N | 0) + 3, (y / N | 0) + 5, x % N, y % N, f); g.fillStyle = `rgb(${c.map((v) => Math.min(255, v * k) | 0).join()})`; g.fillRect(x, y, 1, 1); }
}
/** The people in a row, 12 by 18 each: standing, or at one of their steps. */
export function crowd(cv: HTMLCanvasElement, step: number) {
	const l = Object.values(PEOPLE); cv.width = l.length * 14; cv.height = 18; const g = cv.getContext('2d')!;
	l.forEach((p, i) => walk(p)[step].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = PIGMENT[ch]; g.fillRect(i * 14 + 1 + x, y, 1, 1); } })));
}
const css = (c: C3) => `rgb(${c.map(Math.round).join(' ')})`;
/** The small figures in a row, in one colour each or all in one. */
export function smalls(cv: HTMLCanvasElement, dyes: string[]) {
	const l = Object.values(SMALL); cv.width = l.length * N; cv.height = N; const g = cv.getContext('2d')!;
	l.forEach((p, i) => p.art.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; const d = rgb(dyes[i % dyes.length]); g.fillStyle = ch === '*' ? css(d) : ch === '+' ? css(mix(d, [0, 0, 0], 0.32)) : PIGMENT[ch]; g.fillRect(i * N + x, y, 1, 1); })));
}
Object.assign(globalThis, { smalls, crowd, paint, strip, ground });
