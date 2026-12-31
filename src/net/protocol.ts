/**
 * protocol.ts - the messages between the Storyteller's phone (the host) and
 * the players' phones. The host runs the game; a player's phone only shows
 * what it is sent (see views.ts) and sends back what the player chose.
 */
import type { Tap, TalkLine } from '../bots/tap.ts';
import type { SeatId } from '../core/index.ts';
import type { CharacterCard, LogEntry, PublicView, SheetEntry, Wake } from './views.ts';
import type { VillageDown, VillageUp } from '../town/village.ts';
import type { Notebook } from './notebook.ts';
import type { Power, PowerUse, Told } from '../teller/aloud.ts';
import type { Page } from '../ui/wakepages.ts';

export interface Announcement {
	title: string;
	lines: string[];
	/** Words lettered large in the textura (a name that died, the winning team), each in its ink. */
	big?: { text: string; ink: number }[];
}

/** A running clock, so phones can count down without a message every second. */
export interface ClockView {
	label: string;
	remainingMs: number;
	running: boolean;
	/** Host's wall clock when this was sent; phones count from when they receive it. */
	sentAt: number;
	/** How long the clock was set for. */
	totalMs?: number;
}

/** A nomination under way, as the players' phones need it: whose hands are up, where the count is. */
/** Among the picks of a yes-or-no page: the no. (Never sent: to the Storyteller it is choosing nobody.) */
export const NO: SeatId = -1;
/** Nominated where a player might be: the Storyteller, on trial. */
export const STORYTELLER: SeatId = -1;
/** What was picked, as it is sent. */
export const picked = (picks: readonly SeatId[]): SeatId[] => picks.filter((x) => x !== NO);

export interface VoteView {
	nominator: SeatId;
	nominee: SeatId;
	/** The count has begun (after the accusation and defence). */
	voting: boolean;
	/** The nominee first, then clockwise. */
	order: SeatId[];
	/** Whose hand the count is at now (null: done). */
	at: SeatId | null;
	/** Hands the count has taken. */
	counted: SeatId[];
	/** Hands raised on phones. */
	raised: SeatId[];
	/** The clock's hand is on its way to `at`, and takes this long about it (null: it stands, and the Storyteller counts). */
	legMs?: number | null;
	/** Everyone's eyes are closed: `raised` and `counted` say nothing but one's own hand. */
	hush?: boolean;
	/** Dead, and the one vote is given already (said to them alone, while nobody may know). */
	spent?: boolean;
}
/** The vote as this seat may know it: with everyone's eyes closed, their own hand alone. */
export function voteFor(v: VoteView | null, seat: SeatId, hush: boolean, spent: boolean): VoteView | null {
	if (!v || !hush) return v;
	const mine = (list: SeatId[]) => list.filter((x) => x === seat);
	return { ...v, raised: mine(v.raised), counted: mine(v.counted), hush: true, ...(spent ? { spent: true } : {}) };
}

