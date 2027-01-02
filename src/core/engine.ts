/**
 * engine.ts - the Storyteller's commands, judged against the rules.
 *
 * `perform(state, command)` either refuses with a plain-English reason, or
 * returns the events the command causes. It never half-applies: a command
 * that fails part-way leaves the game untouched.
 *
 * Where the rules leave a choice to the Storyteller (does the Spy register as
 * a Townsfolk? does the Mayor's death bounce? which of the Sailor's pair is
 * drunk?), the command must say. If it does not and the choice really is
 * open, the engine refuses with a `decision` naming what it needs, so the UI
 * can ask and resubmit.
 *
 * Every death goes through one door (`attemptDeath`) and every execution
 * through another (`execute`), so protections, the Mayor, the Fool, the
 * Zombuul and the Scarlet Woman are handled once, in the order the rules give.
 */
import type { Alignment, CharacterId, Composition, DayState, DeathCause, Effect, GameEvent, GameState, Info, Seat, SeatId } from './types.ts';
import { STORYTELLER } from './types.ts';
import { reduce, executionDay } from './state.ts';
import { BRINGS, allowedCompositions, pretendDemon, charactersOfTeam, charDef, getScript, teamAlignment, evilLearnEachOther, MIN_PLAYERS, MAX_PLAYERS } from './script.ts';
import { mayStir,
	thinksDemon, bishopRules, bishopWants, butcherMay, goatFor, amigoOf, gangsterMay, matronMay, MATRON_MOVES, canVote, uses, riddleOf, isDemon, legionWorks, rioting, rioter, mayTryStoryteller, minders, NEVER_MADE, SUMMON_NIGHT, beside, hattable, summonComes, summonable, mustTurn, banshee, votesSecret, secretOf, feared, harpied, vizierLives, mayNominate, poppies, hasWorkingAbility, hostKeeps, hostOf, isDrunk, isDroisoned, isPoisoned, judgeInfo, living, livingDemons, registrations, seat, teamOf,
	canRegisterAsTeam, mustRegisterAsTeam, safeFromDemon, innkeeperProtects, butlerMaster, abilityWorks, teaLady, inForce, GOES_WITH_SOURCE, reallyAlive,
	staysEvil, HERETIC_ALONE, livingNeighbours, nearestTownsfolk, livingResidents, vortoxWorks, goonCatchEvents, tellChoices, hasAbility, GUESSED_BY_ALCHEMIST, UNBREWED, TAKEN_WHOLE, brewable, giftable, giftWake, offFor, isUnaware, misleads, hasNews, twinOptions, isMisled, beliefOptions, vortoxForces, voudonVoting, votesNeeded,
	actsTwice, TWICE_A_NIGHT, TWICE_A_GAME
} from './rules.ts';
import { several } from './words.ts';
import { inLine } from './deal.ts';
import { FABLED } from './scripts/fabled.ts';
import { heatOf } from './rule.ts';
import type { Heat, Rule } from './rule.ts';
import { wishOf } from './wish.ts';
import type { WishPrice } from './wish.ts';
import { characterOf, REVEAL, MINION_INFO, DEMON_INFO, NEW_DEMON, GODFATHER_INFO, EXORCISED, LUNATIC_INFO, LUNATIC, TRAVELLER_INFO, SWEETHEART_WASTED, TOLD, WORD, LIFE, HAND, CAST, TEA, SHEARS, SUMMONER_INFO, byHand, wakesPlayer, nextStep, stepAction } from './night.ts';

/**
 * The Storyteller's rulings on how a Spy or Recluse registers to an ability that looks at good and evil, or at a
 * character. Asked only where it changes what happens; any command that raises the question may carry the answer.
 */
export interface Rulings {
	/** The Tea Lady protects (a neighbour of hers might register either way). */
	teaLady?: boolean;
	/** The Moonchild's choice registers as good. */
	moonchildGood?: boolean;
	/** The Klutz's choice registers as evil. */
	klutzEvil?: boolean;
	/** The Gambler's guess counts as right. */
	gamblerRight?: boolean;
	/** The Golem's nominee registers as the Demon. */
	nomineeIsDemon?: boolean;
	/** The Ogre's choice registers as evil. */
	ogreEvil?: boolean;
	/** The living good player who becomes the Farmer. */
	newFarmer?: SeatId;
	/** Under the Vortox: whom the player the Nightwatchman chose hears is the Nightwatchman, who is not. */
	watchedAs?: SeatId;
	/** The Lycanthrope's choice registers as good. */
	lycanGood?: boolean;
	/** The good player who learns that a Widow is in play. */
	widowTold?: SeatId;
	/** The Townsfolk who turns evil as a Philosopher gains the Bounty Hunter's ability, or nobody (the official jinx). */
	turnsEvil?: SeatId | null;
	/** Who the Damsel a Pit-Hag makes is (the official jinx). */
	damselIs?: SeatId;
	/** Who dies of the Ojo's choice, where that is the Storyteller's to say. */
	ojoDies?: SeatId;
	/** The good player who registers as evil while there is a Lycanthrope. */
	fauxPaw?: SeatId;
	/** The executed Psychopath lost at rock-paper-scissors, and dies. */
	psychoLoses?: boolean;
	/** The three left by the Boomdandy. */
	boomSurvivors?: SeatId[];
	/** What a Plague Doctor's death gives the Storyteller (null: nothing). */
	plague?: Plague | null;
	/** The Alsaahir's guess is right, where somebody might register either way. */
	guessRight?: boolean;
	/** The Scapegoat is executed instead. */
	scapegoat?: boolean;
	/** The side the Beggar learns, of one who might register either way. */
	tokenShows?: Alignment;
	/** A good player voted, where one might register either way (the Vizier). */
	goodVoted?: boolean;
	/** With a Bounty Hunter dealt: the Townsfolk who is evil. */
	evilTownsfolk?: SeatId;
	/** Whom the Puzzlemaster's ability makes drunk, for good. */
	/** Legion: only evil voted, but for somebody who might register as evil. */
	legionFails?: boolean;
	puzzled?: SeatId;
	/** With two or three Village Idiots: which of them is drunk. */
	drunkIdiot?: SeatId;
	/** The player the Puzzlemaster is told is the Demon. */
	puzzleShown?: SeatId;
	/** The Pixie has pretended well enough to have the ability of the one who died. */
	pixieMad?: boolean;
	/** The Politician is the most to blame for their team's loss. */
	politicianBlame?: boolean;
	/** Which Minion becomes which, of those the Engineer chose. */
	engineered?: Record<number, CharacterId>;
	/** Who the Demon is, where the Summoner may not say (a Poppy Grower alive: the official jinx). */
	summonWho?: SeatId;
	/** The Minion that the summoned Lord of Typhon's other neighbour becomes (the official jinx). */
	typhonMinion?: CharacterId;
	/** The new Demon's neighbour who is the Marionette (the official jinx). */
	puppet?: SeatId;
	/** The Minion whose ability the Alchemist has. */
	brew?: CharacterId;
	/** The good character whose ability the Boffin's Demon has. */
	gift?: CharacterId;
	/** The Wizard's wish: is it granted, what does it cost, and what does everyone hear of it at dawn (nothing: '')? */
	wishGranted?: boolean;
	wishPrice?: WishPrice;
	wishClue?: string;
	/** The Townsfolk the Damsel becomes when the Huntsman finds her. */
	newTownsfolk?: CharacterId;
}
const RULINGS = ['teaLady', 'moonchildGood', 'klutzEvil', 'gamblerRight', 'nomineeIsDemon', 'ogreEvil', 'newFarmer', 'watchedAs', 'widowTold', 'turnsEvil', 'damselIs', 'ojoDies', 'fauxPaw', 'newTownsfolk', 'lycanGood', 'evilTownsfolk', 'legionFails', 'puzzled', 'drunkIdiot', 'puzzleShown', 'pixieMad', 'politicianBlame', 'psychoLoses', 'boomSurvivors', 'guessRight', 'goodVoted', 'plague', 'engineered', 'summonWho', 'typhonMinion', 'puppet', 'brew', 'gift', 'wishGranted', 'wishPrice', 'wishClue', 'scapegoat', 'tokenShows'] as const;

export type Command = CommandKind & Rulings;

type CommandKind =
	| { type: 'create'; names: string[]; scriptId?: string }
	| {
			type: 'assign';
			/** Lil' Monsta is about: nobody is dealt it. */
			monsta?: boolean;
			characters: CharacterId[];
			/** Only for the Drunk: the Townsfolk they are told they are. */
			drunkBelieves?: CharacterId;
			/** Only for a Hermit with the Drunk's or the Lunatic's ability (one of them on the script): what they are told they are. */
			hermitBelieves?: CharacterId;
			/** Only for the Marionette: the good character they are told they are (they sit next to the Demon). */
			marionetteBelieves?: CharacterId;
			/** Only for the Lunatic: the Demon they are told they are (default: the Demon in play). */
			lunaticBelieves?: CharacterId;
			/** Only for the Evil Twin: the good player who is their twin. */
			evilTwin?: SeatId;
			redHerring?: SeatId | null;
			bluffs: CharacterId[];
			/** Allow team counts that differ from the standard table. */
			allowNonstandard?: boolean;
			/** The Fabled the Storyteller announces (the Storm Catcher names a good character). */
			fabled?: { id: string; character?: CharacterId }[];
	  }
	| { type: 'begin' }
	/**
	 * Resolve a step with nothing to choose (evil team info, Spy, a new Demon being told, the Moonchild's curse).
	 * `exorcised` (and `regurgitate`) answer the Storyteller's question when the Exorcist chose a Pukka that has an earlier victim, or a
	 * Shabaloth that has dead players it chose last night: 'acts' (the death or regurgitation that does not need the Demon to choose happens
	 * anyway) or 'idle' (the Demon does not wake, so nothing happens).
	 */
	| { type: 'acknowledge'; mayorRedirect?: SeatId | null; exorcised?: 'acts' | 'idle'; regurgitate?: SeatId | null }
	/**
	 * Resolve a choosing step. One player (`target`) or several (`targets`), a
	 * character (`character`), or no one (`none`), as the ability asks. The rest
	 * answer the Storyteller's questions: whom the Mayor's death bounces to, which
	 * Minion catches a starpass, which of a pair is drunk (Sailor, Innkeeper), whom
	 * the Shabaloth regurgitates.
	 */
	| {
			type: 'choose';
			target?: SeatId;
			targets?: SeatId[];
			/** (the Engineer's Minions together: `poisoner+spy`) */
			character?: CharacterId;
			none?: boolean;
			mayorRedirect?: SeatId | null;
			newDemon?: SeatId;
			drunk?: SeatId;
			regurgitate?: SeatId | null;
			/** The Vigormortis killed a Minion between two Townsfolk: which one is poisoned. */
			poisonNeighbour?: SeatId;
			/** The Barista: sober and healthy, or acting twice. */
			barista?: 'sober' | 'twice';
			/** The Harlot's choice: did they agree to show their character, and do both die? */
			harlot?: 'refused' | 'shown' | 'both-die';
			/** A player becomes the Evil Twin (the Pit-Hag, the Barber, the Apprentice): the good player who is their twin. */
			evilTwin?: SeatId;
			/** A player becomes the Drunk, Lunatic or Marionette (by seat): what they are to think they are. */
			beliefs?: Record<number, CharacterId>;
	  }
	/**
	 * Resolve an information step. `override` allows false info to a sober, healthy player. `redHerring` answers the
	 * question asked of a Fortune Teller made mid-game, before their first answer.
	 */
	| { type: 'tell'; info: Info; override?: boolean; redHerring?: SeatId }
	| { type: 'skip'; reason: string }
	/** The Mayor stops the riot (the official jinx). */
	| { type: 'stop-riot'; by: SeatId }
	| { type: 'end-night' }
	| { type: 'open-nominations' }
	/** Two players change places in the circle (the Storyteller moving people mid-game). */
	| { type: 'swap-seats'; a: SeatId; b: SeatId }
	| { type: 'nominate'; nominator: SeatId; nominee: SeatId; nominatorIsTownsfolk?: boolean; executionSurvives?: boolean }
	| { type: 'vote'; voters: SeatId[] }
	| { type: 'slay'; by: SeatId; target: SeatId; targetIsDemon?: boolean }
	/** Nominated today, they say they are the Goblin: if so, and executed today, their team wins. */
	| { type: 'claim-goblin'; by: SeatId }
	/** Somebody publicly guesses who the Damsel is. Only the first guess by a Minion counts. */
	| { type: 'guess-puzzle'; by: SeatId; target: SeatId }
	/** The Amnesiac's ability, as the Storyteller makes it; their guess at it, once a day; and one that is used by day. */
	| { type: 'amnesiac-set'; seat: SeatId; name: string; text: string; rule?: Rule }
	| { type: 'amnesiac-guess'; by: SeatId; text: string; rule?: Rule; heat: Heat }
	| { type: 'amnesiac-ask'; by: SeatId; players: SeatId[]; text: string }
	| { type: 'cult'; by: SeatId }
	| { type: 'join-cult'; by: SeatId; seat: SeatId }
	/** The Storyteller deals with whoever the Harpy made mad: neither, one or both of the two die. */
	| { type: 'harpy'; by: SeatId; kill: SeatId[] }
	| { type: 'psychopath'; by: SeatId; target: SeatId }
	/** After the Boomdandy: whoever most point at (null: nobody dies of it). */
	| { type: 'point'; target: SeatId | null }
	| { type: 'guess-evil'; by: SeatId; minions: SeatId[]; demons: SeatId[] }
	/** The Vizier: whoever was voted on last is executed at once, if anybody good voted. */
	| { type: 'force-execution'; by: SeatId }
	/** Somebody said the word of the Mezepheles in seat `whose`; or the Yaggababble (`by` and `whose` the same) their phrase, in public. */
	| { type: 'said-secret'; by: SeatId; whose: SeatId }
	/** The Magician's guess at the Wraith (the official jinx). */
	| { type: 'guess-wraith'; by: SeatId; target: SeatId }
	| { type: 'guess-damsel'; by: SeatId; target: SeatId }
	/** Dusk: the player on the block is executed. `executionSurvives` answers the Pacifist. */
	| { type: 'end-day'; executionSurvives?: boolean }
	/** The Gossip's public statement, judged true or false by the Storyteller. */
	| { type: 'gossip'; by: SeatId; true: boolean }
	/** A dead Moonchild publicly chooses a living player. */
	| { type: 'moonchild'; by: SeatId; target: SeatId }
	/** The Storyteller decides the Tinker dies. */
	| { type: 'tinker'; seat: SeatId }
	/** The Juggler's first day: up to five public guesses of players' characters. */
	| { type: 'juggle'; by: SeatId; guesses: { player: SeatId; character: CharacterId }[] }
	/** A dead Klutz publicly chooses a living player: if evil, good loses. */
	| { type: 'klutz'; by: SeatId; target: SeatId }
	/** The Storyteller executes a player for breaking madness (the Mutant, the Cerenovus): the day's execution. */
	| { type: 'madness'; seat: SeatId; mayorRedirect?: SeatId | null }
	/** The Pit-Hag made a Demon tonight: the Storyteller kills whom they choose. */
	| { type: 'storyteller-kill'; seat: SeatId }
	/** A Traveller joins, sitting just after `after`: the player picks the character, the Storyteller the alignment. */
	| { type: 'traveller-joins'; name: string; character: CharacterId; alignment: Alignment; after: SeatId }
	/** A Traveller leaves the game. */
	| { type: 'traveller-leaves'; seat: SeatId }
	/** The group decides whether to exile a Traveller: anyone may support it, the dead too. `deviantFunny` answers for the Deviant. */
	| { type: 'exile'; traveller: SeatId; supporters: SeatId[]; deviantFunny?: boolean } & Rulings
	/** The Gunslinger shoots a player who voted in the day's first vote. */
	| { type: 'gunslinger'; by: SeatId; target: SeatId }
	/** The Doomsayer: a living player calls it, and the Storyteller kills a living player of the caller's team. */
	| { type: 'doomsayer'; by: SeatId; victim: SeatId }
	/** The Ferryman: the final day; every dead player gets their vote back. */
	| { type: 'ferryman' }
	/** The Judge pardons or condemns the latest nomination's nominee. */
	| { type: 'judge'; by: SeatId; verdict: 'pardon' | 'condemn' }
	/** A dead player gives the Beggar their vote token. */
	| { type: 'give-token'; from: SeatId; to: SeatId }
	/** The Matron has two players swap seats: up to three times a day. */
	| { type: 'matron'; by: SeatId; a: SeatId; b: SeatId }
	/** The Gangster kills a living neighbour, once a day: the other one has agreed. */
	| { type: 'gangster'; by: SeatId; target: SeatId }
	/** Everyone learns the Gnome's friend; and the Gnome kills whoever has just nominated them. */
	| { type: 'gnome-amigo'; by: SeatId; target: SeatId }
	| { type: 'gnome'; by: SeatId }
	/** The Cacklejack's choice by day: somebody else changes tonight. */
	| { type: 'cacklejack'; by: SeatId; target: SeatId }
	| { type: 'note'; text: string }
	/** The Storyteller shows a Cannibal poisoned by an evil meal a good character's ability (a false one: they are poisoned), or none. */
	| { type: 'cannibal-tell'; seat: SeatId; character: CharacterId | null }
	/**
	 * The Storyteller moving tokens by hand: fixing a mistake, or ruling on
	 * something the engine does not model. Logged, never checked against
	 * the rules beyond "is this a real seat and character".
	 */
	| { type: 'adjust'; seat: SeatId; alive?: boolean; character?: CharacterId; believes?: CharacterId; alignment?: Alignment; ghostVote?: boolean; evilTwin?: SeatId }
	| { type: 'set-poison'; target: SeatId | null }
	| { type: 'set-red-herring'; seat: SeatId | null }
	/** Whether the twins' pages show each other's characters as well as their names (both alike). */
	| { type: 'set-twin-info'; namesOnly: boolean };

export type Result =
	| { ok: true; events: GameEvent[]; state: GameState }
	| { ok: false; error: string; decision?: string };

class RuleError extends Error {
	decision?: string;
	constructor(message: string, decision?: string) {
		super(message);
		this.decision = decision;
	}
}

const refuse = (msg: string, decision?: string): never => {
	throw new RuleError(msg, decision);
};

/** A command in progress: events emitted so far, and the state they produce. */
interface Tx {
	state: GameState;
	events: GameEvent[];
	/** The Storyteller's answers carried by the command (see Command). */
	answers: { mayorRedirect?: SeatId | null; executionSurvives?: boolean } & Rulings;
	/** The Mayor's bounce was used (a redirect given but never used is refused). */
	redirected: boolean;
	/** At night, the place of the step this command resolves: a character or Demon made now acts or is told just after it. */
	place: number;
	/** At night, whose step this command resolves. */
	actor: SeatId | null;
	/** The Storyteller acts in it, for a dead Plague Doctor. */
	hand?: boolean;
	/** It is the second of two wakes the Barista gave them. */
	again?: boolean;
}

function emit(tx: Tx, e: GameEvent) {
	// What lasts goes with the ability that made it, and with whoever has that ability (the one place this is decided).
	if (e.type === 'effect-added' && e.effect.by !== null) {
		if (GOES_WITH_SOURCE.has(e.effect.role) && e.effect.kind !== 'chose-last') e = { ...e, effect: { ...e.effect, endsWithSource: true, whileSourceWorks: true } };
		else if (e.effect.role === 'puzzlemaster') e = { ...e, effect: { ...e.effect, endsWithSource: true, whileSourceWorks: true } };
	}
	// A Sweetheart drunk or poisoned at the moment they die (by any means, the Storyteller's hand too) makes no one
	// drunk, now or later: judged here, before the death ends any effect.
	const dies = e.type === 'died' ? e.seat : e.type === 'adjusted' && e.alive === false ? e.seat : null;
	const wasted = dies !== null && tx.state.seats[dies].alive && hasAbility(tx.state, dies, 'sweetheart') && offFor(tx.state, dies, 'sweetheart');
	// The Barista: used once, and there is another use of it to come before dusk.
	if (e.type === 'ability-spent' && TWICE_A_GAME.has(e.ability) && actsTwice(tx.state, e.seat) && !tx.state.effects.some((x) => x.kind === 'twice' && x.target === (e as { seat: SeatId }).seat && x.note)) e = { ...e, type: 'ability-again' };
	// The Heretic, dead or alive: whoever would win has lost. (The one door the end of a game goes through.)
	if (e.type === 'game-over') {
		const h = hereticOf(tx.state);
		if (h !== null) e = { ...e, winner: e.winner === 'good' ? 'evil' : 'good', reason: `${e.reason} But ${tx.state.seats[h].name} is the Heretic: who would have won has lost.` };
	}
	// The Politician, most to blame for their own team's loss, changes sides and wins (dead or alive).
	if (e.type === 'game-over') for (const p of tx.state.seats) {
		const s: GameState = tx.state, over: Extract<GameEvent, { type: 'game-over' }> = e;
		if (p.alignment === over.winner || !hasAbility(s, p.id, 'politician') || offFor(s, p.id, 'politician') || (over.winner === 'good' && staysEvil(s, p.id))) continue;
		if (tx.answers.politicianBlame === undefined) refuse(`${over.winner === 'good' ? 'Good' : 'Evil'} wins. Is ${p.name}, the Politician, the most to blame for ${over.winner === 'good' ? 'evil' : 'good'} losing? Then they change sides and win too.`, 'politicianBlame');
		if (!tx.answers.politicianBlame) continue;
		emit(tx, { type: 'alignment-changed', seat: p.id, alignment: over.winner });
		e = { ...over, reason: `${over.reason} ${p.name}, the Politician, did the most to lose it: they change sides, and win.` };
	}
	tx.events.push(e);
	tx.state = reduce(tx.state, e);
	if (wasted) {
		emit(tx, { type: 'ability-spent', seat: dies!, ability: SWEETHEART_WASTED });
		emit(tx, { type: 'note', text: `${tx.state.seats[dies!].name}, the Sweetheart, died drunk or poisoned: no one becomes drunk.` });
	}
}

/** The Heretic, if one turns the end of the game round: dead or alive, but not drunk or poisoned. */
const hereticOf = (s: GameState): SeatId | null => s.seats.find((x) => hasAbility(s, x.id, 'heretic') && (x.character === 'heretic' || x.character === 'hermit' || x.alive) && !isDroisoned(s, x.id))?.id ?? null;

/**
 * The seats the Courtier or Philosopher may make drunk by choosing this character: everyone who holds it, dead or
 * alive (the Philosopher, `by`, apart). With more than one, the Storyteller says which.
 */
export function holdersOf(state: GameState, kind: 'courtier' | 'philosopher', by: SeatId, character: CharacterId): SeatId[] {
	return state.seats.filter((x) => x.character === character && !(kind === 'philosopher' && x.id === by)).map((x) => x.id);
}

/** The one of them who is drunk (null: no one holds it). A choice between two or more is the Storyteller's. */
function drunkHolder(tx: Tx, holders: SeatId[], character: CharacterId, chosen: SeatId | undefined): SeatId | null {
	if (holders.length < 2) return holders[0] ?? null;
	if (chosen === undefined || !holders.includes(chosen)) {
		const names = holders.map((h) => tx.state.seats[h].name + (tx.state.seats[h].alive ? '' : ' (dead)')).join(' and ');
		refuse(`${names} each hold the ${charDef(getScript(tx.state.scriptId), character).name}. Which one of them is drunk?`, 'drunk');
	}
	return chosen!;
}

export function perform(state: GameState, cmd: Command): Result {
	const answers: Tx['answers'] = {};
	if ('mayorRedirect' in cmd) answers.mayorRedirect = cmd.mayorRedirect;
	if ('executionSurvives' in cmd) answers.executionSurvives = cmd.executionSurvives;
	for (const k of RULINGS) if (k in cmd) Object.assign(answers, { [k]: cmd[k] });
	const step = state.phase.kind === 'night' ? nextStep(state) : null;
	const tx: Tx = { state, events: [], answers, redirected: false, place: step?.order ?? 0, actor: step?.seat ?? null, ...(step?.kind.startsWith(HAND) ? { hand: true } : {}), ...(step?.id.endsWith(':again') ? { again: true } : {}) };
	try {
		if (state.phase.kind === 'over' && cmd.type !== 'note') refuse('The game is over.');
		handle(tx, cmd);
		brews(tx, cmd);
		legionRises(tx, state);
		// A twin pairing ends when its Evil Twin is something else.
		for (const e of tx.state.effects.filter((x) => x.kind === 'twin' && x.by !== null && !hasAbility(tx.state, x.by, 'evil-twin'))) {
			emit(tx, { type: 'effects-ended', match: { kind: 'twin', by: e.by } });
		}
		// Twins who have come to be on one side: the Evil Twin has another.
		for (const e of tx.state.effects.filter((x) => x.kind === 'twin' && x.by !== null)) {
			const [one, two] = [tx.state.seats[e.by!], tx.state.seats[e.target]];
			if (tx.state.phase.kind === 'over' || one.alignment !== two.alignment || !one.alive || !two.alive) continue;
			emit(tx, { type: 'effects-ended', match: { kind: 'twin', by: e.by } });
			newEvilTwin(tx, one.id, 'evilTwin' in cmd ? cmd.evilTwin : undefined);
		}
		acrobatFalls(tx);
		lleechFollows(tx);
		puzzleSet(tx);
		// Whoever comes to be the character a Philosopher has the ability of is drunk.
		for (const p of tx.state.seats) if (p.character === 'philosopher' && p.gained && !p.gained.idle && tx.state.phase.kind !== 'over' && !tx.state.effects.some((e) => e.role === 'philosopher' && e.by === p.id && e.kind === 'drunk')) {
			const x = tx.state.seats.find((q) => q.id !== p.id && q.character === p.gained!.character);
			if (x) emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: x.id, by: p.id, role: 'philosopher', until: 'game', whileSourceWorks: true } });
		}
		demonKnowsKing(tx);
		// Some wins wait on something else changing (the Evil Twin made drunk with the Demon already dead): look again.
		if (tx.state.phase.kind === 'day' || tx.state.phase.kind === 'night') checkWin(tx);
		if (answers.mayorRedirect !== undefined && answers.mayorRedirect !== null && !tx.redirected) refuse('Only an attack on a working Mayor can be redirected.');
		return { ok: true, events: tx.events, state: tx.state };
	} catch (err) {
		if (err instanceof RuleError) return { ok: false, error: err.message, decision: err.decision };
		throw err;
	}
}

/** What nobody can be left to think they have: it would show at once that they do not. */
export const NEVER_FEIGNED: ReadonlySet<CharacterId> = new Set(['evil-twin', 'boffin', 'summoner', 'spy', 'widow', 'wraith', 'marionette', 'mastermind', 'vizier']);
/** The Alchemist's Minion ability and the Boffin's gift, as soon as there is an Alchemist or a Boffin. */
function brews(tx: Tx, cmd: Command) {
	if (tx.state.phase.kind === 'over' || !tx.state.seats.some((x) => x.believes === 'alchemist' || x.character === 'boffin')) return;
	const name = (c: CharacterId) => charDef(getScript(tx.state.scriptId), c).name;
	for (const x of tx.state.seats.filter((q) => q.character === 'alchemist' && !q.gained)) {
		const from = brewable(tx.state.scriptId, tx.state.seats.filter((q) => q.id !== x.id).flatMap((q) => [q.character, ...(tx.state.puppetLater ? ['marionette'] : [])]));
		if (!from.length) continue;
		const c = tx.answers.brew;
		if (c === undefined || !from.includes(c)) refuse(`${x.name} is the Alchemist. Which Minion\u2019s ability do they have?`, 'brew');
		emit(tx, { type: 'brewed', seat: x.id, character: c!, ...(tx.state.phase.kind === 'night' ? { at: tx.place } : {}) });
		if (tx.state.phase.kind !== 'setup' && !hasNews(tx.state, x.id)) emit(tx, { type: 'news', seat: x.id, words: ['alchemist'], ...(tx.state.phase.kind === 'night' ? { at: tx.place } : {}) });
	}
	// (one who only thinks they are the Alchemist is told a Minion too, whose ability never works)
	for (const x of tx.state.seats.filter((q) => q.believes === 'alchemist' && q.character !== 'alchemist' && !q.gained)) {
		const from = brewable(tx.state.scriptId, tx.state.seats.map((q) => q.character)).filter((c) => !NEVER_FEIGNED.has(c)), c = tx.answers.brew;
		if (!from.length) continue;
		if (c === undefined) refuse(`${x.name} thinks they are the Alchemist. Which Minion\u2019s ability do they think they have?`, 'brew');
		emit(tx, { type: 'brewed', seat: x.id, character: from.includes(c!) ? c! : from[0], ...(tx.state.phase.kind === 'night' ? { at: tx.place } : {}) });
	}
	// (paired as soon as they have it: the twin is an evil player)
	for (const x of tx.state.seats) if (x.character === 'alchemist' && x.gained?.character === 'evil-twin' && x.alive && !tx.state.effects.some((e) => e.kind === 'twin' && e.by === x.id)) newEvilTwin(tx, x.id, 'evilTwin' in cmd ? cmd.evilTwin : undefined);
	if (tx.state.gift === undefined && tx.state.seats.some((x) => x.alive && (x.character === 'boffin' || x.gained?.character === 'boffin'))) {
		const from = giftable(tx.state.scriptId, tx.state.seats.map((x) => x.character)), c = tx.answers.gift;
		if (!from.length) return;
		if (c === undefined || !from.includes(c)) refuse('There is a Boffin: the Demon has the ability of a good character not in play. Which one?', 'gift');
		emit(tx, { type: 'gift-set', character: c!, ...(tx.state.phase.kind === 'night' ? { at: tx.place } : {}) });
	}
}

