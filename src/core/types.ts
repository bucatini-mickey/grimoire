/**
 * types.ts - the shared vocabulary of the rules engine.
 *
 * The engine is event-sourced: a game is nothing but an ordered list of
 * GameEvents. GameState is what you get by folding those events through
 * `reduce` (state.ts). Commands (engine.ts) are requests from the Storyteller;
 * the engine checks them against the rules and either refuses with a reason
 * or answers with the events they cause.
 *
 * Everything here is plain data: no DOM, no network, no clocks, no randomness.
 * That keeps the rules testable and lets any front end (the ASCII grimoire,
 * a later networked mode, a terminal) drive the same game.
 */

/**
 * A player, numbered in the order they were first seated. Where they sit is
 * GameState.order, which the Storyteller can change mid-game; everything that
 * cares about neighbours reads the order, never the number.
 */
import type { Heat, Rule } from './rule.ts';
import type { WishId, WishPrice } from './wish.ts';

export type SeatId = number;
export type CharacterId = string;
/** A character's team. Travellers are apart: they join late, are exiled not executed, and their alignment is the Storyteller's choice. */
export type Team = 'townsfolk' | 'outsider' | 'minion' | 'demon' | 'traveller';
export type Alignment = 'good' | 'evil';

export interface Composition {
	townsfolk: number;
	outsider: number;
	minion: number;
	demon: number;
}

export interface CharacterDef {
	id: CharacterId;
	name: string;
	team: Team;
	/** Our own paraphrase of what the character does. Never the official card text. */
	ability: string;
	/** Position in the first-night wake order; null = does not wake on the first night. */
	firstNight: number | null;
	/** Position in the wake order on every other night; null = does not wake then. */
	otherNight: number | null;
	/** Change to the team counts when this character is in play (Baron). */
	setup?: Partial<Composition>;
	/** Changes the Storyteller chooses between at setup (the Godfather: one more or one fewer Outsider). */
	setupOptions?: Partial<Composition>[];
}

export interface Script {
	id: string;
	name: string;
	characters: CharacterDef[];
	/** The Travellers that may join this script's games (not dealt at setup). */
	travellers?: CharacterDef[];
}

export interface Seat {
	id: SeatId;
	name: string;
	/** The true character: what the grimoire says. */
	character: CharacterId;
	/** What the player was told they are. Differs only for the Drunk. */
	believes: CharacterId;
	alignment: Alignment;
	alive: boolean;
	/** Dead players get one vote for the rest of the game. */
	ghostVote: boolean;
	/** The Beggar's vote tokens, from the dead. */
	tokens?: number;
	/** The Zombuul after its first death: counts as dead in every way, but lives on. */
	undead?: boolean;
	/** The Beggar: who gave them a token, and the side each was shown to be on. */
	learned?: { from: SeatId; shows: Alignment }[];
	/** Joined as a Traveller: exiled, never executed, and not counted for "two players left" (even after gaining another ability). */
	traveller?: boolean;
	/** A Traveller who has gone home: no longer one of the players. */
	gone?: boolean;
	/** The Cannibal: the last player executed who died, whose ability they now have (not told which). Evil: poisoned instead. */
	/** For an evil meal, `told`: the good ability the Storyteller showed the poisoned Cannibal (a character), or null for none. */
	/** Their side has turned without a word to them (the Ogre's choice, whoever chose the Goon). */
	quiet?: boolean;
	/** `night`: the night it was eaten in, if the execution was made at night (madness), not by day. */
	eaten?: { character: CharacterId; evil: boolean; day: number; night?: number; told?: CharacterId | null };
	/** Made who they are after the game began: which day is their first as this character (the Princess's). */
	since?: number;
	/** Made who they are when dead already: what this character does on dying never happens (the Barber, the Sweetheart). */
	bornDead?: boolean;
	/** The dead Plague Doctor: the Minion ability the Storyteller has for them, whatever becomes of them. `at`: the place in that night it came. */
	lent?: { character: CharacterId; night: number; at: number };
	/** A Minion who has another Minion's ability besides, by a Plague Doctor's death (the official jinxes). */
	/** The Philosopher's chosen ability too; `idle`: chosen while drunk or poisoned, so they only think they have it. */
	gained?: { character: CharacterId; night: number; at: number; idle?: boolean };
}

