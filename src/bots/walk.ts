/**
 * walk.ts - the bots' feet: where each stands in the village, where they are going, and who is near enough to hear.
 * They walk by the same messages a player's phone sends, a step at a time, along the ways a player could take.
 */
import { makeWorld, path, walkable, loudness, atSpeakingPlace, inMeeting, TALKING } from '../town/map.ts';
import type { Phase, Town, P } from '../town/map.ts';
import { parseBlueprint } from '../town/blueprint.ts';
import type { VillageDown, VillageUp } from '../town/village.ts';

type Folk = Extract<VillageDown, { t: 'people' }>['people'][number];
interface Feet { x: number; y: number; route: P[]; rest: number; next: number; with: string | null; spot: P | null; asked: boolean; /** On the way to their seat, or in it: the bell has rung. */ bound?: boolean }
/** A step every this many ms (a player's stroll). */
const STEP = 208;

export class Walkers {
	private town: Town | null = null;
	private text = '';
	private phase: Phase = 'day';
	private feet = new Map<string, Feet>();
	private people: Folk[] = [];
	private replies: { at: number; peer: string; to: string; yes: boolean }[] = [];
	private r: () => number;
	private up: (peer: string, m: VillageUp) => void;
	constructor(r: () => number, up: (peer: string, m: VillageUp) => void) { this.r = r; this.up = up; }