/** The Puzzlemaster makes one player drunk, for good, as soon as there is one. */
function puzzleSet(tx: Tx) {
	const s = tx.state;
	if (s.phase.kind === 'over') return;
	for (const p of s.seats) {
		if (!(p.character === 'puzzlemaster' || hasAbility(s, p.id, 'puzzlemaster')) || s.effects.some((e) => e.role === 'puzzlemaster' && e.by === p.id)) continue;
		const who = tx.answers.puzzled;
		if (who === undefined || !s.seats[who] || who === p.id) refuse(`${p.name} ${p.character === 'puzzlemaster' ? 'is the Puzzlemaster' : 'has the Puzzlemaster\u2019s ability'}: one player is drunk for the rest of the game. Who?`, 'puzzled');
		emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: who!, by: p.id, role: 'puzzlemaster', until: 'game' } });
	}
}

/** The Puzzlemaster's one guess at who is drunk: right, they are told the Demon; wrong, somebody else. */
function guessPuzzle(tx: Tx, by: SeatId, target: SeatId) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, by);
	validTarget(s, target);
	const p = seat(s, by);
	if (!p.alive || !hasAbility(s, by, 'puzzlemaster')) refuse('Only a living Puzzlemaster guesses who is drunk.');
	if (s.spent.includes(`${by}:puzzlemaster`)) refuse(`${p.name} has made their one guess.`);
	const right = s.effects.some((e) => e.role === 'puzzlemaster' && e.by === by && e.target === target), shown = tx.answers.puzzleShown;
	if (shown === undefined || !s.seats[shown]) refuse(isDroisoned(s, by) ? `${p.name} is drunk or poisoned. Tell them anybody is the Demon.` : right ? `${p.name} is right. Tell them who the Demon is.` : `${p.name} is wrong. Tell them that somebody is the Demon who is not.`, 'puzzleShown');
	if (!isDroisoned(s, by)) {
		if (right && !canRegisterAsTeam(s, shown!, 'demon')) refuse(`${p.name} guessed right, and must be told the Demon.`, 'puzzleShown');
		if (!right && mustRegisterAsTeam(s, shown!, 'demon')) refuse(`${p.name} guessed wrong, and must not be told the Demon.`, 'puzzleShown');
	}
	emit(tx, { type: 'puzzle-guessed', by, target, right, shown: shown! });
}

/** Once a day, anybody alive may say they are the Cult Leader and ask everyone to join. */
function callCult(tx: Tx, by: SeatId) {
	const s = tx.state, day = requireDay(s);
	validTarget(s, by);
	if (!seat(s, by).alive) refuse('Dead players cannot use day abilities.');
	if (day.cults?.some((c) => c.by === by)) refuse(`${seat(s, by).name} has already asked today.`);
	emit(tx, { type: 'cult-called', by });
	cultWins(tx, by);
}
function joinCult(tx: Tx, by: SeatId, who: SeatId) {
	const s = tx.state, day = requireDay(s), cult = day.cults?.find((c) => c.by === by);
	validTarget(s, who);
	if (!cult) refuse('They have not asked anyone to join a cult today.');
	if (who === by || cult!.joined.includes(who)) refuse(`${seat(s, who).name} is in the cult already.`);
	emit(tx, { type: 'cult-joined', by, seat: who });
	cultWins(tx, by);
}
/** Every good player, dead or alive, has joined a true Cult Leader: their team wins. */
function cultWins(tx: Tx, by: SeatId) {
	const s = tx.state, joined = s.day!.cults!.find((c) => c.by === by)!.joined;
	if (!hasWorkingAbility(s, by, 'cult-leader') || s.seats.some((x) => x.alignment === 'good' && x.id !== by && !joined.includes(x.id))) return;
	emit(tx, { type: 'game-over', winner: s.seats[by].alignment, reason: `Every good player joined ${s.seats[by].name}’s cult.` });
}

/** Whom the Acrobat chose is drunk or poisoned: the Acrobat, with their ability, dies. */
function acrobatFalls(tx: Tx) {
	if (tx.state.phase.kind !== 'night') return;
	for (const e of tx.state.effects.filter((x) => x.kind === 'acrobat' && x.by !== null)) {
		const s = tx.state as GameState;
		if (s.phase.kind !== 'night' || !hasWorkingAbility(s, e.by!, 'acrobat') || !(isDrunk(s, e.target) || isPoisoned(s, e.target))) continue;
		emit(tx, { type: 'effects-ended', match: { kind: 'acrobat', by: e.by } });
		attemptDeath(tx, e.by!, { cause: 'acrobat' });
	}
}

/** The Lleech dies when its host is dead (while it has its ability). */
function lleechFollows(tx: Tx, executed = false) {
	for (const x of tx.state.seats) {
		const s = tx.state;
		if (s.phase.kind !== 'night' && s.phase.kind !== 'day') return;
		const h = hostOf(s, x.id);
		// (one the Innkeeper keeps safe tonight dies at dawn instead)
		if (h === null || innkeeperProtects(s, x.id) || !s.seats[x.id].alive || reallyAlive(s, h) || !abilityWorks(s, x.id, 'lleech')) continue;
		// (the official jinx: the host executed with a living Mastermind, and the Lleech lives without its ability)
		if (executed && s.seats.some((m) => abilityWorks(s, m.id, 'mastermind'))) {
			emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: x.id, by: null, role: 'mastermind', until: 'game' } });
			emit(tx, { type: 'note', text: `The Lleech\u2019s host was executed with a Mastermind alive: ${s.seats[x.id].name} lives on, without its ability.` });
			continue;
		}
		die(tx, x.id, 'lleech');
	}
}

/** The Demon knows who the King is: told on a wake, once the King has their ability, and so is each Demon after it. */
function demonKnowsKing(tx: Tx) {
	const s = tx.state;
	if (s.phase.kind !== 'night' && s.phase.kind !== 'day') return;
	for (const k of s.seats) {
		if (!abilityWorks(s, k.id, 'king')) continue;
		for (const d of s.seats) if (d.alive && d.id !== k.id && isDemon(s, d.id) && !s.kings?.includes(`${d.id}:${k.id}`)) emit(tx, { type: 'news', seat: d.id, sees: [{ seat: k.id, as: 'king' }], ...(s.phase.kind === 'night' ? { at: tx.place } : {}) });
	}
}

function handle(tx: Tx, cmd: Command) {
	const s = tx.state;
	switch (cmd.type) {
		case 'create': return create(tx, cmd);
		case 'assign': return assign(tx, cmd);
		case 'begin':
			if (s.phase.kind !== 'setup' || !s.seats.length || !s.seats[0].character) refuse('Assign characters first.');
			return emit(tx, { type: 'night-began', n: 1 });
		case 'acknowledge':
		case 'choose':
		case 'tell':
		case 'skip':
			return nightCommand(tx, cmd);
		case 'end-night': {
			if (s.phase.kind !== 'night') refuse('It is not night.');
			const pending = nextStep(s);
			if (pending) refuse(`Someone still has to wake: ${describeStep(s, pending.kind, pending.seat)}.`);
			// Everyone learns who the Vizier is, but with an Alsaahir or an Investigator in play (the official jinxes).
			if (!s.seats.some((x) => ['alsaahir', 'investigator'].includes(x.character))) for (const x of s.seats) if (x.alive && hasAbility(s, x.id, 'vizier') && !s.viziers?.includes(x.id)) emit(tx, { type: 'vizier-known', seat: x.id });
			return emit(tx, { type: 'day-began', n: s.night!.n });
		}
		case 'swap-seats': {
			if (!s.seats.length) refuse('Create the game first.');
			validTarget(s, cmd.a);
			validTarget(s, cmd.b);
			if (cmd.a === cmd.b) refuse('Choose two different players.');
			return emit(tx, { type: 'seats-swapped', a: cmd.a, b: cmd.b });
		}
		case 'open-nominations': {
			const day = requireDay(s);
			if (s.boom) refuse('First everyone points: the Boomdandy was executed.');
			if (day.stage === 'nominations') refuse('Nominations are already open.');
			return emit(tx, { type: 'nominations-opened' });
		}
		case 'nominate': return nominate(tx, cmd);
		case 'vote': return vote(tx, cmd);
		case 'slay': return slay(tx, cmd);
		case 'claim-goblin': return claimGoblin(tx, cmd.by);
		case 'harpy': return harpy(tx, cmd.by, cmd.kill);
		case 'psychopath': return psychopath(tx, cmd.by, cmd.target);
		case 'point': return point(tx, cmd.target);
		case 'guess-evil': return guessEvil(tx, cmd);
		case 'force-execution': return forceExecution(tx, cmd.by);
		case 'said-secret': return saidSecret(tx, cmd.by, cmd.whose);
		case 'guess-wraith': return guessWraith(tx, cmd.by, cmd.target);
		case 'amnesiac-set': return riddleSet(tx, cmd);
		case 'amnesiac-guess': return riddleGuess(tx, cmd);
		case 'amnesiac-ask': return riddleAsk(tx, cmd);
		case 'guess-puzzle': return guessPuzzle(tx, cmd.by, cmd.target);
		case 'cult': return callCult(tx, cmd.by);
		case 'join-cult': return joinCult(tx, cmd.by, cmd.seat);
		case 'guess-damsel': return guessDamsel(tx, cmd.by, cmd.target);
		case 'stop-riot': return stopRiot(tx, cmd.by);
		case 'end-day': return endDay(tx);
		case 'gossip': return gossip(tx, cmd);
		case 'moonchild': return moonchild(tx, cmd);
		case 'tinker': {
			if (s.phase.kind !== 'day' && s.phase.kind !== 'night') refuse('The game has not begun.');
			validTarget(s, cmd.seat);
			if (!abilityWorks(s, cmd.seat, 'tinker') || !s.seats[cmd.seat].alive) refuse(`${s.seats[cmd.seat].name} is not a living Tinker with their ability.`);
			attemptDeath(tx, cmd.seat, { cause: 'tinker' });
			return;
		}
		case 'juggle': return juggle(tx, cmd);
		case 'traveller-joins': return travellerJoins(tx, cmd);
		case 'traveller-leaves': {
			if (s.phase.kind !== 'day' && s.phase.kind !== 'night') refuse('The game has not begun.');
			validTarget(s, cmd.seat);
			if (!s.seats[cmd.seat].traveller) refuse('Only a Traveller can leave the game.');
			if (!s.seats[cmd.seat].alive) refuse('They are already dead.');
			emit(tx, { type: 'died', seat: cmd.seat, cause: 'left' });
			return checkWin(tx);
		}
		case 'exile': return exile(tx, cmd);
		case 'gunslinger': return gunslinger(tx, cmd);
		case 'judge': return judge(tx, cmd);
		case 'give-token': return giveToken(tx, cmd);
		case 'matron': return matron(tx, cmd);
		case 'gangster': return gangster(tx, cmd);
		case 'gnome-amigo': return gnomeAmigo(tx, cmd);
		case 'gnome': return gnome(tx, cmd.by);
		case 'cacklejack': return cacklejack(tx, cmd);
		case 'doomsayer': {
			requireDay(s);
			if (!s.fabled?.some((f) => f.id === 'doomsayer')) refuse('The Doomsayer is not in play.');
			validTarget(s, cmd.by);
			validTarget(s, cmd.victim);
			if (!s.seats[cmd.by].alive) refuse('Only living players call on the Doomsayer.');
			if (living(s).length < 4) refuse('With three or fewer alive, the Doomsayer cannot be used.');
			if (s.spent.includes(`${cmd.by}:doomsayer`)) refuse('Each player calls on the Doomsayer once.');
			if (!s.seats[cmd.victim].alive || s.seats[cmd.victim].alignment !== s.seats[cmd.by].alignment) refuse('The Doomsayer kills a living player of the caller\u2019s team.');
			emit(tx, { type: 'ability-spent', seat: cmd.by, ability: 'doomsayer' });
			// The Storyteller picks someone who can die: one who is protected is not a choice (and the call is not spent).
			if (!attemptDeath(tx, cmd.victim, { cause: 'doomsayer' })) refuse(`${s.seats[cmd.victim].name} cannot die just now. Choose someone of that team who can.`);
			return checkWin(tx);
		}
		case 'ferryman':
			requireDay(s);
			if (!s.fabled?.some((f) => f.id === 'ferryman')) refuse('The Ferryman is not in play.');
			if (s.spent.includes('-1:ferryman')) refuse('The Ferryman comes once, on the final day.');
			emit(tx, { type: 'ability-spent', seat: -1, ability: 'ferryman' });
			return emit(tx, { type: 'votes-restored' });
		case 'klutz': return klutz(tx, cmd);
		case 'madness': {
			// By day, or at night: the Storyteller may execute for madness at any time, and it is always the day's one execution
			// (at night, the day just ended).
			if (s.phase.kind === 'night' && s.night) {
				validTarget(s, cmd.seat);
				if (s.night.n < 2) refuse('No day has passed yet, so no one can have broken madness.');
				// (A game saved before `dayExecuted` existed: a death by execution on that day still counts.)
				const had = s.night.dayExecuted ?? (s.lastExecution?.day === s.night.n - 1 ? s.lastExecution.seat : null);
				if (had !== null) refuse('Someone was already executed on the day that has just ended.');
				if (!s.seats[cmd.seat].alive) refuse('Only a living player can be executed for madness.');
				// A working Mayor executed for madness at night dies at night, so the death may bounce (the user's ruling, 15 Nov):
				// the Mayor is still the day's execution, but lives, and the chosen player dies instead (protections still apply).
				if (hasWorkingAbility(s, cmd.seat, 'mayor')) {
					const to = tx.answers.mayorRedirect;
					if (to === undefined) refuse('The Mayor would die tonight. Does someone else die instead? Choose them, or no one.', 'mayorRedirect');
					if (to !== null) {
						validTarget(s, to!);
						if (to === cmd.seat) refuse('Choose someone other than the Mayor, or no one.');
						tx.redirected = true;
						emit(tx, { type: 'executed', seat: cmd.seat });
						emit(tx, { type: 'kill-redirected', from: cmd.seat, to: to! });
						attemptDeath(tx, to!, { cause: 'execution', bounced: true });
						checkWin(tx);
						return leviathanCounts(tx);
					}
				}
				return execute(tx, cmd.seat);
			}
			const day = requireDay(s);
			validTarget(s, cmd.seat);
			if (day.executed !== null || day.earlier !== undefined) refuse('Someone has already been executed today.');
			if (openNomination(s)) refuse('Count the votes on the current nomination first.');
			if (!s.seats[cmd.seat].alive) refuse('Only a living player can be executed for madness.');
			return execute(tx, cmd.seat);
		}
		case 'storyteller-kill':
			if (s.phase.kind !== 'night' || !s.night?.arbitrary) refuse('Only on a night somebody made another Demon are deaths the Storyteller\u2019s choice.');
			validTarget(s, cmd.seat);
			attemptDeath(tx, cmd.seat, { cause: 'storyteller' });
			return;
		case 'note': return emit(tx, { type: 'note', text: cmd.text });
		case 'cannibal-tell': {
			validTarget(s, cmd.seat);
			const eaten = s.seats[cmd.seat].eaten;
			if (s.seats[cmd.seat].character !== 'cannibal' || !eaten?.evil) refuse('Only a Cannibal who has eaten an evil player is shown a false ability.');
			if (cmd.character !== null) {
				const def = getScript(s.scriptId).characters.find((c) => c.id === cmd.character);
				if (!def || teamAlignment(def.team) !== 'good') refuse('The Cannibal is shown a good character’s ability.');
			}
			return emit(tx, { type: 'cannibal-told', seat: cmd.seat, character: cmd.character });
		}
		case 'adjust': return adjust(tx, cmd);
		case 'set-poison':
			if (!s.seats.length || !s.seats[0].character) refuse('Deal the characters first.');
			if (cmd.target !== null) validTarget(s, cmd.target);
			return emit(tx, { type: 'poison-set', target: cmd.target });
		case 'set-red-herring':
			if (!s.seats.length || !s.seats[0].character) refuse('Deal the characters first.');
			if (cmd.seat !== null) {
				validTarget(s, cmd.seat);
				// The red herring is a good player who reads as the Demon: never the Demon, nor any evil player.
				if (seat(s, cmd.seat).alignment !== 'good') refuse('The red herring must be a good player.');
			}
			return emit(tx, { type: 'red-herring-set', seat: cmd.seat });
		case 'set-twin-info':
			return emit(tx, { type: 'twin-info-set', namesOnly: cmd.namesOnly });
	}
}

export function describeStep(state: GameState, kind: string, seatId: SeatId | null): string {
	const who = seatId === null ? '' : ` (${state.seats[seatId].name})`;
	const nm = seatId === null ? '' : state.seats[seatId].name;
	if (kind === REVEAL) return `${nm}, to learn their character`;
	if (kind === MINION_INFO) return `${nm}, to learn their Demon`;
	if (kind === DEMON_INFO) return `${nm}, to learn their Minions and bluffs`;
	if (kind === NEW_DEMON) return `the new Demon${who}`;
	if (kind === WORD) return `${nm}, to be given their ${seatId !== null && state.seats[seatId].character === 'yaggababble' ? 'phrase' : 'word'}`;
	if (kind === 'amnesiac-hand') return `you, for ${nm}, the Amnesiac`;
	if (kind === LIFE) return `${nm}, whom the Al-Hadikhia chose, to live or die`;
	if (kind === HAND + 'lil-monsta') return 'you, to choose who minds Lil\u2019 Monsta (the Magician is alive)';
	if (kind.startsWith(HAND)) return `you, with the ability of the ${charDef(getScript(state.scriptId), byHand(kind)).name} (${byHand(kind) === 'summoner' ? `${nm} has lost it` : 'the Plague Doctor is dead'})`;
	if (kind.startsWith(CAST)) return `the Kazali${who}, to make a Minion of somebody`;
	if (kind === SHEARS) return `${nm}, the Demon, who may have two players swap characters (the Barber is dead)`;
	if (kind === TEA) return `${nm}, who may become another ${seatId !== null && teamOf(state, state.seats[seatId].character) === 'demon' ? 'Demon' : 'Minion'} (the Hatter is dead)`;
	if (kind === SUMMONER_INFO) return `the Summoner${who}, to be shown three bluffs`;
	if (kind === TOLD) return `${nm}, to be told something new about themself`;
	if (kind === GODFATHER_INFO) return `the Godfather${who}, to learn the Outsiders in play`;
	if (kind === EXORCISED) return `the Demon${who}, to learn who the Exorcist is`;
	if (kind === TRAVELLER_INFO) return `an evil Traveller${who}, to learn the Demon`;
	if (kind === LUNATIC_INFO) return `the Lunatic${who}, as if they were the Demon`;
	if (kind === LUNATIC) return `the Lunatic${who}, choosing as the Demon`;
	if (seatId !== null && state.seats[seatId].character === 'pixie' && kind !== 'pixie' && state.seats[seatId].eaten?.character === kind) return `the Pixie${who}, with the ${charDef(getScript(state.scriptId), kind).name}’s ability`;
	if (seatId !== null && state.seats[seatId].character === 'cannibal' && kind !== 'cannibal') return `the Cannibal${who}, with the ${charDef(getScript(state.scriptId), kind).name}’s ability (not told which)`;
	if (kind === 'legion') return 'who dies tonight, if anybody (Legion)';
	if (kind === 'atheist') return 'who dies tonight, if anybody (there is no Demon)';
	if (kind === 'monsta-kill') return 'who dies tonight, if anybody (Lil\u2019 Monsta)';
	if (kind === 'lil-monsta') return `the Minions${who}, to choose who minds Lil\u2019 Monsta`;
	if (kind === 'riot-rise') return 'the Minions, who become Riot';
	return charDef(getScript(state.scriptId), kind).name + who;
}

// ---- setup ------------------------------------------------------------------