export type Phase =
	| { kind: 'setup' }
	| { kind: 'night'; n: number }
	| { kind: 'day'; n: number }
	| { kind: 'over'; winner: Alignment; reason: string };

/** Put up for execution as if a player: the Storyteller, where there may be an Atheist. */
export const STORYTELLER: SeatId = -1;

export interface Nomination {
	/** (`STORYTELLER`, where there is a Bishop) */
	nominator: SeatId;
	/** (`STORYTELLER`, too) */
	nominee: SeatId;
	/** null until the vote has been counted. */
	votes: number | null;
	voters: SeatId[];
	/** How many votes it took to be put to death, when it was counted. */
	needed?: number;
	/** Taken with everyone's eyes closed (the Organ Grinder): nobody is told how it went. */
	secret?: boolean;
	/** In a riot: nobody voted, and they died. */
	riot?: true;
}

export interface DayState {
	n: number;
	/** Talk first; nominations only once the Storyteller opens them. */
	stage: 'discussion' | 'nominations';
	nominations: Nomination[];
	/** Who is up for execution if the day ended now. */
	block: SeatId | null;
	/** The vote count a nomination must beat to take the block (ties clear it). */
	highest: number;
	/** Set once anyone has been executed today: there are no more nominations. */
	executed: SeatId | null;
	/** The day's first execution, once the Butcher has nominated again: `executed` is then the second. */
	earlier?: SeatId;
	/** Who died today, in order (the Zombuul, the Godfather and the Undertaker look). */
	deaths: SeatId[];
	/** The Gossip's statements today, and whether each was true. */
	gossip: { by: SeatId; true: boolean }[];
	/** Who has said today that they are the Goblin. */
	goblins?: SeatId[];
	/** Who has struck as the Psychopath today; who has guessed the whole evil team; the nominations the Vizier has asked to end at once (by their place). */
	struck?: SeatId[];
	accused?: SeatId[];
	forced?: number[];
	/** How often each Yaggababble has said their phrase in public today. */
	phrases?: { by: SeatId; times: number }[];
	/** Who has guessed at the Wraith today (the Magician). */
	guessedWraith?: SeatId[];
	/** The Harpies dealt with today. */
	harpies?: SeatId[];
	/** Under Riot, on the third day: every nominee dies and nominates at once. Whom the Monk, the Innkeeper or the Exorcist chose the night before (the official jinxes). */
	/** With a Leviathan in play: whom the Monk, the Innkeeper or the Exorcist chose last night. */
	guarded?: SeatId[];
	riot?: { guarded: SeatId[]; /** No Riot is left alive: nominations are as usual again. */ over?: true };
	/** Cults asked for today, and who has joined each. */
	cults?: { by: SeatId; joined: SeatId[] }[];
	/** Travellers called for exile today: once a day each. */
	exiles?: SeatId[];
	/** How many of today's nominations came before the first execution (the Butcher's second starts afresh). */
	from?: number;
	/** The Amnesiacs who have guessed today, and those who have used an ability they have by day. */
	riddled?: SeatId[];
	asked?: SeatId[];
}

