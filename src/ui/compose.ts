/**
 * compose.ts - an answer made by the Storyteller's own hand: what has to be filled in for each ability (players to
 * tap, a character, a number, yes or no), and the answer once it is. Nothing here judges it: that is rules.ts.
 */
import * as G from '../core/index.ts';
import type { CharacterId, GameState, Info, SeatId } from '../core/index.ts';

/** What has been filled in besides the players. */
export interface Draft { value?: number | boolean | 'none'; chars: (CharacterId | undefined)[]; }
export const emptyDraft = (): Draft => ({ chars: [] });

export interface Form {
	/** How many players the Storyteller taps (none where the player waking has chosen them). */
	players: number;
	askPlayers?: string;
	/** A number, or yes or no, or that there is nobody. */
	values?: { ask: string; from: { label: string; value: NonNullable<Draft['value']> }[] };
	/** Each a character to choose, in turn. */
	chars?: { ask: string; from: CharacterId[] }[];
	/** Characters turned on and off, none being an answer too. */
	several?: { ask: string; from: CharacterId[] };
}

export function formOf(state: GameState, kind: string, to: SeatId): Form {
	const script = G.getScript(state.scriptId), ids = (of: (team: G.Team) => boolean) => script.characters.filter((c) => of(c.team)).map((c) => c.id);
	const good = ids((t) => G.teamAlignment(t) === 'good'), evil = ids((t) => G.teamAlignment(t) === 'evil'), all = [...good, ...evil];
	// (Travellers are not on the script, but may be executed, or chosen)
	const withTravellers = [...new Set([...all, ...state.seats.filter((x) => x.traveller).map((x) => x.character)])];
	const numbers = (ask: string, from: number, last: number) => ({ players: 0, values: { ask, from: Array.from({ length: Math.max(1, last - from + 1) }, (_, i) => ({ label: String(from + i), value: from + i })) } });
	const either = (ask: string, yes = 'Yes', no = 'No') => ({ players: 0, values: { ask, from: [{ label: yes, value: true }, { label: no, value: false }] } });
	const n = state.order.length;
	switch (kind) {
		case 'chef': return numbers('How many pairs of evil neighbours?', 0, Math.max(1, state.seats.filter((s) => s.alignment === 'evil').length));
		case 'empath': return numbers('How many of their living neighbours are evil?', 0, 2);
		case 'clockmaker': return numbers('How many steps from the Demon to the nearest Minion?', 1, Math.max(1, Math.floor(n / 2)));
		case 'oracle': return numbers('How many dead players are evil?', 0, Math.max(1, state.seats.filter((s) => !s.alive).length));
		case 'juggler': return numbers('How many guesses were right?', 0, 5);
		case 'mathematician': return numbers('How many abilities went wrong?', 0, Math.min(6, n));
		case 'chambermaid': return numbers('How many of the two woke tonight for their own ability?', 0, 2);
		case 'fortune-teller': return either('Is either of them the Demon?');
		case 'flowergirl': return either('Did the Demon vote today?');
		case 'town-crier': return either('Did a Minion nominate today?');
		case 'seamstress': return either('Are they on the same team?', 'Same team', 'Different teams');
		case 'steward': return { players: 1, askPlayers: 'Tap a good player' };
		case 'high-priestess': return { players: 1, askPlayers: 'Tap the player they should talk to' };
		case 'balloonist': return { players: 1, askPlayers: 'Tap a player of another kind than last night\u2019s' };
		case 'knight': return { players: 2, askPlayers: 'Tap two players' };
		case 'village-idiot': return either('Are they good or evil?', 'Good', 'Evil');
		case 'shugenja': return either('Which way is the nearest evil player?', 'Clockwise', 'Anticlockwise');
		case 'noble': return { players: 3, askPlayers: 'Tap three players' };
		case 'sage': return { players: 2, askPlayers: 'Tap two players' };
		case 'grandmother': return { players: 1, askPlayers: 'Tap the grandchild', chars: [{ ask: 'They are the...', from: good }] };
		case 'bounty-hunter': return { players: 1, askPlayers: 'Tap an evil player' };
		case 'cult-leader': return either('Which side are they on now? That of a living neighbour.', 'Good', 'Evil');
		case 'pixie': return { players: 0, chars: [{ ask: 'A Townsfolk in play: the...', from: ids((t) => t === 'townsfolk') }] };
		case 'king': return { players: 0, chars: [{ ask: 'One of the living is the...', from: all }] };
		case 'general': return { players: 0, values: { ask: 'Who is winning?', from: [{ label: 'Good', value: 1 }, { label: 'Neither', value: 0 }, { label: 'Evil', value: -1 }] } };
		case 'undertaker': return { players: 0, chars: [{ ask: 'The one executed was the...', from: withTravellers }] };
		case 'ravenkeeper': return { players: 0, chars: [{ ask: 'They are the...', from: withTravellers }] };
		case 'dreamer': return { players: 0, chars: [{ ask: 'One good character', from: good }, { ask: 'One evil character', from: evil }] };
		case 'godfather': case 'godfather-info': return { players: 0, several: { ask: 'Tap the Outsiders to show, or none', from: ids((t) => t === 'outsider') } };
	}
	const team = G.PAIR_ROLE_TEAM[kind];
	if (team) return {
		players: 2, askPlayers: 'Tap two players', chars: [{ ask: `One of them is the...`, from: ids((t) => t === team) }],
		...(kind === 'librarian' ? { values: { ask: 'Or:', from: [{ label: 'There are no Outsiders', value: 'none' as const }] } } : {})
	};
	if (kind === 'amnesiac') {
		const rule = G.riddleOf(state, to)?.rule, n = rule ? G.ruleChooses(rule) : 0;
		return { players: n, askPlayers: n === 1 ? 'Tap the player they choose' : `Tap the ${n} they choose` };
	}
	return { players: 0 };
}