export type HostMsg =
	/** On joining: the room, the seats to choose from, and the seat already held, if any. */
	| { t: 'welcome'; room: string; seats: { id: SeatId; name: string; taken: boolean }[]; you: SeatId | null; /** Which game this is (none yet: absent). The room outlasts its games; what a player wrote in it does not. */ game?: string }
	/** To the owner's own seat, in its frame: open the page of sounds. */
	| { t: 'sounds' }
	| { t: 'public'; view: PublicView; clock: ClockView | null }
	/** Your own character (null until the characters are dealt). */
	| { t: 'card'; card: CharacterCard | null }
	/**
	 * Wake up: these are your pages. `send` marks this sending: a new one each time the Storyteller sends, the same
	 * one when the pages go again to a phone that dropped and came back.
	 */
	| { t: 'wake'; wake: Wake; send?: string }
	/** The Storyteller has withdrawn the wake (skipped, or done in person). */
	| { t: 'sleep' }
	| { t: 'announce'; items: Announcement[] }
	/**
	 * The bell: a call to meet, or a clock run out. The phone tolls once (if its owner has not muted it) and buzzes.
	 * A `hold` bell stays on the screen with its words until the player has heard it or the Storyteller dismisses it
	 * (`bell-off`, with the same `id`); one that is not held is only the sound.
	 */
	| { t: 'bell'; id: number; text: string; hold: boolean; sound?: boolean; buzz?: boolean; times?: number; loud?: boolean }
	| { t: 'bell-off'; id: number }
	| { t: 'denied'; reason: string }
	/** A nomination or vote under way, or none. */
	| { t: 'vote'; vote: VoteView | null }
	/** A word for the player (their nomination was sent, or why it could not be). */
	| { t: 'note'; text: string }
	/** Mode 2 inside the game: the village (see src/town/village.ts). */
	| { t: 'village'; m: VillageDown }
	/** The script's characters (views.ts scriptSheet), for the player's menu. */
	| { t: 'script'; chars: SheetEntry[] }
	/** What this player has been told so far (only with the Storyteller's "keep a log" set). */
	| { t: 'log'; entries: LogEntry[] | null }
	/** The made-up players at this table (none: an empty list), and what this seat has heard of them (bots/table.ts). */
	| { t: 'talk'; bots: SeatId[]; lines: TalkLine[] }
	/**
	 * A bot is telling the story (teller/teller.ts): what it is waiting to be told it may do (`ask`: null, nothing), who has
	 * said so of how many, and whether this player may claim to be the Slayer just now.
	 */
	| { t: 'teller'; ask: string | null; said: boolean; ready: number; of: number; slay: boolean; goblin?: boolean; damsel?: boolean; /** Abilities they may use now, theirs or pretended (teller/aloud.ts); and what they have been told by one. */ powers?: Power[]; heard?: string[] }
	/** For this player alone, by day: what they are told (teller/aloud.ts). */
	| { t: 'told'; told: Told }
	/** The Storyteller began a new game in a new room: follow them there. */
	| { t: 'moved'; room: string }
	/**
	 * Who is in the room so far, in seating order; `you` is this phone's place in it; `peers`, whom it may talk with. `going`: a
	 * game is being played that this phone has no seat in. `away`: the lobby is open while its Storyteller is elsewhere:
	 * a game that was going waits for them (`game`), or there is none (`none`). `looks`: what each is wearing, by their place.
	 */
	| { t: 'lobby'; names: string[]; you: number | null; peers?: string[]; going?: boolean; away?: 'game' | 'none'; looks?: (object | null)[] }
	/** What has been typed in the lobby (hall.ts): only to those who are not playing just now. */
	| { t: 'words'; words: { n: number; by: string; text: string }[] };

export type PlayerMsg =
	/**
	 * First words, with an id kept on the phone so a reconnect finds its seat again; `wake` is the id of the wake
	 * whose pages the phone still has open.
	 */
	| { t: 'hello'; clientId: string; name?: string; wake?: string; look?: object }
	/** I have changed what I wear, while I wait. */
	| { t: 'look'; look: object }
	| { t: 'claim'; seat: SeatId }
	| { t: 'leave-seat' }
	/** Something typed to everyone in the lobby. */
	| { t: 'words'; text: string }
	/** I am leaving the lobby. */
	| { t: 'bye' }
	/** The players chosen on a wake's pick page (or the character, where one is chosen). */
	| { t: 'answer'; wakeId: string; picks: SeatId[]; character?: string }
	/** Finished reading a wake. */
	| { t: 'done'; wakeId: string }
	/**
	 * The village at night: where my wake's pages are, so the Storyteller can see the same (stview.ts): the page, the
	 * sending it is drawn from, who is ticked, and whether that is confirmed. Sent on every change and after a reconnect.
	 */
	| { t: 'turn'; wakeId: string; send: string; page: Page; picks: SeatId[]; made: boolean }
	/** I nominate this player (the Storyteller accepts it). */
	| { t: 'nominate'; nominee: SeatId }
	/** My hand is up (or down) for the vote. */
	| { t: 'hand'; up: boolean }
	/**
	 * My notebook, as I have written it (notebook.ts): sent to the Storyteller to keep in the log, and to nobody else.
	 * Nothing in it is filled in by the game.
	 */
	| { t: 'notes'; notes: Notebook }
	/** I would like a word with the Storyteller, perhaps about this player (the private word; they decide what to tell me). */
	| { t: 'chat'; about?: SeatId }
	/** Something said to a made-up player, or to all of them (bots/tap.ts). */
	| { t: 'tap'; to: SeatId | null; say: Tap }
	/** To the Storyteller bot: go on; and, I am the Slayer and I choose them. */
	| { t: 'ready'; yes: boolean }
	| { t: 'slay'; target: SeatId }
	/** To the Storyteller bot: I am nominated, and I say I am the Goblin; and, my public guess at the Damsel. */
	| { t: 'goblin' }
	| { t: 'damsel'; target: SeatId }
	/** To the Storyteller bot: I use an ability by day, aloud or in private. */
	| { t: 'power'; use: PowerUse }
	| { t: 'village'; m: VillageUp };
