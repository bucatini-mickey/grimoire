/**
 * clue.ts - what a character learns, as the players round a table handle it: a statement that can be told to somebody,
 * checked against a guess at who is evil, and (by a liar) made up so that it fits a story.
 *
 *   readWake   a night page, as its player's phone shows it, to the clue on it (only the words on the page are read)
 *   fits       would this clue be true if these seats were evil and this one the Demon?
 *   madeUp     the clue this character would have had if that were so: the truth for a liar's false world
 */
import type { CharacterId, SeatId } from '../core/index.ts';
import type { SheetEntry, Wake } from '../net/views.ts';
import type { Said } from '../ui/helpers.ts';
import { has } from './world.ts';

/** What everyone at the table could see when a clue was learnt: some clues are about neighbours, the dead, or the day's votes. */
export interface Seen { order: SeatId[]; dead: SeatId[]; voters: SeatId[]; nominators: SeatId[]; executed: SeatId | null }

export type ClueKind = 'pair' | 'none' | 'number' | 'fortune' | 'is' | 'trio' | 'one-demon' | 'same' | 'yesno' | 'dream' | 'woke' | 'roles' | 'good' | 'not-demon' | 'side' | 'way' | 'seen' | 'asked' | 'two' | 'winning' | 'riddle';
export interface Clue {
	role: CharacterId;
	night: number;
	kind: ClueKind;
	players: SeatId[];
	characters: CharacterId[];
	value?: number;
	yes?: boolean;
	/** What was asked of them, or said (the Artist, the Fisherman): a side, a kind, or a character. */
	is?: string;
	/** The Savant's two, of which one is true. */
	says?: Said[];
	seen: Seen;
}

export type TeamOf = (id: CharacterId) => string;
export const clueKey = (c: Clue) => [c.role, c.night, c.kind, c.players.join(), c.characters.join(), c.value ?? '', c.yes ?? '', c.is ?? '', c.says?.map((s) => s.text).join('/') ?? ''].join('|');

// ---- reading a page ---------------------------------------------------------------------------------------

/** The clue on a wake's pages, or null where there is none. Names are matched against the circle's, characters against the script's. */
export function readWake(w: Wake, night: number, names: { id: SeatId; name: string }[], sheet: SheetEntry[], seen: Seen): Clue | null {
	if (!w.info?.length) return null;
	// (an answer to a question they do not know: see `riddle` in mind.ts)
	if ((w.as ?? w.role) === 'amnesiac') return null;
	const own = w.as ?? w.role;
	const lines = w.info.flatMap((s) => s.lines), whole = lines.join(' ');
	const seat = (t: string) => names.find((n) => n.name === t)?.id;
	const players = lines.map(seat).filter((x): x is number => x !== undefined);
	const characters = [...new Set(w.info.flatMap((s) => s.roles ?? []))];
	for (const c of sheet) if (!characters.length && lines.includes(c.name)) characters.push(c.id);
	const base = { role: own, night, players, characters, seen };
	const asked = names.filter((n) => whole.includes(n.name)).sort((a, b) => whole.indexOf(a.name) - whole.indexOf(b.name)).map((n) => n.id);
	const yes = lines.includes('Yes'), no = lines.includes('No');
	const value = lines.map((l) => (/^\d+$/.test(l) ? Number(l) : null)).find((v) => v !== null);
	if (own === 'fortune-teller' && (yes || no)) return { ...base, kind: 'fortune', players: asked.slice(0, 2), yes };
	if (own === 'seamstress' && (yes || no)) return { ...base, kind: 'same', players: asked.slice(0, 2), yes };
	const titles = w.info.map((s) => s.title).join(' ');
	if (own === 'village-idiot' && (lines.includes('Good') || lines.includes('Evil'))) return { ...base, kind: 'side', players: asked.slice(0, 1), yes: lines.includes('Good') };
	if (lines.includes('Clockwise') || lines.includes('Anticlockwise')) return { ...base, kind: 'way', players: [], yes: lines.includes('Clockwise') };
	if (/This player is evil/.test(titles)) return { ...base, kind: 'side', yes: false };
	if (/From tonight/.test(titles)) return null;
	if (/This player is good/.test(titles)) return { ...base, kind: 'good' };
	if (/Neither of these is the Demon/.test(titles)) return { ...base, kind: 'not-demon' };
	if (/The Demon that killed the King/.test(titles)) return { ...base, kind: 'one-demon' };
	if (/The player to talk to|You are shown/.test(titles)) return { ...base, kind: 'seen' };
	if (/The Storyteller thinks/.test(titles)) return { ...base, kind: 'winning', value: lines.includes('Good') ? 1 : lines.includes('Evil') ? -1 : 0 };
	if (yes || no) return { ...base, kind: 'yesno', yes };
	if (/No Outsiders/.test(whole)) return { ...base, kind: 'none' };
	if (value !== undefined && value !== null) return { ...base, kind: own === 'chambermaid' ? 'woke' : 'number', players: own === 'chambermaid' ? asked.slice(0, 2) : [], value };
	if (own === 'dreamer' && players.length === 1) return { ...base, kind: 'dream' };
	if (/One of these is the Demon/.test(w.info.map((s) => s.title).join(' '))) return { ...base, kind: 'one-demon' };
	if (/One of these is evil/.test(w.info.map((s) => s.title).join(' '))) return { ...base, kind: 'trio' };
	if (players.length === 2 && characters.length === 1) return { ...base, kind: 'pair' };
	if (players.length === 1 && characters.length === 1) return { ...base, kind: 'is' };
	// (the Undertaker's page names only the character: who it was, the whole table knows)
	if (!players.length && characters.length === 1 && own === 'undertaker' && seen.executed !== null) return { ...base, kind: 'is', players: [seen.executed] };
	if (characters.length) return { ...base, kind: 'roles' };
	return null;
}