function create(tx: Tx, cmd: Extract<Command, { type: 'create' }>) {
	if (tx.state.phase.kind !== 'setup' || tx.state.seats.length) refuse('A game has already been created.');
	const names = cmd.names.map((n) => n.trim());
	if (names.length < MIN_PLAYERS || names.length > MAX_PLAYERS) refuse(`Seat ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
	if (names.some((n) => !n)) refuse('Every seat needs a name.');
	if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) refuse('Two players share a name.');
	const scriptId = cmd.scriptId ?? 'trouble-brewing';
	try {
		getScript(scriptId);
	} catch (err) {
		refuse((err as Error).message);
	}
	emit(tx, { type: 'game-created', scriptId, names });
}

function assign(tx: Tx, cmd: Extract<Command, { type: 'assign' }>) {
	const s = tx.state;
	if (s.phase.kind !== 'setup' || !s.seats.length) refuse('Create the game first.');
	const script = getScript(s.scriptId);
	const chars = cmd.characters;
	if (chars.length !== s.seats.length) refuse(`Give each of the ${s.seats.length} seats a character.`);
	for (const c of chars) if (!script.characters.some((d) => d.id === c)) refuse(`"${c}" is not on ${script.name}.`);
	const legion = chars.includes('legion'), monsta = !!cmd.monsta, godless = chars.includes('atheist');
	if (chars.includes('lil-monsta')) refuse('Nobody is dealt Lil\u2019 Monsta: the Minions mind it.');
	if (monsta && !script.characters.some((d) => d.id === 'lil-monsta')) refuse('Lil\u2019 Monsta is not on this script.');
	const once = chars.filter((c) => c !== 'legion' && c !== 'village-idiot'), idiots = chars.flatMap((c, i) => (c === 'village-idiot' ? [i] : []));
	if (new Set(once).size !== once.length) refuse('A character is dealt twice.');
	if (idiots.length > 3) refuse('There are at most three Village Idiots.');
	const alone = chars.includes('heretic') && chars.find((c) => HERETIC_ALONE.has(c));
	if (alone && !cmd.allowNonstandard) refuse(`The Heretic and the ${charDef(script, alone).name} are not dealt together (the official jinx).`);

	const counts: Composition = { townsfolk: 0, outsider: 0, minion: 0, demon: 0 };
	for (const c of chars) counts[charDef(script, c).team as keyof Composition]++;
	// The Alchemist's Minion changes the setup as if it were in play.
	const brew = chars.includes('alchemist') ? cmd.brew : undefined;
	if (chars.includes('alchemist')) {
		const from = brewable(s.scriptId, chars);
		if (from.length && (brew === undefined || !from.includes(brew))) refuse('Choose the Minion ability the Alchemist has.', 'brew');
	} else if (cmd.brew !== undefined && ![cmd.drunkBelieves, cmd.marionetteBelieves, cmd.hermitBelieves].includes('alchemist')) refuse('There is no Alchemist in play.');
	const summoner = chars.includes('summoner') || brew === 'summoner' || monsta;
	if (monsta && (chars.includes('summoner') || brew === 'summoner')) refuse('With Lil\u2019 Monsta there is a Demon already: no Summoner.');
	if (legion) { if (counts.demon * 2 <= chars.length || counts.minion || chars.some((c) => charDef(script, c).team === 'demon' && c !== 'legion')) refuse('With Legion most players are Legion, and there are no Minions.'); }
	else if (godless) { if (counts.demon || counts.minion || monsta) refuse('With the Atheist there are no evil characters.'); }
	else if (counts.demon !== (summoner ? 0 : 1)) refuse(monsta ? 'With Lil\u2019 Monsta nobody is dealt the Demon: the Minions mind it.' : summoner ? 'With the Summoner there is no Demon until the third night.' : 'There must be exactly one Demon.');
	const fabled = cmd.fabled ?? [];
	for (const f of fabled) {
		const def = FABLED.find((x) => x.id === f.id);
		if (!def) refuse(`"${f.id}" is not a Fabled.`);
		if (def!.needsCharacter) {
			if (!f.character || teamAlignment(charDef(script, f.character).team) !== 'good') refuse(`The ${def!.name} names a good character.`);
		}
	}
	if (new Set(fabled.map((f) => f.id)).size !== fabled.length) refuse('A Fabled is announced twice.');
	const options = allowedCompositions(script, chars.length, [...chars, ...(brew && !UNBREWED.has(brew) ? [brew] : []), ...(monsta ? ['lil-monsta'] : [])], fabled.map((f) => f.id));
	const same = options.some((want) => (Object.keys(want) as (keyof Composition)[]).every((k) => want[k] === counts[k]));
	if (!same && !cmd.allowNonstandard) {
		const want = options[0];
		refuse(`For ${chars.length} players this script expects ${want.townsfolk} Townsfolk, ${want.outsider} Outsiders, ` +
			`${want.minion} Minions, ${want.demon} Demon${options.length > 1 ? ' (or another allowed count)' : ''}. Got ${counts.townsfolk}/${counts.outsider}/${counts.minion}/${counts.demon}.`);
	}

	const inPlay = new Set(chars);
	const notInPlay = (c: CharacterId) => !inPlay.has(c);
	const believes = chars.map((c) => c);
	const drunkSeat = chars.indexOf('drunk');
	if (drunkSeat >= 0) {
		const b = cmd.drunkBelieves;
		if (!b) refuse('Choose the Townsfolk the Drunk thinks they are.', 'drunkBelieves');
		if (charDef(script, b!).team !== 'townsfolk') refuse('The Drunk must think they are a Townsfolk.');
		if (!notInPlay(b!)) refuse('The Drunk must think they are a Townsfolk that is not in play.');
		believes[drunkSeat] = b!;
	} else if (cmd.drunkBelieves) {
		refuse('There is no Drunk in play.');
	}
	// The Marionette thinks they are a good character not in play, and sits beside the Demon.
	const marionetteSeat = chars.indexOf('marionette');
	if (marionetteSeat >= 0) {
		const b = cmd.marionetteBelieves;
		if (!b) refuse('Choose the good character the Marionette thinks they are.', 'marionetteBelieves');
		if (teamAlignment(charDef(script, b!).team) !== 'good' || charDef(script, b!).team === 'traveller') refuse('The Marionette must think they are a Townsfolk or an Outsider.');
		if (!notInPlay(b!) || b === cmd.drunkBelieves) refuse('The Marionette must think they are a character that is not in play.');
		const order = s.order.length === chars.length ? s.order : chars.map((_, i) => i);
		const at = order.indexOf(marionetteSeat), n = order.length;
		const beside = [order[(at + 1) % n], order[(at + n - 1) % n]];
		if (!summoner && !beside.some((id) => charDef(script, chars[id]).team === 'demon')) refuse('The Marionette must sit next to the Demon.');
		believes[marionetteSeat] = b!;
	} else if (cmd.marionetteBelieves) {
		refuse('There is no Marionette in play.');
	}
	if (chars.includes('lord-of-typhon') && !inLine(chars, s.order.length === chars.length ? s.order : chars.map((_, i) => i), (c) => ['minion', 'demon'].includes(charDef(script, c).team))) refuse('With the Lord of Typhon the evil characters sit in a line, with the Lord of Typhon between two of them.');
	const lunaticSeat = chars.indexOf('lunatic');
	if (lunaticSeat >= 0) {
		const b = cmd.lunaticBelieves ?? chars.find((c) => charDef(script, c).team === 'demon') ?? pretendDemon(script);
		if (charDef(script, b).team !== 'demon') refuse('The Lunatic must think they are a Demon.');
		believes[lunaticSeat] = b;
	} else if (cmd.lunaticBelieves) {
		refuse('There is no Lunatic in play.');
	}

	const hermitSeat = chars.indexOf('hermit');
	if (hermitSeat >= 0 && misleads(s.scriptId, 'hermit')) {
		const drunk = script.characters.some((c) => c.id === 'drunk'), b = cmd.hermitBelieves ?? (drunk ? undefined : chars.find((c) => charDef(script, c).team === 'demon') ?? pretendDemon(script));
		if (!b) refuse('With the Drunk on the script the Hermit does not know it: choose the Townsfolk they think they are.', 'hermitBelieves');
		if (charDef(script, b!).team !== (drunk ? 'townsfolk' : 'demon')) refuse(drunk ? 'The Hermit must think they are a Townsfolk.' : 'The Hermit must think they are a Demon.', 'hermitBelieves');
		// (at a big table every Townsfolk may be in play: any will do, then)
		const taken = (c: CharacterId) => !notInPlay(c) || c === cmd.drunkBelieves || c === cmd.marionetteBelieves;
		if (drunk && taken(b!) && !charactersOfTeam(script, 'townsfolk').every((c) => taken(c.id))) refuse('The Hermit must think they are a Townsfolk that is not in play.', 'hermitBelieves');
		believes[hermitSeat] = b!;
	} else if (cmd.hermitBelieves) refuse('The Hermit knows what they are, or is not in play.');

	const twinSeat = chars.indexOf('evil-twin');
	if (twinSeat >= 0) {
		const t = cmd.evilTwin;
		if (t === undefined) refuse('Choose the Evil Twin\u2019s twin: a good player.', 'evilTwin');
		if (!s.seats[t!] || teamAlignment(charDef(script, chars[t!]).team) !== 'good') refuse('The Evil Twin\u2019s twin must be a good player.');
	} else if (cmd.evilTwin !== undefined && brew !== 'evil-twin') {
		refuse('There is no Evil Twin in play.');
	}
	const wolf = chars.indexOf('lycanthrope');
	if (wolf >= 0 && cmd.fauxPaw !== undefined && (!s.seats[cmd.fauxPaw] || teamAlignment(charDef(script, chars[cmd.fauxPaw]).team) !== 'good')) refuse('Only a good player registers as evil for the Lycanthrope.', 'fauxPaw');
	for (const [who, brought] of Object.entries(BRINGS)) {
		if (chars.includes(who) && !chars.includes(brought) && !cmd.allowNonstandard && script.characters.some((d) => d.id === brought)) refuse(`With the ${charDef(script, who).name} in play this script expects the ${charDef(script, brought).name} too.`);
	}

	const needsHerring = believes.includes('fortune-teller');
	const rh = cmd.redHerring ?? null;
	if (rh !== null) {
		if (!s.seats[rh]) refuse('The red herring must be a seat.');
		if (teamAlignment(charDef(script, chars[rh]).team) !== 'good') refuse('The red herring must be a good player.');
	} else if (needsHerring) {
		refuse('Choose the Fortune Teller’s red herring: a good player.', 'redHerring');
	}

	const bluffs = cmd.bluffs;
	// Three, or as many good characters as are left out of play when a small script has fewer.
	const goodOut = script.characters.filter((d) => teamAlignment(d.team) === 'good' && notInPlay(d.id)).length;
	const wantBluffs = evilLearnEachOther(chars.length) || (inPlay.has('snitch') || (inPlay.has('hermit') && script.characters.some((d) => d.id === 'snitch'))) || (summoner && brew !== 'summoner' && !monsta) || fabled.some((f) => f.id === 'toymaker') ? Math.min(3, goodOut) : 0;
	if (!monsta && !godless && bluffs.length !== wantBluffs && !(wantBluffs === 0 && bluffs.length === 3)) {
		refuse(`Choose ${wantBluffs || 'no'} Demon bluffs.`, 'bluffs');
	}
	if (new Set(bluffs).size !== bluffs.length) refuse('The bluffs must be different characters.');
	for (const b of bluffs) {
		const def = script.characters.find((d) => d.id === b);
		if (!def) refuse(`"${b}" is not on ${script.name}.`);
		if (teamAlignment(def!.team) !== 'good') refuse('Bluffs must be good characters.');
		if (!notInPlay(b)) refuse(`The ${def!.name} is in play, so it cannot be a bluff.`);
	}

	emit(tx, {
		type: 'characters-assigned',
		// (with the Summoner, the Marionette is the good player they think they are until there is a Demon to sit by)
		seats: chars.map((character, i) => ({ character: summoner && character === 'marionette' ? believes[i] : character, believes: believes[i] })),
		...(monsta ? { monsta: true } : {}), ...(godless ? { atheist: true } : {}),
		...(summoner && marionetteSeat >= 0 ? { puppetLater: true } : {}),
		redHerring: rh,
		// A small game has no bluffs: none are kept even if some were sent.
		bluffs: wantBluffs === 0 ? [] : [...bluffs],
		...(fabled.length ? { fabled: fabled.map((f) => ({ ...f })) } : {})
	});
	// Two or three Village Idiots: one of them is drunk, and nobody is told.
	if (idiots.length > 1) {
		const who = tx.answers.drunkIdiot;
		if (who === undefined || !idiots.includes(who)) refuse('With more than one Village Idiot, one of them is drunk. Which?', 'drunkIdiot');
		emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: who!, by: who!, role: 'village-idiot', until: 'game', endsWithSource: true } });
	}
	if (twinSeat >= 0) pairTwins(tx, twinSeat, cmd.evilTwin!);
	if (wolf >= 0 && cmd.fauxPaw !== undefined) markFauxPaw(tx, wolf, cmd.fauxPaw);
	// With a Bounty Hunter dealt, one Townsfolk is evil (and is told so with their character).
	if (chars.includes('bounty-hunter')) {
		const who = tx.answers.evilTownsfolk;
		if (who === undefined ? !cmd.allowNonstandard : !chars[who] || charDef(script, chars[who]).team !== 'townsfolk' || who === cmd.redHerring || who === cmd.evilTwin || who === cmd.fauxPaw) refuse('With a Bounty Hunter in play, one Townsfolk is evil. Who?', 'evilTownsfolk');
		if (who !== undefined) emit(tx, { type: 'alignment-changed', seat: who, alignment: 'evil' });
	}
}

/** The good player who registers as evil while this Lycanthrope has their ability. */
function markFauxPaw(tx: Tx, wolf: SeatId, t: SeatId) {
	emit(tx, { type: 'effect-added', effect: { kind: 'registers-evil', target: t, by: wolf, role: 'lycanthrope', until: 'game', endsWithSource: true, whileSourceWorks: true } });
}

/** The Evil Twin and their good twin: paired, and each of them told on a wake. */
function pairTwins(tx: Tx, evil: SeatId, good: SeatId) {
	emit(tx, { type: 'effects-ended', match: { kind: 'twin', by: evil } });
	emit(tx, { type: 'effect-added', effect: { kind: 'twin', target: good, by: evil, role: 'evil-twin', until: 'game' } });
	const at = tx.state.phase.kind === 'night' ? { at: tx.place } : {};
	for (const seatId of [evil, good]) emit(tx, { type: 'news', seat: seatId, twin: true, ...at });
}

/** A player has become the Evil Twin mid-game: the Storyteller names their twin. */
function newEvilTwin(tx: Tx, evil: SeatId, good: SeatId | undefined) {
	const options = twinOptions(tx.state, evil);
	const name = tx.state.seats[evil].name;
	if (!options.length) return emit(tx, { type: 'note', text: `${name} is the Evil Twin, with no good player to be their twin.` });
	if (good === undefined || !options.includes(good)) {
		refuse(`${name} is now the Evil Twin. Which player of the other side is their twin? Both of them are told.`, `newTwin:${evil}`);
	}
	pairTwins(tx, evil, good!);
}

// ---- night --------------------------------------------------------------------

function nightCommand(tx: Tx, cmd: Extract<Command, { type: 'acknowledge' | 'choose' | 'tell' | 'skip' }>) {
	const s = tx.state;
	if (s.phase.kind !== 'night') refuse('It is not night.');
	const step = nextStep(s);
	if (!step) refuse('Everyone has woken. End the night.');
	const { kind, seat: who, id } = step!;
	// News this wake carries to its player (their pages show it).
	const owed = who !== null && wakesPlayer(kind) && hasNews(s, who);
	/** The wake is over: its player has had their news. What this very command gave them besides is still owed. */
	const told = () => {
		if (!owed) return;
		const more = tx.events.filter((e) => e.type === 'news' && e.seat === who);
		emit(tx, { type: 'news-told', seat: who! });
		// (a Pit-Hag who learns what they are and in the same step is paired as a twin: only the pairing waits)
		for (const e of more) emit(tx, e);
	};

	if (cmd.type === 'skip') {
		if (!cmd.reason.trim()) refuse('Say why the step is skipped.');
		// Skipping the wake that was only for the news drops it; skipping another leaves it to be told.
		if (kind === TOLD) told();
		emit(tx, { type: 'step-skipped', step: id, reason: cmd.reason.trim(), order: step!.order });
		// (one the Al-Hadikhia chose who gives no answer lives: the others' answers still count)
		if (kind === LIFE) lifeOrDeath(tx, who!, { type: 'choose', targets: [who!] });
		return;
	}
	const action = stepAction(kind);
	if (cmd.type !== action) refuse(`Next to wake is ${describeStep(s, kind, who)}, who needs "${action}", not "${cmd.type}".`);

	if (cmd.type === 'acknowledge') {
		if (kind === 'amnesiac-hand' && !riddleOf(s, who!)) refuse(`${s.seats[who!].name} is the Amnesiac, and has no ability yet: give them one.`);
		if (kind === REVEAL) emit(tx, { type: 'role-shown', to: who! });
		else if (kind === MINION_INFO) emit(tx, { type: 'evil-info-shown', to: who!, as: 'minion' });
		else if (kind === DEMON_INFO || kind === LUNATIC_INFO) emit(tx, { type: 'evil-info-shown', to: who!, as: 'demon' });
		else if (kind === NEW_DEMON) emit(tx, { type: 'demon-told', to: who! });
		// (the official jinx: the Spy does not see the grimoire while the Poppy Grower has their ability)
		else if (kind === 'spy' && !poppies(tx.state)) emit(tx, { type: 'grimoire-shown', to: who! });
		else if (kind === 'moonchild') moonchildCurse(tx, who!);
		else if (kind === 'xaan') { if (works(tx, who!, 'xaan')) emit(tx, { type: 'effect-added', effect: { kind: 'xaan-night', target: who!, by: who!, role: 'xaan', until: 'dusk', endsWithSource: true, whileSourceWorks: true } }); }
		else if (kind === 'princess') { if (works(tx, who!, 'princess')) emit(tx, { type: 'effect-added', effect: { kind: 'no-demon-kill', target: who!, by: who!, role: 'princess', until: 'dawn' } }); }
		else if (kind === TRAVELLER_INFO) emit(tx, { type: 'ability-spent', seat: who!, ability: 'traveller-info' });
		else if (kind === 'mezepheles') mezTurns(tx, who!);
		else if (kind === 'riot-rise') riotRises(tx);
		else if (kind === EXORCISED) exorcisedAfter(tx, who!, cmd);
		// (the Boffin's Demon learns what they have as the Boffin does)
		if (kind === 'boffin' && giftWake(tx.state, livingDemons(tx.state)[0]?.id ?? -1)) emit(tx, { type: 'news', seat: livingDemons(tx.state)[0].id, words: ['boffin'], at: tx.place });
	} else if (cmd.type === 'choose') {
		if (kind === LIFE) lifeOrDeath(tx, who!, cmd);
		else choose(tx, byHand(kind), who!, cmd);
	} else {
		tell(tx, kind, who!, cmd);
	}
	if (tx.state.phase.kind !== 'over') {
		told();
		emit(tx, { type: 'step-done', step: id, order: step!.order });
		if (who !== null && TWICE_A_NIGHT.has(kind) && !tx.again && tx.state.night && actsTwice(tx.state, who)) emit(tx, { type: 'acts-again', step: id, order: step!.order + 0.0001 });
	}
}

/**
 * The Exorcist chose a Demon: it learns who the Exorcist is and does not wake. The official wording leaves two things open, so the
 * Storyteller rules on them: the Pukka's "previously poisoned player dies" and the Shabaloth's "might be regurgitated" are parts of the
 * ability that do not need the Demon to choose anyone. (Everything else stays as the wording has it: it does not choose, poison or kill.)
 */
function exorcisedAfter(tx: Tx, by: SeatId, cmd: Extract<Command, { type: 'acknowledge' }>) {
	const s = tx.state;
	const demon = s.seats[by].character;
	if (demon !== 'pukka' && demon !== 'shabaloth') return;
	// A Shabaloth that chooses no one tonight has nothing "chosen last night" for tomorrow.
	const forget = () => { if (demon === 'shabaloth') emit(tx, { type: 'effects-ended', match: { kind: 'chose-last', by, role: 'shabaloth' } }); };
	if (!works(tx, by, demon)) return forget();
	const name = s.seats[by].name;
	const victims = demon === 'pukka' ? s.effects.filter((e) => e.kind === 'poisoned' && e.role === 'pukka' && e.by === by && s.seats[e.target].alive).map((e) => e.target) : [];
	const back = demon === 'shabaloth' ? lastChoices(s, by, 'shabaloth').filter((t) => !s.seats[t].alive) : [];
	if (!victims.length && !back.length) return forget();
	const who = (ids: SeatId[]) => ids.map((t) => s.seats[t].name).join(' and ');
	if (cmd.exorcised === undefined) {
		refuse(demon === 'pukka'
			? `The Exorcist chose the Pukka (${name}), so it does not wake to choose. Does its earlier victim (${who(victims)}) still die tonight, or stay poisoned until the Pukka next acts? The wording does not say: your ruling.`
			: `The Exorcist chose the Shabaloth (${name}), so it does not wake to choose. May a player it chose last night (${who(back)}) still be regurgitated tonight, or does no one come back? The wording does not say: your ruling.`, 'exorcised');
	}
	if (cmd.exorcised !== 'acts' && cmd.exorcised !== 'idle') refuse('Rule "acts" or "idle".', 'exorcised');
	if (cmd.exorcised === 'idle') {
		emit(tx, { type: 'note', text: `The Exorcist chose the ${demon === 'pukka' ? 'Pukka' : 'Shabaloth'} (${name}): ${demon === 'pukka' ? `${who(victims)} stays poisoned and does not die tonight` : 'no one is regurgitated tonight'}.` });
		return forget();
	}
	if (demon === 'pukka') {
		for (const t of victims) {
			attemptDeath(tx, t, { cause: 'demon' });
			emit(tx, { type: 'effects-ended', match: { kind: 'poisoned', role: 'pukka', target: t, by } });
		}
		emit(tx, { type: 'note', text: `The Exorcist chose the Pukka (${name}): ${who(victims)} dies anyway, by your ruling.` });
		return;
	}
	if (cmd.regurgitate === undefined) refuse(`Which player the Shabaloth chose last night comes back? Choose them, or no one.`, 'regurgitate');
	if (cmd.regurgitate !== null) {
		if (!back.includes(cmd.regurgitate!)) refuse('Only a dead player the Shabaloth chose last night can come back.');
		emit(tx, { type: 'revived', seat: cmd.regurgitate!, by: 'shabaloth', at: tx.place });
	}
	forget();
}

function validTarget(s: GameState, t: SeatId) {
	if (!Number.isInteger(t) || !s.seats[t]) refuse('Choose a player in the circle.');
}

/** What a choosing ability asks for: how many players, a character, may it choose no one, and limits. */
export interface PickSpec {
	/** Players to choose (the Po: 1, or 3 after a night of choosing no one). */
	count: number;
	character?: 'required' | 'instead';
	noneAllowed?: boolean;
	alive?: boolean;
	dead?: boolean;
	notSelf?: boolean;
	/** Nobody who is a Minion already (the Kazali). */
	notMinion?: boolean;
	/** Themself or nobody: a yes or a no (the Organ Grinder; one the Al-Hadikhia chose). */
	onlySelf?: boolean;
	/** Only one of these. */
	only?: SeatId[];
	/** So many or fewer. */
	upTo?: boolean;
	/** Good players only. */
	good?: boolean;
	/** Whom they must choose, or be among those they choose. */
	must?: SeatId;
	/** The Engineer: one Demon, or so many Minions. */
	minions?: number;
	/** The character they must name. */
	mustName?: CharacterId;
	/** Not the player chosen last night (Exorcist, Devil's Advocate). */
	notLast?: boolean;
}

/** The pick a step asks of its player. */
export function pickSpec(state: GameState, stepKind: string, by: SeatId | null): PickSpec {
	const kind = byHand(stepKind);
	// The Toymaker: the Demon may choose to attack no one.
	const spec = basePickSpec(state, kind, by);
	const demon = getScript(state.scriptId).characters.some((c) => c.id === kind && c.team === 'demon');
	// (the Ojo names a character: it must be theirs)
	if (demon && spec.character === 'instead' && by !== null) { const m = mustChoose(state); return m === null || m === by ? spec : { ...spec, mustName: state.seats[m].character }; }
	const must = demon && spec.count > 0 && !spec.upTo && by !== null ? mustChoose(state) : null;
	if (must !== null && !(spec.notSelf && must === by)) return { ...spec, must, noneAllowed: false };
	if (demon && state.fabled?.some((f) => f.id === 'toymaker') && spec.count > 0 && !(by !== null && hasAbility(state, by, 'lleech') && hostOf(state, by) === null)) return { ...spec, noneAllowed: true };
	return spec;
}

function basePickSpec(state: GameState, kind: string, by: SeatId | null): PickSpec {
	const effectOn = (k: Effect['kind']) => by !== null && state.effects.some((e) => e.kind === k && e.by === by);
	switch (kind) {
		case 'monk':
		case 'butler': return { count: 1, notSelf: true };
		case 'sailor': return { count: 1, alive: true };
		case 'exorcist': return { count: 1, notLast: true };
		case 'innkeeper': return { count: 2 };
		case 'gambler': return { count: 1, character: 'required' };
		case 'courtier': return { count: 0, character: 'instead', noneAllowed: true };
		case 'professor': return { count: 1, dead: true, noneAllowed: true };
		case 'devils-advocate': return { count: 1, alive: true, notLast: true };
		case 'assassin': return { count: 1, noneAllowed: true };
		case 'shabaloth': return { count: 2 };
		case 'po': return effectOn('po-charged') ? { count: 3 } : { count: 1, noneAllowed: true };
		case 'snake-charmer': return { count: 1, alive: true };
		case 'cerenovus':
		case 'pit-hag': return { count: 1, character: 'required' };
		case CAST: return { count: 1, notSelf: true, notMinion: true, character: 'required' };
		case TEA: return { count: 0, character: 'instead', noneAllowed: by === null || !mustTurn(state, by) };
		case 'engineer': return { count: 0, character: 'instead', noneAllowed: true, minions: engineerMinions(state).length };
		// (a Poppy Grower alive on the third night: the Demon is theirs to choose, and who it is the Storyteller's)
		case 'summoner': return { count: summonsBlind(state, by) ? 0 : 1, character: summonsBlind(state, by) ? 'instead' : 'required', ...(state.night && state.night.n < SUMMON_NIGHT ? { noneAllowed: true } : {}) };
		case 'nightwatchman': return { count: 1, notSelf: true, noneAllowed: true };
		case 'ogre': return { count: 1, notSelf: true };
		case 'harpy': return { count: 2 };
		case 'organ-grinder':
		case LIFE: return { count: 1, onlySelf: true, noneAllowed: true };
		case 'al-hadikhia': return state.mastermind?.hadikhia === by ? { count: 3, good: true } : { count: 3, noneAllowed: true };
		// (as many as they said it, or fewer: the Storyteller's to say)
		case 'legion': case 'monsta-kill': case 'atheist': return { count: 1, upTo: true, noneAllowed: true, alive: true };
		case 'riot': case 'leviathan': return { count: 1, alive: true, noneAllowed: !mayStir(state).length, only: mayStir(state) };
		case 'lil-monsta': { const from = minders(state), alone = poppies(state) !== false && !!poppies(state); return alone ? { count: 1, onlySelf: true, noneAllowed: from.at(-1) !== by } : { count: 1, alive: true, only: from }; }
		case 'yaggababble': return { count: Math.min(state.seats.filter((x) => x.alive).length, state.night?.phrases?.find((x) => x.by === by)?.times ?? 0), upTo: true, noneAllowed: true };
		case 'fearmonger': return { count: 1 };
		case 'wizard': return { count: 0, noneAllowed: true };
		case 'lycanthrope': return { count: 1, alive: true };
		case 'huntsman': return { count: 1, alive: true, noneAllowed: true };
		case 'ojo': return { count: 0, character: 'instead' };
		case 'lleech': return by !== null && hasAbility(state, by, 'lleech') && hostOf(state, by) === null ? { count: (state.night?.n ?? 1) > 1 ? 2 : 1, alive: true, notSelf: true } : { count: 1 };
		case 'philosopher': return { count: 0, character: 'instead', noneAllowed: true };
		case 'barber': return { count: 2, noneAllowed: true };
		// (of the Demons, themself and nobody else)
		case SHEARS: return { count: 2, noneAllowed: true, only: state.seats.filter((x) => x.id === by || teamOf(state, x.character) !== 'demon').map((x) => x.id) };
		case 'bureaucrat':
		case 'thief': return { count: 1, notSelf: true };
		case 'harlot': return { count: 1, alive: true, notSelf: true };
		case 'bone-collector': return { count: 1, dead: true, noneAllowed: true };
		case 'apprentice': return { count: 0, character: 'instead' };
		case 'cacklejack': { const not = state.effects.find((e) => e.kind === 'not-me' && e.by === by)?.target; return { count: 1, character: 'required', only: state.seats.filter((x) => !x.traveller && x.id !== not).map((x) => x.id) }; }
		case LUNATIC: {
			const believed = by === null ? 'imp' : state.seats[by].believes;
			return believed === LUNATIC ? { count: 1 } : pickSpec(state, believed, by);
		}
		default: return { count: 1 };
	}
}

/** The Minions the Engineer's choice is for, dead or alive. */
const engineerMinions = (s: GameState): Seat[] => s.seats.filter((x) => teamOf(s, x.character) === 'minion');
/** The Summoner names the Demon and not the player, while a Poppy Grower lives. */
// (the official jinxes: a Poppy Grower alive, or an Alchemist with the ability)
const summonsBlind = (s: GameState, by: SeatId | null = null): boolean => s.seats.some((x) => x.alive && hasAbility(s, x.id, 'poppy-grower')) || (by !== null && s.seats[by].character === 'alchemist');

/** Where this character has to sit, when it is chosen at this step (the Marionette, a summoned Lord of Typhon): null, anywhere. */
export function suits(s: GameState, stepKind: string, by: SeatId | null, c: CharacterId): SeatId[] | null {
	const kind = byHand(stepKind);
	if (kind === CAST && c === 'marionette' && by !== null) return beside(s, by);
	if (kind === 'summoner' && c === 'lord-of-typhon') return s.seats.filter((x) => beside(s, x.id).some((b) => b !== x.id && teamOf(s, s.seats[b].character) === 'minion')).map((x) => x.id);
	return null;
}

/** The characters one who names a character at this step may name, where it is not any on the script (null). */
export function nameable(s: GameState, stepKind: string, by: SeatId | null): CharacterId[] | null {
	const free = (c: CharacterId) => !s.seats.some((x) => x.character === c), of = (team: 'minion' | 'demon') => charactersOfTeam(getScript(s.scriptId), team).map((c) => c.id);
	switch (byHand(stepKind)) {
		case CAST: return of('minion').filter((c) => free(c) && (c !== 'marionette' || (by !== null && beside(s, by).some((x) => teamOf(s, s.seats[x].character) !== 'minion' && !s.seats[x].traveller))));
		case TEA: return by === null ? [] : hattable(s, by);
		case 'engineer': return [...of('minion'), ...of('demon')].filter((c) => !NEVER_MADE.has(c) && (c !== 'marionette' || !free(c)));
		case 'cacklejack':
		case 'pit-hag': return getScript(s.scriptId).characters.some((c) => NEVER_MADE.has(c.id)) ? getScript(s.scriptId).characters.filter((c) => !NEVER_MADE.has(c.id) && c.team !== 'traveller').map((c) => c.id) : null;
		case 'summoner': return s.night && s.night.n < SUMMON_NIGHT ? ['pukka'] : summonable(s);
		default: return null;
	}
}

/** The players chosen last night by this ability (Exorcist, Devil's Advocate, Shabaloth). */
const lastChoices = (s: GameState, by: SeatId, role: string) => s.effects.filter((e) => e.kind === 'chose-last' && e.by === by && e.role === role).map((e) => e.target);

function remember(tx: Tx, by: SeatId, role: string, targets: SeatId[]) {
	if (!tx.again) emit(tx, { type: 'effects-ended', match: { kind: 'chose-last', by, role } });
	for (const t of targets) emit(tx, { type: 'effect-added', effect: { kind: 'chose-last', target: t, by, role, until: 'game' } });
}

/** Does this ability, used now, work? (Drunk or poisoned, or not really this character: no.) */
const works = (tx: Tx, by: SeatId, kind: string) => (tx.state.seats[by].lent?.character === kind ? abilityWorks(tx.state, by, kind) || kind === 'organ-grinder' : !offFor(tx.state, by, kind) && hasAbility(tx.state, by, kind));

/**
 * The Goon: the first player each night to choose them with their ability is
 * drunk until dusk, and the Goon takes their alignment, even if the chooser
 * was already drunk or poisoned. Returns true if it happened now.
 */
function goonCatches(tx: Tx, by: SeatId, target: SeatId): boolean {
	// (the Storyteller, choosing for a dead Plague Doctor, is nobody the Goon could catch)
	if (tx.hand) return false;
	const events = goonCatchEvents(tx.state, by, target);
	for (const e of events) emit(tx, e);
	return events.length > 0;
}

function choose(tx: Tx, kind: string, by: SeatId, cmd: Extract<Command, { type: 'choose' }>) {
	const s = tx.state;
	if (kind === 'wizard') return wish(tx, by, cmd);
	const spec = pickSpec(s, kind, by);
	const targets = cmd.none ? [] : cmd.targets ?? (cmd.target !== undefined ? [cmd.target] : []);
	const role = kind === CAST ? 'kazali' : kind === TEA ? 'hatter' : kind === SHEARS ? 'barber' : kind;
	const name = charDef(getScript(s.scriptId), kind === LUNATIC ? s.seats[by].believes : characterOf(role)).name;
	if (cmd.none && tx.hand && kind === 'lil-monsta') refuse('Somebody has to mind Lil\u2019 Monsta: choose which Minion.');
	if (cmd.none) {
		if (!spec.noneAllowed) refuse(kind === TEA ? `Somebody else is the ${charDef(getScript(s.scriptId), s.seats[by].character).name} now: ${s.seats[by].name} has to become another Minion.` : `The ${name} must choose.`);
	} else if (spec.character === 'instead') {
		if (!cmd.character) refuse(`The ${name} chooses a character, or no one.`);
		if (spec.mustName && cmd.character !== spec.mustName) refuse(`The Magician found the Wraith out: the Demon must choose the ${charDef(getScript(s.scriptId), spec.mustName).name} tonight.`);
	} else if (spec.upTo) {
		if (!targets.length || targets.length > spec.count) refuse(`Choose up to ${spec.count}, or no one.`);
	} else if (targets.length !== spec.count) {
		refuse(spec.count === 1 ? `Choose one player for the ${name}.` : `The ${name} chooses ${spec.count} players.`);
	}
	for (const t of targets) validTarget(s, t);
	if (new Set(targets).size !== targets.length) refuse('Choose different players.');
	if (spec.onlySelf && targets.some((t) => t !== by)) refuse('That is for them alone to say: themself, or no one.');
	if (spec.good && targets.some((t) => s.seats[t].alignment !== 'good')) refuse(`The ${name} chooses good players this time.`);
	if (spec.must !== undefined && !targets.includes(spec.must)) refuse(`The Magician found the Wraith out: the Demon must choose ${s.seats[spec.must].name} tonight.`);
	if (spec.notSelf && targets.includes(by)) refuse(`The ${name} must choose another player.`);
	if (spec.only && targets.some((t) => !spec.only!.includes(t))) refuse(`The ${name} cannot choose them.`);
	if (spec.alive && targets.some((t) => !s.seats[t].alive)) refuse(`The ${name} chooses a living player.`);
	if (spec.dead && targets.some((t) => s.seats[t].alive)) refuse(`The ${name} chooses a dead player.`);
	if (spec.notLast && targets.some((t) => lastChoices(s, by, kind).includes(t))) refuse(`The ${name} cannot choose the same player as last night.`);
	if (spec.character === 'required' && !cmd.none && !cmd.character) refuse(`The ${name} also chooses a character.`);
	if (cmd.character && !several(cmd.character).every((x) => getScript(s.scriptId).characters.some((c) => c.id === x))) refuse(`"${cmd.character}" is not on this script.`);
	if (cmd.character && ['pit-hag', 'cacklejack', 'engineer', 'summoner'].includes(kind) && several(cmd.character).some((x) => NEVER_MADE.has(x))) refuse('Nobody becomes Lil\u2019 Monsta: the Minions mind it.');

	const effective = kind === CAST || kind === TEA || kind === SHEARS || (kind === 'summoner' && !!tx.hand) || works(tx, by, kind);
	emit(tx, { type: 'chose', by, role, targets, effective, ...(cmd.character ? { character: cmd.character } : {}) });

	// The Toymaker's Demon attacking no one (the Po's no one is its own ability).
	if (cmd.none && kind !== 'po' && getScript(s.scriptId).characters.some((c) => c.id === kind && c.team === 'demon')) return;
	// The Lunatic chooses as a Demon, to no effect (the real Demon is told). A Lunatic Po keeps up the pretence of three after no one.
	if (kind === LUNATIC) {
		if (s.seats[by].believes === 'po') {
			const charged = s.effects.some((e) => e.kind === 'po-charged' && e.by === by);
			if (cmd.none) emit(tx, { type: 'effect-added', effect: { kind: 'po-charged', target: by, by, role: 'lunatic', until: 'game' } });
			else if (charged) emit(tx, { type: 'effects-ended', match: { kind: 'po-charged', by } });
		}
		return;
	}
	// The Gossip's kill is the Storyteller's choice; the Gossip does not wake, so no Goon.
	if (kind === 'gossip') {
		if (abilityWorks(s, by, 'gossip')) attemptDeath(tx, targets[0], { cause: 'gossip' });
		return;
	}

	switch (kind) {
		case 'poisoner':
		case 'monk':
		case 'butler':
		case 'sailor':
		case 'exorcist':
		case 'gambler':
		case 'professor':
		case 'devils-advocate':
		case 'godfather': {
			// One player, chosen with an ability: the Goon may catch them first.
			if (targets.length) goonCatches(tx, by, targets[0]);
			if (kind === 'exorcist') remember(tx, by, kind, targets);
			if (kind === 'devils-advocate') remember(tx, by, kind, targets);
			return single(tx, kind, by, targets[0], cmd);
		}
		case 'innkeeper': {
			for (const t of targets) goonCatches(tx, by, t);
			if (!works(tx, by, kind)) return;
			for (const t of targets) emit(tx, { type: 'effect-added', effect: { kind: 'safe-tonight', target: t, by, role: 'innkeeper', until: 'dawn' } });
			if (cmd.drunk === undefined || !targets.includes(cmd.drunk)) refuse('Which of the two is drunk until dusk?', 'drunk');
			emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: cmd.drunk!, by, role: 'innkeeper', until: 'dusk' } });
			return;
		}
		case 'courtier': {
			if (cmd.none) return;
			emit(tx, { type: 'ability-spent', seat: by, ability: 'courtier' });
			// (the Goon is chosen by the character just as by the player: the official example)
			for (const g of holdersOf(s, 'courtier', by, cmd.character!)) if (s.seats[g].character === 'goon') goonCatches(tx, by, g);
			if (!works(tx, by, kind)) return;
			const victim = drunkHolder(tx, holdersOf(s, 'courtier', by, cmd.character!), cmd.character!, cmd.drunk);
			if (victim !== null) emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: victim, by, role: 'courtier', until: { dusk: s.night!.n + 3 }, whileSourceWorks: true } });
			// (the official jinx: a Vizier who loses their ability learns it)
			if (victim !== null && s.seats[victim].character === 'vizier' && s.seats[victim].alive) emit(tx, { type: 'news', seat: victim, words: ['courtier'], at: tx.place });
			return;
		}
		case 'assassin': {
			if (cmd.none) return;
			emit(tx, { type: 'ability-spent', seat: by, ability: 'assassin' });
			const t = targets[0];
			// Chosen by the Assassin, the Goon still dies (and turns evil).
			const caught = goonCatches(tx, by, t);
			if (works(tx, by, kind) || (caught && effective)) attemptDeath(tx, t, { cause: 'assassin', ignoreProtection: true });
			return;
		}
		case 'snake-charmer': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (works(tx, by, kind) && s.seats[by].alive && teamOf(s, s.seats[t].character) === 'demon') snakeCharm(tx, by, t);
			return;
		}
		case 'witch': {
			const t = targets[0];
			goonCatches(tx, by, t);
			// With three players alive the Witch has lost the ability.
			if (works(tx, by, kind) && living(tx.state).length > 3) emit(tx, { type: 'effect-added', effect: { kind: 'cursed', target: t, by, role: 'witch', until: 'dusk', whileSourceWorks: true, endsWithSource: true } });
			return;
		}
		case 'cerenovus': {
			const t = targets[0];
			if (cmd.character !== 'goblin' && teamAlignment(charDef(getScript(s.scriptId), cmd.character!).team) !== 'good') refuse('The Cerenovus chooses a good character.');
			goonCatches(tx, by, t);
			if (works(tx, by, kind)) emit(tx, { type: 'effect-added', effect: { kind: 'mad', target: t, by, role: 'cerenovus', until: 'dusk', note: cmd.character } });
			return;
		}
		case 'pit-hag': {
			if (cmd.character === 'leviathan' && s.night!.n > LEVIATHAN_DAYS) refuse('The Leviathan cannot come into play after the fifth day.');
			let t = targets[0];
			// (the official jinx: another Village Idiot, while there are fewer than three)
			const taken = cmd.character === 'village-idiot' ? s.seats[t].character === 'village-idiot' || s.seats.filter((x) => x.character === 'village-idiot').length > 2 : s.seats.some((x) => x.character === cmd.character);
			goonCatches(tx, by, t);
			if (taken) return emit(tx, { type: 'note', text: `The ${charDef(getScript(s.scriptId), cmd.character!).name} is in play already, so the Pit-Hag’s choice does nothing.` });
			if (!works(tx, by, kind)) return;
			// (a Pit-Hag who changes themself knows what they chose)
			if (cmd.character === 'damsel') {
				if (tx.answers.damselIs === undefined || !s.seats[tx.answers.damselIs]) refuse(`The Pit-Hag makes a Damsel of ${s.seats[t].name}: but who it is is for the Storyteller to say. Who becomes the Damsel?`, 'damselIs');
				t = tx.answers.damselIs!;
			}
			const evil = tx.state.seats[t].alignment === 'evil';
			changeCharacter(tx, t, cmd.character!, 'pit-hag', cmd.beliefs, t === by);
			if (evil && ['goon', 'cult-leader', 'ogre', 'politician'].includes(cmd.character!)) emit(tx, { type: 'effect-added', effect: { kind: 'stays-evil', target: t, by: null, role: 'pit-hag', until: 'game', note: cmd.character } });
			if (cmd.character === 'village-idiot' && tx.state.phase.kind !== 'over') {
				const all = tx.state.seats.filter((x) => x.character === 'village-idiot').map((x) => x.id), who = tx.answers.drunkIdiot;
				if (all.length > 1) {
					if (who === undefined || !all.includes(who)) refuse('With more than one Village Idiot, one of them is drunk. Which, from now on?', 'drunkIdiot');
					emit(tx, { type: 'effects-ended', match: { kind: 'drunk', role: 'village-idiot' } });
					emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: who!, by: who!, role: 'village-idiot', until: 'game', endsWithSource: true } });
				}
			}
			if (cmd.character === 'evil-twin' && tx.state.phase.kind !== 'over') newEvilTwin(tx, t, cmd.evilTwin);
			return;
		}
		case 'cacklejack': {
			// The Storyteller's own choice: whoever it is, into anything they are not.
			const t = targets[0];
			if (s.seats[t].character === cmd.character) refuse(`${s.seats[t].name} is the ${charDef(getScript(s.scriptId), cmd.character!).name} already.`);
			if (teamOf(s, cmd.character!) === 'traveller') refuse('Nobody becomes a Traveller.');
			emit(tx, { type: 'effects-ended', match: { kind: 'not-me', by } });
			if (!works(tx, by, kind)) return;
			changeCharacter(tx, t, cmd.character!, 'cacklejack', cmd.beliefs);
			if (cmd.character === 'evil-twin' && tx.state.phase.kind !== 'over') newEvilTwin(tx, t, cmd.evilTwin);
			return;
		}
		case CAST: return cast(tx, by, targets[0], cmd);
		case TEA: {
			if (cmd.none) return;
			if (!hattable(s, by).includes(cmd.character!)) refuse(`${s.seats[by].name} may become another ${teamOf(s, s.seats[by].character) === 'demon' ? 'Demon' : 'Minion'} that nobody is.`);
			if (cmd.character === 'lil-monsta') {
				const m = tx.answers.typhonMinion;
				if (m === undefined || teamOf(s, m) !== 'minion' || isMisled(m) || s.seats.some((x) => x.character === m)) refuse(`With Lil\u2019 Monsta nobody is the Demon but whoever minds it, so ${s.seats[by].name} becomes a Minion too. Which one?`, 'typhonMinion');
				emit(tx, { type: 'monsta-comes' });
				changeCharacter(tx, by, m!, 'hatter');
				if (m === 'evil-twin') newEvilTwin(tx, by, cmd.evilTwin);
				return;
			}
			changeCharacter(tx, by, cmd.character!, 'hatter', undefined, true);
			if (cmd.character === 'evil-twin') newEvilTwin(tx, by, cmd.evilTwin);
			return;
		}
		case 'engineer': return engineer(tx, by, cmd);
		case 'summoner': return summon(tx, by, targets, cmd);
		case 'nightwatchman': {
			if (cmd.none) return;
			emit(tx, { type: 'ability-spent', seat: by, ability: 'nightwatchman' });
			goonCatches(tx, by, targets[0]);
			if (works(tx, by, kind)) {
				let as = by;
				// (what they hear is false as well: somebody else is the Nightwatchman, or so they are told)
				if (vortoxForces(tx.state, by, kind)) {
					const w = tx.answers.watchedAs;
					if (w === undefined || w === by || w === targets[0] || !s.seats[w]) refuse(`The Vortox is in play: ${s.seats[targets[0]].name} is told that somebody else is the Nightwatchman. Who?`, 'watchedAs');
					as = w!;
				}
				emit(tx, { type: 'news', seat: targets[0], sees: [{ seat: as, as: 'nightwatchman' }], at: tx.place });
			}
			return;
		}
		case 'ogre': {
			// They take the side of whoever they chose, drunk or poisoned or not, and are not told it.
			goonCatches(tx, by, targets[0]);
			if (!hasAbility(tx.state, by, 'ogre')) return;
			// (the official jinxes: the Spy always counts as evil to them; and if the Recluse does, they are told so)
			const v = s.seats[targets[0]], side: Alignment = (v.character === 'spy' && v.alignment === 'evil') || countsAs(tx, targets[0], 'evil', 'ogreEvil', 'Ogre') ? 'evil' : 'good';
			if (v.character === 'recluse' && v.alignment === 'good' && side === 'evil') emit(tx, { type: 'news', seat: by, words: ['ogre-evil'], at: tx.place });
			if (side === 'good' && staysEvil(tx.state, by)) return;
			if (tx.state.seats[by].alignment !== side) emit(tx, { type: 'alignment-changed', seat: by, alignment: side, quiet: true });
			return;
		}
		case 'widow': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (!works(tx, by, kind)) return;
			const good = tx.state.seats.filter((x) => x.alignment === 'good' && x.id !== by).map((x) => x.id), told = tx.answers.widowTold;
			if (good.length && (told === undefined || !good.includes(told))) refuse('One good player learns that a Widow is in play. Who?', 'widowTold');
			emit(tx, { type: 'effect-added', effect: { kind: 'poisoned', target: t, by, role: 'widow', until: 'game', endsWithSource: true, whileSourceWorks: true } });
			if (told !== undefined) emit(tx, { type: 'news', seat: told, words: ['widow'], at: tx.place });
			return;
		}
		case 'organ-grinder':
			// Drunk until dusk, by their own choice: the votes are open.
			if (targets.length) emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: by, by, role: 'organ-grinder', until: 'dusk' } });
			return;
		case 'al-hadikhia':
			if (cmd.none) return;
			emit(tx, { type: 'hadikhia-chose', by, seats: targets });
			for (const t of targets) goonCatches(tx, by, t);
			return;
		case 'legion':
		case 'atheist':
			for (const t of targets) if (tx.state.phase.kind !== 'over' && (kind === 'atheist' || legionWorks(tx.state))) attemptDeath(tx, t, { cause: 'demon' });
			return;
		case 'monsta-kill':
			// (Lil' Monsta is nobody's ability: whoever minds it may be drunk or poisoned, and it kills all the same)
			for (const t of targets) attemptDeath(tx, t, { cause: 'demon' });
			return;
		case 'lil-monsta':
			if (cmd.none || !targets.length) return;
			return minds(tx, targets[0]);
		case 'riot': case 'leviathan': return riotChooses(tx, by, targets[0]);
		case 'yaggababble':
			for (const t of targets) if (tx.state.phase.kind !== 'over' && works(tx, by, kind)) attemptDeath(tx, t, { cause: 'demon' });
			return;
		case 'harpy': {
			for (const t of targets) goonCatches(tx, by, t);
			if (works(tx, by, kind)) emit(tx, { type: 'effect-added', effect: { kind: 'harpied', target: targets[0], by, role: 'harpy', until: 'dusk', note: String(targets[1]), whileSourceWorks: true } });
			return;
		}
		case 'fearmonger': {
			const t = targets[0], old = tx.state.effects.find((e) => e.kind === 'feared' && e.by === by)?.target;
			goonCatches(tx, by, t);
			if (old !== undefined && (old !== t || !works(tx, by, kind))) emit(tx, { type: 'effects-ended', match: { kind: 'feared', by } });
			if (!works(tx, by, kind)) return;
			if (old !== t) {
				emit(tx, { type: 'effect-added', effect: { kind: 'feared', target: t, by, role: 'fearmonger', until: 'game' } });
				emit(tx, { type: 'fear-changed', by });
			}
			// (the official jinx: the Vizier learns whom they chose)
			for (const v of tx.state.seats) if (v.alive && v.character === 'vizier') emit(tx, { type: 'news', seat: v.id, fears: t, at: tx.place });
			return;
		}
		case 'preacher': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (!works(tx, by, kind) || teamOf(tx.state, tx.state.seats[t].character) !== 'minion') return;
			if (!tx.state.effects.some((e) => e.kind === 'preached' && e.by === by && e.target === t)) emit(tx, { type: 'effect-added', effect: { kind: 'preached', target: t, by, role: 'preacher', until: 'game', endsWithSource: true, whileSourceWorks: true } });
			// (a Marionette thinks they are good, and is not told they were chosen as a Minion)
			if (!isMisled(tx.state.seats[t].character) && tx.state.seats[t].alive) emit(tx, { type: 'news', seat: t, words: ['preacher'], at: tx.place });
			return;
		}
		case 'acrobat': {
			// (what comes of it is looked at after every step until dawn: acrobatFalls)
			goonCatches(tx, by, targets[0]);
			if (hasAbility(tx.state, by, kind)) emit(tx, { type: 'effect-added', effect: { kind: 'acrobat', target: targets[0], by, role: 'acrobat', until: 'dawn' } });
			return;
		}
		case 'lycanthrope': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (!works(tx, by, kind)) return;
			// One made in the middle of the game: who registers as evil for them is settled before their first choice.
			if (!tx.state.effects.some((e) => e.kind === 'registers-evil' && e.by === by)) {
				const paw = tx.answers.fauxPaw, some = tx.state.seats.filter((x) => x.alignment === 'good' && x.id !== by).map((x) => x.id);
				if (some.length) {
					if (paw === undefined || !some.includes(paw)) refuse('Which good player registers as evil while there is a Lycanthrope?', 'fauxPaw');
					markFauxPaw(tx, by, paw!);
				}
			}
			if (countsAs(tx, t, 'good', 'lycanGood', 'Lycanthrope') && attemptDeath(tx, t, { cause: 'lycanthrope' }) && tx.state.phase.kind === 'night') {
				emit(tx, { type: 'effect-added', effect: { kind: 'no-demon-kill', target: by, by, role: 'lycanthrope', until: 'dawn' } });
			}
			return;
		}
		case 'huntsman': {
			if (cmd.none) return;
			const t = targets[0];
			emit(tx, { type: 'ability-spent', seat: by, ability: 'huntsman' });
			goonCatches(tx, by, t);
			if (!works(tx, by, kind) || tx.state.seats[t].character !== 'damsel') return;
			const some = townsfolkOut(tx.state), to = tx.answers.newTownsfolk;
			if (!some.length) return;
			if (to === undefined || !some.includes(to)) refuse(`${tx.state.seats[t].name} is the Damsel, and the Huntsman has found them. Which Townsfolk do they become?`, 'newTownsfolk');
			changeCharacter(tx, t, to!, 'huntsman');
			return;
		}
		case 'lleech': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (hasAbility(tx.state, by, 'lleech') && hostOf(tx.state, by) === null) {
				emit(tx, { type: 'effect-added', effect: { kind: 'host', target: t, by, role: 'lleech', until: 'game', endsWithSource: true } });
				emit(tx, { type: 'effect-added', effect: { kind: 'poisoned', target: t, by, role: 'lleech', until: 'game', endsWithSource: true, whileSourceWorks: true } });
				// (made a Lleech later in the game: one to poison and one to kill, the same night)
				if (targets[1] !== undefined) {
					goonCatches(tx, by, targets[1]);
					if (works(tx, by, kind)) attemptDeath(tx, targets[1], { cause: 'demon' });
				}
				return;
			}
			if (works(tx, by, kind)) attemptDeath(tx, t, { cause: 'demon' });
			return;
		}
		case 'ojo': {
			if (cmd.character === 'goon') for (const x of s.seats) if (x.character === 'goon') goonCatches(tx, by, x.id);
			if (!works(tx, by, kind)) return;
			const all = tx.state.seats.filter((x) => x.character === cmd.character), live = all.filter((x) => x.alive || x.undead).map((x) => x.id);
			// (theirs who has it, if they are dead already: nobody dies)
			if (all.length && !live.length) return;
			let t = live[0];
			if (live.length !== 1) {
				const some = live.length ? live : tx.state.seats.filter((x) => x.alive).map((x) => x.id), said = tx.answers.ojoDies, what = charDef(getScript(s.scriptId), cmd.character!).name;
				if (said === undefined || !some.includes(said)) refuse(live.length ? `More than one player is the ${what}. Which of them dies?` : `Nobody is the ${what}. The Ojo\u2019s choice falls on someone of yours: who dies?`, 'ojoDies');
				t = said!;
			}
			attemptDeath(tx, t, { cause: 'demon' });
			return;
		}
		case 'philosopher': {
			if (cmd.none) return;
			if (teamAlignment(charDef(getScript(s.scriptId), cmd.character!).team) !== 'good') refuse('The Philosopher chooses a good character.');
			emit(tx, { type: 'ability-spent', seat: by, ability: 'philosopher' });
			const whole = TAKEN_WHOLE.has(cmd.character!);
			if (!works(tx, by, kind)) {
				// (drunk or poisoned: they have nothing, and are not told so)
				if (!whole && s.seats[by].believes === 'philosopher') emit(tx, { type: 'brewed', seat: by, character: cmd.character!, at: tx.place, idle: true });
				return;
			}
			// They gain the ability, and are the Philosopher still (but for a few that are nothing without being that character); whoever has it is drunk while the Philosopher keeps it.
			const holder = drunkHolder(tx, holdersOf(s, 'philosopher', by, cmd.character!), cmd.character!, cmd.drunk);
			// (a Cannibal who ate a Philosopher only has it until the next meal: they stay the Cannibal)
			if (s.seats[by].character === 'cannibal') emit(tx, { type: 'cannibal-gained', seat: by, character: cmd.character! });
			else if (whole || s.seats[by].character !== 'philosopher') changeCharacter(tx, by, cmd.character!, 'philosopher', cmd.beliefs, true);
			else emit(tx, { type: 'brewed', seat: by, character: cmd.character!, at: tx.place });
			if (holder !== null) emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: holder, by, role: 'philosopher', until: 'game', whileSourceWorks: true } });
			// (the official jinx: with the Bounty Hunter's ability gained, a Townsfolk might turn evil)
			if (cmd.character === 'bounty-hunter') {
				const who = tx.answers.turnsEvil, may = tx.state.seats.filter((x) => x.id !== by && x.alignment === 'good' && teamOf(tx.state, x.character) === 'townsfolk').map((x) => x.id);
				if (may.length && (who === undefined || (who !== null && !may.includes(who)))) refuse('With the Bounty Hunter\u2019s ability gained, a Townsfolk might turn evil. Who, if anybody?', 'turnsEvil');
				if (who !== undefined && who !== null) emit(tx, { type: 'alignment-changed', seat: who, alignment: 'evil' });
			}
			return;
		}
		case 'barber': case SHEARS: {
			// The Demon chooses, for the dead Barber: two players swap characters; alignments stay. It may be one of them itself, but no other Demon may.
			const dead = kind === SHEARS ? s.seats.find((x) => !x.alive && !x.bornDead && !s.spent.includes(`${x.id}:barber`) && hasAbility(s, x.id, 'barber') && !offFor(s, x.id, 'barber') && (s.night!.dayDeaths.includes(x.id) || s.night!.deaths.includes(x.id)))!.id : by;
			emit(tx, { type: 'ability-spent', seat: dead, ability: 'barber' });
			if (cmd.none || !works(tx, dead, 'barber')) return;
			const fiends = targets.filter((t) => teamOf(s, s.seats[t].character) === 'demon');
			if (fiends.length > 1 || fiends.some((t) => !reallyAlive(s, t))) refuse('The Demon may be one of the two themself, but may not choose another Demon.');
			// (whoever becomes the Demon first, so that there is always one)
			const a = targets.find((t) => t !== fiends[0])!, b = targets.find((t) => t !== a)!;
			const ca = s.seats[a].character, cb = s.seats[b].character;
			changeCharacter(tx, a, cb, 'barber', cmd.beliefs);
			changeCharacter(tx, b, ca, 'barber', cmd.beliefs);
			for (const [t, now, before] of [[a, cb, ca], [b, ca, cb]] as const) {
				if (now === 'evil-twin' && before !== now && tx.state.phase.kind !== 'over') newEvilTwin(tx, t, cmd.evilTwin);
			}
			return;
		}
		case 'sweetheart': {
			// The Storyteller chooses who is drunk for the rest of the game.
			emit(tx, { type: 'ability-spent', seat: by, ability: 'sweetheart' });
			if (hasAbility(s, by, 'sweetheart')) emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: targets[0], by, role: 'sweetheart', until: 'game' } });
			return;
		}
		case 'bureaucrat':
		case 'thief': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (works(tx, by, kind)) emit(tx, { type: 'effect-added', effect: { kind: kind === 'bureaucrat' ? 'vote-x3' : 'vote-minus', target: t, by, role: kind, until: 'dusk', whileSourceWorks: true } });
			return;
		}
		case 'barista': {
			// The Storyteller picks the player and the mode; the player learns it.
			const t = targets[0];
			goonCatches(tx, by, t);
			if (cmd.barista === undefined) refuse('The Barista: is the player sober and healthy, or does their ability act twice?', 'barista');
			if (!works(tx, by, kind)) return;
			if (cmd.barista === 'sober') emit(tx, { type: 'effect-added', effect: { kind: 'sober', target: t, by, role: 'barista', until: 'dusk', whileSourceWorks: true } });
			else {
				emit(tx, { type: 'effect-added', effect: { kind: 'twice', target: t, by, role: 'barista', until: 'dusk', whileSourceWorks: true } });
				// (a once-a-game ability already used may be used once more; a wake already over tonight comes again)
				const used = [...TWICE_A_GAME].find((x) => !['klutz', 'moonchild', 'fool'].includes(x) && s.seats[t].alive && hasAbility(s, t, x) && s.spent.includes(`${t}:${x}`));
				if (used) emit(tx, { type: 'ability-again', seat: t, ability: used });
				for (const d of s.night!.done) if (TWICE_A_NIGHT.has(d.split(':')[0]) && Number(d.split(':')[1]) === t && !d.endsWith(':again') && !s.night!.again?.some((x) => x.step === d)) emit(tx, { type: 'acts-again', step: d, order: tx.place + 0.0001 });
			}
			emit(tx, { type: 'news', seat: t, words: [cmd.barista === 'sober' ? 'barista-sober' : 'barista-twice'], at: tx.place });
			return;
		}
		case 'harlot': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (cmd.harlot === undefined) refuse('Does the player agree to show their character to the Harlot, and do both die?', 'harlot');
			if (!works(tx, by, kind) || cmd.harlot !== 'both-die') return;
			attemptDeath(tx, t, { cause: 'harlot' });
			attemptDeath(tx, by, { cause: 'harlot' });
			return;
		}
		case 'bone-collector': {
			if (cmd.none) return;
			emit(tx, { type: 'ability-spent', seat: by, ability: 'bone-collector' });
			const t = targets[0];
			goonCatches(tx, by, t);
			if (works(tx, by, kind)) {
				emit(tx, { type: 'effect-added', effect: { kind: 'keeps-ability', target: t, by, role: 'bone-collector', until: 'dusk', whileSourceWorks: true } });
				// "Regains their ability, once-per-game abilities included": what they had used is unused again (as when brought back to life).
				emit(tx, { type: 'abilities-restored', seat: t });
			}
			return;
		}
		case 'apprentice': {
			// Good: a Townsfolk ability; evil: a Minion ability (we model it as becoming that character; still a Traveller).
			const want = s.seats[by].alignment === 'good' ? 'townsfolk' : 'minion';
			if (teamOf(s, cmd.character!) !== want) refuse(`The ${s.seats[by].alignment} Apprentice gains a ${want === 'townsfolk' ? 'Townsfolk' : 'Minion'} ability.`);
			// The Marionette has no ability of its own to gain: it is a seat's hidden part, set up at the start.
			if (cmd.character === 'marionette') refuse('The Marionette has no ability for the Apprentice to gain.');
			emit(tx, { type: 'ability-spent', seat: by, ability: 'first-night' });
			changeCharacter(tx, by, cmd.character!, 'apprentice');
			if (cmd.character === 'evil-twin') newEvilTwin(tx, by, cmd.evilTwin);
			return;
		}
		case 'no-dashii':
		case 'kazali':
		case 'lord-of-typhon':
		case 'vortox': {
			goonCatches(tx, by, targets[0]);
			if (works(tx, by, kind)) attemptDeath(tx, targets[0], { cause: 'demon' });
			return;
		}
		case 'fang-gu': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (!works(tx, by, kind)) return;
			// The first Outsider it chooses (once a game): they become an evil Fang Gu, and the old one dies instead.
			// Official: if the Outsider does not die (the Monk, the Innkeeper, the Tea Lady...), they do not become the Fang Gu and the Fang Gu does not die.
			const shielded = noDemonKill(s) || safeFromDemon(s, t) || hasWorkingAbility(s, t, 'soldier') || innkeeperProtects(s, t) || teaLadyProtects(tx, t) || abilityWorks(s, t, 'sailor')
				|| (!!s.fabled?.some((f) => f.id === 'storm-catcher' && f.character === s.seats[t].character) && s.seats[t].alignment === 'good');
			if (t !== by && s.seats[t].alive && !shielded && teamOf(s, s.seats[t].character) === 'outsider' && !s.spent.some((x) => x.endsWith(':fang-gu'))) {
				const left = leaves(tx.state, by, 'fang-gu');
				emit(tx, { type: 'ability-spent', seat: by, ability: 'fang-gu' });
				emit(tx, { type: 'became-demon', seat: t, character: 'fang-gu', via: 'fang-gu', at: tx.place });
				emit(tx, { type: 'died', seat: by, cause: 'fang-gu' });
				checkWin(tx);
				mourn(tx, by, left);
				return;
			}
			attemptDeath(tx, t, { cause: 'demon' });
			return;
		}
		case 'vigormortis': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (!works(tx, by, kind)) return;
			const minion = teamOf(s, s.seats[t].character) === 'minion';
			const died = attemptDeath(tx, t, { cause: 'demon' });
			// Only a Minion it kills now (not one already dead) keeps their ability.
			if (!died || !minion || tx.state.seats[t].alive || tx.state.phase.kind === 'over') return;
			// A Minion it kills keeps their ability, and the nearest Townsfolk on one side of them (dead or alive) is poisoned: which side, for good.
			const nb = nearestTownsfolk(tx.state, t);
			if (nb.length > 1 && (cmd.poisonNeighbour === undefined || !nb.includes(cmd.poisonNeighbour))) refuse('Which of their Townsfolk neighbours is poisoned?', 'poisonNeighbour');
			emit(tx, { type: 'effect-added', effect: { kind: 'keeps-ability', target: t, by, role: 'vigormortis', until: 'game', endsWithSource: true, note: nb.length > 1 && cmd.poisonNeighbour === nb[1] ? 'back' : 'on' } });
			return;
		}
		// ---- Demons ----
		case 'imp': {
			const t = targets[0];
			goonCatches(tx, by, t);
			if (!works(tx, by, kind)) return;
			if (t === by) {
				// A Monk-protected Imp who chooses themself: nothing happens, and no new Imp is made. Nor for one the Innkeeper keeps safe (only the Assassin gets past).
				if (safeFromDemon(tx.state, by)) return emit(tx, { type: 'kill-prevented', target: by, reason: 'protected by the Monk' });
				if (innkeeperProtects(tx.state, by)) return emit(tx, { type: 'kill-prevented', target: by, reason: 'the Innkeeper' });
				if (noDemonKill(tx.state)) return emit(tx, { type: 'kill-prevented', target: by, reason: 'the Demon kills no one tonight' });
				return starpass(tx, by, cmd.newDemon);
			}
			attemptDeath(tx, t, { cause: 'demon' });
			return;
		}
		case 'zombuul': {
			goonCatches(tx, by, targets[0]);
			if (works(tx, by, kind)) attemptDeath(tx, targets[0], { cause: 'demon' });
			return;
		}
		case 'pukka': {
			const t = targets[0];
			goonCatches(tx, by, t);
			const now = works(tx, by, kind);
			const n = tx.state.night!.n;
			// The one poisoned on an earlier night dies now (if the Pukka has its ability), then is healthy.
			const before = tx.state.effects.filter((e) => e.kind === 'poisoned' && e.role === 'pukka' && e.by === by && e.note !== String(n));
			if (now) emit(tx, { type: 'effect-added', effect: { kind: 'poisoned', target: t, by, role: 'pukka', until: 'game', endsWithSource: true, whileSourceWorks: true, note: String(n) } });
			if (now) {
				for (const e of before) {
					attemptDeath(tx, e.target, { cause: 'demon' });
					emit(tx, { type: 'effects-ended', match: { kind: 'poisoned', role: 'pukka', target: e.target, by } });
				}
			}
			return;
		}
		case 'shabaloth': {
			const last = lastChoices(tx.state, by, 'shabaloth').filter((t) => !tx.state.seats[t].alive);
			if (last.length && works(tx, by, kind)) {
				if (cmd.regurgitate === undefined) refuse('Does a player the Shabaloth chose last night come back? Choose them, or no one.', 'regurgitate');
				if (cmd.regurgitate !== null) {
					if (!last.includes(cmd.regurgitate!)) refuse('Only a dead player the Shabaloth chose last night can come back.');
					emit(tx, { type: 'revived', seat: cmd.regurgitate!, by: 'shabaloth', at: tx.place });
				}
			}
			remember(tx, by, 'shabaloth', targets);
			// One at a time: choosing the Goon makes the rest fail.
			for (const t of targets) {
				if (tx.state.phase.kind === 'over') return; // the Demon killed itself: nothing more happens
				goonCatches(tx, by, t);
				if (works(tx, by, kind)) attemptDeath(tx, t, { cause: 'demon' });
			}
			return;
		}
		case 'po': {
			const charged = tx.state.effects.some((e) => e.kind === 'po-charged' && e.by === by);
			if (cmd.none) {
				// Even a drunk Po that chose no one gets three next time.
				emit(tx, { type: 'effect-added', effect: { kind: 'po-charged', target: by, by, role: 'po', until: 'game' } });
				return;
			}
			if (charged) emit(tx, { type: 'effects-ended', match: { kind: 'po-charged', by } });
			for (const t of targets) {
				if (tx.state.phase.kind === 'over') return;
				goonCatches(tx, by, t);
				if (works(tx, by, kind)) attemptDeath(tx, t, { cause: 'demon' });
			}
			return;
		}
	}
}

/** The Kazali makes a Minion of somebody, on the first night: as if they had been dealt so. */
function cast(tx: Tx, by: SeatId, t: SeatId, cmd: Extract<Command, { type: 'choose' }>) {
	const s = tx.state, c = cmd.character!, v = s.seats[t];
	if (v.traveller || teamOf(s, v.character) === 'minion') refuse('Choose somebody who is not a Minion yet.');
	if (teamOf(s, c) !== 'minion' || s.seats.some((x) => x.character === c)) refuse('The Kazali chooses a Minion nobody is yet.');
	// (the official jinx: beside the Demon; they go on thinking they are who they were dealt)
	if (c === 'marionette' && !beside(s, by).includes(t)) refuse('The Marionette has to sit beside the Demon.');
	const dealt = v.believes, good = ['townsfolk', 'outsider'].includes(teamOf(s, dealt)) && !isMisled(dealt);
	// (a Lunatic made the Marionette thinks they are somebody good from now on)
	const thinks = c !== 'marionette' ? c : good ? dealt : beliefFor(tx, t, c, cmd.beliefs?.[t]);
	// The evil Townsfolk a Bounty Hunter brings, if the Bounty Hunter is made a Minion, is not (the official jinx).
	if (v.character === 'bounty-hunter') for (const x of s.seats) if (x.id !== t && x.alignment === 'evil' && teamOf(s, x.character) === 'townsfolk') emit(tx, { type: 'alignment-changed', seat: x.id, alignment: 'good' });
	emit(tx, { type: 'character-changed', seat: t, character: c, believes: thinks, by: 'kazali', at: tx.place });
	emit(tx, { type: 'alignment-changed', seat: t, alignment: 'evil' });
	if (s.redHerring === t) emit(tx, { type: 'red-herring-set', seat: null });
	emit(tx, { type: 'effects-ended', match: { kind: 'registers-evil', target: t } });
	if (c !== 'marionette') emit(tx, { type: 'news', seat: t, character: true, was: dealt, dealt, at: tx.place });
	else if (thinks !== dealt) tellChange(tx, t, dealt, false);
	if (c === 'evil-twin') newEvilTwin(tx, t, cmd.evilTwin);
}

/** The Engineer: which Minions, or which Demon, there are to be. One who is already stays; the rest change. */
function engineer(tx: Tx, by: SeatId, cmd: Extract<Command, { type: 'choose' }>) {
	if (cmd.none) return;
	const s = tx.state, list = several(cmd.character), minions = engineerMinions(s), script = getScript(s.scriptId);
	const teams = new Set(list.map((c) => script.characters.find((d) => d.id === c)?.team));
	const demon = teams.has('demon');
	if (teams.size !== 1 || !(demon || teams.has('minion')) || new Set(list).size !== list.length) refuse('The Engineer chooses one Demon, or the Minions.');
	if (demon ? list.length !== 1 : list.length !== minions.length) refuse(demon ? 'The Engineer chooses one Demon.' : `The Engineer chooses ${minions.length} Minion${minions.length === 1 ? '' : 's'}, as many as there are.`);
	if (list.includes('marionette') && !s.seats.some((x) => x.character === 'marionette')) refuse('Nobody can be made the Marionette in the middle of a game.');
	emit(tx, { type: 'ability-spent', seat: by, ability: 'engineer' });
	// (the official jinx: no ability while Legion is in play)
	if (!works(tx, by, 'engineer') || s.seats.some((x) => x.character === 'legion')) return;
	if (demon) {
		// (whoever minds Lil' Monsta is the Demon: they become the new one, and there is nothing left to mind)
		const d = s.seats.find((x) => reallyAlive(s, x.id) && isDemon(s, x.id));
		if (d && s.monsta?.seat === d.id) emit(tx, { type: 'monsta-gone' });
		if (d && !s.seats.some((x) => x.character === list[0])) changeCharacter(tx, d.id, list[0], 'engineer');
		return;
	}
	const stay = minions.filter((x) => list.includes(x.character)), go = minions.filter((x) => !stay.includes(x)), come = list.filter((c) => !stay.some((x) => x.character === c));
	const who: Record<number, CharacterId> = go.length === 1 ? { [go[0].id]: come[0] } : tx.answers.engineered ?? {};
	if (go.length > 1 && !(go.every((x) => come.includes(who[x.id])) && new Set(go.map((x) => who[x.id])).size === go.length)) refuse(`The Engineer chose ${come.map((c) => 'the ' + charDef(script, c).name).join(' and ')}. Which Minion becomes which?`, 'engineered');
	for (const x of go) {
		// (the official jinx: a living Summoner no longer in play, and the third night is the Storyteller's)
		const lost = x.character === 'summoner' && x.alive && summonComes(tx.state);
		if (lost) emit(tx, { type: 'summoner-lent', seat: x.id });
		changeCharacter(tx, x.id, who[x.id], 'engineer');
	}
	for (const x of go) if (who[x.id] === 'evil-twin' && tx.state.phase.kind !== 'over') newEvilTwin(tx, x.id, cmd.evilTwin);
}

/** The Summoner's third night (or the Storyteller's, for them): somebody becomes an evil Demon. */
function summon(tx: Tx, by: SeatId, targets: SeatId[], cmd: Extract<Command, { type: 'choose' }>) {
	const s = tx.state, early = s.night!.n < SUMMON_NIGHT;
	if (cmd.none) return;
	const c = cmd.character!;
	if (!summonable(s).includes(c)) refuse('The Summoner chooses a Demon that nobody is.');
	if (early && c !== 'pukka') refuse('Only the Pukka can be summoned a night early.');
	emit(tx, { type: 'ability-spent', seat: by, ability: 'summoner' });
	const ask = (key: 'summonWho' | 'puppet', from: SeatId[], text: string): SeatId => { const x = tx.answers[key]; if (x === undefined || !from.includes(x)) refuse(text, key); return x!; };
	const name = charDef(getScript(s.scriptId), c).name;
	const lord = (x: SeatId) => c !== 'lord-of-typhon' || beside(s, x).some((b) => teamOf(s, s.seats[b].character) === 'minion');
	const t = targets[0] ?? ask('summonWho', s.seats.filter((x) => !x.traveller && (x.alive || c === 'zombuul') && lord(x.id)).map((x) => x.id), `${s.seats[by].character === 'alchemist' ? 'The Alchemist' : 'The Poppy Grower lives: the Summoner'} chose the ${name}, but not who it is. Who becomes the ${name}?`);
	if (s.seats[t].traveller) refuse('A Traveller cannot become the Demon.');
	if (!lord(t)) refuse('A summoned Lord of Typhon sits beside a Minion.');
	goonCatches(tx, by, t);
	if (!tx.hand && !works(tx, by, 'summoner')) return;
	emit(tx, { type: 'became-demon', seat: t, character: c, via: 'summoner', at: tx.place, ...(c === 'zombuul' && !s.seats[t].alive ? { undead: true } : {}) });
	const evil = (x: SeatId, m: CharacterId) => {
		const was = tx.state.seats[x].believes, turned = tx.state.seats[x].alignment !== 'evil', puppet = m === 'marionette';
		const thinks = !puppet ? m : ['townsfolk', 'outsider'].includes(teamOf(s, was)) ? was : beliefFor(tx, x, m, cmd.beliefs?.[x]);
		emit(tx, { type: 'character-changed', seat: x, character: m, believes: thinks, by: 'summoner', at: tx.place });
		if (turned) emit(tx, { type: 'alignment-changed', seat: x, alignment: 'evil' });
		if (!puppet) tellChange(tx, x, was, turned);
		else if (thinks !== was) tellChange(tx, x, was, false);
	};
	if (c === 'lord-of-typhon') {
		const other = beside(tx.state, t).find((x) => teamOf(tx.state, tx.state.seats[x].character) !== 'minion' && !tx.state.seats[x].traveller);
		const free = charactersOfTeam(getScript(s.scriptId), 'minion').map((x) => x.id).filter((x) => !isMisled(x) && !tx.state.seats.some((q) => q.character === x));
		if (other !== undefined && free.length) {
			const m = tx.answers.typhonMinion;
			if (m === undefined || !free.includes(m)) refuse(`${tx.state.seats[other].name}, on the Lord of Typhon\u2019s other side, becomes an evil Minion. Which one?`, 'typhonMinion');
			evil(other, m!);
			if (m === 'evil-twin') newEvilTwin(tx, other, cmd.evilTwin);
		}
	}
	// The Marionette, kept back until there was a Demon to sit by.
	if (s.puppetLater) {
		const from = puppets(tx.state, t);
		if (from.length) evil(from.length === 1 ? from[0] : ask('puppet', from, `The Marionette sits beside the Demon. Which of ${from.map((x) => s.seats[x].name).join(' and ')} is it? They are not told.`), 'marionette');
	}
}

/** The single-player abilities, once the Goon has had their say. */
function single(tx: Tx, kind: string, by: SeatId, t: SeatId, cmd: Extract<Command, { type: 'choose' }>) {
	const s = tx.state;
	const ok = works(tx, by, kind);
	switch (kind) {
		case 'poisoner':
			if (ok) emit(tx, { type: 'effect-added', effect: { kind: 'poisoned', target: t, by, role: 'poisoner', until: 'dusk', endsWithSource: true } });
			return;
		case 'monk':
			if (ok) emit(tx, { type: 'effect-added', effect: { kind: 'safe-from-demon', target: t, by, role: 'monk', until: 'dawn' } });
			return;
		case 'butler':
			// Any Butler choosing is a real Butler (the Drunk thinks they are a Townsfolk); poisoned or not, they pick a master.
			emit(tx, { type: 'effects-ended', match: { kind: 'master', by } });
			emit(tx, { type: 'effect-added', effect: { kind: 'master', target: t, by, role: 'butler', until: 'game' } });
			return;
		case 'sailor':
			if (!ok) return;
			if (cmd.drunk === undefined || (cmd.drunk !== by && cmd.drunk !== t)) refuse('Who is drunk until dusk: the Sailor or the player they chose?', 'drunk');
			emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: cmd.drunk!, by, role: 'sailor', until: 'dusk' } });
			return;
		case 'exorcist':
			// (the official jinxes: whoever they choose, Riot or the Leviathan had better leave alone by day)
			if (ok && reallyAlive(s, t) && getScript(s.scriptId).characters.some((c) => c.id === 'riot' || c.id === 'leviathan')) emit(tx, { type: 'effect-added', effect: { kind: 'exorcist-chose', target: t, by, role: 'exorcist', until: 'dawn' } });
			if (ok && isDemon(s, t) && reallyAlive(s, t)) {
				emit(tx, { type: 'effect-added', effect: { kind: 'exorcised', target: t, by, role: 'exorcist', until: 'dawn' } });
			}
			return;
		case 'gambler': {
			if (!ok) return;
			// A Spy or Recluse might register as the character guessed, or as another: the Storyteller says.
			const may = registrations(tx.state, t).characters;
			let right = s.seats[t].character === cmd.character;
			if (may.length > 1 && may.includes(cmd.character!)) {
				const said = tx.answers.gamblerRight;
				if (said === undefined) refuse(`${s.seats[t].name} might register as the ${charDef(getScript(s.scriptId), cmd.character!).name} to the Gambler, or not. Is the guess right?`, 'gamblerRight');
				right = said!;
			}
			if (!right) attemptDeath(tx, by, { cause: 'gambler' });
			return;
		}
		case 'professor':
			// Choosing no one keeps the once-per-game ability for another night.
			if (t === undefined) return;
			emit(tx, { type: 'ability-spent', seat: by, ability: 'professor' });
			if (ok && teamOf(s, s.seats[t].character) === 'townsfolk') emit(tx, { type: 'revived', seat: t, by: 'professor', at: tx.place });
			return;
		case 'devils-advocate':
			if (ok) emit(tx, { type: 'effect-added', effect: { kind: 'survives-execution', target: t, by, role: 'devils-advocate', until: 'dusk', whileSourceWorks: true } });
			return;
		case 'godfather':
			if (ok) attemptDeath(tx, t, { cause: 'godfather' });
			return;
	}
}

// ---- death and what follows -----------------------------------------------------

interface Death {
	cause: DeathCause;
	/** The Assassin: nothing stops it. */
	ignoreProtection?: boolean;
	/** Already bounced from the Mayor once. */
	bounced?: boolean;
}

/** A working Tea Lady keeps them alive. Where it turns on how a neighbour registers, the Storyteller says. */
function teaLadyProtects(tx: Tx, t: SeatId): boolean {
	const { verdict, doubt } = teaLady(tx.state, t);
	if (verdict !== 'ask') return verdict === 'protects';
	const said = tx.answers.teaLady;
	const names = doubt.map((d) => tx.state.seats[d].name).join(' and ');
	if (said === undefined) refuse(`${names} might register as good or as evil to the Tea Lady. Does the Tea Lady protect ${tx.state.seats[t].name}?`, 'teaLady');
	return said!;
}

/** Does this player count as `side` to an ability? Where they might or might not (a Spy, a Recluse), the Storyteller says. */
function countsAs(tx: Tx, id: SeatId, side: Alignment, key: 'moonchildGood' | 'klutzEvil' | 'ogreEvil' | 'lycanGood', ability: string): boolean {
	const sides = registrations(tx.state, id).alignments;
	if (sides.every((a) => a === side)) return true;
	if (!sides.includes(side)) return false;
	const said = tx.answers[key];
	if (said === undefined) refuse(`${tx.state.seats[id].name} might register as ${side} to the ${ability}. Do they, this time?`, key);
	return said!;
}

/**
 * The one door every death goes through. Protections first (the Monk, the
 * Soldier, the Innkeeper, the Tea Lady, the Sailor), then the Mayor's bounce,
 * then the Fool; the Zombuul's first death only seems real. Returns true if
 * the player died (or seemed to).
 */
function attemptDeath(tx: Tx, t: SeatId, d: Death): boolean {
	const s = tx.state;
	const v = seat(s, t);
	if (!v.alive && !v.undead) return false; // the dead cannot die again
	const night = s.phase.kind === 'night';
	if (!d.ignoreProtection) {
		const prevent = (reason: string) => { emit(tx, { type: 'kill-prevented', target: t, reason }); return false; };
		if (hostKeeps(s, t)) return prevent('its host lives');
		if (vizierLives(s, t)) return prevent('the Vizier');
		if (d.cause === 'demon' && noDemonKill(s)) return prevent('the Demon kills no one tonight');
		if (d.cause === 'demon' && safeFromDemon(s, t)) return prevent('protected by the Monk');
		if (d.cause === 'demon' && hasWorkingAbility(s, t, 'soldier')) return prevent('the Soldier');
		if (night && innkeeperProtects(s, t)) return prevent('the Innkeeper');
		if (teaLadyProtects(tx, t)) return prevent('the Tea Lady');
		if (d.cause !== 'execution' && s.fabled?.some((f) => f.id === 'storm-catcher' && f.character === v.character) && v.alignment === 'good') return prevent('the Storm Catcher');
		if (abilityWorks(s, t, 'sailor')) return prevent('the Sailor');
		if (night && !d.bounced && hasWorkingAbility(s, t, 'mayor')) {
			const to = tx.answers.mayorRedirect;
			if (to === undefined) refuse('The Mayor would die tonight. Does someone else die instead? Choose them, or no one.', 'mayorRedirect');
			if (to !== null) {
				validTarget(s, to!);
				if (to === t) refuse('Choose someone other than the Mayor, or no one.');
				tx.redirected = true;
				emit(tx, { type: 'kill-redirected', from: t, to: to! });
				return attemptDeath(tx, to!, { ...d, bounced: true });
			}
		}
		if (abilityWorks(s, t, 'fool') && !s.spent.includes(`${t}:fool`)) {
			emit(tx, { type: 'ability-spent', seat: t, ability: 'fool' });
			return prevent('the Fool');
		}
	}
	// The Zombuul's first death: they seem to die, and live on.
	if (abilityWorks(s, t, 'zombuul') && !v.undead) {
		emit(tx, { type: 'seems-dead', seat: t, cause: d.cause });
		checkWin(tx);
		return true;
	}
	die(tx, t, d.cause);
	return true;
}

/** The Lycanthrope or the Princess: the Demon kills no one tonight. */
const noDemonKill = (s: GameState) => s.effects.some((e) => e.kind === 'no-demon-kill' && inForce(s, e));
/** The Townsfolk nobody is, for a Damsel found. */
export function townsfolkOut(s: GameState): CharacterId[] {
	const all = charactersOfTeam(getScript(s.scriptId), 'townsfolk').map((c) => c.id), free = all.filter((c) => !s.seats.some((x) => x.character === c));
	return free.length ? free : all;
}

/** The Cannibal and a few they might eat (the official jinxes): told of the Butler's or the Zealot's ability; and shown what the Juggler guessed right. */
function eatenBy(tx: Tx, t: SeatId) {
	const s = tx.state, v = s.seats[t];
	if (v.alignment === 'evil') return;
	for (const c of s.seats) if (c.alive && c.character === 'cannibal' && c.eaten?.character === v.character) {
		if (v.character === 'butler' || v.character === 'zealot') emit(tx, { type: 'news', seat: c.id, words: ['ate-' + v.character], ...(s.phase.kind === 'night' ? { at: tx.place } : {}) });
		if (v.character === 'juggler' && !s.spent.includes(`${t}:juggler`)) for (const g of s.effects.filter((e) => e.kind === 'juggled' && e.by === t)) emit(tx, { type: 'effect-added', effect: { kind: 'juggled', target: g.target, by: c.id, role: 'juggler', until: 'game', note: g.note } });
	}
}

/** A player dies, and everything that follows from it. */
function die(tx: Tx, t: SeatId, cause: DeathCause) {
	const s = tx.state;
	const aliveBefore = livingResidents(s).length; // the Scarlet Woman counts the players alive, not the Travellers
	const v = seat(s, t);
	const wasDemon = isDemon(s, t), minded = s.monsta?.seat === t && teamOf(s, v.character) !== 'demon';
	const demonCharacter = v.character;
	const wasMinion = teamOf(s, v.character) === 'minion' || (v.character === 'legion' && !isDroisoned(s, t));
	const left = leaves(s, t, cause);
	// (the official jinx: a Mastermind whose ability the Vigormortis kept has it still when the Vigormortis dies)
	const kept = demonCharacter === 'vigormortis' && s.seats.some((x) => !x.alive && abilityWorks(s, x.id, 'mastermind'));
	// (a Demon kills on its own step: whose step this is says which Demon, for the Sage)
	const by = cause === 'demon' ? tx.actor : null;
	emit(tx, { type: 'died', seat: t, cause, ...(by === null ? {} : { by }) });
	if (cause === 'execution') eatenBy(tx, t);
	// The Minstrel: a Minion dying by execution makes everyone else drunk until dusk tomorrow
	// (counted from the day of the execution: for a madness execution at night, the day just ended).
	const exDay = executionDay(tx.state);
	if (cause === 'execution' && wasMinion && exDay !== null) {
		for (const m of tx.state.seats.filter((x) => abilityWorks(tx.state, x.id, 'minstrel'))) {
			for (const x of tx.state.seats) {
				// (the official jinx: Legion keeps its ability)
				if (x.id === m.id || (v.character === 'legion' && x.character === 'legion') || (charDef(getScript(s.scriptId), x.character).team as string) === 'traveller') continue;
				emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: x.id, by: m.id, role: 'minstrel', until: { dusk: exDay + 2 } } });
			}
		}
	}
	if (wasDemon) {
		const sw = scarletWomanCatches(tx.state, aliveBefore);
		// (the official jinx: the Scarlet Woman minds Lil' Monsta from then on)
		if (sw !== null && minded) { emit(tx, { type: 'monsta-minded', seat: sw, keeps: true }); emit(tx, { type: 'news', seat: sw, words: ['lil-monsta'], ...(tx.state.phase.kind === 'night' ? { at: tx.place } : {}) }); }
		// (nobody else is made Legion or Riot while there are others: it is not dead yet)
		else if (sw !== null && !(['legion', 'riot'].includes(demonCharacter) && livingDemons(tx.state).length)) emit(tx, { type: 'became-demon', seat: sw, character: demonCharacter, via: 'scarlet-woman', at: tx.place, keeps: true });
	}
	// The Grandmother dies with her grandchild, if the Demon killed them (after a Scarlet Woman has caught the Demon, so the game is not called over between).
	if (cause === 'demon') {
		for (const g of tx.state.effects.filter((e) => e.kind === 'grandchild' && e.target === t)) {
			if (g.by !== null && abilityWorks(tx.state, g.by, 'grandmother')) attemptDeath(tx, g.by, { cause: 'grandmother' });
		}
	}
	lleechFollows(tx, cause === 'execution');
	checkWin(tx, { demonExecuted: wasDemon && cause === 'execution', kept });
	mourn(tx, t, left);
}

/** What this death will set off, asked before they are dead: the abilities that work when their owner dies. */
const leaves = (s: GameState, t: SeatId, cause: DeathCause) => ({
	wails: (cause === 'demon' || cause === 'starpass') && s.phase.kind === 'night' && hasWorkingAbility(s, t, 'banshee'), grown: hasWorkingAbility(s, t, 'poppy-grower'),
	farmed: s.phase.kind === 'night' && hasWorkingAbility(s, t, 'farmer'), plague: hasWorkingAbility(s, t, 'plague-doctor') && !s.seats[t].lent, hatted: hasWorkingAbility(s, t, 'hatter')
});
/** And what it does set off, in this order: the Farmer, the Hatter, the Plague Doctor, the Banshee, the Poppy Grower, the Pixie. */
function mourn(tx: Tx, t: SeatId, { wails, grown, farmed, plague, hatted }: ReturnType<typeof leaves>) {
	const s = tx.state;
	if (farmed) farmerFollows(tx, t);
	if (tx.state.phase.kind === 'over') return;
	if (hatted) emit(tx, { type: 'tea-party', seat: t });
	if (plague) plagueSpreads(tx, t);
	if ((tx.state.phase.kind as string) === 'over') return;
	if (wails) emit(tx, { type: 'banshee-woken', seat: t });
	// The Poppy Grower is dead: tonight the evil team learn who each other are, as they would have on the first night.
	if (grown && !poppies(tx.state) && (evilLearnEachOther(tx.state.seats.filter((x) => !x.traveller).length) || tx.state.fabled?.some((f) => f.id === 'toymaker'))) {
		for (const x of tx.state.seats) if (['minion', 'demon'].includes(teamOf(tx.state, x.character)) && x.character !== 'marionette' && reallyAlive(tx.state, x.id)) emit(tx, { type: 'news', seat: x.id, words: ['poppy-grower'], ...(tx.state.phase.kind === 'night' ? { at: tx.place } : {}) });
	}
	// The Pixie whose wish has died: with the ability, if they have pretended well enough.
	for (const e of tx.state.effects.filter((x) => x.kind === 'pixie' && x.target === t && x.by !== null)) {
		const p = tx.state.seats[e.by!];
		if (p.character !== 'pixie' || p.eaten || !hasWorkingAbility(tx.state, p.id, 'pixie')) continue;
		if (tx.answers.pixieMad === undefined) refuse(`${seat(tx.state, t).name} is dead. Has ${p.name}, the Pixie, made believe that they are the ${charDef(getScript(s.scriptId), e.note!).name}? Then they have the ability now.`, 'pixieMad');
		if (tx.answers.pixieMad) emit(tx, { type: 'pixie-gained', seat: p.id, character: e.note! });
	}
}

/** A Farmer died at night: a living good player is the Farmer now, whom the Storyteller chooses. */
function farmerFollows(tx: Tx, dead: SeatId) {
	const s = tx.state;
	if (s.phase.kind === 'over') return;
	const from = farmerOptions(s);
	// (a Spy, still evil, may pass for good: never without the Storyteller saying so, and never as the only one)
	if (!from.some((x) => s.seats[x].alignment === 'good')) return;
	let heir = tx.answers.newFarmer;
	if (heir === undefined || !from.includes(heir)) {
		// (a second Farmer lost in the same attack, the first one's heir among them: the next one round)
		const again = heir !== undefined && tx.events.some((e) => e.type === 'character-changed' && e.by === 'farmer');
		if (!again) refuse(`${s.seats[dead].name}, the Farmer, ${s.seats[dead].alive ? 'was chosen' : 'died at night'}. Which living good player becomes the Farmer?`, 'newFarmer');
		heir = [...s.order.slice(s.order.indexOf(dead)), ...s.order].find((x) => from.includes(x))!;
	}
	changeCharacter(tx, heir!, 'farmer', 'farmer');
}
/** Who may become the Farmer: the living good players who are not already. */
export const farmerOptions = (s: GameState): SeatId[] => s.seats.filter((x) => x.alive && !x.traveller && (x.alignment === 'good' || (x.character === 'spy' && registrations(s, x.id).alignments.includes('good'))) && x.character !== 'farmer').map((x) => x.id);

function scarletWomanCatches(s: GameState, aliveBefore: number): SeatId | null {
	if (s.phase.kind === 'over') return null;
	if (aliveBefore < 5) return null;
	const sw = s.seats.find((x) => hasWorkingAbility(s, x.id, 'scarlet-woman'));
	return sw ? sw.id : null;
}

function starpass(tx: Tx, imp: SeatId, chosen: SeatId | undefined) {
	const s = tx.state;
	const aliveBefore = livingResidents(s).length;
	const sw = scarletWomanCatches(s, aliveBefore);
	if (sw !== null) {
		if (chosen !== undefined && chosen !== sw) refuse('The Scarlet Woman catches the starpass; she must become the Imp.');
		return die(tx, imp, 'starpass');
	}
	const minions = living(s).filter((x) => teamOf(s, x.character) === 'minion').map((x) => x.id);
	let heir: SeatId | null = null;
	if (minions.length === 1) heir = minions[0];
	if (minions.length > 1) {
		if (chosen === undefined) refuse('The Imp chose itself. Which living Minion becomes the Imp?', 'newDemon');
		if (!minions.includes(chosen!)) refuse('The new Imp must be a living Minion.');
		heir = chosen!;
	}
	if (chosen !== undefined && heir !== chosen) refuse('That player cannot become the Imp.');
	const left = leaves(tx.state, imp, 'starpass');
	emit(tx, { type: 'died', seat: imp, cause: 'starpass' });
	if (heir !== null) emit(tx, { type: 'became-demon', seat: heir, character: 'imp', via: 'starpass', at: tx.place, keeps: true });
	checkWin(tx);
	mourn(tx, imp, left);
}

/**
 * What a player is to think they are once they become this character: the truth, but for the Drunk, Lunatic and
 * Marionette, where the Storyteller says (as at setup).
 */
function beliefFor(tx: Tx, t: SeatId, character: CharacterId, answer: CharacterId | undefined): CharacterId {
	if (!misleads(tx.state.scriptId, character)) return character;
	const options = beliefOptions(tx.state, t, character);
	if (!options.length) return character;
	if (answer === undefined || !options.includes(answer)) {
		const script = getScript(tx.state.scriptId);
		refuse(`${tx.state.seats[t].name} becomes the ${charDef(script, character).name}. What do they think they are? That is what they are shown, never the truth.`, `believes:${t}:${character}`);
	}
	return answer!;
}

/** A player's own character has changed: they are told on a wake tonight (or, changed by day, the coming night). */
function tellChange(tx: Tx, t: SeatId, was: CharacterId, alignment: boolean) {
	if (tx.state.phase.kind !== 'night' && tx.state.phase.kind !== 'day') return;
	const at = tx.state.phase.kind === 'night' ? { at: tx.place } : {};
	emit(tx, { type: 'news', seat: t, character: true, ...(alignment ? { alignment: true } : {}), was, ...at });
}

/**
 * A player becomes another character (the Pit-Hag, the Barber, the Philosopher, the Apprentice). A new Demon is
 * told by its own step, and is evil; anyone else is told what they now are, unless they chose it themself.
 */
function changeCharacter(tx: Tx, t: SeatId, character: CharacterId, by: CharacterId, beliefs?: Record<number, CharacterId>, own = false) {
	const s = tx.state;
	if (teamOf(s, character) === 'demon' && teamOf(s, s.seats[t].character) !== 'demon' && s.seats[t].alive) {
		emit(tx, { type: 'became-demon', seat: t, character, via: by === 'barber' ? 'barber' : 'pit-hag', at: tx.place, keeps: true });
		return;
	}
	const was = s.seats[t].believes;
	const believes = beliefFor(tx, t, character, beliefs?.[t]);
	emit(tx, { type: 'character-changed', seat: t, character, believes, by, at: tx.place });
	// The last Demon made into something else: no Demon is left, and good wins.
	checkWin(tx);
	if (!(own && believes === character)) tellChange(tx, t, was, false);
}

/** The Snake Charmer chose the Demon: they swap characters and alignments, and the old Demon is poisoned for good. */
function snakeCharm(tx: Tx, charmer: SeatId, demon: SeatId) {
	const s = tx.state;
	const demonCharacter = s.seats[demon].character;
	const { believes: was, alignment: theirs } = s.seats[demon];
	// Characters and alignments both swap: usually the charmer turns evil and the old Demon good, but not always
	// (a Demon the Pit-Hag made of a good player, an evil Snake Charmer).
	const mine = s.seats[charmer].alignment;
	// (the character the charmer is: a Philosopher who has the ability makes a poisoned Philosopher of the Demon)
	const now = s.seats[charmer].character;
	emit(tx, { type: 'character-changed', seat: demon, character: now, believes: now, by: 'snake-charmer', at: tx.place });
	if (mine !== theirs) emit(tx, { type: 'alignment-changed', seat: demon, alignment: mine });
	tellChange(tx, demon, was, mine !== theirs);
	emit(tx, { type: 'became-demon', seat: charmer, character: demonCharacter, via: 'snake-charmer', at: tx.place, keeps: true });
	if (mine !== theirs) emit(tx, { type: 'alignment-changed', seat: charmer, alignment: theirs });
	emit(tx, { type: 'effect-added', effect: { kind: 'poisoned', target: demon, by: null, role: 'snake-charmer', until: 'game' } });
}

/** Both twins alive with a working Evil Twin: good cannot win. */
/** Good wins by an ability; but not while both of a pair of twins live. */
function goodWins(tx: Tx, reason: string): boolean {
	if (twinsHold(tx.state)) { emit(tx, { type: 'note', text: `${reason} Good would win, but both twins are alive: the game goes on.` }); return false; }
	emit(tx, { type: 'game-over', winner: 'good', reason });
	return true;
}

function twinsHold(s: GameState): boolean {
	return s.effects.some((e) => e.kind === 'twin' && e.by !== null && s.seats[e.target].alive && abilityWorks(s, e.by, 'evil-twin'));
}

/** Has anyone won? (Not during the Mastermind's extra day: that is settled by its execution.) */
function checkWin(tx: Tx, ctx: { demonExecuted?: boolean; kept?: boolean } = {}) {
	const s = tx.state;
	if (s.phase.kind === 'over' || s.mastermind) return;
	// The Atheist's game: nobody is evil, and only the Storyteller's execution wins it. Lil' Monsta: not before somebody minds it.
	if (livingDemons(s).length === 0 && !s.atheist && !(s.monsta && s.monsta.seat === null)) {
		// The Mastermind: a Demon dead by execution means one more day, not good's win.
		// (The day after the execution's day: for a madness execution at night, the day about to dawn.)
		if (ctx.demonExecuted && executionDay(s) !== null && (ctx.kept || s.seats.some((x) => abilityWorks(s, x.id, 'mastermind')))) {
			// (the official jinx: the Al-Hadikhia, though dead, chooses three good players tonight, and it is settled by what they choose)
			const dead = s.seats.find((x) => x.id === s.lastExecution?.seat && x.character === 'al-hadikhia');
			return emit(tx, { type: 'mastermind-day', day: executionDay(s)! + 1, ...(dead ? { hadikhia: dead.id } : {}) });
		}
		// The Demon is dead, but good cannot win while both twins live (two left, and evil wins).
		// (nor before the third night, while the Summoner may still make one)
		// (the official jinx: an Alchemist with the Summoner's ability who never made a Demon loses the game for good)
		const failed = s.seats.find((x) => x.character === 'alchemist' && x.gained?.character === 'summoner' && !s.spent.includes(`${x.id}:summoner`));
		if (failed && !summonComes(s)) return emit(tx, { type: 'game-over', winner: 'evil', reason: `${failed.name}, the Alchemist with the Summoner\u2019s ability, did not make a Demon.` });
		if (!twinsHold(s) && !summonComes(s)) return emit(tx, { type: 'game-over', winner: 'good', reason: s.seats.some((x) => teamOf(s, x.character) === 'demon') ? 'The Demon is dead.' : s.seats.some((x) => x.character === 'summoner' || x.lent?.character === 'summoner') ? 'There is no Demon, and nobody left to summon one.' : 'There is no Demon left.' });
	}
	// Travellers do not count: a Traveller and two others alive, and evil has won.
	const alive = s.seats.filter((x) => (x.alive || x.undead) && !x.traveller).length;
	// (Legion: nobody good left to stop them)
	if (s.seats.some((x) => x.alive && x.character === 'legion') && !s.seats.some((x) => x.alive && x.alignment === 'good')) return emit(tx, { type: 'game-over', winner: 'evil', reason: 'Nobody good is left alive.' });
	if (alive <= 2) {
		return emit(tx, { type: 'game-over', winner: 'evil', reason: s.atheist ? 'Only two players are left alive, and the Storyteller was not executed.' : 'Only two players are left alive.' });
	}
}

/**
 * A Fortune Teller with no red herring: one made mid-game (the Pit-Hag, the Barber, the Philosopher, the
 * Storyteller's hand) where none was set at the deal. The Storyteller chooses one before the first answer.
 */
export function needsRedHerring(state: GameState, to: SeatId): boolean {
	return state.redHerring === null && hasAbility(state, to, 'fortune-teller') && state.seats.some((x) => x.alignment === 'good');
}

function tell(tx: Tx, kind: string, to: SeatId, cmd: Extract<Command, { type: 'tell' }>) {
	if (kind === 'fortune-teller' && needsRedHerring(tx.state, to)) {
		if (cmd.redHerring === undefined) refuse('There is no red herring yet. Choose the good player the Fortune Teller reads as the Demon, then give the answer.', 'redHerring');
		validTarget(tx.state, cmd.redHerring!);
		if (tx.state.seats[cmd.redHerring!].alignment !== 'good') refuse('The red herring must be a good player.');
		emit(tx, { type: 'red-herring-set', seat: cmd.redHerring! });
	}
	const shape = judgeInfo(tx.state, to, kind, cmd.info);
	if (!shape.wellFormed) refuse(shape.reason);
	if (kind === WORD && cmd.info.kind === 'secret') {
		emit(tx, { type: 'info-given', to, role: ['mezepheles', 'yaggababble'].includes(tx.state.seats[to].believes) ? tx.state.seats[to].believes : tx.state.seats[to].gained?.character ?? tx.state.seats[to].believes, info: cmd.info, truthful: true, override: false });
		return emit(tx, { type: 'secret-set', seat: to, text: cmd.info.text.trim() });
	}
	// The players they point at: the first player each night to choose the Goon is caught, as with any other choice.
	for (const c of tellChoices(kind, cmd.info)) goonCatches(tx, to, c);
	const s = tx.state;
	const v = judgeInfo(s, to, kind, cmd.info);
	const droisoned = offFor(s, to, kind);
	// With a working Vortox, every Townsfolk's information is false, drunk and poisoned ones' too.
	const forced = vortoxForces(s, to, kind);
	const fits = forced ? !v.truthful : v.truthful;
	// (free: drunk or poisoned, and nothing says the answer must be false)
	const free = droisoned && !forced;
	// (the Atheist's game: the Storyteller says what they like)
	if (!fits && !free && !cmd.override && !s.atheist) {
		if (forced) refuse(`The Vortox is in play: ${s.seats[to].name} must be told something false.`);
		refuse(`That would be false, and ${s.seats[to].name} is neither drunk nor poisoned. ${v.reason}`);
	}
	emit(tx, { type: 'info-given', to, role: kind, info: cmd.info, truthful: v.truthful, override: !fits && !free });
	if (kind === 'bounty-hunter' && cmd.info.kind === 'seen') emit(tx, { type: 'effect-added', effect: { kind: 'bounty', target: cmd.info.player, by: to, role: 'bounty-hunter', until: 'game' } });
	// (whose kind the next one must not be; whoever may seem to be another kind says nothing of it)
	if (kind === 'balloonist' && cmd.info.kind === 'seen') {
		const x = cmd.info.player, kinds = new Set(registrations(s, x).characters.map((q) => teamOf(s, q)));
		emit(tx, { type: 'effects-ended', match: { kind: 'chose-last', by: to, role: 'balloonist' } });
		emit(tx, { type: 'effect-added', effect: { kind: 'chose-last', target: x, by: to, role: 'balloonist', until: 'game', note: kinds.size > 1 ? 'any' : teamOf(s, s.seats[x].character) } });
	}
	if (kind === 'pixie' && cmd.info.kind === 'character') {
		const c = cmd.info.character, holder = s.seats.find((x) => x.id !== to && x.character === c);
		if (holder) emit(tx, { type: 'effect-added', effect: { kind: 'pixie', target: holder.id, by: to, role: 'pixie', until: 'game', note: c } });
	}
	if (kind === 'cult-leader' && cmd.info.kind === 'side') {
		const side = cmd.info.good ? 'good' : 'evil';
		if (s.seats[to].alignment !== side && !(side === 'good' && staysEvil(s, to))) emit(tx, { type: 'alignment-changed', seat: to, alignment: side });
	}
	if (kind === 'seamstress') emit(tx, { type: 'ability-spent', seat: to, ability: 'seamstress' });
	if (kind === 'juggler') emit(tx, { type: 'ability-spent', seat: to, ability: 'juggler' });
	if (kind === 'amnesiac' && riddleOf(s, to)?.rule?.when !== 'night') emit(tx, { type: 'ability-spent', seat: to, ability: 'amnesiac' });
	// The Grandmother's grandchild is whoever she was shown.
	if (kind === 'grandmother' && cmd.info.kind === 'reveal') {
		emit(tx, { type: 'effect-added', effect: { kind: 'grandchild', target: cmd.info.player, by: to, role: 'grandmother', until: 'game' } });
	}
}

/** The Wizard's one wish: by the list (its name as the character chosen), or their own words after `own:`. */
function wish(tx: Tx, by: SeatId, cmd: Extract<Command, { type: 'choose' }>) {
	const s = tx.state, targets = cmd.none ? [] : cmd.targets ?? (cmd.target !== undefined ? [cmd.target] : []);
	if (cmd.none) return emit(tx, { type: 'chose', by, role: 'wizard', targets: [], effective: works(tx, by, 'wizard') });
	const [id, ...words] = (cmd.character ?? '').split(':'), w = wishOf(id), text = words.join(':').trim();
	if (!w) refuse('What does the Wizard wish for? (Or nothing tonight.)');
	if (w!.id === 'own' && !text) refuse('Write down what the Wizard wishes for.');
	if (targets.length !== w!.needs) refuse(w!.needs ? 'The wish is about one player: choose them.' : 'This wish is about nobody in particular.');
	for (const t of targets) validTarget(s, t);
	if (w!.id === 'doom' && !s.seats[targets[0]].alive) refuse('They are dead already.');
	const effective = works(tx, by, 'wizard');
	// (drunk or poisoned: it is spent, and nothing comes of it)
	if (effective && cmd.wishGranted === undefined) refuse(`The Wizard wishes: ${text || w!.text} Is it granted?`, 'wishGranted');
	const granted = effective && !!cmd.wishGranted;
	if (granted && cmd.wishPrice === undefined) refuse('What does it cost?', 'wishPrice');
	if (granted && cmd.wishClue === undefined) refuse('What clue does it leave, that everyone hears at dawn?', 'wishClue');
	emit(tx, { type: 'chose', by, role: 'wizard', targets, effective });
	emit(tx, { type: 'ability-spent', seat: by, ability: 'wizard' });
	const caught = targets.length > 0 && goonCatches(tx, by, targets[0]), so = granted && !caught, clue = so ? cmd.wishClue!.trim() : '';
	emit(tx, { type: 'wish-made', by, wish: w!.id, ...(text ? { text } : {}), targets, granted: so, ...(so ? { price: cmd.wishPrice } : {}), ...(clue ? { clue } : {}) });
	if (!so) return;
	// (once granted it is so, whatever becomes of the Wizard)
	const drunk = (t: SeatId, until: 'dusk' | 'game') => emit(tx, { type: 'effect-added', effect: { kind: 'drunk', target: t, by, role: 'wizard', until } });
	if (cmd.wishPrice === 'sleep') emit(tx, { type: 'effect-added', effect: { kind: 'no-demon-kill', target: by, by, role: 'wizard', until: 'dawn' } });
	if (w!.id === 'cup') drunk(targets[0], 'game');
	else if (w!.id === 'fever') { for (const x of s.seats) if (x.alignment === 'good') drunk(x.id, 'dusk'); }
	else if (w!.id === 'rope') { for (const x of livingDemons(s)) emit(tx, { type: 'effect-added', effect: { kind: 'survives-execution', target: x.id, by, role: 'wizard', until: 'dusk' } }); }
	else if (w!.id === 'doom') attemptDeath(tx, targets[0], { cause: 'wizard' });
	if (cmd.wishPrice === 'life' && tx.state.seats[by].alive && (tx.state.phase.kind as string) !== 'over') attemptDeath(tx, by, { cause: 'wizard' });
}

/** The Storyteller makes an Amnesiac's ability (again, if they like: then it is unused). */
function riddleSet(tx: Tx, cmd: Extract<Command, { type: 'amnesiac-set' }>) {
	const s = tx.state;
	validTarget(s, cmd.seat);
	if (s.phase.kind === 'over') refuse('The game is over.');
	if (!uses(s, cmd.seat, 'amnesiac') && !hasAbility(s, cmd.seat, 'amnesiac')) refuse(`${s.seats[cmd.seat].name} is not the Amnesiac.`);
	if (!cmd.text.trim()) refuse('Say what the ability does.');
	emit(tx, { type: 'riddle-set', seat: cmd.seat, name: cmd.name.trim() || 'Their own', text: cmd.text.trim(), ...(cmd.rule ? { rule: cmd.rule } : {}) });
}
/** Once a day they guess at it, and learn how near they are: the truth, unless they are drunk or poisoned (or the Vortox lies to them). */
function riddleGuess(tx: Tx, cmd: Extract<Command, { type: 'amnesiac-guess' }>) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, cmd.by);
	const own = riddleOf(s, cmd.by);
	if (!s.seats[cmd.by].alive || !own || !(uses(s, cmd.by, 'amnesiac') || hasAbility(s, cmd.by, 'amnesiac'))) refuse('Only a living Amnesiac, with an ability to guess at.');
	if (s.day!.riddled?.includes(cmd.by)) refuse(`${s.seats[cmd.by].name} has guessed today.`);
	if (!cmd.text.trim()) refuse('Write down what they guess.');
	if (cmd.rule && own!.rule) {
		const is = heatOf(own!.rule, cmd.rule);
		if (vortoxForces(s, cmd.by, 'amnesiac')) { if (cmd.heat === is) refuse('The Vortox is in play: they must be told something false.'); }
		else if (!offFor(s, cmd.by, 'amnesiac') && hasAbility(s, cmd.by, 'amnesiac') && cmd.heat !== is) refuse(`They are sober and healthy, and that guess is ${is}.`);
	}
	emit(tx, { type: 'riddle-guessed', by: cmd.by, text: cmd.text.trim(), heat: cmd.heat });
}
/** An ability used by day, once each day (they come and ask). */
function riddleAsk(tx: Tx, cmd: Extract<Command, { type: 'amnesiac-ask' }>) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, cmd.by);
	const own = riddleOf(s, cmd.by);
	if (!s.seats[cmd.by].alive || own?.rule?.when !== 'day') refuse('Only a living Amnesiac whose ability is used by day.');
	if (s.day!.asked?.includes(cmd.by)) refuse('They have used it today.');
	const v = judgeInfo(s, cmd.by, 'amnesiac', { kind: 'riddle', players: cmd.players, text: cmd.text });
	if (!v.wellFormed) refuse(v.reason);
	const forced = vortoxForces(s, cmd.by, 'amnesiac'), free = offFor(s, cmd.by, 'amnesiac') || !hasAbility(s, cmd.by, 'amnesiac');
	if (forced && v.truthful) refuse('The Vortox is in play: they must be told something false.');
	if (!forced && !free && !v.truthful && !s.atheist) refuse(`That would be false, and they are neither drunk nor poisoned. ${v.reason}`);
	emit(tx, { type: 'riddle-answered', by: cmd.by, players: cmd.players, text: cmd.text, truthful: v.truthful });
}

/** The Moonchild's curse, at their place in the night: a good player chosen dies. */
function moonchildCurse(tx: Tx, by: SeatId) {
	const s = tx.state;
	// (two, if the Barista had them choose twice)
	const curses = s.effects.filter((e) => e.kind === 'moonchild' && e.by === by);
	if (!curses.length) return;
	emit(tx, { type: 'effects-ended', match: { kind: 'moonchild', by } });
	// What counts is the Moonchild's state tonight, and the target's alignment when chosen.
	if (hasAbility(s, by, 'moonchild') && !offFor(s, by, 'moonchild') ) for (const c of curses) if (c.note === 'good' && tx.state.seats[c.target].alive && tx.state.phase.kind !== 'over') attemptDeath(tx, c.target, { cause: 'moonchild' });
}

// ---- day ------------------------------------------------------------------------

function requireDay(s: GameState) {
	if (s.phase.kind !== 'day' || !s.day) refuse('It is not day.');
	return s.day!;
}

function openNomination(s: GameState) {
	// A Virgin's execution closes the day's nominations without a vote.
	if (!s.day || s.day.executed !== null) return null;
	const noms = s.day.nominations;
	const last = noms[noms.length - 1];
	return last && last.votes === null ? last : null;
}

function nominate(tx: Tx, cmd: Extract<Command, { type: 'nominate' }>) {
	const s = tx.state;
	const day = requireDay(s);
	const { nominator, nominee } = cmd;
	if (nominator === STORYTELLER) return bishopNominates(tx, nominee);
	validTarget(s, nominator);
	if (rioting(s)) return riotNominates(tx, nominator, nominee);
	const trial = nominee === STORYTELLER;
	if (trial && !mayTryStoryteller(s)) refuse('The Storyteller is nominated only where there may be an Atheist.');
	if (!trial) validTarget(s, nominee);
	// The Butcher nominates once more, after the day's first execution.
	const again = butcherMay(s, nominator);
	if ((day.executed !== null && !again) || day.earlier !== undefined) refuse('Someone has been executed today; there are no more nominations.');
	if (bishopRules(s)) refuse('With the Bishop in play, only the Storyteller nominates.');
	if (day.stage !== 'nominations') refuse('Open nominations first.');
	if (openNomination(s)) refuse('Count the votes on the current nomination first.');
	if (!seat(s, nominator).alive && !banshee(s, nominator)) refuse('Dead players cannot nominate.');
	if (!mayNominate(s, nominator)) refuse(`${seat(s, nominator).name} has already nominated today.`);
	// (the Butcher, after an execution, may name anybody: one nominated before today as well)
	if (!again && day.nominations.some((n) => n.nominee === nominee)) refuse(`${trial ? 'The Storyteller' : seat(s, nominee).name} has already been nominated today.`);
	if (!trial && seat(s, nominee).traveller) refuse('Travellers are exiled, not executed: call for an exile instead.');
	if (hasAbility(s, nominator, 'golem') && s.spent.includes(`${nominator}:golem`)) refuse(`${seat(s, nominator).name} has already made the one nomination they have.`);
	const golem = hasWorkingAbility(s, nominator, 'golem') && !s.spent.includes(`${nominator}:golem`);

	emit(tx, { type: 'nominated', nominator, nominee, ...(again ? { again: true } : {}) });
	// The Witch's curse: nominating kills them (the nomination stands). Not with three or fewer alive.
	if (s.effects.some((e) => e.kind === 'cursed' && e.target === nominator && inForce(s, e)) && living(s).length > 3) attemptDeath(tx, nominator, { cause: 'witch' });

	if (trial) { if (hasAbility(s, nominator, 'golem')) emit(tx, { type: 'ability-spent', seat: nominator, ability: 'golem' }); return; }
	// The Virgin: only her first nomination counts, working or not.
	// (After the curse, which may have killed the nominator, or the Virgin nominating herself.)
	const v = seat(tx.state, nominee);
	if (hasAbility(tx.state, nominee, 'virgin') && v.alive && !s.spent.includes(`${nominee}:virgin`)) {
		emit(tx, { type: 'ability-spent', seat: nominee, ability: 'virgin' });
		if (!isDroisoned(s, nominee)) {
			let townsfolk = mustRegisterAsTeam(s, nominator, 'townsfolk');
			if (!townsfolk && canRegisterAsTeam(s, nominator, 'townsfolk')) {
				if (cmd.nominatorIsTownsfolk === undefined) {
					refuse(`${seat(s, nominator).name} might register as a Townsfolk to the Virgin. Do they?`, 'nominatorIsTownsfolk');
				}
				townsfolk = cmd.nominatorIsTownsfolk!;
			}
			if (townsfolk && seat(tx.state, nominator).alive) execute(tx, nominator);
		}
	}
	// The Golem: their one nomination kills whoever it falls on, unless that is the Demon (the nomination stands).
	if (hasAbility(s, nominator, 'golem')) emit(tx, { type: 'ability-spent', seat: nominator, ability: 'golem' });
	if (golem && tx.state.phase.kind === 'day' && seat(tx.state, nominee).alive) {
		let demon = mustRegisterAsTeam(s, nominee, 'demon');
		if (!demon && canRegisterAsTeam(s, nominee, 'demon')) {
			if (tx.answers.nomineeIsDemon === undefined) refuse(`${seat(s, nominee).name} might register as the Demon to the Golem. Do they?`, 'nomineeIsDemon');
			demon = tx.answers.nomineeIsDemon!;
		}
		if (!demon) attemptDeath(tx, nominee, { cause: 'golem' });
	}
}

/** The Bishop's days: the Storyteller nominates, as many as they like. */
function bishopNominates(tx: Tx, nominee: SeatId) {
	const s = tx.state, day = requireDay(s);
	if (!bishopRules(s) || rioting(s)) refuse('The Storyteller nominates only where there is a Bishop.');
	validTarget(s, nominee);
	if (day.executed !== null || day.earlier !== undefined) refuse('Someone has been executed today; there are no more nominations.');
	if (day.stage !== 'nominations') refuse('Open nominations first.');
	if (openNomination(s)) refuse('Count the votes on the current nomination first.');
	if (day.nominations.some((n) => n.nominee === nominee)) refuse(`${seat(s, nominee).name} has already been nominated today.`);
	if (seat(s, nominee).traveller) refuse('Travellers are exiled, not executed: call for an exile instead.');
	emit(tx, { type: 'nominated', nominator: STORYTELLER, nominee });
	// (her first nomination, and nobody who nominates her to be executed for it)
	if (hasAbility(s, nominee, 'virgin') && seat(s, nominee).alive && !s.spent.includes(`${nominee}:virgin`)) emit(tx, { type: 'ability-spent', seat: nominee, ability: 'virgin' });
}

/** A dead player hands the Beggar their vote: the Beggar votes with it, and learns which side they are on. */
function giveToken(tx: Tx, cmd: Extract<Command, { type: 'give-token' }>) {
	const s = tx.state;
	if (s.phase.kind !== 'day' && s.phase.kind !== 'night') refuse('The game has not begun.');
	validTarget(s, cmd.from);
	validTarget(s, cmd.to);
	const from = s.seats[cmd.from], to = s.seats[cmd.to];
	if (to.character !== 'beggar' || !to.alive) refuse('Vote tokens are given to a living Beggar.');
	if (from.alive) refuse(`${from.name} is alive: only the dead have a vote token to give.`);
	if (!from.ghostVote) refuse(`${from.name} has no vote token left to give.`);
	const sides = registrations(s, cmd.from).alignments;
	let shows = sides[0] as Alignment;
	if (sides.length > 1) {
		if (tx.answers.tokenShows === undefined) refuse(`${from.name} might register as good or as evil. Which does the Beggar learn?`, 'tokenShows');
		shows = tx.answers.tokenShows!;
	}
	emit(tx, { type: 'token-given', from: cmd.from, to: cmd.to, shows });
}

function matron(tx: Tx, cmd: Extract<Command, { type: 'matron' }>) {
	const s = tx.state, day = requireDay(s);
	for (const x of [cmd.by, cmd.a, cmd.b]) validTarget(s, x);
	if (!s.seats[cmd.by].alive || s.seats[cmd.by].character !== 'matron') refuse('Only a living Matron moves people.');
	if (!matronMay(s, cmd.by)) refuse(`The Matron has moved ${MATRON_MOVES} pairs today.`);
	if (cmd.a === cmd.b) refuse('Choose two different players.');
	emit(tx, { type: 'ability-spent', seat: cmd.by, ability: `matron@${day.n}` });
	if (works(tx, cmd.by, 'matron')) emit(tx, { type: 'seats-swapped', a: cmd.a, b: cmd.b, by: cmd.by });
}

function gangster(tx: Tx, cmd: Extract<Command, { type: 'gangster' }>) {
	const s = tx.state, day = requireDay(s);
	validTarget(s, cmd.by);
	validTarget(s, cmd.target);
	if (!s.seats[cmd.by].alive || s.seats[cmd.by].character !== 'gangster') refuse('Only a living Gangster may do that.');
	if (s.spent.includes(`${cmd.by}:gangster@${day.n}`)) refuse('The Gangster may do that once a day.');
	const pair = gangsterMay(s, cmd.by).find((x) => x.target === cmd.target);
	if (!pair) refuse('The Gangster kills a living neighbour, if their other living neighbour agrees.');
	emit(tx, { type: 'ability-spent', seat: cmd.by, ability: `gangster@${day.n}` });
	if (works(tx, cmd.by, 'gangster')) attemptDeath(tx, cmd.target, { cause: 'gangster' });
}

function gnomeAmigo(tx: Tx, cmd: Extract<Command, { type: 'gnome-amigo' }>) {
	const s = tx.state;
	if (s.phase.kind !== 'day' && s.phase.kind !== 'night') refuse('The game has not begun.');
	validTarget(s, cmd.by);
	validTarget(s, cmd.target);
	if (s.seats[cmd.by].character !== 'gnome') refuse('Only the Gnome has a friend everyone knows.');
	if (cmd.by === cmd.target) refuse('Choose another player.');
	if (amigoOf(s, cmd.by) !== null) refuse('Everyone knows their friend already.');
	if (!registrations(s, cmd.target).alignments.includes(s.seats[cmd.by].alignment)) refuse(`The Gnome\u2019s friend is ${s.seats[cmd.by].alignment}, as they are.`);
	emit(tx, { type: 'effect-added', effect: { kind: 'amigo', target: cmd.target, by: cmd.by, role: 'gnome', until: 'game' } });
}
function gnome(tx: Tx, by: SeatId) {
	const s = tx.state, day = requireDay(s), last = day.nominations[day.nominations.length - 1];
	validTarget(s, by);
	if (!s.seats[by].alive || s.seats[by].character !== 'gnome') refuse('Only a living Gnome may do that.');
	const friend = amigoOf(s, by);
	if (friend === null) refuse('First everyone learns who the Gnome\u2019s friend is.');
	if (!last || last.nominee !== friend || last.nominator < 0) refuse('The Gnome may kill whoever has just nominated their friend.');
	if (!s.seats[last!.nominator].alive) refuse(`${s.seats[last!.nominator].name} is dead already.`);
	const key = `gnome@${day.n}.${day.nominations.length}`;
	if (s.spent.includes(`${by}:${key}`)) refuse('They have answered this nomination already.');
	emit(tx, { type: 'ability-spent', seat: by, ability: key });
	if (works(tx, by, 'gnome')) attemptDeath(tx, last!.nominator, { cause: 'gnome' });
}

function cacklejack(tx: Tx, cmd: Extract<Command, { type: 'cacklejack' }>) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, cmd.by);
	validTarget(s, cmd.target);
	if (!s.seats[cmd.by].alive || s.seats[cmd.by].character !== 'cacklejack') refuse('Only a living Cacklejack may do that.');
	if (s.effects.some((e) => e.kind === 'not-me' && e.by === cmd.by)) refuse('The Cacklejack has chosen today.');
	emit(tx, { type: 'effect-added', effect: { kind: 'not-me', target: cmd.target, by: cmd.by, role: 'cacklejack', until: 'dawn', endsWithSource: true } });
}

function vote(tx: Tx, cmd: Extract<Command, { type: 'vote' }>) {
	const s = tx.state;
	const day = requireDay(s);
	const nom = openNomination(s);
	if (!nom) refuse('There is no nomination to vote on.');
	const voters = [...cmd.voters];
	// The Voudon: only the dead and the Voudon vote, freely (no vote token needed or spent), and the most votes wins.
	const voudon = voudonVoting(s);
	if (new Set(voters).size !== voters.length) refuse('Someone is counted twice.');
	for (const v of voters) {
		validTarget(s, v);
		const p = seat(s, v);
		if (!voudon && p.character === 'beggar' && !canVote(s, v)) refuse(`${p.name}, the Beggar, votes only with a vote token that a dead player gives them.`);
		if (!voudon && !p.alive && !canVote(s, v)) refuse(`${p.name} is dead and has used their vote.`);
	}
	// The Butler may only raise their hand if their master does. If they vote anyway, the
	// rules say to count it (not doing so would reveal the Butler) and have a word later.
	const butlerSlips = voters.filter((v) => { const m = butlerMaster(s, v); return hasWorkingAbility(s, v, 'butler') && m !== null && !voters.includes(m); });
	if (voudon) for (const v of voters) if (seat(s, v).alive && seat(s, v).character !== 'voudon') refuse('With the Voudon in play, only the dead and the Voudon vote.');
	// The Bureaucrat's choice counts three times; the Thief's counts minus one.
	const weight = (v: SeatId) => (s.effects.some((e) => e.kind === 'vote-x3' && e.target === v && inForce(s, e)) ? 3 : 1)
		* (s.effects.some((e) => e.kind === 'vote-minus' && e.target === v && inForce(s, e)) ? -1 : 1);
	// (the Banshee the Demon killed votes twice)
	// (the official jinx: with everyone's eyes closed, the Butler's hand is not counted without their master's)
	const idle = votesSecret(s) ? butlerSlips : [];
	let votes = voters.reduce((n, v) => n + (idle.includes(v) ? 0 : weight(v) * (banshee(s, v) ? 2 : 1)), 0);
	// Legion: a vote only evil hands were raised in counts for nothing (the official jinxes: a Politician or a Zealot might register as evil to it).
	if (nom!.nominee !== STORYTELLER && voters.length && legionWorks(s)) {
		const might = (v: SeatId) => seat(s, v).alignment === 'evil' || registrations(s, v).alignments.includes('evil') || (['politician', 'zealot'].includes(seat(s, v).character) && !isDroisoned(s, v)), sure = (v: SeatId) => seat(s, v).alignment === 'evil';
		if (voters.every(sure)) votes = 0;
		else if (voters.every(might)) {
			if (tx.answers.legionFails === undefined) refuse(`Only evil players voted, but for ${voters.filter((v) => !sure(v)).map((v) => seat(s, v).name).join(' and ')}, who might register as evil to Legion. Do they?`, 'legionFails');
			if (tx.answers.legionFails) votes = 0;
		}
	}
	const begs = (v: SeatId) => seat(s, v).character === 'beggar' && (seat(s, v).alive || !seat(s, v).ghostVote);
	const needed = votesNeeded(s);
	let outcome: 'on-the-block' | 'tied' | 'not-enough' = 'not-enough';
	if (votes >= needed && votes > day.highest) outcome = 'on-the-block';
	else if (votes >= needed && votes === day.highest) outcome = 'tied';
	emit(tx, {
		type: 'vote-tallied',
		nominee: nom!.nominee,
		voters,
		ghostsSpent: voudon ? [] : voters.filter((v) => !seat(s, v).alive && seat(s, v).ghostVote && !banshee(s, v)),
		...(!voudon && voters.some((v) => begs(v)) ? { tokensSpent: voters.filter((v) => begs(v)) } : {}),
		votes,
		needed,
		outcome,
		...(votesSecret(s) ? { secret: true } : {})
	});
	// The Zealot must vote, with five or more alive: if not, a quiet word (saying so aloud would give them away).
	if (living(s).length >= 5) for (const z of s.seats) if (z.alive && hasAbility(s, z.id, 'zealot') && !voters.includes(z.id) && !(voudon)) emit(tx, { type: 'note', text: `${z.name}, the Zealot, did not vote, and with five or more alive they must. A quiet word later.` });
	for (const v of butlerSlips) {
		emit(tx, { type: 'note', text: `${seat(s, v).name}, the Butler, voted without their master (${seat(s, butlerMaster(s, v)!).name}). ${idle.length ? 'Not counted: everyone\u2019s eyes are closed.' : 'Counted anyway; a quiet word later.'}` });
	}
}

/** Under Riot every nominee dies, and nominates a living player at once: until no Riot lives, or only two players do. This must happen. */
function riotNominates(tx: Tx, nominator: SeatId, nominee: SeatId) {
	const s = tx.state, next = rioter(s);
	if (s.day!.stage !== 'nominations') refuse('Open nominations first.');
	if (nominee === STORYTELLER) {
		if (!mayTryStoryteller(s)) refuse('The Storyteller is nominated only where there may be an Atheist.');
	} else validTarget(s, nominee);
	if (next !== null && next !== STORYTELLER && nominator !== next) refuse(`It is for ${s.seats[next].name}, the last nominee, to nominate.`);
	if ((next === null || next === STORYTELLER) && !s.seats[nominator].alive && !s.day!.nominations.some((n) => n.nominee === nominator)) refuse('Dead players cannot nominate.');
	// (the official jinx: a vote on the Storyteller, and if it fails they nominate again)
	if (nominee === STORYTELLER) {
		if (openNomination(s)) refuse('Count the votes on the current nomination first.');
		return emit(tx, { type: 'nominated', nominator, nominee });
	}
	if (openNomination(s)) refuse('Count the votes on the current nomination first.');
	if (!s.seats[nominee].alive) refuse('They nominate a living player.');
	if (s.seats[nominee].traveller) refuse('Travellers are exiled, not executed: call for an exile instead.');
	emit(tx, { type: 'nominated', nominator, nominee, riot: true });
	// (the official jinxes: a Riot who nominates the Soldier, or whom the Monk, the Innkeeper or the Exorcist chose last night, loses it)
	const rioted = s.seats[nominator].character === 'riot', guarded = s.day!.riot!.guarded.includes(nominee) || hasWorkingAbility(s, nominee, 'soldier');
	// (the official jinx: the Grandmother's grandchild)
	const gran = s.effects.find((e) => e.kind === 'grandchild' && e.target === nominee && e.by !== null && abilityWorks(s, e.by, 'grandmother'));
	if (rioted && guarded && !twinsHold(s)) return emit(tx, { type: 'game-over', winner: 'good', reason: `${s.seats[nominator].name}, of the Riot, nominated ${s.seats[nominee].name}, who was protected.` });
	const died = attemptDeath(tx, nominee, { cause: 'riot' });
	if (died && gran && (tx.state.phase.kind as string) !== 'over') emit(tx, { type: 'game-over', winner: 'evil', reason: `${s.seats[nominee].name} was the Grandmother\u2019s grandchild.` });
}
/** The official jinx: the Mayor may stop the riot. With one Riot left alive good wins; with more, evil. */
function stopRiot(tx: Tx, by: SeatId) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, by);
	if (!rioting(s)) refuse('There is no riot to stop.');
	if (!s.seats[by].alive || !hasAbility(s, by, 'mayor')) refuse('Only a living Mayor may stop the riot.');
	const one = s.seats.filter((x) => x.alive && x.character === 'riot').length === 1 && !offFor(s, by, 'mayor');
	emit(tx, { type: 'game-over', winner: one ? 'good' : 'evil', reason: `${s.seats[by].name}, the Mayor, stopped the riot with ${one ? 'one Riot' : 'more than one Riot'} left.` });
}
/** The Storyteller, executed: with the Atheist in the game (dead or alive) good wins, and without, evil. */
function tryStoryteller(tx: Tx) {
	const s = tx.state, atheist = s.seats.some((x) => hasAbility(s, x.id, 'atheist') && !offFor(s, x.id, 'atheist')) || (!!s.atheist && s.seats.some((x) => x.character === 'atheist'));
	emit(tx, { type: 'storyteller-executed', atheist });
	emit(tx, { type: 'game-over', winner: atheist ? 'good' : 'evil', reason: atheist ? 'The Storyteller was executed, and there was an Atheist.' : 'The Storyteller was executed, and there was no Atheist.' });
}

function slay(tx: Tx, cmd: Extract<Command, { type: 'slay' }>) {
	const s = tx.state;
	requireDay(s);
	const { by, target } = cmd;
	validTarget(s, by);
	validTarget(s, target);
	const slayer = seat(s, by);
	if (!slayer.alive) refuse('Dead players cannot use day abilities.');
	if (s.spent.includes(`${by}:slayer`)) refuse(`${slayer.name} has already taken their shot.`);
	// Anyone may claim to be the Slayer and "shoot"; only a working Slayer can hit.
	let hit = false;
	if (hasWorkingAbility(s, by, 'slayer') && seat(s, target).alive) {
		hit = mustRegisterAsTeam(s, target, 'demon');
		if (!hit && canRegisterAsTeam(s, target, 'demon')) {
			if (cmd.targetIsDemon === undefined) refuse(`${seat(s, target).name} might register as the Demon. Do they?`, 'targetIsDemon');
			hit = cmd.targetIsDemon!;
		}
		// (the official jinx: the Slayer who picks the Lleech’s host kills the host, and so the Lleech)
		if (!hit && s.seats.some((x) => x.alive && hostOf(s, x.id) === target && abilityWorks(s, x.id, 'lleech'))) hit = true;
	}
	if (hasAbility(s, by, 'slayer') || slayer.believes === 'slayer') emit(tx, { type: 'ability-spent', seat: by, ability: 'slayer' });
	emit(tx, { type: 'slayer-shot', by, target, hit });
	if (hit) attemptDeath(tx, target, { cause: 'slayer' });
}

/**
 * The one door for executions. The execution itself always happens (and is
 * the day's one execution); whether the player dies is another matter.
 */
function execute(tx: Tx, id: SeatId, by: SeatId | null = null) {
	if (id === STORYTELLER) return tryStoryteller(tx);
	// The Scapegoat, of the same side, might be executed instead.
	const goat = goatFor(tx.state, id);
	if (goat !== null) {
		if (tx.answers.scapegoat === undefined) refuse(`${tx.state.seats[id].name} is to be executed. Is ${tx.state.seats[goat].name}, the Scapegoat, executed instead?`, 'scapegoat');
		if (tx.answers.scapegoat) { emit(tx, { type: 'scapegoat', seat: goat, instead: id }); id = goat; by = null; }
	}
	const s = tx.state, good = s.seats[id].alignment === 'good', boom = s.seats[id].alive && abilityWorks(s, id, 'boomdandy');
	// The Fearmonger nominated whom they chose, and it came to an execution: that player's team loses, die or not.
	if (by !== null && feared(s, by) === id) {
		emit(tx, { type: 'executed', seat: id });
		return emit(tx, { type: 'game-over', winner: good ? 'evil' : 'good', reason: `${s.seats[by].name}, the Fearmonger, had ${s.seats[id].name} executed, as they meant to: their team loses.` });
	}
	// (the official jinxes: the Leviathan who has the Soldier executed, or one protected last night, loses; the Grandmother's grandchild executed, and evil wins)
	const sea = by !== null && abilityWorks(s, by, 'leviathan') && !twinsHold(s) && (!!s.day?.guarded?.includes(id) || hasWorkingAbility(s, id, 'soldier'));
	const gran = s.seats[id].alive && leviathanWorks(s) && s.effects.some((e) => e.kind === 'grandchild' && e.target === id && e.by !== null && abilityWorks(s, e.by, 'grandmother'));
	carryOut(tx, id);
	if (sea && tx.state.phase.kind !== 'over') emit(tx, { type: 'game-over', winner: 'good', reason: `${s.seats[by!].name}, the Leviathan, had ${s.seats[id].name} executed, who was protected.` });
	if (gran && tx.state.phase.kind !== 'over' && !tx.state.seats[id].alive) emit(tx, { type: 'game-over', winner: 'evil', reason: `${s.seats[id].name} was the Grandmother\u2019s grandchild, executed under the Leviathan.` });
	if (boom && tx.state.phase.kind !== 'over') detonate(tx, id);
	if (good) leviathanCounts(tx);
}

const leviathanWorks = (s: GameState) => s.seats.some((x) => abilityWorks(s, x.id, 'leviathan'));
/** The Leviathan: a second good player executed (die or not), and evil wins. */
function leviathanCounts(tx: Tx) {
	const s = tx.state;
	if (s.phase.kind !== 'over' && !s.mastermind && (s.goodExecuted?.length ?? 0) > 1 && leviathanWorks(s)) emit(tx, { type: 'game-over', winner: 'evil', reason: 'Two good players have been executed under the Leviathan.' });
}
/** The last day of a Leviathan's game. */
export const LEVIATHAN_DAYS = 5;

/** Who put this player up today. */
const nominatorOf = (day: DayState, id: SeatId): SeatId | null => aPlayer([...day.nominations].reverse().find((n) => n.nominee === id && n.votes !== null)?.nominator);
/** (the Storyteller nominates for the Bishop, and is nobody at the table) */
const aPlayer = (id: SeatId | undefined): SeatId | null => (id === undefined || id < 0 ? null : id);

/** Said: the first good player to say the Mezepheles's word; the Yaggababble's phrase, once more. */
function saidSecret(tx: Tx, by: SeatId, whose: SeatId) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, by);
	validTarget(s, whose);
	if (secretOf(s, whose) === null) refuse('They have no word or phrase.');
	if (hasAbility(s, whose, 'yaggababble')) {
		if (by !== whose) refuse('Only the Yaggababble saying it counts.');
		if (!s.seats[by].alive) refuse('Dead, it does nothing.');
		return emit(tx, { type: 'secret-said', by, whose });
	}
	if (!hasAbility(s, whose, 'mezepheles')) refuse('They are the Mezepheles no longer.');
	if (by === whose || s.seats[by].alignment !== 'good') refuse('It is the first good player to say it who counts.');
	if (s.turning?.some((x) => x.by === whose)) refuse('Somebody has said it already.');
	emit(tx, { type: 'secret-said', by, whose });
}
/** That night, whoever said the word turns evil, if the Mezepheles lives, sober and healthy. */
function mezTurns(tx: Tx, by: SeatId) {
	const s = tx.state, t = s.turning?.find((x) => x.by === by)?.seat;
	emit(tx, { type: 'ability-spent', seat: by, ability: 'mezepheles' });
	if (t === undefined || !abilityWorks(s, by, 'mezepheles') || s.seats[t].alignment !== 'good') return;
	emit(tx, { type: 'alignment-changed', seat: t, alignment: 'evil' });
	emit(tx, { type: 'news', seat: t, turned: 'evil', at: tx.place });
}

/** Who beside the Demon might be the Marionette: somebody good (and not one who thinks they are a Demon, while there is another). */
function puppets(s: GameState, t: SeatId): SeatId[] {
	const good = beside(s, t).filter((x) => s.seats[x].alignment === 'good' && !s.seats[x].traveller), fit = good.filter((x) => !thinksDemon(s, s.seats[x]));
	return fit.length ? fit : good;
}

/** Somebody minds Lil' Monsta from now: they are the Demon. They are told, and so are the other Minions. */
function minds(tx: Tx, t: SeatId) {
	const s = tx.state, was = s.monsta?.seat ?? null;
	emit(tx, { type: 'monsta-minded', seat: t });
	// (the official jinx: the Marionette, in play once there is a Demon to sit by, is a neighbour of the first to mind it)
	if (was === null && tx.state.puppetLater) {
		const from = puppets(tx.state, t);
		if (from.length > 1 && (tx.answers.puppet === undefined || !from.includes(tx.answers.puppet))) refuse(`The Marionette sits beside whoever minds Lil\u2019 Monsta. Which of ${from.map((x) => s.seats[x].name).join(' and ')} is it? They are not told.`, 'puppet');
		if (from.length) {
			const x = from.length === 1 ? from[0] : tx.answers.puppet!;
			emit(tx, { type: 'character-changed', seat: x, character: 'marionette', believes: tx.state.seats[x].believes, by: 'lil-monsta', at: tx.place });
			emit(tx, { type: 'alignment-changed', seat: x, alignment: 'evil' });
		}
	}
	if (was === t) return;
	for (const x of minders(s)) if (x === t || !poppies(s)) emit(tx, { type: 'news', seat: x, words: ['lil-monsta'], at: tx.place });
}
/** Riot and the Leviathan do not kill by night: but a Banshee, Farmer, Ravenkeeper or Sage it chooses has their ability (the official jinxes). */
function riotChooses(tx: Tx, by: SeatId, t: SeatId | undefined) {
	if (t === undefined) return;
	goonCatches(tx, by, t);
	// (drunk or poisoned, the choice wakes nobody)
	if (!works(tx, by, tx.state.seats[by].character)) return;
	const s = tx.state, atWork = (c: CharacterId) => hasWorkingAbility(s, t, c), banshee = atWork('banshee'), farmer = atWork('farmer');
	emit(tx, { type: 'riot-chose', by, seat: t });
	if (banshee) attemptDeath(tx, t, { cause: 'demon' });
	if (farmer) farmerFollows(tx, t);
}
/** Minions become Riot as the third day comes. */
function riotRises(tx: Tx) {
	for (const x of tx.state.seats) if (x.alive && teamOf(tx.state, x.character) === 'minion') {
		const was = x.believes;
		emit(tx, { type: 'character-changed', seat: x.id, character: 'riot', believes: 'riot', by: 'riot', at: tx.place });
		tellChange(tx, x.id, was, false);
	}
}
/** Legion made in the middle of a game: every evil player becomes Legion (the official jinxes). */
function legionRises(tx: Tx, before: GameState) {
	if (tx.state.phase.kind === 'over' || before.phase.kind === 'setup' || before.seats.some((x) => x.character === 'legion') || !tx.state.seats.some((x) => x.character === 'legion')) return;
	for (const x of tx.state.seats) if (x.alignment === 'evil' && !x.traveller && x.character !== 'legion') {
		const was = x.believes;
		emit(tx, { type: 'character-changed', seat: x.id, character: 'legion', believes: 'legion', by: 'legion', at: tx.place });
		tellChange(tx, x.id, was, false);
	}
}

/** One the Al-Hadikhia chose says whether they live (themself) or die (no one); after the last of them, it happens. */
function lifeOrDeath(tx: Tx, by: SeatId, cmd: Extract<Command, { type: 'choose' }>) {
	const picks = cmd.none ? [] : cmd.targets ?? (cmd.target !== undefined ? [cmd.target] : []);
	if (picks.length > 1 || picks.some((t) => t !== by)) refuse('That is for them alone to say: they live, or they die.');
	emit(tx, { type: 'life-chosen', seat: by, live: picks.length === 1 });
	const h = tx.state.night!.hadikhia!, s = tx.state;
	if (h.live.length < h.seats.length) return;
	const all = h.live.every(Boolean);
	if (s.mastermind?.hadikhia === h.by) {
		return emit(tx, { type: 'game-over', winner: all ? 'evil' : 'good', reason: all ? 'The Al-Hadikhia died with a Mastermind alive, and all three they chose would live.' : 'The Al-Hadikhia is dead, and not all three they chose would live.' });
	}
	if (!abilityWorks(s, h.by, 'al-hadikhia')) return;
	tx.actor = h.by;
	if (!all) h.seats.forEach((t, i) => {
		if (!h.live[i] || reallyAlive(tx.state, t)) return;
		emit(tx, { type: 'revived', seat: t, by: 'al-hadikhia', at: tx.place });
		// (the official jinx: two Demons, one of them the Scarlet Woman that was: she is the Scarlet Woman again)
		const was = teamOf(tx.state, tx.state.seats[t].character) === 'demon' ? tx.state.seats.find((x) => x.alive && x.id !== t && teamOf(tx.state, x.character) === 'demon' && tx.state.caught?.includes(x.id)) : undefined;
		if (was) changeCharacter(tx, was.id, 'scarlet-woman', 'al-hadikhia');
	});
	h.seats.forEach((t, i) => { if ((all || !h.live[i]) && (tx.state.phase.kind as string) !== 'over') attemptDeath(tx, t, { cause: 'demon' }); });
}

/** The Magician's public guess at the Wraith: right, and if anybody is executed today, the Demon must choose them tonight. */
function guessWraith(tx: Tx, by: SeatId, target: SeatId) {
	const s = tx.state, day = requireDay(s);
	validTarget(s, by);
	validTarget(s, target);
	if (!s.seats[by].alive) refuse('Dead players cannot use day abilities.');
	if (!s.seats[target].alive || by === target) refuse('Guess at another living player.');
	if (day.guessedWraith?.includes(by)) refuse(`${s.seats[by].name} has already guessed today.`);
	// (the official jinxes: an Alchemist given the Spy, the Widow or the Wraith guesses at that one)
	const brew = s.seats[by].character === 'alchemist' ? s.seats[by].gained?.character : undefined;
	const right = brew && GUESSED_BY_ALCHEMIST.has(brew) ? !isDroisoned(s, by) && s.seats[target].character === brew : hasWorkingAbility(s, by, 'magician') && hasAbility(s, target, 'wraith');
	emit(tx, { type: 'wraith-guessed', by, target, right, ...(brew && GUESSED_BY_ALCHEMIST.has(brew) ? { as: brew } : {}) });
	if (right) emit(tx, { type: 'effect-added', effect: { kind: 'demon-must', target, by, role: 'magician', until: 'dawn' } });
}
/** Whom the Demon must choose tonight, if anybody. */
export function mustChoose(s: GameState): SeatId | null {
	if (s.phase.kind !== 'night' || s.night!.dayExecuted == null) return null;
	return s.effects.find((e) => e.kind === 'demon-must' && s.seats[e.target].alive)?.target ?? null;
}

// ---- the Plague Doctor ----

/** What the Storyteller gains: the character, who gains it or becomes it (where that is how it goes), and for the Baron who becomes which Outsider. */
export interface Plague { character: CharacterId; to?: SeatId; /** The good twin, with the Evil Twin. */ twin?: SeatId; outsiders?: { seat: SeatId; character: CharacterId }[] }
/** The Storyteller acts by these at their place in the night, or they simply hold. */
const STORYTELLER_ACTS = ['poisoner', 'witch', 'cerenovus', 'devils-advocate', 'pit-hag', 'assassin', 'godfather', 'harpy', 'organ-grinder', 'mastermind'];
/** The official jinxes: a Minion gains these, and learns it; somebody becomes these. */
const MINION_GAINS = ['fearmonger', 'goblin', 'scarlet-woman', 'spy', 'wraith'], SOMEBODY_BECOMES = ['boomdandy', 'evil-twin'];
/** Who may gain or become this by it (null: nobody has to be named). */
export function plagueSeats(s: GameState, character: CharacterId): SeatId[] | null {
	const live = s.seats.filter((x) => x.alive && !x.traveller);
	if (MINION_GAINS.includes(character)) return live.filter((x) => teamOf(s, x.character) === 'minion' && x.character !== 'marionette' && !x.gained).map((x) => x.id);
	if (SOMEBODY_BECOMES.includes(character)) return live.filter((x) => x.alignment === 'evil' && teamOf(s, x.character) !== 'demon' && x.character !== 'marionette').map((x) => x.id);
	if (character === 'marionette') return live.filter((x) => x.alignment === 'good' && ['townsfolk', 'outsider'].includes(teamOf(s, x.character)!) && s.seats.some((d) => d.alive && teamOf(s, d.character) === 'demon' && besideOf(s, d.id).includes(x.id))).map((x) => x.id);
	return null;
}
const besideOf = (s: GameState, id: SeatId) => { const o = s.order, i = o.indexOf(id); return [o[(i + 1) % o.length], o[(i + o.length - 1) % o.length]]; };
/** The Outsiders a gained Baron may make: those nobody is (the Drunk and the Lunatic are left out: they would have to be told otherwise). */
const baronMakes = (s: GameState) => charactersOfTeam(getScript(s.scriptId), 'outsider').map((c) => c.id).filter((c) => !isMisled(c) && c !== 'plague-doctor' && !s.seats.some((x) => x.character === c));
/** The Minion abilities the Storyteller may gain: on the script, not in play, and with somebody to have them where that is called for. */
export function plagueOptions(s: GameState): CharacterId[] {
	return charactersOfTeam(getScript(s.scriptId), 'minion').map((c) => c.id).filter((c) => !s.seats.some((x) => x.character === c) && (STORYTELLER_ACTS.includes(c) || (c === 'baron' && baronMakes(s).length > 0) || !!plagueSeats(s, c)?.length));
}
function plagueSpreads(tx: Tx, pd: SeatId) {
	const s = tx.state, from = plagueOptions(s), p = tx.answers.plague;
	if (!from.length) return emit(tx, { type: 'note', text: `${s.seats[pd].name}, the Plague Doctor, is dead: there is no Minion ability on the script for you to gain.` });
	const ask = (why: string) => refuse(`${s.seats[pd].name}, the Plague Doctor, is dead: you gain a Minion ability. ${why}`, 'plague');
	if (!p) return ask('Which one?');
	if (!from.includes(p.character)) return ask('Which one? (One on the script, and not in play.)');
	if (p.character === 'evil-twin' && (p.twin === undefined || !twinOptions(s, p.to ?? -1).includes(p.twin))) return ask('Who is the Evil Twin, and which good player is their twin?');
	const seats = plagueSeats(s, p.character), at = tx.place;
	if (seats && (p.to === undefined || !seats.includes(p.to))) return ask('Who is it to be?');
	if (MINION_GAINS.includes(p.character)) {
		emit(tx, { type: 'plague-gained', seat: pd, character: p.character, how: 'gains', to: p.to!, at });
		return emit(tx, { type: 'news', seat: p.to!, gains: p.character, ...(s.phase.kind === 'night' ? { at } : {}) });
	}
	if (p.character === 'marionette') {
		// (the Demon learns it; they do not)
		emit(tx, { type: 'plague-gained', seat: pd, character: p.character, how: 'becomes', to: p.to!, at });
		emit(tx, { type: 'character-changed', seat: p.to!, character: 'marionette', believes: s.seats[p.to!].believes, by: 'plague-doctor', at });
		emit(tx, { type: 'alignment-changed', seat: p.to!, alignment: 'evil', quiet: true });
		for (const d of tx.state.seats) if (d.alive && teamOf(tx.state, d.character) === 'demon' && besideOf(tx.state, d.id).includes(p.to!)) emit(tx, { type: 'news', seat: d.id, sees: [{ seat: p.to!, as: 'marionette' }], ...(s.phase.kind === 'night' ? { at } : {}) });
		return;
	}
	if (SOMEBODY_BECOMES.includes(p.character)) {
		emit(tx, { type: 'plague-gained', seat: pd, character: p.character, how: 'becomes', to: p.to!, at });
		if (p.character === 'evil-twin') { changeCharacter(tx, p.to!, 'evil-twin', 'plague-doctor'); return newEvilTwin(tx, p.to!, p.twin); }
		return changeCharacter(tx, p.to!, p.character, 'plague-doctor');
	}
	if (p.character === 'baron') {
		const list = p.outsiders ?? [], makes = baronMakes(s);
		if (list.length > 2 || new Set(list.map((x) => x.seat)).size !== list.length || new Set(list.map((x) => x.character)).size !== list.length || list.some((x) => !s.seats[x.seat]?.alive || s.seats[x.seat].alignment !== 'good' || teamOf(s, s.seats[x.seat].character) !== 'townsfolk' || !makes.includes(x.character))) return ask('Up to two living Townsfolk become Outsiders not in play.');
		emit(tx, { type: 'plague-gained', seat: pd, character: 'baron', how: 'becomes', at });
		for (const x of list) changeCharacter(tx, x.seat, x.character, 'plague-doctor');
		return;
	}
	emit(tx, { type: 'plague-gained', seat: pd, character: p.character, how: 'acts', at });
}

/** The Boomdandy is executed: all but three die, and then everybody points. */
function detonate(tx: Tx, id: SeatId) {
	const s = tx.state, live = s.seats.filter((x) => x.alive).map((x) => x.id), demons = live.filter((x) => isDemon(s, x));
	let left = live;
	if (live.length > 3) {
		const three = tx.answers.boomSurvivors;
		if (!three || three.length !== 3 || new Set(three).size !== 3 || three.some((x) => !live.includes(x)) || (demons.length && !three.some((x) => demons.includes(x)))) refuse(`${s.seats[id].name} was the Boomdandy: all but three players die. Which three live?${demons.length ? ' The Demon is one of them.' : ''}`, 'boomSurvivors');
		left = [...three!];
	}
	emit(tx, { type: 'boom', seat: id, survivors: left });
	for (const x of live) if (!left.includes(x) && tx.state.phase.kind !== 'over' && tx.state.seats[x].alive) attemptDeath(tx, x, { cause: 'boomdandy' });
}
function point(tx: Tx, target: SeatId | null) {
	const s = tx.state;
	requireDay(s);
	if (!s.boom) refuse('Nobody is to be pointed at: no Boomdandy was executed.');
	if (target !== null) { validTarget(s, target); if (!s.seats[target].alive) refuse('Point at a living player.'); }
	emit(tx, { type: 'pointed', seat: target });
	if (target !== null) attemptDeath(tx, target, { cause: 'boomdandy' });
}

/** Whoever the Harpy made mad did not keep it up: one of the two dies, or both, or neither. */
function harpy(tx: Tx, by: SeatId, kill: SeatId[]) {
	const s = tx.state;
	requireDay(s);
	const h = harpied(s).find((x) => x.by === by);
	if (!h) refuse('The Harpy made nobody mad today, or it has been dealt with.');
	if (new Set(kill).size !== kill.length || kill.some((x) => x !== h!.mad && x !== h!.about)) refuse('Only the two the Harpy chose might die.');
	if (kill.some((x) => !s.seats[x].alive)) refuse('They are already dead.');
	emit(tx, { type: 'harpy-judged', by, killed: kill });
	for (const x of kill) if (tx.state.phase.kind !== 'over') attemptDeath(tx, x, { cause: 'harpy' });
}

/** Once a day before nominations: whoever says they are the Psychopath kills somebody, if they are. */
function psychopath(tx: Tx, by: SeatId, target: SeatId) {
	const s = tx.state, day = requireDay(s);
	validTarget(s, by);
	validTarget(s, target);
	if (!seat(s, by).alive) refuse('Dead players cannot use day abilities.');
	if (day.stage !== 'discussion') refuse('The Psychopath kills before nominations.');
	if (day.struck?.includes(by)) refuse(`${seat(s, by).name} has already struck today.`);
	const hit = hasWorkingAbility(s, by, 'psychopath') && seat(s, target).alive;
	emit(tx, { type: 'psychopath-struck', by, target, hit });
	if (hit) attemptDeath(tx, target, { cause: 'psychopath' });
}

/** The Alsaahir, once a day: every Minion and every Demon named, dead or alive, and good wins. */
function guessEvil(tx: Tx, cmd: Extract<Command, { type: 'guess-evil' }>) {
	const s = tx.state, day = requireDay(s), { by, minions, demons } = cmd, all = [...minions, ...demons];
	validTarget(s, by);
	for (const x of all) validTarget(s, x);
	if (!seat(s, by).alive) refuse('Dead players cannot use day abilities.');
	if (!all.length) refuse('Name the Minions and the Demon.');
	if (new Set(all).size !== all.length) refuse('Name each player once.');
	if (day.accused?.includes(by)) refuse(`${seat(s, by).name} has already guessed today.`);
	let right = false;
	if (hasWorkingAbility(s, by, 'alsaahir')) {
		const as = (x: SeatId) => (minions.includes(x) ? 'minion' : demons.includes(x) ? 'demon' : null), team = (x: SeatId) => { const t = teamOf(s, s.seats[x].character); return t === 'minion' || t === 'demon' ? t : null; };
		right = s.seats.every((x) => team(x.id) === as(x.id));
		// (a Recluse or a Spy might pass for what they were named)
		if (!right && s.seats.every((x) => { const t = as(x.id); return t ? canRegisterAsTeam(s, x.id, t) : !mustRegisterAsTeam(s, x.id, 'minion') && !mustRegisterAsTeam(s, x.id, 'demon'); })) {
			if (tx.answers.guessRight === undefined) refuse(`${s.seats[by].name}\u2019s guess is right if somebody registers as what they were named. Is it?`, 'guessRight');
			right = tx.answers.guessRight!;
		}
	}
	emit(tx, { type: 'evil-guessed', by, minions: [...minions], demons: [...demons], right });
	if (right) goodWins(tx, `${s.seats[by].name}, the Alsaahir, named every Minion and the Demon.`);
}

/** The Vizier, once the hands are counted: whoever was voted on is executed at once, if anybody good voted. */
function forceExecution(tx: Tx, by: SeatId) {
	const s = tx.state, day = requireDay(s), k = day.nominations.length - 1, nom = day.nominations[k];
	validTarget(s, by);
	if (!s.seats[by].alive || !hasAbility(s, by, 'vizier')) refuse('Only a living Vizier may do that.');
	if (day.executed !== null) refuse('Someone has already been executed today.');
	if (!nom || nom.votes === null) refuse('Count the hands first.');
	if (day.forced?.includes(k)) refuse('They have asked about this one already.');
	const target = nom!.nominee;
	let done = hasWorkingAbility(s, by, 'vizier') && !(target >= 0 && hasAbility(s, target, 'magician'));
	// (the official jinx: not whom the Fearmonger has chosen)
	if (done && s.seats.some((x) => feared(s, x.id) === target)) done = false;
	if (done) {
		// (the official jinxes: the Politician and the Zealot might register as evil)
		const odd = (v: SeatId) => ['politician', 'zealot'].includes(s.seats[v].character), sides = (v: SeatId) => registrations(s, v).alignments;
		if (!nom!.voters.some((v) => sides(v).includes('good') && !sides(v).includes('evil') && !odd(v))) {
			if (!nom!.voters.some((v) => sides(v).includes('good'))) done = false;
			else if (tx.answers.goodVoted === undefined) refuse('Nobody who voted is surely good, though one might register so. Did a good player vote?', 'goodVoted');
			else done = tx.answers.goodVoted;
		}
	}
	emit(tx, { type: 'vizier-forced', by, nominee: target, done });
	if (done) execute(tx, target, aPlayer(nom!.nominator));
}

function claimGoblin(tx: Tx, by: SeatId) {
	const day = requireDay(tx.state);
	validTarget(tx.state, by);
	if (!day.nominations.some((n) => n.nominee === by)) refuse('The Goblin says so when nominated.');
	if (day.goblins?.includes(by)) refuse(`${tx.state.seats[by].name} has already said so today.`);
	if (day.executed !== null) refuse('The execution is over.');
	emit(tx, { type: 'goblin-claimed', seat: by });
}

function guessDamsel(tx: Tx, by: SeatId, target: SeatId) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, by);
	validTarget(s, target);
	if (s.spent.includes(`${by}:damsel-guess`)) refuse(`${s.seats[by].name} has already guessed.`);
	const minion = (id: SeatId) => teamOf(s, s.seats[id].character) === 'minion';
	const first = minion(by) && !s.seats.some((x) => minion(x.id) && s.spent.includes(`${x.id}:damsel-guess`));
	const right = first && s.seats[target].alive && abilityWorks(s, target, 'damsel');
	emit(tx, { type: 'ability-spent', seat: by, ability: 'damsel-guess' });
	emit(tx, { type: 'damsel-guessed', by, target, right });
	const reason = `${s.seats[by].name} guessed that ${s.seats[target].name} was the Damsel.`;
	if (right && s.seats[target].alignment === 'evil') goodWins(tx, reason);
	else if (right) emit(tx, { type: 'game-over', winner: 'evil', reason });
}

function carryOut(tx: Tx, id: SeatId) {
	const s = tx.state;
	emit(tx, { type: 'executed', seat: id });
	// The Mastermind's extra day: whoever is executed, their team loses, die or not.
	if (s.mastermind && s.day && s.day.n === s.mastermind.day) {
		const evil = s.seats[id].alignment === 'evil';
		return emit(tx, { type: 'game-over', winner: evil ? 'good' : 'evil', reason: `The Mastermind's day: ${s.seats[id].name} was executed.` });
	}
	// (any Evil Twin of theirs with the ability: one may be dead, and another made since)
	// (a good Alchemist with the ability is the good twin of the two)
	if (s.effects.some((e) => e.kind === 'twin' && e.by !== null && abilityWorks(s, e.by, 'evil-twin') && (s.seats[e.by].alignment === 'good' ? e.by === id : e.target === id))) {
		return emit(tx, { type: 'game-over', winner: 'evil', reason: `The good twin, ${s.seats[id].name}, was executed.` });
	}
	if (s.day?.goblins?.includes(id) && abilityWorks(s, id, 'goblin') && !(s.seats[id].alignment === 'good' && twinsHold(s))) {
		return emit(tx, { type: 'game-over', winner: s.seats[id].alignment, reason: `${s.seats[id].name}, the Goblin, was executed.` });
	}
	const v = seat(tx.state, id);
	if (!v.alive && !v.undead) return; // executing the dead kills no one
	const survive = (reason: string) => emit(tx, { type: 'survived-execution', seat: id, reason });
	const st = tx.state;
	if (hostKeeps(st, id)) return survive('its host lives');
	// (the official jinx: a Vizier or a Psychopath minding Lil' Monsta dies when executed)
	const minding = st.monsta?.seat === id;
	if (!minding && vizierLives(st, id)) return survive('the Vizier');
	if (st.effects.some((e) => e.kind === 'survives-execution' && e.target === id && inForce(st, e))) return survive(st.effects.some((e) => e.kind === 'survives-execution' && e.target === id && e.role === 'wizard' && inForce(st, e)) ? 'a wish' : 'the Devil’s Advocate');
	// A madness execution at night: the Innkeeper's guests cannot die tonight.
	if (st.phase.kind === 'night' && innkeeperProtects(st, id)) return survive('the Innkeeper');
	if (teaLadyProtects(tx, id)) return survive('the Tea Lady');
	if (abilityWorks(st, id, 'sailor')) return survive('the Sailor');
	// The Psychopath plays for their life, against whoever nominated them.
	if (!minding && abilityWorks(st, id, 'psychopath')) {
		if (tx.answers.psychoLoses === undefined) refuse(`${v.name}, the Psychopath, is executed: they play rock-paper-scissors, and die only if they lose. Do they lose?`, 'psychoLoses');
		emit(tx, { type: 'roshambo', seat: id, lost: tx.answers.psychoLoses! });
		if (!tx.answers.psychoLoses) return survive('the Psychopath');
	}
	if (abilityWorks(st, id, 'fool') && !st.spent.includes(`${id}:fool`)) {
		emit(tx, { type: 'ability-spent', seat: id, ability: 'fool' });
		return survive('the Fool');
	}
	// (A Spy might register as good to the Pacifist; a good player's survival is the Storyteller's choice as it is.)
	if (registrations(st, id).alignments.includes('good') && st.seats.some((x) => abilityWorks(st, x.id, 'pacifist'))) {
		const saved = tx.answers.executionSurvives;
		const how = v.alignment === 'good' ? 'is good' : 'might register as good';
		if (saved === undefined) refuse(`${v.name} ${how} and the Pacifist is in play. Do they survive the execution?`, 'executionSurvives');
		if (saved) return survive('the Pacifist');
	}
	if (abilityWorks(st, id, 'zombuul') && !v.undead) {
		emit(tx, { type: 'seems-dead', seat: id, cause: 'execution' });
		return checkWin(tx);
	}
	if (hasWorkingAbility(st, id, 'saint') && !(st.seats[id].alignment === 'evil' && twinsHold(st))) {
		emit(tx, { type: 'died', seat: id, cause: 'execution' });
		// ("your team loses": an evil Saint, or the Boffin's Demon with the ability, loses it for evil)
		return emit(tx, { type: 'game-over', winner: st.seats[id].alignment === 'evil' ? 'good' : 'evil', reason: 'The Saint was executed.' });
	}
	die(tx, id, 'execution');
}