export interface NightState {
	/** Chosen by Riot tonight: they have their ability as if the Demon had killed them. */
	stirred?: SeatId[];
	n: number;
	/** Wake steps already resolved, by step id. */
	done: string[];
	/** Wakes that come a second time (the Barista), and their place in the night. */
	again?: { step: string; order: number }[];
	/** Who died tonight, in order. */
	deaths: SeatId[];
	/** Who was alive when night fell: what the room knows until dawn, whoever is killed or brought back in the night. */
	aliveAtDusk: SeatId[];
	/** A Minion who caught the Demon tonight (starpass) does not also kill tonight. */
	demonMadeTonight: SeatId | null;
	/** Who died the day before this night (the Zombuul wakes only if no one did; the Godfather if an Outsider did). */
	dayDeaths: SeatId[];
	/** Whether one of them was an Outsider when they died (the Godfather); a later change of character does not alter it. */
	dayOutsiderDied?: boolean;
	/** True statements the Gossip made the day before. */
	gossip: { by: SeatId }[];
	/** Players who came back to life tonight (the Professor, the Shabaloth). */
	revived: SeatId[];
	/** Where in the night's order each of them came back: whoever's place had passed by then acts from the next night. */
	back?: { seat: SeatId; at: number }[];
	/** Who was executed on the day that has just ended (also by a madness execution tonight): the day's one execution. */
	dayExecuted?: SeatId | null;
	/** Who voted and who nominated the day before (the Flowergirl, the Town Crier). */
	dayVoters?: SeatId[];
	dayNominators?: SeatId[];
	/** Who nominated the player executed today, if a nomination was what did it. */
	dayExecutedBy?: SeatId;
	/** Players the Demon killed tonight (the Sage). */
	demonKills?: SeatId[];
	/** Which Demon killed each of them, by the victim's seat. */
	demonKillers?: Record<number, SeatId>;
	/** Players whose character changed tonight, and the place in the night it happened: their new character acts tonight only if its place is still to come. */
	changed?: { seat: SeatId; at: number }[];
	/** How often each Yaggababble said their phrase the day before. */
	phrases?: { by: SeatId; times: number }[];
	/** Whom the Al-Hadikhia chose tonight, and what each has chosen so far. */
	hadikhia?: { by: SeatId; seats: SeatId[]; live: boolean[] };
	/** What evil players chose tonight, in order (the Wraith sees). */
	seen?: { by: SeatId; role: CharacterId; targets: SeatId[]; character?: CharacterId }[];
	/** The Fearmonger chose somebody new tonight. */
	fearChanged?: boolean;
	/** The clues that wishes granted tonight leave, for everyone at dawn. */
	clues?: string[];
	/** How far through the night order tonight has got (the place of the latest step resolved). */
	reached?: number;
	/** Everyone who became a Demon tonight, and the place in the night it happened: each is told just after, and does not act tonight. */
	made?: { seat: SeatId; at: number; /** They act tonight all the same (the Summoner's). */ acts?: boolean }[];
	/** The Pit-Hag made a Demon tonight: tonight's deaths are the Storyteller's choice. */
	arbitrary?: boolean;
	/** The wakes tonight that only told a player their news, with the place each was done. */
	told?: { id: string; order: number }[];
}

export type DeathCause = 'demon' | 'execution' | 'slayer' | 'starpass'
	| 'assassin' | 'godfather' | 'gambler' | 'gossip' | 'moonchild' | 'grandmother' | 'tinker' | 'storyteller'
	| 'gangster' | 'gnome'
	| 'wizard' | 'witch' | 'fang-gu' | 'exile' | 'left' | 'gunslinger' | 'harlot' | 'doomsayer' | 'golem' | 'lycanthrope' | 'acrobat' | 'lleech' | 'harpy' | 'psychopath' | 'boomdandy' | 'riot';

/**
 * A lasting effect of an ability: poisoned, drunk, safe, a Butler's master...
 * Effects are added and ended by events, so the log says exactly when each
 * began and ended. Whether one is in force right now may also depend on its
 * source (see rules.ts, `inForce`).
 */
export type EffectKind =
	/** The Gnome's friend, whom everyone knows; the player the Cacklejack chose today, who is not the one changed tonight. */
	| 'amigo' | 'not-me'
	| 'poisoned' | 'drunk'
	/** The Monk's charge: the Demon cannot kill them tonight. */
	| 'safe-from-demon'
	/** The Innkeeper's guests: nothing can kill them tonight (but the Assassin). */
	| 'safe-tonight'
	/** The Devil's Advocate's client: survives an execution tomorrow. */
	| 'survives-execution'
	/** The Butler's master. */
	| 'master'
	/** The Grandmother's grandchild. */
	| 'grandchild'
	/** A Demon the Exorcist chose: does not wake to act tonight. */
	| 'exorcised'
	/** A choice remembered for "not the same as last night" (Exorcist, Devil's Advocate) or "last night's" (Shabaloth). */
	| 'exorcist-chose'
	/** Made by the Pit-Hag of somebody evil (the official jinxes): the character in the note cannot turn them good. */
	| 'stays-evil' | 'chose-last'
	/** The Po chose no one: three attacks next time. */
	| 'po-charged'
	/** The Moonchild's choice, waiting for tonight; `good` is the target's alignment when chosen. */
	| 'moonchild'
	/** The Witch's curse: dies if they nominate today. */
	| 'cursed'
	/** The Cerenovus: must be "mad" today that they are the character in `note`. */
	| 'mad'
	/** The Evil Twin (by) and the good twin (target). */
	| 'twin'
	/** One of the Juggler's guesses: the target is the character in `note`. */
	| 'juggled'
	/** A Minion the Vigormortis killed: their ability keeps working while dead. (The Bone Collector's choice too, until dusk.) */
	| 'keeps-ability'
	/** The Bureaucrat's choice: their votes count three times today. */
	| 'vote-x3'
	/** The Thief's choice: their votes count minus one today. */
	| 'vote-minus'
	/** The Barista's choice: sober and healthy, with true information, until dusk. */
	| 'sober'
	/** The Barista's other choice: what they do, they do twice until dusk. `note`: a once-a-game ability used (or used before) on the strength of it. */
	| 'twice'
	/** A Minion the Preacher chose: no ability while the Preacher has theirs. */
	| 'preached'
	/** The Lleech's host: it cannot die while they live, and dies with them. */
	| 'host'
	/** The good player who registers as evil while the Lycanthrope has their ability. */
	| 'registers-evil'
	/** The Demon kills nobody tonight (the Lycanthrope, the Princess). */
	| 'no-demon-kill'
	/** Whom the Acrobat chose tonight: drunk or poisoned before dawn, and the Acrobat dies. */
	| 'acrobat'
	/** The Xaan's night has come: every Townsfolk is poisoned until dusk. */
	| 'xaan-night'
	/** An evil player the Bounty Hunter has been shown, each once. */
	| 'bounty'
	/** Whose character the Pixie learned (the character is the note). */
	| 'pixie'
	/** Whom the Harpy made mad: the target must have it that the note's player is evil. */
	| 'harpied'
	/** Whom the Fearmonger chose last. */
	| 'feared'
	/** The Magician guessed the Wraith (the official jinx): if anybody was executed today, the Demon must choose them tonight. */
	| 'demon-must';