// ---- checking one ------------------------------------------------------------------------------------------

/** The living neighbours of a seat, each way round. */
export function neighbours(by: SeatId, seen: Seen): SeatId[] {
	const n = seen.order.length, at = seen.order.indexOf(by);
	const walk = (d: number) => { for (let k = 1; k < n; k++) { const s = seen.order[(at + d * k + n * k) % n]; if (!seen.dead.includes(s)) return s; } return by; };
	return [...new Set([walk(1), walk(-1)])].filter((s) => s !== by);
}
const count = (E: number, seats: SeatId[]) => seats.filter((s) => has(E, s)).length;
function pairs(E: number, order: SeatId[]) { return order.filter((s, i) => has(E, s) && has(E, order[(i + 1) % order.length])).length; }
function steps(E: number, D: number, order: SeatId[]) {
	const n = order.length, d = order.findIndex((s) => has(D, s));
	let best = n;
	order.forEach((s, i) => { if (has(E, s) && !has(D, s)) best = Math.min(best, Math.abs(i - d), n - Math.abs(i - d)); });
	return best;
}

/** How many steps to the nearest evil seat, clockwise and the other way. */
function ways(E: number, by: SeatId, order: SeatId[]): [number, number] {
	const n = order.length, at = order.indexOf(by), go = (d: number) => { for (let k = 1; k < n; k++) if (has(E, order[(at + d * k + n * k) % n])) return k; return n; };
	return [go(1), go(-1)];
}

/** Whether one of the Savant's statements would be true in a world. */
function said(s: Said, E: number, D: number, order: SeatId[], team: TeamOf): boolean | null {
	const [a, b] = s.players;
	switch (s.k) {
		case 'count': return count(E, s.players) === s.n;
		case 'is': return is(s.is!, a, E, D, team);
		case 'same': return (has(E, a) === has(E, b)) === !!s.yes;
		case 'far': { const n = order.length, d = Math.abs(order.indexOf(a) - order.findIndex((x) => has(D, x))); return Math.min(d, n - d) === s.n; }
		case 'beside': return (pairs(E, order) > 0) === !!s.yes;
		default: return null;
	}
}
/** Whether a player is what was said of them; null when that cannot be told from who is evil. */
function is(what: string, a: SeatId, E: number, D: number, team: TeamOf): boolean | null {
	const t = ['evil', 'good', 'demon', 'minion', 'outsider', 'townsfolk'].includes(what) ? what : team(what);
	return t === 'evil' ? has(E, a) : t === 'good' ? !has(E, a) : t === 'demon' ? has(D, a) : t === 'minion' ? has(E & ~D, a) : has(E, a) ? false : null;
}