function endDay(tx: Tx) {
	const s = tx.state;
	const day = requireDay(s);
	if (openNomination(s)) refuse('Count the votes on the current nomination first.');
	if (s.boom) refuse('First everyone points: the Boomdandy was executed.');
	if (rioting(s)) refuse('The riot goes on until no Riot is left, or only two players are. Somebody has to nominate.');
	// (the Bishop's Storyteller has somebody of the other side to nominate first)
	if (bishopWants(s).length) refuse(`The Bishop is in play: first nominate at least one player of the other side (${bishopWants(s).map((x) => s.seats[x].name).join(', ')}).`);
	if (day.executed === null) {
		if (day.block === STORYTELLER) return tryStoryteller(tx);
		if (day.block !== null) {
			execute(tx, day.block, nominatorOf(day, day.block));
			// (everyone points before the night comes)
			if (tx.state.boom) return;
			// (the Butcher may nominate again before the night)
			if (tx.state.phase.kind === 'day' && tx.state.seats.some((x) => butcherMay(tx.state, x.id))) return;
		} else if (day.earlier !== undefined) {
			// (the Butcher's nomination came to nothing: the day has had its execution all the same)
		} else if (s.mastermind && s.mastermind.day === day.n) {
			emit(tx, { type: 'game-over', winner: 'good', reason: 'The Mastermind’s day ended with no execution.' });
		} else {
			// ("your team wins": evil's, for an evil Mayor or the Boffin's Demon with the ability)
			const mayor = s.seats.find((x) => x.alignment === 'good' && hasWorkingAbility(s, x.id, 'mayor')) ?? s.seats.find((x) => hasWorkingAbility(s, x.id, 'mayor'));
			// (a Traveller is a player too: three residents and a Traveller are four, so Travellers are exiled first)
			if (mayor && livingResidents(s).length === 3 && !s.seats.some((x) => x.traveller && x.alive) && (mayor.alignment === 'evil' || !twinsHold(s))) {
				emit(tx, { type: 'game-over', winner: mayor.alignment, reason: 'Three players live, no one was executed, and the Mayor stands.' });
			}
		}
	}
	if (tx.state.phase.kind !== 'over' && tx.state.day?.executed === null && tx.state.day.earlier === undefined && vortoxWorks(tx.state)) {
		emit(tx, { type: 'game-over', winner: 'evil', reason: 'No one was executed while the Vortox lives.' });
	}
	// (the official jinx: the Mayor and the Leviathan both alive as the fifth day ends with nobody executed)
	if (tx.state.phase.kind !== 'over' && !tx.state.mastermind && day.n === LEVIATHAN_DAYS && leviathanWorks(tx.state) && tx.state.day?.executed === null && tx.state.day.earlier === undefined && !twinsHold(tx.state) && tx.state.seats.some((x) => x.alive && hasWorkingAbility(tx.state, x.id, 'mayor'))) {
		emit(tx, { type: 'game-over', winner: 'good', reason: 'Nobody was executed on the fifth day, and the Mayor stands before the Leviathan.' });
	}
	if (tx.state.phase.kind !== 'over' && !tx.state.mastermind && day.n >= LEVIATHAN_DAYS && leviathanWorks(tx.state)) {
		emit(tx, { type: 'game-over', winner: 'evil', reason: 'The fifth day is over, and the Leviathan lives.' });
	}
	if (tx.state.phase.kind !== 'over') emit(tx, { type: 'night-began', n: day.n + 1 });
}

