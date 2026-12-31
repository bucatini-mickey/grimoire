/**
 * tap.ts - what a real player can say to a made-up one: short sentences made by tapping, so that both understand them.
 *
 * A sentence is a kind and what fills its gaps: a player, a character, or what an ability taught (a clue, by its form).
 * What comes from a phone is checked here before a mind hears it.
 */
import type { CharacterId, SeatId } from '../core/index.ts';
import type { ClueKind } from './clue.ts';

export interface TapClue { role: CharacterId; players: SeatId[]; characters: CharacterId[]; value?: number; yes?: boolean; none?: boolean }
export type Tap =
	| { k: 'ask' } | { k: 'learnt' } | { k: 'whom' } | { k: 'of'; who: SeatId }
	| { k: 'claim'; role: CharacterId } | { k: 'suspect'; who: SeatId } | { k: 'trust'; who: SeatId } | { k: 'plan'; who: SeatId }
	| { k: 'rumour'; who: SeatId; role: CharacterId } | ({ k: 'clue' } & TapClue);

/** What a clue of each character is made of: so many players, characters of these teams, and a number or a yes. */
export interface Form { kind: ClueKind; players: number; of?: string[]; characters?: number; upTo?: number; from?: number; yes?: [string, string]; none?: string; once?: boolean; ask: string;
	/** What each number stands for, from the lowest. */
	words?: string[] }
const GOOD = ['townsfolk', 'outsider'], ANY = [...GOOD, 'minion', 'demon'];
export const FORMS: Record<CharacterId, Form> = {
	washerwoman: { kind: 'pair', players: 2, of: ['townsfolk'], once: true, ask: 'One of which two?' },
	librarian: { kind: 'pair', players: 2, of: ['outsider'], once: true, none: 'There are no Outsiders', ask: 'One of which two?' },
	investigator: { kind: 'pair', players: 2, of: ['minion'], once: true, ask: 'One of which two?' },
	chef: { kind: 'number', players: 0, upTo: 3, once: true, ask: 'How many pairs of evil neighbours?' },
	empath: { kind: 'number', players: 0, upTo: 2, ask: 'How many evil neighbours?' },
	clockmaker: { kind: 'number', players: 0, from: 1, upTo: 7, once: true, ask: 'How many steps from Demon to Minion?' },
	oracle: { kind: 'number', players: 0, upTo: 4, ask: 'How many of the dead are evil?' },
	'fortune-teller': { kind: 'fortune', players: 2, yes: ['Yes', 'No'], ask: 'Which two did you ask about?' },
	undertaker: { kind: 'is', players: 1, of: ANY, ask: 'Who was executed?' },
	ravenkeeper: { kind: 'is', players: 1, of: ANY, ask: 'Whom did you choose?' },
	grandmother: { kind: 'is', players: 1, of: GOOD, once: true, ask: 'Who is your grandchild?' },
	dreamer: { kind: 'dream', players: 1, of: ANY, characters: 2, ask: 'Whom did you choose?' },
	seamstress: { kind: 'same', players: 2, yes: ['The same side', 'Different sides'], once: true, ask: 'Which two did you ask about?' },
	steward: { kind: 'good', players: 1, once: true, ask: 'Who is good?' },
	knight: { kind: 'not-demon', players: 2, once: true, ask: 'Which two are not the Demon?' },
	shugenja: { kind: 'way', players: 0, yes: ['Clockwise', 'Anticlockwise'], once: true, ask: 'The nearest evil player sits:' },
	general: { kind: 'winning', players: 0, from: -1, upTo: 1, words: ['Evil', 'Neither', 'Good'], ask: 'Who was winning?' },
	king: { kind: 'roles', players: 0, of: ANY, ask: 'Who is alive?' },
	'bounty-hunter': { kind: 'side', players: 1, yes: ['Good', 'Evil'], ask: 'Who is evil?' },
	'village-idiot': { kind: 'side', players: 1, yes: ['Good', 'Evil'], ask: 'Whom did you choose?' },
	'high-priestess': { kind: 'seen', players: 1, ask: 'Whom should you talk to?' },
	balloonist: { kind: 'seen', players: 1, ask: 'Whom were you shown?' },
	choirboy: { kind: 'one-demon', players: 1, once: true, ask: 'Who is the Demon?' },
	noble: { kind: 'trio', players: 3, once: true, ask: 'Which three were you shown?' },
	flowergirl: { kind: 'yesno', players: 0, yes: ['The Demon voted', 'It did not'], ask: 'Yesterday:' },
	'town-crier': { kind: 'yesno', players: 0, yes: ['A Minion nominated', 'None did'], ask: 'Yesterday:' }
};
const charsWanted = (f: Form) => (f.of ? f.characters ?? 1 : 0);
/** What a sentence still wants before it can be said, in the order it is asked for. */
export type Want = { k: 'player'; label: string } | { k: 'role'; label: string; of: string[] } | { k: 'number'; label: string; from: number; upTo: number; words?: string[] } | { k: 'yes'; label: string; words: [string, string] };
export interface Draft { k: Tap['k']; role?: CharacterId; players: SeatId[]; characters: CharacterId[]; value?: number; yes?: boolean; none?: boolean }
export function wants(d: Draft): Want | null {
	switch (d.k) {
		case 'ask': case 'learnt': case 'whom': return null;
		case 'claim': return d.role ? null : { k: 'role', label: 'I am the\u2026', of: ANY };
		case 'of': return d.players.length ? null : { k: 'player', label: 'What do you make of\u2026' };
		case 'suspect': return d.players.length ? null : { k: 'player', label: 'I suspect\u2026' };
		case 'trust': return d.players.length ? null : { k: 'player', label: 'I trust\u2026' };
		case 'plan': return d.players.length ? null : { k: 'player', label: 'Vote with me against\u2026' };
		case 'rumour': return !d.players.length ? { k: 'player', label: 'Who said it?' } : d.role ? null : { k: 'role', label: 'They say they are the\u2026', of: ANY };
		case 'clue': {
			if (!d.role) return { k: 'role', label: 'As the\u2026', of: ['form'] };
			const f = FORMS[d.role];
			if (!f || d.none) return null;
			if (d.players.length < f.players) return { k: 'player', label: d.players.length ? 'And\u2026' : f.ask };
			if (d.characters.length < charsWanted(f)) return { k: 'role', label: d.characters.length ? 'Or the\u2026' : f.kind === 'pair' ? 'One of them is the\u2026' : f.kind === 'roles' ? 'Alive is the\u2026' : f.kind === 'dream' ? 'Either the\u2026' : 'They are the\u2026', of: f.of! };
			if (f.upTo !== undefined && d.value === undefined) return { k: 'number', label: f.ask, from: f.from ?? 0, upTo: f.upTo, ...(f.words ? { words: f.words } : {}) };
			if (f.yes && d.yes === undefined) return { k: 'yes', label: f.players ? 'And the answer?' : f.ask, words: f.yes };
			return null;
		}
	}
}
/** A sentence with nothing left to fill, ready to send. */
export function toTap(d: Draft): Tap {
	if (d.k === 'clue') return { k: 'clue', role: d.role!, players: d.players, characters: d.characters, ...(d.value === undefined ? {} : { value: d.value }), ...(d.yes === undefined ? {} : { yes: d.yes }), ...(d.none ? { none: true } : {}) };
	return { k: d.k, ...(d.players.length ? { who: d.players[0] } : {}), ...(d.role ? { role: d.role } : {}) } as Tap;
}