/** Whether a clue would be true in a world (evil seats, and the Demon among them); null when the clue says nothing of who is evil. */
export function fits(c: Clue, by: SeatId, E: number, D: number, team: TeamOf): boolean | null {
	const [a, b] = c.players, M = E & ~D;
	switch (c.kind) {
		case 'pair': {
			const t = team(c.characters[0]);
			return t === 'minion' ? has(M, a) || has(M, b) : t === 'demon' ? has(D, a) || has(D, b) : !has(E, a) || !has(E, b);
		}
		// An Amnesiac who has worked it out: so many of these (or at least one, or none) are what was asked.
		case 'riddle': {
			let n = 0;
			for (const s of c.players) { const so = is(c.is!, s, E, D, team); if (so === null) return null; if (so) n++; }
			return c.value !== undefined ? n === c.value : n > 0 === !!c.yes;
		}
		case 'fortune': return (has(D, a) || has(D, b)) === !!c.yes;
		case 'is': {
			const t = team(c.characters[0]);
			return t === 'demon' ? has(D, a) : t === 'minion' ? has(M, a) : !has(E, a);
		}
		case 'trio': return count(E, c.players) === 1;
		case 'one-demon': return count(D, c.players) === 1;
		case 'good': return !has(E, a);
		case 'not-demon': return count(D, c.players) === 0;
		case 'side': return has(E, a) !== !!c.yes;
		case 'way': { const [cw, back] = ways(E, by, c.seen.order); return c.yes ? cw <= back : back <= cw; }
		case 'same': return (has(E, a) === has(E, b)) === !!c.yes;
		case 'asked': { const so = is(c.is!, a, E, D, team); return so === null ? null : so === !!c.yes; }
		case 'two': { const [p, q] = c.says!.map((x) => said(x, E, D, c.seen.order, team)); return p === null || q === null ? null : p !== q; }
		case 'yesno': return c.role === 'flowergirl' ? (count(D, c.seen.voters) > 0) === !!c.yes : c.role === 'town-crier' ? (count(M, c.seen.nominators) > 0) === !!c.yes : null;
		case 'number':
			if (c.role === 'chef') return pairs(E, c.seen.order) === c.value;
			if (c.role === 'empath') return count(E, neighbours(by, c.seen)) === c.value;
			if (c.role === 'oracle') return count(E, c.seen.dead) === c.value;
			if (c.role === 'clockmaker') return steps(E, D, c.seen.order) === c.value;
			return null;
		default: return null;
	}
}

/** How often a clue of this kind is wrong though its teller is honest (drunk, poisoned, someone who registers as what they are not). */
export function slip(c: Clue): number {
	if (c.kind === 'fortune') return c.yes ? 0.32 : 0.14;
	if (c.kind === 'pair' || c.role === 'chef') return 0.2;
	return 0.15;
}

// ---- making one up -----------------------------------------------------------------------------------------

export interface Story { evil: SeatId[]; demon: SeatId; claims: Map<SeatId, CharacterId> }
const mask = (s: SeatId[]) => s.reduce((m, x) => m | (1 << x), 0);