/** A living Bone Collector who has not used their ability yet. */
export const boneCollectorWaits = (s: GameState): boolean => s.seats.some((x) => x.alive && hasAbility(s, x.id, 'bone-collector') && !s.spent.includes(`${x.id}:bone-collector`));
function juggle(tx: Tx, cmd: Extract<Command, { type: 'juggle' }>) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, cmd.by);
	// (dead, they may still guess while a Bone Collector could give them back their ability tonight)
	const late = !s.seats[cmd.by].alive;
	if (late && !boneCollectorWaits(s)) refuse('Dead players cannot juggle.');
	if (late) emit(tx, { type: 'effects-ended', match: { kind: 'juggled', by: cmd.by } });
	else if (s.spent.includes(`${cmd.by}:juggle`)) refuse('The Juggler juggles once, on their first day.');
	if (!cmd.guesses.length || cmd.guesses.length > 5) refuse('The Juggler makes one to five guesses.');
	const script = getScript(s.scriptId);
	for (const g of cmd.guesses) {
		validTarget(s, g.player);
		if (!script.characters.some((c) => c.id === g.character)) refuse(`"${g.character}" is not on ${script.name}.`);
	}
	if (new Set(cmd.guesses.map((g) => `${g.player} ${g.character}`)).size !== cmd.guesses.length) refuse('Make each guess once.');
	emit(tx, { type: 'note', text: `${s.seats[cmd.by].name} juggles: ${cmd.guesses.map((g) => `${s.seats[g.player].name} is the ${charDef(script, g.character).name}`).join('; ')}.` });
	emit(tx, { type: 'ability-spent', seat: cmd.by, ability: 'juggle' });
	// Recorded for whoever believes they are the Juggler: a Drunk wakes on the night after like a real one (their answer is the Storyteller's to make up).
	const me = s.seats[cmd.by], first = me.believes === 'juggler' ? me.since ?? 1 : me.gained?.character === 'juggler' ? me.gained.night : me.eaten?.character === 'juggler' ? me.eaten.day + 1 : null;
	if (!uses(s, cmd.by, 'juggler') && !hasAbility(s, cmd.by, 'juggler')) return;
	// (only on their first day with it: later, it is said and comes to nothing)
	if (first !== null && s.day!.n > first) return;
	for (const g of cmd.guesses) emit(tx, { type: 'effect-added', effect: { kind: 'juggled', target: g.player, by: cmd.by, role: 'juggler', until: 'game', note: g.character } });
}