export interface Effect {
	kind: EffectKind;
	target: SeatId;
	/** Whose ability; null for the Storyteller's hand. */
	by: SeatId | null;
	/** The ability that made it (for the Storyteller's reminders and the Mathematician). */
	role: CharacterId | 'storyteller';
	/** When it wears off by itself: at the next dusk, the next dawn, never, or at the dusk that starts night n. */
	until: 'dusk' | 'dawn' | 'game' | { dusk: number };
	/** It ends for good when its source dies or stops being this character (the Poisoner's poison). */
	endsWithSource?: boolean;
	/** In force only while its source is alive, sober and healthy; resumes when they are (the Courtier). */
	whileSourceWorks?: boolean;
	/** Anything else the ability needs to remember (the Moonchild: was the target good when chosen). */
	note?: string;
}

/** Something a player has yet to be told about themself, on a night wake: their twin, or a character that changed. */
export interface News {
	seat: SeatId;
	twin?: boolean;
	/** Their own character, as they are to know it (`Seat.believes`), has changed. */
	character?: boolean;
	/** They were dealt this, and the Kazali made them a Minion before they ever woke. */
	dealt?: CharacterId;
	/** Their alignment changed with it, so the page states it. */
	alignment?: boolean;
	/** Players they are to be shown, and what those are (the Nightwatchman who chose them; the King, to the Demon). */
	sees?: { seat: SeatId; as: CharacterId }[];
	/** Whose doing they are to hear of, though not who that is (the Preacher who chose them; that a Widow is in play). */
	words?: CharacterId[];
	/** Their side alone has changed (the Mezepheles). */
	turned?: Alignment;
	/** The Minion ability a Plague Doctor's death gave them. */
	gains?: CharacterId;
	/** Whom the Fearmonger chose, to the Vizier. */
	fears?: SeatId;
	/** What they still think they are: their card shows it until they are told. */
	was?: CharacterId;
	/** The place in tonight's order it happened; absent: before tonight (by day, or at setup). */
	at?: number;
}

