/**
 * main.ts - the Storyteller's grimoire, in-person mode.
 *
 * One device, held by the Storyteller. Players talk, nominate and vote out
 * loud. The Storyteller records it here and the engine keeps the rules.
 *
 * At night the app says who to wake next. The Storyteller opens that
 * player's profile, enters whoever the player points at, picks what to tell
 * them (with suggestions leaning neutral, good or evil), and can turn the
 * phone round to show them a card.
 *
 * By day it runs the clock: discussion, then a nomination phase whose timer
 * stops for each nomination's accusation, defence and clockwise vote.
 *
 * What is saved: the game's event log (the truth), plus the clocks and the
 * setup draft (conveniences). Everything else here is passing screen state.
 */
import * as G from '../core/index.ts';
import { handKey } from './votehand.ts';
import { FAVOURITES } from '../core/scripts/favourites.ts';
import { room } from './view.ts';
import { groundOf } from './backdrop.ts';
import { takes } from './wakeflow.ts';
import type { Candidate, CharacterId, Command, GameEvent, GameState, Info, SeatId, Script, Lean } from '../core/index.ts';
import { leafBreak, bigRing, screenRows, twoLeaves, personInk, seatInk, arrowBox, bookInks, chipsRow, coverRow, entryRow, footButtons, portraitOf, scriptLogo, illuminatedRow, tickGrid, miniature, portraitRows, hasPortrait, nameLines, namePlate, namePlates, navRow, pixelsRow, seatingRow, youMark, tabStrip, choiceRows, choiceGap, headingGap, headingRow, mainRubric } from './ascii.ts';
import { CREDITS, HINTS_SOBER, HOW_TO_PLAY, INTERACTIONS, TIPS, findCharacters } from '../core/codex.ts';
import { WATCH } from '../core/watch.ts';
import { EXPERIMENTAL } from '../core/scripts/experimental.ts';
import type { CodexPage } from '../core/codex.ts';
import { THEMES, bookKey, themeOf } from './theme.ts';
import type { Theme } from './theme.ts';
import { LobbyVoice } from '../town/lobbyvoice.ts';
import type { Tab as TabSpec } from './ascii.ts';
import { roleEntry, COLS, INNER, Canvas, letteredRow, shade, titleRow, blank, blockRow, boxRow, btn, buttonBlock, buttonRows, center, endPanel, field, frameBottom, frameTop, listRow, paint, paneled, pad, redraw, row, rubric, rule, segWidth, setDynamic, setExtra, setPalette, txt, wrap } from './ascii.ts';
import { as } from './ascii.ts';
import type { Button, CircleSeat, Row, Seg, Tone } from './ascii.ts';
import { copyText, tell } from './tell.ts';
import { ownBack, setAddress, wireBack } from './back.ts';
import { onLift, pageTurned } from './onetap.ts';
import { beside, hidePage, paragraph, readable, showPage, tickPage } from './page.ts';
import * as T from './timer.ts';
import * as V from '../net/views.ts';
import * as SV from '../net/stview.ts';
import { stScreenLines, stScreenRows } from './stscreen.ts';
import { voiceKey } from './cardvoice.ts';
import type { CardVoice } from './cardvoice.ts';
import * as H from '../net/history.ts';
import { toKeep, toRestore, type Held, type NightKept, type SentPages } from '../net/nightheld.ts';
import * as NB from '../net/notebook.ts';
import { announce } from '../net/announce.ts';
import { stageAnnouncement, staging } from '../town/scene.ts';
import { theTerm } from './ascii.ts';
import { hostRoom, newRoomCode, trouble, withCompany } from '../net/link.ts';
import type { HostLink, LinkStatus } from '../net/link.ts';
import { picked, voteFor } from '../net/protocol.ts';
import type { Announcement, ClockView, HostMsg, PlayerMsg, VoteView } from '../net/protocol.ts';
import { startPlayer } from './player.ts';
import { Table, gather } from '../bots/table.ts';
import type { TableSave } from '../bots/table.ts';
import { CAST, company, difficulty, folkOf } from '../bots/cast.ts';
import { roomful } from './figure.ts';
import { cleanLook } from '../town/avatar.ts';
import type { Mix } from '../bots/cast.ts';
import { broke, whispers, riotDue, harpyDue, harpyWords, pointed, KIND_WORDS, madToday, madWords, overdue, powersOf, useIt, wakeUp, botUse, type Memo, type PowerUse, type Told } from '../teller/aloud.ts';
import { cleanTap } from '../bots/tap.ts';
import { SCHEMES, SCHEME_KEYS, dealFor, lending, limits, offered, onLoan, rule as botRule, tell as botTells, turn } from '../teller/teller.ts';
import type { Scheme } from '../teller/teller.ts';
import { looksText } from './botlooks.ts';
import { Pace } from '../town/chat.ts';
import { came, gone, lately as hereLately, loadHall, said as saidInHall, saveHall } from '../net/hall.ts';
import { talkRowsOf } from './lobbytalk.ts';
import { OWN_PEER, OwnSeat, nowhere, seatInFrame } from './ownseat.ts';
import { Speaker } from '../bots/speech.ts';
import { MANNER } from '../bots/manner.ts';
import { deskbound } from './keys.ts';
import { Natural } from '../bots/natural.ts';
import type { Hear } from '../bots/speech.ts';
import * as P from './practice.ts';
import { demoGame, isDemo } from './demo.ts';

import { INKS, startVillage, villageForGame } from '../town/village.ts';
import { createRecording } from './recording.ts';
import { lineOf, nightOf, recentNight } from './summary.ts';
import { gamePoster, nightPoster, savePicture } from './poster.ts';
import type { GameMeta } from '../net/record.ts';
import { newVisit, visitDue, visitLine, visitors, visitRows, type Desk, type Visit } from './visits.ts';
import { emptyDraft as emptyOwn, formOf, made, type Draft as OwnDraft } from './compose.ts';
import type { Extra, StActions, VillageHost } from '../town/village.ts';
import { CARD_COLS, CARD_INNER, big, cardButtons, handBackRows, handOverRows, isDemon, nextPage, note, revealRows, shownRows, wakeRows } from './wakepages.ts';
import { recallRows, startRecall } from './recallflow.ts';
import { SECTION_EMBLEMS, scriptEmblem } from './emblem.ts';
import { showCover } from './cover.ts';
import { fromLibrary, showShelf, toLibrary } from './library.ts';
import { openSheet, scriptOfLink, seatsOfLink, sheetFileName, sheetHtml, sheetLink, showSheet } from './sheet.ts';
import { seatAngle } from './pov.ts';
import { forgetName, keepName, keepTable, otherNames, readNames } from './names.ts';
import { loaded, reload, waiting } from './loading.ts';
import { audio } from '../town/voice.ts';
import { bell, heardFromSeat, mainPhone, sound as hearing, wantsSound } from '../town/sounds.ts';
import { setupFacts } from '../core/share.ts';
import { factRows } from './scriptfacts.ts';
import { heard, heardChanged, keepHeard } from './heard.ts';
import { hearButtons, heardView, soundRows } from './soundpage.ts';
import type { Recall } from './recallflow.ts';
import type { Page } from './wakepages.ts';

// ---- saved data -------------------------------------------------------------

const KEY = 'grimoire.v2';

interface Settings {
	dayMs: number;
	nominationsMs: number;
	accusationMs: number;
	defenceMs: number;
	/** Toll a bell when a clock reaches nothing; off unless asked for. */
	bell?: boolean;
	/** Buzz (this phone and every linked phone) when a clock reaches nothing; on unless turned off. */
	buzz?: boolean;
	/** Shorten the discussion and nominations as players die (timer.ts forTheLiving); off unless asked for. */
	autoClock?: boolean;
	/** The Storyteller counts each hand themselves; else the clock's hand goes round and takes the votes from the phones. */
	countByHand?: boolean;
	/** Keep, for each player, what they are shown at night, for them to read back on their phone. */
	infoLog?: boolean;
	/** The clocks for nominations were made shorter: this phone has been moved on to them. */
	shorter?: boolean;
}

const DEFAULT_SETTINGS: Settings = { dayMs: 5 * 60_000, nominationsMs: 20_000, accusationMs: 20_000, defenceMs: 20_000, shorter: true };
/** What they were before: a phone that never changed them is moved on to the new ones, once. */
const WERE = { nominationsMs: 3 * 60_000, accusationMs: 45_000, defenceMs: 45_000 };
function settle(kept: Partial<Settings> | undefined): Settings {
	const s: Settings = { ...DEFAULT_SETTINGS, ...kept, shorter: true };
	if (kept && !kept.shorter) for (const k of ['nominationsMs', 'accusationMs', 'defenceMs'] as const) if (kept[k] === WERE[k]) s[k] = DEFAULT_SETTINGS[k];
	return s;
}

interface Speech {
	stage: 'accusation' | 'defence' | 'vote';
	timer: T.Timer;
}

interface VoteRound {
	order: SeatId[];
	index: number;
	hands: SeatId[];
}

/** The setup being built before it is committed with `assign`. */
interface Draft {
	selected: CharacterId[];
	/** The Demon is Lil' Monsta: nobody's character, and one more Minion. */
	monsta?: boolean;
	placed: (CharacterId | null)[];
	drunkBelieves: CharacterId | null;
	/** The good character the Marionette is told they are. */
	marionetteBelieves?: CharacterId | null;
	/** The Minion whose ability the Alchemist has; the good character whose ability the Boffin's Demon has; what the Hermit is told they are. */
	brew?: CharacterId | null;
	gift?: CharacterId | null;
	hermitBelieves?: CharacterId | null;
	/** The Demon the Lunatic is told they are. */
	lunaticBelieves?: CharacterId | null;
	/** The Evil Twin's good twin. */
	evilTwin?: SeatId | null;
	/** The good player who registers as evil while there is a Lycanthrope. */
	fauxPaw?: SeatId | null;
	/** With a Bounty Hunter: the Townsfolk who is evil. With a Puzzlemaster: who is drunk. */
	evilTownsfolk?: SeatId | null;
	puzzled?: SeatId | null;
	/** With two or three Village Idiots: which is drunk. */
	drunkIdiot?: SeatId | null;
	/** The Fabled announced for this game (the Storm Catcher names a character). */
	fabled?: { id: string; character?: CharacterId }[];
	redHerring: SeatId | null;
	bluffs: CharacterId[];
}

interface Flow {
	dayN: number;
	dayTimer: T.Timer;
	nomTimer: T.Timer;
	speech: Speech | null;
	vote: VoteRound | null;
	draft: Draft | null;
}

/** The Storyteller bot (teller/teller.ts): how much it schemes, and what it has in hand. */
interface Telling {
	scheme: Scheme;
	who: string | null;
	/** The side the owner asked to be dealt (alone with the bots). */
	side?: P.Side;
	paused?: boolean;
	/** What each player has been told so far, by seat. */
	told?: Record<number, Info[]>;
	/** What is on somebody's pages now, to be written down once they have read it. */
	telling?: { step: string; info: Info } | null;
	/** Who has shot as the Slayer. */
	shot?: SeatId[];
	/** The abilities used by day (teller/aloud.ts), what each player was told by them, and the last morning it has seen to. */
	memo?: Memo; heard?: Record<number, string[]>; dawn?: number; judged?: number; /** When the pointing ends. */ boom?: number;
}
interface Saved {
	events: GameEvent[];
	/** Event count before each command, so undo removes one whole command. */
	marks: number[];
	flow: Flow;
	settings: Settings;
	/** Hosting players' phones: the room code and each phone's seat, kept so a reload re-opens the room. */
	net?: { /** How far a person telling the story has been listened for (a word or a phrase among the made-up players). */ ears?: Memo; /** This game's own mark, for the players' notebooks. */ game?: string; room: string; claims: Record<string, SeatId>; village?: boolean; lobby?: { client: string; name: string }[]; /** The practice table: made-up players (src/bots), and no real room. */ practice?: TableSave; /** Made-up players among real ones, in Party. */ company?: TableSave; /** A bot tells the story, and whoever holds this phone plays under this name (null: they only look after it). */ teller?: Telling; /** Nobody else is to come: no room is opened. */ solo?: boolean };
	/** What each player's phone has been shown at night (views.ts logEntry), by seat. */
	log?: Record<number, V.LogEntry[]>;
	/** What each seat was shown on this phone at night, page by page, to show again (net/history.ts). Storyteller-side only; never sent to a phone. */
	history?: H.History;
	/** The Storyteller's own notes on what evil players claim, by seat. Never sent to any phone. */
	bluffNotes?: Record<number, { claim?: CharacterId; text?: string }>;
	/** What each player has written in their notebook and asked of the Storyteller, by seat (notebook.ts). The Storyteller's eyes only. */
	notebooks?: Record<number, NB.StoredNotebook>;
	/** What the Savant, the Artist, the Fisherman and the Amnesiac have been told, and the Amnesiac's ability, by seat (visits.ts). The Storyteller's eyes only. */
	desk?: Record<number, Desk>;
	/** What the Storyteller means to tell them, by seat (plan.ts). */
	plans?: Record<number, G.Plan>;
	/** The night step in hand: the pages out on a player's phone, and a choice of theirs still to be finished (net/nightheld.ts). Neither is lost to a reload. */
	night?: NightKept;
}

/** Whether one player is drunk for good: a Puzzlemaster, or a Hermit or Demon with that ability. */
const puzzles = (d: Draft) => d.selected.includes('puzzlemaster') || d.gift === 'puzzlemaster' || (d.selected.includes('hermit') && G.getScript(state.scriptId).characters.some((c) => c.id === 'puzzlemaster'));
function freshFlow(settings: Settings): Flow {
	return { dayN: 0, dayTimer: T.newTimer(settings.dayMs), nomTimer: T.newTimer(settings.nominationsMs), speech: null, vote: null, draft: null };
}

function load(): Saved {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) {
			const s = JSON.parse(raw) as Saved;
			G.replay(s.events); // throws if the log is unreadable
			const settings = settle(s.settings);
			return { events: s.events, marks: s.marks ?? [], settings, flow: { ...freshFlow(settings), ...s.flow }, net: s.net, log: s.log, history: H.reviveHistory(s.history), notebooks: s.notebooks, bluffNotes: s.bluffNotes, night: s.night, desk: s.desk, plans: s.plans };
		}
	} catch {
		/* fall through to a fresh game */
	}
	return { events: [], marks: [], settings: { ...DEFAULT_SETTINGS }, flow: freshFlow(DEFAULT_SETTINGS) };
}

/** The device's own store, for the names it remembers (a private window may refuse it). */
const namesStore = { getItem: (k: string) => localStorage.getItem(k), setItem: (k: string, v: string) => localStorage.setItem(k, v) };

/** A demo game (#demo=..., demo.ts) is never written to the device. */
let demoOnly = false;

function save() {
	if (demoOnly) return;
	// (a room sees many games: each has a mark of its own, from the seating to the end)
	if (saved.net) { if (!saved.events.length) delete saved.net.game; else saved.net.game ??= Math.random().toString(36).slice(2, 10); }
	try {
		localStorage.setItem(KEY, JSON.stringify(saved));
	} catch {
		/* private mode etc: the game still runs, it just will not survive a reload */
	}
	rec.saved();
}

let saved = load();
let state: GameState = G.replay(saved.events);
const flow = () => saved.flow;

// ---- the record: the game written down on this phone (recording.ts), never sent anywhere ----------

const rec = createRecording({
	state: () => state,
	watched: () => ({ settings: saved.settings, bluffNotes: saved.bluffNotes ?? null, flow: saved.flow }),
	notebooks: () => saved.notebooks ?? null,
	events: () => saved.events,
	room: () => saved.net?.room,
	idle: () => !!(saved.net?.practice || saved.net?.solo)
});
void rec.start();
// (what is waiting goes into storage when the page is put away)
addEventListener('pagehide', () => void rec.flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) void rec.flush(); });

// ---- passing screen state ------------------------------------------------------

type Tab = 'grimoire' | 'talk' | 'log' | 'ties' | 'settings' | 'options' | 'phones';
/** In a village game the grimoire is a drawer over the town; these are its tabs. */
type DrawerTab = Tab | 'actions';
type DayMode = 'none' | 'nominate' | 'slay' | 'damsel' | 'psychopath' | 'bishop';

const ui = {
	tab: 'grimoire' as Tab,
	/** The drawer pulled out over the village (a village game), or null when it is put away. */
	drawer: (state.phase.kind === 'setup' ? 'actions' : null) as DrawerTab | null,
	picks: [] as SeatId[],
	inspect: null as SeatId | null,
	/** A player being moved: the next seat tapped changes places with them. */
	moving: null as SeatId | null,
	/** The day whose bell has been rung (the town is walking to the council). */
	bellRung: -1,
	/** The bell the Storyteller rang that is still up on the players' phones (put away with Dismiss). */
	bellCall: null as { id: number; text: string } | null,
	/** A summary page open: one game (a kept record's id, or '' for the game just played) or the night of games ticked. */
	summary: null as null | { kind: 'game'; id: string } | { kind: 'night' },
	/** The kept games ticked for a night's summary (null: the night just played, by default). */
	nightPicks: null as string[] | null,
	/** Said under the summary's buttons (a picture saved, or why not). */
	summaryNote: '',
	/** Rearranging the circle: taps pick a player and swap them along; the arrows walk them round. */
	rearrange: false,
	/** Put away until asked for: the key to the grimoire's marks, and the rest of tonight's wakings. */
	showKey: false,
	showLater: false,
	/** The night page's character details (ability, poisoned, red herring), folded away unless asked for. */
	showAbout: false,
	/** Choosing a new token for the inspected seat: first the character, then (Drunk) what they believe. */
	retoken: null as null | 'character' | 'believes',
	retokenTo: null as CharacterId | null,
	dayMode: 'none' as DayMode,
	/** The Alsaahir's guess, as it is said. */
	/** What a dead Plague Doctor gives the Storyteller, as it is being chosen. */
	plague: null as null | G.Plague,
	/** Which Minion becomes which, as the Storyteller is saying so (the Engineer). */
	engineered: {} as Record<number, CharacterId>,
	accuse: null as null | { by: SeatId | null; minions: SeatId[]; demons: SeatId[] },
	message: '',
	pending: null as Command | null,
	decision: null as string | null,
	question: '',
	/** The phone in a player's hands, page by page. */
	show: null as Show | null,
	/** "Remind me": the phone in a player's hands to read the pages they were shown again (recallRows). */
	recall: null as Recall | null,
	/** What the Storyteller wrote for a character the app does not model (what they learn), for that step. */
	wakeNote: { step: '', text: '' },
	/** Something the whole room should hear, shown large until dismissed. */
	/** Counting hands in the small, inline view rather than full screen. */
	voteSmall: false,
	/** In a village game the count runs in the bar; the full count only when asked for. */
	voteBig: false,
	/** The Savant helper: which suggestions, and true-and-false or (drunk, poisoned) two truths or two lies. */
	/** The page of a player who has come to be told something (visits.ts). */
	visit: null as Visit | null,
	/** Planning ahead: the list of who will learn something, or one of them. */
	plan: null as null | { seat: SeatId | null },
	/** An answer is being chosen for later; what was in hand for the step now, to be put back after. */
	planning: null as null | { kind: string; to: SeatId; kept: { picks: SeatId[]; info: Info | null; override: boolean } },
	/** Which page: the home page, or the app itself (a grimoire, a hosted game). */
	page: 'app' as 'home' | 'app',
	/** The home page starts as the book's shut cover; a tap opens it to the menu. */
	coverOpen: false,
	/** Which leaf of the opened book: its contents, the Storyteller's leaf, or the players'. */
	leaf: 'front' as 'front' | 'st' | 'lobby' | 'codex' | 'credits',
	/** A second tap to confirm giving the lobby a new code. */
	newCode: false,
	/** Where the codex is open: its index, a page of it, the characters of a script, or one character. */
	codex: { page: 'index' as 'index' | 'how' | 'meet' | 'list' | 'char', script: 'trouble-brewing', char: '', team: 'townsfolk', query: '', view: 'names' as 'names' | 'portraits' },
	/** Second taps that confirm ending a game (home: host anew, play in person, end it). */
	confirm: '' as '' | 'host' | 'grimoire' | 'table' | 'practice' | 'end',
	showQr: false,
	/** A wake sent to a player's phone and not yet finished: kept as sent, to send again if their phone drops. */
	remote: null as null | SentPages,
	/** A player has chosen, or read their pages, and the Storyteller has still to finish that step: its wake id, and whom they chose. */
	held: null as null | Held,
	/**
	 * The village: the pages a player has open, as their phone shows them (stview.ts), until they press Done, the
	 * pages are taken back, the next wake is sent or the night ends. Never saved.
	 */
	shown: null as SV.StView | null,
	/** A woken player's screen opens of itself beside the town, until the Storyteller puts it away. */
	peek: true,
	/** What was just chosen, in words, until the next thing is done. */
	told: '',
	/** The grimoire over the whole of the town, though there is room beside it. */
	large: false,
	/** The Storyteller is looking at them. */
	watching: false,
	/** The table being set, a name a line: the last one this device set (names.ts). */
		names: readNames(namesStore).table.join('\n'),
		/** Tapping a remembered name forgets it. */
		forgetting: false,
		namePage: 0,
		/** "Clear the table" has been tapped once. */
		clearAsk: false,
	/** In a village game: players without a phone, seated after those in the room. */
	extraNames: '',
	/** The start screen's choice: run a game, join one, or walk the village. */
	mode: 'storyteller' as 'storyteller' | 'player' | 'village',
	confirmNew: false,
	seed: Date.now() % 100000,
	/** The practice table being set, and how its pages stand once it is. */
	setting: null as null | P.Setting,
	practice: P.freshPractice(),
	/** What the Storyteller has chosen to tell the woken player. */
	draftInfo: null as Info | null,
	/** The Storyteller insisted on telling a hale player a falsehood. */
	draftOverride: false,
	/** Composing an answer by hand rather than from the suggestions. */
	compose: false,
	/** The page for choosing what the one waking learns is open. */
	telling: false,
	/** What has been filled in of the Storyteller's own answer, besides the players. */
	own: emptyOwn(),
	/** Which suggestions are open, by whom they help (null: whichever suits the game), and whether all of them are. */
	leaning: null as Lean | null,
	allOfThem: false,
	/** The page was opened from the town's bar. */
	tellFromTown: false,
	/** A character the woken player chose (the Gambler's guess, the Courtier's pick). */
	charPick: null as CharacterId | null,
	/** The step whose character is being picked, on a page of its own. */
	which: '',
	/** The Juggler's guesses being made: who, then which character. */
	juggle: null as null | { by: SeatId; player: SeatId | null; guesses: { player: SeatId; character: CharacterId }[] },
	/** A Traveller joining: their name, then character, alignment and seat. */
	/** The first of two the Matron moves. */
	matron: null as SeatId | null,
	travel: null as null | { name: string; character: CharacterId | null; alignment: 'good' | 'evil' | null },
	/** Who called on the Doomsayer. */
	doom: null as SeatId | null,
	/** An exile being decided: who supports it. */
	exile: null as null | { traveller: SeatId; supporters: SeatId[] },
	/** Which page of setting the table: the script and the players' names, then the characters and the seats (the Fabled to one side). */
	setup: 'script' as 'script' | 'players' | 'characters' | 'seats' | 'fabled',
	/**
	 * Showing a character to a player: the words to go over it, whose seat it was opened from (to offer their own, or
	 * to send to their phone), and how far it has got: being picked, held up, or asking for the phone back.
	 */
	showing: null as null | { stage: 'pick' | 'card' | 'back'; seat: SeatId | null; words: string; id: CharacterId | null; send: boolean; /** Words of the Storyteller's own to hold up, in place of a character. */ note?: string },
	/** The Storyteller's notes on bluffs, open: the list (`seat` null), or choosing what one player claims. */
	bluffing: null as null | { seat: SeatId | null; list: boolean },
	/** Reading the book of characters (over whatever page it was opened from). */
	reading: false,
	/** The records page (what is kept of games, to download) is open. */
	records: false,
	sounds: false,
	/** Showing the shareable setup page (settings). */
	sharing: false,
	shareCircle: true,
	/** A script being looked at or shared that is not the one chosen (its id), or ''. */
	lookAt: '',
	/** The clocks, opened from setting the table. */
	clocks: false,
	/** A second tap to confirm starting again (settings). */
	confirmRestart: '' as '' | 'same' | 'new',
	/** The edition for a new game ('custom' to pick characters). */
	scriptId: 'trouble-brewing',
	/** The characters of a custom script being built. */
	customIds: [] as CharacterId[],
	/** The team the custom-script picker is showing. */
	customTeam: 'townsfolk' as G.Team,
	/** The custom script's own page is open (from the script page, or the lobby). */
	customOpen: false,
	/** The custom script's name (kept with it in My scripts). */
	customName: '',
	/** The script page's section ('' its first page), the script opened there, and what it is searching for. */
	scriptView: '' as ScriptView,
	scriptDetail: '',
	scriptQuery: '',
	scriptSize: 'any' as 'any' | 'full' | 'teensy',
	/** Bots to be added by the way: what sort; and the page for choosing them by name, while it is open. */
	botMix: 'mixed' as Mix,
	casting: null as P.Casting | null,
	scriptLevel: 'any' as 'any' | G.LibraryEntry['level'],
	/** The script finder: how many are coming (null: as many as are down to play), how much they have played, and all it found. */
	find: { players: null as number | null, table: 'new' as G.Table, more: false },
	scriptFrom: 'all' as 'all' | 'official' | 'popular' | 'mine',
	/** A second tap deletes one of My scripts. */
	confirmDelete: '',
	/** The custom page's searches: a script to start from, and characters. */
	templateQuery: '',
	charQuery: '',
	/** The custom script was just saved to My scripts. */
	customSaved: false,
	/** The lobby's script page is open. */
	scriptsOpen: false,
	nonstandard: false,
	/** The player picked up on the circle the table is set by (their place in the order), or -1. */
	seatPick: -1
};

function clearPicks() {
	ui.picks = [];
	ui.inspect = null;
	ui.retoken = null;
	ui.draftInfo = null;
	ui.draftOverride = false;
	ui.own = emptyOwn();
	ui.leaning = null;
	ui.allOfThem = false;
	ui.charPick = null;
	ui.which = '';
	ui.telling = false;
	ui.visit = null;
	ui.plan = null;
	ui.planning = null;
	ui.seatPick = -1;
}

/** Run a command. On refusal, show why; if it needs a decision, remember it. */
function act(cmd: Command): boolean {
	return actAll([cmd]);
}

/** Run several commands as one step: all or nothing, undone together. */
function actAll(cmds: Command[]): boolean {
	const r = G.performAll(state, cmds);
	rec.cmd(cmds, r.ok ? { ok: true, events: r.events } : { ok: false, error: r.error, decision: r.decision });
	if (!r.ok) {
		ui.message = r.decision ? '' : r.error;
		ui.question = r.decision ? r.error : '';
		ui.decision = r.decision ?? null;
		ui.pending = r.decision ? cmds[cmds.length - 1] : null;
		if (r.decision) { ui.picks = []; ui.plague = null; }
		render();
		return false;
	}
	// A table set (however it was named): kept for next time.
	for (const c of cmds) if (c.type === 'create' && !demoOnly && !saved.net?.practice && !saved.net?.solo) { keepTable(namesStore, c.names.filter((n) => !isBot(n))); seatCompanyAt(c.names); ui.names = c.names.join('\n'); }
	saved.marks.push(saved.events.length);
	saved.events.push(...r.events);
	const before = state;
	// (dealt afresh, after stepping back to the setup: nothing said or planned for the last deal is meant for this one)
	if (cmds.some((c) => c.type === 'assign')) { delete saved.desk; delete saved.plans; }
	// (a plan carried out, or passed over, is done with; whom to help, and the note, stand)
	const was = cmds.some((c) => c.type === 'tell') && before.phase.kind === 'night' ? G.nextStep(before)?.seat : null;
	if (was != null && saved.plans?.[was]) { delete saved.plans[was].info; if (!saved.plans[was].lean && !saved.plans[was].note) delete saved.plans[was]; }
	state = r.state;
	const news = announce(before, r.events, r.state, seatInk);
	// (shown to the table on this phone; linked phones are sent the same, and that is written when it is sent)
	if (news) rec.add('out', { to: { name: 'table', seat: null, device: null }, via: 'storyteller-phone', msg: { t: 'announce', items: news } });
	// (whoever tells the story reads it out from this: it stays until they put it away. A bot's own player sees it on their pages.)
	if (news && !telling()?.who) stageAnnouncement(news, (n) => theTerm()?.palette[n], { stay: !telling() });
	ui.remote = null;
	if (news) toPlayers({ t: 'announce', items: news });
	ui.message = '';
	ui.pending = null;
	ui.decision = null;
	ui.question = '';
	ui.dayMode = 'none';
	ui.compose = false;
	clearPicks();
	syncFlow();
	// (a choice made on a player's own phone, or pointed out, is told to the Storyteller in words)
	const chose = r.events.filter((e) => e.type === 'chose' && e.targets.length).map(describe).join(' ');
	ui.told = chose;
	if (chose && !villageGame()) ui.message = chose;
	save();
	render();
	return true;
}

function undo() {
	const mark = saved.marks.pop();
	if (mark === undefined) return;
	rec.add('sys', { ev: 'undo' });
	// (away from the circle there is nothing on the page to show it; what it was is not said, for the slip outlasts the page)
	if (ui.tab !== 'grimoire' || (ui.drawer && ui.drawer !== 'grimoire' && ui.drawer !== 'actions')) tell('The last step is undone.');
	saved.events = saved.events.slice(0, mark);
	state = G.replay(saved.events);
	// (what was shown on a night that is now undone, or before a deal that may be redone, is not kept)
	H.forgetAfter((saved.history ??= {}), state.phase.kind === 'over' ? Infinity : state.phase.kind === 'setup' ? 0 : state.phase.n);
	ui.message = 'Undone.';
	ui.pending = null;
	ui.decision = null;
	ui.question = '';
	ui.show = null;
	ui.recall = null;
	ui.held = null;
	clearPicks();
	syncFlow();
	save();
	render();
}

function newGame() {
	// (a practice table is laid afresh, with new company)
	if (saved.net?.practice || saved.net?.solo) { endSaved(); return go('#practice'); }
	rec.add('sys', { ev: 'new-game' });
	void rec.close();
	told.clear();
	saved = { events: [], marks: [], settings: saved.settings, flow: freshFlow(saved.settings), net: saved.net ? { room: saved.net.room, claims: {}, village: saved.net.village, lobby: saved.net.lobby } : undefined };
	state = G.replay([]);
	chatAsks = [];
	save();
	ui.confirmNew = false;
	ui.bellCall = null;
	ui.recall = null; // (no game's pages are carried into the next)
	ui.held = null;
	ui.message = '';
	ui.tab = 'grimoire';
	if (saved.net?.village) ui.mode = 'village';
	clearPicks();
	render();
	for (const peer of phones.keys()) welcome(peer);
}
/** The seats are named: every phone in the lobby has the seat of its own name. */
function seatLobby() {
	if (!saved.net) return;
	const held = Object.values(saved.net.claims);
	for (const e of lobby()) {
		const seat = state.order.find((id) => state.seats[id].name.toLowerCase() === e.name.toLowerCase());
		if (seat !== undefined && !e.client.startsWith('local:') && saved.net.claims[e.client] === undefined && !held.includes(seat)) { saved.net.claims[e.client] = seat; held.push(seat); }
	}
	save();
	for (const peer of phones.keys()) welcome(peer);
}

/** Keep the clocks in step with the game: a new day, a nomination opening or closing. */
function syncFlow() {
	const f = flow();
	const now = Date.now();
	const st = saved.settings;
	if (state.phase.kind === 'day') {
		if (f.dayN !== state.phase.n) {
			f.dayN = state.phase.n;
			const fit = (ms: number) => (st.autoClock ? T.forTheLiving(ms, G.living(state).length, state.seats.length) : ms);
			// (the talk begins with the day)
			f.dayTimer = T.start(T.newTimer(fit(st.dayMs)), now);
			f.nomTimer = T.newTimer(fit(st.nominationsMs));
			f.speech = null;
			f.vote = null;
		}
		const nom = openNomination();
		if (nom && !f.speech) {
			f.speech = { stage: 'accusation', timer: T.start(T.newTimer(st.accusationMs), now) };
			f.nomTimer = T.pause(f.nomTimer, now);
		}
		if (!nom) {
			f.speech = null;
			f.vote = null;
		}
	} else {
		f.speech = null;
		f.vote = null;
		// (a call to meet is for the day: the night puts it away)
		if (ui.bellCall) { toPlayers({ t: 'bell-off', id: ui.bellCall.id }); ui.bellCall = null; }
	}
	if (state.phase.kind !== 'setup' || !state.seats.length) f.draft = null;
	else if (!f.draft || f.draft.placed.length !== state.seats.length) f.draft = emptyDraft();
}

// ---- words ------------------------------------------------------------------------

const script = (): Script => G.getScript(state.scriptId || 'trouble-brewing');
const charName = (id: string | null | undefined) => (id ? G.several(id).map((c) => G.charDef(script(), c).name).join(' and ') : '?');
const name = (id: SeatId) => (id === G.STORYTELLER ? 'the Storyteller' : state.seats[id]?.name ?? '?');
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI'];
const roman = (n: number) => ROMAN[n] ?? String(n);
const ORDINAL = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth'];
const ordinal = (n: number) => ORDINAL[n] ?? `${n}th`;

const ABBR: Record<string, string> = {
	washerwoman: 'WSH', librarian: 'LIB', investigator: 'INV', chef: 'CHF', empath: 'EMP',
	'fortune-teller': 'FTL', undertaker: 'UND', monk: 'MNK', ravenkeeper: 'RVN', virgin: 'VRG',
	slayer: 'SLY', soldier: 'SOL', mayor: 'MAY', butler: 'BTL', drunk: 'DRK', recluse: 'RCL',
	saint: 'SNT', poisoner: 'POI', spy: 'SPY', 'scarlet-woman': 'SCW', baron: 'BAR', imp: 'IMP'
};

/** A team's ink. */
const teamTone = (team: G.Team): Tone => (team === 'minion' || team === 'demon' ? 'evil' : 'good');
/** The ink of a character in play (one of the game's own script). */
function toneFor(character: string | null | undefined): Tone {
	return character ? teamTone(G.charDef(script(), character).team) : 'dim';
}

/** A sentence or two, wrapped to the grid (inside a panel by default). */
function prose(text: string, tone?: Tone, width = INNER): Row[] {
	return paragraph(wrap(text, width).map((l) => row(txt(l, tone))), text, tone);
}

/** A character to choose, with their portrait where the page can show one. */
const ofChar = (id: CharacterId, b: Button): Button => ({ ...b, pic: id });

function infoText(i: Info, role = ''): string {
	switch (i.kind) {
		case 'pair': return `${name(i.players[0])} or ${name(i.players[1])} is the ${charName(i.character)}`;
		case 'none': return 'there are no Outsiders';
		case 'number': return role === 'chef'
			? `${i.value} pair${i.value === 1 ? '' : 's'} of evil neighbours`
			: role === 'empath' ? `${i.value} evil neighbour${i.value === 1 ? '' : 's'}` : String(i.value);
		case 'fortune': return `${name(i.players[0])} & ${name(i.players[1])}: ${i.yes ? 'YES' : 'NO'}`;
		case 'character': return `the ${charName(i.character)}`;
		case 'reveal': return `${name(i.player)} is the ${charName(i.character)}`;
		case 'woke': return `${name(i.players[0])} & ${name(i.players[1])}: ${i.value} woke`;
		case 'characters': return i.characters.length ? i.characters.map((c) => `the ${charName(c)}`).join(', ') : 'no Outsiders';
		case 'yesno': return i.yes ? 'YES' : 'NO';
		case 'dream': return `${name(i.player)} is the ${charName(i.characters[0])} or the ${charName(i.characters[1])}`;
		case 'players': return role === 'knight' ? `neither ${name(i.players[0])} nor ${name(i.players[1])} is the Demon` : `${name(i.players[0])} or ${name(i.players[1])} is the Demon`;
		case 'seen': return role === 'steward' ? `${name(i.player)} is good` : role === 'bounty-hunter' ? `${name(i.player)} is evil` : role === 'choirboy' ? `${name(i.player)} is the Demon` : role === 'high-priestess' ? `talk to ${name(i.player)}` : name(i.player);
		case 'side': return `${name(i.player)} is ${i.good ? 'good' : 'evil'}`;
		case 'way': return i.clockwise ? 'clockwise' : 'anticlockwise';
		case 'riddle': return `${i.players.length ? `${i.players.map(name).join(', ')}: ` : ''}${i.text}`;
		case 'winning': return i.side === 'neither' ? 'neither team is winning' : `${i.side} is winning`;
		case 'trio': return `one of ${i.players.map(name).join(', ')} is evil`;
		case 'secret': return `\u201c${i.text}\u201d`;
		case 'same': return `${name(i.players[0])} & ${name(i.players[1])}: ${i.yes ? 'same team' : 'different teams'}`;
	}
}

// ---- the circle ----------------------------------------------------------------------

/**
 * The seats as round tokens on a fine double-ruled ring, clockwise from the
 * Storyteller (who sits at six o'clock) in circle order (which the Storyteller can change mid-game). Each token
 * is edged in its team's colour with the character inside; the player's name
 * sits beneath, any flags at the token's shoulder and any reminders below in
 * small italic. The middle of the ring only says where we are in the game.
 */

interface SeatLook {
	flags: Seg[];
	/** The character's name, inside the token. */
	role: string;
	roleTone: Tone;
	style?: Button['style'];
	/** Little notes under the seat, like reminder tokens in a grimoire. */
	reminders?: string[];
	/** What they are heard to claim (the Storyteller's note). */
	says?: string;
	/** The character shown, for their portrait. */
	pic?: CharacterId;
	/** Cannot be picked now. */
	off?: boolean;
	/** A mark by their picture, in place of their first flag. */
	mark?: string;
}

const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** The circle as a page of real controls shows it. */
function circlePlain(order: SeatId[], look: (id: SeatId) => SeatLook, centre: string[], tap = tapSeat): Row['plain'] {
	const timer = centre.find((l) => l.startsWith('@timer:'))?.slice(7);
	const seats = order.map((id): CircleSeat => {
		const s = state.seats[id], l = look(id), flag = l.flags.find((f) => 't' in f && f.tone !== 'dim');
		return {
			id, name: s.name, pic: l.pic, role: l.role, tone: l.roleTone, notes: [...(s.alive ? [] : [s.ghostVote ? 'vote left' : 'no vote']), ...(l.reminders ?? []).filter((x) => x !== 'no vote')], says: l.says,
			dead: !s.alive, mark: l.mark ?? (flag && 't' in flag ? flag.t : undefined),
			look: l.off ? 'off' : l.style === 'primary' ? 'now' : l.style === 'target' || l.style === 'split' ? 'target' : l.style === 'on' ? 'on' : undefined
		};
	});
	return { k: 'circle', seats, middle: centre.filter((l) => !l.startsWith('@timer:')), timer, tap,
		// (the vote's window stands on the table as soon as nominations are open)
		...(state.phase.kind === 'day' && state.day?.stage === 'nominations' && ui.page !== 'home' ? { hand: { idle: true, at: null, key: 'idle', ms: null, up: [], need: 0 } } : {}) };
}

function table(look: (id: SeatId) => SeatLook, centre: string[] = [], title = ''): Row[] {
	const order = state.order.length ? state.order : state.seats.map((s) => s.id);
	const n = order.length;
	// The grimoire's own circle has no heading: it takes the width of the page, and as much height as the screen
	// can spare above what the Storyteller does next. The circle for setting the seats (titled) stays smaller.
	const big = !title;
	const ring = () => bigRing(n, INNER, screenRows());
	const ry = Math.max(6, Math.min(10, 3 + n / 2));
	const h = big ? ring().h : Math.ceil(2 * ry) + 4;
	const circle = [
		blockRow(h, (c) => {
			const large = big ? ring() : null;
			const tall = large?.h ?? h, left = c.x + Math.floor((c.w - INNER) / 2);
			const TH = large?.th ?? 3;
			const tw = large?.tw ?? Math.max(6, Math.min(10, Math.floor((32 * Math.sin(Math.PI / Math.max(n, 2))) - 0.5)));
			const rx = large?.rx ?? 16;
			const cx = c.x + Math.floor(c.w / 2), cy = c.y + Math.floor(tall / 2);
			// The round table the tokens sit about: a ring of gilt dots.
			const tx = rx - tw / 2 - 2.5, ty = ry - (big ? 3.5 : 2.5);
			for (let k = 0; k < 96; k++) {
				const a = (2 * Math.PI * k) / 96;
				const x = Math.round(cx + tx * Math.sin(a)), y = Math.round(cy - ty * Math.cos(a));
				if (c.g.get(x, y)?.ch === ' ') c.g.set(x, y, k % 8 ? '·' : '+', shade(6, 1));
			}
			centre.forEach((line, i) => {
				const text = line.startsWith('@timer:') ? (dynamicText({ timer: line.slice(7) }) ?? '') : line;
				c.g.text(cx - Math.floor(text.length / 2), cy - Math.floor(centre.length / 2) + i, text, i === 0 ? 8 : 3);
			});
			order.forEach((id, i) => {
				const s = state.seats[id];
				const l = look(id);
				const a = seatAngle(i, n);
								const x = large ? left + large.places[i].x : Math.round(cx + rx * Math.sin(a) - tw / 2);
				const y = large ? c.y + large.places[i].y : Math.round(cy - ry * Math.cos(a) - 1);
				const on = l.style === 'on', lit = l.style === 'primary';
				// A token: the name over it, the character in a ring of the team's ink, the reminders under it.
				const rim = on ? 0 : !s.alive ? 3 : lit ? 6 : c.ink(l.roleTone);
				const disc = on ? 6 : 0;
				const cut = (t: string, w: number) => [...t].slice(0, w).join('');
				const mid = (t: string, w: number) => x + Math.max(0, Math.floor((w - [...t].length) / 2));
				const nm = cut((s.alive ? '' : '†') + s.name, tw);
				// Each player's name in their own colour (the same as their letter in the village).
				const [pf, pb] = personInk(i);
				if (on || lit || !s.alive) c.g.text(mid(nm, tw), y, nm, on ? 6 : s.alive ? 6 : 3);
				else c.g.text(mid(nm, tw), y, nm, pf, pb);
				// (a long character's name of two words takes two lines of the big token, so it is read whole)
				const words = big && [...l.role].length > tw - 2 ? nameLines(l.role).slice(0, 2) : [l.role];
				words.forEach((w, k) => {
					c.g.fill({ x, y: y + 1 + k, w: tw, h: 1 }, ' ', 4, disc);
					// (a name too long to sit inside the brackets, Investigator, goes without them; one too long for
					// the token itself is cut short with a stop: the whole name is a tap away)
					const long = [...w].length, bare = big && long > tw - 2 && long <= tw;
					if (!bare) {
						c.g.set(x, y + 1 + k, lit ? '»' : '(', rim, disc);
						c.g.set(x + tw - 1, y + 1 + k, lit ? '«' : ')', rim, disc);
					}
					const room = bare ? tw : tw - 2, role = long > room ? cut(w, room - 1) + '.' : w;
					c.g.text(x + (bare ? 0 : 1) + Math.floor((room - [...role].length) / 2), y + 1 + k, role, on ? 0 : c.ink(l.roleTone), disc);
				});
				let at = y + 1 + words.length;
				const flags = l.flags.filter((f) => 't' in f) as { t: string; tone?: Tone }[];
				if (flags.length) {
					let fx = x + Math.max(0, Math.floor((tw - flags.reduce((k, f) => k + f.t.length + 1, -1)) / 2));
					for (const f of flags) { c.g.text(fx, at, f.t, c.ink(f.tone)); fx += f.t.length + 1; }
					at++;
				}
				// What is left of the token: its reminders in words, then what they are claiming.
				const notes: [string, number][] = [
					...(big ? l.reminders ?? [] : flags.length ? [] : (l.reminders ?? []).slice(0, 1)).map((r): [string, number] => [r, 3]),
					...(big && l.says ? [[`"${l.says}"`, c.ink('gold')] as [string, number]] : [])
				];
				// (a claim is kept in sight even when the reminders are many)
				const room = Math.max(0, y + TH - at), shown = l.says && notes.length > room ? [...notes.slice(0, room - 1), notes[notes.length - 1]] : notes.slice(0, room);
				for (const [t, tone] of room ? shown : []) { const r = cut(t, tw); c.g.text(mid(r, tw), at++, r, tone); }
				c.hit({ x, y, w: tw, h: TH }, () => tapSeat(id));
							});
							youMark(c.g, cx, large ? c.y + Math.max(...large.places.map((p) => p.y)) - 1 : Math.round(cy + ty), c.ink('gold'));
		})
	];
	// (the height is asked for as the page is laid out: by then the screen has been fitted)
	const body: Row = { ...circle[0], cls: 'frame-mid', plain: circlePlain(order, look, centre) };
	if (big) Object.defineProperty(body.block!, 'h', { get: () => ring().h, enumerable: true });
	return [...(title ? frameTop(title) : []), body, ...(title ? [frameBottom()] : [])];
}

/** A seat as the grimoire shows it: flags beside the name, the character beneath. */
function grimoireLook(id: SeatId): SeatLook {
	const s = state.seats[id];
	const flags: Seg[] = [];
	if (!s.alive) flags.push(txt(s.ghostVote ? '†' : '×', 'dim'));
	if (G.isPoisoned(state, id)) flags.push(txt('P', 'poison'));
	if (s.character === 'drunk') flags.push(txt('D', 'drunk'));
	if (s.character === 'marionette') flags.push(txt('M', 'evil'));
	if (state.redHerring === id) flags.push(txt('R', 'gold'));
	// The Drunk shows as the Townsfolk they think they are, marked D; the Marionette as the good character they think they are, marked M.
	const overlay = s.character === 'drunk' || s.character === 'marionette';
	const shown = overlay ? s.believes : s.character;
	// Reminders, as a Storyteller would lay small tokens beside the seat.
	const reminders: string[] = [];
	if (G.isPoisoned(state, id)) reminders.push('poisoned');
	if (s.character === 'drunk') reminders.push('drunk');
	if (s.character === 'marionette') reminders.push('marionette');
	reminders.push(...G.reminders(state, id));
	if (!s.alive && !s.ghostVote) reminders.push('no vote');
	const claim = saved.bluffNotes?.[id]?.claim;
	return { flags, pic: shown, role: charName(shown), roleTone: !s.alive ? 'dim' : s.character === 'drunk' ? 'drunk' : s.character === 'marionette' ? 'evil' : toneFor(s.character), reminders, ...(claim ? { says: charName(claim) } : {}) };
}

function legend(): Row[] {
	return [
		rubric('Key'),
		row(txt('†', 'dim'), txt(' dead      '), txt('×', 'dim'), txt(' vote spent  '), txt('P', 'poison'), txt(' poisoned')),
		row(txt('D', 'drunk'), txt(' the Drunk (shows who they think)')),
		row(txt('R', 'gold'), txt(' the red herring   '), txt('M', 'evil'), txt(' the Marionette')),
		endPanel()
	];
}

/** How many seats the current context wants picked. */
function pickLimit(): number {
	if (ui.decision === 'mayorRedirect' || ui.decision === 'newDemon' || ui.decision === 'newFarmer') return 1;
	if (state.phase.kind === 'setup') return 2;
	if (ui.planning) return ui.telling && ui.compose ? formOf(tellingAt(), ui.planning.kind, ui.planning.to).players : 0;
	if (state.phase.kind === 'night') {
		const step = G.nextStep(state);
		if (!step) return 0;
		const k = step.kind;
		if (G.byHand(k) === 'wizard') return G.wishOf(ui.charPick?.split(':')[0])?.needs ?? 0;
		const asked = playerPicks(k, state, step.seat);
		return asked || (ui.telling && ui.compose && step.seat !== null ? formOf(state, k, step.seat).players : 0);
	}
	if (state.phase.kind === 'day') {
		if (flow().vote) return 0;
		if (ui.dayMode === 'bishop') return 1;
		if (ui.dayMode !== 'none') return 2;
	}
	return 0;
}

function tapSeat(id: SeatId) {
	if (ui.rearrange) {
		// Tap a player, then where they go: they change places, and stay picked to move on.
		if (ui.moving === null || ui.moving === id) { ui.moving = ui.moving === id ? null : id; return render(); }
		return void act({ type: 'swap-seats', a: ui.moving, b: id });
	}
	if (ui.moving !== null) {
		const from = ui.moving;
		ui.moving = null;
		if (from === id) return render();
		return void act({ type: 'swap-seats', a: from, b: id });
	}
	// During a vote, tapping a seat jumps the count to them.
	const v = flow().vote;
	if (v && state.phase.kind === 'day') {
		const at = v.order.indexOf(id);
		if (at >= 0) v.index = at;
		save();
		return render();
	}
	const limit = pickLimit();
	// (nobody is told about themself)
	if (tellingStep()?.to === id) return;
	if (limit === 0) {
		ui.inspect = ui.inspect === id ? null : id;
		ui.retoken = null;
		return render();
	}
	if (state.phase.kind === 'setup') return tapDraftSeat(id);
	// The day's two picks: who acts, then on whom (themselves, if the one who acts is tapped again);
	// tapping the second again takes it back. Nothing happens until it is confirmed (dayPicker).
	if (state.phase.kind === 'day' && ui.dayMode === 'bishop' && !canPick(id)) { ui.message = state.seats[id].traveller ? 'Travellers are exiled, not nominated.' : `${name(id)} has been nominated today.`; return render(); }
	if (state.phase.kind === 'day' && ui.dayMode !== 'none' && ui.dayMode !== 'bishop') {
		// (greyed: told why, and not taken)
		if (!canPick(id) && !ui.picks.includes(id)) { ui.message = ui.picks.length ? `${name(id)} has been nominated today.` : state.seats[id].alive ? `${name(id)} has nominated today.` : `${name(id)} is dead: they cannot ${ui.dayMode === 'nominate' ? 'nominate' : 'take the shot'}.`; return render(); }
		const [a, b] = ui.picks;
		ui.picks = a === undefined ? [id] : b === undefined ? [a, id] : id === b ? [a] : [a, id];
		ui.message = '';
		return render();
	}
	if (ui.picks.includes(id)) ui.picks = ui.picks.filter((p) => p !== id);
	else {
		ui.picks.push(id);
		if (ui.picks.length > limit) ui.picks.shift();
	}
	ui.message = '';
	ui.draftInfo = null;
	render();
}

function openNomination() {
	const noms = state.day?.nominations ?? [];
	const last = noms[noms.length - 1];
	return state.day && state.day.executed === null && last && last.votes === null ? last : null;
}

// ---- header and tabs --------------------------------------------------------------

/** In a practice game, the button for a hint at the head of every page. */
const hintButtons = () => (practising() && state.phase.kind !== 'setup' ? [P.hintButton(practiceCtx())] : []);
function header(): Row[] {
	const p = state.phase;
	const phase =
		p.kind === 'setup' ? 'Setting the Table' :
		p.kind === 'night' ? `Night ${p.n}` :
		p.kind === 'day' ? `Day ${p.n}` : 'Game over';
	const inSettings = ui.tab === 'settings' || ui.tab === 'options' || ui.tab === 'phones';
	const tab = (t: Tab, label: string, on = ui.tab === t): TabSpec => ({ label, on, act: () => { ui.tab = t; ui.reading = false; ui.showing = null; ui.bluffing = null; ui.telling = false; ui.visit = null; ui.which = ''; ui.plan = null; ui.planning = null; ui.sharing = false; ui.records = false; ui.summary = null; ui.clocks = false; ui.lookAt = ''; ui.confirmRestart = ''; render(); } });
	const undoing = btn('Undo', undo, { disabled: !saved.marks.length, style: 'quiet' });
	return [
		as({ k: 'list', text: phase, buttons: [...hintButtons(), ...(p.kind === 'setup' ? [] : [bluffButton(), showButton('Show')]), undoing] },
			listRow(phase, 'rubric', [...hintButtons(), ...(p.kind === 'setup' ? [] : [bluffButton(), showButton()]), undoing], COLS)),
		tabStrip([
			tab('grimoire', 'Grim'), ...(bots ? [tab('talk', 'Talk')] : []), tab('log', 'Log'), tab('ties', 'Ties'), tab('settings', link ? 'Settings*' : 'Settings', inSettings),
			...(village ? [{ label: 'Town', on: false, act: () => village?.open() }] : [])
		]),
		...P.hintRows(practiceCtx())
	];
}

/** A thin band of ASCII lace, top and bottom of the page. */
function ornament(): Row {
	return row(txt('.:*~*:.'.repeat(7).slice(0, COLS - 2).padStart(COLS - 1).padEnd(COLS), 'dim', 'art'));
}

function messageRows(): Row[] {
	return [...chatRows(), ...(ui.message ? [...prose(ui.message, 'evil'), blank()] : [])];
}

/** Players who have asked for a chat, until the Storyteller has seen it. */
function chatRows(): Row[] {
	const rows: Row[] = [];
	for (const a of chatAsks) {
		const about = a.about !== null && state.seats[a.about] ? ', about ' + name(a.about) : '';
		rows.push(...prose(`${name(a.by)} would like a word${about}.`, 'gold'));
		rows.push(...buttonRows([btn('Seen', () => { chatAsks = chatAsks.filter((x) => x !== a); render(); }, { style: 'quiet' })]));
	}
	return rows.length ? [...rows, blank()] : rows;
}

// ---- setup ----------------------------------------------------------------------------

function emptyDraft(): Draft {
	// A script that comes with Fabled (the Sentinel, the Djinn...) has them ready, to take off if not wanted.
	const fabled = (G.libraryEntry(state.scriptId)?.fabled ?? '').split(' ').filter((id) => G.FABLED.some((f) => f.id === id)).map((id) => ({ id }));
	return { selected: [], placed: state.seats.map(() => null), drunkBelieves: null, redHerring: null, bluffs: [], ...(fabled.length ? { fabled } : {}) };
}

/** Option tags: a row of choices, the chosen one lit. */
function tagsRow(_cls: string, items: { label: string; on: boolean; act: () => void }[]): Row {
	return buttonBlock(items.map((t) => btn(t.label, t.act, { style: t.on ? 'on' : undefined })));
}

/** The in-person grimoire's setup before the seats exist: the script, then the players' names. */
function namesScreen(): Row[] {
	if (ui.customOpen) return customPage();
	if (ui.setup === 'players') return playersPage();
	return scriptPage();
}

/** The way back, for a page's bottom left corner. */
const backWay = (act: () => void, label = 'Back'): Button => btn('\u2039 ' + label, act, { style: 'quiet' });
/** A page's foot: the way on in the bottom right corner, and the way back (if given) in the bottom left. */
const onward = (label: string, act: () => void, disabled = false, back?: () => void): Row =>
	footButtons(back && backWay(back), btn(label + ' \u203a', act, { style: 'primary', disabled }));
/** A head that stays at the top of every page of a long list: the way up, then the page's name. */
const keptHead = (title: string, back: string, act: () => void): Row[] => [{ ...navRow(back, act), cls: 'keep' }, rubric(title)];

/** Go to a page of the app (a fresh start of it, so nothing old lingers). */
function go(hash: string) {
	location.hash = hash;
	reload();
}

/** A page's head: back to the home page, and the page's name. */
function pageHead(title: string, back: [string, () => void] = ['< Home', () => go('')]): Row[] {
	return [navRow(back[0], back[1]), rubric(title)];
}

const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

/** What a saved game is up to, in a few words. */
function gameSummary(): string {
	const p = state.phase;
	if (p.kind === 'setup') return state.seats.length ? 'Dealing the characters' : `In the lobby · ${lobby().length} joined`;
	if (p.kind === 'over') return p.winner === 'good' ? 'Over: good won' : 'Over: evil won';
	return `${p.kind === 'night' ? 'Night' : 'Day'} ${p.n} · ${state.seats.length} players`;
}

/** Throw away the saved game (and its room, unless a new room is about to take its phones). */
function endSaved() {
	link?.close(); link = null; bots = null; own = null; speaker?.hush();
	saved = { events: [], marks: [], settings: saved.settings, flow: freshFlow(saved.settings) };
	state = G.replay([]);
	save();
	ui.recall = null;
	ui.confirm = '';
	render();
}

const FORWARD_KEY = 'grimoire.forward';

/** A room let go of for a new game: open it again until its time is up, and send any phone that comes to it on. */
function forwardOldRoom() {
	let f: { from: string; to: string; until: number } | null = null;
	try { f = JSON.parse(localStorage.getItem(FORWARD_KEY) ?? 'null'); } catch { /* none */ }
	if (!f || f.until < Date.now() || f.from === hall.code) return;
	const { from, to, until } = f;
	let tries = 0;
	const open = () => {
		const fw: HostLink = hostRoom(from, {
			message: (peer) => fw.send(peer, { t: 'moved', room: to }),
			joined: (peer) => fw.send(peer, { t: 'moved', room: to }),
			left: () => {},
			// The broker may still hold the code from before the reload: ask again in a moment.
			status: (st, detail) => { if (st === 'error' && detail === 'unavailable-id' && tries++ < 10) { fw.close(); setTimeout(open, 3000); } }
		});
		setTimeout(() => fw.close(), until - Date.now());
	};
	open();
}

// ---- the lobby that lasts (net/hall.ts): one code for good, open whatever this phone is doing --------------

const hallStore = () => { try { return localStorage; } catch { return null; } };
const hall = loadHall(hallStore(), newRoomCode);
const keepHall = () => saveHall(hallStore(), hall);
/** A room of real people, not a practice table. */
const realNet = () => (saved.net && !saved.net.practice && !saved.net.solo ? saved.net : undefined);
// (a game begun before there was a lasting lobby: its room becomes it)
if (realNet() && realNet()!.room !== hall.code && !hall.people.length) { hall.code = realNet()!.room; for (const e of realNet()!.lobby ?? []) came(hall, e.client, e.name, Date.now()); keepHall(); }
/** The friends to begin a new game's lobby with. */
const friends = () => hereLately(hall, Date.now()).map(({ client, name }) => ({ client, name }));

/** The lobby's line while no game of theirs is open here: on the title page, or while the Storyteller practises. */
let door: HostLink | null = null;
let doorStatus: LinkStatus = 'closed', doorDetail = '';
/** The phones at it, by connection. */
const atDoor = new Map<string, string>();
const doorChanged = () => { if (ui.page === 'home') render(); };
const nameOfClient = (client: string) => hall.people.find((x) => x.client === client)?.name ?? '';
/** What each friend wears, as their phone last said. */
const outfits = new Map<string, object>();
const wears = (client: string, look: unknown) => { if (look && typeof look === 'object') outfits.set(client, cleanLook(look)); };
function sayAtDoor() {
	if (!door) return;
	const here = [...new Set(atDoor.values())], names = here.map(nameOfClient).filter(Boolean), away = realNet() && state.seats.length && state.phase.kind !== 'over' ? 'game' as const : 'none' as const, looks = here.filter(nameOfClient).map((c) => outfits.get(c) ?? null);
	for (const [peer, client] of atDoor) { const at = names.indexOf(nameOfClient(client)); door.send(peer, { t: 'lobby', names, you: at < 0 ? null : at, peers: [door.peer.id, ...atDoor.keys()], away, looks }); }
	if (lobbyVoice.voice) lobbyVoice.setPeers([...atDoor.keys()]);
}
function openDoor() {
	if (door || framed || demoOnly) return;
	const mine: HostLink = door = hostRoom(hall.code, {
		message: (peer, msg) => {
			if (door !== mine) return;
			if (msg.t === 'hello') {
				const fresh = ![...atDoor.values()].includes(msg.clientId);
				atDoor.set(peer, msg.clientId); wears(msg.clientId, msg.look);
				const f = came(hall, msg.clientId, msg.name ?? '', Date.now());
				keepHall();
				if (!f) door.send(peer, { t: 'note', text: 'Somebody in the lobby has that name already. Change yours, so everyone can tell you apart.' });
				door.send(peer, { t: 'words', words: hall.words });
				sayAtDoor();
				if (fresh && f && ui.page !== 'home') tell(`${f.name} is in your lobby.`);
			} else if (msg.t === 'look') { wears(atDoor.get(peer) ?? '', msg.look); sayAtDoor(); }
			else if (msg.t === 'words') hallWord(nameOfClient(atDoor.get(peer) ?? ''), peer, msg.text);
			else if (msg.t === 'bye') { gone(hall, atDoor.get(peer) ?? ''); keepHall(); atDoor.delete(peer); sayAtDoor(); }
			doorChanged();
		},
		joined: () => {},
		left: (peer) => { if (door === mine && atDoor.delete(peer)) { sayAtDoor(); doorChanged(); } },
		status: (st, detail) => {
			if (door !== mine) return;
			doorStatus = st; doorDetail = detail ?? '';
			// (still held by this phone's last page: it is let go of in a moment)
			if (st === 'error' && detail === 'unavailable-id') { shutDoor(); doorStatus = 'connecting'; doorTimer = setTimeout(openDoor, 2500); }
			if (st === 'open') sayAtDoor();
			doorChanged();
		}
	});
	doorStatus = 'connecting';
}
let doorTimer: ReturnType<typeof setTimeout> | null = null;
function shutDoor() {
	if (doorTimer) clearTimeout(doorTimer);
	doorTimer = null;
	const was = door;
	door = null; atDoor.clear();
	was?.close();
}
const talkPace = new Pace();
/** Something typed in the lobby: to all of it who are not playing just now. */
function hallWord(by: string, from: string, text: unknown) {
	if (!by || !talkPace.ok(from, Date.now()) || !saidInHall(hall, by, text)) return;
	keepHall();
	const w = hall.words.at(-1)!;
	if (door) for (const peer of atDoor.keys()) door.send(peer, { t: 'words', words: hall.words });
	else for (const peer of phones.keys()) if (inHall(peer)) sendTo(peer, { t: 'words', words: hall.words });
	// (never over a game being played: this phone may be in a player's hands)
	if (from !== 'me' && (door || between()) && !lobbyTalkShown()) tell(`${by}: ${w.text}`);
}
/** Whether this phone is in the lobby, and not in a game that is being played. */
const between = () => state.phase.kind === 'setup' || state.phase.kind === 'over';
const isReal = (peer: string) => peer !== OWN_PEER && !bots?.link.peers.has(peer);
const inHall = (peer: string) => isReal(peer) && (between() || seatOfClient(phones.get(peer) ?? '') === null);
/** Whom a phone in the lobby can talk with aloud: the others in it, and the Storyteller when no game is on. */
const hallPeers = () => [...(between() && link ? [link.peer?.id] : []), ...[...phones.keys()].filter(inHall)].filter((x): x is string => !!x);
const lobbyTalkShown = () => !!document.querySelector('#clean:not([hidden]) [data-field="lobby-say"]') && document.activeElement?.tagName !== 'INPUT';
const myName = () => ownName() || 'Storyteller';
const hallTalk = (): Row[] => talkRowsOf({ words: hall.words, voice: lobbyVoice, me: myName(), say: (text) => { hallWord(myName(), 'me', text); render(); } });

/** A new game for whoever is in the lobby: the same code, so nobody has to come in again. */
function hostIn(village: boolean) {
	saved = { events: [], marks: [], settings: saved.settings, flow: freshFlow(saved.settings), net: { room: hall.code, claims: {}, village, lobby: friends() } };
	state = G.replay([]);
	save();
	waiting();
	go(village ? '#host' : '#grimoire');
}
/** An in-person game where each player's own phone is linked. */
const hostTable = () => hostIn(false);
/** A new online game. */
const hostNew = () => hostIn(true);

/** The lobby's own page: invite, see who is here, talk, and begin. */
function lobbyLeaf(busy: boolean, back: () => void): Row[] {
	openDoor();
	const here = new Set(atDoor.values()), now = [...here].flatMap((c) => hall.people.find((x) => x.client === c) ?? []), away = hall.people.filter((x) => !here.has(x.client)), sure = ui.confirm;
	const start = (key: 'table' | 'host', label: string, run: () => void) => btn(sure === key ? 'Sure? The game going ends' : label, () => { if (busy && sure !== key) { ui.confirm = key; render(); } else run(); }, { style: sure === key ? 'danger' : 'primary' });
	return [navRow('Back', back), mainRubric('Standing lobby'), ...prose('One lobby, with one code for good. Friends come in once and stay: games begin and end in it, and they never need a new invite.'),
		roomCodeRow(hall.code), ...prose(doorStatus === 'open' ? 'Open: friends can come in.' : doorStatus === 'error' ? trouble(doorDetail) : 'Opening\u2026', doorStatus === 'open' ? 'good' : doorStatus === 'error' ? 'evil' : 'dim'),
		buttonBlock([btn('Invite friends', () => inviteTo(hall.code), { style: 'primary' })]), endPanel(),
		rubric(`Here now - ${now.length}`), ...(now.length ? [as(roomful(now.map((x) => x.name), now.map((x) => outfits.get(x.client) ?? null), null, () => {}), row(txt(now.map((x) => x.name).join(', '))))] : prose('Nobody yet. Send them the invite; they can wait here and talk.', 'dim')),
		...(away.length ? [...prose('Not here just now: ' + away.map((x) => x.name).join(', ') + '.', 'dim'), buttonBlock([btn('Forget those not here', () => { hall.people = now; keepHall(); render(); }, { style: 'quiet' })])] : []), endPanel(),
		...hallTalk(),
		rubric('Begin a game'), ...(busy ? prose('A game is going: starting another ends it.', 'dim') : []), buttonBlock([start('host', 'Village: online', hostNew), start('table', 'Round the table: in person', hostTable)]),
		...prose('You can also practise, or read the codex, while they wait: the lobby stays open as long as this app is open on your phone.', 'dim'), endPanel(),
		buttonBlock([btn(ui.newCode ? 'Sure? The old invite stops working' : 'A new code', () => { if (ui.newCode) newCode(); else { ui.newCode = true; render(); } }, { style: ui.newCode ? 'danger' : 'quiet' })])];
}
/** Let go of the code for another. Whoever is here is taken along. */
function newCode() {
	const code = newRoomCode();
	for (const peer of atDoor.keys()) door?.send(peer, { t: 'moved', room: code });
	try { localStorage.setItem(FORWARD_KEY, JSON.stringify({ from: hall.code, to: code, until: Date.now() + 20 * 60_000 })); } catch { /* private mode */ }
	ui.newCode = false;
	setTimeout(() => { shutDoor(); hall.code = code; if (realNet()) { saved.net!.room = code; save(); } keepHall(); openDoor(); forwardOldRoom(); render(); }, 600);
}

/**
 * The home page: the book shut, then opened to its contents (a game to pick up, and a leaf each for
 * the Storyteller and the players), each leaf a page of its own.
 */
function homeScreen(): Row[] {
	const busy = saved.events.length > 0;
	// Shut: the cover alone. Open: the first page, the illuminated G at its head.
	if (!ui.coverOpen) return [coverRow(() => onLift(openCover))];
	const toLeaf = (l: typeof ui.leaf) => () => { ui.leaf = l; ui.confirm = ''; render(); };
	if (ui.leaf === 'front') return frontPage(busy, toLeaf);
	// The book's head (the illuminated G and its words); on the open book it has the left leaf to itself.
	const headRow = () => illuminatedRow([
		{ t: 'the book of the Storyteller' }, { t: 'for Blood on the Clocktower,' }, { t: 'wherein the game is kept,', tone: 'dim' }, { t: 'its nights and its dead.', tone: 'dim' }
	]);
	const besideHead = (rows: Row[]) => (twoLeaves() ? [rows[0], headRow(), leafBreak(), ...rows.slice(1)] : rows);
	if (ui.leaf === 'st') return besideHead(storytellerLeaf(busy, toLeaf('front'), toLeaf('lobby')));
	if (ui.leaf === 'lobby') return lobbyLeaf(busy, toLeaf('st'));
	if (ui.leaf === 'codex') return codexRows(toLeaf('front'));
	return codexPage(CREDITS, toLeaf('front'), 'Back');
}

/** The first page as real buttons: what is going on, then the ways in, each a single tap. */
function frontPage(busy: boolean, toLeaf: (l: typeof ui.leaf) => () => void): Row[] {
	const mine = lastRoom();
	return [
		navRow('Close the book', () => { ui.coverOpen = false; render(); }, fromLibrary() ? btn('Back to the Library', toLibrary) : undefined),
		illuminatedRow([{ t: 'The Storyteller\u2019s book for Blood on the Clocktower.' }]),
		...resumeRows(busy),
		...(mine.room && mine.name && !busy ? [buttonBlock([btn(`Back to room ${mine.room} as ${mine.name}`, () => go('#join=' + mine.room), { style: 'primary', width: INNER })])] : []),
		...choiceRows('Create a lobby', atDoor.size ? hereNow() : 'Host a game: online, or round a table.', toLeaf('st'), 0),
		...choiceRows('Join a lobby', 'With the four letters the host gives you.', () => go('#join'), 1),
		...choiceRows('Codex', 'How to play, and what every character does.', () => { ui.leaf = 'codex'; ui.codex.page = 'index'; render(); }, 0),
		...choiceRows('Walk the village', 'Try the online town by yourself.', () => go('#village'), 1),
		...buttonRows([btn('Credits', toLeaf('credits'), { style: 'quiet' })])
	];
}
/** Who is in the standing lobby, and its code. */
const hereNow = () => `${[...new Set(atDoor.values())].map(nameOfClient).filter(Boolean).join(', ')} ${atDoor.size === 1 ? 'is' : 'are'} here. Code ${hall.code}.`;
/** The room this phone was last a player in. */
const lastRoom = () => { try { return { room: localStorage.getItem('grimoire.room') ?? '', name: localStorage.getItem('grimoire.name') ?? '' }; } catch { return { room: '', name: '' }; } };

/** A game going, to pick up from the book's first page or its contents. */
function resumeRows(busy: boolean): Row[] {
	const rows: Row[] = [];
	// A game going: pick it up from here.
	if (saved.net && busy) {
		rows.push(rubric((saved.net.village ? 'Your game' : 'Your grimoire') + ' - ' + saved.net.room), ...prose(gameSummary(), 'dim'),
			buttonBlock([btn('Resume', () => go(saved.net!.village ? '#host' : '#grimoire'), { style: 'primary', width: INNER })]), endPanel());
	} else if (!saved.net && saved.events.length) {
		rows.push(rubric('Your grimoire'), ...prose(gameSummary(), 'dim'), buttonBlock([btn('Open', () => go('#grimoire'), { style: 'primary', width: INNER })]), endPanel());
	}
	return rows;
}

// ---- the codex ------------------------------------------------------------------------------------

interface CodexChar { id: string; name: string; team: string; ability: string; experimental?: boolean }
/** The scripts the codex lists characters from, the experimental ones, then the Travellers and the Fabled. */
function codexScripts(): { id: string; name: string; chars: CodexChar[] }[] {
	const experimental = EXPERIMENTAL.filter((c) => c.team !== 'traveller').map((c) => ({ id: c.id, name: c.name, team: c.team as string, ability: c.ability }));
	const scripts = Object.values(G.SCRIPTS).map((s) => ({ id: s.id, name: s.name, chars: s.characters.map((c) => ({ id: c.id, name: c.name, team: c.team as string, ability: c.ability })) }));
	const seen = new Set<string>(), travellers: { id: string; name: string; team: string; ability: string }[] = [];
	for (const s of Object.values(G.SCRIPTS)) for (const c of s.travellers ?? []) if (!seen.has(c.id)) { seen.add(c.id); travellers.push({ id: c.id, name: c.name, team: 'traveller', ability: c.ability }); }
	for (const c of EXPERIMENTAL) if (c.team === 'traveller' && !seen.has(c.id)) { seen.add(c.id); travellers.push({ id: c.id, name: c.name, team: 'traveller', ability: c.ability }); }
	return [...scripts, { id: 'experimental', name: 'Experimental', chars: experimental }, { id: 'travellers', name: 'Travellers', chars: travellers }, { id: 'fabled', name: 'Fabled', chars: G.FABLED.map((f) => ({ id: f.id, name: f.name, team: 'fabled', ability: f.ability })) }];
}

/** Everyone the codex knows, once each, as a search goes through them. */
function codexEveryone(): CodexChar[] {
	const all = new Map<string, CodexChar>();
	const experimental = new Set(EXPERIMENTAL.map((c) => c.id));
	for (const s of codexScripts()) for (const c of s.chars) if (!all.has(c.id)) all.set(c.id, { ...c, experimental: experimental.has(c.id) });
	return [...all.values()];
}
/** The kinds of ability offered at a tap, so that nothing need be typed. */
const CODEX_KINDS: [string, string][] = [['Learns', 'learns'], ['Protects', 'protects'], ['Poisons', 'poisons'], ['Drunk', 'drunk'], ['Kills', 'kills'], ['Once only', 'once']];
/** The designations, in the order the codex sets them out. */
const CODEX_TEAMS: [string, string][] = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demons', 'demon'], ['Travellers', 'traveller'], ['Fabled', 'fabled']];
/** Characters as the gallery hangs them: by designation, in each those with a portrait first. */
const galleryOrder = (chars: CodexChar[]) => CODEX_TEAMS.flatMap(([, team]) => {
	const of = chars.filter((c) => c.team === team);
	return [...of.filter((c) => hasPortrait(c.id)), ...of.filter((c) => !hasPortrait(c.id))];
});

/**
 * The Codex: how the game is played, how abilities meet, and every character of the scripts with
 * its ability, its portrait if one has been drawn, deeper hints and what to watch for. A search finds
 * characters by name, type or the kind of ability, and they can be looked through as names, script by
 * script, or as portraits, everyone by designation.
 */
function codexRows(home: () => void): Row[] {
	const cx = ui.codex;
	const to = (page: typeof cx.page, more: Partial<typeof cx> = {}) => () => { Object.assign(cx, { page, ...more }); render(); };
	if (cx.page === 'how' || cx.page === 'meet') return codexPage(cx.page === 'how' ? HOW_TO_PLAY : INTERACTIONS, to('index'));
	const scripts = codexScripts();
	// (while searching, what was found stands in for a script: its characters, and the way from one to the next)
	const gallery = cx.view === 'portraits';
	const chosen = cx.query ? { id: 'found', name: 'Search results', chars: findCharacters(codexEveryone(), cx.query) }
		: gallery ? { id: 'gallery', name: 'Portraits', chars: codexEveryone() }
		: scripts.find((s) => s.id === cx.script) ?? scripts[0];
	// (in the gallery the way from one character to the next follows the pictures)
	const sc = gallery ? { ...chosen, chars: galleryOrder(chosen.chars) } : chosen;
	if (cx.page === 'char') {
		const at = sc.chars.findIndex((c) => c.id === cx.char), c = sc.chars[at];
		if (!c) {
			// (a search written while this one was being chosen leaves them out: the search gives way)
			if (cx.query) cx.query = '';
			else { const s = gallery ? undefined : scripts.find((s) => s.chars.some((q) => q.id === cx.char)); if (s) cx.script = s.id; else cx.page = 'list'; }
			return codexRows(home);
		}
		const side = c.team === 'minion' || c.team === 'demon' ? 'evil' : c.team === 'townsfolk' || c.team === 'outsider' ? 'good' : 'other';
		const TEAM: Record<string, string> = { townsfolk: 'Townsfolk', outsider: 'Outsider', minion: 'Minion', demon: 'Demon', traveller: 'Traveller', fabled: 'Fabled' };
		const rows: Row[] = [navRow(sc.name, to('list'))];
		const arch = miniature(c.id, groundOf(c.team), COLS);
		// (as real controls the name is the page's own heading)
		rows.push(rubric(c.name));
		if (arch) rows.push(arch);
		// (a long name of two words is lettered on two lines, so each line can be set larger)
		const lines = nameLines(c.name);
		rows.push(as({ k: 'none' }, namePlates(lines) ?? row(txt(center(lines.join(' '), INNER), 'gold', 'heading'))));
		rows.push(row(txt(center(TEAM[c.team] ?? c.team, INNER), side === 'evil' ? 'evil' : 'good')), blank());
		const prev = sc.chars[at - 1], next = sc.chars[at + 1];
		const back = btn(prev ? '< ' + prev.name : '< Back', prev ? to('char', { char: prev.id }) : to('list'), { style: 'quiet' });
		const on = next ? btn(next.name + ' >', to('char', { char: next.id }), { style: 'primary' }) : undefined;
		// The open book: the name and portrait on the left leaf, the words on the right; the way back always
		// at the foot of the left leaf, the way on at the foot of the right, wherever the words end.
		const wide = twoLeaves();
		if (wide) rows.push(footButtons(back), leafBreak(), blank());
		rows.push(rubric('Ability'), ...prose(c.ability), endPanel());
		const tips = TIPS[c.id] ?? [], watch = WATCH[c.id] ?? [];
		if (tips.length) { rows.push(blank(), rubric('Deeper hints')); for (const t of tips) rows.push(...prose(t, 'dim'), blank()); rows.push(endPanel()); }
		if (watch.length) { rows.push(blank(), rubric('Watch for')); for (const t of watch) rows.push(...prose(t), blank()); rows.push(endPanel()); }
		if (tips.length || watch.length) rows.push(...prose(HINTS_SOBER, 'gold'), endPanel());
		rows.push(blank(), wide ? footButtons(undefined, on) : footButtons(back, on));
		return rows;
	}
	if (cx.page === 'list') {
		const rows: Row[] = [navRow('Codex', to('index')), mainRubric('The characters')];
		rows.push(tabStrip([{ label: 'Names', on: !gallery, act: to('list', { view: 'names' }) }, { label: 'Portraits', on: gallery, act: to('list', { view: 'portraits' }) }]));
		if (!gallery) rows.push(...buttonRows(scripts.map((s) => btn(s.name, to('list', { script: s.id, query: '' }), { style: s.id === sc.id ? 'on' : 'quiet' }))));
		rows.push(field('codex-search', 'Search all characters', cx.query, (v) => { cx.query = v.trim(); render(); }, 30, 'a name, a type or a word'));
		rows.push(...buttonRows(CODEX_KINDS.map(([label, word]) => btn(label, to('list', { query: cx.query === word ? '' : word }), { style: cx.query === word ? 'on' : 'quiet' }))));
		if (cx.query) rows.push(...prose(sc.chars.length ? `${sc.chars.length} found for “${cx.query}”.` : `Nothing found for “${cx.query}”.`, 'dim'), ...buttonRows([btn('Clear the search', to('list', { query: '' }), { style: 'quiet' })]));
		const present = CODEX_TEAMS.filter(([, team]) => sc.chars.some((c) => c.team === team));
		if (gallery) {
			if (!cx.query) rows.push(...prose(`${sc.chars.filter((c) => hasPortrait(c.id)).length} of ${sc.chars.length} drawn so far.`, 'dim'));
			for (const [label, team] of present) {
				rows.push(blank(), rubric(label), ...portraitRows(sc.chars.filter((c) => c.team === team).map((c) => ({ role: c.id, name: c.name, ground: groundOf(c.team), act: to('char', { char: c.id }) }))), endPanel());
			}
			return rows;
		}
		// A long list (the experimental characters) is read a team at a time.
		const tabbed = sc.id === 'experimental';
		const shown = tabbed ? (present.some(([, team]) => team === cx.team) ? cx.team : present[0][1]) : '';
		if (tabbed) rows.push(tabStrip(present.map(([label, team]) => ({ label, on: team === shown, act: to('list', { team }) }))));
		for (const [label, team] of present) {
			if (tabbed && team !== shown) continue;
			const of = sc.chars.filter((c) => c.team === team);
			// The open book: the good on the left leaf, the evil and the rest on the right.
			if (team === 'minion' && twoLeaves() && !tabbed && !cx.query) rows.push(leafBreak());
			rows.push(blank(), rubric(label));
			// (a dozen to a block, so that a long team can run on to the next page)
			for (let k = 0; k < of.length; k += 12) rows.push(buttonBlock(of.slice(k, k + 12).map((c) => btn(nameLines(c.name).join('\n'), to('char', { char: c.id }), { aria: c.name }))));
			rows.push(endPanel());
		}
		return rows;
	}
	return [
		navRow('Back', home), mainRubric('The Codex'),
		...prose('The book’s own guide: for a newcomer, and for anyone checking a rule.', 'dim'), blank(),
		...choiceRows(HOW_TO_PLAY.title, 'The two sides, the night and the day, nominations and votes: the game in a few minutes.', to('how'), 0, { style: 'primary' }), choiceGap(),
		...choiceRows('The characters', 'Every character, the experimental ones too: deeper hints, what to watch for, and a search.', to('list', { query: '' }), 1), choiceGap(),
		...choiceRows(INTERACTIONS.title, 'Drunk and poisoned, registering, protection, the Demon’s death: the rules that surprise people.', to('meet'), 2)
	];
}

/** A page of the codex: its headings in red, its paragraphs plain. */
function codexPage(p: CodexPage, back: () => void, backLabel = 'Codex'): Row[] {
	const rows: Row[] = [navRow(backLabel, back), mainRubric(p.title)];
	for (const l of p.lines) {
		if (l.startsWith('## ')) rows.push(blank(), headingRow(row(txt(l.slice(3), 'rubric', 'heading')), l.slice(3)));
		else rows.push(...prose(l));
	}
	rows.push(endPanel());
	return rows;
}

/** Hosting: the ways to run a game, and the lobby that stays (a game going asks before it is ended). */
function storytellerLeaf(busy: boolean, back: () => void, lobbyLeafOpen: () => void): Row[] {
	const rows: Row[] = [navRow('Play', back), mainRubric('Host a game'), headingGap()];
	if (busy) rows.push(...prose('A game is going: starting another ends it. (End it here, or pick it up from the first page.)', 'dim'),
		buttonBlock([btn(ui.confirm === 'end' ? 'Sure? End it' : 'End the game going', () => { if (ui.confirm === 'end') endSaved(); else { ui.confirm = 'end'; render(); } }, { style: 'danger' })]), blank());
	const mode = (key: typeof ui.confirm, title: string, sub: string, start: () => void) => {
		const sure = ui.confirm === key;
		const choose = () => {
			if (busy && !sure) { ui.confirm = key; render(); return; }
			if (busy) endSaved();
			// An opened room nobody has used yet is not a game going, but it is still saved (and may be the village's):
			// the one-phone grimoire starts with none, or it would open that room, and the village with it.
			else if (key === 'grimoire' && saved.net) endSaved();
			start();
		};
		// (the question "sure?" stays a button, in the colour of danger)
		if (sure) rows.push(buttonBlock([btn('End the game going and start?', choose, { style: 'danger', width: INNER })]), ...prose('Your current game will end. Tap again.', 'dim'), blank());
		else rows.push(...choiceRows(title, sub, choose, ['host', 'table', 'grimoire', 'practice'].indexOf(key)), choiceGap());
	};
	mode('host', 'I. Village', 'Online. Everyone walks a little town and talks by voice.', hostNew);
	mode('table', 'II. Round the table', 'In person, everyone on their own device.', hostTable);
	mode('grimoire', 'III. Just the Grimoire', 'In person, on the Storyteller\u2019s device alone.', () => go('#grimoire'));
	mode('practice', 'IV. Practice', 'By yourself, with a table of made-up players.', () => go('#practice'));
	rows.push(...choiceRows('V. Standing lobby', atDoor.size ? hereNow() : 'Invite friends once: they stay, and talk, from game to game.', lobbyLeafOpen, 0));
	return rows;
}

/** The room's code, big and plain to read aloud. */
function roomCodeRow(room: string): Row {
	return as({ k: 'code', text: room }, boxRow([room.split('').join(' ')], 'gold', 20));
}

/** Someone playing without a phone, added by the Storyteller. */
function addLocal(raw: string) {
	const name = raw.trim().slice(0, 14);
	if (!name || !saved.net) return;
	const list = (saved.net.lobby ??= []);
	if (list.some((e) => e.name.toLowerCase() === name.toLowerCase())) { ui.message = name + ' is already here.'; render(); return; }
	list.push({ client: 'local:' + name, name });
		keepName(namesStore, name);
		save();
	for (const peer of phones.keys()) welcome(peer);
	render();
}

/** The invite link, copied (or shared, where the phone can). */
function copyInvite() {
	if (!saved.net) return;
	inviteTo(saved.net.room);
}
function inviteTo(room: string) {
	const url = joinUrl(room);
	const nav = navigator as Navigator & { share?: (d: { url: string; title: string }) => Promise<void> };
	if (nav.share && matchMedia('(pointer: coarse)').matches) { void nav.share({ url, title: 'Join my Grimoire lobby' }).catch(() => {}); return; }
	void copyText(url, 'The link is copied. Paste it in a message.');
}

/** Deal from the lobby: everyone in it gets the seat in its order. */
function dealFromLobby() {
	const names = lobby().map((e) => e.name);
	const made = act({ type: 'create', names, scriptId: chosenId() });
	if (!made || !saved.net) return;
	saved.net.claims = {};
	lobby().forEach((e, i) => { if (!e.client.startsWith('local:')) saved.net!.claims[e.client] = state.order[i]; });
	save();
	for (const peer of phones.keys()) welcome(peer);
	render();
}

/** The host's lobby, a page of its own: the code, who has joined, the script, then deal. */
function hostLobbyPage(): Row[] {
	if (ui.customOpen) return customPage();
	if (ui.scriptsOpen) {
		const close = () => { ui.scriptsOpen = false; render(); };
		return scriptPage(close, 'Back to the lobby', ['Lobby', close]);
	}
	const net = saved.net!;
	const list = lobby();
	const online = new Set([...phones.entries()].filter(([peer]) => link?.peers.get(peer)?.open).map(([, c]) => c));
	const status = linkStatus === 'open' ? 'Open: players can join' : linkStatus === 'connecting' ? 'Opening the room...' : trouble(linkDetail);
	const rows: Row[] = [...pageHead('Lobby'), rubric('Room code'), roomCodeRow(net.room), ...lineRows(status),
		...prose('Players open this app, tap Join a lobby, and type the code and their name.', 'dim'),
		buttonBlock([btn('Invite link', copyInvite)]), endPanel(),
		...hallTalk(),
		rubric('Players - ' + list.length)];
	// (the circle stands straight under its heading, so the two turn the page together)
	if (!list.length) rows.push(...prose('5 to 15 to play.', 'dim'), row(txt('Waiting for players to join...', 'dim')));
	else {
		const local = (e: (typeof list)[number]) => e.client.startsWith('local:');
		const away = list.filter((e) => !local(e) && !online.has(e.client));
		rows.push(...seatingRows(list, (e) => ({ name: e.name, dim: away.includes(e) }), setLobby, (e) => dropFromLobby(e.client)));
		const phoneless = list.filter(local).map((e) => e.name);
		if (phoneless.length) rows.push(...prose('No phone: ' + phoneless.join(', ') + '.', 'dim'));
		if (away.length) rows.push(...prose('Away: ' + away.map((e) => e.name).join(', ') + '.', 'evil'), buttonBlock([btn('Leave out those away', () => { setLobby(list.filter((e) => !away.includes(e))); }, { style: 'quiet' })]));
	}
	rows.push(field('add-name', 'Add someone without a phone', '', addLocal, 14, 'tap to type a name'), ...namesAgain(list.map((e) => e.name), addLocal), ...recordingNote(), endPanel());
	const n = list.length, ok = n >= 5 && n <= 15;
	return [
		...rows,
		...messageRows(),
		rubric('The Script'),
		...chosenSummary(),
		buttonBlock([btn('Choose the script', () => { ui.scriptsOpen = true; render(); }, { width: INNER })]),
		endPanel(),
		clocksEntry(),
		soundEntry(),
		buttonBlock([btn(ok ? 'Choose the characters - ' + n + ' players' : n < 5 ? 'Need ' + (5 - n) + ' more player' + (5 - n === 1 ? '' : 's') : 'Too many players (15 at most)', dealFromLobby, { style: 'primary', disabled: !ok, width: INNER })])
	];
}

/** The script id a new game would be played on: the chosen one, or the custom one as it stands. */
function chosenId(): string {
	return ui.scriptId === 'custom' ? G.customScriptId(ui.customIds, ui.customName) : ui.scriptId;
}

/** The chosen script, if it can be played (a custom one may still be empty). */
function chosenScript(): Script | null {
	try { return G.getScript(chosenId()); } catch { return null; }
}

// ---- the script page: the library, My scripts, search and a random draw ----------------

/** One of My scripts: a custom script kept in this browser under its name. */
interface MyScript { name: string; ids: CharacterId[] }
const MINE_KEY = 'grimoire.myScripts';
function myScripts(): MyScript[] {
	try {
		const v = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]');
		if (!Array.isArray(v)) return [];
		return v.filter((x) => x && typeof x.name === 'string' && Array.isArray(x.ids))
			.map((x) => ({ name: x.name, ids: x.ids.filter((id: string) => G.CATALOG.some((c) => c.id === id)) }));
	} catch { return []; }
}
function setMyScripts(v: MyScript[]) {
	try { localStorage.setItem(MINE_KEY, JSON.stringify(v)); } catch { /* private mode: kept for this visit only */ }
}

/** The choice of script survives a reload. */
const CHOICE_KEY = 'grimoire.scriptChoice';
try {
	const c = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null');
	if (c && typeof c.scriptId === 'string' && (c.scriptId === 'custom' || G.SCRIPTS[c.scriptId] || G.libraryEntry(c.scriptId))) {
		ui.scriptId = c.scriptId;
		if (Array.isArray(c.customIds)) ui.customIds = c.customIds.filter((id: string) => G.CATALOG.some((x) => x.id === id));
		if (typeof c.customName === 'string') ui.customName = c.customName;
	}
} catch { /* none kept */ }
function keepChoice() {
	try { localStorage.setItem(CHOICE_KEY, JSON.stringify({ scriptId: ui.scriptId, customIds: ui.customIds, customName: ui.customName })); } catch { /* private mode */ }
}

/** A script as the page lists it: from the library, or one of My scripts. */
interface Listed { id: string; name: string; author: string; size: 'full' | 'teensy'; level?: G.LibraryEntry['level']; about: string; ids: CharacterId[]; kind: G.LibraryEntry['kind'] | 'mine'; entry?: G.LibraryEntry; mine?: MyScript }
const LEVEL: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

/** How many of each team: "13 Townsfolk, 4 Outsiders, 4 Minions, 1 Demon". */
function teamCounts(ids: CharacterId[]): string {
	const of = (t: G.Team) => ids.filter((id) => G.CATALOG.find((c) => c.id === id)?.team === t).length;
	const say = (n: number, one: string) => `${n} ${one}${n === 1 || one === 'Townsfolk' ? '' : 's'}`;
	return [say(of('townsfolk'), 'Townsfolk'), say(of('outsider'), 'Outsider'), say(of('minion'), 'Minion'), say(of('demon'), 'Demon')].join(', ');
}

function listedOf(e: G.LibraryEntry): Listed {
	// An edition (and Laissez un Faire) plays its own definition; the rest their lists.
	const ids = G.SCRIPTS[e.id] ? G.SCRIPTS[e.id].characters.map((c) => c.id) : G.libraryChars(e);
	return { id: e.id, name: e.name, author: e.author, size: e.size, level: e.level, about: e.about, ids, kind: e.kind, entry: e };
}
function listedMine(m: MyScript): Listed {
	const small = m.ids.length <= 13;
	return { id: G.customScriptId(m.ids, m.name), name: m.name, author: 'you', size: small ? 'teensy' : 'full', about: `Your own script of ${m.ids.length} characters: ${teamCounts(m.ids)}.`, ids: m.ids, kind: 'mine', mine: m };
}
// The editions in the order they are learnt; the rest most favourited first.
const EDITION_ORDER = ['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'];
const LISTED = G.LIBRARY.map(listedOf).sort((a, b) => (EDITION_ORDER.indexOf(a.id) + 1 || 99) - (EDITION_ORDER.indexOf(b.id) + 1 || 99));
const allListed = (): Listed[] => [...LISTED, ...myScripts().map(listedMine)];
const favourites = (): Listed[] => FAVOURITES.flatMap((id) => LISTED.filter((l) => l.id === id));

/** Every word of the search must be in the script's name, maker, words about it, or one of its characters. */
const searchText = new Map<string, string>();
function matches(l: Listed, q: string): boolean {
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);
	if (!words.length) return true;
	let t = searchText.get(l.id);
	if (!t) {
		const names = [...l.ids, ...(l.entry?.travellers ?? '').split(' '), ...(l.entry?.fabled ?? '').split(' ')]
			.map((id) => G.CATALOG.find((c) => c.id === id)?.name ?? G.FABLED.find((f) => f.id === id)?.name ?? id.replace(/-/g, ' '));
		t = [l.name, l.author, l.about, LEVEL[l.level ?? ''] ?? '', l.size === 'teensy' ? 'teensyville teensy small' : 'full', ...names].join(' ').toLowerCase().replace(/[’']/g, '');
		searchText.set(l.id, t);
	}
	return words.every((w) => t!.includes(w.replace(/[’']/g, '')));
}

const isChosen = (l: Listed) => (l.mine ? ui.scriptId === 'custom' && ui.customName === l.mine.name && ui.customIds.join() === l.mine.ids.join() : ui.scriptId === l.id);

function choose(l: Listed) {
	if (l.mine) { ui.scriptId = 'custom'; ui.customIds = [...l.mine.ids]; ui.customName = l.mine.name; }
	else ui.scriptId = l.id;
	ui.confirmDelete = '';
	keepChoice();
	render();
}

/** The sections of the script page, each a page of its own under the one it is opened from. */
type ScriptView = '' | 'find' | 'favourites' | 'official' | 'editions' | 'teensy' | 'featured' | 'popular' | 'mine' | 'random' | 'search';
const VIEW: Record<ScriptView, { name: string; up: ScriptView }> = {
	'': { name: 'The script', up: '' }, find: { name: 'Find a script', up: '' }, favourites: { name: 'Favourites', up: '' }, official: { name: 'Official scripts', up: '' }, editions: { name: 'The three editions', up: 'official' },
	teensy: { name: 'Teensyville', up: 'official' }, featured: { name: 'Carousel and featured', up: 'official' }, popular: { name: 'Popular scripts', up: '' },
	mine: { name: 'My scripts', up: '' }, random: { name: 'Draw at random', up: '' }, search: { name: 'Search', up: '' }
};
const seeScripts = (v: ScriptView) => () => { ui.scriptView = v; ui.scriptDetail = ''; ui.confirmDelete = ''; render(); };

/** A script in a list: tapped to open its own page. */
function scriptRow(l: Listed): Row {
	const meta = [l.size === 'teensy' ? 'Teensyville' : 'Full', LEVEL[l.level ?? ''], `${l.ids.length} characters`, l.author && l.author !== 'you' && l.kind !== 'edition' && l.kind !== 'official' ? 'by ' + l.author : ''].filter(Boolean).join(' \u00b7 ');
	const on = isChosen(l);
	return entryRow(scriptEmblem(l.id), on ? '\u221a ' + l.name : l.name, meta, () => { ui.scriptDetail = l.id; render(); }, on ? 'on' : undefined);
}

/** The chosen script, in short (the lobby shows this). */
function chosenSummary(): Row[] {
	const sc = chosenScript();
	const e = G.libraryEntry(ui.scriptId);
	if (!sc) return prose('A custom script with no characters yet.', 'dim');
	return [row(txt(sc.name, 'rubric')), ...prose(e ? e.about : `Your own script of ${sc.characters.length} characters: ${teamCounts(sc.characters.map((c) => c.id))}.`, 'dim')];
}

/** Copy a script into the custom one and open it to change. */
function editScript(ids: CharacterId[], name: string, own: boolean) {
	if (ui.scriptId !== 'custom' || ui.customIds.join() !== ids.join()) { ui.customIds = [...ids]; ui.customName = own ? name : name + ' (mine)'; }
	ui.scriptId = 'custom'; ui.customOpen = true; ui.scriptView = ''; ui.scriptDetail = '';
	keepChoice(); render();
}

const lookAtScript = (id: string) => () => { ui.lookAt = id; ui.reading = true; render(); };
const shareScript = (id: string) => () => { ui.lookAt = id; ui.sharing = true; render(); };

/** One script on a page of its own: what it is, and in the corners the way back and the choice of it. */
function scriptDetail(l: Listed): Row[] {
	const e = l.entry;
	const close = () => { ui.scriptDetail = ''; ui.confirmDelete = ''; render(); };
	const rows: Row[] = [{ ...navRow(VIEW[ui.scriptView].name, close), cls: 'keep' }, scriptLogo(scriptEmblem(l.id), l.name)];
	const meta = [l.author && l.author !== 'you' ? 'by ' + l.author : l.mine ? 'your own' : '', l.size === 'teensy' ? 'Teensyville (5-6 players)' : 'Full', LEVEL[l.level ?? '']].filter(Boolean).join(' \u00b7 ');
	rows.push(...prose(meta, 'dim'), ...prose(`${l.ids.length} characters: ${teamCounts(l.ids)}.`, 'dim'), blank(), ...prose(l.about));
	const named = (list: string | undefined, of: { id: string; name: string }[]) => (list ?? '').split(' ').filter(Boolean).map((id) => of.find((x) => x.id === id)?.name ?? id).join(', ');
	if (e?.fabled) rows.push(...prose('Fabled: ' + named(e.fabled, G.FABLED) + ' (ready on the Fabled page).', 'dim'));
	if (e?.loric) rows.push(...prose('Loric: ' + named(e.loric, G.LORIC) + '.', 'dim'));
	for (const r of e?.rules ?? []) rows.push(...prose('House rule: ' + r, 'dim'));
	if (e && !G.SCRIPTS[e.id] && l.ids.some((id) => !G.isModelled(id))) rows.push(...prose('Some of its characters are not built into this book yet: you resolve those by hand.', 'dim'));
	rows.push(blank(), buttonBlock([
		btn('Characters', lookAtScript(l.id), { style: 'quiet' }),
		btn('Share', shareScript(l.id), { style: 'quiet' }),
		btn(l.mine ? 'Edit' : 'Copy and edit', () => editScript(l.ids, l.name, !!l.mine), { style: 'quiet' })
	]));
	if (l.mine) rows.push(buttonBlock([btn(ui.confirmDelete === l.name ? 'Sure? Delete it' : 'Delete', () => {
		if (ui.confirmDelete !== l.name) { ui.confirmDelete = l.name; render(); return; }
		setMyScripts(myScripts().filter((x) => x.name !== l.name)); close();
	}, { style: ui.confirmDelete === l.name ? 'danger' : 'quiet' })]));
	rows.push(endPanel(), footButtons(backWay(close), btn(isChosen(l) ? 'Keep this one \u203a' : 'Choose this \u203a', () => { choose(l); ui.scriptView = ''; ui.scriptDetail = ''; render(); }, { style: 'primary' })));
	return rows;
}

/** A row of choices to narrow a list (size, level, where from). */
function filterRow<T extends string>(label: string, now: T, opts: [T, string][], set: (v: T) => void): Row[] {
	return [row(txt(label, 'dim')), tagsRow('tags', opts.map(([v, l]) => ({ label: l, on: now === v, act: () => { set(v); render(); } })))];
}
const sizeOk = (l: Listed) => ui.scriptSize === 'any' || l.size === ui.scriptSize;
const levelOk = (l: Listed) => ui.scriptLevel === 'any' || l.level === ui.scriptLevel;
const SIZES: [typeof ui.scriptSize, string][] = [['any', 'Any'], ['full', 'Full'], ['teensy', 'Teensy']];
const LEVELS: [typeof ui.scriptLevel, string][] = [['any', 'Anyone'], ['beginner', 'New'], ['intermediate', 'Some'], ['advanced', 'Expert']];

/** What the finder was last asked is kept: the same people tend to come again. */
const FIND_KEY = 'grimoire.find';
try {
	const v = JSON.parse(localStorage.getItem(FIND_KEY) ?? 'null');
	if (v && G.TABLE_ORDER.includes(v.table)) ui.find = { players: Number.isInteger(v.players) ? Math.max(G.MIN_PLAYERS, Math.min(G.MAX_PLAYERS, v.players)) : null, table: v.table, more: false };
} catch { /* nothing kept */ }

/** The script finder: how many, how much they have played, and what to play. */
function findRows(): Row[] {
	const f = ui.find, down = lobby().length, n = f.players ?? (down >= G.MIN_PLAYERS && down <= G.MAX_PLAYERS ? down : 7);
	const set = (v: Partial<typeof f>) => {
		Object.assign(f, { more: false }, v);
		try { localStorage.setItem(FIND_KEY, JSON.stringify({ players: f.players, table: f.table })); } catch { /* private mode */ }
		render();
	};
	const all = G.findScripts(n, f.table), list = (x: G.Found) => LISTED.find((l) => l.id === x.entry.id)!, best = all[0], top = list(best), later = G.nextAfter(n, f.table, best.entry.id);
	const pick = () => { choose(top); ui.scriptView = ''; ui.scriptDetail = ''; render(); };
	return [
		rubric('How many'), as({ k: 'choose', items: [{ label: 'Players', value: String(n), step: (d) => set({ players: Math.max(G.MIN_PLAYERS, Math.min(G.MAX_PLAYERS, n + d)) }) }] }, blank()),
		...prose(`${G.dealtTo(n)}.`, 'dim'), endPanel(),
		rubric('Have they played'), buttonBlock(G.TABLE_ORDER.map((t) => btn(G.TABLES[t].name, () => set({ table: t }), { style: t === f.table ? 'on' : 'quiet' }))), ...prose(G.TABLES[f.table].about, 'dim'), endPanel(),
		rubric('Play this'), scriptRow(top), ...prose(top.about), ...best.why.flatMap((w) => prose(w, 'dim')), buttonBlock([btn('Characters', lookAtScript(top.id), { style: 'quiet' }), btn('Share', shareScript(top.id), { style: 'quiet' })]), endPanel(),
		rubric('Or one of these'), ...all.slice(1, f.more ? 10 : 4).map((x) => scriptRow(list(x))),
		...(f.more ? [] : [buttonBlock([btn('More like these', () => { f.more = true; render(); }, { style: 'quiet' })])]), endPanel(),
		...(later ? [rubric('For the next time'), ...prose('When they have a few games behind them:', 'dim'), scriptRow(list(later)), endPanel()] : []),
		rubric('To help them'), ...G.TIPS[f.table].flatMap((t) => prose(t)), endPanel(),
		onward(`Choose ${top.name}`, pick)
	];
}

/**
 * Choosing the script, as menus within menus: the first page holds what is chosen and the ways to choose
 * another (official, popular, your own, at random, by search), and fits the screen. A list turns its pages
 * under a head that stays; a script opens on a page of its own, where it is chosen.
 */
function scriptPage(next: () => void = () => { ui.setup = 'players'; render(); }, nextLabel = 'Next: the players', home: [string, () => void] = ['Home', () => go('')]): Row[] {
	const open = ui.scriptDetail ? allListed().find((l) => l.id === ui.scriptDetail) : undefined;
	if (open) return scriptDetail(open);
	const view = ui.scriptView;
	if (!view) {
		const sc = chosenScript();
		const ids = sc?.characters.map((c) => c.id) ?? [];
		const rows: Row[] = [{ ...navRow(home[0], home[1]), cls: 'keep' }, mainRubric('The script'), ...messageRows()];
		rows.push(scriptLogo(scriptEmblem(sc?.id ?? ''), sc?.name ?? 'No characters yet'));
		if (sc) rows.push(...prose(`${ids.length} characters: ${teamCounts(ids)}.`, 'dim'));
		rows.push(buttonBlock(sc ? [
			btn('Characters', lookAtScript(sc.id), { style: 'quiet' }),
			btn('Share', shareScript(sc.id), { style: 'quiet' }),
			btn(ui.scriptId === 'custom' ? 'Edit' : 'Copy and edit', () => editScript(ids, sc.name, ui.scriptId === 'custom'), { style: 'quiet' })
		] : [btn('Edit the custom script', () => { ui.customOpen = true; render(); })]));
		// (our picks first, as one button: a sixth tile would crowd the page's heading)
		rows.push(buttonBlock([btn('Find the right script for us', seeScripts('find'), { width: INNER })]));
		rows.push(buttonBlock([btn(favourites().length === 1 ? 'Favourite: ' + favourites()[0].name : 'Our favourites (' + favourites().length + ')', seeScripts('favourites'), { width: INNER, style: favourites().some(isChosen) ? 'on' : undefined })]),
			row(txt('Or choose from', 'dim')),
						entryRow(SECTION_EMBLEMS.official, 'Official', 'The editions, Teensyville, featured', seeScripts('official')),
			entryRow(SECTION_EMBLEMS.popular, 'Popular', 'The community\u2019s favourites', seeScripts('popular')),
			entryRow(SECTION_EMBLEMS.mine, `My scripts (${myScripts().length})`, 'Your own: make, change, delete', seeScripts('mine')),
			entryRow(SECTION_EMBLEMS.random, 'At random', 'Let the book choose', seeScripts('random')),
			entryRow(SECTION_EMBLEMS.search, 'Search', 'By name, maker or character', seeScripts('search')),
			endPanel(), onward(nextLabel, next, !sc));
		return rows;
	}
	const up = seeScripts(VIEW[view].up);
	const rows: Row[] = [...keptHead(VIEW[view].name, VIEW[VIEW[view].up].name, up)];
	const official = (kind: string, size?: string) => LISTED.filter((l) => l.kind === kind && (!size || l.size === size));
	const listed = (list: Listed[], none: string) => rows.push(...(list.length ? list.map(scriptRow) : prose(none, 'dim')));
	if (view === 'find') rows.push(...findRows());
	else if (view === 'official') {
		rows.push(
			entryRow(SECTION_EMBLEMS.editions, 'The three editions', 'The game as boxed: start with Trouble Brewing', seeScripts('editions'), official('edition').some(isChosen) ? 'on' : undefined),
			entryRow(SECTION_EMBLEMS.teensy, `Teensyville (${official('official', 'teensy').length})`, 'Small scripts for five or six players', seeScripts('teensy')),
			entryRow(SECTION_EMBLEMS.featured, `Featured (${official('official', 'full').length})`, 'Full scripts showing off newer characters', seeScripts('featured')));
	} else if (view === 'favourites') listed(favourites(), 'None yet.');
		else if (view === 'editions') listed(official('edition'), 'None.');
	else if (view === 'teensy') listed(official('official', 'teensy'), 'None.');
	else if (view === 'featured') listed(official('official', 'full'), 'None.');
	else if (view === 'popular') {
		rows.push(...filterRow('Size', ui.scriptSize, SIZES, (v) => { ui.scriptSize = v; }));
		rows.push(...filterRow('For', ui.scriptLevel, LEVELS, (v) => { ui.scriptLevel = v; }), blank());
		listed(LISTED.filter((l) => l.kind === 'popular' && sizeOk(l) && levelOk(l)), 'None of that kind.');
	} else if (view === 'mine') {
		rows.push(buttonBlock([
			btn('New script', () => { ui.scriptId = 'custom'; ui.customIds = []; ui.customName = ''; ui.customOpen = true; ui.scriptView = ''; keepChoice(); render(); }),
			btn('Random one', () => randomCustom(false), { style: 'quiet' })
		]));
		listed(myScripts().map(listedMine), 'None yet. On the custom script page, Save keeps it here.');
	} else if (view === 'search') {
		rows.push(field('script-search', 'Search every script', ui.scriptQuery, (v) => { ui.scriptQuery = v.trim(); render(); }, 40, 'a name, a maker or a character',
			(v) => { ui.scriptQuery = v.trim(); render(); }));
		if (ui.scriptQuery) {
			const found = allListed().filter((l) => matches(l, ui.scriptQuery));
			rows.push(...prose(found.length ? `${found.length} script${found.length === 1 ? '' : 's'} match.` : 'No script matches. Try a character\u2019s name, or fewer words.', 'dim'), ...found.map(scriptRow));
		} else rows.push(...prose('Type a script\u2019s name, who made it, or a character it holds.', 'dim'));
	} else {
		rows.push(...filterRow('From', ui.scriptFrom, [['all', 'All'], ['official', 'Official'], ['popular', 'Popular'], ['mine', 'Mine']], (v) => { ui.scriptFrom = v; }));
		rows.push(...filterRow('Size', ui.scriptSize, SIZES, (v) => { ui.scriptSize = v; }));
		rows.push(...filterRow('For', ui.scriptLevel, LEVELS, (v) => { ui.scriptLevel = v; }));
		const pool = allListed().filter((l) => (ui.scriptFrom === 'all' || (ui.scriptFrom === 'official' ? l.kind === 'official' || l.kind === 'edition' : l.kind === ui.scriptFrom)) && sizeOk(l) && (l.kind === 'mine' || levelOk(l)));
		rows.push(blank(), buttonBlock([btn(pool.length ? `Draw a script (from ${pool.length})` : 'No script fits', () => {
			const others = pool.filter((l) => !isChosen(l));
			const from = others.length ? others : pool;
			// (its page opens: choose it there, or go back and draw again)
			ui.scriptDetail = from[Math.floor(Math.random() * from.length)].id;
			render();
		}, { style: 'primary', width: INNER, disabled: !pool.length })]));
		rows.push(blank(), row(txt('Or new characters', 'dim')), ...prose('Dealt from every character the book knows. It may be wild; change it after.', 'dim'),
			buttonBlock([btn('Random full script', () => randomCustom(false)), btn('Random Teensyville', () => randomCustom(true))]));
	}
	rows.push(endPanel(), footButtons(backWay(up)));
	return rows;
}

/** A custom script of characters drawn at random: 13/4/4/4 (or 6/2/2/1 for five or six), then opened to edit. */
function randomCustom(teensy: boolean) {
	const counts: [G.Team, number][] = teensy ? [['townsfolk', 6], ['outsider', 2], ['minion', 2], ['demon', 1]] : [['townsfolk', 13], ['outsider', 4], ['minion', 4], ['demon', 4]];
	const ids: CharacterId[] = [];
	for (const [team, n] of counts) {
		const pool = G.CATALOG.filter((c) => c.team === team).map((c) => c.id);
		for (let k = 0; k < n && pool.length; k++) ids.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
	}
	ui.scriptId = 'custom';
	ui.customIds = ids;
	ui.customName = teensy ? 'Random Teensyville' : 'Random script';
	ui.customOpen = true;
	ui.scriptView = '';
	keepChoice();
	render();
}

/**
 * The circle the table is set by, with the ways of changing it. A tap picks a player up; a tap on another seat
 * puts them there, the others shuffling along; the arrows step them round a place at a time, changing places
 * with the neighbour. With nobody picked up, the same place offers the sheet to send the players, with their
 * names round its circle. `keep` takes the new order.
 */
function seatingRows<T>(list: T[], face: (t: T) => { name: string; dim?: boolean }, keep: (next: T[]) => void, drop: (t: T) => void): Row[] {
	const n = list.length, at = ui.seatPick < n ? ui.seatPick : -1;
	const tap = (i: number) => {
		if (at < 0 || at === i) { ui.seatPick = at === i ? -1 : i; return render(); }
		const next = [...list];
		next.splice(i, 0, ...next.splice(at, 1));
		ui.seatPick = -1;
		keep(next);
	};
	const step = (dir: 1 | -1) => () => {
		const to = (at + dir + n) % n, next = [...list];
		[next[at], next[to]] = [next[to], next[at]];
		ui.seatPick = to;
		keep(next);
	};
	return [
		seatingRow(list.map(face), at, ['clockwise', 'from your left'], tap),
		...prose(at < 0 ? 'Tap a player to move or remove them.' : `${face(list[at]).name}: tap their seat, or step them round.`, at < 0 ? 'dim' : 'gold'),
		buttonBlock(at < 0 ? [btn('Send the players this circle’s sheet', () => {
			Object.assign(ui, { sharing: true, shareCircle: true, lookAt: '' });
			render();
		}, { width: INNER, disabled: n < 5 || n > 15 })] : [
			btn('Back one', step(-1), { disabled: n < 2 }),
						btn('On one', step(1), { disabled: n < 2 }),
			btn('Remove', () => { const gone = list[at]; ui.seatPick = -1; drop(gone); })
		])
	];
}

/** Names played with before and not at this table, tapped to seat them (or, forgetting, to drop them). */
function namesAgain(present: string[], add: (name: string) => void, also: Button[] = []): Row[] {
	// (six at a time, so the page does not turn; "More names" goes round the rest, the latest first)
	const all = otherNames(namesStore, present, 60);
	const from = ui.namePage * 6 < all.length ? ui.namePage * 6 : 0, others = all.slice(from, from + 6);
	if (!others.length) ui.forgetting = false;
	const rows: Row[] = [];
	if (others.length) rows.push(...prose(ui.forgetting ? 'Tap a name to forget it.' : 'Played before: tap to seat them.', ui.forgetting ? 'gold' : 'dim'),
		...tickGrid(others.map((n) => ({ label: n, on: false, act: () => { if (ui.forgetting) { forgetName(namesStore, n); render(); } else add(n); } })), others.every((n) => n.length <= 8) ? 3 : 2, INNER));
	const more = all.length > 6 ? [btn('More names', () => { ui.namePage = from + 6 < all.length ? from / 6 + 1 : 0; render(); }, { style: 'quiet' })] : [];
	const buttons = [...also, ...more, ...(others.length ? [btn(ui.forgetting ? 'Done' : 'Forget a name', () => { ui.forgetting = !ui.forgetting; render(); }, { style: ui.forgetting ? 'primary' : 'quiet' })] : [])];
	if (buttons.length) rows.push(...buttonRows(buttons));
	return rows;
}

/** The second page: the players' names, round the table from the Storyteller's left. */
function playersPage(): Row[] {
	const toScript = () => { ui.setup = 'script'; ui.seatPick = -1; render(); };
	const rows: Row[] = [...keptHead('The players', 'The script', toScript)];
	const names = ui.names.split('\n').map((x) => x.trim()).filter(Boolean);
	if (ui.casting && saved.net) return botsPage(names, (next) => { ui.names = next.join('\n'); keepTable(namesStore, next); render(); });
	// (once someone is seated the circle says it itself, and the room is wanted for the names)
	if (!names.length) rows.push(...prose('Name the players clockwise, starting from the one on your left. 5 to 15 players.', 'dim'));
	const keep = (next: string[]) => { ui.names = next.join('\n'); keepTable(namesStore, next); ui.clearAsk = false; render(); };
	if (names.length) rows.push(...seatingRows(names, (nm) => ({ name: nm }), keep, (nm) => { const at = names.indexOf(nm); keep(names.filter((_, k) => k !== at)); }));
	const n = names.length, come = realNet() ? lobby().filter((e) => [...phones].some(([q, c]) => c === e.client && isReal(q)) && !names.some((x) => x.toLowerCase() === e.name.toLowerCase())).map((e) => e.name) : [];
	if (come.length) rows.push(...prose(`In the lobby: ${come.join(', ')}.`, 'gold'), buttonBlock([btn(come.length === 1 ? `Seat ${come[0]}` : `Seat all ${come.length}`, () => keep([...names, ...come]), { style: 'primary' })]));
	rows.push(field('names', 'Add a player', '', (v) => { const add = v.split(',').map((x) => x.trim()).filter(Boolean); keep([...names, ...add]); }, 14, 'tap to type a name'));
		rows.push(...namesAgain(names, (nm) => keep([...names, nm]), names.length > 1 ? [btn(ui.clearAsk ? 'Sure? Clear all' : 'Clear the table', () => { if (ui.clearAsk) keep([]); else { ui.clearAsk = true; render(); } }, { style: ui.clearAsk ? 'danger' : 'quiet' })] : []));
	rows.push(...messageRows(), ...recordingNote(), endPanel(), ...botRows(names, keep), ...tellerChoice(names), clocksEntry(), soundEntry(), ...(link && realNet() ? hallTalk() : []));
	const sc = chosenScript(), range = sc && G.playerRange(sc);
	if (range && n > range[1] && n <= 15) rows.push(...prose(`${sc.name} is made for ${range[0]} to ${range[1]} players: with ${n} there is little left to bluff. A bigger script would suit you better.`, 'gold'));
	rows.push(onward(n < 5 ? `Need ${5 - n} more` : n > 15 ? 'Too many (15 at most)' : 'Next: the characters', () => {
		if (act({ type: 'create', names, scriptId: saved.net?.teller ? botScriptId(n) : chosenId() })) { ui.setup = 'characters'; seatLobby(); render(); }
	}, n < 5 || n > 15, toScript));
	return rows;
}

/**
 * Building a custom script, on a page of its own: its name; a script to start from (any of the
 * library, found by search); then its characters, ticked on and off a team at a time or found
 * by a search over every character. Gold ones the app runs; the rest you resolve by hand. Save
 * keeps it in My scripts.
 */
function customPage(): Row[] {
	const done = () => { ui.customOpen = false; ui.customSaved = false; if (ui.customIds.length) ui.scriptId = 'custom'; keepChoice(); render(); };
	const teams: [string, G.Team][] = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demons', 'demon']];
	const on = new Set(ui.customIds);
	const changed = () => { ui.customSaved = false; keepChoice(); render(); };
	const toggle = (id: CharacterId) => { ui.customIds = on.has(id) ? ui.customIds.filter((x) => x !== id) : [...ui.customIds, id]; changed(); };
	const rows: Row[] = [...pageHead('Custom script', ['Done', done])];
	rows.push(field('custom-name', 'Its name', ui.customName, (v) => { ui.customName = v.trim(); changed(); }, 40, 'tap to name it'));

	// A script to start from: the editions and a few favourites at hand, any other by searching.
	rows.push(rubric('Start from a script'));
	rows.push(field('template-search', 'Search scripts to copy', ui.templateQuery, (v) => { ui.templateQuery = v.trim(); render(); }, 40, 'a name, a maker or a character',
		(v) => { ui.templateQuery = v.trim(); render(); }));
	const load = (l: Listed) => { ui.customIds = [...l.ids]; if (!ui.customName) ui.customName = l.name + ' (mine)'; ui.templateQuery = ''; changed(); };
	if (ui.templateQuery) {
		const found = allListed().filter((l) => matches(l, ui.templateQuery));
		if (!found.length) rows.push(...prose('No script matches.', 'dim'));
		// Each with its first sentence only: the page is for building, the script page for reading.
		for (const l of found.slice(0, 6)) rows.push(...tickGrid([{ label: l.name, on: false, tone: 'gold', act: () => load(l) }], 1),
			...prose([l.kind === 'mine' ? 'yours' : l.author ? 'by ' + l.author : '', `${l.ids.length} characters`, l.about.split(/(?<=.) /)[0]].filter(Boolean).join(' · '), 'dim'));
		if (found.length > 6) rows.push(...prose(`and ${found.length - 6} more: add a word to narrow it.`, 'dim'));
	} else {
		const handy = [...LISTED.filter((l) => l.kind === 'edition'), ...LISTED.filter((l) => l.kind === 'popular').slice(0, 3)];
		rows.push(...prose('Tap one to copy its characters here, then change them.', 'dim'),
			...buttonRows([...handy.map((l) => btn(l.name, () => load(l), { style: 'quiet' })), btn('Empty', () => { ui.customIds = []; changed(); }, { style: 'quiet' })]));
	}
	rows.push(endPanel());

	rows.push(rubric('Characters'));
	rows.push(...prose(`${ui.customIds.length} on the script: ${teamCounts(ui.customIds)}. Tick a name to put it on or take it off; gold ones have their rules built in.`, 'dim'));
	rows.push(field('char-search', 'Search characters', ui.charQuery, (v) => { ui.charQuery = v.trim(); render(); }, 30, 'a name, a team or a word of an ability',
		(v) => { ui.charQuery = v.trim(); render(); }));
	const TEAM_WORD: Record<string, string> = { townsfolk: 'townsfolk', outsider: 'outsider outsiders', minion: 'minion minions evil', demon: 'demon demons evil' };
	if (ui.charQuery) {
		const words = ui.charQuery.toLowerCase().split(/\s+/).filter(Boolean);
		const found = G.CATALOG.filter((c) => { const t = `${c.name} ${TEAM_WORD[c.team] ?? c.team} ${c.ability}`.toLowerCase(); return words.every((w) => t.includes(w)); })
			.sort((a, b) => Number(on.has(b.id)) - Number(on.has(a.id)) || a.name.localeCompare(b.name));
		const team = (c: G.CharacterDef) => ({ townsfolk: 'Townsfolk', outsider: 'Outsider', minion: 'Minion', demon: 'Demon' } as Record<string, string>)[c.team] ?? c.team;
		if (!found.length) rows.push(...prose('No character matches.', 'dim'));
		// A few: each with what it does. Many: names only, to tick.
		else if (found.length <= 8) for (const c of found) rows.push(...tickGrid([{ label: `${c.name} (${team(c)})`, on: on.has(c.id), tone: G.isModelled(c.id) ? 'gold' : undefined, act: () => toggle(c.id) }], 1), ...prose(c.ability, 'dim'));
		else rows.push(...prose(`${found.length} match.`, 'dim'), ...tickGrid(found.map((c) => ({ label: c.name, on: on.has(c.id), tone: G.isModelled(c.id) ? 'gold' : undefined, act: () => toggle(c.id) }))));
		rows.push(buttonBlock([btn('Clear the search', () => { ui.charQuery = ''; render(); }, { style: 'quiet' })]));
	} else {
		// One team at a time, a line a character in two columns: those on the script first.
		const count = (t: G.Team) => ui.customIds.filter((id) => G.CATALOG.find((c) => c.id === id)?.team === t).length;
		const team = ui.customTeam;
		rows.push(tabStrip(teams.map(([l, t]) => ({ label: `${l.slice(0, 5)} ${count(t)}`, on: team === t, act: () => { ui.customTeam = t; render(); } }))));
		const of = G.CATALOG.filter((c) => c.team === team).sort((a, b) => Number(on.has(b.id)) - Number(on.has(a.id)) || a.name.localeCompare(b.name));
		rows.push(...tickGrid(of.map((c) => ({ label: c.name, on: on.has(c.id), tone: G.isModelled(c.id) ? 'gold' : undefined, act: () => toggle(c.id) }))));
	}
	rows.push(endPanel());

	// Keep it: in My scripts, under its name (a script of the same name is replaced).
	const name = ui.customName || 'Untitled script';
	rows.push(buttonBlock([btn(ui.customSaved ? 'Saved in My scripts' : 'Save to My scripts', () => {
		setMyScripts([...myScripts().filter((m) => m.name !== name), { name, ids: [...ui.customIds] }]);
		ui.customName = name; ui.customSaved = true; keepChoice(); render();
	}, { width: INNER, disabled: !ui.customIds.length, style: ui.customSaved ? 'on' : undefined })]));
	rows.push(endPanel(), onward('Done', done));
	return rows;
}

function art(): Row[] {
	return [titleRow(), row(txt(center('Blood on the Clocktower', COLS), 'rubric')), row(txt(center('a Storyteller’s companion', COLS), 'dim'))];
}

function escapeHtml(s: string) {
	return s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function draftCounts(d: Draft) {
	const sc = script();
	const have = { townsfolk: 0, outsider: 0, minion: 0, demon: 0 };
	for (const c of d.selected) have[G.charDef(sc, c).team as keyof typeof have]++;
	const brew = d.selected.includes('alchemist') ? d.brew : null;
	if (d.monsta) have.demon = 1;
	const options = G.allowedCompositions(sc, state.seats.length, [...d.selected, ...(brew && !G.UNBREWED.has(brew) ? [brew] : []), ...(d.monsta ? ['lil-monsta'] : [])]).map((c) => (d.monsta ? { ...c, demon: 1 } : c));
	const off = (c: typeof have) => Math.abs(c.townsfolk - have.townsfolk) + Math.abs(c.outsider - have.outsider) + Math.abs(c.minion - have.minion) + Math.abs(c.demon - have.demon);
	const want = options.reduce((a, b) => (off(b) < off(a) ? b : a));
	return { want, have };
}

/** The Marionette always sits beside the Demon: whatever moves, it follows. */
function keepMarionette(d: Draft) {
	const sc = script();
	d.placed = G.seatEvil(sc, d.placed, state.order.length ? state.order : state.seats.map((x) => x.id));
}

function tapDraftSeat(id: SeatId) {
	const d = flow().draft!;
	if (ui.picks.length === 1 && ui.picks[0] !== id) {
		// Two seats: swap their tokens.
		const a = ui.picks[0];
		[d.placed[a], d.placed[id]] = [d.placed[id], d.placed[a]];
		keepMarionette(d);
		ui.picks = [];
	} else {
		ui.picks = ui.picks[0] === id ? [] : [id];
	}
	save();
	render();
}

/** Those chosen who have no seat yet (there are many of a Legion). */
function unseated(d: Draft): CharacterId[] {
	const left = [...d.placed];
	return d.selected.filter((c) => { const at = left.indexOf(c); if (at < 0) return true; left[at] = null; return false; });
}
/** How many of the table are Legion: most of it. */
function legionCount(d: Draft, n: number) {
	const good = d.selected.filter((c) => c !== 'legion');
	d.selected = [...good, ...Array.from({ length: n }, () => 'legion')];
	d.placed = state.seats.map(() => null);
	save(); render();
}
/** One, two or three Village Idiots. */
function idiotCount(d: Draft, n: number) {
	d.selected = [...d.selected.filter((c) => c !== 'village-idiot'), ...Array.from({ length: n }, () => 'village-idiot')];
	let seen = 0;
	d.placed = d.placed.map((c) => (c === 'village-idiot' && ++seen > n ? null : c));
	d.drunkIdiot = null;
	save(); render();
}
function tapDraftCharacter(c: CharacterId) {
	const d = flow().draft!;
	const seat = ui.picks[0];
	// Nobody is dealt Lil' Monsta: it is in the game or not, in the Demon's place.
	if (c === 'lil-monsta') {
		d.monsta = !d.monsta;
		if (d.monsta) { d.selected = d.selected.filter((x) => G.charDef(script(), x).team !== 'demon' && x !== 'atheist' && x !== 'summoner'); d.placed = d.placed.map((p) => (p && d.selected.includes(p) ? p : null)); d.bluffs = []; }
		save(); return render();
	}
	// Most of the table is Legion, and there are no Minions.
	if (c === 'legion' && !(seat !== undefined && d.selected.includes(c))) {
		if (d.selected.includes(c)) { d.selected = d.selected.filter((x) => x !== c); d.placed = d.placed.map((p) => (p === c ? null : p)); save(); return render(); }
		d.monsta = false;
		d.selected = d.selected.filter((x) => G.teamAlignment(G.charDef(script(), x).team) === 'good' && x !== 'atheist');
		return legionCount(d, G.allowedCompositions(script(), state.seats.length, ['legion'])[0].demon);
	}
	// With the Atheist nobody is evil.
	if (c === 'atheist' && !d.selected.includes(c)) { d.monsta = false; d.selected = d.selected.filter((x) => G.teamAlignment(G.charDef(script(), x).team) === 'good'); d.placed = d.placed.map((p) => (p && d.selected.includes(p) ? p : null)); d.bluffs = []; }
	if (seat !== undefined && (c === 'legion' || (c === 'village-idiot' && d.selected.includes(c)))) {
		// (another of them moves here, and whoever was here goes there)
		const from = d.placed.findIndex((p, i) => p === c && i !== seat), old = d.placed[seat];
		if (old !== c) { if (!unseated(d).includes(c) && from >= 0) d.placed[from] = old; d.placed[seat] = c; }
		ui.picks = [];
	} else if (seat !== undefined) {
		// Put this token on the chosen seat (taking it off anyone else).
		if (!d.selected.includes(c)) d.selected.push(c);
		d.placed = d.placed.map((p) => (p === c ? null : p));
		const old = d.placed[seat];
		d.placed[seat] = c;
		if (old && old !== 'legion' && old !== 'village-idiot' && !d.placed.includes(old)) d.selected = d.selected.filter((x) => x !== old);
		ui.picks = [];
	} else if (d.selected.includes(c)) {
		d.selected = d.selected.filter((x) => x !== c);
		d.placed = d.placed.map((p) => (p === c ? null : p));
	} else {
		d.selected.push(c);
		// (the Huntsman brings the Damsel, the Choirboy the King)
		const too = G.BRINGS[c];
		if (too && !d.selected.includes(too) && script().characters.some((x) => x.id === too)) d.selected.push(too);
	}
	if (!d.selected.includes('drunk')) d.drunkBelieves = null;
	if (d.drunkBelieves && d.selected.includes(d.drunkBelieves)) d.drunkBelieves = null;
	if (!d.selected.includes('marionette') || (d.marionetteBelieves && d.selected.includes(d.marionetteBelieves))) d.marionetteBelieves = null;
	if (d.brew && !G.brewable(script().id, d.selected).includes(d.brew)) d.brew = null;
	if (d.gift && d.selected.includes(d.gift)) d.gift = null;
	if (d.hermitBelieves && d.selected.includes(d.hermitBelieves)) d.hermitBelieves = null;
	d.bluffs = d.bluffs.filter((b) => !d.selected.includes(b));
	keepMarionette(d);
	save();
	render();
}

function randomDraft() {
	const deal = G.randomDeal(script(), state.seats.length, ++ui.seed);
	flow().draft = {
		selected: [...deal.characters],
		...(deal.monsta ? { monsta: true } : {}),
		placed: [...deal.characters],
		drunkBelieves: deal.drunkBelieves ?? null,
		marionetteBelieves: deal.marionetteBelieves ?? null,
		evilTwin: deal.evilTwin ?? null,
		brew: deal.brew ?? null,
		gift: deal.gift ?? null,
		hermitBelieves: deal.hermitBelieves ?? null,
		fauxPaw: deal.fauxPaw ?? null,
		evilTownsfolk: deal.evilTownsfolk ?? null,
		puzzled: deal.puzzled ?? null,
		drunkIdiot: deal.drunkIdiot ?? null,
		redHerring: deal.redHerring ?? null,
		bluffs: [...deal.bluffs]
	};
	ui.picks = [];
	save();
	render();
}

function shuffleDraft() {
	const d = flow().draft!;
	const rand = G.rng(++ui.seed);
	const a = [...d.selected];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	d.placed = state.seats.map((_, i) => a[i] ?? null);
	keepMarionette(d);
	d.redHerring = null;
	save();
	render();
}

/** While setting up a village game: the code to join with, and who has. */
function joiningRows(): Row[] {
	if (!link || !village) return [];
	const linked = new Set(Object.values(claims()));
	const phoneless = state.order.filter((id) => !linked.has(id)).map(name);
	return [
		rubric('The Room'),
		roomCodeRow(link.room),
		...prose(`Joining late? Player, type ${link.room} and the same name as their seat.`, 'dim'),
		...prose(phoneless.length ? `Without a phone (you run their turns): ${phoneless.join(', ')}` : 'Everyone is on their phone.', phoneless.length ? 'gold' : 'good'),
		...buttonRows([btn('Code, QR and seats', () => { if (villageGame()) ui.drawer = 'phones'; else ui.tab = 'phones'; render(); }, { style: 'quiet' })]),
		endPanel(), blank()
	];
}

/**
 * Setting the table once the seats exist, a page at a time: the characters (and what the Drunk and
 * the rest believe, and the Demon's bluffs), then the seats, then begin. The Fabled are a page aside.
 * `back` is the way off the first page: to the names, or the village's lobby.
 */
function draftScreen(back: [string, () => void]): Row[] {
	if (telling()) return tellerLobby(back);
	if (ui.setup === 'seats') return draftSeats();
	if (ui.setup === 'fabled') return fabledPage();
	return draftCharacters(back);
}

function draftCharacters(back: [string, () => void]): Row[] {
	const d = flow().draft!;
	const sc = script();
	const n = state.seats.length;
	const { want, have } = draftCounts(d);
	const rows: Row[] = [...pageHead('The characters', back), ...joiningRows()];
	rows.push(...prose(`${n} players. Choose who is in play, or take a random set.`, 'dim'));
	rows.push(...prose(([['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demon', 'demon']] as const).map(([label, k]) => `${label} ${have[k]}/${want[k]}`).join(' \u00b7 '), (['townsfolk', 'outsider', 'minion', 'demon'] as const).every((k) => have[k] === want[k]) ? 'good' : 'evil'));
	// A script short of Minions for this table (High Stakes Betting has none) is dealt with good players in
	// their places: its own rules for those seats are the Storyteller's to apply.
	const minions = G.charactersOfTeam(sc, 'minion').length, short = G.baseComposition(n).minion - minions;
	if (short > 0) {
		rows.push(...prose(`${minions ? `Only ${minions} Minion` : 'No Minions'} on this script: ${short === 1 ? 'a Townsfolk takes the spare place' : `Townsfolk take the ${short} spare places`}. If its rules make more players evil, do that after the start (tap a player: New token, Make evil).`, 'gold'));
	}
	const teams: [string, G.Team][] = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demon', 'demon']];
	for (const [label, team] of teams) {
		const of = G.charactersOfTeam(sc, team);
		if (!of.length) continue;
		rows.push(row(txt(label, 'dim')));
		rows.push(...tickGrid(of.map((c) => ({ label: c.name, pic: c.id, on: d.selected.includes(c.id) || (c.id === 'lil-monsta' && !!d.monsta), act: () => tapDraftCharacter(c.id) }))));
		if (team === 'demon' && d.monsta) rows.push(...prose('Nobody is Lil\u2019 Monsta. Each night the Minions choose which of them minds it, and that Minion is the Demon. One Minion more than usual.', 'dim'));
		if (team === 'demon' && d.selected.includes('legion')) {
			const now = have.demon, may = G.legionCounts(n);
			rows.push(...prose(`${now} of the ${n} are Legion, all evil; everybody else is good. A vote with only evil hands counts for nothing, and each night you may kill somebody.`, 'dim'), ...buttonRows([btn('One fewer', () => legionCount(d, now - 1), { disabled: !may.includes(now - 1) }), btn('One more', () => legionCount(d, now + 1), { disabled: !may.includes(now + 1) })]));
		}
		if (team === 'townsfolk' && d.selected.includes('village-idiot')) {
			const now = d.selected.filter((c) => c === 'village-idiot').length;
			rows.push(...prose(now > 1 ? `${now} Village Idiots, each in another Townsfolk\u2019s place. One of them is drunk.` : 'One Village Idiot. There may be two or three, and then one of them is drunk.', 'dim'), ...buttonRows([btn('One fewer', () => idiotCount(d, now - 1), { disabled: now < 2 }), btn('One more', () => idiotCount(d, now + 1), { disabled: now > 2 })]));
		}
		if (team === 'townsfolk' && d.selected.includes('atheist')) rows.push(...prose('With the Atheist nobody is evil: you play the evil team yourself, killing by night and telling what you like. Good wins if they execute you.', 'dim'));
	}
	rows.push(...buttonRows([btn('Random set', randomDraft), btn('Clear', () => { flow().draft = emptyDraft(); save(); render(); }, { style: 'quiet' }), btn('What they do', () => { ui.reading = true; render(); }, { style: 'quiet' })]));

	if (d.selected.includes('drunk')) {
		rows.push(blank(), rubric('The Drunk thinks they are'));
		rows.push(...buttonRows(G.charactersOfTeam(sc, 'townsfolk').filter((c) => !d.selected.includes(c.id)).map((c) =>
			btn(c.name, () => { d.drunkBelieves = c.id; save(); render(); }, { style: d.drunkBelieves === c.id ? 'on' : undefined }))));
	}
	if (d.selected.includes('marionette')) {
		rows.push(blank(), rubric('The Marionette thinks they are'));
		rows.push(...prose('They sit beside the Demon, and wake as this good character, whose ability never works. The Demon learns who they are.', 'dim'));
		rows.push(...buttonRows(sc.characters.filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && !d.selected.includes(c.id) && c.id !== d.drunkBelieves).map((c) =>
			btn(c.name, () => { d.marionetteBelieves = c.id; save(); render(); }, { style: d.marionetteBelieves === c.id ? 'on' : undefined }))));
	}
	const pickOne = (key: 'brew' | 'gift' | 'hermitBelieves', from: CharacterId[]) => buttonRows(from.map((c) => ofChar(c, btn(charName(c), () => { d[key] = c; save(); render(); }, { style: d[key] === c ? 'on' : undefined }))));
	if (d.selected.includes('alchemist') || [d.drunkBelieves, d.marionetteBelieves, d.hermitBelieves].includes('alchemist')) rows.push(blank(), rubric('The Alchemist has the ability of'), ...prose('A Minion that is not in play. It changes the setup as that Minion would. A few are given in name only, by the official jinxes, and need that Minion in play.', 'dim'), ...pickOne('brew', G.brewable(sc.id, d.selected)));
	if (d.selected.includes('boffin') || (d.selected.includes('alchemist') && d.brew === 'boffin')) rows.push(blank(), rubric('The Boffin gives the Demon'), ...prose('The ability of a good character not in play. It works even while the Demon is drunk or poisoned.', 'dim'), ...pickOne('gift', G.giftable(sc.id, d.selected)));
	if (d.selected.includes('hermit') && G.misleads(sc.id, 'hermit')) {
		const drunk = sc.characters.some((c) => c.id === 'drunk');
		rows.push(blank(), rubric('The Hermit thinks they are'), ...prose(`The ${drunk ? 'Drunk' : 'Lunatic'} is on the script, so the Hermit has that ability too, and does not know who they are.`, 'dim'), ...pickOne('hermitBelieves', G.charactersOfTeam(sc, drunk ? 'townsfolk' : 'demon').map((c) => c.id).filter((c, _, all) => !drunk || (!d.selected.includes(c) && c !== d.drunkBelieves && c !== d.marionetteBelieves) || all.every((x) => d.selected.includes(x) || x === d.drunkBelieves || x === d.marionetteBelieves))));
	}
	if (d.selected.includes('lunatic')) {
		rows.push(blank(), rubric('The Lunatic thinks they are'));
		rows.push(...buttonRows(G.charactersOfTeam(sc, 'demon').map((c) =>
			btn(c.name, () => { d.lunaticBelieves = c.id; save(); render(); }, { style: (d.lunaticBelieves ?? d.selected.find((x) => G.charDef(sc, x).team === 'demon')) === c.id ? 'on' : undefined }))));
	}
	const fab = d.fabled ?? [];
	rows.push(blank(), rubric('Fabled'));
	rows.push(...prose(fab.length ? `In play: ${fab.map((f) => G.FABLED.find((x) => x.id === f.id)?.name ?? f.id).join(', ')}.` : 'None: they are optional rule changes for special games.', 'dim'));
	rows.push(...buttonRows([btn('The Fabled', () => { ui.setup = 'fabled'; render(); }, { style: 'quiet' })]));
	rows.push(blank(), ...messageRows(), endPanel());
		const ready = have.townsfolk === want.townsfolk && have.outsider === want.outsider && have.minion === want.minion && have.demon === want.demon;
	rows.push(onward(ready ? 'Next: the seats' : 'Counts not yet right', () => {
		// The Demon's bluffs start as a random three (changed on the seats page if wanted).
		if (!d.bluffs.length && !d.monsta && !d.selected.includes('atheist') && (G.evilLearnEachOther(n) || d.selected.includes('snitch') || fab.some((x) => x.id === 'toymaker'))) {
			const rand = G.rng(++ui.seed);
			d.bluffs = sc.characters.filter((c) => G.teamAlignment(c.team) === 'good' && !d.selected.includes(c.id) && c.id !== d.drunkBelieves && c.id !== d.marionetteBelieves).map((c) => c.id).sort(() => rand() - 0.5).slice(0, 3);
			save();
		}
		ui.setup = 'seats'; ui.message = ''; render();
	}, d.selected.length !== n, back[1]));
	return rows;
}

function draftSeats(): Row[] {
	const d = flow().draft!;
	const sc = script();
	const n = state.seats.length;
	const rows: Row[] = [navRow('The characters', () => { ui.setup = 'characters'; clearPicks(); render(); }), rubric('The seats')];
	rows.push(...table((id) => {
		const c = d.placed[id];
		const flags: Seg[] = [];
		if (c === 'drunk') flags.push(txt('D', 'drunk'));
		if (c === 'marionette') flags.push(txt('M', 'evil'));
		if (d.redHerring === id) flags.push(txt('R', 'gold'));
		const shown = c === 'drunk' ? d.drunkBelieves ?? 'drunk' : c === 'marionette' ? d.marionetteBelieves ?? 'marionette' : c === 'hermit' ? d.hermitBelieves ?? 'hermit' : c;
		return { flags, role: c ? charName(shown) : '?', roleTone: c === 'drunk' ? 'drunk' : c === 'marionette' ? 'evil' : toneFor(c), style: ui.picks.includes(id) ? 'on' : undefined };
	}, [], ''));
	rows.push(...prose(ui.picks.length ? `${name(ui.picks[0])}: tap another seat to swap the two, or a character below.` : 'Shuffle the characters onto the seats, or place them by hand: tap a seat, then a character. Tap two seats to swap.', 'dim'));
	rows.push(...buttonRows([btn('Shuffle onto seats', shuffleDraft, { disabled: d.selected.length !== n, style: d.placed.some((c) => !c) ? 'primary' : undefined })]));
	const unplaced = unseated(d);
	if (unplaced.length) {
		rows.push(...prose('Not yet seated:', 'gold'));
		rows.push(...buttonRows(unplaced.map((c) => btn(charName(c), () => tapDraftCharacter(c)))));
	}
	if (d.selected.includes('alchemist') && d.brew === 'evil-twin') {
		rows.push(blank(), rubric('The Alchemist\u2019s twin'), ...prose('An evil player: the Alchemist is the good one of the two.', 'dim'));
		rows.push(...buttonRows(state.seats.filter((x) => d.placed[x.id] && G.teamAlignment(G.charDef(sc, d.placed[x.id]!).team) === 'evil').map((x) => btn(x.name, () => { d.evilTwin = x.id; save(); render(); }, { style: d.evilTwin === x.id ? 'on' : undefined }))));
	}
	if (d.selected.includes('evil-twin')) {
		rows.push(blank(), rubric('The Evil Twin\u2019s twin'));
		const good = state.seats.filter((x) => d.placed[x.id] && G.teamAlignment(G.charDef(sc, d.placed[x.id]!).team) === 'good');
		rows.push(...buttonRows(good.map((x) => btn(x.name, () => { d.evilTwin = x.id; save(); render(); }, { style: d.evilTwin === x.id ? 'on' : undefined }))));
	}
	for (const [role, key, title, text, fit] of [
		['bounty-hunter', 'evilTownsfolk', 'The evil Townsfolk', 'With a Bounty Hunter in play, one Townsfolk is evil, and is told so with their character.', (c: CharacterId) => G.charDef(sc, c).team === 'townsfolk'],
		['puzzlemaster', 'puzzled', 'The puzzle', 'With a Puzzlemaster in play, one player is drunk for the whole game.', (c: CharacterId) => !(c === 'hermit' && onScript('puzzlemaster'))]] as const) {
		if (!(role === 'puzzlemaster' ? puzzles(d) : d.selected.includes(role))) continue;
		rows.push(blank(), rubric(title), ...prose(text, 'dim'));
		rows.push(...buttonRows(state.seats.filter((x) => d.placed[x.id] && d.placed[x.id] !== role && fit(d.placed[x.id]!)).map((x) => btn(x.name, () => { d[key] = x.id; save(); render(); }, { style: d[key] === x.id ? 'on' : undefined }))));
	}
	if (d.placed.filter((c) => c === 'village-idiot').length > 1) {
		rows.push(blank(), rubric('The drunk Village Idiot'), ...prose('One of them is drunk, and is not told.', 'dim'));
		rows.push(...buttonRows(state.seats.filter((x) => d.placed[x.id] === 'village-idiot').map((x) => btn(x.name, () => { d.drunkIdiot = x.id; save(); render(); }, { style: d.drunkIdiot === x.id ? 'on' : undefined }))));
	}
	if (d.selected.includes('lycanthrope')) {
		rows.push(blank(), rubric('Seems evil'));
		rows.push(...prose('With a Lycanthrope in play, one good player registers as evil.', 'dim'));
		const good = state.seats.filter((x) => d.placed[x.id] && d.placed[x.id] !== 'lycanthrope' && G.teamAlignment(G.charDef(sc, d.placed[x.id]!).team) === 'good');
		rows.push(...buttonRows(good.map((x) => btn(x.name, () => { d.fauxPaw = x.id; save(); render(); }, { style: d.fauxPaw === x.id ? 'on' : undefined }))));
	}
	if (d.selected.includes('fortune-teller') || d.drunkBelieves === 'fortune-teller' || d.marionetteBelieves === 'fortune-teller' || d.hermitBelieves === 'fortune-teller') {
		rows.push(blank(), rubric('The red herring'));
		rows.push(...prose('A good player the Fortune Teller sees as the Demon.', 'dim'));
		const good = state.seats.filter((x) => d.placed[x.id] && G.teamAlignment(G.charDef(sc, d.placed[x.id]!).team) === 'good');
		rows.push(...buttonRows(good.map((x) =>
			btn(x.name, () => { d.redHerring = x.id; save(); render(); }, { style: d.redHerring === x.id ? 'on' : undefined }))));
	}

	const fab = d.fabled ?? [];
	if (!d.monsta && !d.selected.includes('atheist') && (G.evilLearnEachOther(n) || d.selected.includes('snitch') || fab.some((x) => x.id === 'toymaker'))) {
		const pool = sc.characters.filter((c) => G.teamAlignment(c.team) === 'good' && !d.selected.includes(c.id));
		// Three, unless a small script leaves fewer good characters out of play.
		rows.push(blank(), rubric(`The Demon's bluffs ${d.bluffs.length}/${Math.min(3, pool.length)}`));
		rows.push(...prose('Good characters not in play, shown to the Demon on the first night.', 'dim'));
		rows.push(...buttonRows(pool.map((c) => btn(c.name, () => {
			d.bluffs = d.bluffs.includes(c.id) ? d.bluffs.filter((b) => b !== c.id) : [...d.bluffs, c.id].slice(-3);
			save();
			render();
		}, { style: d.bluffs.includes(c.id) ? 'on' : undefined }))));
		rows.push(...buttonRows([btn('Random bluffs', () => {
			const rand = G.rng(++ui.seed);
			const p = pool.map((c) => c.id).filter((c) => c !== d.drunkBelieves && c !== d.marionetteBelieves && c !== d.hermitBelieves);
			d.bluffs = p.sort(() => rand() - 0.5).slice(0, 3);
			save();
			render();
		})]));
	}
	// A refusal that wants something chosen (the bluffs, a red herring) is said here too.
	rows.push(blank(), ...messageRows(), ...(ui.question && !ui.message ? [...prose(ui.question, 'evil'), blank()] : []));
	const assign = (allowNonstandard: boolean): Command => ({
		type: 'assign',
		characters: d.placed.map((c) => c ?? ''),
		...(d.monsta ? { monsta: true } : {}),
		drunkBelieves: d.drunkBelieves ?? undefined,
		marionetteBelieves: d.selected.includes('marionette') ? d.marionetteBelieves ?? undefined : undefined,
		lunaticBelieves: d.selected.includes('lunatic') ? d.lunaticBelieves ?? undefined : undefined,
		brew: d.selected.includes('alchemist') || [d.drunkBelieves, d.marionetteBelieves, d.hermitBelieves].includes('alchemist') ? d.brew ?? undefined : undefined,
		gift: d.selected.includes('boffin') || (d.selected.includes('alchemist') && d.brew === 'boffin') ? d.gift ?? undefined : undefined,
		hermitBelieves: d.selected.includes('hermit') && G.misleads(sc.id, 'hermit') ? d.hermitBelieves ?? undefined : undefined,
		evilTwin: d.selected.includes('evil-twin') || (d.selected.includes('alchemist') && d.brew === 'evil-twin') ? d.evilTwin ?? undefined : undefined,
		evilTownsfolk: d.selected.includes('bounty-hunter') ? d.evilTownsfolk ?? undefined : undefined,
		puzzled: puzzles(d) ? d.puzzled ?? undefined : undefined,
		drunkIdiot: d.drunkIdiot != null && d.placed[d.drunkIdiot] === 'village-idiot' && d.placed.filter((c) => c === 'village-idiot').length > 1 ? d.drunkIdiot : undefined,
		fauxPaw: d.selected.includes('lycanthrope') ? d.fauxPaw ?? undefined : undefined,
		...(d.fabled?.length ? { fabled: d.fabled } : {}),
		redHerring: d.redHerring,
		bluffs: d.monsta || d.selected.includes('atheist') ? [] : d.bluffs,
		allowNonstandard
	});
	const begin = (ns: boolean) => {
		if (d.placed.some((c) => !c)) {
			ui.message = 'Every seat needs a character.';
			return render();
		}
		if ((d.selected.includes('bounty-hunter') && d.evilTownsfolk == null) || (puzzles(d) && d.puzzled == null)) {
			ui.message = d.selected.includes('bounty-hunter') && d.evilTownsfolk == null ? 'Choose the Townsfolk who is evil, for the Bounty Hunter.' : 'Choose who is drunk, for the Puzzlemaster.';
			return render();
		}
		if (d.selected.includes('lycanthrope') && (d.fauxPaw == null || G.teamAlignment(G.charDef(sc, d.placed[d.fauxPaw]!).team) !== 'good')) {
			ui.message = 'Choose the good player who registers as evil while there is a Lycanthrope.';
			return render();
		}
		ui.nonstandard = !actAll([assign(ns), { type: 'begin' }]) && /expects/.test(ui.message);
		render();
	};
	if (ui.nonstandard) rows.push(...buttonRows([btn('Begin anyway', () => begin(true), { style: 'danger' })]));
	rows.push(endPanel(), onward('Begin the first night', () => begin(false), d.placed.some((c) => !c), () => { ui.setup = 'characters'; clearPicks(); render(); }));
	return rows;
}

/** The Fabled, a page aside: rule changes for special games, each with what it does. */
function fabledPage(): Row[] {
	const d = flow().draft!;
	const sc = script();
	const fab = d.fabled ?? [];
	const rows: Row[] = [...pageHead('The Fabled', ['The characters', () => { ui.setup = 'characters'; render(); }])];
	rows.push(...prose('Fabled are not players: they are rules the Storyteller announces for the whole game, to suit a new group, a big table or a strange script. Most games use none. Those marked kept are run by this book; the rest are reminders for you.', 'dim'));
	for (const f of G.FABLED) {
		const on = fab.some((x) => x.id === f.id);
		rows.push(blank(), buttonBlock([btn(f.name + (f.engine === 'rules' ? '  (kept)' : ''), () => {
			d.fabled = on ? fab.filter((x) => x.id !== f.id) : [...fab, { id: f.id }];
			save();
			render();
		}, { style: on ? 'on' : undefined })]), ...prose(f.ability, 'dim'));
		if (f.id === 'storm-catcher' && on) {
			const storm = fab.find((x) => x.id === 'storm-catcher')!;
			rows.push(...prose('The Storm Catcher names a good character:', 'gold'));
			rows.push(...buttonRows(sc.characters.filter((c) => G.teamAlignment(c.team) === 'good').map((c) => btn(c.name, () => { storm.character = c.id; save(); render(); }, { style: storm.character === c.id ? 'on' : undefined }))));
		}
	}
	rows.push(endPanel(), footButtons(backWay(() => { ui.setup = 'characters'; render(); }, 'The characters')));
	return rows;
}

/** The script of an id, if it can be read. */
const scriptOf = (id: string): Script | null => { try { return G.getScript(id); } catch { return null; } };

/** The book of characters: every character of the script (and the Fabled), and what each does. */
function readingPage(): Row[] {
	const sc = script();
	const chosen = ui.lookAt ? scriptOf(ui.lookAt) : state.seats.length ? sc : chosenScript();
	const scName = chosen?.name ?? 'Custom';
	const chars = chosen?.characters ?? G.CATALOG.filter((c) => ui.customIds.includes(c.id));
	const close = () => { ui.reading = false; ui.lookAt = ''; render(); };
	const rows: Row[] = [...keptHead('The characters', 'Back', close)];
	const heads = state.seats.length ? state.seats.filter((s) => !s.traveller).length : 0;
	rows.push(...prose(scName + '. What each character does.', 'dim'), ...factRows(setupFacts(chars.map((c) => c.id), ui.lookAt ? 0 : heads, state.fabled?.some((f) => f.id === 'sentinel')), heads, (t, ink) => prose(t, ink)));
	const teams: [string, G.Team][] = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demons', 'demon'], ['Travellers', 'traveller']];
	for (const [label, team] of teams) {
		const of = chars.filter((c) => c.team === team);
		if (!of.length) continue;
		if (team === 'minion' && twoLeaves()) rows.push(leafBreak());
		rows.push(blank(), rubric(label));
		for (const c of of) rows.push(as({ k: 'cast', id: c.id, name: c.name, text: c.ability, ground: c.team === 'minion' || c.team === 'demon' ? 'evil' : 'good', notes: [] }, row(txt(c.name, teamTone(c.team)))));
	}
	rows.push(endPanel(), footButtons(backWay(close)));
	return rows;
}

// ---- showing a character --------------------------------------------------------------------

/** What may be said over a character held up to a player. */
const SHOW_WORDS: [string, string][] = [['No words', ''], ['You are', 'You are'], ['In play', 'This character is in play'], ['Not in play', 'This character is not in play'], ['Chose you', 'This character chose you']];

/** The way in from the head of the grimoire's pages. */
const showButton = (label = 'Show a role') => btn(label, () => openShow(null), { style: 'quiet' });

// ---- the Storyteller's notes on bluffs ------------------------------------------------------

const bluffButton = () => btn('Bluffs', () => { ui.showing = null; ui.bluffing = { seat: null, list: true }; render(); }, { style: 'quiet' });

function setBluff(seat: SeatId, change: { claim?: CharacterId; text?: string }) {
	const note = { ...saved.bluffNotes?.[seat], ...change };
	if (!note.claim) delete note.claim;
	if (!note.text) delete note.text;
	(saved.bluffNotes ??= {})[seat] = note;
	save();
	render();
}

/** What each evil player (as sides stand now) has been heard to claim, and a line of notes: for the Storyteller alone. */
function bluffsPage(): Row[] {
	const b = ui.bluffing!, sc = script();
	if (b.seat !== null) {
		// Choosing what one player claims: the Demon's three to hand, then every good character.
		const id = b.seat, now = saved.bluffNotes?.[id]?.claim;
		const back = () => { ui.bluffing = b.list ? { seat: null, list: true } : null; render(); };
		const claim = (c: CharacterId) => ofChar(c, btn(nameLines(charName(c)).join('\n'), () => { ui.bluffing = b.list ? { seat: null, list: true } : null; setBluff(id, { claim: now === c ? undefined : c }); }, { aria: charName(c), style: now === c ? 'on' : undefined }));
		const rows: Row[] = [...keptHead(`${name(id)} claims`, 'Back', back)];
		rows.push(...prose('Tap the character they say they are (again to clear it).', 'dim'));
		if (state.bluffs.length) rows.push(blank(), ...prose('The Demon’s bluffs', 'gold'), buttonBlock(state.bluffs.map(claim)));
		for (const [label, team] of [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider']] as [string, G.Team][]) {
			const of = G.charactersOfTeam(sc, team);
			if (of.length) rows.push(blank(), rubric(label), buttonBlock(of.map((c) => claim(c.id))), endPanel());
		}
		rows.push(footButtons(backWay(back)));
		return rows;
	}
	const close = () => { ui.bluffing = null; render(); };
	const rows: Row[] = [...keptHead('Evil bluffs', 'Back', close)];
	rows.push(...prose('For your eyes only: what the evil players claim. A Cannibal who eats one can be shown that role.', 'dim'));
	if (state.bluffs.length) rows.push(...prose('The Demon was given: ' + state.bluffs.map(charName).join(', ') + '.', 'gold'));
	for (const s of state.seats.filter((x) => x.character && x.alignment === 'evil')) {
		const n = saved.bluffNotes?.[s.id] ?? {};
		rows.push(rubric(`${s.name}, the ${charName(s.character)}${s.alive ? '' : ' (dead)'}`),
			buttonBlock([btn('Claims: ' + (n.claim ? charName(n.claim) : 'nothing yet'), () => { b.seat = s.id; render(); }, { width: INNER, style: n.claim ? 'on' : undefined })]),
			field('bluff-' + s.id, 'Note', n.text ?? '', (v) => setBluff(s.id, { text: v.trim() }), 60, 'tap to write'), endPanel());
	}
	rows.push(footButtons(backWay(close)));
	return rows;
}

function openShow(seat: SeatId | null) {
	ui.showing = { stage: 'pick', seat, words: '', id: null, send: false };
	render();
}

/** The Storyteller's page: what to say, then which character (the tapped player's own to hand at the top). */
function showPickPage(): Row[] {
	const sh = ui.showing!, sc = script();
	const close = () => { ui.showing = null; render(); };
	const seat = sh.seat === null ? null : state.seats[sh.seat];
	const peer = sh.seat === null ? null : peerOfSeat(sh.seat);
	const hold = (id: CharacterId) => () => {
		if (sh.send && peer) {
			const c = G.charDef(sc, id);
			sendTo(peer, { t: 'announce', items: [{ title: sh.words || 'The Storyteller shows you', lines: [c.ability], big: [{ text: c.name, ink: c.team === 'minion' || c.team === 'demon' ? 8 : 12 }] }] });
			ui.showing = null;
			ui.message = `The ${c.name} was sent to ${seat!.name}\u2019s phone.`;
		} else Object.assign(sh, { stage: 'card', id });
		render();
	};
	const rows: Row[] = [...keptHead('Show a role', 'Back', close)];
	rows.push(...prose('Pick any words, then a character. It fills the screen, to turn to a player.', 'dim'),
		...tickGrid(SHOW_WORDS.map(([label, words]) => ({ label, on: sh.words === words, act: () => { sh.words = words; render(); } })), 2, INNER));
	if (peer) rows.push(...tickGrid([{ label: `Send to ${seat!.name}\u2019s phone`, on: sh.send, act: () => { sh.send = !sh.send; render(); } }], 1, INNER));
	// (what the player takes themself to be, never what a Drunk or Marionette truly is)
	const own = seat?.character ? seat.believes : null;
	if (own) rows.push(blank(), buttonBlock([btn(`${seat!.name}: the ${charName(own)}`, hold(own), { style: 'primary', width: INNER })]));
	const teams: [string, G.Team][] = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demons', 'demon'], ['Travellers', 'traveller']];
	for (const [label, team] of teams) {
		const of = sc.characters.filter((c) => c.team === team);
		if (!of.length) continue;
		if (team === 'minion' && twoLeaves()) rows.push(leafBreak());
		rows.push(blank(), rubric(label), buttonBlock(of.map((c) => ofChar(c.id, btn(nameLines(c.name).join('\n'), hold(c.id), { aria: c.name, style: c.id === own ? 'on' : undefined })))), endPanel());
	}
	rows.push(footButtons(backWay(close)));
	return rows;
}

/** The character held up, and after it the page that asks for the phone back, so the grimoire is never what comes next. */
function heldRows(): Row[] {
	const sh = ui.showing!;
	if (sh.stage === 'back') return handBackRows(() => { ui.showing = null; render(); });
	if (sh.note) return [...revealRows([{ title: 'The Storyteller tells you', lines: sh.note.split('\n') }]), ...cardButtons([btn('Done', () => { sh.stage = 'back'; render(); }, { style: 'primary' })])];
	return shownRows(G.charDef(script(), sh.id!), sh.words, btn('Done', () => { sh.stage = 'back'; render(); }, { style: 'primary' }));
}

/** The script and player count of the setup as it stands, whether or not a game has begun. Never reads who is what. */
function shareSource(): { sc: Script; players: number | null } {
	const looked = ui.lookAt ? scriptOf(ui.lookAt) : null;
	if (looked) return { sc: looked, players: null };
	if (state.seats.length) return { sc: script(), players: state.seats.filter((x) => !x.traveller).length };
	let sc: Script | undefined;
	sc = chosenScript() ?? undefined;
	const n = ui.names.split('\n').filter((l) => l.trim()).length;
	return { sc: sc ?? G.getScript('trouble-brewing'), players: n || null };
}

/** A file handed to the person to keep. */
function download(name: string, text: string, type: string) {
	const url = URL.createObjectURL(new Blob([text], { type }));
	const a = document.createElement('a');
	a.href = url; a.download = name;
	document.body.appendChild(a); a.click(); a.remove();
	tell('Saving ' + name);
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The names round the table in seating order, to go with a sheet: names, and nothing else of the game. */
function circleNames(): string[] {
	if (ui.lookAt) return [];
	if (state.seats.length) return state.order.map((id) => state.seats[id].name);
	const waiting = lobby().map((e) => e.name);
	return waiting.length ? waiting : ui.names.split('\n').map((l) => l.trim()).filter(Boolean);
}

/**
 * Sharing a script: a link to its sheet (every character with its picture and ability, a hint behind a tap,
 * the night order), the same sheet as a web page to send or print, and for other tools its text and JSON.
 * Built from the script, the player count and, if asked, the names round the table (so each player can keep notes
 * round the circle), so it can hold nothing secret.
 */
function sharePage(): Row[] {
	const { sc, players } = shareSource();
	const text = G.setupSummary(sc, players);
	const close = () => { ui.sharing = false; ui.lookAt = ''; render(); };
	const names = circleNames(), seats = ui.shareCircle ? names : [];
	const html = () => sheetHtml(sc, portraitOf, { seats });
	const rows: Row[] = [...keptHead('Share the script', 'Back', close)];
	rows.push(row(txt(sc.name, 'gold', 'heading')), ...prose('The characters, hints and night order, with a page where each player keeps notes round the circle. Nothing secret: no characters in play, no bluffs.', 'dim'), blank());
	if (names.length) rows.push(...tickGrid([{ label: 'Include the circle (' + names.length + ' names)', on: ui.shareCircle, act: () => { ui.shareCircle = !ui.shareCircle; render(); } }], 1, INNER), blank());
	rows.push(entryRow('\u2192', 'Send a link', 'Opens the sheet on any phone', () => {
		const url = sheetLink(location.origin + location.pathname, sc.id, seats);
		const copy = () => { void copyText(url, 'The link is copied. Paste it in a message.'); };
		if (navigator.share) navigator.share({ title: sc.name, text: 'The script: ' + sc.name, url }).catch((e) => { if (e?.name !== 'AbortError') copy(); });
		else copy();
	}, 'primary'));
	rows.push(entryRow('\u263c', 'Look at the sheet', 'As your players will see it', () => openSheet(html())));
	rows.push(entryRow('\u25a0', 'Save as a web page', 'One file to send or print', () => download(sheetFileName(sc), html(), 'text/html')));
	rows.push(blank(), row(txt('For other tools', 'dim')), ...prose('The team counts and the script in the official JSON.', 'dim'),
		buttonBlock([
			btn('Copy as text', () => { void copyText(text, 'The script is copied as text.'); }, { style: 'quiet' }),
			btn('Download text', () => download(G.summaryFileName(sc), text, 'text/plain'), { style: 'quiet' })
		]));
	rows.push(endPanel(), footButtons(backWay(close)));
	return rows;
}

// ---- the records: what is kept of games on this phone, to download -------------------------------

let recList: GameMeta[] = [];
async function refreshRecords() {
	try { recList = await rec.list(); } catch { recList = []; }
	if (ui.records) render();
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const stamp = (t: number) => { const d = new Date(t), p = (n: number) => String(n).padStart(2, '0'); return `${d.getDate()} ${MONTHS[d.getMonth()]} ${p(d.getHours())}:${p(d.getMinutes())}`; };

/** The two switches for a clock running out, and what they do. */
function soundSwitches(): Row[] {
	const st = saved.settings;
	const buzzOn = st.buzz !== false;
	return [
		buttonBlock([btn(buzzOn ? 'Buzz when time is up: on' : 'Buzz when time is up: off', () => { st.buzz = !buzzOn; save(); if (st.buzz !== false) try { navigator.vibrate?.([300, 120, 300]); } catch { /* not supported */ } render(); }, { style: buzzOn ? 'on' : undefined, width: INNER })]),
		buttonBlock([btn(st.bell ? 'Bell when time is up: on' : 'Bell when time is up: off', () => { st.bell = !st.bell; save(); if (st.bell) toll(); render(); }, { style: st.bell ? 'on' : undefined, width: INNER })]),
		...prose('When a clock reaches 0:00 this phone and every linked phone buzz, and toll once if the bell is on. A phone on silent stays silent: the buzz is what still reaches it. Keep the app open.', 'dim')
	];
}

/** Every game kept, newest first, with the ones ticked for a night's summary. */
const nightIds = (): string[] => ui.nightPicks ?? recentNight(recList).map((m) => m.id);

function recordsPage(): Row[] {
	const close = () => { ui.records = false; ui.confirmDelete = ''; render(); };
	const rows: Row[] = [...keptHead('Sound and recording', 'Back', close)];
	rows.push(rubric('The bell'));
	rows.push(...prose('Ring it to call everyone back: three tolls and a long buzz on this phone and every linked phone, kept on their screens until they have heard it or you dismiss it. Each player can choose their own bell, or none.', 'dim'));
	rows.push(...buttonRows([ui.bellCall ? btn('Dismiss the bell', bellOff, { style: 'on' }) : btn('Call everyone back', callBack, { style: 'primary' }), btn('Ring once', () => ringBell('The Storyteller rang the bell.', false), { style: 'quiet' })]));
	rows.push(...buttonRows([btn('Choose the bell and other sounds \u203a', () => { ui.sounds = true; render(); })]));
	rows.push(blank(), rubric('When time is up'), ...soundSwitches());
	rows.push(blank(), rubric('Recording'));
	rows.push(...prose('Every game is written down on this phone: the roles, each night’s abilities and what players were shown, nominations, votes, deaths and executions, your own choices as Storyteller, and who sat where. Nothing of the village (walking, voices, cameras), and nothing is sent anywhere. Download a file to keep or share it; it holds secrets (who is what), so keep it to yourselves.', 'dim'));
	rows.push(buttonBlock([btn(rec.on ? 'Recording: on' : 'Recording: off', () => { rec.setOn(!rec.on); void refreshRecords(); render(); }, { width: INNER, style: rec.on ? 'on' : undefined })]));
	rows.push(field('rec-group', 'Group name (in each file)', rec.group, (v) => { rec.setGroup(v); render(); }, 40, 'e.g. swansea'),
		field('rec-name', 'Your name (the Storyteller)', rec.name, (v) => { rec.setName(v); render(); }, 30, 'tap to type'));
	rows.push(rubric('Games kept'));
	if (!recList.length) rows.push(...prose('None yet. A game is kept from the first thing that happens in it.', 'dim'));
	for (const m of recList) {
		const now = m.id === rec.activeId;
		const sure = ui.confirmDelete === 'rec:' + m.id;
		rows.push(listRow(`${stamp(m.started)} ${m.scriptName ?? m.script ?? ''}${now ? ' (now)' : ''}`, now ? 'gold' : undefined, [
			...(lineOf(m) ? [btn('Look', () => { ui.summary = { kind: 'game', id: m.id }; ui.summaryNote = ''; render(); }, { width: 8, style: 'quiet' })] : []),
			btn('Data', () => { void rec.file(m.id).then((f) => { if (f) download(f.name, f.text, 'application/json'); }); }, { width: 8, style: 'quiet' }),
			...(now ? [] : [btn(sure ? 'Sure?' : 'x', () => { if (sure) { ui.confirmDelete = ''; void rec.remove(m.id).then(refreshRecords); } else { ui.confirmDelete = 'rec:' + m.id; render(); } }, { width: sure ? 8 : 5, style: sure ? 'danger' : 'quiet' })])
		]));
		rows.push(...prose(`${m.players?.length ?? 0} players, ${m.entries} entries${m.group ? ', ' + m.group : ''}`, 'dim'));
	}
	if (recList.length > 1) rows.push(blank(), buttonBlock([btn('Save all in one file', () => { void rec.all().then((f) => { if (f) download(f.name, f.text, 'application/json'); }); }, { width: INNER })]));
	// A night's play: the games ticked (those of the latest night, to begin with) as one summary to look at or share.
	const done = recList.filter((m) => lineOf(m));
	if (done.length) {
		const ticked = new Set(nightIds());
		rows.push(blank(), rubric('A night\u2019s summary'));
		rows.push(...prose('Tick the games of one night (the latest night is ticked): a tally, each game, how everyone did, and a picture to share.', 'dim'));
		rows.push(...tickGrid(done.map((m) => ({ label: `${stamp(m.started)} ${m.scriptName ?? ''}`.slice(0, 26), on: ticked.has(m.id), act: () => { const next = new Set(ticked); if (next.has(m.id)) next.delete(m.id); else next.add(m.id); ui.nightPicks = [...next]; render(); } })), 1, INNER));
		rows.push(...buttonRows([btn(ticked.size ? `Summary of ${ticked.size} game${ticked.size === 1 ? '' : 's'}` : 'Tick some games', () => { ui.summary = { kind: 'night' }; ui.summaryNote = ''; render(); }, { style: 'primary', disabled: !ticked.size })]));
	}
	rows.push(endPanel(), footButtons(backWay(close)));
	return rows;
}

// ---- the summary: a game, or a night of games, in short ---------------------------------------

/** A character's name in the script a record was of (a plain version of the id where that script is gone). */
function charNamer(scriptId?: string): (id: string) => string {
	let names: Map<string, string> | null = null;
	try { names = new Map(G.getScript(scriptId ?? '').characters.map((c) => [c.id, c.name])); } catch { /* an unknown script */ }
	return (id) => names?.get(id) ?? id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** The game to summarise: a kept one, or (id '') the game just played. */
function gameToSum(id: string) {
	if (!id) {
		if (!state.seats.length) return null;
		return { o: G.outlineOf(state, saved.events), scriptName: script().name, when: recList.find((m) => m.id === rec.activeId)?.started ?? Date.now(), charName: charNamer(state.scriptId), fileId: rec.activeId };
	}
	const m = recList.find((x) => x.id === id), ln = m && lineOf(m);
	if (!m || !ln?.outline) return null;
	return { o: ln.outline, scriptName: ln.scriptName, when: m.started, charName: charNamer(m.script), fileId: m.id };
}

const slugOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const dayStamp = (t: number) => new Date(t).toISOString().slice(0, 10);

function summaryPage(): Row[] {
	const sum = ui.summary!;
	const close = () => { ui.summary = null; ui.summaryNote = ''; render(); };
	const rows: Row[] = [];
	const say = (text: string) => { ui.summaryNote = text; render(); };
	const picture = (make: () => HTMLCanvasElement, name: string, share: boolean) => () => {
		void savePicture(make(), name, share).then(() => say(share ? 'Done: pick where to send it, or it is saved to this phone.' : 'The picture is saved to this phone.')).catch(() => say('The picture could not be made here.'));
	};
	if (sum.kind === 'game') {
		const g = gameToSum(sum.id);
		if (!g) return [...keptHead('Summary', 'Back', close), ...prose('There is nothing to summarise yet.', 'dim'), endPanel(), footButtons(backWay(close))];
		const { o } = g;
		rows.push(...keptHead(o.winner === 'good' ? 'Good Prevails' : o.winner === 'evil' ? 'Evil Prevails' : 'A game unfinished', 'Back', close));
		if (o.reason) rows.push(...prose(o.reason, 'gold'));
		rows.push(...prose(`${g.scriptName}: ${o.players.filter((p) => !p.traveller).length} players, ${o.nights} night${o.nights === 1 ? '' : 's'}, ${o.days} day${o.days === 1 ? '' : 's'}.`, 'dim'));
		rows.push(rubric('The table'));
		for (const p of o.players) {
			const was = p.started && p.started !== p.character ? ` (began as ${g.charName(p.started)})` : '';
			rows.push(...prose(`${p.alive ? '\u25cf' : '\u25cb'} ${p.name}: ${g.charName(p.character)}${was}${p.fate ? `, died ${p.fate.when}` : ''}`, p.alignment === 'evil' ? 'evil' : 'good'));
		}
		rows.push(rubric('Round by round'));
		const nameOf = (id: number) => o.players.find((p) => p.seat === id)?.name ?? '?';
		for (const r of o.rounds.filter((x) => x.died.length || x.executed !== null || x.kind === 'day')) {
			const bits: string[] = [];
			if (r.executed !== null) bits.push(`${nameOf(r.executed)} executed`);
			const others = r.died.filter((d) => !(d.cause === 'execution' && d.seat === r.executed));
			if (others.length) bits.push(`${others.map((d) => nameOf(d.seat)).join(', ')} died`);
			if (r.kind === 'day') bits.push(`${r.nominations} nomination${r.nominations === 1 ? '' : 's'}`);
			rows.push(...prose(`${r.kind === 'night' ? 'Night' : 'Day'} ${r.n}: ${bits.join('; ') || 'quiet'}`, 'dim'));
		}
		const make = () => gamePoster(o, { scriptName: g.scriptName, group: rec.group || undefined, when: g.when, charName: g.charName });
		const file = `grimoire-${slugOf(g.scriptName)}-${dayStamp(g.when)}.png`;
		rows.push(blank(), ...buttonRows([
			btn('Share picture', picture(make, file, true), { style: 'primary' }),
			btn('Save picture', picture(make, file, false), { style: 'quiet' }),
			...(g.fileId ? [btn('Save data', () => { void rec.file(g.fileId!).then((f) => { if (f) download(f.name, f.text, 'application/json'); }); }, { style: 'quiet' })] : [])
		]));
	} else {
		const metas = recList.filter((m) => nightIds().includes(m.id));
		const n = nightOf(metas, rec.group ? `${rec.group}` : 'A Night of Blood on the Clocktower');
		rows.push(...keptHead(n.title, 'Back', close));
		rows.push(...prose(`${n.games.length} game${n.games.length === 1 ? '' : 's'}, ${dayStamp(n.from)}.`, 'dim'));
		const total = Math.max(1, n.good + n.evil), W = 28, g = Math.round((W * n.good) / total);
		rows.push(...prose(`Good ${n.good}  ${'\u2588'.repeat(n.good + n.evil ? g : 0)}${'\u2591'.repeat(n.good + n.evil ? W - g : W)}  ${n.evil} Evil`, 'gold'));
		rows.push(rubric('The games'));
		n.games.forEach((gm, i) => {
			rows.push(...prose(`${i + 1}. ${gm.scriptName}: ${gm.winner ? (gm.winner === 'good' ? 'Good won' : 'Evil won') : 'unfinished'}, ${gm.days} day${gm.days === 1 ? '' : 's'}, ${gm.alive} of ${gm.players} standing`, gm.winner === 'evil' ? 'evil' : gm.winner === 'good' ? 'good' : 'dim'));
		});
		rows.push(rubric('The players'));
		for (const p of n.people) rows.push(...prose(`${p.name}: won ${p.wins} of ${p.games}${p.evilGames ? `, evil in ${p.evilGames}` : ''}`, p.wins ? 'gold' : 'dim'));
		const cn = charNamer(metas[0]?.script);
		if (n.characters.length) rows.push(rubric('Most played'), ...prose(n.characters.map((k) => `${cn(k.id)} x${k.count}`).join(', '), 'dim'));
		if (n.longest && n.quickest) rows.push(...prose(`Longest: ${n.longest.scriptName}, ${n.longest.days} days. Quickest: ${n.quickest.scriptName}, ${n.quickest.days} days.`, 'dim'));
		const make = () => nightPoster(n, cn);
		const file = `grimoire-night-${dayStamp(n.from)}.png`;
		rows.push(blank(), ...buttonRows([
			btn('Share picture', picture(make, file, true), { style: 'primary' }),
			btn('Save picture', picture(make, file, false), { style: 'quiet' }),
			btn('Save data', () => {
				void Promise.all(metas.map((m) => rec.file(m.id))).then((fs) => {
					const files = fs.filter((f): f is { name: string; text: string } => !!f).map((f) => JSON.parse(f.text));
					download(`grimoire-night-${dayStamp(n.from)}-records.json`, JSON.stringify({ grimoire_records: files.length, records: files }, null, 1), 'application/json');
				});
			}, { style: 'quiet' })
		]));
	}
	if (ui.summaryNote) rows.push(...prose(ui.summaryNote, 'gold'));
	rows.push(endPanel(), footButtons(backWay(close)));
	return rows;
}

// ---- the clocks ---------------------------------------------------------------------------

/** The four lengths, each less or more by a tap, and whether the day's shorten as the table thins. */
function clockRows(): Row[] {
	const st = saved.settings;
	const rows: Row[] = [];
	const line = (label: string, key: 'dayMs' | 'nominationsMs' | 'accusationMs' | 'defenceMs') => {
		const coarse = key === 'dayMs' || key === 'nominationsMs' ? 60_000 : 15_000;
		rows.push({ segs: [
			txt(pad(label, 14)),
			btn('-', () => { st[key] = T.stepLength(st[key], -1, coarse); save(); render(); }, { aria: `Less ${label}` }),
			txt(' ' + pad(T.clock(st[key]), 6), 'gold'),
			btn('+', () => { st[key] = T.stepLength(st[key], 1, coarse); save(); render(); }, { aria: `More ${label}` })
		] });
	};
	line('Discussion', 'dayMs');
	line('Nominations', 'nominationsMs');
	line('Accusation', 'accusationMs');
	line('Defence', 'defenceMs');
	const auto = !!st.autoClock;
	rows.push(blank(), buttonBlock([btn(auto ? 'Shorter as players die: on' : 'Shorter as players die: off', () => { st.autoClock = !auto; save(); render(); }, { style: auto ? 'on' : undefined, width: INNER })]));
	if (auto) {
		const seats = state.seats.length || ui.names.split('\n').filter((l) => l.trim()).length || 10;
		const at = [Math.ceil((seats * 2) / 3), 3].map((alive) => `${T.clock(T.forTheLiving(st.dayMs, alive, seats))} with ${alive} alive`);
		rows.push(...prose(`With ${seats} players, the discussion is ${T.clock(st.dayMs)} at the start, ${at.join(', ')}. Nominations shorten the same way.`, 'dim'));
	} else rows.push(...prose('Every day has the lengths above. Turned on, the discussion and nominations get shorter as players die.', 'dim'));
	const hand = !!st.countByHand;
	rows.push(blank(), buttonBlock([btn(hand ? 'Votes: I count the hands' : 'Votes: the clock goes round', () => { st.countByHand = !hand; save(); render(); }, { style: hand ? undefined : 'on', width: INNER })]),
		...prose(hand ? 'You answer for each voter as you come to them.' : 'Where players have phones, a hand goes round the circle and takes each vote as it reaches them. You can stop it at any time.', 'dim'));
	rows.push(blank(), ...soundSwitches());
	rows.push(blank(), ...prose('New lengths apply from the next day (or the next speech). A running clock can always be paused, restarted or given more time.', 'dim'));
	return rows;
}

/** The clocks as a page of setting the table. */
function soundsPage(): Row[] {
	const close = () => { ui.sounds = false; if (location.hash === '#sounds') setAddress(location.pathname + location.search); render(); };
	return [...keptHead('Sounds', 'Back', close), ...soundRows((t, ink) => prose(t, ink), render), footButtons(backWay(close), btn('Done \u203a', close, { style: 'primary' }))];
}
function clocksPage(): Row[] {
	const close = () => { ui.clocks = false; render(); };
	return [...keptHead('The clocks', 'Back', close), ...clockRows(), endPanel(), footButtons(backWay(close), btn('Done \u203a', close, { style: 'primary' }))];
}

/** The way to the clocks before the game: what they are set to, in a line. */
/** The way to the sound and the recording before the game: what is on, in a line. */
function soundEntry(): Row {
	const st = saved.settings;
	return entryRow('\u266a', 'Sound and recording', `${st.buzz !== false ? 'Buzz' : 'No buzz'}${st.bell ? ', bell' : ''}; ${rec.on ? 'recording on' : 'recording off'}`, () => { ui.records = true; void refreshRecords(); render(); });
}

function clocksEntry(): Row {
	const st = saved.settings;
	return entryRow('\u263c', 'The clocks', `Talk ${T.clock(st.dayMs)}, nominations ${T.clock(st.nominationsMs)}${st.autoClock ? '; shorter as players die' : ''}${st.bell ? '; bell' : ''}`, () => { ui.clocks = true; render(); });
}

/** The grimoire's settings, each thing a page of its own: the clocks, the phones, the characters, starting again, home. */
function settingsScreen(): Row[] {
	const rows: Row[] = [rubric('Settings')];
	const to = (t: Tab) => () => { if (villageGame() || ui.drawer) ui.drawer = t; else ui.tab = t; render(); };
	const entry = (label: string, sub: string, act: () => void, style?: Button['style']) => rows.push(as({ k: 'entry', label, sub, act, style }, buttonBlock([btn(label, act, { width: INNER, style })])), ...prose(sub, 'dim').map((l) => as({ k: 'none' }, l)), blank());
	entry('The clocks', 'How long the discussion, nominations and speeches run.', to('options'));
	entry(link ? 'Players\u2019 phones (room open)' : 'Players\u2019 phones', 'Link each player\u2019s phone, and the village.', to('phones'));
	entry('The script', 'Its characters, what they do, and how many of each.', () => { ui.reading = true; render(); });
	entry('Share the script', 'A link or a web page with every character, for your players. Nothing secret.', () => { ui.sharing = true; ui.lookAt = ''; render(); });
	entry(rec.on ? 'Sound and recording (recording)' : 'Sound and recording (recording off)', 'The bell, the buzz when time is up, and every game written down on this phone, with a summary of each to share. Never sent anywhere.', () => { ui.records = true; void refreshRecords(); render(); });
	const names = state.seats.map((x) => x.name);
	const sure = (k: typeof ui.confirmRestart, label: string, sub: string, run: () => void) =>
		entry(ui.confirmRestart === k ? label + ': sure? This game ends' : label, ui.confirmRestart === k ? 'Tap again to start again.' : sub, () => { if (ui.confirmRestart === k) { ui.confirmRestart = ''; run(); } else { ui.confirmRestart = k; render(); } }, ui.confirmRestart === k ? 'danger' : undefined);
	if (names.length) sure('same', 'Start again, same players', 'Back to choosing the characters; the names and seats stay.', () => {
		const scriptId = state.scriptId;
		ui.names = names.join('\n');
		newGame();
		if (act({ type: 'create', names, scriptId })) { ui.setup = 'characters'; seatLobby(); render(); }
	});
	sure('new', 'A new game', 'Back to the script and the names.', () => { if (names.length) ui.names = names.join('\n'); ui.setup = 'script'; newGame(); });
	entry('Home', 'Close the grimoire; the game is kept for later.', () => go(''), 'quiet');
	return rows;
}

// ---- night ----------------------------------------------------------------------------
//
// Two faces. The Storyteller's view names who to rouse next and, for the
// roles that learn something, offers answers to choose from. Then the book
// is handed to the player, who sees only their own pages (see "the player's
// pages" below) and ends on a page telling them to hand it back.

function evilTeam() {
	const tricks = G.magicians(state), team = (t: string) => state.seats.filter((s) => G.teamOf(state, s.character) === t || tricks.includes(s.id));
	return { demon: team('demon'), minions: team('minion') };
}

function flagsText(id: SeatId): string[] {
	const f: string[] = [];
	const s = state.seats[id];
	if (G.isMisled(s.character)) f.push(`Actually the ${charName(s.character)} (thinks they are the ${charName(s.believes)}).`);
	if (G.isPoisoned(state, id)) f.push('Poisoned.');
	if (state.redHerring === id) f.push('The red herring.');
	return f;
}

const { playerPicks, PICK_PROMPT, pickAllowed } = V;

/** Information roles where the Storyteller settles the answer before handing the phone over. */
const answerFirst = (kind: string, seat: SeatId | null) => G.stepAction(kind) === 'tell' && playerPicks(kind, state, seat) === 0;

/** The character a step is about: the evil-team and reveal steps are about the player's own. */
const stepRole = (kind: string, seat: SeatId | null) => V.stepRole(state, kind, seat);

/** What a wake is for, when it is not plainly the character's ability. */
const WAKE_NOTE: Record<string, string> = {
	[G.REVEAL]: ' (sees their character)',
	[G.MINION_INFO]: ' (learns their Demon)',
	[G.DEMON_INFO]: ' (learns Minions and bluffs)',
	[G.GODFATHER_INFO]: ' (learns which Outsiders are in play)',
	[G.EXORCISED]: ' (learns who the Exorcist is; does not act tonight)',
	[G.LUNATIC_INFO]: ' (thinks they are the Demon)',
	[G.LUNATIC]: ' (the Lunatic, choosing as the Demon)',
	[G.NEW_DEMON]: ' (is now the Demon)',
	[G.SUMMONER_INFO]: ' (learns three bluffs)',
	[G.SHEARS]: ' (the Barber is dead: may have two players swap characters)',
	[G.TEA]: ' (the Hatter is dead: may become another)',
	'evil-twin': ' (learns their twin)',
	[G.TOLD]: ' (to be told something new)'
};

/** What this wake tells its player about themself, for the Storyteller to say or point out (the phone's pages show it). */
function newsText(step: G.NightStep): string {
	if (step.seat === null) return '';
	const w = V.wakeFor(state, step);
	const changed = G.wakesPlayer(step.kind) && G.changeNews(state, step.seat);
	const said = w.sections.find((x) => x.title === 'Your team')?.lines[0];
	const team = changed && said && state.night?.n !== 1 ? ` Their team: ${said}.` : '';
	const you = changed ? ` Tell them: you are ${w.sections[0].lines[0]}.${team}` : '';
	const sees = (G.wakesPlayer(step.kind) && state.news?.find((x) => x.seat === step.seat)?.sees) || [];
	const words = new Set((G.wakesPlayer(step.kind) && state.news?.find((x) => x.seat === step.seat)?.words) || []);
	return you + (words.has('widow') ? ' Tell them: a Widow is in play.' : '') + (words.has('courtier') ? ' Tell them: the Courtier chose the Vizier, so their ability is gone for three days. They still cannot die by day.' : '') + ((f) => (f === undefined ? '' : ` Tell them: the Fearmonger chose ${name(f)}.`))(G.wakesPlayer(step.kind) ? state.news?.find((x) => x.seat === step.seat)?.fears : undefined) + (words.has('poppy-grower') ? ` The Poppy Grower is dead. Tell them their team: ${state.seats[step.seat!] && G.teamOf(state, state.seats[step.seat!].character) === 'demon' ? 'their Minions are ' + evilTeam().minions.map((m) => m.name).join(', ') : 'their Demon is ' + evilTeam().demon.map((m) => m.name).join(' and ')}.` : '') + (words.has('preacher') ? ' Tell them: the Preacher chose them, and they have no ability.' : '') + sees.map((x) => ` Show them ${name(x.seat)}: the ${charName(x.as)}.`).join('') + (w.twin ? ` Their twin: ${w.twin.flatMap((x) => x.lines).join(', ')}.` : '');
}

/** A command that settles something on the way through a step: the players already pointed at stay picked. */
function actKeepingPicks(cmd: Command) {
	const picks = [...ui.picks];
	if (act(cmd)) { ui.picks = picks; render(); }
}

/** What both twins' pages show: the Storyteller chooses, the same for both. */
function twinChoiceRows(): Row[] {
	const choose = (namesOnly: boolean, label: string) => btn(label, () => actKeepingPicks({ type: 'set-twin-info', namesOnly }), { style: !!state.twinNamesOnly === namesOnly ? 'on' : undefined });
	return [...prose('Each twin’s page shows the other’s:', 'dim'), ...buttonRows([choose(false, 'Name and character'), choose(true, 'Name only')])];
}

function groupLabel(kind: string): string {
	const { demon, minions } = evilTeam();
	if (G.poppies(state)) return 'With the Poppy Grower, nobody evil learns who the others are';
	if (kind === G.MINION_INFO) return `The Minions: ${minions.map((m) => m.name).join(', ')}`;
	if (kind === G.DEMON_INFO) return `The Demon: ${demon.map((d) => d.name).join(', ')}`;
	return '';
}

/** A player and the character they are, with its portrait: whom the page is about. */
const whoRow = (id: SeatId, role: CharacterId, note = ''): Row => {
	const ground = groundOf(G.CATALOG.find((c) => c.id === role)?.team);
	return roleEntry(role, charName(role), ground, name(id) + note, 2);
};

function nightPanel(): Row[] {
	const rows: Row[] = [];
	const steps = G.nightSteps(state);
	const step = G.nextStep(state);
	// Progress through tonight's wakings, shown inside the panel below.
	const progress = as({ k: 'steps', steps: steps.map((s) => (s.done ? 'done' : s.id === step?.id ? 'now' : 'later')) }, row(txt(center(steps.map((s) => (s.done ? '·' : s.id === step?.id ? '»' : 'o')).join(' '), INNER), 'dim', 'art')));
	if (ui.decision) return [...rows, ...decisionRows()];
	if (!step) {
		const deaths = state.night!.deaths;
		rows.push(rubric('Dawn'), progress);
		rows.push(...prose(deaths.length ? `Died in the night: ${deaths.map(name).join(', ')}.` : 'Nobody died in the night.'));
		rows.push(...buttonRows([btn('Start the day', () => act({ type: 'end-night' }), { style: 'primary' })]));
		return rows;
	}
	const kind = step.kind;
	const who = step.seat === null ? null : state.seats[step.seat];
	// (waking for an ability they have besides their own)
	const extra = who ? V.wakeFor(state, step).as : undefined;
	rows.push(rubric('Next to wake'), progress);
	rows.push(...(who ? [whoRow(who.id, stepRole(kind, who.id), extra === 'lil-monsta' ? ' and the other Minions' : extra ? `, with the ${charName(extra)}\u2019s ability` : kind === G.DEMON_INFO && state.seats[who.id].character === 'legion' ? ' (learns who else is Legion, and bluffs)' : WAKE_NOTE[kind] ?? '')] : prose(groupLabel(kind), 'gold')));
	rows.push(...peekRows());
	// (what is said about the one waking: for a role that is told something it goes under the buttons, which
	// must be on the page's first leaf however full the table)
	const top = rows.length;
	// (what the Storyteller needs only now and then, nested under one button, so the page's buttons keep their places)
	const facts: Row[] = [];
	const flags = who ? flagsText(who.id) : [];
	if (who) {
		for (const f of flags) facts.push(...prose(f, 'evil'));
		facts.push(...prose(G.charDef(script(), extra ?? stepRole(kind, who.id)).ability, 'dim'));
		const news = newsText(step);
		if (news) rows.push(...prose(news.trim(), 'gold'));
		if (news && V.wakeFor(state, step).twin) rows.push(...twinChoiceRows());
		if (kind === G.LUNATIC_INFO) rows.push(...prose('The Lunatic: wake them as the Demon. Point at any players as their Minions and give three bluffs; the real Demon learns who the Lunatic is and what they choose each night.', 'evil'));
		if (kind === G.LUNATIC) rows.push(...prose('The Lunatic: play along, but their choice kills no one. The real Demon learns whom they chose.', 'evil'));
		if (kind === 'gossip') rows.push(...prose('The Gossip does not wake. Their statement today was true: you choose who dies.', 'evil'));
		if (kind === 'moonchild') rows.push(...prose('The Moonchild chose earlier: if that player is good, they die now.', 'dim'));
		if (kind === G.SHEARS) rows.push(...prose(`The Barber is dead: ${who.name}, the Demon, may choose two players, who swap characters.`, 'evil'));
		if (kind === 'barber') rows.push(...prose(`The Barber does not wake. They were drunk or poisoned, or there is no Demon to ask: nobody swaps.`, 'evil'));
		if (kind === 'xaan') rows.push(...prose('The Xaan does not wake. Tonight is their night: every Townsfolk is poisoned from now until dusk.', 'evil'));
		if (kind === 'princess') rows.push(...prose('The Princess does not wake. Whom they nominated was executed today: the Demon kills no one tonight.', 'dim'));
		if (kind === 'sweetheart') rows.push(...prose('The Sweetheart does not wake: you choose who is drunk from now on.', 'evil'));
		if (kind === 'cacklejack') rows.push(...prose(`The Cacklejack does not wake. They chose ${name(state.effects.find((q) => q.kind === 'not-me' && q.by === who.id)?.target ?? who.id)}: change the character of anybody else.`, 'evil'));
		if (kind === 'mezepheles') rows.push(...prose(`The Mezepheles does not wake. ${state.turning?.filter((x) => x.by === who.id).map((x) => name(x.seat)).join('') || 'Somebody'} said the word: if the Mezepheles is sober and healthy they turn evil now, and you tell them next.`, 'evil'));
		if (kind === 'legion') rows.push(...prose('Legion does not wake. Somebody might die tonight: you choose who, or nobody.', 'evil'));
		if (kind === 'atheist') rows.push(...prose('There is no Demon: the Atheist is in play, and you are the evil team. Kill somebody tonight, or nobody, as a Demon might.', 'evil'));
		if (kind === 'amnesiac-hand') {
			const own = G.riddleOf(state, who.id), open = () => { ui.visit = newVisit(who.id); render(); };
			rows.push(...prose(own ? `Nobody wakes for this. ${who.name}\u2019s ability is yours to run: ${own.text}` : `${who.name} does not know their ability, and has none yet. Make one for them: then the night goes on.`, 'evil'),
				...buttonRows(own ? [btn('Done', () => act({ type: 'acknowledge' }), { style: 'primary' }), btn('Their ability', open, { style: 'quiet' })] : [btn('Give them an ability', open, { style: 'primary' })]));
			return rows;
		}
		if (kind === 'monsta-kill') rows.push(...prose(`Nobody wakes. ${who.name} minds Lil\u2019 Monsta. Somebody might die tonight: you choose who, or nobody.`, 'evil'));
		if (kind === 'lil-monsta') rows.push(...prose(G.poppies(state) ? `With the Poppy Grower alive the Minions wake one by one, until one of them takes Lil\u2019 Monsta. ${who.name}: do they?` : 'Wake every Minion together. They choose, without a word, which of them minds Lil\u2019 Monsta tonight: that one is the Demon.', 'gold'));
		if (kind === 'leviathan') rows.push(...prose('The Leviathan kills nobody by night. It chooses a good player it has not chosen before: a Banshee dies, and a Farmer, a Ravenkeeper or a Sage among them uses their ability and lives.', 'dim'));
		if (kind === 'riot') rows.push(...prose('Riot kills nobody by night. They choose a good player: a Banshee, a Farmer, a Ravenkeeper or a Sage among them uses their ability.', 'dim'));
		if (kind === 'riot-rise') rows.push(...prose('The third day comes, and every Minion becomes Riot. Each is told when you go on.', 'gold'));
		if (kind === 'yaggababble') { const n = state.night?.phrases?.find((x) => x.by === who.id)?.times ?? 0; rows.push(...prose(`The Yaggababble does not wake. They said their phrase ${n === 1 ? 'once' : `${n} times`} today: you may kill ${n === 1 ? 'a player' : `up to ${n} players`}, or nobody.`, 'evil')); }
		if (kind.startsWith(G.HAND)) rows.push(...prose(kind === G.HAND + 'lil-monsta' ? 'With the Magician alive, you choose which Minion minds Lil\u2019 Monsta tonight: that one is the Demon. The Minions are told.' : G.byHand(kind) === 'summoner' ? `Nobody wakes. ${who.name}, the Summoner, has lost the ability, so it is yours: you choose who becomes the Demon, and which.` : `Nobody wakes. ${who.name}, the Plague Doctor, is dead, so this ability is yours: you choose.`, 'evil'));
		if (G.byHand(kind) === G.CAST) { const n = G.kazaliMinions(state); rows.push(...prose(`The Kazali points at a player and names a Minion for them${n > 1 ? ` (${Number(kind.split('-')[1])} of ${n})` : ''}. That player is told when they wake.`, 'gold')); }
		if (kind === G.TEA) rows.push(...prose(`The Hatter is dead. ${who.name} may become another ${G.teamOf(state, who.character) === 'demon' ? 'Demon' : 'Minion'}${G.mustTurn(state, who.id) ? ', and cannot stay as they are: somebody else has just become that' : ', or stay as they are'}.`, 'gold'));
		if (kind === 'summoner') rows.push(...prose(state.night!.n < G.SUMMON_NIGHT ? 'The Pukka may be summoned tonight; any other Demon waits for the third night.' : 'The third night: whoever they choose becomes an evil Demon, and acts tonight.', 'gold'));
		if (kind === 'engineer') rows.push(...prose('Once a game: the Demon there is to be, or every Minion. Whoever is changed is told it on their next wake.', 'dim'));
		if (kind === G.LIFE) rows.push(...prose(`The Al-Hadikhia chose ${state.night!.hadikhia!.seats.map(name).join(', ')}: say so aloud. ${who.name} nods to live, or shakes their head to die. If all three live, all three die.`, 'gold'));
		if (kind === 'organ-grinder') rows.push(...prose('Nod: drunk until dusk, and tomorrow\u2019s votes are open. Shake: everybody votes with their eyes closed.', 'gold'));
		const held = heldFor(step);
		if (held && G.stepAction(kind) === 'choose' && !G.pickSpec(state, kind, step.seat).onlySelf) rows.push(...prose(held.picks.length ? `${who.name} chose ${held.picks.map(name).join(' and ')}.` : `${who.name} has read their pages: ask what they choose.`, 'gold'));
		if (kind === 'spy' && G.isDroisoned(state, who.id)) rows.push(...prose('The Spy is poisoned, so what they see need not be true. The phone shows the true grimoire: show it, or tell them otherwise in person.', 'evil'));
	} else {
		rows.push(...prose(kind === G.MINION_INFO ? 'They wake together and learn who their Demon is.' : 'They learn their Minions, and three characters not in play.', 'dim'));
	}
	const about = G.stepAction(kind) === 'tell' ? rows.splice(top) : [];
	if (!about.length) rows.push(blank());

	const hand = (page: Show['page'], label = 'Hand them the phone') =>
		btn(label, () => beginShow(step, page, []), { style: 'primary' });
	const need = playerPicks(kind, state, step.seat);
	const action = G.stepAction(kind);

	// Their own phone, if they have one linked.
	const phone = step.seat !== null ? peerOfSeat(step.seat) : null;
	if (ui.remote && ui.remote.wakeId === V.wakeFor(state, step).id) {
		rows.push(...prose(ui.remote.answered ? `Waiting for ${who?.name} to finish reading...` : `Sent to ${who?.name}'s phone. Waiting for them...`, 'gold'));
		rows.push(...buttonRows([btn('Take it back', () => takeBack(phone), { style: 'quiet' })]));
		return rows;
	}
	const sendWake = (withAnswer: boolean) => btn(`Send to ${who?.name}'s phone`, () => wakePhone(step, phone!, withAnswer), { style: 'primary' });
	if (phone && canSendFirst(step)) rows.push(...buttonRows([sendWake(false)]));

	if (action === 'choose') {
		rows.push(...chooseRows(kind, step.seat, hand('who')));
	} else if (action === 'acknowledge') {
		// A character the app does not model (the experimental ones): the Storyteller works its ability
		// out, and may write what they learn, for their card to show.
		if (who && !G.isModelled(stepRole(kind, who.id))) {
			if (ui.wakeNote.step !== step.id) ui.wakeNote = { step: step.id, text: '' };
			rows.push(field('wake-note', 'What they learn (shown on their card)', ui.wakeNote.text, (v) => { ui.wakeNote.text = v; render(); }, 60, 'tap to write, or leave empty'));
		}
		rows.push(...buttonRows(G.wakesPlayer(kind)
			? [hand('who'), btn('Done without the phone', () => act({ type: 'acknowledge' }), { style: 'quiet' })]
			: [btn('Done', () => act({ type: 'acknowledge' }), { style: 'primary' })]));
	} else if (need && ui.picks.length < need) {
		rows.push(...buttonRows([hand('who')]));
		rows.push(...prose(`Or tap the ${need === 2 ? 'two players' : 'player'} they point at on the table.`, 'dim'));
	} else {
		settleTold(kind, step.seat!);
		rows.push(...tellRows(kind, step.seat!));
		const info = ui.draftInfo;
		// A falsehood to a hale player waits until the Storyteller insists.
		const told = info ? afterPicks(kind, step.seat!, info) : state;
		const allowed = info && (G.judgeInfo(told, step.seat!, kind, info).truthful || G.isDroisoned(told, step.seat!) || ui.draftOverride);
		const change = btn('Change', () => openTelling(kind, step.seat!, !!adviceFor(kind, step.seat!).only), { style: 'quiet' });
		if (info && allowed) {
			if (phone) rows.push(...buttonRows([sendWake(true)]));
			rows.push(...buttonRows([
				btn(need ? 'Show them the answer' : 'Hand them the phone', () => beginShow(step, need ? 'info' : 'who', [...ui.picks]), { style: 'primary' }),
				btn('Done unshown', () => act({ type: 'tell', info, override: ui.draftOverride }), { style: 'quiet' }),
				change
			]));
		} else if (info) rows.push(...buttonRows([btn('Override: tell it', () => { ui.draftOverride = true; render(); }, { style: 'danger' }), change]));
	}
	rows.push(...about);
	const later = steps.filter((s) => !s.done && s.id !== step.id).map((s) => (s.seat === null ? groupLabel(s.kind).split(':')[0] : `${name(s.seat)} (${charName(stepRole(s.kind, s.seat))})`));
	const quiet: Button[] = [btn('Skip', () => act({ type: 'skip', reason: 'Storyteller skipped' }), { style: 'quiet' })];
	if (who && !phone && G.wakesPlayer(step.kind)) quiet.push(btn(`Remind ${who.name}`, () => openRecall(who.id), { style: 'quiet' }));
	// (a mark on the button when something is wrong with them: poisoned, the red herring)
	if (facts.length) quiet.push(btn(flags.length ? 'Ability !' : 'Ability', () => { ui.showAbout = !ui.showAbout; render(); }, { style: ui.showAbout ? 'on' : 'quiet' }));
	if (later.length) quiet.push(btn(ui.showLater ? 'Hide later' : `Later (${later.length})`, () => { ui.showLater = !ui.showLater; render(); }, { style: ui.showLater ? 'on' : 'quiet' }));
	rows.push(blank(), ...buttonRows(quiet));
	if (facts.length && ui.showAbout) rows.push(...facts);
	if (later.length && ui.showLater) rows.push(...prose(`Then: ${later.join(', ')}.`, 'dim'));
	rows.push(...tonightRows());
	rows.push(...storytellerTools());
	return rows;
}

/** A wake with what the Storyteller wrote for it (wakeNote), as a page of what they learn. */
function withNote(w: V.Wake, step: G.NightStep): V.Wake {
	const note = ui.wakeNote.step === step.id ? ui.wakeNote.text.trim() : '';
	return note && !w.info ? { ...w, info: [{ title: 'You learn', lines: [note], style: 'big' }] } : w;
}

/** Send a night step to the player's own phone; in the village, the Storyteller goes to them. */
function wakePhone(step: G.NightStep, phone: string, withAnswer: boolean) {
	const w = withNote(V.wakeFor(state, step, withAnswer ? ui.draftInfo : null, telling() ? offered(state, step.kind) : []), step);
	// (a bot who tells the story cannot hear a wish in the player's own words)
	if (telling() && w.pick?.wishes) { w.pick.wishes = w.pick.wishes.filter((x) => x.id !== 'own'); w.pick.characters = w.pick.wishes.map((x) => x.id); }
	// (each sending its own mark, so a phone can tell a new one from the same one sent again)
	const send = Math.random().toString(36).slice(2, 10);
	ui.told = '';
	if (!withAnswer) ui.held = null;
	ui.remote = { wakeId: w.id, seat: step.seat!, answered: withAnswer && !!playerPicks(step.kind, state, step.seat), send, wake: w };
	ui.shown = SV.sent(ui.shown, step.seat!, w, send);
	// (their screen stands beside the town, where there is room, until it is put away)
	if (villageGame() && ui.peek && room()) ui.watching = true;
	sendTo(phone, { t: 'wake', wake: w, send });
	keepLog(step.seat, w);
	village?.visit(phone);
	render();
}

/** Take the pages back from the player's phone. */
function takeBack(phone: string | null) {
	if (phone) sendTo(phone, { t: 'sleep' });
	if (ui.shown && ui.shown.wakeId === ui.remote?.wakeId) ui.shown = null;
	ui.remote = null;
	render();
}

/** The player has closed their pages (or they are gone from their phone): there is no screen left to see. */
function pagesClosed() {
	if (!ui.shown) return;
	ui.shown = null;
	ui.watching = false;
}

/**
 * The Storyteller's phone is handed to the player for this step. It is written down as the same message a linked
 * phone would be sent (the wake), marked as made on the Storyteller's phone, so a game played on one phone and one
 * played on many give the same record.
 */
function beginShow(step: G.NightStep, page: Show['page'], picks: SeatId[]) {
	ui.show = { step: step.id, page, picks, turn: 0 };
	if (step.seat !== null) rec.add('out', { to: { name: name(step.seat), seat: step.seat, device: null }, via: 'storyteller-phone', msg: { t: 'wake', wake: withNote(V.wakeFor(state, step, ui.draftInfo), step) } });
	render();
}

/** The Storyteller's look at the pages a player has open: the same page, the same ticks, nothing to press for them. */
function watchRows(): Row[] {
	const view = V.publicView(state);
	return stScreenRows(ui.shown!, {
		name,
		deadAtDusk: (id) => !(view.seats.find((s) => s.id === id)?.alive ?? true),
		close: () => { ui.watching = false; ui.peek = false; render(); },
		away: !demoOnly && !peerOfSeat(ui.shown!.seat),
		voice: watchVoice(), brief: villageGame() && !!room()
	});
}

/** The village's voice towards the player whose screen is looked at. */
function watchVoice(): CardVoice | null {
	const peer = ui.shown ? peerOfSeat(ui.shown.seat) : null;
	return village?.voice(peer ?? undefined) ?? null;
}
/** How the look's voice line read when last drawn: the page is drawn again when that changes. */
let voiceDrawn = '';

/** The night has gone on to someone else while a player still reads, and the Storyteller is staying beside them. */
function stayingWith(): boolean {
	const step = state.phase.kind === 'night' ? G.nextStep(state) : null;
	return SV.holds(ui.shown, { wakeId: step ? wakeIdOf(step) : null, seat: step?.seat ?? null }, !!ui.shown && !!peerOfSeat(ui.shown.seat));
}

/** On to the next wake: their pages stay open on their own phone. */
function moveOnFromReader() {
	if (ui.shown) ui.shown = SV.moveOn(ui.shown);
	render();
}

/** The id a step's wake carries. */
const wakeIdOf = (step: G.NightStep) => V.wakeFor(state, step).id;

/** Keep what a wake showed its player, for their log (sent only when the Storyteller keeps logs). */
function keepLog(seat: SeatId | null, w: V.Wake) {
	if (seat === null || state.phase.kind !== 'night') return;
	const e = V.logEntry(w, state.phase.n);
	if (!e) return;
	const list = ((saved.log ??= {})[seat] ??= []);
	const at = list.findIndex((x) => x.id === e.id);
	if (at >= 0) list[at] = e;
	else list.push(e);
	save();
	updatePhones();
}

/** Can this step go to the phone before the Storyteller has decided anything? (Not an answer still to be chosen.) */
function canSendFirst(step: G.NightStep): boolean {
	const need = playerPicks(step.kind, state, step.seat);
	return G.wakesPlayer(step.kind) && !(G.stepAction(step.kind) === 'tell' && (!need || ui.picks.length >= need));
}

/** What this step's player did on their pages, if it still waits for the Storyteller. */
const heldFor = (step: G.NightStep) => (ui.held && ui.held.wakeId === wakeIdOf(step) ? ui.held : null);

/** A player has chosen, or closed their pages, on a step the Storyteller finishes. */
function hold(step: G.NightStep, picks: SeatId[]) {
	ui.held = { wakeId: wakeIdOf(step), picks: [...picks] };
}

/** Back from a question that was cancelled: their choice is put back where it was. */
function restoreHeld() {
	const step = state.phase.kind === 'night' ? G.nextStep(state) : null;
	const held = step ? heldFor(step) : null;
	if (held) ui.picks = [...held.picks];
}

/** The Demon's name, for a step where the Demon chooses for someone else. */
const demonNames = () => state.seats.filter((s) => G.isDemon(state, s.id)).map((d) => d.name).join(' and ');

/**
 * A choosing step on the Storyteller's screen: the players they point at
 * (one, two, three), a character (the Gambler's guess, the Courtier), or no one.
 */
function chooseRows(kind: string, seat: SeatId | null, handOver: Button): Row[] {
	const rows: Row[] = [];
	const spec = G.pickSpec(state, kind, seat);
	const picks = ui.picks;
	if (G.byHand(kind) === 'wizard') return wishRows(G.wakesPlayer(kind) ? handOver : null);
	const storytellers = kind === 'gossip' || kind === 'yaggababble' || kind === 'legion' || kind === 'atheist' || kind === 'monsta-kill' || kind.startsWith(G.HAND);
	// A yes or a no.
	if (spec.onlySelf && seat !== null) {
		const life = kind === G.LIFE;
		if (kind === 'lil-monsta') return [...buttonRows([handOver]), ...prose('Or do they:', 'dim'), ...buttonRows([btn('Mind Lil\u2019 Monsta', () => act({ type: 'choose', targets: [seat] })), ...(spec.noneAllowed ? [btn('Leave it to another', () => act({ type: 'choose', none: true }))] : [])])];
		return [...(G.wakesPlayer(kind) ? buttonRows([handOver]) : []), ...prose(G.wakesPlayer(kind) ? 'Or do they:' : 'You choose:', 'dim'), ...buttonRows([
			btn(life ? 'Live' : 'Be drunk: votes are open', () => act({ type: 'choose', targets: [seat] })), btn(life ? 'Die' : 'Be sober: votes are secret', () => act({ type: 'choose', none: true }), life ? { style: 'danger' } : {})])];
	}
	if (spec.count) {
		if (G.wakesPlayer(kind)) rows.push(...buttonRows([handOver]));
		rows.push(...prose(storytellers ? spec.upTo ? `Tap who dies on the table (${picks.length}, up to ${spec.count}):` : kind === 'gossip' ? 'Tap who dies on the table:' : `Tap ${spec.count === 1 ? 'your choice' : `your ${spec.count} choices`} on the table (${picks.length}/${spec.count}):` : spec.count === 1 ? 'Or tap their choice on the table:' : `Or tap their ${spec.count} choices on the table (${picks.length}/${spec.count}):`, 'dim'));
		const bad = picks.filter((t) => !V.pickAllowed(state, kind, seat, t));
		if (bad.length) rows.push(...prose(`They cannot choose ${bad.map(name).join(', ')}.`, 'evil'));
	}
	const ready = (spec.upTo ? picks.length > 0 : picks.length === spec.count) && (!spec.character || ui.charPick !== null);
	// (once they have chosen, the one next step is to confirm it)
	if (ready) handOver.style = undefined;
	const step = G.nextStep(state), which = () => { ui.which = step?.id ?? ''; render(); };
	if (spec.character && !ready && picks.length === spec.count) {
		// (the player is chosen: what is left to ask is the character, not to hand the phone over again)
		handOver.style = undefined;
		rows.push(...prose(`${picks.length && !(step && heldFor(step)) ? `${picks.map(name).join(', ')}. ` : ''}${G.wakesPlayer(kind) ? 'Now ask them which character.' : 'Which character?'}`, 'gold'), ...buttonRows([
			btn('Which character?', which, { style: 'primary' }), ...(spec.noneAllowed ? [btn('They choose no one', () => act({ type: 'choose', none: true }), { style: 'quiet' })] : [])]));
		return rows;
	}
	const label = [...picks.map(name), ...(ui.charPick ? [charName(ui.charPick)] : [])].join(', ');
	rows.push(...buttonRows([
		btn(ready ? `Confirm: ${label}` : 'Confirm choice', () => act({ type: 'choose', targets: [...picks], ...(ui.charPick ? { character: ui.charPick } : {}) }), { disabled: !ready, style: ready ? 'primary' : undefined }),
		...(ready && spec.character ? [btn('Another character', which, { style: 'quiet' })] : []),
		...(spec.noneAllowed ? [btn('They choose no one', () => act({ type: 'choose', none: true }), { style: 'quiet' })] : [])
	]));
	return rows;
}

/** The Wizard's wish, on the Storyteller's screen: which, of whom, or in their own words. */
function wishRows(handOver: Button | null): Row[] {
	const [id, ...rest] = (ui.charPick ?? '').split(':'), on = G.wishOf(id), words = rest.join(':'), picks = on?.needs ? ui.picks.slice(-on.needs) : [];
	const ready = !!on && picks.length === on.needs && (on.id !== 'own' || !!words.trim());
	if (on && handOver) handOver.style = undefined;
	return [...(handOver ? buttonRows([handOver]) : []), ...prose(!handOver ? 'The wish is yours. What is it, if anything?' : 'Or what do they wish for, if anything?', 'dim'),
		...buttonRows([...G.WISHES, G.OWN_WISH].map((w) => btn(w.name, () => { ui.charPick = w.id; ui.picks = []; render(); }, { style: w.id === on?.id ? 'on' : undefined }))),
		...(on ? prose(on.text, 'gold') : []), ...(on?.needs ? prose(picks.length ? `${picks.map(name).join(', ')}.` : 'Tap whom on the table.', 'gold') : []),
		...(on?.id === 'own' ? [field('wish-own', 'What they wish for', words, (v) => { ui.charPick = `own:${v}`; render(); }, 160, 'in their words')] : []),
		...buttonRows([btn('They wish for this', () => act({ type: 'choose', targets: [...picks], character: ui.charPick! }), { disabled: !ready, style: ready ? 'primary' : undefined }), btn('Not tonight', () => act({ type: 'choose', none: true }), { style: 'quiet' })])];
}

/** The step a character is being picked for, while its page is open. */
const whichStep = () => { const step = ui.which && state.phase.kind === 'night' ? G.nextStep(state) : null; return step?.id === ui.which ? step : null; };

/** Which character they name (the Gambler's guess, the Cerenovus's madness, the Pit-Hag's brew), by kind. */
function whichPage(step: G.NightStep): Row[] {
	const close = () => { ui.which = ''; render(); };
	const teams: [string, G.Team][] = [['Townsfolk', 'townsfolk'], ['Outsiders', 'outsider'], ['Minions', 'minion'], ['Demons', 'demon']];
	const rows: Row[] = [...keptHead('Which character?', 'Back', close), ...prose(`${step.seat === null ? '' : `${name(step.seat)}, the ${charName(stepRole(step.kind, step.seat))}`}${ui.picks.length ? `, chose ${ui.picks.map(name).join(', ')}` : ''}. Ask them, and tap it.`, 'dim')];
	for (const [label, team] of teams) {
		// (the Philosopher takes a good character's ability only)
		const few = G.nameable(state, step.kind, step.seat), n = G.pickSpec(state, step.kind, step.seat).minions;
		const tap = (id: CharacterId) => { ui.charPick = n === undefined ? id : G.tapInto(ui.charPick, id, n, isDemon); if (n !== undefined && !G.whole(ui.charPick, n, isDemon)) return render(); if (villageGame() && heldFor(step)) ui.drawer = null; close(); };
		const of = few ? script().characters.filter((c) => c.team === team && few.includes(c.id) && (!ui.picks.length || !G.suits(state, step.kind, step.seat, c.id) || ui.picks.every((x) => G.suits(state, step.kind, step.seat, c.id)!.includes(x)))) : step.kind === 'philosopher' && G.teamAlignment(team) !== 'good' ? [] : script().characters.filter((c) => c.team === team);
		if (of.length) rows.push(rubric(label), ...buttonRows(of.map((c) => ofChar(c.id, btn(c.name, () => tap(c.id), { style: G.several(ui.charPick).includes(c.id) ? 'on' : undefined })))));
	}
	return [...rows, footButtons(backWay(close))];
}

const LEAN_LABEL: Record<Lean, string> = { neutral: 'Neutral', good: 'Helps good', evil: 'Helps evil' };

/** The game the answer is for: as it is, or for a plan, tonight with the player open to anything. */
const tellingAt = (): GameState => (ui.planning ? G.anyhow(state, ui.planning.to) : state);

/** The game as it will stand once they have chosen (what the answer names, else the picks): choosing the Goon first tonight makes them drunk. */
function afterPicks(kind: string, to: SeatId, info?: Info | null): GameState {
	return ui.planning ? tellingAt() : G.afterGoon(state, kind, to, info ? G.tellChoices(kind, info) : ui.picks);
}

/**
 * What an information role learns, as the night's panel shows it: what has been chosen (or the way to choose it,
 * on a page of its own, so every choice is seen together), and whether it is true.
 */
function tellRows(kind: string, to: SeatId): Row[] {
	const rows: Row[] = [];
	const need = playerPicks(kind, state, to);
	if (need) rows.push(...prose(`They chose ${ui.picks.map(name).join(' and ')}.`, 'gold'), blank());
	// A Fortune Teller made mid-game has no red herring yet: asked before any answer is offered.
	if (kind === 'fortune-teller' && G.needsRedHerring(state, to)) {
		rows.push(...prose('No red herring yet. First choose the good player the Fortune Teller reads as the Demon:', 'evil'));
		rows.push(...buttonRows(state.seats.filter((x) => x.alignment === 'good').map((x) => btn(x.name, () => {
			// (their choices stay while the herring is set)
			actKeepingPicks({ type: 'set-red-herring', seat: x.id });
		}))));
		return rows;
	}
	const caught = afterPicks(kind, to);
	const goon = need ? ui.picks.find((p) => caught !== state && G.hasAbility(caught, p, 'goon')) : undefined;
	if (goon !== undefined) rows.push(...prose(`The Goon: ${name(goon)} is the first to be chosen tonight, so ${name(to)} is drunk until dusk and ${name(goon)} is now ${caught.seats[goon].alignment}.`, 'evil'), blank());
	const info = ui.draftInfo;
	if (!info) {
		const open = (own: boolean) => () => openTelling(kind, to, own);
		const any = G.LEANS.some((l) => adviceFor(kind, to).by[l].length);
		const plan = plannedNow(kind, to);
		if (plan) return [...rows, ...mustTell(kind, to), ...planRows(kind, to), pairBlock([
			btn('Tell them as planned', () => { ui.draftInfo = plan; ui.draftOverride = false; render(); }, { style: 'primary' }), btn('Something else', open(false))])];
		return [...rows, ...mustTell(kind, to), ...planRows(kind, to), pairBlock([
			// (two equal ways to go on: neither is the red one unless it is the only one)
			...(any ? [btn('Suggest something', open(false))] : []),
			btn('I\u2019ll decide', open(true), { style: any ? undefined : 'primary' })])];
	}
	const p = planFor(kind, to);
	if (p && (p.note || p.info)) rows.push(...planRows(kind, to, info));
	// (once chosen, only the answer: the way on must stay on this page, on the smallest phone)
	const v = G.judgeInfo(afterPicks(kind, to, info), to, kind, info);
	rows.push(...prose('To tell: ' + infoText(info, kind) + (v.truthful ? ' (true)' : ' (FALSE)'), v.truthful ? 'gold' : 'evil'));
	if (!v.truthful && !G.isDroisoned(caught, to) && !ui.draftOverride) rows.push(...prose(`${v.reason} They are healthy: telling it needs an override.`, 'dim'));
	return rows;
}

/** What may be said to the one waking, with what the record of the game adds: what went wrong since dawn, what they heard before. */
function adviceFor(kind: string, to: SeatId): G.Advice {
	let wrong = 0;
	for (let i = saved.events.length - 1; i >= 0 && saved.events[i].type !== 'day-began'; i--) {
		const e = saved.events[i];
		if (e.type === 'info-given' && !e.truthful || e.type === 'chose' && !e.effective) wrong++;
	}
	const before = saved.events.flatMap((e) => (e.type === 'info-given' && e.to === to && e.role === kind ? [e.info] : []));
	return G.advise(tellingAt(), kind, to, ui.picks.length && playerPicks(kind, state, to) ? ui.picks : [], { wrong, before });
}

/** With one true thing to say and nobody drunk or poisoned, it is ready to be told: there is nothing to choose. */
function settleTold(kind: string, to: SeatId) {
	if (ui.draftInfo || ui.telling || kind === 'fortune-teller' && G.needsRedHerring(state, to) || ui.picks.length < playerPicks(kind, state, to)) return;
	const { must, only } = adviceFor(kind, to);
	if (only && must === 'truth') ui.draftInfo = only.info;
}

/** Why someone's ability is not to be trusted: who poisoned them, or what they really are. */
function sickOf(at: GameState, to: SeatId): string {
	const s = at.seats[to];
	if (G.isMisled(s.character)) return `Really the ${charName(s.character)}`;
	const e = at.effects.find((x) => (x.kind === 'poisoned' || x.kind === 'drunk') && x.target === to && G.inForce(at, x));
	const made = at.effects.some((x) => x.kind === 'poisoned' && x.target === to) || G.isPoisoned(at, to) ? 'Poisoned' : 'Drunk';
	return e && e.by !== null && e.by !== to ? `${made} by ${name(e.by)}${e.role !== 'storyteller' ? `, the ${charName(e.role)}` : ''}` : made;
}

/** Whether the one waking must be told the truth, and if not, why. */
function mustTell(kind: string, to: SeatId): Row[] {
	if (kind === G.WORD) return prose(state.seats[to].character === 'yaggababble' ? 'Give them a phrase to say in public by day.' : 'Give them a word for a good player to say.', 'dim');
	const caught = afterPicks(kind, to);
	const droisoned = G.isDroisoned(caught, to), vortox = G.vortoxForces(caught, to, kind);
	if (ui.planning) return prose('A plan, true or false. It is looked at again when they wake, and used only if they may be told it then.', 'dim');
	return prose(vortox ? 'The Vortox: they must be told something false.'
		: droisoned ? `${sickOf(caught, to)}: tell them anything, true or false.`
		: 'Sober and healthy: they must be told the truth.', vortox || droisoned ? 'evil' : 'dim');
}

/** One ready answer, all of it a thing to tap: how it leans and whether it is true, the answer, and why. */
function candidateRow(c: G.Candidate, kind: string): Row {
	const answer = wrap(infoText(c.info, kind), INNER - 3), why = wrap(c.why, INNER - 3);
	const on = ui.draftInfo !== null && JSON.stringify(ui.draftInfo) === JSON.stringify(c.info);
	const h = 1 + answer.length + why.length;
	const take = () => { ui.draftInfo = c.info; ui.draftOverride = false; doneTelling(); };
	return as({ k: 'answer', tone: c.truthful ? 'good' : 'evil', truthful: c.truthful, text: infoText(c.info, kind), why: c.why.replace(/^(True|False)\. ?/, ''), on, act: take }, blockRow(h, (cx) => {
		const lean = cx.ink(c.lean === 'good' ? 'good' : c.lean === 'evil' ? 'evil' : 'plain');
		for (let k = 0; k < h; k++) cx.g.set(cx.x, cx.y + k, on ? '\u2588' : '\u258c', on ? cx.ink('gold') : lean);
		const head = LEAN_LABEL[c.lean];
		cx.g.text(cx.x + 3, cx.y, head, lean);
		for (let k = 0; k < head.length; k++) cx.g.bold(cx.x + 3 + k, cx.y);
		cx.g.text(cx.x + 5 + head.length, cx.y, c.truthful ? 'true' : 'FALSE', cx.ink(c.truthful ? 'good' : 'evil'));
		answer.forEach((l, k) => cx.g.text(cx.x + 3, cx.y + 1 + k, l, cx.ink('gold')));
		why.forEach((l, k) => cx.g.text(cx.x + 3, cx.y + 1 + answer.length + k, l, cx.ink('dim')));
		cx.hit({ x: cx.x, y: cx.y, w: cx.w, h }, take);
	}));
}

/** The step whose answer is being chosen, if that page may still be open. */
function tellingStep(): { kind: string; to: SeatId } | null {
	if (ui.planning) return ui.telling ? { kind: ui.planning.kind, to: ui.planning.to } : null;
	if (!ui.telling || state.phase.kind !== 'night' || ui.decision) return null;
	const step = G.nextStep(state);
	return step && step.seat !== null && G.stepAction(step.kind) === 'tell' ? { kind: step.kind, to: step.seat } : null;
}

/** What was planned for this player and this ability. */
const planFor = (kind: string, to: SeatId): G.Plan | undefined => { const p = saved.plans?.[to]; return p && p.kind === kind ? p : undefined; };
/** What was planned, if it may be said now. */
function plannedNow(kind: string, to: SeatId): Info | null {
	const p = planFor(kind, to);
	return p?.info && G.planHolds(state, kind, to, p.info).ok ? p.info : null;
}
/** The plan, as it is read when the time comes: the note, and what became of the answer. */
function planRows(kind: string, to: SeatId, telling: Info | null = null): Row[] {
	const p = planFor(kind, to);
	if (!p) return [];
	const rows: Row[] = p.note ? prose(`Your note: ${p.note}`, 'gold') : [];
	if (p.info && telling && infoText(p.info, kind) === infoText(telling, kind)) return rows;
	if (p.info) { const h = G.planHolds(state, kind, to, p.info); rows.push(...prose(h.ok ? `Planned: ${infoText(p.info, kind)} (${h.truthful ? 'true' : 'FALSE'})` : `Your plan will not do tonight (${infoText(p.info, kind)}). ${h.why}`, 'gold')); }
	else if (p.lean) rows.push(...prose(`You meant to pick something that ${LEAN_LABEL[p.lean].toLowerCase()}.`, 'dim'));
	return rows;
}

/** Planning ahead: everyone still to be told something, tonight or on the night to come. */
function planPage(): Row[] {
	const due = G.toPlan(state), at = ui.plan!.seat, one = due.find((x) => x.seat === at);
	const close = () => { ui.plan = null; render(); };
	if (!one) {
		const line = (x: { seat: SeatId; kind: string }) => { const p = planFor(x.kind, x.seat); return !p || !p.info && !p.lean && !p.note ? 'Nothing planned.' : [p.info ? infoText(p.info, x.kind) : p.lean ? LEAN_LABEL[p.lean] : '', p.note ?? ''].filter(Boolean).join(' \u00b7 '); };
		return [...keptHead('Plan ahead', 'Back', close), ...prose(state.phase.kind === 'night' ? 'Still to be told something tonight.' : 'Who will be told something tonight, as things stand.', 'dim'),
			...due.flatMap((x) => [blank(), entryRow('?', `${name(x.seat)}, the ${charName(stepRole(x.kind, x.seat))}`, line(x), () => { ui.plan = { seat: x.seat }; render(); }, planFor(x.kind, x.seat) ? 'on' : undefined)]),
			...(due.length ? [] : prose('Nobody.', 'dim')), footButtons(backWay(close))];
	}
	const { seat, kind } = one, p = planFor(kind, seat), back = () => { ui.plan = { seat: null }; render(); };
	const put = (change: Partial<G.Plan>) => { const q = { ...p, kind, ...change }; if (!q.info && !q.lean && !q.note) delete saved.plans?.[seat]; else (saved.plans ??= {})[seat] = q; save(); render(); };
	const open = (own: boolean) => () => {
		ui.planning = { kind, to: seat, kept: { picks: ui.picks, info: ui.draftInfo, override: ui.draftOverride } };
		ui.telling = true; ui.compose = own; ui.picks = []; ui.draftInfo = null; ui.own = emptyOwn(); ui.leaning = p?.lean ?? null; ui.allOfThem = false; render();
	};
	const now = G.tonight(state), sick = G.vortoxForces(now, seat, kind) ? 'As things stand, the Vortox: something false.' : G.isDroisoned(now, seat) ? `As things stand: ${sickOf(now, seat).replace(/^./, (c) => c.toLowerCase())}. They may be told anything.` : 'As things stand, sober and healthy: they will be told the truth.';
	const rows: Row[] = [...keptHead(`${name(seat)}, the ${charName(stepRole(kind, seat))}`, 'Back', back), ...prose(sick, 'dim')];
	rows.push(rubric('If there is a choice'), ...buttonRows([...G.LEANS.map((l) => btn(LEAN_LABEL[l], () => put({ lean: p?.lean === l ? undefined : l }), { style: p?.lean === l ? 'on' : undefined })), btn('Decide then', () => put({ lean: undefined }), { style: p?.lean ? undefined : 'on' })]));
	// (who chooses before they learn cannot be answered yet)
	if (!playerPicks(kind, now, seat)) {
		rows.push(rubric('What to say'));
		if (p?.info) rows.push(...prose(`${infoText(p.info, kind)} (${G.judgeInfo(now, seat, kind, p.info).truthful ? 'true as things stand' : 'FALSE as things stand'})`, 'gold'));
		rows.push(...buttonRows([btn(p?.info ? 'Suggest another' : 'Suggest something', open(false)), btn('I\u2019ll decide', open(true)), ...(p?.info ? [btn('Forget it', () => put({ info: undefined }), { style: 'quiet' })] : [])]));
	} else rows.push(...prose('They choose before they learn, so the answer itself waits until then.', 'dim'));
	rows.push(rubric('A note to yourself'), field('plan-note', 'Shown when they wake', p?.note ?? '', (x) => put({ note: x.trim() || undefined }), 160, 'anything to remember'));
	rows.push(footButtons(backWay(back)));
	return rows;
}

/** Two ways on, held together at the foot of a phone. */
function pairBlock(buttons: Button[]): Row {
	const r = buttonBlock(buttons);
	if (r.plain?.k === 'buttons') r.plain.both = true;
	return r;
}

/** Open the page for choosing what they learn; from the town's bar, the town comes back when it is chosen. */
function openTelling(kind: string, to: SeatId, own: boolean, fromTown = false) {
	ui.telling = true; ui.compose = own; ui.tellFromTown = fromTown;
	if (own && !playerPicks(kind, state, to)) ui.picks = [];
	ui.draftInfo = null; ui.draftOverride = false; ui.own = emptyOwn(); ui.leaning = planFor(kind, to)?.lean ?? null;
	if (fromTown) openDrawer('actions'); else render();
}
function doneTelling() {
	ui.telling = false;
	if (ui.planning) {
		const { kind, to, kept } = ui.planning;
		if (ui.draftInfo) { (saved.plans ??= {})[to] = { ...planFor(kind, to), kind, info: ui.draftInfo }; save(); }
		ui.planning = null;
		ui.picks = kept.picks; ui.draftInfo = kept.info; ui.draftOverride = kept.override; ui.compose = false;
		return render();
	}
	if (ui.tellFromTown) { ui.tellFromTown = false; ui.drawer = null; }
	render();
}

/** Choosing what they learn: suggestions by whom they help, or an answer of the Storyteller's own. */
function tellPage(kind: string, to: SeatId): Row[] {
	const close = doneTelling;
	const head = [...keptHead(`What ${name(to)} learns`, 'Back', close), whoRow(to, stepRole(kind, to))];
	if (ui.compose) return [...head, ...ownRows(kind, to)];
	const { by, must } = adviceFor(kind, to), now = G.standing(state), has = (l: Lean) => by[l].length > 0;
	const lean = ui.leaning ?? (has(now.lean) ? now.lean : has('neutral') ? 'neutral' : G.LEANS.find(has) ?? 'neutral');
	const rows: Row[] = [...head, ...mustTell(kind, to), ...prose(now.says, 'dim')];
	rows.push(blank(), buttonBlock(G.LEANS.map((l) => btn(LEAN_LABEL[l], () => { ui.leaning = l; ui.allOfThem = false; render(); }, { style: l === lean ? 'on' : 'quiet', aria: `${LEAN_LABEL[l]}: ${by[l].length}` }))));
	const shown = ui.allOfThem ? by[lean] : by[lean].slice(0, 4);
	for (const c of shown) rows.push(blank(), candidateRow(c, kind));
	if (!shown.length) rows.push(blank(), ...prose(`${must === 'truth' ? 'Nothing true' : must === 'lie' ? 'Nothing false' : 'Nothing'} they could be told ${lean === 'neutral' ? 'sits in the middle' : `helps ${lean} more than the rest`}.`, 'dim'));
	const own = () => { ui.compose = true; if (!playerPicks(kind, state, to)) ui.picks = []; ui.own = emptyOwn(); render(); };
	rows.push(blank(), ...buttonRows([
		...(by[lean].length > shown.length ? [btn('More like these', () => { ui.allOfThem = true; render(); }, { style: 'quiet' })] : []),
		btn('I\u2019ll decide', own)]));
	rows.push(footButtons(backWay(close)));
	return rows;
}

/** The Storyteller's own answer: tap the players, choose the rest, and see at once whether it is true and may be told. */
function ownRows(kind: string, to: SeatId): Row[] {
	if (kind === G.WORD) {
		const yagg = state.seats[to].character === 'yaggababble';
		return [...prose(yagg ? 'A phrase they can drop into a conversation, not so odd that it stands out.' : 'A word people might say, though not in every sentence.', 'dim'),
			field('secret-word', yagg ? 'Their phrase' : 'Their word', '', (v) => { if (!v.trim()) return; ui.draftInfo = { kind: 'secret', text: v.trim() }; ui.draftOverride = false; doneTelling(); }, 60, 'tap to write it'),
			footButtons(backWay(doneTelling))];
	}
	const form = formOf(tellingAt(), kind, to), d = ui.own, picks = ui.picks, rows: Row[] = [];
	const say = (x: OwnDraft) => made(kind, kind === 'cult-leader' ? [to] : picks, x), judge = (i: Info) => G.judgeInfo(afterPicks(kind, to, i), to, kind, i);
	const set = (x: OwnDraft) => { ui.own = x; ui.draftOverride = false; ui.message = ''; render(); };
	// (a choice that would make the answer true is marked, once the rest of it is there)
	const mark = (x: OwnDraft) => { const i = say(x); return !!i && judge(i).truthful; };
	const info = say(d), v = info && judge(info), caught = afterPicks(kind, to, info), vortox = G.vortoxForces(caught, to, kind), sick = G.isDroisoned(caught, to);
	const need = form.players - picks.length, blankChar = form.chars?.findIndex((_, i) => !d.chars[i]) ?? -1;
	const table_ = (): Row[] => table((id) => ({ ...grimoireLook(id), style: picks.includes(id) ? 'on' : undefined, off: id === to }), [need > 0 ? `${picks.length} of ${form.players}` : 'Chosen']);
	if (form.players) rows.push(...table_());
	// What it comes to, and the way on.
	const may = !!v && v.wellFormed && (vortox ? !v.truthful : v.truthful || sick);
	const ready = info && v ? (v.wellFormed ? `To tell: ${infoText(info, kind)}` : v.reason) : d.value !== 'none' && need > 0 ? `${form.askPlayers}${picks.length ? ` (${picks.length} of ${form.players})` : ''}` : blankChar >= 0 ? form.chars![blankChar].ask : form.values?.ask ?? 'Choose what they learn';
	const why = ui.planning ? 'Kept for if they are drunk or poisoned.' : `Allowed: ${sickOf(caught, to).replace(/^./, (c) => c.toLowerCase())}.`;
	const verdict = !v || !v.wellFormed ? [] : prose(
		may ? (v.truthful ? `TRUE.${sick && !ui.planning ? ` ${sickOf(caught, to)}, so a falsehood would do too.` : ''}` : `FALSE. ${v.reason} ${vortox ? 'The Vortox asks for that.' : why}`)
			: vortox ? 'TRUE, but under the Vortox they must be told something false.' : `FALSE. ${v.reason} They are sober and healthy: this breaks the rules.`, 'gold');
	const use = () => { ui.draftInfo = info; doneTelling(); };
	const answer: Row[] = [rubric('Your answer'), ...prose(ready, 'gold'), ...verdict,
		...(may ? buttonRows([btn('Use this', use, { style: 'primary' })]) : v?.wellFormed ? buttonRows([btn('Tell it anyway', () => { ui.draftOverride = true; use(); }, { style: 'danger' })]) : [])];
	// (beside the circle, or held at the foot of a phone, the answer comes first; else under what it is made of)
	if (form.players) rows.push(...answer);
	form.chars?.forEach((c, i) => {
		const put = (id: CharacterId): OwnDraft => { const chars = [...d.chars]; chars[i] = id; return { chars }; };
		rows.push(rubric(c.ask), ...buttonRows(c.from.map((id) => ofChar(id, btn(charName(id), () => set(put(id)), { style: d.chars[i] === id ? 'on' : undefined, truth: mark(put(id)) })))));
	});
	if (form.values) {
		rows.push(rubric(form.values.ask), ...buttonRows(form.values.from.map(({ label, value }) => btn(label, () => set({ chars: value === 'none' ? [] : d.chars, value: d.value === value ? undefined : value }), { style: d.value === value ? 'on' : undefined, truth: mark({ ...d, value }) }))));
	}
	if (form.several) {
		const flip = (id: CharacterId): OwnDraft => ({ chars: d.chars.includes(id) ? d.chars.filter((x) => x !== id) : [...d.chars, id] });
		rows.push(rubric(form.several.ask), ...buttonRows(form.several.from.map((id) => ofChar(id, btn(charName(id), () => set(flip(id)), { style: d.chars.includes(id) ? 'on' : undefined })))));
	}
	if (!form.players) rows.push(...answer);
	const back = () => { ui.compose = false; if (!playerPicks(kind, state, to)) ui.picks = []; render(); };
	rows.push(blank(), ...buttonRows([btn('Suggest something', back)]));
	rows.push(footButtons(backWay(doneTelling)));
	return rows;
}

function decisionRows(): Row[] {
	const p = ui.pending!;
	const resubmit = (patch: Record<string, unknown>) => act({ ...p, ...patch } as Command);
	const rows = [rubric('Your ruling'), ...prose(ui.question, 'gold'), blank()];
	const pick = ui.picks[0];
	if (ui.decision?.startsWith('believes:')) {
		// A new Drunk, Lunatic or Marionette: what they are shown that they are.
		const [, seat, character] = ui.decision.split(':');
		rows.push(...buttonRows(G.beliefOptions(state, Number(seat), character).map((c) => ofChar(c, btn(charName(c), () => {
			const before = p as { beliefs?: Record<number, CharacterId> };
			resubmit(p.type === 'adjust' ? { believes: c } : { beliefs: { ...before.beliefs, [Number(seat)]: c } });
		})))));
	}
	if (ui.decision?.startsWith('newTwin:')) {
		// A new Evil Twin: which good player is their twin.
		rows.push(...buttonRows(G.twinOptions(state, Number(ui.decision.split(':')[1])).map((id) => btn(name(id), () => resubmit({ evilTwin: id })))));
	}
	switch (ui.decision) {
		case 'mayorRedirect':
			rows.push(...prose('Tap who dies instead, or let the Mayor die.', 'dim'));
			rows.push(...buttonRows([
				btn('The Mayor dies', () => resubmit({ mayorRedirect: null }), { style: 'danger' }),
				btn(pick === undefined ? 'Bounce to...' : `Bounce to ${name(pick)}`, () => resubmit({ mayorRedirect: pick }), { disabled: pick === undefined, style: 'primary' })
			]));
			break;
		case 'newDemon':
			rows.push(...prose('Tap the Minion who becomes the Imp.', 'dim'));
			rows.push(...buttonRows([btn(pick === undefined ? 'Choose...' : `${name(pick)} is the Imp`, () => resubmit({ newDemon: pick }), { disabled: pick === undefined, style: 'primary' })]));
			break;
		case 'drunkIdiot':
			// (at the start, chosen on the page where the seats are given out)
			if (state.phase.kind === 'night') rows.push(...buttonRows(state.seats.filter((x) => x.character === 'village-idiot' || (p as Extract<Command, { type: 'choose' }>).targets?.[0] === x.id).map((x) => btn(x.name, () => resubmit({ drunkIdiot: x.id })))));
			break;
		case 'damselIs': rows.push(...buttonRows(state.seats.map((x) => btn(x.name, () => resubmit({ damselIs: x.id }))))); break;
		case 'turnsEvil':
			rows.push(...buttonRows([btn('Nobody', () => resubmit({ turnsEvil: null })), ...state.seats.filter((x) => x.alignment === 'good' && x.id !== G.nextStep(state)?.seat && G.teamOf(state, x.character) === 'townsfolk').map((x) => btn(x.name, () => resubmit({ turnsEvil: x.id })))]));
			break;
		case 'evilTownsfolk': case 'puzzled': case 'puzzleShown':
			rows.push(...buttonRows(state.seats.map((x) => btn(x.name, () => resubmit({ [ui.decision!]: x.id })))));
			break;
		case 'pixieMad':
			rows.push(...buttonRows([btn('Yes: they have it now', () => resubmit({ pixieMad: true })), btn('No', () => resubmit({ pixieMad: false }))]));
			break;
		case 'psychoLoses':
			rows.push(...buttonRows([btn('They lose, and die', () => resubmit({ psychoLoses: true }), { style: 'danger' }), btn('They win, and live', () => resubmit({ psychoLoses: false }))]));
			break;
		case 'guessRight':
			rows.push(...buttonRows([btn('Yes: good wins', () => resubmit({ guessRight: true })), btn('No', () => resubmit({ guessRight: false }))]));
			break;
		case 'goodVoted':
			rows.push(...buttonRows([btn('Yes', () => resubmit({ goodVoted: true })), btn('No', () => resubmit({ goodVoted: false }))]));
			break;
		case 'plague': {
			const g = ui.plague, to = g ? G.plagueSeats(state, g.character) : null, set = (x: G.Plague | null) => () => { ui.plague = x; render(); }, give = (x: G.Plague) => () => { ui.plague = null; resubmit({ plague: x }); };
			if (!g) { rows.push(...buttonRows(G.plagueOptions(state).map((c) => ofChar(c, btn(charName(c), G.plagueSeats(state, c) || c === 'baron' ? set({ character: c }) : give({ character: c })))))); break; }
			rows.push(...prose(`The ${charName(g.character)}.`, 'gold'));
			if (g.character === 'baron') {
				const list = g.outsiders ?? [], free = script().characters.filter((c) => c.team === 'outsider' && !G.isMisled(c.id) && c.id !== 'plague-doctor' && !state.seats.some((x) => x.character === c.id) && !list.some((x) => x.character === c.id));
				rows.push(...prose(list.length ? list.map((x) => `${name(x.seat)} becomes the ${charName(x.character)}.`).join(' ') : 'Up to two Townsfolk become Outsiders.', 'dim'));
				if (g.to !== undefined) rows.push(...prose(`${name(g.to)} becomes the\u2026`), ...buttonRows(free.map((c) => ofChar(c.id, btn(c.name, set({ character: 'baron', outsiders: [...list, { seat: g.to!, character: c.id }] }))))));
				else if (list.length < 2 && free.length) rows.push(...buttonRows(state.seats.filter((x) => x.alive && x.alignment === 'good' && G.teamOf(state, x.character) === 'townsfolk' && !list.some((q) => q.seat === x.id)).map((x) => btn(x.name, set({ ...g, to: x.id })))));
				rows.push(...buttonRows([btn(list.length ? 'That is all' : 'Nobody', give({ character: 'baron', outsiders: list }), { style: 'primary' })]));
			} else if (g.to === undefined) rows.push(...prose(['boomdandy', 'evil-twin', 'marionette'].includes(g.character) ? 'Who becomes it?' : 'Which Minion has it as well?'), ...buttonRows((to ?? []).map((id) => btn(name(id), g.character === 'evil-twin' ? set({ ...g, to: id }) : give({ ...g, to: id })))));
			else rows.push(...prose('Which good player is their twin?'), ...buttonRows(G.twinOptions(state, g.to).map((id) => btn(name(id), give({ ...g, twin: id })))));
			rows.push(...buttonRows([btn('Another ability', set(null), { style: 'quiet' })]));
			break;
		}
		case 'boomSurvivors':
			rows.push(...buttonRows(state.order.filter((id) => state.seats[id].alive).map((id) => btn(name(id), () => { ui.picks = ui.picks.includes(id) ? ui.picks.filter((x) => x !== id) : [...ui.picks, id].slice(-3); render(); }, { style: ui.picks.includes(id) ? 'on' : undefined }))));
			rows.push(...buttonRows([btn('These three live', () => resubmit({ boomSurvivors: ui.picks.slice(0, 3) }), { style: 'primary', disabled: ui.picks.length !== 3 })]));
			break;
		case 'politicianBlame':
			rows.push(...buttonRows([btn('Yes: they change sides', () => resubmit({ politicianBlame: true })), btn('No', () => resubmit({ politicianBlame: false }))]));
			break;
		case 'watchedAs':
			rows.push(...buttonRows(state.seats.filter((x) => x.id !== G.nextStep(state)?.seat).map((x) => btn(x.name, () => resubmit({ watchedAs: x.id })))));
			break;
		case 'widowTold': case 'fauxPaw':
			rows.push(...buttonRows(state.seats.filter((x) => x.alignment === 'good' && x.id !== G.nextStep(state)?.seat).map((x) => btn(x.name, () => resubmit({ [ui.decision!]: x.id })))));
			break;
		case 'ojoDies': {
			const named = (p as Extract<Command, { type: 'choose' }>).character, held = state.seats.filter((x) => x.alive && x.character === named);
			rows.push(...buttonRows((held.length ? held : state.seats.filter((x) => x.alive)).map((x) => btn(x.name, () => resubmit({ ojoDies: x.id })))));
			break;
		}
		case 'engineered': {
			const cmd = p as { character?: string }, list = G.several(cmd.character), go = state.seats.filter((x) => G.teamOf(state, x.character) === 'minion' && !list.includes(x.character)), come = list.filter((c) => !state.seats.some((x) => x.character === c));
			const who = go.find((x) => !(x.id in ui.engineered)), left = come.filter((c) => !Object.values(ui.engineered).includes(c));
			for (const [id, c] of Object.entries(ui.engineered)) rows.push(...prose(`${name(Number(id))} becomes the ${charName(c)}.`, 'gold'));
			if (who) rows.push(...prose(`${who.name}, the ${charName(who.character)}, becomes the\u2026`), ...buttonRows(left.map((c) => ofChar(c, btn(charName(c), () => {
				const all = { ...ui.engineered, [who.id]: c }, rest = go.filter((x) => !(x.id in all)), last = come.filter((x) => !Object.values(all).includes(x));
				if (rest.length > 1) { ui.engineered = all; return render(); }
				ui.engineered = {}; resubmit({ engineered: { ...all, ...(rest.length ? { [rest[0].id]: last[0] } : {}) } });
			})))));
			break;
		}
		case 'wishGranted':
			rows.push(...prose('Granted, it happens. Refused, their one wish is gone, and nothing does.', 'dim'), ...buttonRows([btn('Grant it', () => resubmit({ wishGranted: true }), { style: 'primary' }), btn('Refuse it', () => resubmit({ wishGranted: false }))]));
			break;
		case 'wishPrice':
			rows.push(...buttonRows((Object.keys(G.PRICES) as (keyof typeof G.PRICES)[]).map((k) => btn(G.PRICES[k], () => resubmit({ wishPrice: k })))), field('wish-price', 'Or a price of your own', '', (v) => { if (v.trim()) resubmit({ wishPrice: v.trim() }); }, 120, 'you see to it yourself'));
			break;
		case 'wishClue': {
			const w = G.wishOf((p as { character?: string }).character?.split(':')[0]);
			rows.push(...prose('Everyone hears it at dawn. It hints at the wish, and does not say whose.', 'dim'), ...buttonRows([...(w?.clue ? [btn(w.clue, () => resubmit({ wishClue: w.clue }), { style: 'primary' })] : []), btn('No clue', () => resubmit({ wishClue: '' }), { style: 'quiet' })]), field('wish-clue', 'Or in your own words', '', (v) => { if (v.trim()) resubmit({ wishClue: v.trim() }); }, 160, 'what everyone hears'));
			break;
		}
		case 'typhonMinion':
			rows.push(...buttonRows(script().characters.filter((c) => c.team === 'minion' && !G.isMisled(c.id) && !state.seats.some((x) => x.character === c.id)).map((c) => ofChar(c.id, btn(c.name, () => resubmit({ typhonMinion: c.id }))))));
			break;
		case 'brew':
		case 'gift':
			rows.push(...buttonRows((ui.decision === 'brew' ? G.brewable(state.scriptId, state.seats.flatMap((x) => (x.character === 'alchemist' ? [] : [x.character]))) : G.giftable(state.scriptId, state.seats.map((x) => x.character))).map((c) => ofChar(c, btn(charName(c), () => resubmit({ [ui.decision!]: c }))))));
			break;
		case 'summonWho':
		case 'puppet':
			rows.push(...buttonRows(state.order.filter((id) => !state.seats[id].traveller && (ui.decision !== 'puppet' || state.seats[id].alignment === 'good')).map((id) => btn(name(id), () => resubmit({ [ui.decision!]: id })))));
			break;
		case 'newTownsfolk':
			rows.push(...buttonRows(G.townsfolkOut(state).map((c) => ofChar(c, btn(charName(c), () => resubmit({ newTownsfolk: c }))))));
			break;
		case 'newFarmer':
			rows.push(...buttonRows(G.farmerOptions(state).map((id) => btn(name(id), () => resubmit({ newFarmer: id })))));
			break;
		case 'drunk': {
			// The Sailor and their choice, the Innkeeper's two, or the players who hold the character the Courtier or
			// Philosopher chose: the Storyteller says which is drunk.
			const c = p as Extract<Command, { type: 'choose' }>;
			const step = G.nextStep(state);
			const targets = c.targets ?? (c.target !== undefined ? [c.target] : []);
			const copies = (step?.kind === 'courtier' || step?.kind === 'philosopher') && step.seat !== null && c.character ? G.holdersOf(state, step.kind, step.seat, c.character) : null;
			const options = copies ?? (step?.kind === 'sailor' && step.seat !== null ? [step.seat, ...targets] : targets);
			rows.push(...buttonRows([...new Set(options)].map((id) => btn(`${name(id)} is drunk`, () => resubmit({ drunk: id }), { style: 'primary' }))));
			break;
		}
		case 'redHerring':
			// A Fortune Teller made mid-game: the red herring comes before the first answer.
			rows.push(...buttonRows(state.seats.filter((x) => x.alignment === 'good').map((x) => btn(x.name, () => resubmit({ redHerring: x.id })))));
			break;
		case 'regurgitate': {
			const step = G.nextStep(state);
			const last = state.effects.filter((e) => e.kind === 'chose-last' && e.by === step?.seat && e.role === 'shabaloth' && !state.seats[e.target].alive).map((e) => e.target);
			rows.push(...buttonRows([
				...last.map((id) => btn(`${name(id)} comes back`, () => resubmit({ regurgitate: id }), { style: 'primary' })),
				btn('No one comes back', () => resubmit({ regurgitate: null }))
			]));
			break;
		}
		case 'exorcised': {
			// The Exorcist chose a Pukka or Shabaloth: the wording leaves it open whether the death or regurgitation that needs no choosing still happens.
			const step = G.nextStep(state);
			const pukka = step?.seat != null && state.seats[step.seat].character === 'pukka';
			rows.push(...buttonRows([
				btn(pukka ? 'Stays poisoned, no death' : 'No one comes back', () => resubmit({ exorcised: 'idle' }), { style: 'primary' }),
				btn(pukka ? 'The earlier victim dies' : 'Someone may come back', () => resubmit({ exorcised: 'acts' }), pukka ? { style: 'danger' } : {})
			]));
			break;
		}
		case 'poisonNeighbour': {
			const c = p as Extract<Command, { type: 'choose' }>;
			const t = c.targets?.[0] ?? c.target!;
			const nb = G.nearestTownsfolk(state, t);
			rows.push(...buttonRows(nb.map((id) => btn(`${name(id)} is poisoned`, () => resubmit({ poisonNeighbour: id }), { style: 'primary' }))));
			break;
		}
		case 'barista':
			rows.push(...buttonRows([btn('Sober and healthy', () => resubmit({ barista: 'sober' }), { style: 'primary' }), btn('Ability twice', () => resubmit({ barista: 'twice' }))]));
			break;
		case 'harlot':
			rows.push(...buttonRows([btn('They refuse', () => resubmit({ harlot: 'refused' })), btn('They show it', () => resubmit({ harlot: 'shown' })), btn('Both die', () => resubmit({ harlot: 'both-die' }), { style: 'danger' })]));
			break;
		case 'deviantFunny':
			rows.push(...buttonRows([btn('Funny: survives', () => resubmit({ deviantFunny: true }), { style: 'primary' }), btn('Not funny: exiled', () => resubmit({ deviantFunny: false }), { style: 'danger' })]));
			break;
		case 'scapegoat':
			rows.push(...buttonRows([btn('The Scapegoat is executed', () => resubmit({ scapegoat: true }), { style: 'primary' }), btn('No, go on', () => resubmit({ scapegoat: false }))]));
			break;
		case 'tokenShows':
			rows.push(...buttonRows([btn('Good', () => resubmit({ tokenShows: 'good' })), btn('Evil', () => resubmit({ tokenShows: 'evil' }))]));
			break;
		case 'executionSurvives':
			rows.push(...buttonRows([btn('They survive', () => resubmit({ executionSurvives: true }), { style: 'primary' }), btn('They die', () => resubmit({ executionSurvives: false }), { style: 'danger' })]));
			break;
		case 'teaLady':
			rows.push(...buttonRows([btn('Protected', () => resubmit({ teaLady: true }), { style: 'primary' }), btn('Not protected', () => resubmit({ teaLady: false }), { style: 'danger' })]));
			break;
		case 'moonchildGood':
			rows.push(...buttonRows([btn('As good', () => resubmit({ moonchildGood: true }), { style: 'danger' }), btn('As evil', () => resubmit({ moonchildGood: false }))]));
			break;
		case 'klutzEvil':
			rows.push(...buttonRows([btn('As evil: good loses', () => resubmit({ klutzEvil: true }), { style: 'danger' }), btn('As good', () => resubmit({ klutzEvil: false }))]));
			break;
		case 'nomineeIsDemon':
			rows.push(...buttonRows([btn('As the Demon: they live', () => resubmit({ nomineeIsDemon: true })), btn('No: they die', () => resubmit({ nomineeIsDemon: false }), { style: 'danger' })]));
			break;
		case 'ogreEvil':
			rows.push(...buttonRows([btn('As evil: so is the Ogre', () => resubmit({ ogreEvil: true }), { style: 'danger' }), btn('As good', () => resubmit({ ogreEvil: false }))]));
			break;
		case 'lycanGood':
			rows.push(...buttonRows([btn('As good: they die', () => resubmit({ lycanGood: true }), { style: 'danger' }), btn('As evil', () => resubmit({ lycanGood: false }))]));
			break;
		case 'gamblerRight':
			rows.push(...buttonRows([btn('Right', () => resubmit({ gamblerRight: true }), { style: 'primary' }), btn('Wrong', () => resubmit({ gamblerRight: false }), { style: 'danger' })]));
			break;
		case 'nominatorIsTownsfolk':
			rows.push(...buttonRows([btn('Yes, executed', () => resubmit({ nominatorIsTownsfolk: true }), { style: 'danger' }), btn('No', () => resubmit({ nominatorIsTownsfolk: false }))]));
			break;
		case 'targetIsDemon':
			rows.push(...buttonRows([btn('Yes, they die', () => resubmit({ targetIsDemon: true }), { style: 'danger' }), btn('No', () => resubmit({ targetIsDemon: false }))]));
			break;
	}
	rows.push(...buttonRows([btn('Cancel', () => { ui.pending = null; ui.decision = null; ui.engineered = {}; clearPicks(); restoreHeld(); render(); }, { style: 'quiet' })]));
	return rows;
}

// ---- the player's pages -------------------------------------------------------------------
//
// When the Storyteller hands over their own phone: the wake from views.ts,
// drawn by wakepages.ts, the same pages a player's own phone would show.

interface Show {
	step: string;
	page: Page;
	picks: SeatId[];
	/** 0: the page naming who takes the phone; 1: their pages (and the hand-back page after them). */
	turn: number;
	/** The pages they came through, the latest last: where Back goes. */
	trail?: Page[];
	/** They confirmed their choice: Back shows it as made. */
	made?: boolean;
	/** The wish they have tapped, where the page offers them. */
	role?: string | null;
	/** They chose nobody, and keep it for another night. */
	none?: boolean;
}

function showRows(): Row[] {
	const sh = ui.show!;
	const step = G.nextStep(state);
	if (!step || step.id !== sh.step) { ui.show = null; return []; }
	const w = withNote(V.wakeFor(state, step, ui.draftInfo), step);
	// First, whose turn it is; last, the phone back to the Storyteller.
	if (sh.turn === 0) return handOverRows(step.seat === null ? groupLabel(step.kind).split(':')[0] : name(step.seat), () => { sh.turn = 1; noteShown(w, sh.page); render(); });
	// Back only walks the pages they have seen: nothing is chosen, held or worked out again.
	const back = sh.trail?.length ? () => { sh.page = sh.trail!.pop()!; sh.none = false; render(); } : null;
	if (sh.page === 'done') return handBackRows(finishShow, back);
	const turnTo = (page: Page) => {
		(sh.trail ??= []).push(sh.page);
		sh.page = page;
		// (a confirmed choice seen again is already in their history, as made)
		if (!(sh.made && page === 'pick')) noteShown(w, page);
		render();
	};
	return wakeRows(w, sh.page, sh.picks, {
		go: turnTo,
		toggle: (id) => {
			if (sh.picks.includes(id)) sh.picks = sh.picks.filter((p) => p !== id);
			else { sh.picks.push(id); if (sh.picks.length > takes(w, sh.role)) sh.picks.shift(); }
			render();
		},
		role: sh.role,
		choose: (id) => { sh.role = sh.role === id ? null : id; sh.picks = []; render(); },
		// (nobody tonight: nothing more to see, and the phone goes back)
		pass: () => { sh.picks = []; sh.role = null; sh.none = true; turnTo('done'); },
		confirm: () => {
			if (w.pick?.must !== undefined && !sh.picks.includes(w.pick.must)) return;
			const chose = picked(sh.picks);
			if (w.seat !== null) { H.recordChoice((saved.history ??= {}), w.seat, w.id, chose); rec.add('in', { from: { name: name(w.seat), seat: w.seat, device: null }, via: 'storyteller-phone', msg: { t: 'answer', wakeId: w.id, picks: [...sh.picks] } }); }
			sh.made = true; hold(step, chose); turnTo(nextPage(w, 'pick'));
		},
		finish: finishShow,
		ending: 'hand-back',
		name,
		deadAtDusk: (id) => V.deadAtDusk(state, id),
		trail: { back, made: !!sh.made }
	});
}

/**
 * A page has just been put in front of the player on this phone: keep it in their history, as drawn
 * (the Drunk's or a poisoned player's false answer is what is in w, so that is what is kept).
 */
function noteShown(w: V.Wake, page: Page) {
	if (w.seat === null || state.phase.kind !== 'night') return;
	const e = H.shownPage(w, page, state.phase.n, { name, dead: (id) => V.deadAtDusk(state, id) });
	if (e) H.record((saved.history ??= {}), w.seat, e);
	save();
}

/** One who may choose nobody does: what that is as a move. (One to be told something is told nothing, and keeps the ability.) */
const chooseNobody = (action: G.StepAction): Command => (action === 'tell' ? { type: 'skip', reason: 'They keep it for another night' } : { type: 'choose', none: true });

/** The phone is back with the Storyteller: record what happened. */
function finishShow() {
	const sh = ui.show!;
	ui.show = null;
	const step = G.nextStep(state);
	if (!step) return render();
	if (step.seat !== null) rec.add('in', { from: { name: name(step.seat), seat: step.seat, device: null }, via: 'storyteller-phone', msg: { t: 'done', wakeId: wakeIdOf(step) } });
	const action = G.stepAction(step.kind), was = sh.picks.length > 0;
	if (sh.none) return void act(chooseNobody(action));
	sh.picks = picked(sh.picks);
	if (action !== 'acknowledge' && !ui.draftInfo) hold(step, sh.picks);
	if (action === 'choose') {
		// A character to go with it (the Gambler): the Storyteller asks and taps it.
		if (G.pickSpec(state, step.kind, step.seat).character || step.kind === 'wizard') { ui.picks = [...sh.picks]; ui.charPick = sh.role ?? ui.charPick; ui.which = step.id; return render(); }
		return void act(was && !sh.picks.length ? { type: 'choose', none: true } : { type: 'choose', targets: [...sh.picks] });
	}
	if (action === 'acknowledge') return void act({ type: 'acknowledge' });
	if (ui.draftInfo) return void act({ type: 'tell', info: ui.draftInfo, override: ui.draftOverride });
	// The Fortune Teller or Ravenkeeper has chosen; now the Storyteller settles the answer.
	ui.picks = [...sh.picks];
	ui.draftInfo = null;
	render();
}

// ---- Remind me ------------------------------------------------------------------------------
//
// A player asks again for what they were shown. The phone goes to them, they read an index of their pages
// (who they are, their Demon or Minions, the Demon's bluffs, then each night) and open any one: the page as
// it was shown, from what was kept, never looked up afresh. Then the plain page that hands the phone back.

/** The Storyteller asks to hand the phone to this seat to read their pages again (first it asks "Hand to <name>?"). */
function openRecall(seat: SeatId) {
	// (not over a player's pages, or an announcement, being read)
	if (ui.show || staging()) return;
	rec.add('st', { key: 'remind-me', value: { seat, name: name(seat) } });
	ui.inspect = null;
	ui.recall = startRecall(seat);
	render();
}

function recallScreen(): Row[] {
	return recallRows(ui.recall!, { history: saved.history ?? {}, name, render, close: () => { ui.recall = null; render(); } });
}

// ---- day ------------------------------------------------------------------------------------

function timerRow(key: 'day' | 'nom' | 'speech', label: string): Row {
	return { segs: [txt(pad(label, INNER - 12), 'dim'), { t: pad('', 12), tone: 'gold', face: 'heading', data: { timer: key } }], cls: 'clock-row' };
}

function timerOf(key: 'day' | 'nom' | 'speech'): T.Timer | null {
	const f = flow();
	return key === 'day' ? f.dayTimer : key === 'nom' ? f.nomTimer : f.speech?.timer ?? null;
}

function setTimer(key: 'day' | 'nom' | 'speech', t: T.Timer) {
	const f = flow();
	if (key === 'day') f.dayTimer = t;
	else if (key === 'nom') f.nomTimer = t;
	else if (f.speech) f.speech.timer = t;
	save();
	render();
}

function timerControls(key: 'day' | 'nom' | 'speech'): Row[] {
	const t = timerOf(key)!;
	const now = Date.now();
	return buttonRows([
		// (Start on a clock at 0:00 does nothing, so it is shown as not available until time is added)
		btn(T.running(t) ? 'Pause' : 'Start', () => setTimer(key, T.toggle(timerOf(key)!, Date.now())), { style: T.running(t) ? undefined : T.canStart(t, now) ? 'primary' : 'quiet', disabled: !T.running(t) && !T.canStart(t, now) }),
		btn('Restart', () => setTimer(key, T.restart(timerOf(key)!, Date.now())), { style: 'quiet' }),
		btn('-30s', () => setTimer(key, T.extend(timerOf(key)!, -30_000, Date.now())), { style: 'quiet', disabled: T.remaining(t, now) === 0 }),
		btn('+30s', () => setTimer(key, T.extend(timerOf(key)!, 30_000, Date.now())), { style: 'quiet' })
	]);
}

function dayPanel(): Row[] {
	const day = state.day!;
	const f = flow();
	const alive = G.living(state).length;
	const needed = G.votesNeeded(state);
	const rows: Row[] = [];
	if (ui.decision) return decisionRows();

	const blockText = day.executed !== null
		? `${name(day.executed)} has been executed.`
		: day.block !== null ? `On the block: ${name(day.block)}, ${day.highest} votes` : 'Nobody is on the block.';
	// (until someone is nominated there is nothing to say of the block)
	if (day.nominations.length || day.block !== null || day.executed !== null) rows.push(rubric('The block'), row(txt('  ' + blockText, day.block !== null || day.executed !== null ? 'evil' : 'dim')));

	const nom = openNomination(), riot = G.rioting(state) && day.stage === 'nominations', next = riot ? G.rioter(state) : null, turn = next === G.STORYTELLER ? null : next;
	if (nom && f.speech) {
		rows.push(blank(), rubric(`${name(nom.nominator)} Nominates ${name(nom.nominee)}`));
		if (f.speech.stage === 'accusation' || f.speech.stage === 'defence') {
			const accusing = f.speech.stage === 'accusation';
			rows.push(timerRow('speech', accusing ? `${name(nom.nominator)} accuses` : `${name(nom.nominee)} defends`));
			rows.push(...timerControls('speech'));
			rows.push(blank(), ...buttonRows([
				accusing
					? btn('On to the defence', toDefence, { style: 'primary' })
					: btn('Begin the vote', startVote, { style: 'primary' }),
				...goblinButton(nom.nominee),
				btn('Withdraw', () => { undo(); }, { style: 'quiet' })
			]));
			return rows;
		}
		return [...rows, ...voteRows(nom.nominee, needed)];
	}

	rows.push(blank());
	if (day.stage === 'discussion') {
		rows.push(rubric('Discussion'), timerRow('day', 'Time left'), ...timerControls('day'));
			rows.push(...bellRows());
			rows.push(blank(), ...buttonRows([
				btn('Open nominations', openNominations, { style: 'primary' }),
				btn('Ring the bell', callBack, { style: 'quiet' }),
				...slayerButton(), ...damselButton(), ...strikeButton()
			]));
	} else {
		// (in a riot there is no clock to start: whoever was named goes on at once)
		if (riot) rows.push(rubric('The Riot')); else rows.push(rubric('Nominations'), timerRow('nom', 'Time left'), ...timerControls('nom'));
			if (!riot) rows.push(...bellRows());
		if (riot) rows.push(...prose(`Whoever is nominated dies, with no vote, and nominates somebody alive at once. ${turn === null ? 'Anybody may begin.' : `It is for ${name(turn)} to nominate.`}`, 'evil'));
		for (const a of validAsks()) {
			rows.push(blank(), ...prose(`From ${name(a.by)}'s phone: ${name(a.by)} nominates ${name(a.nominee)}.`, 'gold'));
			rows.push(...buttonRows([btn('Accept', () => acceptNomination(a), { style: 'primary' }), btn('Not now', () => declineNomination(a), { style: 'quiet' })]));
		}
		rows.push(blank());
		if (ui.dayMode !== 'none') {
			rows.push(...dayPicker());
		} else {
			rows.push(...buttonRows([
				...(day.executed !== null ? state.seats.filter((x) => G.butcherMay(state, x.id)).map((x) => btn(`${x.name}, the Butcher, nominates again`, () => { ui.dayMode = 'nominate'; clearPicks(); ui.picks = [x.id]; render(); }, { style: 'primary' })) : []),
				...(G.bishopRules(state) && day.executed === null ? [btn('You nominate', () => { ui.dayMode = 'bishop'; clearPicks(); render(); }, { style: 'primary' })] : []),
				...(G.bishopRules(state) ? [] : [btn(turn === null ? 'Nominate' : `${name(turn)} nominates`, () => { ui.dayMode = 'nominate'; clearPicks(); if (turn !== null) ui.picks = [turn]; render(); }, { disabled: day.executed !== null || day.earlier !== undefined, style: 'primary' })]),
				...(riot ? state.seats.filter((x) => x.alive && G.uses(state, x.id, 'mayor')).map((x) => btn(`${x.name}, the Mayor, stops the riot`, () => act({ type: 'stop-riot', by: x.id }))) : []),
				...slayerButton(), ...damselButton(),
				btn(day.executed !== null ? 'On to the night' : 'End the day', () => act({ type: 'end-day' }), { style: 'danger' })
			]));
		}
	}
	if (state.day!.stage === 'discussion' && ui.dayMode !== 'none') rows.push(...dayPicker());
	rows.push(...storytellerTools());
	if (day.nominations.length) {
		rows.push(blank(), rubric('Today'));
		for (const n of day.nominations) {
			const v = n.votes === null ? '' : n.riot ? 'riot' : `${n.votes} vote${n.votes === 1 ? '' : 's'}`;
			rows.push(row(txt(pad(`${name(n.nominator)} » ${name(n.nominee)}`, 30)), txt(v, 'dim')));
		}
	}
	return rows;
}

/** The Slayer's shot: anyone may claim it, but only on a script with a Slayer. */
function slayerButton(): Button[] {
	if (!script().characters.some((c) => c.id === 'slayer')) return [];
	return [btn('Slayer shot', () => { ui.dayMode = 'slay'; clearPicks(); render(); })];
}

/** Somebody says they are the Psychopath, and strikes. */
function strikeButton(): Button[] {
	if (!script().characters.some((c) => c.id === 'psychopath') || state.day?.stage !== 'discussion' || state.boom) return [];
	return [btn('Psychopath strikes', () => { ui.dayMode = 'psychopath'; clearPicks(); render(); })];
}

/** A Minion's public guess at the Damsel: anyone may make one. */
function damselButton(): Button[] {
	if (!script().characters.some((c) => c.id === 'damsel')) return [];
	return [btn('Damsel guess', () => { ui.dayMode = 'damsel'; clearPicks(); render(); })];
}
/** Nominated, they say they are the Goblin. */
function goblinButton(id: SeatId): Button[] {
	if (!script().characters.some((c) => c.id === 'goblin') || state.day?.goblins?.includes(id)) return [];
	if (id < 0) return [];
	return [btn(`${name(id)} claims Goblin`, () => { act({ type: 'claim-goblin', by: id }); }, { style: 'quiet' })];
}

/**
 * Abilities the Storyteller works by hand, at any moment: the Gossip's
 * statement (by day), the dead Moonchild's choice, the Tinker's death.
 */
function storytellerTools(): Row[] {
	const rows: Row[] = [];
	const day = state.phase.kind === 'day';
	if (day && state.boom) {
		rows.push(blank(), rubric('The Boomdandy'), ...prose('Give everyone a minute. Then each player, dead or alive, points at somebody. Who is most pointed at?', 'gold'));
		rows.push(...buttonRows([...state.order.filter((id) => state.seats[id].alive).map((id) => btn(`${name(id)} dies`, () => act({ type: 'point', target: id }), { style: 'danger' as const })), btn('Nobody', () => act({ type: 'point', target: null }), { style: 'quiet' })]));
	}
	if (day) for (const h of G.harpied(state)) {
		const A = state.seats[h.mad], B = state.seats[h.about], kill = (label: string, ids: SeatId[]) => btn(label, () => act({ type: 'harpy', by: h.by, kill: ids }), { style: 'danger' });
		rows.push(blank(), rubric('The Harpy'), ...prose(`${A.name} must have it that ${B.name} is evil (tell them). If they do not keep it up, one of them, or both, might die.`, 'dim'));
		rows.push(...buttonRows([...(A.alive ? [kill(`${A.name} dies`, [A.id])] : []), ...(B.alive && B.id !== A.id ? [kill(`${B.name} dies`, [B.id])] : []), ...(A.alive && B.alive && A.id !== B.id ? [kill('Both die', [A.id, B.id])] : [])]));
	}
	const last = state.day?.nominations.at(-1);
	if (day && last && last.votes !== null && state.day!.executed === null && !state.day!.forced?.includes(state.day!.nominations.length - 1)) for (const z of state.seats.filter((x) => x.alive && G.uses(state, x.id, 'vizier'))) {
		const good = last.voters.some((id) => state.seats[id].alignment === 'good');
		rows.push(blank(), rubric(`${z.name}, the Vizier`), ...prose(`They may have ${name(last.nominee)} executed at once. ${good ? 'A good player voted, so it is done.' : 'No good player voted: nothing would happen.'}`, 'dim'), ...buttonRows([btn('They ask for it', () => act({ type: 'force-execution', by: z.id }))]));
	}
	if (day && !openNomination() && script().characters.some((c) => c.id === 'alsaahir')) {
		const g = ui.accuse;
		if (!g) rows.push(blank(), ...buttonRows([btn('Alsaahir\u2019s guess', () => { ui.accuse = { by: null, minions: [], demons: [] }; render(); })]));
		else {
			const turn = (id: SeatId) => () => { const m = g.minions.includes(id), d = g.demons.includes(id); g.minions = g.minions.filter((x) => x !== id); g.demons = g.demons.filter((x) => x !== id); if (m) g.demons.push(id); else if (!d) g.minions.push(id); render(); };
			rows.push(blank(), rubric('The Alsaahir\u2019s guess'), ...prose(g.by === null ? 'Who is guessing?' : `${name(g.by)} names the evil team: tap once for a Minion, twice for the Demon.`, 'gold'));
			rows.push(...nameGrid(state.order.map((id) => g.by === null ? btn(name(id), () => { g.by = id; render(); }, { disabled: !state.seats[id].alive || !!state.day!.accused?.includes(id) }) : btn(name(id), turn(id), { style: g.demons.includes(id) ? 'target' : g.minions.includes(id) ? 'on' : undefined }))));
			rows.push(...buttonRows([...(g.by !== null && g.demons.length ? [btn('That is the guess', () => { ui.accuse = null; void act({ type: 'guess-evil', by: g.by!, minions: g.minions, demons: g.demons }); }, { style: 'primary' })] : []), btn('Cancel', () => { ui.accuse = null; render(); }, { style: 'quiet' })]));
		}
	}
	if (day) for (const q of state.secrets ?? []) {
		const z = state.seats[q.seat], n = state.day!.phrases?.find((x) => x.by === z.id)?.times ?? 0, turned = state.turning?.find((x) => x.by === z.id);
		if (z.character === 'yaggababble' && z.alive) rows.push(blank(), rubric(`${z.name}, the Yaggababble`), ...prose(`Their phrase: \u201c${q.text}\u201d. Said today: ${n || 'not yet'}.`, 'gold'), ...buttonRows([btn('They said it', () => act({ type: 'said-secret', by: z.id, whose: z.id }))]));
		if (G.uses(state, z.id, 'mezepheles') && !(turned && state.spent.includes(`${z.id}:mezepheles`))) rows.push(blank(), rubric(`${z.name}, the Mezepheles`), ...prose(turned ? `${name(turned.seat)} said \u201c${q.text}\u201d: evil from tonight.` : `Their word: \u201c${q.text}\u201d. Tap the first good player to say it.`, 'gold'),
			...(turned ? [] : buttonRows(state.order.filter((id) => id !== z.id && state.seats[id].alignment === 'good').map((id) => btn(name(id), () => act({ type: 'said-secret', by: id, whose: z.id }), { width: 10 })), INNER, 0)));
	}
	if (day && G.votesSecret(state)) rows.push(blank(), rubric('The Organ Grinder'), ...prose('Everybody votes with their eyes closed. Count the hands yourself, and tell nobody how a vote went, nor who is to be executed until the day ends.', 'gold'));
	if (day && ['magician', 'wraith'].every((c) => script().characters.some((x) => x.id === c))) for (const z of state.seats.filter((x) => x.alive && x.character === 'magician' && !state.day!.guessedWraith?.includes(x.id))) rows.push(blank(), rubric(`${z.name}, the Magician`), ...prose('Once a day they may guess, aloud, who the Wraith is. If they are right and anybody is executed today, the Demon has to choose the Wraith tonight.', 'dim'),
		...buttonRows(state.order.filter((id) => id !== z.id && state.seats[id].alive).map((id) => btn(name(id), () => act({ type: 'guess-wraith', by: z.id, target: id }), { width: 10 })), INNER, 0));
	if (day) for (const z of state.seats.filter((x) => x.alive && x.character === 'alchemist' && G.GUESSED_BY_ALCHEMIST.has(x.gained?.character ?? '') && !state.day!.guessedWraith?.includes(x.id))) rows.push(blank(), rubric(`${z.name}, the Alchemist`), ...prose(`They have the ${charName(z.gained!.character)}\u2019s ability in name only. Once a day they may guess, aloud, who that is. If they are right and anybody is executed today, the Demon has to choose them tonight.`, 'dim'),
		...buttonRows(state.order.filter((id) => id !== z.id && state.seats[id].alive).map((id) => btn(name(id), () => act({ type: 'guess-wraith', by: z.id, target: id }), { width: 10 })), INNER, 0));
	for (const g of state.seats.filter((x) => G.uses(state, x.id, 'gossip') && x.alive && day)) {
		const said = state.day?.gossip.some((x) => x.by === g.id);
		rows.push(blank(), rubric(`${g.name}, the Gossip`));
		rows.push(...prose(said ? 'Has made a statement today.' : 'If they make a public statement today, is it true?', 'dim'));
		if (!said) rows.push(...buttonRows([btn('True', () => act({ type: 'gossip', by: g.id, true: true }), { style: 'danger' }), btn('False', () => act({ type: 'gossip', by: g.id, true: false }))]));
	}
	if (day) for (const p of state.seats.filter((x) => x.alive && G.uses(state, x.id, 'puzzlemaster') && !state.spent.includes(`${x.id}:puzzlemaster`))) {
		rows.push(blank(), rubric(`${p.name}, the Puzzlemaster, guesses`));
		rows.push(...prose(`Once, they may guess who is drunk (${state.effects.filter((e) => e.role === 'puzzlemaster' && e.by === p.id).map((e) => name(e.target)).join('')}). You then tell them who the Demon is, truly if they are right.`, 'dim'));
		rows.push(...buttonRows(state.order.filter((id) => id !== p.id).map((id) => btn(name(id), () => act({ type: 'guess-puzzle', by: p.id, target: id }), { width: 10 })), INNER, 0));
	}
	if (day && script().characters.some((c) => c.id === 'cult-leader')) {
		for (const c of state.day?.cults ?? []) {
			rows.push(blank(), rubric(`${name(c.by)}\u2019s cult`), ...prose(c.joined.length ? `Joined: ${c.joined.map(name).join(', ')}.` : 'Tap whoever joins.', 'dim'));
			rows.push(...buttonRows(state.order.filter((id) => id !== c.by && !c.joined.includes(id)).map((id) => btn(name(id), () => act({ type: 'join-cult', by: c.by, seat: id }), { width: 10 })), INNER, 0));
		}
		const callers = state.seats.filter((x) => x.alive && !state.day?.cults?.some((c) => c.by === x.id) && G.uses(state, x.id, 'cult-leader'));
		for (const c of callers) rows.push(blank(), rubric(`${c.name}, the Cult Leader`), ...prose('Once a day they may ask everyone, aloud, to join their cult. If every good player does, their team wins.', 'dim'), ...buttonRows([btn('They ask', () => act({ type: 'cult', by: c.id }))]));
	}
	for (const m of state.seats.filter((x) => G.uses(state, x.id, 'moonchild') && !x.alive && !state.spent.includes(`${x.id}:moonchild`) && !state.effects.some((e) => e.kind === 'moonchild' && e.by === x.id))) {
		rows.push(blank(), rubric(`${m.name}, the Moonchild, chooses`));
		rows.push(...prose('When they learn they died, they publicly choose a living player. If good, that player dies tonight.', 'dim'));
		rows.push(...buttonRows(state.order.filter((id) => state.seats[id].alive).map((id) => btn(state.seats[id].name, () => act({ type: 'moonchild', by: m.id, target: id }), { width: 10 })), INNER, 0));
	}
	for (const t of state.seats.filter((x) => G.uses(state, x.id, 'tinker') && x.alive && G.abilityWorks(state, x.id, 'tinker'))) {
		rows.push(blank(), rubric(`${t.name}, the Tinker`));
		rows.push(...buttonRows([btn('The Tinker dies', () => act({ type: 'tinker', seat: t.id }), { style: 'danger' })]));
	}
	const living = state.order.filter((id) => state.seats[id].alive);
	for (const k of state.seats.filter((x) => G.uses(state, x.id, 'klutz') && !x.alive && !state.spent.includes(`${x.id}:klutz`))) {
		rows.push(blank(), rubric(`${k.name}, the Klutz, chooses`));
		rows.push(...prose('On learning they died, they publicly choose a living player. If evil, good loses.', 'dim'));
		rows.push(...buttonRows(living.map((id) => btn(state.seats[id].name, () => act({ type: 'klutz', by: k.id, target: id }), { width: 10 })), INNER, 0));
	}
	// Those with something of their own to be told (by night, only the Amnesiac).
	const calls = visitors(state).filter((v) => day || v.role === 'amnesiac');
	if (calls.length) rows.push(blank(), rubric(day ? 'Visitors' : 'The Amnesiac'), ...calls.map((v) => {
		const d = saved.desk?.[v.seat] ?? {};
		return entryRow('?', `${name(v.seat)}, the ${charName(v.role)}`, visitLine(state, v.seat, v.role, d), () => { ui.visit = newVisit(v.seat); render(); }, visitDue(state, v.role, v.seat) ? 'on' : undefined);
	}));
	const ahead = G.toPlan(state), planned = ahead.filter((x) => planFor(x.kind, x.seat)).length;
	if (ahead.length) rows.push(blank(), entryRow('>', 'Plan ahead', planned ? `${planned} of ${ahead.length} planned.` : `${ahead.length} to be told something ${day ? 'tonight' : 'yet'}.`, () => { ui.plan = { seat: null }; render(); }));
	rows.push(...juggleRows(day));
	rows.push(...travellerRows(day));
	rows.push(...fabledRows(day));
	// Madness (the Mutant, the Cerenovus): the Storyteller may execute for it, by day or at night (always the day's one execution).
	const madness = script().characters.some((c) => c.id === 'mutant' || c.id === 'cerenovus');
	const nightMadness = state.phase.kind === 'night' && !!state.night && state.night.n >= 2 && (state.night.dayExecuted ?? null) === null;
	if (madness && ((day && state.day!.executed === null) || nightMadness)) {
		const mad = state.effects.filter((e) => e.kind === 'mad' && G.inForce(state, e)).map((e) => `${name(e.target)} (${charName(e.note ?? '')})`);
		rows.push(blank(), rubric('Madness'));
		rows.push(...prose(mad.length ? `Must be mad today: ${mad.join(', ')}. Execute anyone who breaks madness:` : 'Execute a player who breaks madness (a Mutant claiming Outsider):', 'dim'));
		if (!day) rows.push(...prose('At night this counts as the execution of the day just ended.', 'dim'));
		rows.push(...buttonRows(living.map((id) => btn(state.seats[id].name, () => act({ type: 'madness', seat: id }), { width: 10 })), INNER, 0));
	}
	// The Pit-Hag made a Demon: tonight's deaths are the Storyteller's.
	if (state.phase.kind === 'night' && state.night?.arbitrary) {
		rows.push(blank(), rubric('Deaths tonight are yours'));
		rows.push(...buttonRows(living.map((id) => btn(state.seats[id].name, () => act({ type: 'storyteller-kill', seat: id }), { width: 10, style: 'danger' })), INNER, 0));
	}
	return rows;
}

/** The page of a player who has come to be told something. */
function visitPage(): Row[] {
	const v = ui.visit!, who = state.seats[v.seat], role = who.believes, desk = (saved.desk ??= {})[v.seat] ??= {}, peer = peerOfSeat(v.seat);
	const close = () => { ui.visit = null; render(); };
	return [...keptHead(`${who.name}, the ${charName(role)}`, 'Back', close), ...visitRows(v, role, {
		state, desk, render, keep: save, give: (a) => act({ type: 'amnesiac-set', seat: v.seat, ...a }), guess: (text, heat) => act({ type: 'amnesiac-guess', by: v.seat, text, heat }), ask: (players, text) => act({ type: 'amnesiac-ask', by: v.seat, players, text }), sick: sickOf(state, v.seat),
		show: (note) => { ui.showing = { stage: 'card', seat: v.seat, words: '', id: null, send: false, note }; render(); },
		phone: peer ? (text) => { sendTo(peer, { t: 'announce', items: [{ title: 'The Storyteller tells you', lines: text.split('\n') }] }); ui.message = `Sent to ${who.name}\u2019s phone.`; ui.visit = null; render(); } : null
	}), footButtons(backWay(close))];
}

/** The Fabled the Storyteller runs by day: the Doomsayer, the Ferryman. */
function fabledRows(day: boolean): Row[] {
	const rows: Row[] = [];
	const has = (id: string) => state.fabled?.some((f) => f.id === id);
	if (!day) return rows;
	if (has('doomsayer') && G.living(state).length >= 4) {
		const by = ui.doom;
		rows.push(blank(), rubric('The Doomsayer'));
		if (by === null) {
			rows.push(...prose('Who calls on the Doomsayer?', 'dim'));
			rows.push(...buttonRows(state.order.filter((id) => state.seats[id].alive && !state.spent.includes(`${id}:doomsayer`)).map((id) => btn(state.seats[id].name, () => { ui.doom = id; render(); }, { width: 10 })), INNER, 0));
		} else {
			rows.push(...prose(`${name(by)} calls it. Choose a living player of their team to die:`, 'dim'));
			rows.push(...buttonRows(state.order.filter((id) => state.seats[id].alive && state.seats[id].alignment === state.seats[by].alignment).map((id) => btn(state.seats[id].name, () => { ui.doom = null; act({ type: 'doomsayer', by, victim: id }); }, { width: 10, style: 'danger' })), INNER, 0));
			rows.push(...buttonRows([btn('Cancel', () => { ui.doom = null; render(); }, { style: 'quiet' })]));
		}
	}
	if (has('ferryman') && !state.spent.includes('-1:ferryman')) {
		rows.push(blank(), rubric('The Ferryman'), ...buttonRows([btn('Final day: the dead vote again', () => act({ type: 'ferryman' }))]));
	}
	return rows;
}

/** Travellers: joining, exile, and the day abilities the Storyteller runs (the Gunslinger, the Judge). */
/** A Traveller may join: the script has one not yet seated, and there is room at the table. */
function travellerCanJoin(): boolean {
	const pool = (script().travellers ?? []).filter((c) => !state.seats.some((x) => x.character === c.id));
	return state.phase.kind !== 'setup' && state.phase.kind !== 'over' && !ui.travel && pool.length > 0 && state.seats.length < 20;
}
function travellerJoins() {
	const n = (globalThis.prompt?.('The Traveller\u2019s name?') ?? '').trim();
	if (n) { ui.travel = { name: n, character: null, alignment: null }; render(); }
}

function travellerRows(day: boolean): Row[] {
	const rows: Row[] = [];
	const pool = (script().travellers ?? []).filter((c) => !state.seats.some((x) => x.character === c.id));
	const t = ui.travel;
	if (t) {
		rows.push(blank(), rubric(`${t.name} joins as a Traveller`));
		if (!t.character) rows.push(...buttonRows(pool.map((c) => btn(c.name, () => { t.character = c.id; render(); }))));
		else if (!t.alignment) {
			rows.push(...prose(`The ${charName(t.character)}. Their alignment (your choice):`, 'dim'));
			rows.push(...buttonRows([btn('Good', () => { t.alignment = 'good'; render(); }, { style: 'primary' }), btn('Evil', () => { t.alignment = 'evil'; render(); }, { style: 'danger' })]));
		} else {
			rows.push(...prose('They sit just after...', 'dim'));
			rows.push(...buttonRows(state.order.map((id) => btn(state.seats[id].name, () => {
				const j = { type: 'traveller-joins' as const, name: t.name, character: t.character!, alignment: t.alignment!, after: id };
				ui.travel = null;
				act(j);
			}, { width: 10 })), INNER, 0));
		}
		rows.push(...buttonRows([btn('Cancel', () => { ui.travel = null; render(); }, { style: 'quiet' })]));
		return rows;
	}
	const e = ui.exile;
	if (e && day) {
		const needed = G.exileNeeds(state);
		rows.push(blank(), rubric(`Exile ${name(e.traveller)}?`));
		rows.push(...prose(`Anyone may support it, the dead too. ${e.supporters.length} of ${needed} needed.`, 'dim'));
		rows.push(...buttonRows(state.order.map((id) => btn(state.seats[id].name, () => {
			e.supporters = e.supporters.includes(id) ? e.supporters.filter((x) => x !== id) : [...e.supporters, id];
			render();
		}, { width: 10, style: e.supporters.includes(id) ? 'on' : undefined })), INNER, 0));
		rows.push(...buttonRows([
			btn('Decide', () => { const c = { type: 'exile' as const, traveller: e.traveller, supporters: e.supporters }; ui.exile = null; act(c); }, { style: 'primary' }),
			btn('Cancel', () => { ui.exile = null; render(); }, { style: 'quiet' })
		]));
		return rows;
	}
	if (!day) return rows;
	for (const x of state.seats.filter((y) => y.traveller && y.alive)) {
		rows.push(blank(), rubric(`${x.name}, the ${charName(x.character)} (Traveller)`));
		const extra: Button[] = state.day!.exiles?.includes(x.id) ? [] : [btn('Call for exile', () => { ui.exile = { traveller: x.id, supporters: [] }; render(); })];
		if (x.character === 'judge' && !state.spent.includes(`${x.id}:judge`) && state.day!.nominations.length) {
			extra.push(btn('Judge: pardon', () => act({ type: 'judge', by: x.id, verdict: 'pardon' })), btn('Judge: condemn', () => act({ type: 'judge', by: x.id, verdict: 'condemn' }), { style: 'danger' }));
		}
		rows.push(...buttonRows(extra), ...travellerDay(x));
		const first = state.day!.nominations.find((n) => n.votes !== null);
		if (x.character === 'gunslinger' && first && !state.spent.includes(`${x.id}:gunslinger@${state.day!.n}`)) {
			rows.push(...prose('The Gunslinger may shoot one who voted in the first vote:', 'dim'));
			// (a dead voter cannot die again: the shot would be spent on nothing)
			rows.push(...buttonRows((first.voters ?? []).filter((id) => state.seats[id].alive).map((id) => btn(state.seats[id].name, () => act({ type: 'gunslinger', by: x.id, target: id }), { width: 10, style: 'danger' })), INNER, 0));
		}
	}
	return rows;
}

/** What this Traveller may do by day, besides the Judge and the Gunslinger. */
function travellerDay(x: G.Seat): Row[] {
	const rows: Row[] = [], day = state.day!, two = (ids: SeatId[], tap: (id: SeatId) => void, on: SeatId[] = []) => buttonRows(ids.map((id) => btn(state.seats[id].name, () => tap(id), { width: 10, style: on.includes(id) ? 'on' : undefined })), INNER, 0);
	switch (x.character) {
		case 'beggar': {
			const dead = state.seats.filter((y) => !y.alive && y.ghostVote);
			rows.push(...prose(`${x.tokens ? `They have ${x.tokens} vote token${x.tokens > 1 ? 's' : ''}.` : 'They have no vote token, so no vote.'} ${x.learned?.length ? `They know: ${x.learned.map((q) => `${name(q.from)} is ${q.shows}`).join(', ')}.` : ''}`, 'dim'));
			if (dead.length) rows.push(...prose('Who of the dead gives them their vote? (They learn that player\u2019s side.)', 'dim'), ...two(dead.map((y) => y.id), (id) => void act({ type: 'give-token', from: id, to: x.id })));
			break;
		}
		case 'matron': {
			const left = G.matronMay(state, x.id), m = ui.matron;
			if (left <= 0) { rows.push(...prose('They have moved three pairs today.', 'dim')); break; }
			rows.push(...prose(m === null ? `They may have two players change seats, ${left} more time${left > 1 ? 's' : ''} today. The first:` : `${name(m)} changes seats with:`, 'dim'));
			rows.push(...two(state.order.filter((id) => id !== m), (id) => { if (m === null) { ui.matron = id; render(); } else { ui.matron = null; void act({ type: 'matron', by: x.id, a: m, b: id }); } }));
			if (m !== null) rows.push(...buttonRows([btn('Back', () => { ui.matron = null; render(); }, { style: 'quiet' })]));
			break;
		}
		case 'bishop': {
			const want = G.bishopWants(state);
			rows.push(...prose(want.length ? `Only you nominate, with the button above. Still to do today: at least one ${x.alignment === 'good' ? 'evil' : 'good'} player.` : 'Only you nominate, with the button above.', 'dim'));
			break;
		}
		case 'butcher':
			rows.push(...prose(G.butcherMay(state, x.id) ? 'There has been an execution: they may nominate once more now.' : day.earlier !== undefined ? 'They have nominated again today.' : 'After the day\u2019s first execution they may nominate once more.', G.butcherMay(state, x.id) ? 'gold' : 'dim'));
			break;
		case 'gangster': {
			const may = G.gangsterMay(state, x.id);
			if (!may.length) { rows.push(...prose('They have used it today, or have no two living neighbours.', 'dim')); break; }
			rows.push(...prose('They may kill one living neighbour, if the other says yes aloud:', 'dim'), ...buttonRows(may.map((q) => btn(`Kill ${name(q.target)} (${name(q.agrees)} agrees)`, () => act({ type: 'gangster', by: x.id, target: q.target }), { style: 'danger' }))));
			break;
		}
		case 'gnome': {
			const friend = G.amigoOf(state, x.id), last = day.nominations.at(-1);
			if (friend === null) rows.push(...prose(`Everyone learns one ${x.alignment} player, their friend. Who is it?`, 'gold'), ...two(state.order.filter((id) => id !== x.id && G.registrations(state, id).alignments.includes(x.alignment)), (id) => void act({ type: 'gnome-amigo', by: x.id, target: id })));
			else {
				rows.push(...prose(`Their friend, as everyone knows: ${name(friend)}.`, 'dim'));
				if (last && last.nominee === friend && last.nominator >= 0 && state.seats[last.nominator].alive && !state.spent.includes(`${x.id}:gnome@${day.n}.${day.nominations.length}`)) rows.push(...buttonRows([btn(`Kill ${name(last.nominator)}, who nominated ${name(friend)}`, () => act({ type: 'gnome', by: x.id }), { style: 'danger' })]));
			}
			break;
		}
		case 'cacklejack': {
			const e = state.effects.find((q) => q.kind === 'not-me' && q.by === x.id);
			if (e) rows.push(...prose(`They chose ${name(e.target)}. Tonight you change somebody else.`, 'dim'));
			else rows.push(...prose('Whom do they choose? Tonight you change the character of somebody else.', 'dim'), ...two(state.order.filter((id) => !state.seats[id].traveller), (id) => void act({ type: 'cacklejack', by: x.id, target: id })));
			break;
		}
	}
	return rows;
}

/** The Juggler's first day: up to five guesses, each a player then a character. */
function juggleRows(day: boolean): Row[] {
	const rows: Row[] = [];
	const jugglers = state.seats.filter((x) => (x.alive ? G.uses(state, x.id, 'juggler') && !state.spent.includes(`${x.id}:juggle`) : x.believes === 'juggler' && G.boneCollectorWaits(state)));
	if (!day || !jugglers.length) return rows;
	const j = ui.juggle;
	if (!j) {
		for (const x of jugglers) {
			rows.push(blank(), rubric(`${x.name}, the Juggler`));
			rows.push(...buttonRows([btn('Record their guesses', () => { ui.juggle = { by: x.id, player: null, guesses: [] }; render(); })]));
		}
		return rows;
	}
	rows.push(blank(), rubric(`${name(j.by)} juggles`));
	if (j.guesses.length) rows.push(...prose(j.guesses.map((g) => `${name(g.player)}: ${charName(g.character)}`).join('; '), 'gold'));
	if (j.player === null) {
		if (j.guesses.length < 5) {
			rows.push(...prose('Who is the guess about?', 'dim'));
			rows.push(...buttonRows(state.order.filter((id) => !j.guesses.some((g) => g.player === id)).map((id) => btn(state.seats[id].name, () => { j.player = id; render(); }, { width: 10 })), INNER, 0));
		}
	} else {
		rows.push(...prose(`${name(j.player)} is the...`, 'dim'));
		rows.push(...buttonRows(script().characters.map((c) => ofChar(c.id, btn(c.name, () => { j.guesses.push({ player: j.player!, character: c.id }); j.player = null; render(); })))));
	}
	rows.push(...buttonRows([
		btn('Done', () => { const g = j.guesses; ui.juggle = null; act({ type: 'juggle', by: j.by, guesses: g }); }, { disabled: !j.guesses.length, style: 'primary' }),
		btn('Cancel', () => { ui.juggle = null; render(); }, { style: 'quiet' })
	]));
	return rows;
}

/**
 * Whether this seat can be picked now, by day. Everyone stays where they are, round the circle: those who
 * cannot be picked are greyed, so a name is never where another was a tap ago.
 */
function canPick(id: SeatId): boolean {
	const noms = state.day!.nominations, nominating = ui.dayMode === 'nominate';
	if (ui.dayMode === 'bishop') return !state.seats[id].traveller && !noms.some((n) => n.nominee === id);
	if (ui.dayMode === 'damsel') return ui.picks.length > 0 || !state.spent.includes(`${id}:damsel-guess`);
	if (ui.dayMode === 'psychopath' && ui.picks.length === 0) return state.seats[id].alive && !state.day!.struck?.includes(id);
	if (ui.picks.length === 0) return nominating ? G.mayNominate(state, id) : state.seats[id].alive;
	if (nominating && G.rioting(state)) return state.seats[id].alive && !state.seats[id].traveller;
	return !nominating || !noms.some((n) => n.nominee === id) || (ui.picks.length > 0 && G.butcherMay(state, ui.picks[0]));
}
/** Who acts lit gold, their target red; one who picks themselves, half of each. */
function pickLook(id: SeatId): Button['style'] | undefined {
	const [first, second] = ui.picks;
	return id === first && id === second ? 'split' : id === first ? 'on' : id === second ? 'target' : undefined;
}

/**
 * Nominating, or the Slayer's shot, right here in the panel: first who acts,
 * then at whom, as a grid of names in circle order. (Tapping the circle
 * still works too.)
 */
/** Everyone by name, for picking from; a page with the circle on it has them there already. */
function nameGrid(names: Button[]): Row[] {
	const rows = buttonRows(names, INNER, 0);
	if (rows[0]) as({ k: 'buttons', buttons: names, names: true }, rows[0]);
	return rows;
}

function dayPicker(): Row[] {
	const day = state.day!;
	// The Bishop's day: the Storyteller names whom.
	if (ui.dayMode === 'bishop') {
		const who = ui.picks.at(-1);
		return [rubric('Nomination'), ...prose(who === undefined ? 'Whom do you nominate?' : `You nominate ${name(who)}.`, 'gold'), ...nameGrid(state.order.map((id) => btn(state.seats[id].name, () => tapSeat(id), { width: 10, disabled: !canPick(id) && id !== who, style: pickLook(id) }))),
			...buttonRows([...(who !== undefined ? [btn('Confirm', () => void act({ type: 'nominate', nominator: G.STORYTELLER, nominee: who }), { style: 'primary' })] : []), btn('Cancel', () => { ui.dayMode = 'none'; clearPicks(); render(); }, { style: 'quiet' })])];
	}
	const nominating = ui.dayMode === 'nominate', damsel = ui.dayMode === 'damsel', strikes = ui.dayMode === 'psychopath', does = nominating ? 'nominates' : damsel ? 'says the Damsel is' : strikes ? 'strikes at' : 'shoots at';
	const [first, second] = ui.picks;
	const order = state.order;
	const can = canPick;
	const whom = (id: SeatId) => (id === first ? 'themselves' : name(id));
	const prompt = first === undefined
		? (nominating ? 'Who nominates?' : damsel ? 'Who is guessing?' : strikes ? 'Who says they are the Psychopath?' : 'Who takes the shot?')
		: second === undefined
			? `${name(first)} ${does}${G.rioting(state) ? ': tap who' : '... (tap them again for themselves)'}`
			: `${name(first)} ${does} ${whom(second)}.`;
	const confirm = () => {
		const [a, b] = ui.picks;
		if (nominating) void act({ type: 'nominate', nominator: a, nominee: b });
		else void act({ type: damsel ? 'guess-damsel' : strikes ? 'psychopath' : 'slay', by: a, target: b });
	};
	return [
		rubric(nominating ? 'Nomination' : damsel ? 'A guess at the Damsel' : strikes ? 'The Psychopath' : 'The Slayer\u2019s shot'),
		...prose(prompt, 'gold'),
		...nameGrid(order.map((id) => btn(state.seats[id].name, () => tapSeat(id), { width: 10, disabled: !can(id) && id !== first, style: pickLook(id) }))),
		...buttonRows([
			...(second !== undefined ? [btn('Confirm', confirm, { style: 'primary' })] : []),
			...(nominating && first !== undefined && second === undefined && G.mayTryStoryteller(state) && (G.rioting(state) || !day.nominations.some((n) => n.nominee === G.STORYTELLER)) ? [btn('The Storyteller', () => void act({ type: 'nominate', nominator: first, nominee: G.STORYTELLER }))] : []),
			btn(first === undefined ? 'Cancel' : 'Back', () => { if (first === undefined) ui.dayMode = 'none'; ui.picks = ui.picks.slice(0, -1); render(); }, { style: 'quiet' })
		])
	];
}

function startVote() {
	const f = flow();
	const nom = openNomination()!;
	f.speech = { stage: 'vote', timer: T.pause(f.speech!.timer, Date.now()) };
	const order = G.voteOrder(state, nom.nominee);
	f.vote = { order, index: 0, hands: [] };
	ui.voteSmall = !!village && document.body.classList.contains('village-map');
	skipVoteless();
	// (the clock goes round by itself where there are phones to vote with)
	if (!saved.settings.countByHand && f.vote.order.some((id) => phoneHand(id) !== null)) startSweep(LEAD_MS);
	save();
	render();
}

/** Move the count past anyone who cannot vote (dead, vote spent). */
function skipVoteless() {
	const v = flow().vote!;
	while (v.index < v.order.length && !G.canVote(state, v.order[v.index])) v.index++;
}

/** Where the count stands with one voter. */
const handOf = (id: SeatId, n: number): 'none' | 'up' | 'now' | 'down' | 'later' => {
	const v = flow().vote!;
	return !G.canVote(state, id) ? 'none' : v.hands.includes(id) ? 'up' : n === v.index ? 'now' : n < v.index ? 'down' : 'later';
};

/** One step back in the count, past anyone who cannot vote. */
function backVote() {
	const v = flow().vote!;
	stopSweep();
	v.index = Math.max(0, v.index - 1);
	while (v.index > 0 && !G.canVote(state, v.order[v.index])) v.index--;
	save();
	render();
}

/**
 * The count as a page of real controls: the circle, hands lit as they go up, and the one to answer for at the
 * foot with the two answers under the thumbs. A tap on a seat goes to them.
 */
function votePage(): { rows: Row[]; dock: Row[] } {
	const v = flow().vote!, nom = openNomination()!, needed = G.votesNeeded(state), highest = state.day!.highest;
	const to = highest ? Math.max(needed, highest + 1) : needed, n = v.hands.length;
	const small = () => { ui.voteSmall = true; ui.voteBig = false; render(); };
	// (round a crowded table there is no room to say what the raised hand on a face says already)
	const crowd = state.order.length > 9;
	const seats = circlePlain(state.order, (id) => {
		const at = v.order.indexOf(id), hand = handOf(id, at), s = state.seats[id];
		return { flags: [], pic: undefined, role: hand === 'up' ? (crowd ? '' : 'Hand up') : hand === 'down' ? (crowd ? '' : 'No') : hand === 'none' ? 'No vote' : s.alive ? '' : 'Last vote', roleTone: hand === 'up' ? 'gold' : 'dim',
			style: at === v.index ? 'primary' : hand === 'up' ? 'on' : undefined, off: hand === 'none', mark: hand === 'up' ? '\u2191' : undefined };
	}, [v.index < v.order.length ? name(v.order[v.index]) : 'Counted', `${n} up`, `${needed} needed`, highest ? `${highest + 1} to pass the block` : ''], (id) => {
		const at = v.order.indexOf(id);
		if (at < 0 || !G.canVote(state, id)) return;
		stopSweep(); v.index = at; save(); render();
	});
	if (seats?.k === 'circle') seats.hand = handAt(to);
	const rows: Row[] = [as({ k: 'nav', label: 'Small view', act: small }, row('')), rubric(`Vote on ${name(nom.nominee)}`), as(seats!, row(''))];
	const left = v.order.slice(v.index).filter((id) => G.canVote(state, id)).length;
	const back = btn('Back one', backVote, { style: 'quiet', disabled: v.index === 0 }), reset = btn('Reset', resetVote, { style: 'quiet', disabled: !begunVote() });
	const phones = link && v.index < v.order.length ? [btn(clockWord(), toggleSweep, { style: 'quiet' })] : [];
	if (v.index >= v.order.length) {
		return { rows, dock: [...prose(n >= to ? `${name(nom.nominee)} goes on the block.` : n === highest && n >= needed ? 'A tie: nobody is on the block.' : 'Not enough votes.'), ...buttonRows([btn(`Record ${n} vote${n === 1 ? '' : 's'}`, recordVote, { style: 'primary' })]), ...buttonRows([back, reset])] };
	}
	const id = v.order[v.index], s = state.seats[id], hand = phoneHand(id), master = G.butlerMaster(state, id);
	const notes = [
		hand === null ? '' : hand ? 'Hand up on their phone.' : 'Hand down on their phone.',
		!s.alive && !G.voudonVoting(state) ? 'Spends their last vote.' : '',
		G.hasWorkingAbility(state, id, 'butler') && master !== null ? `Butler: only if ${name(master)} votes.` : ''
	].filter(Boolean).join(' ');
	if (sweeping()) return { rows, dock: [as({ k: 'counting', name: s.name, sub: `The hand is coming round. ${left} still to count.` }, row('')), ...(notes ? prose(notes, 'dim') : []), ...buttonRows([back, ...phones, reset])] };
	return { rows, dock: [as({ k: 'counting', name: s.name, sub: `Is their hand up? ${left} still to count.` }, row('')), ...(notes ? prose(notes, 'dim') : []),
		as({ k: 'buttons', buttons: [btn('\u2191 Hand up', () => answerVote(true), { style: 'on' }), btn('\u2193 No hand', () => answerVote(false))], answers: true }, row('')), ...buttonRows([back, ...phones, reset])] };
}

function voteRows(nominee: SeatId, needed: number): Row[] {
	const v = flow().vote!;
	const rows: Row[] = [];
	const highest = state.day!.highest;
	rows.push(...prose(`Hands go up clockwise from ${name(v.order[0])}, ${name(nominee)} last. ${needed} needed${highest ? `, and more than ${highest}` : ''}.`, 'dim'));
	// The order of hands, eight to a line: + up, . down, ? now, - cannot vote.
	const marks = v.order.map((id, i) => {
		const s = state.seats[id];
		const mark = !G.canVote(state, id) ? '-' : v.hands.includes(id) ? '+' : i < v.index ? '.' : i === v.index ? '?' : ' ';
		return [txt(mark, mark === '+' ? 'good' : mark === '?' ? 'gold' : 'dim'), txt(pad(s.name.slice(0, 3), 4), s.alive ? undefined : 'dim')];
	});
	for (let i = 0; i < marks.length; i += 8) rows.push(as(i ? { k: 'none' } : { k: 'hands', hands: v.order.map((id, n) => ({ name: name(id), mark: handOf(id, n) })) }, row(...marks.slice(i, i + 8).flat())));
	rows.push(row(txt(`  ${v.hands.length} hand${v.hands.length === 1 ? '' : 's'} up`, 'gold')));
	rows.push(blank());
	if (v.index < v.order.length) {
		const id = v.order[v.index];
		const s = state.seats[id];
		const note = s.alive || G.voudonVoting(state) ? '' : ' (spends their ghost vote)';
		const master = G.butlerMaster(state, id);
		const butler = G.hasWorkingAbility(state, id, 'butler') && master !== null
			? ` Butler: only if ${name(master)} votes.` : '';
		rows.push(...prose(`${s.name}?${note}${butler}`, 'gold'));
		rows.push(...buttonRows([...(sweeping() ? [] : [btn('Hand up', () => answerVote(true), { style: 'primary' }), btn('No', () => answerVote(false))]), ...(link ? [btn(clockWord(), toggleSweep, { style: 'quiet' })] : [])]));
	} else {
		rows.push(...buttonRows([btn(`Record ${v.hands.length} vote${v.hands.length === 1 ? '' : 's'}`, () => {
			if (act({ type: 'vote', voters: [...v.hands] })) {
				nominateAgain();
				save();
				render();
			}
		}, { style: 'primary' })]));
	}
	rows.push(...buttonRows([
		btn('Back', backVote, { style: 'quiet', disabled: v.index === 0 }),
		btn('Reset', resetVote, { style: 'quiet', disabled: !begunVote() }),
		btn('Big view', () => { ui.voteSmall = false; render(); }, { style: sweeping() ? 'quiet' : 'primary' })
	]));
	return rows;
}

/** Record one hand (or none) and move round the circle. */
function answerVote(up: boolean) {
	const v = flow().vote!;
	const id = v.order[v.index];
	v.hands = v.hands.filter((h) => h !== id);
	if (up) v.hands.push(id);
	v.index++;
	skipVoteless();
	if (sweep) sweep = v.index < v.order.length ? { n: v.index, left: LEG_MS, ms: LEG_MS, waits: false } : null;
	save();
	render();
}

/** The time to put somebody up, whole again after each vote. */
function nominateAgain() { flow().nomTimer = T.start(T.newTimer(flow().nomTimer.durationMs), Date.now()); }
function recordVote() {
	const v = flow().vote!;
	if (act({ type: 'vote', voters: [...v.hands] })) {
		nominateAgain();
		save();
		render();
	}
}

/**
 * Counting hands full screen: the voter's name large and two big buttons,
 * so the Storyteller can watch the room and still press the right one.
 */
function voteStage(): Row[] {
	const v = flow().vote!;
	const nom = openNomination()!;
	const needed = G.votesNeeded(state);
	const highest = state.day!.highest;
	// Set out as a player's card is: everything in the middle, names lettered large so the table can
	// read them from across the room, and the two answers big, one above the other.
	const mid = (t: string, tone?: Tone, face?: 'heading'): Row => row(txt(center(t, CARD_COLS), tone, face));
	const large = (n: string) => namePlate(n) ?? mid(n, 'gold', 'heading');
	// (an illuminated page, as a player's card is: the margins' vines and devices, the roundel at its foot)
	const flourish = mid('-·-·-♦-·-·-', 'gold');
	const rows: Row[] = [{ segs: [], cls: 'illum-other' }, blank(), mid(`${name(nom.nominator)} nominates`, 'rubric'), large(name(nom.nominee)),
		mid(`${needed} needed${highest ? `, and more than ${highest}` : ''}`, 'dim'),
		mid(`${v.hands.length} raised`, 'gold', 'heading'), blank()];
	const marks = v.order.map((id, i) => {
		const mark = !G.canVote(state, id) ? '-' : v.hands.includes(id) ? '+' : i < v.index ? '.' : i === v.index ? '?' : ' ';
		return [txt(mark, mark === '+' ? 'good' : mark === '?' ? 'gold' : 'dim'), txt(pad(state.seats[id].name.slice(0, 4), 5), state.seats[id].alive ? undefined : 'dim')];
	});
	for (let i = 0; i < marks.length; i += 6) {
		const line = marks.slice(i, i + 6);
		rows.push(row(txt(' '.repeat(Math.max(0, Math.floor((CARD_COLS - line.length * 6) / 2)))), ...line.flat()));
	}
	if (v.index < v.order.length) {
		const id = v.order[v.index];
		const s = state.seats[id];
		rows.push(blank(), flourish, mid('Now', 'rubric'), large(s.name));
		const hand = phoneHand(id);
		if (hand !== null) rows.push(mid(hand ? 'Hand UP on their phone' : 'Hand down on their phone', 'dim'));
		if (!s.alive && !G.voudonVoting(state)) rows.push(mid('(spends their ghost vote)', 'dim'));
		const master = G.butlerMaster(state, id);
		if (G.hasWorkingAbility(state, id, 'butler') && master !== null) rows.push(mid(`Butler: only if ${name(master)} votes`, 'dim'));
		// (the two the same width, one above the other)
		// Up above Down, each in a square box the same size.
		rows.push(blank(), arrowBox('up', 'Hand up', () => answerVote(true)), arrowBox('down', 'Hand down', () => answerVote(false)));
	} else {
		rows.push(blank(), flourish, mid('The count', 'rubric'), large(`${v.hands.length} hand${v.hands.length === 1 ? '' : 's'}`), blank(),
			...cardButtons([btn('Record the vote', recordVote, { style: 'primary' })]));
	}
	rows.push(blank(), ...cardButtons([
		btn('Back', backVote, { style: 'quiet', disabled: v.index === 0 }),
		btn('Reset', resetVote, { style: 'quiet', disabled: !begunVote() }),
		btn('Small view', () => { ui.voteSmall = true; ui.voteBig = false; render(); }, { style: 'quiet' })
	]));
	if (link && v.index < v.order.length) rows.push(...cardButtons([btn(clockWord(), toggleSweep, { style: sweep ? 'quiet' : 'primary' })]));
	return rows;
}

function voteLook(id: SeatId): Button['style'] | undefined {
	const v = flow().vote;
	if (!v) return undefined;
	if (v.order[v.index] === id) return 'primary';
	if (v.hands.includes(id)) return 'on';
	return undefined;
}

// ---- inspecting and editing a seat ----------------------------------------------------------

function inspectRows(): Row[] {
	if (ui.inspect === null) return [];
	const id = ui.inspect;
	const s = state.seats[id];
	if (!s.character) return [];
	const edit = (cmd: Command) => { const keep = id; if (act(cmd)) { ui.inspect = keep; render(); } };
	const rows: Row[] = [rubric(`${s.name}, seat ${id + 1}`)];
	rows.push(...prose(`The ${charName(s.character)}${s.character !== s.believes ? `, thinks they are the ${charName(s.believes)}` : ''}. ${s.alignment === 'evil' ? 'Evil' : 'Good'}. ${s.alive ? 'Alive.' : s.ghostVote ? 'Dead, ghost vote unused.' : 'Dead, vote spent.'}`));
	for (const f of flagsText(id).filter((f) => !f.startsWith('DRUNK'))) rows.push(...prose(f[0].toUpperCase() + f.slice(1).replace(/\.$/, '') + '.', 'evil'));
	if (G.butlerMaster(state) === id) rows.push(...prose('The Butler’s master.', 'dim'));
	rows.push(...prose(G.charDef(script(), s.character).ability, 'dim'));

	if (ui.retoken === 'character') {
		rows.push(blank(), ...prose('New token:', 'gold'));
		rows.push(...buttonRows(script().characters.map((c) => ofChar(c.id, btn(c.name, () => {
			if (G.isMisled(c.id)) { ui.retoken = 'believes'; ui.retokenTo = c.id; render(); }
			else edit({ type: 'adjust', seat: id, character: c.id });
		})))));
	} else if (ui.retoken === 'believes') {
		const to = ui.retokenTo ?? 'drunk';
		rows.push(blank(), ...prose(`The ${charName(to)} thinks they are:`, 'gold'));
		rows.push(...buttonRows(G.beliefOptions(state, id, to).map((c) => ofChar(c, btn(charName(c), () => edit({ type: 'adjust', seat: id, character: to, believes: c }))))));
	} else {
		// A Cannibal poisoned by an evil meal: the Storyteller may show them a good ability (false, they are poisoned), or none.
		if (s.character === 'cannibal' && s.eaten?.evil) {
			const told = s.eaten.told;
			rows.push(blank(), ...prose('Ate an evil player: poisoned. Show them a good ability, or nothing:', 'gold'));
			if (told !== undefined) rows.push(...prose(told ? `Shown: the ${charName(told)}.` : 'Shown: nothing.', 'dim'));
			// What the evil players have been claiming, the eaten one's first: a ready answer.
			const meal = s.eaten.character;
			const claimed = state.seats.filter((x) => x.alignment === 'evil' && saved.bluffNotes?.[x.id]?.claim)
				.sort((a, b) => Number(b.character === meal) - Number(a.character === meal));
			if (claimed.length) rows.push(...buttonRows(claimed.map((x) => { const c = saved.bluffNotes![x.id].claim!; return btn(`${charName(c)} (${x.name}’s bluff)`, () => edit({ type: 'cannibal-tell', seat: id, character: c }), { style: told === c ? 'on' : 'primary' }); })));
			rows.push(...buttonRows([
				btn('Nothing', () => edit({ type: 'cannibal-tell', seat: id, character: null }), { style: told === null ? 'on' : undefined }),
				...[...G.charactersOfTeam(script(), 'townsfolk'), ...G.charactersOfTeam(script(), 'outsider')].map((c) => btn(c.name, () => edit({ type: 'cannibal-tell', seat: id, character: c.id }), { style: told === c.id ? 'on' : undefined }))
			]));
		}
		// (a player with their own phone keeps their pages there; this is for the one phone handed round)
		rows.push(...buttonRows([btn('Show a role', () => openShow(id), { style: 'primary' }), ...(!peerOfSeat(id) ? [btn('Remind me', () => openRecall(id))] : [])]));
		if (s.alignment === 'evil') {
			const n = saved.bluffNotes?.[id];
			rows.push(...buttonRows([btn('Claims: ' + (n?.claim ? charName(n.claim) : 'nothing yet'), () => { ui.bluffing = { seat: id, list: false }; render(); })]));
			if (n?.text) rows.push(...prose(n.text, 'gold'));
		}
		rows.push(blank(), ...prose('By hand (logged):', 'dim'));
		rows.push(...buttonRows([
			btn(s.alive ? 'Kill' : 'Revive', () => edit({ type: 'adjust', seat: id, alive: !s.alive }), { style: s.alive ? 'danger' : undefined }),
			btn(G.isPoisoned(state, id) ? 'Cure' : 'Poison', () => edit({ type: 'set-poison', target: G.isPoisoned(state, id) ? null : id })),
			btn(state.redHerring === id ? 'Not herring' : 'Red herring', () => edit({ type: 'set-red-herring', seat: state.redHerring === id ? null : id })),
			...(!s.alive ? [btn(s.ghostVote ? 'Spend vote' : 'Give vote', () => edit({ type: 'adjust', seat: id, ghostVote: !s.ghostVote }))] : []),
			btn('New token', () => { ui.retoken = 'character'; render(); }),
			// A new token changes no one's side, so the side is turned apart.
			btn(s.alignment === 'good' ? 'Make evil' : 'Make good', () => edit({ type: 'adjust', seat: id, alignment: s.alignment === 'good' ? 'evil' : 'good' })),
			btn('Move seat', () => { ui.rearrange = true; ui.moving = id; ui.inspect = null; render(); })
		]));
	}
	rows.push(...buttonRows([btn('Close', () => { ui.inspect = null; ui.retoken = null; render(); }, { style: 'quiet' })]), endPanel());
	for (const r of rows) r.over = true;
	return rows;
}

// ---- log, ties, options -----------------------------------------------------------------------

/** What a choice was for, where the word alone does not say. */
const CHOSE_TO: Record<string, string> = { 'lil-monsta': ' to mind Lil\u2019 Monsta', butler: ' to vote with', monk: ' to protect', poisoner: ' to poison', imp: ' to kill', innkeeper: ' to protect', exorcist: ' to keep asleep', witch: ' to curse', widow: ' to poison' };

function describe(e: GameEvent): string | null {
	switch (e.type) {
		case 'night-began': return `Night ${roman(e.n)}`;
		case 'day-began': return `Day ${roman(e.n)}`;
		case 'chose': if (e.role === 'hatter') return e.character ? `${name(e.by)} becomes the ${charName(e.character)}, the Hatter being dead` : `${name(e.by)} stays as they are, the Hatter being dead`;
			if (e.character && ['kazali', 'summoner', 'engineer'].includes(e.role)) return `${name(e.by)} (${charName(e.role)}) chose ${e.targets.length ? `${e.targets.map(name).join(' and ')} to be ` : ''}the ${G.several(e.character).map(charName).join(' and the ')}${e.effective ? '' : ': no effect'}`;
			return `${name(e.by)} (${charName(e.role)}) chose ${e.targets.map((id) => `${name(id)} (${charName(state.seats[id]?.character)})`).join(' and ') || 'no one'}${e.targets.length ? CHOSE_TO[e.role] ?? '' : ''}${e.effective || e.role === 'lil-monsta' ? '' : ': no effect'}`;
		case 'info-given': return `${name(e.to)} (${charName(e.role)}): ${infoText(e.info, e.role)}${e.truthful ? '' : e.override ? ' [FALSE, overridden]' : ' [false]'}`;
		case 'role-shown': return `${name(e.to)} shown their character`;
		case 'evil-info-shown': return e.as === 'minion' ? `${name(e.to)} shown their Demon` : `${name(e.to)} shown their Minions and bluffs`;
		case 'grimoire-shown': return `${name(e.to)} read the grimoire`;
		case 'demon-told': return `${name(e.to)} told they are the Demon`;
		case 'kill-prevented': return `${name(e.target)} survives: ${e.reason}`;
		case 'kill-redirected': return `The Mayor's death passes from ${name(e.from)} to ${name(e.to)}`;
		case 'died': return `${name(e.seat)} dies (${e.cause})`;
		case 'became-demon': return `${name(e.seat)} becomes the ${charName(e.character)}`;
		case 'character-changed': return `${name(e.seat)} becomes the ${charName(e.character)}${e.believes !== e.character ? ` (thinks: the ${charName(e.believes)})` : ''}`;
		case 'step-skipped': { const [kind, who] = e.step.split(':'), at = who === undefined ? undefined : state.seats[Number(who)]; return `Skipped ${at ? at.name : 'a step'}${G.CATALOG.some((c) => c.id === kind) ? ` (${charName(kind)})` : ''}`; }
		case 'nominations-opened': return 'Nominations open';
		case 'nominated': return `${name(e.nominator)} nominates ${name(e.nominee)}${e.riot ? ', in the riot' : e.again ? ' (the Butcher, once more)' : ''}`;
		case 'token-given': return `${name(e.from)} gives ${name(e.to)} their vote. Tell ${name(e.to)} quietly: ${name(e.from)} is ${e.shows}`;
		case 'scapegoat': return `${name(e.seat)}, the Scapegoat, takes the place of ${name(e.instead)}`;
		case 'monsta-minded': return `${name(e.seat)} minds Lil\u2019 Monsta${e.keeps ? ' from now on' : ''}: they are the Demon`;
		case 'riot-chose': return `${state.seats[e.by]?.character === 'leviathan' ? 'The Leviathan' : 'Riot'} chose ${name(e.seat)}`;
		case 'storyteller-executed': return `The Storyteller is executed: there was ${e.atheist ? 'an' : 'no'} Atheist`;
		case 'vote-tallied': return `  ${e.votes} of ${e.needed} for ${name(e.nominee)}: ${e.outcome.replace(/-/g, ' ')}`;
		case 'executed': return `${name(e.seat)} is executed`;
		case 'goblin-claimed': return `${name(e.seat)} claims to be the Goblin`;
		case 'fear-changed': return `${name(e.by)}, the Fearmonger, chose somebody new: everyone learns that at dawn`;
		case 'harpy-judged': return e.killed.length ? `The Harpy: ${e.killed.map(name).join(' and ')} pay${e.killed.length > 1 ? '' : 's'} for it` : 'The Harpy: nobody pays for it';
		case 'psychopath-struck': return `${name(e.by)} strikes at ${name(e.target)} as the Psychopath: ${e.hit ? 'hit' : 'nothing happens'}`;
		case 'roshambo': return `${name(e.seat)}, the Psychopath, plays rock-paper-scissors: ${e.lost ? 'loses' : 'wins'}`;
		case 'boom': return `${name(e.seat)} was the Boomdandy: ${e.survivors.map(name).join(', ')} are left`;
		case 'pointed': return e.seat === null ? 'Nobody is most pointed at' : `Most point at ${name(e.seat)}`;
		case 'riddle-set': return `${name(e.seat)}, the Amnesiac, has an ability: ${e.text}`;
		case 'riddle-guessed': return `${name(e.by)}, the Amnesiac, guesses \u201c${e.text}\u201d: ${e.heat}`;
		case 'riddle-answered': return `${name(e.by)}, the Amnesiac, asks${e.players.length ? ` about ${e.players.map(name).join(', ')}` : ''}: ${e.text}${e.truthful ? '' : ' [false]'}`;
		case 'wish-made': return `${name(e.by)}, the Wizard, wishes: ${e.text ?? G.wishOf(e.wish)?.text ?? ''}${e.targets.length ? ` (${e.targets.map(name).join(', ')})` : ''} ${e.granted ? `Granted${e.price && e.price !== 'none' ? `, at a price: ${G.PRICES[e.price as 'life'] ?? e.price}` : ''}` : 'Nothing comes of it'}`;
		case 'secret-set': return `${name(e.seat)} has a secret to keep: \u201c${e.text}\u201d`;
		case 'secret-said': return e.by === e.whose ? `${name(e.by)} says their phrase` : `${name(e.by)} says ${name(e.whose)}\u2019s word`;
		case 'hadikhia-chose': return `The Al-Hadikhia ${name(e.by)} chose ${e.seats.map(name).join(', ')}`;
		case 'life-chosen': return `${name(e.seat)} chooses to ${e.live ? 'live' : 'die'}`;
		case 'brewed': return `${name(e.seat)}, the ${charName(state.seats[e.seat].believes)}, ${e.idle ? 'thinks they have' : 'has'} the ${charName(e.character)}\u2019s ability`;
		case 'gift-set': return `The Boffin gives the Demon the ${charName(e.character)}\u2019s ability`;
		case 'tea-party': return `${name(e.seat)}, the Hatter, is dead: tonight the Minions and the Demon may each become another`;
		case 'summoner-lent': return `${name(e.seat)} is the Summoner no more: the third night is yours`;
		case 'plague-gained': return e.how === 'acts' ? `${name(e.seat)}, the Plague Doctor, is dead: you have the ${charName(e.character)}\u2019s ability` : `${name(e.seat)}, the Plague Doctor, is dead: ${e.to === undefined ? '' : name(e.to) + (e.how === 'gains' ? ' gains ' : ' becomes ')}the ${charName(e.character)}${e.how === 'gains' ? '\u2019s ability' : ''}`;
		case 'wraith-guessed': return `${name(e.by)} guesses ${name(e.target)} is the ${charName(e.as ?? 'wraith')}: ${e.right ? 'right' : 'nothing happens'}`;
		case 'evil-guessed': return `${name(e.by)} names the evil team (Minions: ${e.minions.map(name).join(', ') || 'none'}; Demon: ${e.demons.map(name).join(', ') || 'none'}): ${e.right ? 'right' : 'nothing happens'}`;
		case 'vizier-known': return `Everyone learns that ${name(e.seat)} is the Vizier`;
		case 'vizier-forced': return `${name(e.by)}, the Vizier, asks for ${name(e.nominee)} to be executed at once: ${e.done ? 'done' : 'nothing happens'}`;
		case 'puzzle-guessed': return `${name(e.by)} guesses ${name(e.target)} is the drunk one: ${e.right ? 'right' : 'wrong'}, and is told ${name(e.shown)} is the Demon`;
		case 'cult-called': return `${name(e.by)} asks everyone to join their cult`;
		case 'cult-joined': return `${name(e.seat)} joins ${name(e.by)}\u2019s cult`;
		case 'pixie-gained': return `${name(e.seat)}, the Pixie, now has the ${charName(e.character)}\u2019s ability`;
		case 'banshee-woken': return `The Demon killed ${name(e.seat)}, the Banshee: everyone learns it at dawn`;
		case 'damsel-guessed': return `${name(e.by)} guesses ${name(e.target)} is the Damsel: ${e.right ? 'right' : 'nothing happens'}`;
		case 'slayer-shot': return `${name(e.by)} shoots ${name(e.target)}: ${e.hit ? 'hit' : 'nothing happens'}`;
		case 'adjusted': return `By hand: ${name(e.seat)}${e.alive !== undefined ? (e.alive ? ' revived' : ' killed') : ''}${e.character ? ` made the ${charName(e.character)}` : e.alignment ? ` now ${e.alignment}` : ''}${e.ghostVote !== undefined ? (e.ghostVote ? ' given a vote' : ' vote spent') : ''}`;
		case 'cannibal-gained': return `The Cannibal ${name(e.seat)} has the ${charName(e.character)}'s ability`;
		case 'cannibal-told': return e.character ? `The Cannibal ${name(e.seat)} is shown the ${charName(e.character)}'s ability (poisoned)` : `The Cannibal ${name(e.seat)} is shown nothing`;
		case 'poison-set': return e.target === null ? 'By hand: poison cleared' : `By hand: ${name(e.target)} poisoned`;
		case 'red-herring-set': return e.seat === null ? 'By hand: no red herring' : `By hand: ${name(e.seat)} is the red herring`;
		case 'effect-added': return e.effect.kind === 'twin' && e.effect.by !== null ? `${name(e.effect.by)} and ${name(e.effect.target)} are twins` : null;
		case 'news-told': return `${name(e.seat)} told their news`;
		case 'twin-info-set': return e.namesOnly ? 'The twins’ pages show names only' : 'The twins’ pages show names and characters';
		case 'game-over': return `${e.winner.toUpperCase()} WINS. ${e.reason}`;
		case 'note': return e.text;
		default: return null;
	}
}

function logScreen(): Row[] {
	const rows: Row[] = [rubric('The Chronicle')];
	// What players wrote in their notebooks and asked for, where it falls among the events (notebook.ts).
	const written = NB.chronicleLines(saved.notebooks, saved.events.length, name);
	const inked = (at: number) => (written.get(at) ?? []).flatMap((t) => prose('✎ ' + t, 'gold'));
	rows.push(...inked(0));
	saved.events.forEach((e, i) => {
		const d = describe(e);
		if (d) {
			const heading = e.type === 'night-began' || e.type === 'day-began';
			if (heading) rows.push(blank());
			rows.push(...prose(d, heading ? 'rubric' : e.type === 'died' || e.type === 'game-over' ? 'evil' : undefined));
		}
		rows.push(...inked(i + 1));
	});
	const books = NB.notebooksNow(saved.notebooks, name);
	if (books.length) {
		rows.push(blank(), rubric('Notebooks, as they stand'));
		for (const b of books) rows.push(row(txt(b.who, 'gold')), ...b.lines.flatMap((l) => wrap(l, INNER - 2).map((w) => row(txt('  ' + w)))));
		rows.push(...prose('Written by the players themselves; the game fills in nothing. A player is told something true only by asking you for a chat.', 'dim'));
	}
	return rows;
}

/** Who-did-what-to-whom as a grid: rows act, columns are acted on. */
function tiesScreen(): Row[] {
	const edges = G.interactions(saved.events);
	const n = state.seats.length;
	const rows: Row[] = [rubric('Ties Between Players')];
	if (!n) return rows;
	const SYMBOL: Record<string, string> = {
		nominated: 'N', voted: 'v', poisoned: 'P', protected: 'M', attacked: 'K', 'chose-master': 'B',
		read: 'r', shown: 's', redirected: '>', slayed: 'S', 'executed-by-virgin': 'X'
	};
	const priority = 'KSXPNMB>rsv';
	const cell: string[][] = Array.from({ length: n }, () => Array(n).fill('·'));
	for (const e of edges) {
		const cur = cell[e.from][e.to];
		const sym = SYMBOL[e.kind];
		if (cur === '·' || priority.indexOf(sym) < priority.indexOf(cur)) cell[e.from][e.to] = sym;
	}
	rows.push(row(txt(pad('', 8) + state.seats.map((s) => pad(s.name.slice(0, 1), 2)).join(''), 'gold', 'art')));
	for (let i = 0; i < n; i++) rows.push(row(txt(pad(state.seats[i].name, 7) + ' ', 'gold'), txt(cell[i].map((c) => pad(c, 2)).join(''), undefined, 'art')));
	rows.push(blank(), ...prose('Row acts on column. K attacked  S shot  X Virgin  P poisoned  N nominated  M Monk  B master  > Mayor  r read  s shown  v voted', 'dim'));
	return rows;
}

/** Back to the settings, from one of its pages. */
const settingsBack = (): Row => navRow('Settings', () => { if (ui.drawer) ui.drawer = 'settings'; else ui.tab = 'settings'; render(); });

function optionsScreen(): Row[] {
	return [settingsBack(), rubric('The clocks'), ...clockRows()];
}

// ---- the app icon ----------------------------------------------------------------------------------
//
// The icon on the home screen, designed here (src/ui/appicon.ts): a symbol and four colours from the
// book's own inks. Kept in this browser and put on the page's icons and manifest at once; a phone
// that already has the app on its home screen keeps the old picture until the app is added again.

const ICON_SIZES = [28, 16, 12];
const THEME_NAMES: Record<Theme, string> = { medieval: 'Medieval', grimm: 'Grimm', clockwork: 'Clockwork', lovecraft: 'Lovecraft' };


// ---- players' phones -----------------------------------------------------------------------
//
// The Storyteller's phone hosts a room; players' phones join it (see
// src/net). The game still runs here. Each phone is sent only what views.ts
// says that player may see, and sends back only what they choose.

let link: HostLink | null = null;
/** Mode 2 inside the game: the village, when it is on. */
let village: VillageHost | null = null;
let villageKey = '';
/** The night step the Storyteller last went to in the village. */
let visitedWake = '';
/** Nominations asked for from phones, waiting for the Storyteller. */
let nomAsks: { by: SeatId; nominee: SeatId }[] = [];
/** Players who have asked for a chat (the private word), until the Storyteller has seen it. */
let chatAsks: { by: SeatId; about: SeatId | null }[] = [];
/** Hands raised on phones for the nomination under way (cleared for each new one). */
const phoneHands = new Set<SeatId>();
let handsFor = '';
/**
 * The vote's clock: its hand goes round the circle, and takes each vote from the voter's phone as it comes to them.
 * `left`: what is left of this leg; `waits`: it stands at somebody with no phone until the Storyteller answers for them.
 */
const LEAD_MS = 5000, LEG_MS = 2000;
let sweep: { n: number; left: number; ms: number; waits: boolean } | null = null, sweepTimer: ReturnType<typeof setInterval> | null = null;
const sweeping = () => !!sweep && !sweep.waits;

const seatOfPeer = (peer: string): SeatId | null => { const c = phones.get(peer); return c ? seatOfClient(c) : null; };

/** Why this nomination cannot be made now, or null if it can. */
function nominationProblem(by: SeatId, nominee: SeatId): string | null {
	const d = state.day;
	if (state.phase.kind !== 'day' || !d) return 'Nominations happen in the day.';
	if (d.stage !== 'nominations') return 'Nominations are not open yet.';
	if (openNomination()) return 'Wait: a nomination is under way.';
	if ((d.executed !== null && !G.butcherMay(state, by)) || d.earlier !== undefined) return 'Someone has already been executed today.';
	if (G.bishopRules(state)) return 'With the Bishop in play, only the Storyteller nominates.';
	if (!state.seats[by]?.alive && !G.banshee(state, by) && !G.rioting(state)) return 'The dead cannot nominate.';
	if (!G.mayNominate(state, by)) return 'You have already nominated today.';
	if (nominee === G.STORYTELLER && !G.mayTryStoryteller(state)) return 'The Storyteller is nominated only where there may be an Atheist.';
	if (G.rioting(state)) { const next = G.rioter(state); return !G.mayNominate(state, by) ? `It is for ${name(next!)} to nominate.` : nominee === G.STORYTELLER || (state.seats[nominee]?.alive && !state.seats[nominee].traveller) ? null : 'In the riot, you nominate somebody alive.'; }
	if (d.nominations.some((n) => n.nominee === nominee) && !G.butcherMay(state, by)) return `${name(nominee)} has already been nominated today.`;
	return null;
}

const validAsks = () => (nomAsks = nomAsks.filter((a) => !nominationProblem(a.by, a.nominee)));

function acceptNomination(a: { by: SeatId; nominee: SeatId }) {
	nomAsks = nomAsks.filter((x) => x !== a);
	const why = nominationProblem(a.by, a.nominee);
	if (why) { ui.message = why; render(); return; }
	act({ type: 'nominate', nominator: a.by, nominee: a.nominee });
}

function declineNomination(a: { by: SeatId; nominee: SeatId }) {
	rec.add('st', { key: 'nomination-declined', value: { by: name(a.by), nominee: name(a.nominee) } });
	nomAsks = nomAsks.filter((x) => x !== a);
	const peer = peerOfSeat(a.by);
	if (peer) sendTo(peer, { t: 'note', text: 'The Storyteller did not take your nomination just now.' });
	render();
}

/** The nomination under way, for the phones. */
function voteView(): VoteView | null {
	const nom = openNomination();
	if (!nom || state.phase.kind !== 'day') return null;
	const key = `${flow().dayN}:${state.day!.nominations.length}`;
	if (key !== handsFor) { handsFor = key; phoneHands.clear(); }
	const v = flow().vote;
	return {
		nominator: nom.nominator, nominee: nom.nominee, voting: !!v,
		order: v?.order ?? G.voteOrder(state, nom.nominee),
		at: v && v.index < v.order.length ? v.order[v.index] : null,
		counted: v?.hands ?? [],
		raised: [...phoneHands],
		legMs: v && sweep && !sweep.waits && sweep.n === v.index ? Math.round(sweep.ms / sweepRate()) : null
	};
}

function toDefence() {
	flow().speech = { stage: 'defence', timer: T.start(T.newTimer(saved.settings.defenceMs), Date.now()) };
	save();
	render();
}

function openNominations() {
	const f = flow();
	f.dayTimer = T.pause(f.dayTimer, Date.now());
	if (act({ type: 'open-nominations' })) { nominateAgain(); save(); render(); }
}

/** The hand on this voter's phone, if they have one linked: true up, false down, null no phone. */
const phoneHand = (id: SeatId): boolean | null => (peerOfSeat(id) ? phoneHands.has(id) : null);

/** (at the practice table the clock keeps the table's own time) */
const sweepRate = () => (practising() ? Math.max(0.25, ui.practice.speed) : 1);
function stopSweep() {
	if (sweepTimer) clearInterval(sweepTimer);
	sweepTimer = null; sweep = null;
}
/** Set the hand going, `lead` before it comes to the first of them. */
function startSweep(lead: number) {
	const v = flow().vote;
	stopSweep();
	if (!v || v.index >= v.order.length) return;
	sweep = { n: v.index, left: lead, ms: lead, waits: false };
	let last = Date.now();
	sweepTimer = setInterval(() => {
		const now = Date.now(), dt = Math.min(1000, now - last) * (practising() && !ui.practice.speed ? 0 : sweepRate()), vote = flow().vote;
		last = now;
		if (!sweep || !vote || !openNomination() || vote.index >= vote.order.length) { stopSweep(); render(); return; }
		if (sweep.waits || (sweep.left -= dt) > 0) return;
		const hand = phoneHand(vote.order[vote.index]);
		if (hand === null) { sweep.waits = true; render(); } else answerVote(hand);
	}, 100);
}
const clockWord = () => (sweep ? 'Pause the clock' : 'Start the clock');
/** The count from the beginning: every hand counted is let go, and the clock waits to be started. */
function resetVote() {
	const v = flow().vote!;
	stopSweep();
	v.index = 0; v.hands = [];
	skipVoteless();
	save();
	render();
}
const begunVote = () => { const v = flow().vote; return !!v && (v.hands.length > 0 || !!sweep || v.order.slice(0, v.index).some((id) => G.canVote(state, id))); };
const toggleSweep = () => { if (sweep) stopSweep(); else startSweep(LEG_MS); render(); };
/** Where the hand is, for a circle that shows it. */
function handAt(need: number): { at: SeatId | null; key: string; ms: number | null; up: SeatId[]; need: number } | null {
	const v = voteView();
	return v?.voting ? { at: v.at, key: handKey(v), ms: v.legMs ?? null, up: v.counted, need } : null;
}

/** At the practice table, not to wait for a made-up player to go through their pages. */
const skipBots = (): Extra[] => (bots?.reading ? [{ label: 'Skip ahead', act: () => { bots!.skip(); render(); } }] : []);

/** Their screen, in brief, on the Storyteller's own page: where they are on it, what it says, whom they point at. */
function peekRows(): Row[] {
	if (!ui.shown || villageGame()) return [];
	const { where, lines } = stScreenLines(ui.shown, name);
	return [rubric(`${name(ui.shown.seat)}’s screen: ${where}`), ...lines.flatMap((l) => prose(l, 'gold')), ...buttonRows([btn('See it whole', () => { ui.watching = true; render(); }, { style: 'quiet' }), ...skipBots().map((b) => btn(b.label, b.act, { style: 'quiet' }))]), endPanel()];
}

/** What the night has settled so far: who chose whom, who was told what. */
function tonightRows(): Row[] {
	const from = saved.events.map((e) => e.type).lastIndexOf('night-began'), said = saved.events.slice(from + 1).filter((e) => e.type === 'chose' || e.type === 'info-given').map(describe).filter((l): l is string => !!l);
	return said.length ? [rubric('Tonight so far'), ...said.reverse().flatMap((l, i) => prose(l, i ? 'dim' : undefined)), endPanel()] : [];
}

/** The Storyteller's bar in the village: what to do next, and, while a player has night pages open, their screen. */
function villageActions(): StActions | null {
	const next = nextActions(), a = next && ui.told ? { ...next, text: `${ui.told} ${next.text}` } : next;
	if (!a || !ui.shown) return a;
	// (before the way into the grimoire, which stays last; the main thing to do while only waiting for them)
	const see: Extra = { label: `See ${name(ui.shown.seat)}’s screen`, primary: !a.buttons.some((b) => b.primary), act: () => { ui.watching = true; ui.peek = true; render(); } };
	const skip = skipBots();
	if (ui.watching) return { ...a, buttons: [...skip, ...a.buttons] };
	if (!ui.decision && stayingWith()) {
		// Beside the one still reading: who it is, and the way on.
		const reading = name(ui.shown.seat);
		const grim: Extra = { label: 'Grimoire', act: () => openDrawer('actions') };
		const step = G.nextStep(state);
		// (with only dawn left, the way on is to start the day)
		const on: Extra = !step ? a.buttons[0] : { label: step.seat === null || !G.wakesPlayer(step.kind) ? 'Move on' : `Move on to ${name(step.seat)}`, primary: true, act: moveOnFromReader };
		return { text: `${ui.told ? ui.told + ' ' : ''}${reading} is still reading.${step ? '' : ' Dawn is next.'}`, buttons: [on, { ...see, primary: false }, ...skip, grim] };
	}
	const at = a.buttons.findIndex((b) => b.label === 'Grimoire');
	const buttons = [...a.buttons];
	buttons.splice(at < 0 ? buttons.length : at, 0, see, ...skip);
	return { ...a, buttons };
}

/** What the Storyteller does next. */
function nextActions(): StActions | null {
	const grim: Extra = { label: 'Grimoire', act: () => openDrawer('actions') };
	const p = state.phase;
	if (ui.decision) return { text: 'The grimoire needs a ruling.', buttons: [grim] };
	if (p.kind === 'night') {
		const step = G.nextStep(state);
		if (!step) return { text: `Dawn. ${state.night!.deaths.length ? `Died in the night: ${state.night!.deaths.map(name).join(', ')}.` : 'Nobody died in the night.'}`, buttons: [{ label: 'Start the day', primary: true, act: () => void act({ type: 'end-night' }) }, grim] };
		const who = step.seat === null ? null : state.seats[step.seat];
		const role = who ? `${who.name}, the ${charName(stepRole(step.kind, who.id))}${WAKE_NOTE[step.kind] ?? ''}` : groupLabel(step.kind).split(':')[0];
		const phone = step.seat !== null ? peerOfSeat(step.seat) : null;
		if (ui.remote && phone && ui.remote.seat === step.seat) {
			return { text: `${role}: their pages are on their phone.`, buttons: [{ label: 'Take it back', act: () => takeBack(phone) }, grim] };
		}
		const action = G.stepAction(step.kind);
		const need = playerPicks(step.kind, state, step.seat);
		const skip: Extra = { label: step.kind === 'seamstress' ? 'Not tonight' : 'Skip', act: () => void act({ type: 'skip', reason: 'Storyteller skipped' }) };
		// Their phone wakes them; without one (or while it is away) the Storyteller runs the step
		// from here and tells them by voice.
		// (once they have chosen or read their pages, the step is the Storyteller's to finish: not "Wake" again as if nothing had happened)
		const held = heldFor(step);
		if (phone && canSendFirst(step) && !held) return { text: `${role}.`, buttons: [{ label: `Wake ${who!.name}`, primary: true, act: () => wakePhone(step, phone, false) }, skip, grim] };
		const away = who !== null && Object.values(claims()).includes(who.id);
		// (nothing to tell one who is not woken: the Barber, the Moonchild)
		const by = phone || !G.wakesPlayer(step.kind) ? '' : newsText(step) + (away ? ' Their phone is away: tell them yourself.' : ' No phone: tell them yourself.');
		// The players they point at, tapped here (in turn, up to how many they choose).
		const pickFrom = (count: number): Extra[] => state.order.filter((id) => V.pickAllowed(state, step.kind, step.seat, id)).map((id) => ({
			label: `${ui.picks.includes(id) ? '✓ ' : ''}${name(id)}`,
			primary: ui.picks.includes(id),
			act: () => {
				ui.picks = ui.picks.includes(id) ? ui.picks.filter((x) => x !== id) : [...ui.picks, id].slice(-count);
				render();
			}
		}));
		if (who && action === 'tell') {
			if (need && ui.picks.length < need) {
				return { text: `${role}: whom do they point at? (${ui.picks.length} of ${need})${by}`, buttons: [...pickFrom(need), skip, grim] };
			}
			const seat = who.id;
			// A Fortune Teller made mid-game: the red herring comes before the first answer.
			if (step.kind === 'fortune-teller' && G.needsRedHerring(state, seat)) {
				return { text: `${role}: no red herring yet. Which good player do they read as the Demon?`, buttons: [
					...state.seats.filter((x) => x.alignment === 'good').map((x) => ({ label: x.name, act: () => actKeepingPicks({ type: 'set-red-herring', seat: x.id }) })),
					skip, grim] };
			}
			settleTold(step.kind, seat);
			const chose = need ? ` chose ${ui.picks.map(name).join(' and ')}` : '';
			const info = ui.draftInfo;
			const droisoned = G.isDroisoned(afterPicks(step.kind, seat, info), seat);
			if (info && (G.judgeInfo(afterPicks(step.kind, seat, info), seat, step.kind, info).truthful || droisoned || ui.draftOverride)) {
				const told = phone
					? { label: `Tell ${who.name}`, primary: true, act: () => wakePhone(step, phone, true) }
					: { label: 'Done: I told them', primary: true, act: () => void act({ type: 'tell', info, override: ui.draftOverride }) };
				return { text: `${role}${chose}. Tell them: ${infoText(info, step.kind)}.${phone ? '' : by}`, buttons: [told, { label: 'Change', act: () => openTelling(step.kind, seat, !!adviceFor(step.kind, seat).only, true) }, grim] };
			}
			const any = G.LEANS.some((l) => adviceFor(step.kind, seat).by[l].length), plan = plannedNow(step.kind, seat);
			return { text: `${role}${chose}. ${droisoned ? `${sickOf(afterPicks(step.kind, seat, info), seat)}: tell them anything.` : 'What do they learn?'}`, buttons: [
				...(plan ? [{ label: `As planned: ${infoText(plan, step.kind)}`, primary: true, act: () => { ui.draftInfo = plan; ui.draftOverride = false; render(); } }] : []),
				...(any ? [{ label: 'Suggest something', act: () => openTelling(step.kind, seat, false, true) }] : []),
				{ label: 'I\u2019ll decide', primary: !plan && !any, act: () => openTelling(step.kind, seat, true, true) },
				...(need ? [{ label: 'Change who', act: () => { ui.picks = []; ui.draftInfo = null; render(); } }] : []),
				grim] };
		}
		if (action === 'choose') {
			const spec = G.pickSpec(state, step.kind, step.seat);
			const chosen = held?.picks.length ? `${role} chose ${held.picks.map(name).join(' and ')}.` : '';
			const again: Extra[] = held && phone ? [{ label: `Wake ${who!.name} again`, act: () => wakePhone(step, phone, false) }] : [];
			// A wish: made on their phone, or chosen here.
			if (G.byHand(step.kind) === 'wizard') {
				const [id, ...rest] = (ui.charPick ?? '').split(':'), w = G.wishOf(id), to = w?.needs ? ui.picks.slice(-w.needs) : [], ready = !!w && to.length === w.needs && (w.id !== 'own' || !!rest.join(':').trim());
				return { text: w ? `${role} wishes: ${w.id === 'own' && rest.length ? rest.join(':') : w.text}${to.length ? ` ${to.map(name).join(', ')}.` : ''}` : `${role}: what do they wish for, if anything?${by}`, buttons: [
					...(ready ? [{ label: 'They wish for this', primary: true, act: () => void act({ type: 'choose', targets: [...to], character: ui.charPick! }) }] : []),
					...(!w ? [...G.WISHES, G.OWN_WISH].map((x): Extra => ({ label: x.name, act: () => { ui.charPick = x.id; if (x.id === 'own') return grim.act(); render(); } })) : !ready && w.needs ? pickFrom(w.needs) : !ready ? [{ label: 'Write it down', primary: true, act: grim.act }] : []),
					...(w ? [{ label: 'Another wish', act: () => { ui.charPick = null; ui.picks = []; render(); } }] : []),
					{ label: 'Not tonight', act: () => void act({ type: 'choose', none: true }) }, ...again, skip, grim] };
			}
			if (held && spec.character) {
				const c = ui.charPick, to = held.picks;
				if (c) return { text: `${chosen} And the ${charName(c)}.`, buttons: [{ label: `Confirm: ${[...to.map(name), charName(c)].join(', ')}`, primary: true, act: () => void act({ type: 'choose', targets: [...to], character: c }) },
					{ label: 'Another character', act: () => { ui.which = step.id; grim.act(); } }, skip] };
				return { text: `${chosen || `${role} has read their pages.`} Now ask them which character.`, buttons: [{ label: 'Which character?', primary: true, act: () => { ui.picks = [...held.picks]; ui.which = step.id; grim.act(); } }, ...again, skip] };
			}
			if (spec.count && !spec.character) {
				const ready = spec.upTo ? ui.picks.length > 0 : ui.picks.length === spec.count;
				if (spec.onlySelf && step.kind === 'lil-monsta') return { text: `${role}: do they take Lil\u2019 Monsta?${by}`, buttons: [{ label: 'They take it', act: () => void act({ type: 'choose', targets: [who!.id] }) }, ...(spec.noneAllowed ? [{ label: 'Leave it to another', act: () => void act({ type: 'choose', none: true }) }] : []), ...again, skip, grim] };
				if (spec.onlySelf) { const life = step.kind === G.LIFE; return { text: `${role}: ${life ? 'do they live, or die?' : 'drunk until dusk (votes are open), or sober (votes are secret)?'}${by}`, buttons: [{ label: life ? 'Live' : 'Drunk', act: () => void act({ type: 'choose', targets: [who!.id] }) }, { label: life ? 'Die' : 'Sober', act: () => void act({ type: 'choose', none: true }) }, ...again, skip, grim] }; }
				const ask = ['gossip', 'yaggababble', 'legion', 'atheist', 'monsta-kill'].includes(step.kind) ? 'who dies?' : step.kind.startsWith(G.HAND) ? 'the ability is yours. Whom do you choose?' : step.kind === 'barber' ? `which two does the Demon (${demonNames()}) swap?` : step.kind === 'sweetheart' ? 'who is drunk now? You choose.' : 'whom do they choose?';
				return { text: chosen || `${role}: ${ask} ${ready ? ui.picks.map(name).join(', ') : `(${ui.picks.length} of ${spec.count})`}${step.kind === 'gossip' ? '' : by}`, buttons: [
					...(ready ? [{ label: `Confirm: ${ui.picks.map(name).join(', ')}`, primary: true, act: () => void act({ type: 'choose', targets: [...ui.picks] }) }] : []),
					...pickFrom(spec.count),
					...(spec.noneAllowed ? [{ label: 'No one', act: () => void act({ type: 'choose', none: true }) }] : []),
					...again, skip, grim] };
			}
		}
		if (who && step.kind === 'amnesiac-hand') {
			const own = G.riddleOf(state, who.id), open = () => { ui.visit = newVisit(who.id); grim.act(); };
			return own ? { text: `${who.name}\u2019s ability is yours to run: ${own.text}`, buttons: [{ label: 'Done', primary: true, act: () => void act({ type: 'acknowledge' }) }, { label: 'Their ability', act: open }, skip, grim] }
				: { text: `${who.name}, the Amnesiac, has no ability yet: make one for them.`, buttons: [{ label: 'Give them an ability', primary: true, act: open }, skip, grim] };
		}
		if (who && action === 'acknowledge') {
			// What an evil player learns, to say to them.
			const { demon, minions } = evilTeam();
			const learns = G.poppies(state) ? step.kind === G.DEMON_INFO ? ` With the Poppy Grower they do not learn their Minions. Not in play: ${state.bluffs.map(charName).join(', ')}.` : '' : step.kind === G.MINION_INFO ? state.monsta ? ' The Demon is Lil\u2019 Monsta: the Minions choose who minds it.' : ` Their Demon: ${demon.map((d) => d.name).join(', ')}.`
				: step.kind === G.DEMON_INFO ? ` Their Minions: ${minions.map((m) => m.name).join(', ')}. Not in play: ${state.bluffs.map(charName).join(', ')}.` : '';
			return { text: `${role}.${learns}${by}`, buttons: [{ label: 'Done', primary: true, act: () => void act({ type: 'acknowledge' }) }, skip, grim] };
		}
		return { text: `Next: ${role}. This one is run in the grimoire.`, buttons: [{ label: 'Open the grimoire', primary: true, act: grim.act }, skip] };
	}
	if (p.kind === 'over') return { text: `${p.winner === 'good' ? 'Good' : 'Evil'} wins. ${p.reason}`, buttons: [{ label: 'New game', primary: true, act: () => { newGame(); openDrawer('actions'); } }, grim] };
	if (p.kind !== 'day') return null;
	const f = flow(), day = state.day!, nom = openNomination();
	if (nom && f.speech?.stage === 'accusation') return { text: `${name(nom.nominator)} accuses ${name(nom.nominee)}.`, buttons: [{ label: 'On to the defence', primary: true, act: toDefence }, { label: 'Withdraw', act: undo }] };
	if (nom && f.speech?.stage === 'defence') return { text: `${name(nom.nominee)} defends.`, buttons: [{ label: 'Begin the vote', primary: true, act: startVote }] };
	if (nom && f.vote) {
		// Counting round the circle, from the bar, while the clock hand moves round the cross.
		const v = f.vote;
		const needed = G.votesNeeded(state);
		const tally = `${v.hands.length} for ${name(nom.nominee)}; ${needed} needed${day.highest ? `, more than ${day.highest}` : ''}.`;
		if (v.index >= v.order.length) return { text: `The count: ${tally}`, buttons: [{ label: 'Record the vote', primary: true, act: recordVote }, { label: 'Reset the vote', act: resetVote }, { label: 'Full count', act: () => { ui.voteSmall = false; ui.voteBig = true; render(); } }] };
		const id = v.order[v.index];
		const hand = phoneHand(id);
		const now = hand === null ? '' : hand ? ' (hand UP on their phone)' : ' (hand down on their phone)';
		return { text: `Counting ${name(id)}${now}${state.seats[id].alive || G.voudonVoting(state) ? '' : ', a ghost vote'}. ${tally}`, buttons: [
			...(sweeping() ? [] : [{ label: 'Hand up', primary: hand === true, act: () => answerVote(true) }, { label: 'No hand', primary: hand === false, act: () => answerVote(false) }]),
			...(link ? [{ label: clockWord(), act: toggleSweep }] : []),
			...(begunVote() ? [{ label: 'Reset the vote', act: resetVote }] : []),
			{ label: 'Full count', act: () => { ui.voteSmall = false; ui.voteBig = true; render(); } }] };
	}
	// The bell calls the town to the round table in the great hall; nominations open once they are seated.
	if (day.stage === 'discussion') {
		const bell: Extra = { label: 'Ring the bell', act: callBack };
		return { text: ui.bellRung === state.day?.n ? 'Bell rung: all walk to the great hall.' : 'Discussion.',buttons: [...(ui.bellRung === state.day?.n ? [] : [bell]), ...(ui.bellCall ? [{ label: 'Dismiss the bell', act: bellOff }] : []), { label: 'Open nominations', primary: true, act: openNominations }, grim] };
	}
	const ask = validAsks()[0];
	if (ask) return { text: `${name(ask.by)} nominates ${name(ask.nominee)}.`, buttons: [{ label: 'Accept', primary: true, act: () => acceptNomination(ask) }, { label: 'Not now', act: () => declineNomination(ask) }] };
	const block = day.executed !== null ? `${name(day.executed)} was executed.` : day.block !== null ? `On the block: ${name(day.block)} (${day.highest}).` : 'Nobody is on the block.';
	const again = state.seats.find((x) => G.butcherMay(state, x.id)), bishop = G.bishopRules(state) && day.executed === null;
	return { text: `${block} ${again ? `${again.name}, the Butcher, may nominate once more.` : bishop ? 'With the Bishop, only you nominate: open the grimoire for it.' : 'Nominations are open.'}`, buttons: [{ label: day.executed !== null ? 'On to the night' : 'End the day', act: () => void act({ type: 'end-day' }) }, grim] };
}
let linkStatus: LinkStatus = 'closed';
let linkDetail = '';
/** Connected phones: connection id -> the phone's lasting id. */
const phones = new Map<string, string>();
/** What each phone was last sent, so unchanged news is not resent. */
const lastSent = new Map<string, string>();
/** The script sheet and the log last sent to each phone. */
const sheetSent = new Map<string, string>(), logSent = new Map<string, string>();

const claims = () => saved.net?.claims ?? {};
const seatOfClient = (clientId: string): SeatId | null => claims()[clientId] ?? null;
/** The seat's connected phone: the latest to say hello, since a reloaded phone's old line can look open for a while. */
function peerOfSeat(seat: SeatId): string | null {
	let found: string | null = null;
	for (const [peer, client] of phones) if (seatOfClient(client) === seat && link?.peers.get(peer)?.open) found = peer;
	return found;
}
/** Who a phone is: its player's name and seat once seated, else the name it gave the lobby; and a short mark of the device. */
function whoPeer(peer: string): { name: string; seat: number | null; device: string } {
	const client = phones.get(peer) ?? '';
	const seat = client ? seatOfClient(client) : null;
	const inLobby = lobby().find((e) => e.client === client);
	return { name: seat !== null && state.seats[seat] ? state.seats[seat].name : inLobby?.name ?? '?', seat, device: client.slice(0, 8) };
}
/** What is sent a player that the record keeps: what they are woken to see, what is announced, their character. */
const RECORDED_OUT = new Set(['wake', 'sleep', 'announce']);
const lastOut = new Map<string, string>();
function recordOut(peer: string, msg: HostMsg) {
	if (RECORDED_OUT.has(msg.t)) rec.add('out', { to: whoPeer(peer), msg });
	else if (msg.t === 'card') {
		// (sent again whenever anything changes: written only when it is different)
		const now = JSON.stringify(msg);
		if (lastOut.get(peer + msg.t) === now) return;
		lastOut.set(peer + msg.t, now);
		rec.add('out', { to: whoPeer(peer), msg });
	}
}
function sendTo(peer: string, msg: HostMsg): boolean {
	recordOut(peer, msg);
	return link?.send(peer, msg) ?? false;
}
function toPlayers(msg: HostMsg) {
	for (const [peer, client] of phones) if (seatOfClient(client) !== null) sendTo(peer, msg);
}

const lobby = () => saved.net?.lobby ?? [];

/** Someone in the room gave their name: they join the lobby (or are renamed), in the order they came. */
function joinLobby(client: string, raw: string) {
	const name = raw.trim().slice(0, 14);
	if (!saved.net || !name) return;
	const list = (saved.net.lobby ??= []);
	const mine = list.find((e) => e.client === client);
	if (mine) { if (mine.name !== name) rec.add('lobby', { ev: 'rename', who: name, was: mine.name, device: client.slice(0, 8) });mine.name = name; }
	else if (!list.some((e) => e.name.toLowerCase() === name.toLowerCase())) { list.push({ client, name }); rec.add('lobby', { ev: 'join', who: name, device: client.slice(0, 8), order: list.map((e) => e.name) }); }
	if (!saved.net.practice && !isBot(name)) keepName(namesStore, name);
	if (realNet()) { came(hall, client, name, Date.now()); keepHall(); }
	// The game is already set: the seat with their name, if it is free, is theirs.
	if (state.seats.length && claims()[client] === undefined) {
		const seat = state.order.find((id) => state.seats[id].name.toLowerCase() === name.toLowerCase());
		if (seat !== undefined && !Object.values(claims()).includes(seat)) saved.net.claims[client] = seat;
	}
	save();
	for (const p of phones.keys()) if (p !== [...phones.entries()].find(([, c]) => c === client)?.[0]) welcome(p);
	render();
}

/** Take someone out of the lobby (they left, or joined by mistake). */
function dropFromLobby(client: string) {
	if (!saved.net?.lobby) return;
	rec.add('lobby', { ev: 'drop', who: saved.net.lobby.find((e) => e.client === client)?.name ?? '?', device: client.slice(0, 8) });
	saved.net.lobby = saved.net.lobby.filter((e) => e.client !== client);
	gone(hall, client); keepHall();
	save();
	for (const p of phones.keys()) welcome(p);
	render();
}

/** The lobby's new order round the circle. */
function setLobby(next: ReturnType<typeof lobby>) {
	if (!saved.net) return;
	rec.add('lobby', { ev: 'reorder', order: next.map((e) => e.name) });
	saved.net.lobby = next;
	save();
	for (const p of phones.keys()) welcome(p);
	render();
}

/** What every mode says of the record, on the page where the players are named: the game is written down. */
const recordingNote = (): Row[] => (rec.on && !saved.net?.solo ? prose('This game is being recorded for the group: abilities, choices, votes and deaths (Settings, Sound and recording).', 'dim') : []);

/** Phones that have been told the game is recorded, this game. */
const told = new Set<string>();
const RECORDING_NOTICE = 'This game is being recorded for the group: abilities, choices, votes and deaths. Not voices, cameras or where you walk.';

/** What those in the lobby wear, in the order they are named to it: by their seats, once there are any. */
const lobbyLooks = () => state.seats.length ? state.order.map((id) => outfits.get(Object.entries(claims()).find(([, s]) => s === id)?.[0] ?? '') ?? null) : lobby().map((e) => outfits.get(e.client) ?? null);
function welcome(peer: string) {
	const client = phones.get(peer)!;
	const order = state.seats.length ? state.order.map((id) => state.seats[id].name) : lobby().map((e) => e.name);
	const mine = state.seats.length ? (seatOfClient(client) === null ? null : state.order.indexOf(seatOfClient(client)!)) : lobby().findIndex((e) => e.client === client);
	// (a phone with no seat in the game being played waits in the lobby, with the others who do)
	if (state.seats.length && seatOfClient(client) === null) {
		const names = [...new Set([...phones].filter(([q]) => inHall(q)).map(([, c]) => lobby().find((e) => e.client === c)?.name ?? '').filter(Boolean))], at = names.indexOf(lobby().find((e) => e.client === client)?.name ?? '');
		sendTo(peer, { t: 'lobby', names, you: at < 0 ? null : at, peers: hallPeers(), going: !between(), looks: names.map((n) => outfits.get(lobby().find((e) => e.name === n)?.client ?? '') ?? null) });
	} else sendTo(peer, { t: 'lobby', names: order, you: mine === -1 ? null : mine, peers: hallPeers(), looks: lobbyLooks() });
	if (isReal(peer)) sendTo(peer, { t: 'words', words: inHall(peer) ? hall.words : [] });
	const taken = new Set(Object.entries(claims()).filter(([c]) => c !== client).map(([, seat]) => seat));
	sendTo(peer, { t: 'welcome', room: link!.room, seats: state.order.map((id) => ({ id, name: state.seats[id].name, taken: taken.has(id) })), you: seatOfClient(client), ...(saved.net?.game ? { game: saved.net.game } : {}) });
	// Everyone is told, once, that the game is being written down.
	if (rec.on && !saved.net?.solo && !told.has(client)) { told.add(client); sendTo(peer, { t: 'note', text: RECORDING_NOTICE }); }
	lastSent.delete(peer);
	sheetSent.delete(peer);
	logSent.delete(peer);
	tellerSaid.delete(peer);
	updatePhones();
	sayTalk(peer);
}

/** The clock the room is watching, if any, for the phones' own countdown. */
/** Which of the day's clocks the room is watching. */
function roomClockKey(): 'day' | 'nom' | 'speech' | null {
	if (state.phase.kind !== 'day') return null;
	return openNomination() && flow().speech ? 'speech' : state.day!.stage === 'discussion' ? 'day' : 'nom';
}
const CLOCK_LABEL = { day: 'Talk', nom: 'Nominate', speech: 'Speak' };

/** The village's clock: the room's, started or paused by a tap (the Storyteller's). */
const villageClock = {
	get() {
		const key = roomClockKey();
		const t = key ? timerOf(key) : null;
		if (!key || !t) return null;
		return { left: T.remaining(t, Date.now()), total: t.durationMs, running: T.running(t), label: CLOCK_LABEL[key] };
	},
	toggle() {
		const key = roomClockKey();
		const t = key ? timerOf(key) : null;
		if (key && t) setTimer(key, T.toggle(t, Date.now()));
	}
};

function roomClock(): ClockView | null {
	if (state.phase.kind !== 'day') return null;
	const f = flow();
	const key = openNomination() && f.speech ? 'speech' : state.day!.stage === 'discussion' ? 'day' : 'nom';
	const t = timerOf(key);
	if (!t) return null;
	const now = Date.now();
	return { label: key, remainingMs: T.remaining(t, now), running: T.running(t), sentAt: now, totalMs: t.durationMs };
}

let talkersWere = '';
/** Send every phone the circle, the clock and its own card, when they change. */
let heardLast: V.PublicView | null = null, heardVote: VoteView | null = null;
function updatePhones() {
	const view = V.publicView(state);
	mainPhone(); heardFromSeat(!!own);
	// (with a seat of one's own, it is that seat's page that is heard)
	if (!own) heardView(heardLast?.order.length === view.order.length ? heardLast : null, view);
	heardLast = view;
	if (!link) return;
	const clock = roomClock();
	const vote = voteView(), hush = !!view.hush;
	if (!own && vote && vote.nominee !== heardVote?.nominee) hearing('nominate'); else if (!own && vote?.voting && heardVote?.voting && vote.at !== heardVote.at) hearing('tick');
	heardVote = vote;
	// A game beginning or ending changes who is in the lobby: everyone in it is told whom they can talk with now.
	const talkers = `${between()} ${hallPeers().join()}`;
	if (talkers !== talkersWere) { talkersWere = talkers; for (const peer of phones.keys()) if (isReal(peer)) welcome(peer); }
	for (const [peer, client] of phones) {
		const seat = seatOfClient(client);
		if (seat === null) continue;
		// The script's sheet when it changes; this player's own log when it grows (or is turned on or off).
		if (sheetSent.get(peer) !== state.scriptId) { sheetSent.set(peer, state.scriptId); sendTo(peer, { t: 'script', chars: V.scriptSheet(state) }); }
		const log = saved.settings.infoLog || telling() ? saved.log?.[seat] ?? [] : null;
		const logKey = JSON.stringify(log);
		if (logSent.get(peer) !== logKey) { logSent.set(peer, logKey); sendTo(peer, { t: 'log', entries: log }); }
		const card = state.seats[seat] ? V.cardFor(state, seat) : null;
		const mine = voteFor(vote, seat, hush, !state.seats[seat]?.alive && !state.seats[seat]?.ghostVote);
		const news = JSON.stringify({ view, clock: clock && { ...clock, sentAt: 0, remainingMs: Math.round(clock.remainingMs / 1000) }, card, vote: mine });
		if (lastSent.get(peer) === news) continue;
		lastSent.set(peer, news);
		sendTo(peer, { t: 'public', view, clock });
		sendTo(peer, { t: 'card', card });
		sendTo(peer, { t: 'vote', vote: mine });
	}
}

function recordIn(peer: string, msg: PlayerMsg) {
	// Only what a player does in the game: not the village (walking, voices, cameras), nor which page of a wake they are on.
	if (msg.t === 'village' || msg.t === 'turn' || msg.t === 'words') return;
	const from = whoPeer(peer);
	// (a phone's first words come before the lobby knows its name)
	if (msg.t === 'hello') return; // (a phone connecting is not a thing the game does: who joins is written as the lobby)
	// A notebook is sent whole each time it changes: the record keeps it every so often (and the last, in the summary).
	if (msg.t === 'notes') return rec.sparsely('notes:' + from.device, 'in', { from, msg });
	rec.add('in', { from, msg });
}

function fromPhone(peer: string, msg: PlayerMsg) {
	if (msg.t === 'hello') phones.set(peer, msg.clientId);
	recordIn(peer, msg);
	if (telling() && tellerHears(peer, msg)) return;
	switch (msg.t) {
		case 'words': {
			const client = phones.get(peer) ?? '';
			if (inHall(peer)) hallWord(lobby().find((e) => e.client === client)?.name ?? whoPeer(peer).name, peer, msg.text);
			break;
		}
		case 'look': wears(phones.get(peer) ?? '', msg.look); if (between()) { for (const p of phones.keys()) welcome(p); render(); } break;
		case 'bye': {
			// (in a game their seat is kept for them, should they think better of it)
			const client = phones.get(peer);
			if (client && !state.seats.length) dropFromLobby(client); else if (client) { gone(hall, client); keepHall(); }
			break;
		}
		case 'hello': {
			phones.set(peer, msg.clientId); wears(msg.clientId, msg.look);
			if (msg.name) joinLobby(msg.clientId, msg.name);
			welcome(peer);
			// Back mid-wake (the phone reloaded or lost signal): their pages again.
			const step = state.phase.kind === 'night' ? G.nextStep(state) : null;
			if (step && ui.remote && ui.remote.seat === step.seat && seatOfClient(msg.clientId) === step.seat && ui.remote.wakeId === wakeIdOf(step)) {
				sendTo(peer, { t: 'wake', wake: ui.remote.wake, send: ui.remote.send });
			} else if (ui.shown && ui.shown.seat === seatOfClient(msg.clientId) && msg.wake !== ui.shown.wakeId) {
				// Back without the pages (it reloaded after choosing, or closed them as the line dropped).
				pagesClosed();
			}
			break;
		}
		case 'claim': {
			const client = phones.get(peer);
			if (!client || !saved.net) return;
			const holder = Object.entries(saved.net.claims).find(([c, seat]) => seat === msg.seat && c !== client);
			if (holder) return sendTo(peer, { t: 'denied', reason: `${name(msg.seat)} is already taken. Ask the Storyteller to free it.` });
			saved.net.claims[client] = msg.seat;
			rec.add('lobby', { ev: 'claim', who: name(msg.seat), seat: msg.seat, device: client.slice(0, 8) });
			save();
			for (const p of phones.keys()) welcome(p);
			break;
		}
		case 'leave-seat': {
			const client = phones.get(peer);
			if (client) rec.add('lobby', { ev: 'release', who: whoPeer(peer).name, device: client.slice(0, 8) });
			if (client && saved.net) delete saved.net.claims[client];
			save();
			for (const p of phones.keys()) welcome(p);
			break;
		}
		case 'answer': {
			const step = G.nextStep(state);
			// Only from the player holding the wake, only for the step it was sent for (not one come back to by Undo),
			// and only while their pages ask for a choice (not a second answer after ours has gone to them).
			if (!step || !ui.remote || ui.remote.wakeId !== msg.wakeId || wakeIdOf(step) !== msg.wakeId || seatOfPeer(peer) !== ui.remote.seat || !ui.remote.wake.pick) return;
			hold(step, msg.picks);
			if (G.stepAction(step.kind) === 'choose') {
				ui.remote = null;
				if (G.pickSpec(state, step.kind, step.seat).character || (step.kind === 'wizard' && msg.character)) { ui.picks = [...msg.picks]; ui.charPick = msg.character ?? bots?.spoken(step.seat!) ?? ui.charPick; return render(); }
				act(msg.picks.length ? { type: 'choose', targets: [...msg.picks] } : { type: 'choose', none: true });
				return;
			}
			// The Fortune Teller or Ravenkeeper has chosen: now the Storyteller answers.
			ui.picks = [...msg.picks];
			ui.draftInfo = null;
			ui.remote = null;
			ui.message = `${name(step.seat!)} chose ${msg.picks.map(name).join(' and ')}. Choose the answer, then send it.`;
			break;
		}
		case 'village':
			village?.fromPhone(peer, msg.m);
			return;
		case 'nominate': {
			const by = seatOfPeer(peer);
			if (by === null) return;
			const why = nominationProblem(by, msg.nominee);
			if (why) return sendTo(peer, { t: 'note', text: why });
			if (!nomAsks.some((a) => a.by === by)) nomAsks.push({ by, nominee: msg.nominee });
			sendTo(peer, { t: 'note', text: 'Sent. The Storyteller will call it.' });
			village?.toast(`${name(by)} nominates ${name(msg.nominee)}`);
			break;
		}
		case 'notes': {
			const by = seatOfPeer(peer);
			if (by === null || !state.seats[by]) return;
			const book = NB.cleanNotebook(msg.notes, state.order, by, V.scriptSheet(state).map((c) => c.name));
			const books = (saved.notebooks ??= {});
			books[by] = NB.recordNotebook(books[by], book, notebookCtx());
			save();
			break;
		}
		case 'chat': {
			const by = seatOfPeer(peer);
			if (by === null || !state.seats[by]) return;
			const about = typeof msg.about === 'number' && msg.about !== by && state.seats[msg.about] ? msg.about : null;
			// One open request per player: asking again only updates whom it is about.
			chatAsks = [...chatAsks.filter((a) => a.by !== by), { by, about }];
			const books = (saved.notebooks ??= {});
			books[by] = NB.recordChat(books[by], about, { ...notebookCtx(), valid: about !== null });
			save();
			sendTo(peer, { t: 'note', text: 'The Storyteller knows you would like a word.' });
			village?.toast(`${name(by)} would like a word with you`);
			break;
		}
		case 'tap': {
			const by = seatOfPeer(peer);
			if (by === null || !bots || practising()) return;
			const say = cleanTap(msg.say, state.order, V.scriptSheet(state)), to = msg.to === null ? null : bots.bySeat(msg.to)?.mind.me;
			if (say && to !== undefined) bots.tap(by, to, say);
			return;
		}
		case 'hand': {
			const s = seatOfPeer(peer);
			if (s === null || !openNomination()) return;
			voteView();
			if (msg.up) phoneHands.add(s);
			else phoneHands.delete(s);
			break;
		}
		case 'turn': {
			if (!ui.shown) return;
			const next = SV.turned(ui.shown, seatOfPeer(peer), msg);
			if (next === ui.shown) return;
			ui.shown = next;
			// (nothing on the screen changes unless the Storyteller is looking)
			if (!ui.watching && villageGame()) return;
			break;
		}
		case 'done': {
			// The pages looked at are closed, whether or not the night was waiting on them.
			const closed = !!ui.shown && msg.wakeId === ui.shown.wakeId && seatOfPeer(peer) === ui.shown.seat;
			if (closed) pagesClosed();
			const step = G.nextStep(state);
			if (!step || !ui.remote || ui.remote.wakeId !== msg.wakeId || wakeIdOf(step) !== msg.wakeId || seatOfPeer(peer) !== ui.remote.seat) {
				if (closed) break;
				return;
			}
			const action = G.stepAction(step.kind), may = ui.remote.wake.pick;
			ui.remote = null;
			// (the pages were closed from the choice itself: nobody, tonight)
			if (may?.optional && !may.characters && action !== 'acknowledge') return void act(chooseNobody(action));
			// (a choice told to the Storyteller aloud: the Philosopher's, say)
			if (action === 'choose') hold(step, []);
			if (action === 'acknowledge') return void act({ type: 'acknowledge' });
			if (action === 'tell' && ui.draftInfo) return void act({ type: 'tell', info: ui.draftInfo, override: ui.draftOverride });
			break;
		}
	}
	render();
}

/** When, in the game's own words, and how far the event log has got: the stamp on a notebook entry. */
function notebookCtx() {
	const p = state.phase;
	return { at: saved.events.length, when: p.kind === 'night' ? `Night ${p.n}` : p.kind === 'day' ? `Day ${p.n}` : p.kind === 'over' ? 'after the game' : 'before the game', nameOf: name };
}

/** Tries at taking back our own code after a reload, while the broker still holds the old one. */
let reclaimTries = 0;

function startHosting(room = saved.net?.room ?? hall.code) {
	shutDoor();
	if (!saved.net || saved.net.room !== room) saved.net = { room, claims: saved.net?.claims ?? {}, village: saved.net?.village };
	save();
	link?.close();
	if (saved.net.practice) return startPractice(saved.net.practice);
	const mine = () => !!link && link.real === me;
	const me: HostLink = saved.net.solo ? nowhere(room) : hostRoom(room, {
		message: (peer, msg) => { if (mine()) fromPhone(peer, msg); },
		joined: () => { if (mine()) render(); },
		left: (peer) => { if (!mine()) return; phones.delete(peer); lastSent.delete(peer); render(); },
		status: (st, detail) => {
			if (!mine()) return;
			linkStatus = st;
			linkDetail = detail ?? '';
			// Our code is still held (this phone reloaded and the broker has not let go yet):
			// keep asking for it for a while, so the players' phones find us again; then take a fresh one.
			if (st === 'error' && detail === 'unavailable-id') {
				link?.close();
				// (never a new code: the friends in the lobby would be left in the old one)
				const long = reclaimTries++ > 12;
				linkStatus = long ? 'error' : 'connecting'; linkDetail = long ? 'This lobby is open in another tab or window. Close it there, and it opens here.' : '';
				setTimeout(() => { if (saved.net?.room === room) startHosting(room); }, long ? 5000 : 2500);
				render();
				return;
			}
			if (st === 'open') reclaimTries = 0;
			render();
		}
	});
	link = withCompany(me, () => [practising() ? null : bots?.link ?? null, own?.link ?? null]);
	linkStatus = saved.net.solo ? 'open' : 'connecting';
	joinCompany();
	if (telling() && state.seats.length) takeOwnSeat();
	if (saved.net?.village) villageOn();
	render();
}

// ---- the practice table ---------------------------------------------------------------------------

/** The made-up players' phones, while a practice game is going (src/bots/table.ts). */
let bots: Table | null = null;
let practiceClock: ReturnType<typeof setInterval> | null = null;
const practiceCtx = (): P.Ctx => ({ state: () => state, table: () => bots, view: ui.practice, act, name, charName, prose, render, voices: voices(), village: villageGame(), real: !practising() });
/** Everyone at the table is made up: a game to learn on. */
const practising = () => !!bots && !!saved.net?.practice;

/** Their voices, made when first wanted; what is read out is kept for the next table. */
let speaker: Speaker | null = null;
/** How they are heard: as was chosen, or (nothing chosen) aloud to somebody playing alone in the village, and read otherwise. */
function settleHearing(alone = !!saved.net?.solo && !!saved.net.village) {
	const h = heard();
	ui.practice.hear = h.hear ?? (alone ? 'all' : 'none'); ui.practice.accents = h.accents; ui.practice.natural = h.natural ?? (h.hear !== undefined && deskbound());
}
settleHearing();
heardChanged(() => { const was = ui.practice.hear; settleHearing(); if (!bots || was === ui.practice.hear) return; if (ui.practice.hear === 'none') speaker?.hush(); else { theSpeaker().prime(); seatVoices(); } if (own) drawOwn(); });
const theSpeaker = () => {
	if (!speaker) { speaker = new Speaker(); let drawn = 0; speaker.changed = () => { const s = speaker!.natural; if (s.state !== 'loading' || Date.now() - drawn > 700) { drawn = Date.now(); if (own) drawOwn(); else render(); } }; }
	if (ui.practice.natural && ui.practice.hear !== 'none' && speaker.natural.state === 'off' && Natural.able) speaker.natural.load();
	return speaker;
};
const seatVoices = () => { if (bots) theSpeaker().company(bots.sitters.map((s) => s.mind.folk), ui.practice.accents); };
function voices(): P.Voices {
	const v = ui.practice, s = theSpeaker();
	return {
		able: s.able, hear: v.hear, accents: v.accents, natural: Natural.able ? { on: v.natural, state: s.natural.state, got: s.natural.got } : undefined,
		set: (o) => {
			Object.assign(v, o);
			if (o.natural === false) s.natural.stop();
			if (o.natural && s.natural.state === 'failed') s.natural.load();
			keepHeard({ hear: v.hear, accents: v.accents, natural: v.natural });
			theSpeaker();
			s.hush(); s.prime(); seatVoices(); render();
		},
		sample: (seat) => { const f = bots?.bySeat(seat)?.mind.folk; if (f) { s.hush(); s.say({ who: f.id, text: MANNER[f.id]?.ask ?? MANNER[f.id]?.hail ?? 'Good evening. Who are you?', tell: 0, loud: () => 1 }); } }
	};
}
// (a game taken up again has not been touched yet, and a browser says nothing until it is)
// (and it is their own seat's page, in its frame, that most of the touching is done on)
let primed = false;
const primeVoices = () => { if (primed || !bots || ui.practice.hear === 'none') return; primed = true; theSpeaker().prime(); };
for (const k of ['pointerup', 'keydown']) addEventListener(k, primeVoices, true);
addEventListener('pagehide', () => speaker?.hush());

/** Open the practice table in place of a room: the same messages, to phones that are not there. */
function startPractice(kept: TableSave) {
	phones.clear();
	lastSent.clear();
	runBots(kept);
	if (saved.net?.village) villageOn();
	render();
}

/** The made-up players take their phones: all there are (practice), or some among real ones (see withCompany). */
function runBots(kept: TableSave) {
	const t: Table = new Table(kept, (peer, msg) => { if (t === bots) fromPhone(peer, msg); });
	bots = t;
	settleHearing();
	const real = !saved.net?.practice;
	if (real) ui.practice.speed = 1;
	// (in practice their phones are the whole room, there before the first of them says hello)
	else { link = t.link; linkStatus = 'open'; }
	ui.practice.seen = Math.max(ui.practice.seen, kept.n);
	let stale = 0, keptAt = 0, shownN = kept.n, advised = '', advisedAt = 0;
	t.onChange = () => {
		stale ||= Date.now();
		// In the village: over the speaker's head, and read out when the town sits together.
		const solo = !!saved.net?.solo && villageGame();
		for (const u of kept.log.filter((x) => x.n > shownN)) {
			const s = t.bySeat(u.by), v = ui.practice;
			if (s && v.speed && v.speed <= 2 && (village ? v.hear !== 'none' : v.hear === 'all' || (v.hear === 'aloud' && (u.open || !u.to.length))) && (!real || u.open || solo)) {
				// In the village a voice carries only as far as anyone's would, whatever is said; sitting together for the
				// nominations, and at a word with the Storyteller, all of it is heard.
				const all = !village || (u.open ? state.day?.stage === 'nominations' : !u.to.length), loud = () => (all || !village ? 1 : village.near(s.peer, own ? OWN_PEER : undefined));
				if (loud() > 0.05) theSpeaker().say({ who: s.mind.m.folk, text: u.text, tell: real ? 0 : u.tell, loud, side: () => (village && !all ? village.side(s.peer, own ? OWN_PEER : undefined) : 0) });
			}
			if (village && real && state.phase.kind === 'day' && (u.open || u.to.length)) { const from = s?.peer ?? peerOfSeat(u.by); if (from) village.speak(from, u.text, u.open ? 'all' : 'near'); }
			if (!village || !s || own || state.phase.kind !== 'day') continue;
			village.say(s.peer, u.text, 1800 + u.text.length * 55);
			if (u.open && state.day?.stage === 'nominations') village.toast(`${name(u.by)}: ${u.text}`);
			else if (u.say.k === 'use') village.toast(`${name(u.by)}: ${u.text}`);
		}
		shownN = kept.n;
		if (real) sayTalk();
	};
	seatVoices();
	t.arrive();
	if (practiceClock) clearInterval(practiceClock);
	let last = Date.now();
	practiceClock = setInterval(() => {
		if (bots !== t) return;
		const now = Date.now(), pace = ui.practice.speed, waits = !!speaker?.busy && pace > 0 && pace <= 2 && state.phase.kind === 'day' && !flow().vote, dt = waits ? 0 : Math.min(500, now - last);
		last = now;
		if (speaker) { speaker.pace = pace; if (speaker.busy && (!pace || pace > 2)) speaker.hush(); else speaker.heed(); }
		// (in steps, so that at any pace they do what they would at the slowest)
		for (let left = dt * ui.practice.speed, k = 0; k === 0 || left > 0; k++, left -= 200) t.tick(Math.max(0, Math.min(200, left)));
		// The page that shows the talk is drawn again when there is more of it, and not under a finger.
		const talking = ui.tab === 'talk' || ui.drawer === 'talk';
		if (stale && now - stale > 700) { stale = 0; if (ui.page === 'app' && (talking || P.waitingFor(practiceCtx()))) render(); }
		// (a person tells the story, and cannot hear all of it: a secret word among the made-up players is noticed for them)
		if (!telling() && saved.net && state.secrets?.length && state.phase.kind === 'day' && !ui.decision && !ui.picks.length && ui.dayMode === 'none' && ((saved.net.ears ??= {}).heardTo ?? -1) !== t.save.log.at(-1)?.n) overhear(saved.net.ears);
		// The advice changes with the talk (it has died down, say): looked at now and then.
		if (now - advisedAt > 1500 && ui.practice.hint && ui.page === 'app' && state.phase.kind === 'day' && !(villageGame() && !ui.drawer)) {
			advisedAt = now;
			const says = P.advice(practiceCtx()).join();
			if (says !== advised) { advised = says; render(); }
		}
		if (now - keptAt > 5000 && state.seats.length) { keptAt = now; save(); }
	}, 100);
}

// ---- a bot tells the story --------------------------------------------------------------------------
//
// It works this very page: what it does is done as the Storyteller's own taps would do it, and written down the same.

const telling = () => (demoOnly ? null : saved.net?.teller ?? null);
let own: OwnSeat | null = null, ownMenu = false, ownSure = false;
let tellerTimer: ReturnType<typeof setInterval> | null = null, tellerAt = 0, wokenAt = 0, tellerFor = '', tellerStuck = 0, tellerSaw = 0, tellerKey = '', tellerKeyAt = 0;
/** What the player woken for this step has done on their pages (`null`: closed them). */
let tellerHeard: { step: string; picks: SeatId[] | null; character?: string; told?: boolean } | null = null;
const tellerReady = new Set<SeatId>(), tellerSaid = new Map<string, string>();
const playedByBot = (id: SeatId) => !!bots?.bySeat(id);
/** Real players with their pages open. */
const tellerPeople = () => state.order.filter((id) => !playedByBot(id) && peerOfSeat(id));

/** The owner's own seat (if they play), and the bar over everything. */
function takeOwnSeat() {
	const t = telling();
	if (!t || own || !link || !saved.net) return;
	const mySeat = state.order.find((id) => name(id) === t.who);
	if (mySeat !== undefined) saved.net.claims['own-' + link.room] = mySeat;
	const mine: OwnSeat = own = new OwnSeat(link.room, t.who, (m) => { if (own === mine) fromPhone(OWN_PEER, m); }, primeVoices);
	ownMenu = ownSure = false;
	if (tellerTimer) clearInterval(tellerTimer);
	tellerTimer = setInterval(() => { if (own === mine) { tellerTick(); drawOwn(); } }, 200);
	drawOwn();
}
/** The Storyteller is a person again: the grimoire is theirs. */
function endTelling() {
	own?.shut(); own = null;
	phones.delete(OWN_PEER);
	if (tellerTimer) clearInterval(tellerTimer);
	for (const [peer] of phones) sendTo(peer, { t: 'teller', ask: null, said: false, ready: 0, of: 0, slay: false });
	if (saved.net) { delete saved.net.teller; delete saved.net.claims['own-' + saved.net.room]; }
	ui.remote = null; ui.tab = 'grimoire';
	save();
	render();
}
function drawOwn() {
	const t = telling();
	if (!own || !t) return;
	const over = state.phase.kind === 'over', setup = state.phase.kind === 'setup', word = SCHEMES[t.scheme].name, when = state.phase.kind === 'night' ? `Night ${state.phase.n}` : state.phase.kind === 'day' ? `Day ${state.phase.n}` : over ? 'The game is over' : 'Before the game';
	const back = () => { ownMenu = !ownMenu; ownSure = false; drawOwn(); };
	const hv = ui.practice, nat = speaker?.natural.state, coming = hv.hear !== 'none' && hv.natural && nat === 'loading' ? ` \u00b7 natural voices ${Math.round(speaker!.natural.got * 100)}%` : '';
	const voiceIs = hv.hear === 'none' ? 'off' : hv.natural && Natural.able && nat !== 'failed' ? 'natural' : 'simple';
	const turnVoices = () => { const v = voices(); if (voiceIs === 'off') v.set({ hear: 'all', natural: Natural.able }); else if (voiceIs === 'natural') v.set({ natural: false }); else v.set({ hear: 'none' }); drawOwn(); };
	const pause = () => {
		t.paused = !t.paused;
		const key = roomClockKey(), c = key ? timerOf(key) : null;
		if (key && c) setTimer(key, t.paused ? T.pause(c, Date.now()) : T.start(c, Date.now()));
		if (t.paused) { stopSweep(); ui.practice.speed = 0; } else { ui.practice.speed = 1; tellerStuck = 0; }
		ownMenu = !t.paused ? false : ownMenu;
		save(); render(); drawOwn();
	};
	const missing = setup ? state.order.filter((id) => !peerOfSeat(id)).map(name) : [];
	own.draw({
		said: (t.paused ? 'Paused' : tellerFor || `${when} \u00b7 ${word} Storyteller`) + coming, open: ownMenu, menu: back,
		words: [{ text: `${when}. ${word} Storyteller`, big: true }, { text: setup ? (missing.length ? `The bot begins once everyone is here. Still to come: ${missing.join(', ')}. The code is ${saved.net!.room}.` : 'Everyone is here.') : tellerFor || (t.paused ? 'The game is paused for everyone.' : over && state.phase.kind === 'over' ? state.phase.reason : SCHEMES[t.scheme].about) }],
		buttons: [
			...(!over && !setup ? [{ label: t.paused ? 'Carry on' : 'Pause the game', act: pause, main: !!t.paused }] : []),
			...(saved.net!.solo && !over && !setup ? [{ label: saved.net!.village ? 'Play round a table instead' : 'Play in the village instead', act: () => { ownMenu = false; if (saved.net!.village) villageOff(); else villageOn(); drawOwn(); } }] : []),
			...(bots && !setup && theSpeaker().able ? [{ label: 'Voices: ' + voiceIs + (coming ? ', on their way' : ''), act: turnVoices }] : []),
			...(setup ? [{ label: 'Copy the invite', act: copyInvite }, { label: 'Back to the players', act: () => { own?.shut(); own = null; phones.delete(OWN_PEER); undo(); ui.setup = 'players'; ui.message = ''; render(); } }] : []),
			...(!setup ? [...(over && saved.net!.solo ? [{ label: 'Play again', act: () => { own?.shut(); own = null; newGame(); }, main: true }] : []), { label: over ? 'See the grimoire' : ownSure ? 'You will see everyone\u2019s character. Sure?' : 'Be the Storyteller myself', act: () => { if (over || ownSure) endTelling(); else { ownSure = true; drawOwn(); } }, main: over && !saved.net!.solo }] : []),
			{ label: 'Sounds and volume', act: () => { ownMenu = false; drawOwn(); own?.link.send(OWN_PEER, { t: 'sounds' }); } },
			{ label: 'The title page', act: () => { save(); go(''); } }
		]
	});
}

/** What a phone says that is for the bot. True: it has been dealt with. */
function tellerHears(peer: string, msg: PlayerMsg): boolean {
	const by = seatOfPeer(peer);
	if (msg.t === 'ready') { if (by !== null) { if (msg.yes) tellerReady.add(by); else tellerReady.delete(by); sayTeller(); } return true; }
	if (msg.t === 'slay') { if (by !== null && maySlay(by) && state.seats[msg.target]) shoot(by, msg.target); return true; }
	if (msg.t === 'goblin') { if (by !== null && mayGoblin(by)) act({ type: 'claim-goblin', by }); return true; }
	if (msg.t === 'damsel') { if (by !== null && mayGuess(by) && state.seats[msg.target] && act({ type: 'guess-damsel', by, target: msg.target })) tellerAt = Date.now() + 2500; return true; }
	if (msg.t === 'power') { if (by !== null && msg.use) tellerUses(by, msg.use); return true; }
	if (msg.t !== 'answer' && msg.t !== 'done') return false;
	if (msg.t === 'done' && ui.shown && msg.wakeId === ui.shown.wakeId && by === ui.shown.seat) pagesClosed();
	const step = state.phase.kind === 'night' ? G.nextStep(state) : null;
	if (!step || !ui.remote || ui.remote.wakeId !== msg.wakeId || wakeIdOf(step) !== msg.wakeId || by !== ui.remote.seat) return true;
	const t = telling()!, told = t.telling?.step === step.id && !ui.remote.wake.pick;
	if (msg.t === 'answer' && !ui.remote.wake.pick) return true;
	const before = tellerHeard?.step === step.id ? tellerHeard.picks : null;
	const named = msg.t === 'answer' && msg.character && G.several(msg.character).every((c) => ui.remote!.wake.pick?.characters?.includes(c)) ? msg.character : undefined;
	tellerHeard = { step: step.id, picks: msg.t === 'answer' ? [...msg.picks] : before, ...(named ? { character: named } : {}), told: msg.t === 'done' && (told || t.telling?.step === step.id) };
	ui.remote = null;
	tellerAt = Date.now() + 500;
	return true;
}
const maySlay = (id: SeatId) => state.phase.kind === 'day' && !openNomination() && !!state.seats[id]?.alive && script().characters.some((c) => c.id === 'slayer') && !telling()?.shot?.includes(id);
const onScript = (id: string) => script().characters.some((c) => c.id === id);
const mayGoblin = (id: SeatId) => { const nom = openNomination(); return !!nom && nom.nominee === id && !flow().vote && onScript('goblin') && !state.day?.goblins?.includes(id); };
const mayGuess = (id: SeatId) => state.phase.kind === 'day' && !openNomination() && onScript('damsel') && !state.spent.includes(`${id}:damsel-guess`);
/** Somebody says they are the Slayer, and shoots: true or not, everyone hears the same. */
function shoot(by: SeatId, target: SeatId) {
	const t = telling()!, cmd = botRule(state, { type: 'slay', by, target }, t.scheme, Math.random);
	(t.shot ??= []).push(by);
	if (!cmd) return;
	const lived = state.seats[target].alive;
	if (!act(cmd)) return;
	const died = lived && !state.seats[target].alive;
	if (!died) toPlayers({ t: 'announce', items: [{ title: 'A shot is fired', lines: [`${name(by)} claims to be the Slayer, and chooses ${name(target)}.`, 'Nothing happens.'] }] });
	tellerAt = Date.now() + 2500;
}

/** An ability used by day, theirs or pretended: everyone hears what is said aloud, and only they what they are told. */
function tellerUses(by: SeatId, use: PowerUse): boolean {
	const t = telling()!, out = useIt(state, by, use, (t.memo ??= {}), t.scheme, Math.random);
	if (!out) return false;
	const bot = playedByBot(by);
	if (!bot && out.says) { bots?.heardUse(by, { k: 'aside', text: out.says }); toPlayers({ t: 'announce', items: [{ title: `${name(by)} says`, lines: [`\u201c${out.says}\u201d`] }] }); }
	if (!bot && out.aloud) bots?.heardUse(by, { k: 'use', role: use.role, ...(use.who === undefined ? {} : { who: use.who }), ...(use.guesses ? { text: use.guesses.map((g) => `${g.player}:${g.character}`).join() } : use.is ? { text: KIND_WORDS[use.is] ?? 'the ' + charName(use.is) } : {}) });
	// (a bot's gossip is heard as it says it)
	if (out.aloud && !(bot && use.role === 'gossip')) toPlayers({ t: 'announce', items: [out.aloud] });
	for (const c of out.cmds) act(c);
	if (out.told) tellAlone(by, out.told);
	save(); tellerAt = Date.now() + 2500; lastTeller = 0;
	return true;
}
/** Told to one player, by day; and kept on their page. */
function tellAlone(to: SeatId, told: Told) {
	const t = telling()!, peer = peerOfSeat(to);
	if (peer) sendTo(peer, { t: 'told', told });
	((t.heard ??= {})[to] ??= []).push(`Day ${state.day?.n ?? 1}: ${told.lines.join(' ')}`);
}
/** Who has said they are what today, as far as it can hear: by taps, and what the bots say. */
const saidToday = () => (bots?.save.log ?? []).flatMap((u) => (u.day === state.day?.n && (u.say.k === 'claim' || u.say.k === 'counter' || u.say.k === 'use') ? [{ by: u.by, role: u.say.role }] : []));
const blamedToday = () => (bots?.save.log ?? []).flatMap((u) => (u.day === state.day?.n && (u.say.k === 'suspect' || u.say.k === 'accuse' || u.say.k === 'plan') ? [{ by: u.by, who: u.say.who }] : []));
/** Executes for madness, if it finds cause to. */
function tellerJudges(): boolean {
	const t = telling()!, who = broke(state, saidToday(), t.scheme, Math.random), cmd = who === null ? null : botRule(state, { type: 'madness', seat: who }, t.scheme, Math.random);
	return !!cmd && act(cmd);
}

/** What has been said at the table since it was last asked, by the made-up players and to them: a word or a phrase in it counts. */
function overhear(m: Memo) {
	for (const c of whispers(state, bots?.save.log ?? [], m, (id) => !playedByBot(id))) act(c);
}
/** Do this, or if it cannot be done, pass on; and if nothing can, say so and stop. */
function tellerDoes(cmd: Command) {
	const t = telling()!, done = botRule(state, cmd, t.scheme, Math.random);
	if (done && act(done)) { tellerStuck = 0; return; }
	ui.decision = ui.pending = null; ui.message = '';
	if (state.phase.kind === 'night' && G.nextStep(state) && act({ type: 'skip', reason: 'The bot could not rule on this' })) return;
	if (++tellerStuck > 4) { t.paused = true; tellerFor = 'The bot is stuck. Be the Storyteller to go on.'; save(); }
}

/** Told to each player: what the bot waits for them to say. */
function sayTeller() {
	const ask = tellerAsk(), people = tellerPeople(), ready = people.filter((id) => tellerReady.has(id)).length;
	for (const id of people) {
		const peer = peerOfSeat(id)!, m: HostMsg = { t: 'teller', ask, said: tellerReady.has(id), ready, of: people.length, slay: maySlay(id), ...(mayGoblin(id) ? { goblin: true } : {}), ...(mayGuess(id) ? { damsel: true } : {}), ...((p) => (p.length ? { powers: p } : {}))(powersOf(state, id, telling()!.memo ?? {})), ...(telling()!.heard?.[id] ? { heard: telling()!.heard![id] } : {}) }, now = JSON.stringify(m);
		if (tellerSaid.get(peer) !== now) { tellerSaid.set(peer, now); sendTo(peer, m); }
	}
}
function tellerAsk(): string | null {
	if (state.phase.kind !== 'day' || telling()?.paused) return null;
	const nom = openNomination(), f = flow();
	if (nom) return f.vote ? null : f.speech?.stage === 'accusation' ? 'On to the defence' : 'On to the vote';
	if (villageGame() && ui.bellRung === state.day!.n && state.day!.stage === 'discussion') return null;
	return state.day!.stage === 'discussion' ? 'Ready to nominate' : 'No more nominations';
}

const DEALING = 'Dealing the characters...';
/** Alone with the bots there is nobody to wait for: the clock turns until the first night, and no lobby is seen. (Never over the player's own screen, which shares what this page saved: a veil there would take the taps of whoever is woken first.) */
const dealing = () => !location.hash.startsWith('#seat=') && !!saved.net?.solo && !!telling() && !telling()!.paused && state.seats.length > 0 && state.phase.kind === 'setup' && ui.page === 'app';
function unveil() {
	const since = Date.now(), look = () => { if (dealing() && Date.now() - since < 10000) return void setTimeout(look, 60); setTimeout(loaded, 350); };
	if (dealing()) { waiting(DEALING); look(); } else loaded();
}

function tellerTick() {
	const t = telling(), now = Date.now(), r = Math.random;
	if (!t || t.paused || !state.seats.length || !link) return;
	if (state.phase.kind === 'setup') {
		tellerFor = '';
		if (state.order.some((id) => !peerOfSeat(id))) { tellerAt = now + 1200; return; }
		if (now < tellerAt) return;
		const me = saved.net?.solo ? state.order.find((id) => name(id) === t.who) : undefined, side = me === undefined ? undefined : t.side;
		const draw = (mine?: { seat: SeatId; side: P.Side }) => dealFor(script(), state.seats.length, t.scheme, Math.floor(r() * 1e9), mine);
		const deal = (side && draw({ seat: me!, side })) || draw();
		if (!deal) { tellerFor = 'This script is too small for the bot to deal.'; t.paused = true; return; }
		t.told = {}; t.shot = []; t.telling = null; t.memo = {}; t.heard = {}; delete t.dawn; delete t.judged;
		actAll([deal, { type: 'begin' }]);
		tellerAt = now + 4000;
		return;
	}
	const key = `${state.phase.kind} ${state.day?.stage} ${state.day?.nominations.length} ${flow().speech?.stage} ${G.nextStep(state)?.id}`;
	if (key !== tellerKey) { tellerKey = key; tellerKeyAt = now; tellerReady.clear(); }
	if (now - lastTeller > 400) { lastTeller = now; sayTeller(); }
	if (state.phase.kind === 'over' || now < tellerAt) return;
	if (state.phase.kind === 'night') return tellerNight(t, now, r);
	tellerFor = '';
	tellerDay(t, now);
}
let lastTeller = 0;
/** Between one and the next: long enough that nobody can tell by it who was woken, where there is anyone to tell. */
const nightPause = (r: () => number) => (saved.net?.solo ? 250 + r() * 500 : 900 + r() * 1400);

function tellerNight(t: Telling, now: number, r: () => number) {
	const step = G.nextStep(state);
	if (step && ui.remote) {
		const s = ui.remote.seat, gone = !peerOfSeat(s);
		if (playedByBot(s)) { if (now - wokenAt > (saved.net?.solo ? 500 : 2600)) { bots!.skip(); wokenAt = now; } }
		// (never who: it is night, and the bar is in full view)
		tellerFor = gone && now - wokenAt > 9000 ? 'Somebody\u2019s phone has gone. Waiting for it.' : '';
		return;
	}
	tellerFor = '';
	const h = step && tellerHeard?.step === step.id ? tellerHeard : null;
	if (step && h?.told && t.telling?.step === step.id) {
		const info = t.telling.info;
		((t.told ??= {})[step.seat!] ??= []).push(info);
		t.telling = null; tellerHeard = null;
		if (!act(botTells(state, info))) tellerDoes({ type: 'skip', reason: 'The bot could not tell them' });
		tellerAt = now + nightPause(r);
		return;
	}
	const next = turn(state, h ? h.picks : undefined, step?.seat != null ? t.told?.[step.seat] ?? [] : [], t.scheme, r, (k, seat) => playerPicks(k, state, seat), h?.character);
	if (next.do === 'act') { tellerDoes(next.cmd); tellerHeard = null; tellerAt = now + nightPause(r); return; }
	const phone = peerOfSeat(next.seat);
	if (!phone) { tellerFor = 'Somebody\u2019s phone has gone. Waiting for it.'; tellerAt = now + 1000; return; }
	ui.picks = h?.picks ? [...h.picks] : [];
	ui.draftInfo = next.info; ui.draftOverride = true;
	t.telling = next.info ? { step: step!.id, info: next.info } : null;
	wokenAt = now;
	wakePhone(step!, phone, !!next.info);
}

function tellerDay(t: Telling, now: number) {
	// One of the bots uses an ability aloud: the Slayer's shot, the Goblin's word, a guess at the Damsel.
	const log = bots?.save.log ?? [];
	overhear((t.memo ??= {}));
	for (const u of log) if (u.n > tellerSaw) { const old = !tellerSaw; tellerSaw = u.n; if (!old && u.open && u.say.k === 'use' && u.say.role === 'slayer' && u.say.who !== undefined && maySlay(u.by) && playedByBot(u.by)) return shoot(u.by, u.say.who);
		if (!old && u.open && u.say.k === 'use' && playedByBot(u.by)) {
			if (u.say.role === 'goblin' && mayGoblin(u.by)) return void act({ type: 'claim-goblin', by: u.by });
			if (u.say.role === 'damsel' && u.say.who !== undefined && mayGuess(u.by)) { if (act({ type: 'guess-damsel', by: u.by, target: u.say.who })) tellerAt = now + 2500; return; }
			const use = botUse(u.say);
			if (use && tellerUses(u.by, use)) return;
		}
	}
	// The morning: who has become somebody else, and who must be mad today.
	if (t.dawn !== state.day!.n) {
		t.dawn = state.day!.n;
		wakeUp(state, (t.memo ??= {}));
		for (const x of G.harpied(state)) tellAlone(x.mad, harpyWords(state, x));
		for (const x of madToday(state)) tellAlone(x.seat, madWords(state, x.as));
		save(); lastTeller = 0;
	}
	const f = flow(), nom = openNomination(), people = tellerPeople(), since = now - tellerKeyAt;
	// After the Boomdandy: half a minute to point, or less if everyone has.
	if (state.boom) {
		t.boom ??= now + 30000;
		tellerFor = 'Everyone points at somebody.';
		if (now >= t.boom) { delete t.boom; act(pointed(state, (t.memo ??= {}), t.scheme, Math.random)); tellerAt = now + 4000; save(); }
		return;
	}
	delete t.boom;
	const ready = people.length > 0 && people.every((id) => tellerReady.has(id)), out = (c: T.Timer | null | undefined) => !!c && T.remaining(c, now) <= 0;
	if (nom && f.vote) {
		if (f.vote.index >= f.vote.order.length) { if (since > 1000) { recordVote(); tellerAt = now + 2200; } }
		else if (!sweep) startSweep(LEG_MS);
		else if (sweep.waits) answerVote(false);
		return;
	}
	if (nom) {
		// (a bot has said its piece already; a person is given the time)
		const speaks = f.speech!.stage === 'accusation' ? nom.nominator : nom.nominee;
		if (!ready && !out(f.speech!.timer) && !(playedByBot(speaks) && since > 7000)) return;
		if (f.speech!.stage === 'accusation') toDefence(); else startVote();
		return;
	}
	// (before the nominations, and once more before the night)
	const judge = (at: number) => { if (t.judged === at || state.day!.executed !== null) return false; t.judged = at; return tellerJudges(); }, night = () => { const h = harpyDue(state, blamedToday(), t.scheme, Math.random); if (h && act(h)) { tellerAt = now + 3500; return; } const o = overdue(state, t.memo ?? {}, Math.random); if (o && tellerUses(o.by, o.use)) return; if (state.day?.block === null && judge(state.day.n + 0.5)) { tellerAt = now + 3500; return; } tellerDoes({ type: 'end-day' }); tellerAt = now + 5000; };
	if (state.day!.stage === 'discussion' && state.day!.executed !== null) return night();
	if (state.day!.stage === 'discussion') {
		if (villageGame() && ui.bellRung === state.day!.n) { if (judge(state.day!.n)) { tellerAt = now + 3500; return; } openNominations(); tellerAt = now + 800; return; }
		if (!ready && !out(f.dayTimer) && !(!people.length && bots?.settled)) return;
		// (in the town the bell goes first, and they are given the time to walk in)
		if (villageGame()) { ui.bellRung = state.day!.n; village!.phase('dusk'); ringBell('The bell: all walk to the great hall.', false, true); tellerAt = now + 14000; return; }
		if (judge(state.day!.n)) { tellerAt = now + 3500; return; }
		openNominations(); tellerAt = now + 800;
		return;
	}
	const ask = state.day!.executed === null ? validAsks()[0] : undefined;
	if (ask) { acceptNomination(ask); if (state.day?.nominations.at(-1)?.riot) nominateAgain(); tellerAt = now + 600; return; }
	// (ready or not, a moment for anyone who was about to speak)
	if (state.day!.executed !== null || out(f.nomTimer) || (ready && since > 5000) || (!people.length && bots?.settled)) {
		// (the riot does not stop for the clock: somebody is named for whoever does not)
		const on = riotDue(state, Math.random);
		if (on) { act(botRule(state, on, t.scheme, Math.random) ?? on); nominateAgain(); tellerAt = now + 2500; return; }
		// (a Bishop: somebody of the other side has to be nominated, and only the Storyteller nominates)
		const owed = G.bishopWants(state);
		if (owed.length) { act({ type: 'nominate', nominator: G.STORYTELLER, nominee: owed[Math.floor(Math.random() * owed.length)] }); tellerAt = now + 2500; return; }
		night();
	}
}

/** The chosen script as the bot deals it to so many: with others sitting in, where it cannot run enough of it. */
const botScriptId = (n: number): string => { const sc = chosenScript(), l = sc && onLoan(sc, n); return l?.lent.length ? l.script.id : chosenId(); };
/** What there is to say of that before it does: who sits in, and whom it leaves out. */
function botLimits(n: number): string {
	const sc = chosenScript() ?? G.getScript('trouble-brewing'), l = onLoan(sc, n);
	return [lending(l), limits(l?.script ?? sc)].filter(Boolean).join(' ');
}
/** On the players' page: who tells the story. */
function tellerChoice(names: string[]): Row[] {
	const net = saved.net;
	if (!net || net.practice || net.village) return [];
	const t = net.teller, people = names.filter((n) => !isBot(n)), limit = botLimits(names.length);
	const set = (x: Telling | undefined) => () => { if (x) net.teller = x; else delete net.teller; save(); render(); };
	if (t && t.who !== null && !people.includes(t.who)) t.who = null;
	return [rubric('Who tells the story?'), buttonBlock([btn('I do', set(undefined), { style: t ? 'quiet' : 'on' }), btn('A bot', set(t ?? { scheme: 'fair', who: people[0] ?? null }), { style: t ? 'on' : 'quiet' })]),
		...(!t ? [] : [...schemeRows(t.scheme, (scheme) => { t.scheme = scheme; save(); render(); }), ...prose('Which of you has this phone?', 'dim'), buttonBlock([...people.map((n) => btn(n, () => { t.who = n; save(); render(); }, { style: t.who === n ? 'on' as const : 'quiet' as const })), btn('None of us', () => { t.who = null; save(); render(); }, { style: t.who === null ? 'on' : 'quiet' })]),
			...prose('Everyone else needs a phone of their own.' + (limit ? ' ' + limit : ''), 'dim')]), endPanel()];
}
const schemeRows = (now: Scheme, pick: (s: Scheme) => void): Row[] => [...prose('How much it schemes:', 'dim'), buttonBlock(SCHEME_KEYS.map((k) => btn(SCHEMES[k].name, () => pick(k), { style: k === now ? 'on' : 'quiet' }))), ...prose(SCHEMES[now].about, 'dim')];
/** The seats are named, and the bot waits for their phones (the bar over the page says for whom). */
function tellerLobby(back: [string, () => void]): Row[] { return [navRow(...back), rubric('The bot is about to deal'), ...prose('It begins once everyone\u2019s phone is here.'), endPanel()]; }

// ---- made-up players among real ones ----------------------------------------------------------------

const isBot = (n: string) => !!saved.net?.company?.bots.some((b) => folkOf(b.mem.folk)?.name === n);
/** One more of them at the table being named; the names already there are left alone. */
function addBot(names: string[], id?: string): string | null {
	const net = saved.net;
	if (!net) return null;
	const who = folkOf(id ?? company(1, ui.botMix, Math.random, [], names)[0]);
	if (!who) return null;
	const kept = (net.company ??= gather(0, 'own', Date.now() % 1e6));
	kept.bots = [...kept.bots.filter((b) => b.mem.folk !== who.id), ...gather(1, kept.level, kept.seed, [who.id]).bots];
	save();
	return who.name;
}
/** The table is set with these names: those of them that are made up begin with nothing in mind. */
function seatCompanyAt(names: string[]) {
	const net = saved.net, was = net?.company;
	if (net?.teller && !was) setTimeout(joinCompany);
	if (!net || !was) return;
	const folk = was.bots.map((b) => b.mem.folk).filter((id) => names.includes(folkOf(id)?.name ?? ''));
	if (bots) for (const s of bots.sitters) { phones.delete(s.peer); delete net.claims[s.client]; }
	bots = null; speaker?.hush();
	net.company = folk.length ? gather(folk.length, was.level, Date.now() % 1e6, folk) : undefined;
	// (they find their seats by their names, once there are seats)
	setTimeout(joinCompany);
}
function joinCompany() {
	const net = saved.net;
	if (net?.company?.bots.length && !net.practice && state.seats.length && link) runBots(net.company);
	if (telling() && state.seats.length && link && !own) takeOwnSeat();
}
/** To each phone, who here is made up and what it has heard of them. */
function sayTalk(only?: string) {
	if (practising()) return;
	const made = bots?.sitters.map((s) => s.mind.me).filter((id) => id >= 0) ?? [];
	for (const [peer, client] of phones) {
		const seat = seatOfClient(client);
		if (seat === null || (only && peer !== only) || made.includes(seat)) continue;
		sendTo(peer, { t: 'talk', bots: made, lines: bots?.heardBy(seat) ?? [] });
	}
}
/** On the players' page: made-up players to fill the table. */
function botRows(names: string[], keep: (next: string[]) => void): Row[] {
	const net = saved.net, here = names.filter(isBot);
	if (!net || net.practice || net.village) return [];
	const folk = here.map((n) => CAST.find((c) => c.name === n)).filter((f) => !!f);
	return [rubric('Short of players?'), ...prose(here.length ? `${folk.map((f) => `${f.name} (${difficulty(f)})`).join(', ')}: made up, and how hard each is to play against out of 10. They vote, bluff and use their abilities, and players talk to them by tapping on their phones.` : 'A bot can take an empty seat. It votes, bluffs and uses its ability, and players talk to it by tapping on their phones.', 'dim'),
		...P.mixRows(ui.botMix, (m) => { ui.botMix = m; render(); }, prose),
		buttonBlock([btn(here.length ? 'Add another bot' : 'Add a bot', () => { const n = addBot(names); if (n) keep([...names, n]); }, { style: 'quiet', disabled: names.length >= 15 }), btn('Choose bots by name', () => { ui.casting = P.freshCasting(); render(); }, { style: 'quiet' })]), endPanel(),
		...(here.length ? P.voiceRows(voices(), false, prose, true) : [])];
}
const copyLooks = () => void copyText(looksText(), 'Copied. Paste it in a message.');
/** Choosing them by name, for a table of real people. */
function botsPage(names: string[], keep: (next: string[]) => void): Row[] {
	const picked = names.filter(isBot).map((n) => CAST.find((c) => c.name === n)?.id).filter((x): x is string => !!x), people = names.filter((n) => !isBot(n));
	return P.castPage({ copy: copyLooks, view: ui.casting!, picked, most: 15 - people.length, mayDrop: true, not: people, prose, render, back: 'The players', done: () => { ui.casting = null; render(); },
		set: (next) => {
			const gone = picked.filter((id) => !next.includes(id)).map((id) => folkOf(id)!.name), come = next.filter((id) => !picked.includes(id));
			for (const id of come) addBot(names, id);
			keep([...names.filter((n) => !gone.includes(n)), ...come.map((id) => folkOf(id)!.name)]);
		} });
}

const ownName = () => { try { return localStorage.getItem('grimoire.name') ?? ''; } catch { return ''; } };
/** Seat the made-up players and go to the grimoire (or the village) to deal. */
function seatPractice(set: P.Setting) {
	const folk = P.comers(set), kept = gather(folk.length, 'own', set.seed, folk), scriptId = set.play ? botScriptId(set.count) : chosenId();
	if (set.play) {
		// (nobody else is to come, so there is no room to open)
		try { localStorage.setItem('grimoire.name', set.name); } catch { /* fine */ }
		saved = { events: [], marks: [], settings: saved.settings, flow: freshFlow(saved.settings), net: { room: 'SOLO', solo: true, village: set.village, claims: {}, lobby: [], company: kept, teller: { scheme: set.scheme, who: set.name, side: set.side } } };
		state = G.replay([]);
		const names = folk.map((id) => folkOf(id)!.name);
		names.splice(Math.floor(Math.random() * (names.length + 1)), 0, set.name);
		if (!act({ type: 'create', names, scriptId })) return;
		save(); waiting(DEALING); go('#grimoire');
		return;
	}
	saved = { events: [], marks: [], settings: saved.settings, flow: freshFlow(saved.settings), net: { room: 'PRACTICE', claims: {}, village: set.village, lobby: kept.bots.map((b) => ({ client: b.client, name: folkOf(b.mem.folk)!.name })), practice: kept } };
	state = G.replay([]);
	if (!act({ type: 'create', names: lobby().map((e) => e.name), scriptId })) return;
	lobby().forEach((e, i) => { saved.net!.claims[e.client] = state.order[i]; });
	save();
	waiting();
	go(set.village ? '#host' : '#grimoire');
}

function practicePage(): Row[] {
	const set = ui.setting!;
	settleHearing(set.play && set.village);
	// (as many as the script is made for: another script may be made for fewer)
	const sc = chosenScript(), range = sc ? G.playerRange(sc) : [5, 15] as [number, number];
	if (set.count > range[1]) { set.count = range[1]; set.asked = set.asked.slice(0, set.count - (set.play ? 1 : 0)); }
	if (ui.customOpen) return customPage();
	if (ui.scriptsOpen) { const close = () => { ui.scriptsOpen = false; render(); }; return scriptPage(close, 'Back to practice', ['Practice', close]); }
	if (ui.casting) return P.castPage({ copy: copyLooks, view: ui.casting, picked: set.asked, most: set.count - (set.play ? 1 : 0), mayDrop: true, not: set.play ? [set.name] : [], prose, render, back: 'Practice', set: (next) => { set.asked = next; }, done: () => { ui.casting = null; render(); } });
	return [...pageHead('Practice'), ...messageRows(), ...P.settingPage({
		set, prose, render, script: chosenScript()?.name ?? 'Your script', scriptId: ui.scriptId,
		cast: () => { ui.casting = P.freshCasting(); render(); }, limits: botLimits(set.count), range,
		schemes: schemeRows(set.scheme, (x) => { set.scheme = x; render(); }),
		choose: (id) => { ui.scriptId = id; keepChoice(); render(); },
		other: () => { ui.scriptsOpen = true; render(); },
		start: () => { if (!chosenScript()) { ui.message = 'Choose a script with characters first.'; return render(); } if (ui.practice.hear !== 'none') theSpeaker().prime(); seatPractice(set); },
		voices: voices()
	})];
}

/** Mode 2 inside the game: each seated phone walks the village. */
function villageOn() {
	if (!link || !saved.net) return;
	saved.net.village = true;
	settleHearing();
	save();
	const l = link;
	village = villageForGame({ peer: l.peer, send: (p, m) => sendTo(p, { t: 'village', m }), peers: () => [] }, () => openDrawer('actions'));
	villageShown = false;
	village.clock(villageClock);
	if (practising()) village.solo(() => openDrawer('talk'));
	villageKey = '';
	syncVillage();
	render();
}

function villageOff() {
	village?.stop();
	village = null;
	villageShown = false;
	ui.tab = 'grimoire';
	if (saved.net) { saved.net.village = false; settleHearing(); save(); }
	render();
}

/** Keep the village in step with the game: who is seated and alive, the phase, what the circle shows. */
function syncVillage() {
	if (!village || !link) return;
	const view = V.publicView(state);
	const list: { peer: string; name: string; seat: number; dead: boolean }[] = [];
	for (const [peer, client] of phones) {
		const seat = seatOfClient(client);
		if (seat === null || !link.peers.get(peer)?.open || !state.seats[seat]) continue;
		list.push({ peer, name: state.seats[seat].name, seat: state.order.indexOf(seat), dead: !(view.seats.find((s) => s.id === seat)?.alive ?? true) });
	}
	village.script(state.seats.length ? state.scriptId : ui.scriptId);
	// Before the first night the phones wait in the lobby, not in the town.
	village.seats(state.phase.kind === 'setup' ? [] : list);
	village.ring(state.order.map((id, i) => ({ seat: i, name: state.seats[id].name, dead: !(view.seats.find((s) => s.id === id)?.alive ?? true) })));
	// The game sets the village's phase when it moves on (the Storyteller may still ring the bell in between).
	const p = state.phase;
	const key = `${p.kind}:${p.kind === 'night' || p.kind === 'day' ? p.n : 0}:${state.day?.stage ?? ''}`;
	if (key !== villageKey) {
		villageKey = key;
		// The game begins at night. Before it, while the Storyteller deals, the town sits gathered
		// round the market cross at dusk; nominations, votes and the end are there too.
		village.phase(p.kind === 'night' ? 'night' : p.kind === 'over' || (p.kind === 'day' && state.day?.stage === 'nominations') ? 'circle' : p.kind === 'setup' ? 'dusk' : 'day');
	}
	// At night the Storyteller goes to whoever wakes next, but stays beside a player still reading their pages
	// until they close them or the Storyteller moves on (a dropped phone holds no one).
	const step = p.kind === 'night' ? G.nextStep(state) : null;
	const wakeKey = step ? `${state.phase.kind === 'night' ? state.phase.n : 0}:${step.id}` : '';
	const staying = stayingWith();
	// (once past them, by their drop or the Storyteller's word, they are not waited for again)
	if (!staying && ui.shown && wakeKey !== ui.shown.wakeId) ui.shown = SV.moveOn(ui.shown);
	if (!staying && wakeKey && wakeKey !== visitedWake) {
		const phone = step!.seat !== null ? peerOfSeat(step!.seat) : null;
		if (phone) { visitedWake = wakeKey; village.visit(phone); }
	}
	village.caption(circleCaption(view));
	const vv = voteView();
	const at = (id: SeatId) => state.order.indexOf(id);
	village.vote(vv && { nominee: at(vv.nominee), ...(view.freeDeadVotes ? { need: 1 } : {}), at: vv.voting && vv.at !== null ? at(vv.at) : null, voting: vv.voting, raised: view.hush ? [] : vv.raised.map(at), counted: view.hush ? [] : vv.counted.map(at), legMs: vv.voting ? vv.legMs : null });
	village.actions(villageActions());
}

/** The circle's middle: the day, the nominations and votes, the block. */
function circleCaption(v: V.PublicView): string[] {
	if (v.phase === 'over') return [v.winner === 'good' ? 'Good wins' : 'Evil wins'];
	if (v.phase !== 'day') return [];
	const alive = v.seats.filter((s) => s.alive).length;
	const lines = [`Day ${v.n} · ${alive} alive · ${v.freeDeadVotes ? 1 : Math.ceil(alive / 2)} to execute`];
	for (const n of v.nominations) lines.push(`${name(n.nominator)} nominates ${name(n.nominee)}${n.votes === null ? ': voting' : n.secret ? ': in secret' : `: ${n.votes}`}`);
	if (v.executed !== null) lines.push(`${name(v.executed)} executed`);
	else if (v.block) lines.push(`On the block: ${name(v.block.seat)} (${v.block.votes})`);
	return lines;
}

function stopHosting() {
	village?.stop();
	village = null;
	link?.close();
	link = null;
	hall.people = []; keepHall();
	bots = null; speaker?.hush();
	phones.clear();
	lastSent.clear();
	linkStatus = 'closed';
	if (saved.net) saved.net = undefined;
	save();
	render();
}

function joinUrl(room: string): string {
	return `${location.origin}${location.pathname}#join=${room}`;
}

function phonesScreen(): Row[] {
	const rows: Row[] = [settingsBack(), rubric('Players\u2019 phones')];
	if (!link) {
		rows.push(...prose('Link the players\u2019 phones to this one. Each player sees their own character, gets their night pages on their own phone, and sees the circle, the clock and the announcements. Nobody passes a phone around.', 'dim'));
		rows.push(...prose('Phones need internet (wifi or mobile data) to find each other.', 'dim'));
		rows.push(...buttonRows([btn('Open a room', () => startHosting(), { style: 'primary' })]));
		return rows;
	}
	const room = link.room;
	const status = linkStatus === 'open' ? 'Open' : linkStatus === 'connecting' ? 'Opening...' : trouble(linkDetail);
	rows.push(roomCodeRow(room), ...lineRows(status));
	rows.push(...prose('Players open this app, choose Join a lobby, and type the code. Or scan:', 'dim'), endPanel());
	rows.push(row(txt(joinUrl(room).slice(0, INNER), 'gold')), ...prose(joinUrl(room).slice(INNER), 'gold'));
	rows.push(rubric('The village'));
	rows.push(...prose(village
		? 'On: every seated phone walks the village, with voices by distance. The game sets the day, the night, and dusk at the market cross for nominations and votes; at night you go to whoever wakes.'
		: 'Play in the village: each seated player walks a top-down town on their phone and talks to whoever is near.', 'dim'));
	rows.push(...buttonRows(village
		? [btn('Open the village', () => village?.open(), { style: 'primary' }), btn('Turn off', villageOff, { style: 'quiet' })]
		: [btn('Play in the village', villageOn, { style: 'primary' })]), endPanel());
	const logs = !!saved.settings.infoLog;
	rows.push(rubric('Players’ logs'), ...prose(logs
		? 'On: each player can read back, in their menu, everything they have been shown at night.'
		: 'Off: what players are shown at night is not kept for them to read back.', 'dim'),
	...buttonRows([btn(logs ? 'Stop keeping logs' : 'Keep a log for each player', () => { saved.settings.infoLog = !logs; save(); updatePhones(); render(); }, { style: logs ? 'on' : undefined })]), endPanel());
	rows.push(rubric('Seats'));
	const byseat = new Map<SeatId, string>();
	for (const [client, seat] of Object.entries(claims())) byseat.set(seat, client);
	const online = new Set([...phones.entries()].filter(([peer]) => link?.peers.get(peer)?.open).map(([, c]) => c));
	for (const id of state.order) {
		const client = byseat.get(id);
		const label = !client ? 'no phone' : online.has(client) ? 'linked' : 'away';
		rows.push({ segs: [txt(pad(state.seats[id].name, 16)), txt(pad(label, 10), !client ? 'dim' : online.has(client) ? 'good' : 'evil'),
			...(client ? [btn('Free', () => { delete saved.net!.claims[client]; save(); for (const p of phones.keys()) welcome(p); render(); }, { style: 'quiet' })] : [])] });
	}
	if (!state.seats.length) rows.push(...prose('Enter the players\u2019 names first; then they can each claim theirs.', 'dim'));
	const waiting = [...phones.values()].filter((c) => seatOfClient(c) === null).length;
	if (waiting) rows.push(...prose(`${waiting} phone${waiting === 1 ? '' : 's'} linked but not yet seated.`, 'gold'));
	rows.push(blank(), ...buttonRows([btn('Close the lobby: everyone leaves', stopHosting, { style: 'danger' })]));
	return rows;
}

// ---- assembling the screen ----------------------------------------------------------------------

function screen(): Row[] {
	if (ui.sounds) return soundsPage();
	if (ui.setting) return practicePage();
	const telling = tellingStep();
	if (telling) return tellPage(telling.kind, telling.to);
	if (ui.bluffing) return bluffsPage();
	if (ui.showing?.stage === 'pick') return showPickPage();
	if (ui.reading) return readingPage();
	if (ui.sharing) return sharePage();
	if (ui.summary) return summaryPage();
	if (ui.records) return recordsPage();
	if (ui.clocks) return clocksPage();
	const ask = whichStep();
	if (ask) return whichPage(ask);
	if (ui.plan) return planPage();
	if (ui.visit && visitors(state).some((x) => x.seat === ui.visit!.seat)) return visitPage();
	if (saved.net?.practice && !state.seats.length) { ui.setting = P.freshSetting(Date.now() % 1e6, ownName()); return practicePage(); }
	if (saved.net?.village && state.phase.kind === 'setup') {
		return state.seats.length ? draftScreen(['Lobby', () => { undo(); ui.message = ''; }]) : hostLobbyPage();
	}
	const p = state.phase;
	// Setting the table is a run of pages of its own, without the grimoire's tabs.
	if (p.kind === 'setup') return state.seats.length ? draftScreen(['The players', () => { ui.setup = 'players'; undo(); ui.message = ''; render(); }]) : namesScreen();
	const rows = header();
	if (ui.tab === 'talk') return [...rows, ...messageRows(), ...P.talkPage(practiceCtx())];
	if (ui.tab === 'log') return [...rows, ...logScreen()];
	if (ui.tab === 'ties') return [...rows, ...tiesScreen()];
	if (ui.tab === 'settings') return [...rows, ...settingsScreen()];
	if (ui.tab === 'options') return [...rows, ...optionsScreen()];
	if (ui.tab === 'phones') return [...rows, ...phonesScreen()];
	rows.push(...circleRows(), ...messageRows(), ...inspectRows(), ...actionRows(), ...lately());
	return rows;
}

/** The last of the chronicle beside the circle, where a wide screen has room for it. */
function lately(): Row[] {
	if (!beside()) return [];
	const lines = saved.events.map(describe).filter((l): l is string => !!l).slice(-9);
	return lines.length ? [rubric('So far'), as({ k: 'past', lines }, blank()), endPanel()] : [];
}

/** The circle of seats, the moving of a seat, the key. */
function circleRows(): Row[] {
	const rows: Row[] = [];
	const p = state.phase;
	const step = p.kind === 'night' ? G.nextStep(state) : null;
	const alive = G.living(state).length;
	const caption: string[] = [];
	if (p.kind === 'night') {
		const nextUp = step ? (step.seat === null ? '' : `Next: ${name(step.seat)}`) : 'Dawn is coming';
		caption.push(`Night ${p.n}`, `${alive} alive`, nextUp);
	} else if (p.kind === 'day') {
		const day = state.day!;
		const clock = openNomination() && flow().speech ? 'speech' : day.stage === 'discussion' ? 'day' : 'nom';
		// Short lines: the middle of the circle is narrow on a phone.
		caption.push(`Day ${p.n}`, `${alive} alive`, `${G.votesNeeded(state)} to execute`,
			(day.executed !== null ? `${name(day.executed)} executed` : day.block !== null ? `Block: ${name(day.block)} (${day.highest})` : ''),
			'@timer:' + clock);
	} else if (p.kind === 'over') {
		caption.push(p.winner === 'good' ? 'Good wins' : 'Evil wins');
	}
	const picking = p.kind === 'day' && ui.dayMode !== 'none' && !flow().vote;
	rows.push(...table((id) => ({
		...grimoireLook(id),
		...(picking ? { off: !canPick(id) && !ui.picks.includes(id), mark: ui.picks[1] === id ? '2' : ui.picks[0] === id ? '1' : undefined } : {}),
		style: picking && pickLook(id) ? pickLook(id) : ui.picks.includes(id) || (ui.rearrange && ui.moving === id) ? 'on' : step?.seat === id ? 'primary' : voteLook(id)
	}), caption));
	if (ui.rearrange) {
		const m = ui.moving;
		// One place round the circle: change places with the neighbour that way.
		const step = (dir: 1 | -1) => () => {
			if (m === null) return;
			const o = state.order, at = o.indexOf(m);
			void act({ type: 'swap-seats', a: m, b: o[(at + dir + o.length) % o.length] });
		};
		rows.push(rubric('Rearranging the circle'), ...prose(m === null ? 'Tap a player, then the seat they go to: the two change places.' : `${name(m)}: tap where they go, or walk them round.`, 'gold'),
			buttonBlock([btn('Back one', step(-1), { disabled: m === null }), btn('On one', step(1), { disabled: m === null }), btn('Done', () => { ui.rearrange = false; ui.moving = null; render(); }, { style: 'primary' })]), endPanel());
	} else if (ui.moving !== null) {
		rows.push(rubric('Moving'), ...prose(`Tap the seat ${name(ui.moving)} moves to. The two players change places.`, 'gold'),
			...buttonRows([btn('Cancel', () => { ui.moving = null; render(); }, { style: 'quiet' })]), endPanel());
	} else {
		const tools: Button[] = [btn('Key', () => { ui.showKey = !ui.showKey; render(); }, { style: ui.showKey ? 'on' : 'quiet' })];
		if (state.phase.kind !== 'over') tools.push(btn('Rearrange seats', () => { ui.rearrange = true; ui.inspect = null; render(); }, { style: 'quiet' }));
		if (state.phase.kind !== 'over' && state.phase.kind !== 'setup') tools.push(ui.bellCall ? btn('Bell off', bellOff, { style: 'on' }) : btn('Bell', callBack, { style: 'quiet' }));
		if (travellerCanJoin()) tools.push(btn('Traveller joins', travellerJoins, { style: 'quiet' }));
		rows.push(...buttonRows(tools));
	}
	if (ui.showKey) rows.push(blank(), ...legend());
	rows.push(blank());
	return rows;
}

/** What the Storyteller does next: the night's wakings, the day's business, the end. */
function actionRows(): Row[] {
	const rows: Row[] = [];
	const p = state.phase;
	if (bots) rows.push(...P.forYou(practiceCtx()));
	if (p.kind === 'over') {
		rows.push(rubric(p.winner === 'good' ? 'Good Prevails' : 'Evil Prevails'), ...prose(p.reason, 'gold'));
		rows.push(...buttonRows([btn('Summary', () => { ui.summary = { kind: 'game', id: '' }; ui.summaryNote = ''; render(); }, { style: 'primary' }), btn('New game', newGame, { style: 'quiet' })]));
		if (link && realNet()) rows.push(...prose('The lobby stays open: a new game begins for everyone in it, with no new invite.', 'dim'), endPanel(), ...hallTalk());
	} else if (p.kind === 'night') rows.push(...nightPanel());
	else rows.push(...dayPanel());
	rows.push(endPanel(), blank());
	return rows;
}


const villageGame = () => !!village && state.phase.kind !== 'setup';
let villageShown = false;
let lastKind = state.phase.kind;

function drawerScreen(): Row[] {
	const telling = tellingStep();
	if (telling) return tellPage(telling.kind, telling.to);
	if (ui.bluffing) return bluffsPage();
	if (ui.showing?.stage === 'pick') return showPickPage();
	if (ui.reading) return readingPage();
	if (ui.sharing) return sharePage();
	if (ui.summary) return summaryPage();
	if (ui.sounds) return soundsPage();
	if (ui.records) return recordsPage();
	if (ui.clocks) return clocksPage();
	const ask = whichStep();
	if (ask) return whichPage(ask);
	if (ui.plan) return planPage();
	if (ui.visit && visitors(state).some((x) => x.seat === ui.visit!.seat)) return visitPage();
	const p = state.phase;
	const phase = p.kind === 'setup' ? 'Setting the Table' : p.kind === 'night' ? `Night ${p.n}` : p.kind === 'day' ? `Day ${p.n}` : 'Game over';
	const tab = ui.drawer ?? 'actions';
	const inSettings = tab === 'settings' || tab === 'options' || tab === 'phones';
	const toTown = () => { ui.drawer = null; render(); };
	const tools = [...hintButtons(), ...(p.kind === 'setup' ? [] : [bluffButton(), showButton('Show')]), btn('Undo', undo, { disabled: !saved.marks.length, style: 'quiet' })];
	const tabs = DRAWER_TABS.filter(([t]) => t !== 'talk' || bots).map(([t, l]) => ({ label: l, on: t === 'settings' ? inSettings : ui.drawer === t, act: () => { ui.drawer = t; ui.confirmRestart = ''; render(); } }));
	const rows: Row[] = [
		as({ k: 'list', text: phase, buttons: tools }, listRow(phase, 'rubric', [...tools, btn('To town', toTown, { style: 'primary' })], COLS)),
		// (a page of controls has the way to the town on its bar)
		as({ k: 'tabs', tabs: [...tabs, { label: 'Town', on: false, act: toTown }] }, tabStrip(tabs)),
		...P.hintRows(practiceCtx())
	];
	if (tab === 'talk') return [...rows, ...messageRows(), ...P.talkPage(practiceCtx())];
	if (tab === 'log') return [...rows, ...logScreen()];
	if (tab === 'ties') return [...rows, ...tiesScreen()];
	if (tab === 'settings') return [...rows, ...settingsScreen()];
	if (tab === 'options') return [...rows, ...optionsScreen()];
	if (tab === 'phones') return [...rows, ...phonesScreen()];
	if (p.kind === 'setup') return state.seats.length ? draftScreen(['Lobby', () => { undo(); ui.message = ''; }]) : [...rows, ...namesScreen(), ...messageRows()];
	if (tab === 'actions') return [...rows, ...messageRows(), ...actionRows()];
	// The grimoire: the circle of seats and tokens, and whoever is tapped.
	return [...rows, ...circleRows(), ...messageRows(), ...inspectRows()];
}

const DRAWER_TABS: [DrawerTab, string][] = [['actions', 'Acts'], ['grimoire', 'Grim'], ['talk', 'Talk'], ['log', 'Log'], ['ties', 'Ties'], ['settings', 'Settings']];

/** Pull the drawer out on a page (from the village's bar: "Grimoire"). */
function openDrawer(t: DrawerTab = 'actions') {
	ui.drawer = t;
	render();
}

const root = document.getElementById('app')!;
const cardRoot = document.createElement('div');

/** Talking in the lobby: everyone in the room hears everyone, until the game begins. */
/** How the room's line stands, and a way to try it again when it is down. */
const lineRows = (said: string): Row[] => [...prose(said, linkStatus === 'open' ? 'good' : linkStatus === 'error' ? 'evil' : 'dim'), ...(linkStatus === 'error' ? [buttonBlock([btn('Try again', () => link?.retry())])] : [])];
const lobbyVoice = new LobbyVoice(() => (door ?? link)?.peer ?? null, () => render());

/** The wake id of the night step in hand, or null by day, at dawn and outside a game. */
function stepInHand(): string | null {
	const step = state.phase.kind === 'night' ? G.nextStep(state) : null;
	return step ? wakeIdOf(step) : null;
}

/** Write down what a reload must not forget about the step in hand, when it has changed. */
function keepNight() {
	if (ui.planning) return;
	const now = toKeep(stepInHand(), { remote: ui.remote, held: ui.held, picks: ui.picks, info: ui.draftInfo, override: ui.draftOverride, asking: !!ui.decision });
	if (now?.held) ui.held = now.held;
	if (JSON.stringify(now) === JSON.stringify(saved.night)) return;
	saved.night = now;
	save();
}

/** After a reload: the pages still out on a phone, and the player's choice still waiting, as they were. */
function restoreNight() {
	const { sent, held } = toRestore(stepInHand(), saved.night);
	if (sent) {
		ui.remote = sent;
		// (and the Storyteller can look at their screen again: their next page turn brings it up to date)
		ui.shown = SV.sent(null, sent.seat, sent.wake, sent.send);
	}
	if (!held) return;
	ui.held = held;
	ui.picks = [...held.picks];
	ui.draftInfo = held.info ?? null;
	ui.draftOverride = !!held.override;
}

/**
 * Draw the app. A page that fails to draw must not leave the one before it on the screen with every button
 * dead (each tap would only fail again): what was opened aside is shut and the fault said; if the page under
 * it fails too, the book is shut to its cover. Pages held up to a player are never swapped for the grimoire.
 */
function render() {
	try { draw(); }
	catch (fault) {
		console.error(fault);
		Object.assign(ui, { reading: false, sharing: false, clocks: false, lookAt: '', scriptView: '', scriptDetail: '', bluffing: null, telling: false });
		ui.message = 'That page could not be shown, so it has been closed.';
		try { draw(); }
		catch (again) {
			console.error(again);
			ui.page = 'home';
			ui.coverOpen = false;
			draw();
		}
	}
}

function draw() {
	keepNight();
	// The lobby's voice rests while a game is played, and goes on after it; in the village it is the village's.
	if (link && realNet()) {
		const k = villageGame() || !between() ? lobbyVoice.rest() : null;
		if (villageGame()) { if (k) { lobbyVoice.handOver(); village!.talkOn(k); } }
		else if (between()) { const was = village?.hush(); void lobbyVoice.back(was ?? undefined); lobbyVoice.setPeers([...phones.keys()].filter(inHall)); }
	}
	// The script sets the look (src/ui/theme.ts); the night is the leaf by candlelight, the day light.
	const theme = themeOf(state.seats.length ? state.scriptId : ui.scriptId);
	document.documentElement.dataset.phase = state.phase.kind === 'night' ? 'night' : 'day';
	document.documentElement.dataset.theme = theme;
	showCover(ui.page === 'home' && !ui.coverOpen);
	showShelf(ui.page === 'home' && !ui.coverOpen);
	// The home page is the book shut, its leather cover; inside, the pages by night or day.
	setPalette(() => (ui.page === 'home' ? (ui.coverOpen ? 'folio' : 'cover') : bookKey(theme, state.phase.kind === 'night')));
	// A look at a player's screen ends with the night, or when their seat is given up.
	if (ui.shown && !demoOnly && (!SV.ofNight(ui.shown, state.phase.kind === 'night' ? state.phase.n : null) || !Object.values(claims()).includes(ui.shown.seat))) ui.shown = null;
	if (!ui.shown) ui.watching = false;
	// A village game: the town is always there; the grimoire is a drawer over it.
	const vg = villageGame();
	if (vg && lastKind === 'setup' && state.phase.kind !== 'setup') ui.drawer = null;
	// (at night the grimoire lies open beside the town, if there is room: it is what the Storyteller works from)
	if (vg && lastKind !== 'night' && state.phase.kind === 'night' && room() === 'side') ui.drawer ??= 'actions';
	lastKind = state.phase.kind;
	// (where a bot tells the story the town is on the players' own pages, and not under them as well)
	if (vg && !villageShown && !own && ui.page !== 'home') { villageShown = true; village!.open(); }
	if (!vg && villageShown) { village?.close(); villageShown = false; }
	if (ui.page === 'home') {
		const rows = homeScreen();
		paint(root, paneled(rows));
		paint(cardRoot, []);
		if (!ui.coverOpen || !showPage(rows, { ...leafPage(ui.leaf + ui.codex.page + ui.codex.char + ui.codex.view), place: ui.leaf + ui.codex.page + ui.codex.char })) hidePage();
		return;
	}
	// In the town the page layer is empty until the drawer is pulled out.
	const under = vg && !ui.drawer ? [] : vg ? drawerScreen() : screen();
	const voting = state.phase.kind === 'day' && !!flow().vote && !!openNomination() && (villageGame() ? ui.voteBig : !ui.voteSmall);
	const pages = ui.showing && ui.showing.stage !== 'pick' ? heldRows() : voting ? voteStage() : ui.show ? showRows() : ui.recall ? recallScreen() : ui.watching ? watchRows() : [];
	// (in the town they stand beside it, where there is room: the town stays in use, and nothing is painted over it)
	const looking = ui.watching && pages.length > 0 && !voting && !ui.show && !ui.recall && !(ui.showing && ui.showing.stage !== 'pick');
	const fits = vg && (looking || !pages.length) && (looking || under.length > 0) && readable(under) && readable(pages) ? room() : null, stand = ui.large ? null : fits;
	paint(root, stand ? [] : paneled(under));
	paint(cardRoot, stand || !pages.length ? [] : paneled(pages, CARD_COLS), CARD_COLS);
	drawControls(under, pages, voting, stand, fits ? () => { ui.large = !ui.large; render(); } : undefined);
	updatePhones();
	syncVillage();
	tick();
}

// ---- the look of the controls --------------------------------------------------------------------
//
// The Storyteller's own pages, once a game is under way, are shown as real buttons with the pixel portraits
// (page.ts). What only the painter can draw is painted as pages of the book.

/** What has just happened, to be read out to the table: large, in the middle, with the one way on. */
const toldPage = (items: Announcement[], done: () => void): { rows: Row[]; dock: Row[] } => ({
	rows: [as({ k: 'told', items: items.map((t) => ({ title: t.title, lines: t.lines, big: (t.big ?? []).map((b) => b.text) })) }, row(''))],
	dock: buttonRows([btn('Done', done, { style: 'primary' })])
});

/** A page of the book before a game: vellum, with its margins. */
const leafPage = (seed: string) => ({
	day: true, team: (id: string) => G.CATALOG.find((c) => c.id === id)?.team ?? codexEveryone().find((c) => c.id === id)?.team, clock: () => null,
	shut: () => {}, leaf: { theme: themeOf(ui.scriptId), seed }
});

/** What the Storyteller can do next, under a player's screen that has the town's own bar beneath it. */
function nextUnder(): Row[] {
	const a = villageActions();
	return a ? buttonRows(a.buttons.filter((b) => b.label !== 'Grimoire').map((b) => btn(b.label, b.act, { style: b.primary ? 'primary' : 'quiet' }))) : [];
}

function drawControls(under: Row[], pages: Row[], voting: boolean, stand: 'side' | 'low' | null = null, size?: () => void) {
	const paged = pages.length > 0;
	if (!under.length && !paged) return hidePage();
	if (state.phase.kind === 'setup' && !paged) {
		const seed = [ui.setup, ui.scriptView, ui.scriptDetail, ui.tab].join(' ');
		showPage(under, { ...leafPage(seed), place: seed + (ui.casting ? ' cast ' + (ui.casting.dressing ?? '') : '') });
		return;
	}
	const held = !!ui.showing && ui.showing.stage !== 'pick';
	// (the Storyteller's own words, held up to a player: the phone is asked for back after)
	const words = ui.showing?.stage === 'card' ? ui.showing.note : undefined;
	const page = words ? toldPage([{ title: 'The Storyteller tells you', lines: [], big: words.split('\n').map((text) => ({ text, ink: 7 })) }], () => { ui.showing!.stage = 'back'; render(); }) : voting && !held ? votePage() : null;
	if (paged && !page) {
		// (what is put in a player's hands, or seen of their screen: each turn of it is a page of its own, shown from its top)
		const sh = ui.show, r = ui.recall, at = held ? 'held ' + ui.showing!.stage : sh ? `show ${sh.step} ${sh.turn} ${sh.page}` : r ? `recall ${r.turn} ${r.open}` : 'their screen ' + JSON.stringify([ui.shown?.seat, ui.shown && SV.shownNow(ui.shown).page]);
		showPage(pages, { place: at, card: true, day: state.phase.kind !== 'night', team: (id) => G.CATALOG.find((c) => c.id === id)?.team, clock: () => null, shut: () => {}, dock: stand ?? undefined }, stand === 'low' ? nextUnder() : []);
		return;
	}
	const step = state.phase.kind === 'night' ? G.nextStep(state)?.id ?? 'dawn' : `${state.day?.stage} ${ui.dayMode} ${openNomination() ? flow().speech?.stage : ''}`;
	showPage(page ? page.rows : under, {
		place: `${state.phase.kind} ${step}`,
		day: state.phase.kind !== 'night',
		team: (id) => G.CATALOG.find((c) => c.id === id)?.team,
		clock: (timer) => dynamicText({ timer }),
		shut: () => { ui.inspect = null; ui.retoken = null; ui.practice.hint = false; render(); },
		dock: page ? undefined : stand ?? undefined, size: page ? undefined : size
	}, page?.dock);
}

/** The bell at a clock's end (silently nothing where a page may not make a sound). */
function toll(times = 1) {
	if (!own) bell(times);
}
/**
 * Ring the bell: one toll here, and on every player's phone (which may keep its own quiet). `hold` is a call to meet,
 * which stays up on their screens until they have heard it or it is dismissed here; a clock run out is only the sound.
 */
function ringBell(text: string, hold: boolean, call = false) {
	const id = Date.now();
	if (!own) bell(call ? 3 : 1, call);
	try { navigator.vibrate?.(call ? [400, 150, 400, 150, 700] : [250]); } catch { /* not supported */ }
	rec.add('st', { key: 'bell', value: { text, hold, call } });
	toPlayers({ t: 'bell', id, text, hold, ...(call ? { times: 3, loud: true } : {}) });
	ui.bellCall = hold && phones.size ? { id, text } : null; // (no phone linked: nothing is up to dismiss)
	render();
}
/** Put the bell away on every phone it is still up on. */
function bellOff() {
	if (!ui.bellCall) return;
	toPlayers({ t: 'bell-off', id: ui.bellCall.id });
	ui.bellCall = null;
	render();
}
/** The call to come back: three tolls at full strength and a long buzz on every phone, held on their screens until heard or dismissed here. */
const callBack = () => {
	// (in the town, while they are still about in it, it sets them all walking to their seats)
	if (villageGame() && state.day?.stage === 'discussion') { ui.bellRung = state.day.n; village?.phase('dusk'); }
	ringBell(village ? 'The bell: all walk to the great hall.' : 'The Storyteller calls everyone back. Come to the table.', true, true);
};
/** While a bell is up: what it said, and the way to put it away. */
const bellRows = (): Row[] => (ui.bellCall ? [blank(), ...prose('Their phones: ' + ui.bellCall.text, 'gold'), ...buttonRows([btn('Dismiss the bell', bellOff, { style: 'quiet' })])] : []);
/** Update the clocks in place, without redrawing; buzz once when one runs out, and toll if asked to. */
const buzzed = new Set<string>();
const faces = T.faceWatch();
function tick() {
	const now = Date.now();
	let running = false;
	let moved = false;
	for (const key of ['day', 'nom', 'speech'] as const) {
		const t = timerOf(key);
		if (!t) continue;
		running = true;
		const left = T.remaining(t, now);
		// (a clock's face changes once a second: only then is the page redrawn)
		if (faces.changed(key, T.clock(left))) moved = true;
		// (each run of each clock once: the defence after the accusation, and a clock given more time, ring again)
		const id = key + ':' + T.runKey(t);
		if (T.justRanOut(t, now) && !buzzed.has(id)) {
			buzzed.add(id);
			// (a buzz, on this phone and every linked one, whatever the sound; the toll only if asked for)
			const buzzOn = saved.settings.buzz !== false, sound = !!saved.settings.bell;
			if (buzzOn) try { navigator.vibrate?.([300, 120, 300, 120, 500]); } catch { /* not supported */ }
			if (sound) toll();
			if (buzzOn || sound) toPlayers({ t: 'bell', id: Date.now(), text: 'Time is up.', hold: false, sound, buzz: buzzOn });
		}
	}
	if (running && moved) { redraw(); tickPage(); }
	// (the look's Talk or Mute and its line follow the village's voice)
	if (ui.watching && ui.shown && voiceKey(watchVoice()) !== voiceDrawn) { voiceDrawn = voiceKey(watchVoice()); render(); }
}
/** The clocks, drawn into the cells as they are laid out. */
const dynamicText = (d: Record<string, string>): string | null => {
	const t = d.timer ? timerOf(d.timer as 'day' | 'nom' | 'speech') : null;
	return t ? T.clock(T.remaining(t, Date.now())) : null;
};
setDynamic(dynamicText);
// (a player's pages in a frame beside this very game keep no clocks of their own)
if (!seatInFrame()) setInterval(tick, 250);
// (turned on its side, or made narrower: a page beside the town may have to stand elsewhere)
let roomWas = room();
addEventListener('resize', () => { if (room() !== roomWas) { roomWas = room(); if (villageGame()) render(); } });

// A player's phone (#join=CODE, or "Join a lobby") runs the player app instead.
const joining = location.hash.match(/^#join(?:=([A-Za-z]{4}))?/);
// #demo=bluffs or #demo=scarlet-woman opens a fixed demo game on the screen of that name (demo.ts).
const demoName = location.hash.match(/^#demo=([\w-]+)/)?.[1] ?? '';
const demo = isDemo(demoName) ? demoName : null;
// Dev mode: #village:talmberg (or :talmberg:player) walks that town straight away.
const villageDemo = location.hash.match(/^#village(?:=([A-Za-z]{4}))?(?::(\w+))?(?::(st|player))?/);
// A script sent as a link (#sheet=<script>): its sheet, and nothing of any game.
const shared = location.hash.startsWith('#sheet=') ? scriptOf(scriptOfLink(location.hash)) : null;
const framed = seatInFrame();
if (framed) {
	startPlayer(root, cardRoot, framed.room);
} else if (shared) {
	showSheet(shared, portraitOf, seatsOfLink(location.hash), () => go(''));
} else if (villageDemo) {
	startVillage(root, (villageDemo[1] ?? '').toUpperCase(), villageDemo[2], villageDemo[3]);
} else if (joining) {
	startPlayer(root, cardRoot, (joining[1] ?? '').toUpperCase());
} else if (demo) {
	// A demo screen (demo.ts): a fixed game, shown on the step it is about, and never saved.
	demoOnly = true;
	const d = demoGame(demo);
	saved = { events: d.events, marks: [], settings: { ...DEFAULT_SETTINGS }, flow: freshFlow(DEFAULT_SETTINGS), history: d.history };
	state = d.state;
	if (d.recall) ui.recall = { ...startRecall(d.recall.seat), turn: d.recall.turn, open: d.recall.open };
	else if (d.watch) { ui.shown = d.watch; ui.watching = true; }
	else ui.show = { step: d.step, page: d.page, picks: [], turn: 1 };
	syncFlow();
	render();
} else if ((location.hash === '#host' && saved.net?.village) || location.hash === '#grimoire') {
	syncFlow();
	restoreNight();
	render();
	if (saved.net) startHosting(saved.net.room);
	if (!realNet() && hall.people.length) openDoor();
	forwardOldRoom();
} else if (location.hash === '#practice' || location.hash === '#looks' || location.hash === '#sounds') {
	// (#looks: straight to the made-up players and what they wear)
	if (location.hash === '#looks') ui.casting = P.freshCasting();
	// (#sounds: straight to choosing the sounds)
	if (location.hash === '#sounds') ui.sounds = true;
	ui.setting = P.freshSetting(Date.now() % 1e6, ownName());
	render();
	if (hall.people.length) openDoor();
} else {
	ui.page = 'home';
	if (location.hash) setAddress(location.pathname + location.search);
	restoreNight(); // (kept while the title page shows)
	render();
	if (hall.people.length) openDoor();
	forwardOldRoom();
}

// A different page in the address (typed, a link, back or forward): open that page afresh.
window.addEventListener('hashchange', () => { if (!ownBack()) reload(); });
if (!framed) wireBack();
hearButtons();
// (a page brought back as it was left, by the browser's back button, is not still loading)
window.addEventListener('pageshow', (e) => { if (e.persisted) loaded(); });
// A phone lets a page make a sound only once it has been touched: wake the sound on each tap, for the bell later.
/** From the shut cover to the first page. */
function openCover() {
	if (ui.page !== 'home' || ui.coverOpen) return;
	ui.coverOpen = true; ui.leaf = 'front';
	pageTurned();
	render();
}
// The cover opens to a key as well as a tap.
window.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !document.querySelector('dialog[open]') && ui.page === 'home' && !ui.coverOpen) { e.preventDefault(); openCover(); } });
for (const k of ['pointerup', 'keydown']) window.addEventListener(k, () => { if (wantsSound()) try { audio(); } catch { /* no sound here */ } }, true);
// The loading clock comes off once the first page is drawn: this frame is asked for after the page's own.
requestAnimationFrame(() => unveil());

// For trying things from the browser's console: __grim.act({ type: 'create', names: [...] }), __grim.hostTable().
(globalThis as {__grim?: unknown }).__grim = { practice: ui.practice, speaker: () => speaker, act, actAll, hostTable, hostNew, newGame, hall, atDoor: () => [...atDoor.values()], ringBell, callBack, bellOff, gamePoster, nightPoster, nightOf, rec, refreshRecords, wakePhone, peerOfSeat, state: () => state, ui, saved: () => saved, render, G };