function travellerJoins(tx: Tx, cmd: Extract<Command, { type: 'traveller-joins' }>) {
	const s = tx.state;
	if (s.phase.kind !== 'day' && s.phase.kind !== 'night') refuse('Travellers join once the game has begun.');
	const name = cmd.name.trim();
	if (!name) refuse('The Traveller needs a name.');
	if (s.seats.some((x) => x.name.toLowerCase() === name.toLowerCase())) refuse('Two players share a name.');
	if (s.seats.length >= MAX_PLAYERS + 5) refuse('The circle is full.');
	validTarget(s, cmd.after);
	const script = getScript(s.scriptId);
	const def = (script.travellers ?? []).find((c) => c.id === cmd.character);
	if (!def) refuse(`"${cmd.character}" is not a Traveller for ${script.name}.`);
	if (s.seats.some((x) => x.character === cmd.character)) refuse('That Traveller is already in play.');
	if (cmd.alignment !== 'good' && cmd.alignment !== 'evil') refuse('Choose the Traveller\u2019s alignment.');
	emit(tx, { type: 'traveller-joined', seat: s.seats.length, name, character: cmd.character, alignment: cmd.alignment, after: cmd.after });
}

/** An exile: a group decision, not a vote; no ability touches it (but the Deviant's). */
function exile(tx: Tx, cmd: Extract<Command, { type: 'exile' }>) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, cmd.traveller);
	const t = s.seats[cmd.traveller];
	if (!t.traveller) refuse('Only Travellers are exiled; others are executed.');
	if (!t.alive) refuse(`${t.name} is already dead.`);
	if (openNomination(s)) refuse('Count the votes on the current nomination first.');
	for (const v of cmd.supporters) validTarget(s, v);
	if (new Set(cmd.supporters).size !== cmd.supporters.length) refuse('Someone is counted twice.');
	if (requireDay(s).exiles?.includes(cmd.traveller)) refuse(`${t.name} has been called for exile once today already.`);
	const needed = exileNeeds(s);
	const passed = cmd.supporters.length >= needed;
	emit(tx, { type: 'exile-decided', seat: cmd.traveller, supporters: [...cmd.supporters], needed, passed });
	if (!passed) return;
	if (abilityWorks(s, cmd.traveller, 'deviant')) {
		if (cmd.deviantFunny === undefined) refuse('Was the Deviant funny today?', 'deviantFunny');
		if (cmd.deviantFunny) return emit(tx, { type: 'kill-prevented', target: cmd.traveller, reason: 'the Deviant' });
	}
	// (what keeps them from dying does: the Tea Lady beside them, an Apprentice with the Fool's or the Sailor's ability)
	attemptDeath(tx, cmd.traveller, { cause: 'exile' });
}
/** Half of all the players there are, the dead too (not of the living, as for an execution). */
export const exileNeeds = (s: GameState): number => Math.ceil(s.seats.filter((x) => !x.gone).length / 2);