/** What this character would have learnt on this night were the story true; null for a character (or a night) that learns nothing. */
export function madeUp(role: CharacterId, by: SeatId, night: number, story: Story, seen: Seen, sheet: SheetEntry[], r: () => number): Clue | null {
	const E = mask(story.evil), D = 1 << story.demon;
	const others = seen.order.filter((s) => s !== by), alive = others.filter((s) => !seen.dead.includes(s));
	const one = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
	const good = others.filter((s) => !has(E, s)), minions = story.evil.filter((s) => s !== story.demon);
	const chars = (t: string) => sheet.filter((c) => c.team === t).map((c) => c.id);
	const shuffled = <T,>(a: T[]) => [...a].sort(() => r() - 0.5);
	const two = (a: SeatId, b: SeatId) => shuffled([a, b]);
	const make = (kind: ClueKind, rest: Partial<Clue> = {}): Clue => ({ role, night, kind, players: [], characters: [], seen, ...rest });
	const first = night === 1;
	/** A good player with a claim of this team to pin a pair on, with anyone beside them. */
	const goodPair = (t: string): Clue | null => {
		const said = good.filter((s) => { const c = story.claims.get(s); return c && sheet.find((x) => x.id === c)?.team === t; });
		const who = said.length ? one(said) : good.length ? one(good) : null;
		const rest = others.filter((s) => s !== who);
		if (who === null || !rest.length || !chars(t).length) return null;
		return make('pair', { players: two(who, one(rest)), characters: [story.claims.get(who) && said.length ? story.claims.get(who)! : one(chars(t))] });
	};
	switch (role) {
		case 'artist': return night === 1 && alive.length ? (([x]) => make('asked', { players: [x], is: 'demon', yes: x === story.demon }))(shuffled(alive)) : null;
		case 'savant': {
			if (alive.length < 3) return null;
			const [a, b, c] = shuffled(alive), n = count(E, [a, b, c]), nm = (x: SeatId) => `{${x}}`, other = one(others.filter((x) => x !== a)), lie = !has(E, other);
			return make('two', { says: shuffled([{ text: `Exactly ${n} of ${nm(a)}, ${nm(b)} and ${nm(c)} ${n === 1 ? 'is' : 'are'} evil.`, k: 'count', players: [a, b, c], n }, { text: `${nm(other)} is ${lie ? 'evil' : 'good'}.`, k: 'is', players: [other], is: lie ? 'evil' : 'good' }]) as Said[] });
		}
		case 'washerwoman': return first ? goodPair('townsfolk') : null;
		case 'librarian': return !first ? null : r() < 0.3 ? make('none') : goodPair('outsider');
		case 'investigator': {
			if (!first || !minions.length || !chars('minion').length) return null;
			const m = one(minions), rest = good.length ? good : others.filter((s) => s !== m);
			return make('pair', { players: two(m, one(rest)), characters: [one(chars('minion'))] });
		}
		case 'chef': return first ? make('number', { value: pairs(E, seen.order) }) : null;
		case 'clockmaker': return first ? make('number', { value: steps(E, D, seen.order) }) : null;
		case 'empath': return make('number', { value: count(E, neighbours(by, seen)) });
		case 'oracle': return first ? null : make('number', { value: count(E, seen.dead) });
		case 'fortune-teller': {
			const pick = shuffled(r() < 0.45 && alive.includes(story.demon) ? [story.demon, one(alive.filter((s) => s !== story.demon).concat(others[0]))] : shuffled(alive).slice(0, 2));
			return pick.length < 2 || pick[0] === pick[1] ? null : make('fortune', { players: pick, yes: pick.includes(story.demon) });
		}
		case 'undertaker': {
			if (seen.executed === null) return null;
			const x = seen.executed, t = has(D, x) ? 'demon' : has(E, x) ? 'minion' : 'townsfolk';
			return make('is', { players: [x], characters: [t === 'townsfolk' ? story.claims.get(x) ?? one(chars(t)) : one(chars(t))] });
		}
		case 'dreamer': {
			if (!alive.length) return null;
			const x = one(alive);
			return make('dream', { players: [x], characters: [story.claims.get(x) ?? one(chars('townsfolk')), one(chars(r() < 0.5 ? 'minion' : 'demon'))] });
		}
		case 'seamstress': {
			if (!first || alive.length < 2) return null;
			const [a, b] = shuffled(alive);
			return make('same', { players: [a, b], yes: has(E, a) === has(E, b) });
		}
		case 'steward': return first && good.length ? make('good', { players: [one(good)] }) : null;
		case 'knight': { const safe = shuffled(others.filter((s) => s !== story.demon)).slice(0, 2); return first && safe.length === 2 ? make('not-demon', { players: safe }) : null; }
		case 'village-idiot': { if (!alive.length) return null; const x = one(alive); return make('side', { players: [x], yes: !has(E, x) }); }
		case 'shugenja': { if (!first) return null; const [cw, back] = ways(E, by, seen.order); return make('way', { yes: cw === back ? r() < 0.5 : cw < back }); }
		case 'bounty-hunter': { const bad = alive.filter((x) => has(E, x)); return bad.length ? make('side', { players: [one(bad)], yes: false }) : null; }
		case 'high-priestess': case 'balloonist': return alive.length ? make('seen', { players: [one(alive)] }) : null;
		case 'noble': {
			if (!first || !story.evil.length || good.length < 2) return null;
			return make('trio', { players: shuffled([one(story.evil), ...shuffled(good).slice(0, 2)]) });
		}
		case 'flowergirl': return first ? null : make('yesno', { yes: count(D, seen.voters) > 0 });
		case 'town-crier': return first ? null : make('yesno', { yes: count(E & ~D, seen.nominators) > 0 });
		case 'grandmother': {
			if (!first || !good.length) return null;
			const x = one(good);
			return make('is', { players: [x], characters: [story.claims.get(x) ?? one(chars('townsfolk'))] });
		}
		case 'chambermaid': {
			if (alive.length < 2) return null;
			return make('woke', { players: shuffled(alive).slice(0, 2), value: Math.floor(r() * 3) });
		}
		case 'general': return make('winning', { value: one([1, 0, -1, -1]) });
		case 'king': { const c = shuffled([...story.claims]).find(([s]) => alive.includes(s)); return seen.dead.length < alive.length + 1 || !c ? null : make('roles', { characters: [c[1]] }); }
		case 'mathematician': return make('number', { value: r() < 0.6 ? 0 : 1 });
		default: return null;
	}
}
