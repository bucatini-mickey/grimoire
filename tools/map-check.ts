/**
 * Look over every town for what should not be there: anything standing in the way of a door or a stair, a door in no wall,
 * a thing in a wall or in the water, trees indoors or in the road, places nobody can walk to.
 *
 *   node tools/map-check.ts [town ...]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { parseBlueprint } from '../src/town/blueprint.ts';
import { at, isAir, isWindow, makeWorld, stairGoes, walkable, type Town } from '../src/town/map.ts';

/** What was looked at and is meant: pockets in the crags, a railway's far platform, boats out on the water, a balcony's arches. */
export const MEANT: [town: string, what: string][] = [
	['talmberg', 'a room nobody can get into'], ['whitechapel', 'a room nobody can get into'], ['grimm', 'a room nobody can get into'], ['victorian', 'a room nobody can get into'],
	['grimm', 'a gap is stopped up'], ['victorian', 'a gap is stopped up'], ['grimm', 'a door in no wall'], ['victorian', 'a door in no wall']
];
export interface Oddity { what: string; x: number; y: number; z: number; detail: string }
const TREES = ['oak', 'bare tree', 'pine'], ROADS = new Set(['cobble', 'gravel']);
const TALL = new Set(['oak', 'bare tree', 'statue', 'sign', 'cart', 'hay bale', 'well', 'fern', 'reeds']);
const FOUR = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function oddities(world: Town): Oddity[] {
	const out: Oddity[] = [];
	world.levels.forEach((t, z) => {
		const say = (what: string, x: number, y: number, detail = '') => out.push({ what, x, y, z, detail });
		const wall = (x: number, y: number) => { const c = at(t, x, y); return !c || c.tile === 'wall'; };
		const things = (x: number, y: number) => at(t, x, y)?.things ?? [];
		// (a room is what has a door; the pockets between forest trees are not)
		const built = new Set([...t.doorRooms.values()].flat().filter((r) => r !== t.outdoors));
		const made = (x: number, y: number) => { const c = at(t, x, y); return !!c && c.tile === 'wall' && !['leaves', 'pine', 'granite', 'paling', 'reeds'].includes(c.mat); };
		// Where anyone can walk to on this level, from the seats or its stairs.
		const seen = new Uint8Array(t.w * t.h), go: number[] = [];
		const from = z ? t.cells.flatMap((c, i) => (stairGoes(c) ? [i] : [])) : t.seats.map((p) => p.x + p.y * t.w);
		for (const i of from) { seen[i] = 1; go.push(i); }
		while (go.length) { const i = go.pop()!, x = i % t.w, y = (i - x) / t.w; for (const [dx, dy] of FOUR) { const j = i + dx + dy * t.w; if (walkable(t, x + dx, y + dy) && !seen[j]) { seen[j] = 1; go.push(j); } } }
		// A room built and then walled up: worked floor nobody can come to.
		const shut = new Map<number, number[]>(); t.cells.forEach((c, i) => { const r = t.room[i]; if (r >= 0 && r !== t.outdoors && !seen[i] && !isAir(c) && walkable(t, i % t.w, Math.floor(i / t.w)) && !['grass', 'soil', 'pasture', 'mud', 'snow', 'leaves', 'water', 'ice', 'sand'].includes(c.mat)) shut.set(r, [...(shut.get(r) ?? []), i]); });
		for (const l of shut.values()) if (l.length >= 4) say('a room nobody can get into', l[0] % t.w, Math.floor(l[0] / t.w), `${l.length} squares`);
		for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
			const c = t.cells[x + y * t.w], T = c.things;
			if (isAir(c)) continue;
			if (T.includes('door')) {
				const leaf = (a: number, b: number) => wall(a, b) || things(a, b).includes('door');
				const ns = leaf(x - 1, y) && leaf(x + 1, y), ew = leaf(x, y - 1) && leaf(x, y + 1);
				if (!ns && !ew) say('a door in no wall', x, y);
				for (const [dx, dy] of ns ? [[0, 1], [0, -1]] : ew ? [[1, 0], [-1, 0]] : []) for (const d of [1, 2]) {
					const a = x + dx * d, b = y + dy * d;
					if (d === 2 && !walkable(t, x + dx, y + dy)) break;
					if (d === 1 && !walkable(t, a, b)) say('a door is blocked', x, y, `by ${things(a, b).join(', ') || at(t, a, b)?.mat} at ${a},${b}`);
					else if (d === 1 && things(a, b).some((k) => k === 'chair' || k === 'bed' || TALL.has(k))) say('something stands in a doorway', x, y, `${things(a, b).join(', ')} at ${a},${b}`);
					else if (d === 2 && things(a, b).some((k) => TREES.includes(k) || k === 'well' || k === 'statue')) say('something stands before a door', x, y, `${things(a, b).join(', ')} at ${a},${b}`);
				}
				// (and a tree a step to the side of the way out: its branches lie over the doorstep)
				for (const [dx, dy] of ns ? [[0, 1], [0, -1]] : ew ? [[1, 0], [-1, 0]] : []) for (const d of [1, 2]) for (const e of [-1, 1]) {
					const a = x + dx * d + dy * e, b = y + dy * d + dx * e;
					if (things(a, b).some((k) => TREES.includes(k)) && at(t, a, b)!.tile !== 'wall') say('a tree leans over a doorstep', x, y, `${things(a, b).join(', ')} at ${a},${b}`);
				}
				if (T.length > 1 && T.some((k) => k !== 'door')) say('a door with something in it', x, y, T.join(', '));
				if (!seen[x + y * t.w]) say('a door nobody can reach', x, y);
				continue;
			}
			if (stairGoes(c)) {
				if (T.length) say('something on a stair', x, y, T.join(', '));
				if (FOUR.filter(([dx, dy]) => walkable(t, x + dx, y + dy)).length < 1) say('a stair is shut in', x, y);
			}
			if (c.tile === 'wall') { if (T.length && !T.every((k) => ['bell', 'clock', 'waterfall', 'sigil', 'cross'].includes(k))) say('a thing in a wall', x, y, T.join(', ')); continue; }
			const indoors = built.has(t.room[x + y * t.w]);
			if (indoors && T.some((k) => TREES.includes(k))) say('a tree indoors', x, y);
			if (ROADS.has(c.mat) && T.some((k) => TREES.includes(k))) say('a tree in the road', x, y, c.mat);
			if (c.mat === 'water' && T.some((k) => !['plank bridge', 'reeds', 'waterfall', 'ice', 'sigil', 'wheel'].includes(k))) say('a thing in the water', x, y, T.join(', '));
			if (walkable(t, x, y) && !seen[x + y * t.w] && indoors) say('a place indoors nobody can reach', x, y);
			if (T.includes('bed') && !FOUR.some(([dx, dy]) => seen[x + dx + (y + dy) * t.w])) say('a bed nobody can reach', x, y);
			// The only way through a gap one square wide.
			if (!walkable(t, x, y) && T.length && !isWindow(c) && ((made(x - 1, y) && made(x + 1, y)) || (made(x, y - 1) && made(x, y + 1)))) say('a gap is stopped up', x, y, T.join(', '));
		}
	});
	return out;
}

if (process.argv[1]?.endsWith('map-check.ts')) {
	const dir = new URL('../town/', import.meta.url), names = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(dir).filter((f) => f.endsWith('.tbp')).map((f) => f.slice(0, -4));
	for (const n of names) {
		const o = oddities(makeWorld(parseBlueprint(readFileSync(new URL(n + '.tbp', dir), 'utf8'))));
		console.log(`${n}: ${o.length}`);
		const by = new Map<string, Oddity[]>(); for (const q of o) by.set(q.what, [...(by.get(q.what) ?? []), q]);
		for (const [w, l] of by) console.log(`  ${w} (${l.length}): ` + l.slice(0, 12).map((q) => `${q.x},${q.y}${q.z ? '^' + q.z : ''}${q.detail ? ' ' + q.detail : ''}`).join(' | '));
	}
}