function gunslinger(tx: Tx, cmd: Extract<Command, { type: 'gunslinger' }>) {
	const s = tx.state;
	const day = requireDay(s);
	validTarget(s, cmd.by);
	validTarget(s, cmd.target);
	if (!s.seats[cmd.by].alive) refuse('The dead have no ability.');
	const first = day.nominations.find((n) => n.votes !== null);
	if (!first) refuse('The Gunslinger shoots after the first vote of the day is counted.');
	if (!(first!.voters ?? []).includes(cmd.target)) refuse('The Gunslinger shoots a player who voted in the first vote today.');
	if (s.spent.includes(`${cmd.by}:gunslinger@${day.n}`)) refuse('One shot a day.');
	emit(tx, { type: 'ability-spent', seat: cmd.by, ability: `gunslinger@${day.n}` });
	if (works(tx, cmd.by, 'gunslinger')) attemptDeath(tx, cmd.target, { cause: 'gunslinger' });
}

function judge(tx: Tx, cmd: Extract<Command, { type: 'judge' }>) {
	const s = tx.state;
	const day = requireDay(s);
	validTarget(s, cmd.by);
	if (!s.seats[cmd.by].alive) refuse('The dead have no ability.');
	if (s.spent.includes(`${cmd.by}:judge`)) refuse('The Judge rules once a game.');
	if (day.executed !== null) refuse('Someone has already been executed today.');
	const nom = day.nominations[day.nominations.length - 1];
	if (!nom) refuse('The Judge rules on a nomination.');
	if (nom!.nominator === cmd.by) refuse('The Judge rules on another player\u2019s nomination.');
	emit(tx, { type: 'ability-spent', seat: cmd.by, ability: 'judge' });
	if (!works(tx, cmd.by, 'judge')) return;
	emit(tx, { type: 'judged', by: cmd.by, nominee: nom!.nominee, verdict: cmd.verdict });
	if (cmd.verdict === 'condemn') execute(tx, nom!.nominee, aPlayer(nom!.nominator));
}