	receive(peer: string, m: VillageDown, now: number, grants: (from: string) => boolean) {
		if (m.t === 'welcome') {
			if (m.town !== this.text) { this.text = m.town; this.town = makeWorld(parseBlueprint(m.town)); }
			this.phase = m.phase;
			const p = m.people.find((q) => q.id === peer);
			this.feet.set(peer, { x: p?.x ?? 1, y: p?.y ?? 1, route: [], rest: 0, next: now + this.r() * 2000, with: null, spot: null, asked: false });
		}
		if (m.t === 'welcome' || m.t === 'people') {
			// (by day every phone is told of everyone; at night only of themselves)
			if (this.phase !== 'night') this.people = m.people;
			if (this.town) { this.town.locked.clear(); for (const d of m.locked) this.town.locked.add(d); }
		} else if (m.t === 'phase') { this.phase = m.phase; const f = this.feet.get(peer); if (f) { f.route = []; f.with = null; f.spot = null; f.bound = false; } }
		else if (m.t === 'place') { const f = this.feet.get(peer); if (f) Object.assign(f, { x: m.x, y: m.y, route: [], with: null, spot: null }); }
		else if (m.t === 'go') { const f = this.feet.get(peer); if (f && this.town) { const spot = { x: m.x, y: m.y }; Object.assign(f, { route: path(this.town, f, spot), with: null, spot, next: now + this.r() * 2500 }); f.bound = true; } }
		else if (m.t === 'asked') {
			// A request from another bot is already agreed (table.ts); the Storyteller's is always granted.
			const f = this.feet.get(peer), known = this.feet.has(m.from);
			this.replies.push({ at: now + 700, peer, to: m.from, yes: known ? f?.with === m.from || grants(m.from) : true });
		}
	}
	/** Two agree to meet: a quiet spot between them, away from the others. False if there is no way. */
	pair(a: string, b: string): boolean {
		const t = this.town, fa = this.feet.get(a), fb = this.feet.get(b);
		if (!t || !fa || !fb || this.phase !== 'day') return false;
		let best: P | null = null, score = -Infinity;
		for (let k = 0; k < 40; k++) {
			const x = Math.round((fa.x + fb.x) / 2 + (this.r() - 0.5) * 34), y = Math.round((fa.y + fb.y) / 2 + (this.r() - 0.5) * 24);
			if (!walkable(t, x, y) || !walkable(t, x + 1, y)) continue;
			if (atSpeakingPlace(t, { x, y }) || inMeeting(t, { x, y }, 'day')) continue;
			const near = Math.min(...[...this.feet].filter(([id]) => id !== a && id !== b).map(([, f]) => Math.hypot(f.x - x, f.y - y)), 30);
			const v = Math.min(near, 16) - 0.35 * (Math.hypot(fa.x - x, fa.y - y) + Math.hypot(fb.x - x, fb.y - y));
			if (v > score) { score = v; best = { x, y }; }
		}
		if (!best) return false;
		const ra = path(t, fa, best), rb = path(t, fb, { x: best.x + 1, y: best.y });
		if ((!ra.length && (fa.x !== best.x || fa.y !== best.y)) || (!rb.length && (fb.x !== best.x + 1 || fb.y !== best.y))) return false;
		Object.assign(fa, { route: ra, with: b, spot: best });
		Object.assign(fb, { route: rb, with: a, spot: { x: best.x + 1, y: best.y } });
		this.up(a, { t: 'ask', to: b });
		return true;
	}
	/** Where a real player stands, by their place round the circle. */
	private person(place: number) { return this.people.find((q) => q.seat === place && !this.feet.has(q.id)); }
	/** The place round the circle of a real player's phone. */
	placeOf(id: string): number | null { const q = this.people.find((x) => x.id === id); return q && !q.st && q.seat >= 0 && !this.feet.has(id) ? q.seat : null; }
	/** Is this bot beside the player in that place? (Nobody there, or not by day: there is no walking to them.) */
	beside(peer: string, place: number): boolean {
		const f = this.feet.get(peer), q = this.person(place);
		return !!f && !!q && !(q.z ?? 0) && Math.hypot(f.x - q.x, f.y - q.y) <= 3.2 && this.hears(peer, place);
	}
	/** Would this bot catch what the player in that place says, from where they both stand? */
	hears(peer: string, place: number): boolean {
		const t = this.town, f = this.feet.get(peer), q = this.person(place);
		return !!t && !!f && !!q && loudness(t, { x: f.x, y: f.y }, { x: q.x, y: q.y, z: q.z }, this.phase) > TALKING;
	}
	/** Every bot that would. */
	about(place: number): string[] { return [...this.feet.keys()].filter((id) => this.hears(id, place)); }
	/** Has the player in that place agreed to meet this bot, and not called it off? */
	meets(peer: string, place: number): boolean { return this.person(place)?.with === peer; }
	/** Off to a real player, wherever they are by now. False if there is no way to them. */
	seek(peer: string, place: number): boolean {
		const t = this.town, f = this.feet.get(peer), q = this.person(place);
		if (!t || !f || !q || (q.z ?? 0) || this.phase !== 'day') return false;
		f.with = q.id;
		if (this.beside(peer, place)) { f.route = []; return true; }
		if (f.route.length && f.spot && Math.hypot(f.spot.x - q.x, f.spot.y - q.y) <= 2.5) return true;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) {
			const spot = { x: q.x + dx, y: q.y + dy };
			if (!walkable(t, spot.x, spot.y)) continue;
			const way = path(t, f, spot);
			if (way.length) { f.route = way; f.spot = spot; return true; }
		}
		return false;
	}
	/** They have said what they came to say. */
	leave(peer: string) { const f = this.feet.get(peer); if (f?.with && this.people.some((q) => q.id === f.with && q.with === peer)) this.up(peer, { t: 'end' }); if (f) Object.assign(f, { with: null, spot: null, route: [], rest: 3 }); }
	together(a: string, b: string) {
		const fa = this.feet.get(a), fb = this.feet.get(b);
		return !!fa && !!fb && Math.hypot(fa.x - fb.x, fa.y - fb.y) <= 2;
	}
	/** The bots near enough to catch what this one says. */
	hearers(peer: string): string[] {
		const t = this.town, f = this.feet.get(peer);
		if (!t || !f) return [];
		return [...this.feet].filter(([id, q]) => id !== peer && loudness(t, { ...q, with: null }, { ...f, with: null }, this.phase) > TALKING).map(([id]) => id);
	}
	part(a: string, b: string) {
		const fa = this.feet.get(a), fb = this.feet.get(b);
		if (fa?.with === b) this.up(a, { t: 'end' });
		for (const f of [fa, fb]) if (f) Object.assign(f, { with: null, spot: null, rest: 4 + Math.floor(this.r() * 8) });
	}
	/** Somebody spoke: they stand still a moment. */
	spoke(peer: string, now: number) { const f = this.feet.get(peer); if (f && !f.route.length) f.next = now + 1500; }

	tick(now: number) {
		for (const q of this.replies.filter((x) => x.at <= now)) { this.replies = this.replies.filter((x) => x !== q); this.up(q.peer, { t: 'reply', to: q.to, yes: q.yes }); }
		const t = this.town;
		if (!t || this.phase === 'circle' || this.phase === 'night') return;
		// The Storyteller taking someone aside: they stop where they are.
		const held = new Set(this.people.filter((q) => q.st && q.with).map((q) => q.with));
		for (const [id, f] of this.feet) {
			if (now < f.next || held.has(id)) continue;
			f.next = now + STEP * (0.9 + 0.2 * this.r());
			if (f.route.length) {
				const n = f.route.shift()!;
				if (!walkable(t, n.x, n.y)) { f.route = f.spot ? path(t, f, f.spot) : []; continue; }
				f.x = n.x; f.y = n.y;
				this.up(id, { t: 'at', x: n.x, y: n.y, z: 0 });
				continue;
			}
			if (f.with || f.bound) continue;
			if (f.rest-- > 0) { f.next = now + 700; continue; }
			f.rest = 5 + Math.floor(this.r() * 14);
			// Somewhere to be: now and then the square, mostly wherever takes their fancy.
			const m = t.meeting?.at, home = this.phase === 'dusk' || (m && this.r() < 0.3);
			const to = home && m ? { x: Math.round(m.x + (this.r() - 0.5) * 7), y: Math.round(m.y + (this.r() - 0.5) * 5) } : { x: f.x + Math.round((this.r() - 0.5) * 30), y: f.y + Math.round((this.r() - 0.5) * 20) };
			f.route = path(t, f, to).slice(0, 40);
		}
	}
}