export interface GameState {
	/** Lil' Monsta, and who minds it (nobody, before the first night's choice). `keeps`: the Scarlet Woman, for the rest of the game. */
	monsta?: { seat: SeatId | null; night?: number; keeps?: boolean; /** The night the Demon chose it, the Hatter dead: it is minded at once, and kills nobody yet. */ came?: number };
	/** The Atheist's game: no evil characters were dealt. */
	atheist?: boolean;
	/** Whom Riot has chosen by night. */
	riotChose?: SeatId[];
	scriptId: string;
	seats: Seat[];
	/** Who sits where, clockwise from the Storyteller's left. */
	order: SeatId[];
	phase: Phase;
	/** The good player the Fortune Teller reads as the Demon. */
	redHerring: SeatId | null;
	/** The three not-in-play good characters shown to the Demon. */
	bluffs: CharacterId[];
	/** Lasting effects in play: poison, protection, a Butler's master (see Effect). */
	effects: Effect[];
	/** Once-per-game abilities that are gone, as `${seat}:${ability}`. */
	spent: string[];
	night: NightState | null;
	day: DayState | null;
	/** The last player to die by execution, for the Undertaker. */
	lastExecution: { day: number; seat: SeatId; /** Another who died by execution that day (the Butcher). */ also?: SeatId } | null;
	/** The Mastermind's extra day, once the Demon has died by execution. */
	/** `hadikhia`: the official jinx: the dead Al-Hadikhia chooses three good players that night, and it is settled so. */
	mastermind: { day: number; hadikhia?: SeatId } | null;
	/** The Mezepheles's word and the Yaggababble's phrase, as they were told them. */
	secrets?: { seat: SeatId; text: string }[];
	/** The ability the Storyteller made for each Amnesiac, and how near they have guessed. */
	riddles?: { seat: SeatId; name: string; text: string; rule?: Rule; guesses?: { day: number; text: string; heat: Heat }[] }[];
	/** The first good player to say each Mezepheles's word: evil from that night. */
	turning?: { by: SeatId; seat: SeatId }[];
	/** Scarlet Women who became the Demon. */
	caught?: SeatId[];
	/** The Fabled the Storyteller announced for this game (the Storm Catcher names a character). */
	fabled?: { id: string; character?: CharacterId }[];
	/** A player who has just become the Demon and has not been told yet. */
	newDemon: { seat: SeatId; during: 'day' | 'night' } | null;
	/** What players are still to be told (cleared once their wake is done). */
	news?: News[];
	/** The twins' pages show each other's names only, not their characters (the Storyteller's choice, the same for both). */
	twinNamesOnly?: boolean;
	/** The Demons told of a King, each once: `demon:king`. */
	kings?: string[];
	/** The Banshees the Demon killed: dead, they nominate twice a day and their hand counts twice. */
	banshees?: SeatId[];
	/** The Boomdandy was executed, and somebody is still to be pointed at. */
	boom?: { seat: SeatId; survivors: SeatId[] };
	/** The Viziers everyone has been told of. */
	viziers?: SeatId[];
	/** The Hatter died today or tonight, with their ability. */
	party?: boolean;
	/** The Marionette is to come with the Demon (the Summoner). */
	/** The good ability the Demon has by the Boffin. */
	gift?: CharacterId;
	/** When in the night it was chosen, if not at the deal: what wakes them before that waits for the next. */
	giftAt?: { night: number; at: number };
	puppetLater?: boolean;
	/** The Xaan's night: how many Outsiders were dealt. */
	xaan?: number;
	/** A Spy or a Widow has been in play, and is no more: the Damsel stays poisoned (the official jinx). */
	peeped?: boolean;
	/** With a Leviathan on the script: the good players executed so far, each once. */
	goodExecuted?: SeatId[];
}

// ---- information a player is given at night -------------------------------

export type Info =
	/** Washerwoman, Librarian, Investigator: one of these two is this character. */
	| { kind: 'pair'; players: [SeatId, SeatId]; character: CharacterId }
	/** Librarian: there are no Outsiders in play. */
	| { kind: 'none' }
	/** Chef, Empath. */
	| { kind: 'number'; value: number }
	/** Fortune Teller: the two players they chose, and the answer. */
	| { kind: 'fortune'; players: [SeatId, SeatId]; yes: boolean }
	/** Undertaker: the character executed today. */
	| { kind: 'character'; character: CharacterId }
	/** Ravenkeeper: the player they chose and that player's character. Grandmother: the grandchild and their character. */
	| { kind: 'reveal'; player: SeatId; character: CharacterId }
	/** Chambermaid: the two players chosen, and how many woke tonight to use their own ability. */
	| { kind: 'woke'; players: [SeatId, SeatId]; value: number }
	/** Godfather: the Outsiders in play. */
	| { kind: 'characters'; characters: CharacterId[] }
	/** Flowergirl, Town Crier: yes or no. */
	| { kind: 'yesno'; yes: boolean }
	/** Dreamer: the player chosen, and two characters (one good, one evil), one of them theirs. */
	| { kind: 'dream'; player: SeatId; characters: [CharacterId, CharacterId] }
	/** Noble: three players, exactly one of them evil. */
	| { kind: 'trio'; players: [SeatId, SeatId, SeatId] }
	/** Sage: two players, one of them the Demon that killed them. Knight: two players, neither of them the Demon. */
	| { kind: 'players'; players: [SeatId, SeatId] }
	/** Seamstress: the two players chosen, and whether they are on the same team. */
	| { kind: 'same'; players: [SeatId, SeatId]; yes: boolean }
	/** Steward: a good player. High Priestess: the one to talk to. Balloonist: one of another kind than last night's. */
	| { kind: 'seen'; player: SeatId }
	/** Village Idiot: the player chosen, and their side. */
	| { kind: 'side'; player: SeatId; good: boolean }
	/** Shugenja: which way round the nearest evil player sits. */
	| { kind: 'way'; clockwise: boolean }
	/** The Mezepheles's word, the Yaggababble's phrase. */
	| { kind: 'secret'; text: string }
	/** General: who is winning, as the Storyteller judges it. */
	| { kind: 'winning'; side: Alignment | 'neither' }
	/** The Amnesiac: whom they chose, if anybody, and what their ability, which they are not told, says of it. */
	| { kind: 'riddle'; players: SeatId[]; text: string };