/** What a phone sent, if it makes a sentence; else null. */
export function cleanTap(x: unknown, seats: SeatId[], sheet: { id: CharacterId; team: string }[]): Tap | null {
	if (!x || typeof x !== 'object') return null;
	const o = x as Record<string, unknown>, seat = (v: unknown): v is SeatId => typeof v === 'number' && seats.includes(v), role = (v: unknown): v is CharacterId => typeof v === 'string' && sheet.some((c) => c.id === v);
	switch (o.k) {
		case 'ask': case 'learnt': case 'whom': return { k: o.k };
		case 'of': case 'suspect': case 'trust': case 'plan': return seat(o.who) ? { k: o.k, who: o.who } : null;
		case 'claim': return role(o.role) ? { k: 'claim', role: o.role } : null;
		case 'rumour': return seat(o.who) && role(o.role) ? { k: 'rumour', who: o.who, role: o.role } : null;
		case 'clue': {
			if (!role(o.role) || !Object.hasOwn(FORMS, o.role) || !Array.isArray(o.players) || !Array.isArray(o.characters)) return null;
			const f = FORMS[o.role], c = { k: 'clue' as const, role: o.role };
			if (o.none === true) return f.none ? { ...c, players: [], characters: [], none: true } : null;
			if (o.players.length !== f.players || !o.players.every(seat) || new Set(o.players).size !== f.players) return null;
			if (o.characters.length !== charsWanted(f) || !o.characters.every((id) => role(id) && f.of!.includes(sheet.find((s) => s.id === id)!.team))) return null;
			if (f.upTo !== undefined && !(Number.isInteger(o.value) && (o.value as number) >= (f.from ?? 0) && (o.value as number) <= f.upTo)) return null;
			if (f.yes && typeof o.yes !== 'boolean') return null;
			return { ...c, players: [...o.players] as SeatId[], characters: [...o.characters] as CharacterId[], ...(f.upTo !== undefined ? { value: o.value as number } : {}), ...(f.yes ? { yes: o.yes as boolean } : {}) };
		}
		default: return null;
	}
}
/** What may be said to all of them at once: things told, not questions. */
export const FOR_ALL: Tap['k'][] = ['claim', 'clue', 'suspect', 'trust', 'plan'];
/** One line of talk as a phone is sent it. */
export interface TalkLine { n: number; day: number; by: SeatId; /** One player, or everyone. */ to: SeatId | null; text: string; /** Who they said they are, in saying it; or the few they said they are one of. */ is?: CharacterId; among?: CharacterId[]; /** Something in it is worth writing down. */ tells?: boolean }