/** The answer, once all of it is filled in. `players` are those tapped, or those the one waking chose. */
export function made(kind: string, players: SeatId[], d: Draft): Info | null {
	const [a, b, c] = players, [x, y] = d.chars, num = typeof d.value === 'number' ? d.value : undefined, yes = typeof d.value === 'boolean' ? d.value : undefined;
	switch (kind) {
		case 'fortune-teller': return b !== undefined && yes !== undefined ? { kind: 'fortune', players: [a, b], yes } : null;
		case 'seamstress': return b !== undefined && yes !== undefined ? { kind: 'same', players: [a, b], yes } : null;
		case 'flowergirl': case 'town-crier': return yes !== undefined ? { kind: 'yesno', yes } : null;
		case 'chambermaid': return b !== undefined && num !== undefined ? { kind: 'woke', players: [a, b], value: num } : null;
		case 'noble': return c !== undefined ? G.trio(a, b, c) : null;
		case 'cult-leader': return yes !== undefined && a !== undefined ? { kind: 'side', player: a, good: yes } : null;
		case 'bounty-hunter': case 'choirboy': case 'steward': case 'high-priestess': case 'balloonist': return a !== undefined ? { kind: 'seen', player: a } : null;
		case 'village-idiot': return a !== undefined && yes !== undefined ? { kind: 'side', player: a, good: yes } : null;
		case 'shugenja': return yes !== undefined ? { kind: 'way', clockwise: yes } : null;
		case 'knight': case 'sage': return b !== undefined ? { kind: 'players', players: [a, b] } : null;
		case 'grandmother': case 'ravenkeeper': return a !== undefined && x ? { kind: 'reveal', player: a, character: x } : null;
		case 'general': return num !== undefined ? { kind: 'winning', side: num > 0 ? 'good' : num < 0 ? 'evil' : 'neither' } : null;
		case 'pixie': case 'king': case 'undertaker': return x ? { kind: 'character', character: x } : null;
		case 'dreamer': return a !== undefined && x && y ? { kind: 'dream', player: a, characters: [x, y] } : null;
		case 'godfather': case 'godfather-info': return { kind: 'characters', characters: d.chars.filter((q): q is CharacterId => !!q) };
	}
	if (kind in G.PAIR_ROLE_TEAM) return d.value === 'none' ? { kind: 'none' } : b !== undefined && x ? { kind: 'pair', players: [a, b], character: x } : null;
	return num !== undefined ? { kind: 'number', value: num } : null;
}