// ---- the event log ----------------------------------------------------------

export type GameEvent =
	| { type: 'game-created'; scriptId: string; names: string[] }
	| {
			type: 'characters-assigned';
			seats: { character: CharacterId; believes: CharacterId }[];
			redHerring: SeatId | null;
			bluffs: CharacterId[];
			/** Lil' Monsta is about: nobody is dealt the Demon. */
			monsta?: boolean;
			/** The Atheist's game: no evil characters, and the Storyteller may break the rules. */
			atheist?: boolean;
			fabled?: { id: string; character?: CharacterId }[];
			/** The Marionette comes with the Demon the Summoner makes (the official jinx). */
			puppetLater?: boolean;
	  }
	| { type: 'night-began'; n: number }
	| { type: 'role-shown'; to: SeatId }
	| { type: 'evil-info-shown'; to: SeatId; as: 'minion' | 'demon' }
	/** A player chose someone at night. `effective` is false when drunk, poisoned or the Drunk. */
	| { type: 'chose'; by: SeatId; role: CharacterId; targets: SeatId[]; effective: boolean; character?: CharacterId }
	| { type: 'info-given'; to: SeatId; role: CharacterId; info: Info; truthful: boolean; override: boolean }
	| { type: 'grimoire-shown'; to: SeatId }
	| { type: 'demon-told'; to: SeatId }
	| { type: 'kill-prevented'; target: SeatId; reason: string }
	| { type: 'kill-redirected'; from: SeatId; to: SeatId }
	| { type: 'died'; seat: SeatId; cause: DeathCause; by?: SeatId }
	| { type: 'became-demon'; seat: SeatId; character: CharacterId; via: 'starpass' | 'scarlet-woman' | 'snake-charmer' | 'fang-gu' | 'pit-hag' | 'summoner' | 'barber'; at?: number; keeps?: boolean; /** Summoned dead, the Zombuul has already died once. */ undead?: boolean }
	| { type: 'step-done'; step: string; order?: number }
	| { type: 'step-skipped'; step: string; reason: string; order?: number }
	| { type: 'day-began'; n: number }
	| { type: 'nominated'; nominator: SeatId; nominee: SeatId; /** Under Riot: no vote. */ riot?: true; /** The Butcher's, after the day's first execution. */ again?: true }
	/** Who minds Lil' Monsta, and so is the Demon; `keeps`: the Scarlet Woman, for good. */
	| { type: 'monsta-gone' }
	| { type: 'monsta-comes' }
	| { type: 'monsta-minded'; seat: SeatId; keeps?: boolean }
	/** Riot, with the Banshee, Farmer, Ravenkeeper or Sage about: a good player chosen, who has their ability as if killed. */
	| { type: 'riot-chose'; by: SeatId; seat: SeatId }
	| { type: 'storyteller-executed'; atheist: boolean }
	| { type: 'ability-spent'; seat: SeatId; ability: CharacterId }
	/** The Barista: a once-a-game ability used, or had back, with another use still to come before dusk. */
	| { type: 'ability-again'; seat: SeatId; ability: CharacterId }
	/** The Barista: this wake comes a second time. */
	| { type: 'acts-again'; step: string; order: number }
	/** A dead player regains their ability (the Bone Collector): every once-per-game ability they used is unused again. */
	| { type: 'abilities-restored'; seat: SeatId }
	| {
			type: 'vote-tallied';
			nominee: SeatId;
			voters: SeatId[];
			ghostsSpent: SeatId[];
			/** The Beggar, who votes with a token somebody gave them. */
			tokensSpent?: SeatId[];
			votes: number;
			needed: number;
			outcome: 'on-the-block' | 'tied' | 'not-enough';
			/** Everyone's eyes were closed: only the Storyteller knows how it went. */
			secret?: boolean;
	  }
	| { type: 'executed'; seat: SeatId }
	| { type: 'slayer-shot'; by: SeatId; target: SeatId; hit: boolean }
	/** Nominated today, and says they are the Goblin (true or not). */
	| { type: 'goblin-claimed'; seat: SeatId }
	/** A public guess at the Damsel. `right`: the first guess by a Minion, and it finds a working Damsel. */
	| { type: 'damsel-guessed'; by: SeatId; target: SeatId; right: boolean }
	| { type: 'nominations-opened' }
	| { type: 'seats-swapped'; a: SeatId; b: SeatId; /** The Matron moved them. */ by?: SeatId }
	/** The Storyteller moving tokens by hand, outside the rules. */
	| { type: 'adjusted'; seat: SeatId; alive?: boolean; character?: CharacterId; believes?: CharacterId; ghostVote?: boolean; alignment?: Alignment }
	| { type: 'poison-set'; target: SeatId | null }
	/** The Storyteller showed a Cannibal poisoned by an evil meal a good ability (or none). */
	| { type: 'cannibal-told'; seat: SeatId; character: CharacterId | null }
	/** A Cannibal with the Philosopher's ability has the one they chose with it, until the next meal. */
	/** The word or phrase one of them is to have. */
	| { type: 'secret-set'; seat: SeatId; text: string }
	| { type: 'riddle-set'; seat: SeatId; name: string; text: string; rule?: Rule }
	| { type: 'riddle-guessed'; by: SeatId; text: string; heat: Heat }
	| { type: 'riddle-answered'; by: SeatId; players: SeatId[]; text: string; truthful: boolean }
	| { type: 'wish-made'; by: SeatId; wish: WishId; text?: string; targets: SeatId[]; granted: boolean; price?: WishPrice; clue?: string }
	/** Somebody said it: the Mezepheles's word (the first good player to), or the Yaggababble their own phrase, in public. */
	| { type: 'secret-said'; by: SeatId; whose: SeatId }
	/** The Al-Hadikhia chose three: everyone learns who. And what each of them chose. */
	| { type: 'hadikhia-chose'; by: SeatId; seats: SeatId[] }
	| { type: 'life-chosen'; seat: SeatId; live: boolean }
	/** The Plague Doctor died: the Storyteller has this Minion ability (`acts`), a Minion gains it, or somebody becomes it. */
	| { type: 'plague-gained'; seat: SeatId; character: CharacterId; how: 'acts' | 'gains' | 'becomes'; to?: SeatId; at?: number }
	/** The Magician's public guess at the Wraith. */
	| { type: 'wraith-guessed'; by: SeatId; target: SeatId; right: boolean; /** An Alchemist's guess: at this Minion. */ as?: CharacterId }
	/** The Fearmonger chose somebody new: everyone learns that at dawn, and not who. */
	| { type: 'fear-changed'; by: SeatId }
	/** What the Storyteller did about somebody the Harpy made mad. */
	| { type: 'harpy-judged'; by: SeatId; killed: SeatId[] }
	/** Somebody says they are the Psychopath, and kills (or nothing happens). */
	| { type: 'psychopath-struck'; by: SeatId; target: SeatId; hit: boolean }
	/** Executed, the Psychopath played for their life. */
	| { type: 'roshambo'; seat: SeatId; lost: boolean }
	/** The Boomdandy was executed: who is left, to point; and whom they pointed at. */
	| { type: 'boom'; seat: SeatId; survivors: SeatId[] }
	| { type: 'pointed'; seat: SeatId | null }
	/** Somebody names every Minion and every Demon. */
	| { type: 'evil-guessed'; by: SeatId; minions: SeatId[]; demons: SeatId[]; right: boolean }
	/** Everyone learns who the Vizier is; and the Vizier has a nominee executed at once (or may not). */
	| { type: 'vizier-known'; seat: SeatId }
	| { type: 'vizier-forced'; by: SeatId; nominee: SeatId; done: boolean }
	| { type: 'pixie-gained'; seat: SeatId; character: CharacterId }
	/** The Demon killed the Banshee: everyone learns it at dawn. */
	| { type: 'banshee-woken'; seat: SeatId }
	/** The Cult Leader (or one who says so) asks everyone to join; and one who does. */
	| { type: 'cult-called'; by: SeatId }
	| { type: 'cult-joined'; by: SeatId; seat: SeatId }
	/** The Puzzlemaster's one guess at who is drunk, and the player they were then told is the Demon. */
	| { type: 'puzzle-guessed'; by: SeatId; target: SeatId; right: boolean; shown: SeatId }
	/** The Hatter died today or tonight: the Minions and the Demon may each become another. */
	| { type: 'tea-party'; seat: SeatId }
	/** The Alchemist has this Minion's ability. */
	| { type: 'brewed'; seat: SeatId; character: CharacterId; /** Only thought to be had (the Philosopher, drunk when they chose). */ idle?: boolean; at?: number }
	/** The Boffin's Demon has this good character's ability. */
	| { type: 'gift-set'; character: CharacterId; at?: number }
	/** The living Summoner lost their ability to somebody: the Storyteller has it (the official jinxes). */
	| { type: 'summoner-lent'; seat: SeatId }
	| { type: 'cannibal-gained'; seat: SeatId; character: CharacterId }
	/** A player's alignment changes (the Goon, ...). Their character stays. */
	| { type: 'alignment-changed'; seat: SeatId; alignment: Alignment; /** They are not told. */ quiet?: boolean }
	/** A player's character changes (the Pit-Hag, the Snake Charmer, the Barber, the Philosopher). Alignment changes separately. */
	| { type: 'character-changed'; seat: SeatId; character: CharacterId; believes: CharacterId; by: CharacterId; at?: number }
	/** A Traveller joins the game, sitting just after `after`. */
	| { type: 'traveller-joined'; seat: SeatId; name: string; character: CharacterId; alignment: Alignment; after: SeatId }
	/** The group decides on an exile: who supported it, how many were needed, and whether it passed. */
	| { type: 'exile-decided'; seat: SeatId; supporters: SeatId[]; needed: number; passed: boolean }
	/** A dead player hands the Beggar their vote token: the Beggar learns their side. */
	| { type: 'token-given'; from: SeatId; to: SeatId; shows: Alignment }
	/** Somebody was to be executed, and the Scapegoat is instead. */
	| { type: 'scapegoat'; seat: SeatId; instead: SeatId }
	/** The Ferryman: on the final day every dead player gets their vote back. */
	| { type: 'votes-restored' }
	/** The Judge's ruling on the current nomination. */
	| { type: 'judged'; by: SeatId; nominee: SeatId; verdict: 'pardon' | 'condemn' }
	/** A dead player comes back to life (the Professor, the Shabaloth). */
	| { type: 'revived'; seat: SeatId; by: CharacterId; at?: number }
	/** The Zombuul's first death: they count as dead but live on. */
	| { type: 'seems-dead'; seat: SeatId; cause: DeathCause }
	/** An executed player who does not die (Pacifist, Devil's Advocate, Tea Lady, Sailor, Fool...). */
	| { type: 'survived-execution'; seat: SeatId; reason: string }
	/** The Gossip's public statement, and whether the Storyteller judged it true. */
	| { type: 'gossiped'; by: SeatId; true: boolean }
	/** The Mastermind keeps the game going one more day. */
	| { type: 'mastermind-day'; day: number; hadikhia?: SeatId }
	/** A lasting effect begins. */
	| { type: 'effect-added'; effect: Effect }
	/** Lasting effects end: every one matching all the given fields. */
	| { type: 'effects-ended'; match: Partial<Pick<Effect, 'kind' | 'target' | 'by' | 'role'>> }
	| { type: 'red-herring-set'; seat: SeatId | null }
	/** A player has something to be told at night; `news-told` once they have had that wake. */
	| ({ type: 'news' } & News)
	| { type: 'news-told'; seat: SeatId }
	| { type: 'twin-info-set'; namesOnly: boolean }
	| { type: 'game-over'; winner: Alignment; reason: string }
	| { type: 'note'; text: string };