function klutz(tx: Tx, cmd: Extract<Command, { type: 'klutz' }>) {
	const s = tx.state;
	if (s.phase.kind !== 'day' && s.phase.kind !== 'night') refuse('The game has not begun.');
	validTarget(s, cmd.by);
	validTarget(s, cmd.target);
	if (s.seats[cmd.by].alive) refuse('The Klutz chooses when they learn they have died.');
	if (!s.seats[cmd.target].alive) refuse('The Klutz chooses a living player.');
	if (s.spent.includes(`${cmd.by}:klutz`)) refuse('The Klutz has already chosen.');
	emit(tx, { type: 'note', text: `${s.seats[cmd.by].name} (as the Klutz) chooses ${s.seats[cmd.target].name}.` });
	if (!hasAbility(s, cmd.by, 'klutz')) return;
	emit(tx, { type: 'ability-spent', seat: cmd.by, ability: 'klutz' });
	if (!offFor(s, cmd.by, 'klutz') && countsAs(tx, cmd.target, 'evil', 'klutzEvil', 'Klutz')) {
		const how = s.seats[cmd.target].alignment === 'evil' ? 'is evil' : 'registers as evil';
		const reason = `The Klutz chose ${s.seats[cmd.target].name}, who ${how}.`;
		if (s.seats[cmd.by].alignment === 'evil') goodWins(tx, reason);
		else emit(tx, { type: 'game-over', winner: 'evil', reason });
	}
}

function gossip(tx: Tx, cmd: Extract<Command, { type: 'gossip' }>) {
	const s = tx.state;
	requireDay(s);
	validTarget(s, cmd.by);
	if (!s.seats[cmd.by].alive) refuse('The dead have no ability: the statement does nothing.');
	emit(tx, { type: 'gossiped', by: cmd.by, true: cmd.true });
}

function moonchild(tx: Tx, cmd: Extract<Command, { type: 'moonchild' }>) {
	const s = tx.state;
	if (s.phase.kind !== 'day' && s.phase.kind !== 'night') refuse('The game has not begun.');
	validTarget(s, cmd.by);
	validTarget(s, cmd.target);
	if (s.seats[cmd.by].alive) refuse('The Moonchild chooses when they learn they have died.');
	if (!s.seats[cmd.target].alive) refuse('The Moonchild chooses a living player.');
	if ((s.effects.some((e) => e.kind === 'moonchild' && e.by === cmd.by) && !s.effects.some((e) => e.kind === 'twice' && e.target === cmd.by && e.note === 'moonchild')) || s.spent.includes(`${cmd.by}:moonchild`)) refuse('The Moonchild has already chosen.');
	emit(tx, { type: 'note', text: `${s.seats[cmd.by].name} (as the Moonchild) chooses ${s.seats[cmd.target].name}.` });
	// Only a real Moonchild curses; a bluffer's choice is played along with and does nothing.
	if (!hasAbility(s, cmd.by, 'moonchild')) return;
	// Once for each death (coming back to life clears it).
	emit(tx, { type: 'ability-spent', seat: cmd.by, ability: 'moonchild' });
	// Judged as they are chosen (a Spy or Recluse: as the Storyteller says they register).
	const good = countsAs(tx, cmd.target, 'good', 'moonchildGood', 'Moonchild');
	emit(tx, { type: 'effect-added', effect: { kind: 'moonchild', target: cmd.target, by: cmd.by, role: 'moonchild', until: 'game', note: good ? 'good' : 'evil' } });
}

// ---- the Storyteller's hand -----------------------------------------------------

function adjust(tx: Tx, cmd: Extract<Command, { type: 'adjust' }>) {
	const s = tx.state;
	if (!s.seats.length || !s.seats[0].character) refuse('Deal the characters first.');
	validTarget(s, cmd.seat);
	const script = getScript(s.scriptId);
	const known = (c: CharacterId) => script.characters.some((d) => d.id === c) || refuse(`"${c}" is not on ${script.name}.`);
	let { character, believes } = cmd;
	const before = s.seats[cmd.seat];
	if (character !== undefined) {
		known(character);
		// A new token: the player is told it, unless they are now one who does not know (the Drunk, Lunatic, Marionette).
		if (believes === undefined && !misleads(s.scriptId, character)) believes = character;
		if (believes === undefined && character === before.character) believes = before.believes;
		if (believes === undefined) {
			const asks = character === 'drunk' ? 'the Townsfolk the Drunk thinks they are' : character === 'lunatic' ? 'the Demon the Lunatic thinks they are' : character === 'hermit' ? 'what the Hermit thinks they are' : 'the good character the Marionette thinks they are';
			refuse(`Choose ${asks}.`, `believes:${cmd.seat}:${character}`);
		}
	}
	if (believes !== undefined) known(believes);
	const e: GameEvent = { type: 'adjusted', seat: cmd.seat };
	if (cmd.alive !== undefined) e.alive = cmd.alive;
	if (cmd.ghostVote !== undefined) e.ghostVote = cmd.ghostVote;
	if (character !== undefined) e.character = character;
	if (believes !== undefined) e.believes = believes;
	// A new token changes no one's side: the Storyteller says so apart (`alignment`).
	if (character !== undefined || cmd.alignment !== undefined) e.alignment = cmd.alignment ?? s.seats[cmd.seat].alignment;
	const wasTwin = s.seats[cmd.seat].character === 'evil-twin';
	emit(tx, e);
	const now = tx.state.seats[cmd.seat];
	// Told only when what they know of themself changes (a secret change of token tells them nothing).
	const turned = now.alignment !== before.alignment && !isUnaware(now);
	if (now.believes !== before.believes || turned) tellChange(tx, cmd.seat, before.believes, turned);
	// Made the Evil Twin by hand (or given another twin): who the twin is.
	if (tx.state.seats[cmd.seat].character === 'evil-twin' && (!wasTwin || cmd.evilTwin !== undefined)) newEvilTwin(tx, cmd.seat, cmd.evilTwin);
	if (s.phase.kind === 'night' || s.phase.kind === 'day') checkWin(tx);
}

// ---- convenience --------------------------------------------------------------

/** Apply a list of commands, stopping at the first refusal. Handy for tests and scripted setups. */
export function performAll(state: GameState, cmds: Command[]): Result {
	let cur = state;
	const events: GameEvent[] = [];
	for (const c of cmds) {
		const r = perform(cur, c);
		if (!r.ok) return r;
		events.push(...r.events);
		cur = r.state;
	}
	return { ok: true, events, state: cur };
}

export { registrations };
