/**
 * rules.ts - questions the rules ask about the current state.
 *
 * Nothing here changes state. These are the building blocks engine.ts uses to
 * judge commands, and the UI uses to show the Storyteller what is legal.
 *
 * ---- "droisoned" ----
 * Drunk or poisoned. A droisoned player's ability does nothing, and any
 * information they get may be false. The Drunk is always droisoned: they have
 * no ability at all, only the one they believe they have.
 *
 * ---- registration ----
 * The Spy and the Recluse "might register" as something they are not. Rather
 * than asking the Storyteller to pre-decide, every check asks: what COULD
 * this seat register as? A piece of information is truthful if some
 * combination of allowed registrations makes it true. That leaves every
 * legitimate Storyteller choice open, and rules out everything else.
 */
import type { Alignment, CharacterId, Effect, GameEvent, GameState, Info, Seat, SeatId } from './types.ts';
import { STORYTELLER } from './types.ts';
import { reduce } from './state.ts';
import { MIN_PLAYERS, baseComposition, charDef, charactersOfTeam, getScript, teamAlignment } from './script.ts';
import { otherNightOrder } from './scripts/night-order.ts';
import { outcomes, ruleChooses } from './rule.ts';

export function seat(state: GameState, id: SeatId): Seat {
	const s = state.seats[id];
	if (!s) throw new Error(`There is no seat ${id}`);
	return s;
}

/**
 * Is a lasting effect in force? Some last only while their source keeps their
 * ability (the Courtier's drunkenness, the Pukka's poison): the source must be
 * alive, sober and healthy.
 *
 * `path` is what is being asked already, so that the asking never goes round
 * for ever, and the answer is the same wherever it starts: nobody loses an
 * ability to what that same ability did (the Sailor who is drunk by their own
 * hand stays drunk); two players who each stop the other are both stopped.
 */
export function inForce(state: GameState, e: Effect, path: Path = []): boolean {
	if (!e.whileSourceWorks || e.by === null) return true;
	if (path.includes(e)) return path.at(-1) !== e;
	path = [...path, e];
	const src = state.seats[e.by];
	// (the Demon's, by the Boffin's gift: while the Boffin's ability works, however drunk the Demon)
	if (src && state.gift === e.role && src.character !== e.role) return giftOf(state, e.by, path) === e.role;
	// The source keeps their ability while alive (the undead Zombuul too), or dead with the Vigormortis's gift.
	if (src?.lent?.character === e.role) return abilityWorks(state, e.by, e.role);
	// (the Puzzlemaster's drunk is drunk "even if you die")
	if (!src || !(src.alive || src.undead || e.role === 'puzzlemaster' || keptAt(state, e.by, path))) return false;
	// (a Cannibal who has eaten somebody else since has the first one's ability no longer; a Philosopher's, which became the one it chose, goes on)
	if (src.character === 'cannibal' && e.role !== 'cannibal' && !hasAbility(state, e.by, e.role) && !(e.role === 'philosopher' && hasAbility(state, e.by, state.seats[e.target].character))) return false;
	return !droisonedAt(state, e.by, path);
}
/** The effects (and the No Dashii) whose standing is being asked. */
type Path = readonly unknown[];

/** Does what they do twice until dusk (the Barista). */
export const actsTwice = (state: GameState, id: SeatId): boolean => state.effects.some((e) => e.kind === 'twice' && e.target === id && inForce(state, e));
/** The wakes that come twice for whoever acts twice: those where a second one is another choice, or another answer. */
export const TWICE_A_NIGHT: ReadonlySet<string> = new Set(['poisoner', 'monk', 'devils-advocate', 'witch', 'sailor', 'innkeeper', 'gambler', 'exorcist', 'courtier', 'professor', 'assassin', 'godfather', 'lycanthrope', 'acrobat', 'preacher', 'cerenovus', 'pit-hag', 'snake-charmer', 'huntsman', 'nightwatchman',
	'imp', 'no-dashii', 'vigormortis', 'vortox', 'fang-gu', 'zombuul', 'shabaloth', 'po', 'pukka', 'ojo', 'fortune-teller', 'dreamer', 'seamstress', 'chambermaid', 'ravenkeeper', 'village-idiot', 'balloonist', 'high-priestess', 'king']);
/** The once-a-game abilities somebody who acts twice may use again. */
export const TWICE_A_GAME: ReadonlySet<string> = new Set(['courtier', 'professor', 'assassin', 'huntsman', 'nightwatchman', 'seamstress', 'slayer', 'judge', 'klutz', 'moonchild', 'fool']);

/**
 * The lasting effects that go with their source's ability: they end for good when the source dies or becomes somebody
 * else, and stop for as long as the source is drunk or poisoned (official rules, Abilities and States). Everything an
 * ability does that lasts is here, or says so where it is made; what is not (the Sweetheart's drunk, the Snake
 * Charmer's poison) is done once and stays done.
 */
export const GOES_WITH_SOURCE: ReadonlySet<string> = new Set(['poisoner', 'monk', 'innkeeper', 'sailor', 'exorcist', 'minstrel', 'goon', 'courtier', 'devils-advocate', 'cerenovus', 'vigormortis', 'lycanthrope', 'princess']);

/** Has this character's ability: is it, or is the Cannibal who ate a good one. */
export function hasAbility(state: GameState, id: SeatId, character: CharacterId): boolean {
	const s = seat(state, id);
	if (state.gift === character && giftOf(state, id) === character) return true;
	if (s.character === 'hermit' && !['hermit', 'drunk', 'lunatic'].includes(character) && outsiderHere(state, character)) return true;
	return s.character === character || s.lent?.character === character || (s.gained?.character === character && !s.gained.idle && (s.alive || s.character === 'philosopher') && !(s.character === 'alchemist' && UNBREWED.has(character))) || (borrows(s) && !!s.eaten && !s.eaten.evil && s.eaten.character === character);
}

/** The Minion abilities an Alchemist is given only in name (the official jinxes): that Minion is in play instead; or, for the Mastermind, is not. */
export const UNBREWED: ReadonlySet<CharacterId> = new Set(['marionette', 'mastermind', 'spy', 'widow', 'wraith']);
const BREWED_IN_PLAY: ReadonlySet<CharacterId> = new Set(['marionette', 'spy', 'widow', 'wraith', 'organ-grinder']);
const outsiderHere = (state: GameState, c: CharacterId) => getScript(state.scriptId).characters.some((x) => x.id === c && x.team === 'outsider');
/** The Minion abilities an Alchemist may have, with these characters in play: those not in play, but for the jinxed ones, which must be. */
export const brewable = (scriptId: string, inPlay: readonly CharacterId[]): CharacterId[] => charactersOfTeam(getScript(scriptId), 'minion').map((c) => c.id).filter((c) => inPlay.includes(c) === BREWED_IN_PLAY.has(c));
/** The good abilities a Boffin's Demon never has (the official jinxes), or that are nothing without being that character. */
const UNGIVEN: ReadonlySet<CharacterId> = new Set(['drunk', 'heretic', 'ogre', 'politician', 'lunatic', 'hermit', 'atheist', 'amnesiac', 'wizard', 'philosopher', 'alchemist', 'cannibal', 'pixie']);
/** A Philosopher who chooses one of these is made that character: there is nothing to have of it otherwise. */
export const TAKEN_WHOLE: ReadonlySet<CharacterId> = new Set([...UNGIVEN, 'damsel']);
/** The abilities the Boffin's Demon may have: a good character's, not in play. */
export const giftable = (scriptId: string, inPlay: readonly CharacterId[]): CharacterId[] => getScript(scriptId).characters.filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && (!inPlay.includes(c.id) || (c.id === 'village-idiot' && inPlay.filter((x) => x === c.id).length < 3)) && !UNGIVEN.has(c.id)).map((c) => c.id);
const boffins = (state: GameState) => state.seats.filter((x) => x.character === 'boffin' || x.gained?.character === 'boffin');
/** The one living Demon who is given it. */
const heir = (state: GameState): Seat | undefined => state.seats.find((x) => (x.alive || x.undead) && getScript(state.scriptId).characters.find((c) => c.id === x.character)?.team === 'demon');
/** The good ability this Demon has by a Boffin whose own ability works (the Demon drunk or poisoned or not). */
export function giftOf(state: GameState, id: SeatId, path: Path = []): CharacterId | null {
	if (!state.gift || heir(state)?.id !== id) return null;
	// (an ability does not switch off its own source: what the Demon does to the Boffin by the gift leaves the gift alone)
	const own = (e: GameState['effects'][number]) => e.by === id && e.role === state.gift && state.seats[id].character !== e.role;
	if (state.effects.some(own)) state = { ...state, effects: state.effects.filter((e) => !own(e)) };
	return boffins(state).some((x) => (x.alive || keepsAbility(state, x.id)) && !droisonedAt(state, x.id, path)) ? state.gift! : null;
}
/** The good ability this Demon wakes for by a Boffin: none while the Boffin is drunk or poisoned (official: the Demon does not wake). */
export const giftWake = (state: GameState, id: SeatId): CharacterId | null => giftOf(state, id);
/** Drunk or poisoned, or not what they think they are: this ability of theirs does nothing, and what they learn by it may be false. (Not the Boffin's gift.) */
export function offFor(state: GameState, id: SeatId, role: CharacterId): boolean {
	const s = seat(state, id);
	if (role !== s.character && giftWake(state, id) === role) return giftOf(state, id) !== role;
	return ((role === s.believes || role === s.gained?.character) && isUnaware(s) && s.character === 'hermit') || (role === s.gained?.character && !!s.gained.idle) || isDroisoned(state, id);
}
/** One who does not know what they are: always the Drunk, the Lunatic and the Marionette; and the Hermit with the Drunk's or the Lunatic's ability. */
export const isUnaware = (s: { character: CharacterId; believes: CharacterId }): boolean => isMisled(s.character) || (s.character === 'hermit' && s.believes !== 'hermit');
/** Those whose Minion an Alchemist may guess at, having the ability in name only (the official jinxes). */
export const GUESSED_BY_ALCHEMIST: ReadonlySet<CharacterId> = new Set(['spy', 'widow', 'wraith']);
/** An ability this player knows they have, and may use or be asked for: what they think they are, or one besides (a Hermit's, an Alchemist's, the Boffin's gift, a Plague Doctor's). */
export function uses(state: GameState, id: SeatId, role: CharacterId): boolean {
	const s = seat(state, id);
	return s.believes === role || (s.character === 'hermit' && !isUnaware(s) && hasAbility(state, id, role)) || giftWake(state, id) === role
		|| ((!isUnaware(s) || s.believes === 'philosopher') && !borrows(s) && (s.alive || s.believes === 'philosopher') && s.gained?.character === role && !(s.character === 'alchemist' && UNBREWED.has(role)));
}
/** One who thinks they are the Demon: the Lunatic, or a Hermit with the Lunatic's ability. */
export const thinksDemon = (state: GameState, s: { character: CharacterId; believes: CharacterId }): boolean => s.character === 'lunatic' || (s.character === 'hermit' && s.believes !== 'hermit' && getScript(state.scriptId).characters.some((c) => c.id === s.believes && c.team === 'demon'));
/** Becoming this, one is told they are something else. */
export const misleads = (scriptId: string, c: CharacterId): boolean => isMisled(c) || (c === 'hermit' && getScript(scriptId).characters.some((x) => x.id === 'drunk' || x.id === 'lunatic'));

/** One who may have somebody else's ability as well: the Cannibal's meal, the Pixie's wish. */
export const borrows = (s: { character: CharacterId }) => s.character === 'cannibal' || s.character === 'pixie';

/** A Banshee the Demon killed: dead, they may nominate twice a day, and their hand counts twice. */
export const banshee = (state: GameState, id: SeatId) => !state.seats[id].alive && !!state.banshees?.includes(id);
/** A Bishop at work: only the Storyteller nominates. */
export const bishopRules = (state: GameState): boolean => state.seats.some((x) => abilityWorks(state, x.id, 'bishop'));
/** Whom the Storyteller must still nominate today for the Bishop: one of these, of the other side (none: it is done, or cannot be). */
export function bishopWants(state: GameState): SeatId[] {
	const day = state.day, b = state.seats.find((x) => abilityWorks(state, x.id, 'bishop'));
	if (!day || !b || day.executed !== null || day.earlier !== undefined) return [];
	const other = (id: SeatId) => id >= 0 && !state.seats[id].traveller && registrations(state, id).alignments.some((a) => a !== b.alignment);
	return day.nominations.some((n) => other(n.nominee)) ? [] : state.seats.filter((x) => other(x.id)).map((x) => x.id);
}
/** May this player, the Butcher, nominate again: the day has had its first execution, and only the first. */
export const butcherMay = (state: GameState, id: SeatId): boolean => !!state.day && state.day.executed !== null && state.day.earlier === undefined && abilityWorks(state, id, 'butcher') && !bishopRules(state) && !state.day.riot;
/** The Scapegoat who might be executed in this player's place. */
export const goatFor = (state: GameState, id: SeatId): SeatId | null => state.seats.find((x) => x.id !== id && abilityWorks(state, x.id, 'scapegoat') && registrations(state, id).alignments.includes(x.alignment))?.id ?? null;
/** The Gnome's friend. */
export const amigoOf = (state: GameState, gnome: SeatId): SeatId | null => state.effects.find((e) => e.kind === 'amigo' && e.by === gnome)?.target ?? null;
/** The Gangster's living neighbours, if they have two and have not used it today: each, and who has to agree. */
export function gangsterMay(state: GameState, id: SeatId): { target: SeatId; agrees: SeatId }[] {
	const at = livingNeighbours(state, id);
	return !state.day || !state.seats[id].alive || at.length !== 2 || state.spent.includes(`${id}:gangster@${state.day.n}`) ? [] : [{ target: at[0], agrees: at[1] }, { target: at[1], agrees: at[0] }];
}
/** The pairs the Matron may still move today. */
export const MATRON_MOVES = 3;
export const matronMay = (state: GameState, id: SeatId): number => (state.day && state.seats[id].alive && state.seats[id].character === 'matron' ? MATRON_MOVES - state.spent.filter((x) => x === `${id}:matron@${state.day!.n}`).length : 0);

/** Whether this player may still nominate today, as far as life and number go. */
export function mayNominate(state: GameState, id: SeatId): boolean {
	const made = (state.day?.nominations ?? []).filter((n) => n.nominator === id).length;
	// The Butcher, after the first execution; and nobody else. With a Bishop, only the Storyteller nominates.
	if (state.day && (state.day.executed !== null || state.day.earlier !== undefined)) return butcherMay(state, id);
	if (bishopRules(state)) return false;
	// (the riot: whoever was nominated last nominates, dead as they are)
	if (rioting(state)) { const next = rioter(state); return next === null || next === STORYTELLER ? state.seats[id].alive || !!state.day!.nominations.some((n) => n.nominee === id) : next === id; }
	return banshee(state, id) ? made < 2 : state.seats[id].alive && made < 1;
}
/** The players this Bounty Hunter has been shown, the last one last. */
export const bounties = (state: GameState, id: SeatId): SeatId[] => state.effects.filter((e) => e.kind === 'bounty' && e.by === id).map((e) => e.target);
/** A Poppy Grower at work: the evil team do not know each other. */
export const poppies = (state: GameState) => state.seats.some((x) => abilityWorks(state, x.id, 'poppy-grower'));
/** The Magicians at work: the Demon takes them for Minions, and the Minions for Demons. */
// (the official jinx: with the Vizier in play the Magician has no ability, and is out of the Vizier's reach)
export const magicians = (state: GameState): SeatId[] => state.seats.some((x) => x.character === 'vizier') ? [] : state.seats.filter((x) => abilityWorks(state, x.id, 'magician')).map((x) => x.id);

/** The Vizier cannot die by day: nor one who has lost the ability to the Courtier or the Preacher (the official jinxes). */
export const vizierLives = (state: GameState, id: SeatId): boolean => state.phase.kind === 'day' && state.seats[id].alive && (abilityWorks(state, id, 'vizier')
	|| (state.seats[id].character === 'vizier' && state.effects.some((e) => e.target === id && inForce(state, e) && (e.kind === 'preached' || (e.kind === 'drunk' && e.role === 'courtier')))));
/** Whom a Fearmonger with their ability has chosen. */
export const feared = (state: GameState, by: SeatId): SeatId | null => (abilityWorks(state, by, 'fearmonger') ? state.effects.find((e) => e.kind === 'feared' && e.by === by)?.target ?? null : null);
/** An Organ Grinder at work: everyone votes with their eyes closed, and nobody learns the count. */
// (the official jinx: an Organ Grinder and an Alchemist with the ability, both sober, are both drunk)
export const votesSecret = (state: GameState): boolean => {
	if (state.phase.kind !== 'day') return false;
	const at = state.seats.filter((x) => abilityWorks(state, x.id, 'organ-grinder')), brewed = at.filter((x) => x.character === 'alchemist').length;
	return at.length > 0 && !(brewed > 0 && brewed < at.length);
};
/** The Mezepheles's word or the Yaggababble's phrase, once they have it. */
/** The ability made for this Amnesiac. */
export const riddleOf = (state: GameState, id: SeatId) => state.riddles?.find((x) => x.seat === id) ?? null;
/** Does it wake them tonight? (Once a game, or on a first night only: until it has.) */
export const riddleWakes = (state: GameState, id: SeatId): boolean => {
	const rule = riddleOf(state, id)?.rule;
	return !!rule && rule.when !== 'day' && (rule.when === 'night' || !state.spent.includes(`${id}:amnesiac`));
};
export const secretOf = (state: GameState, id: SeatId): string | null => state.secrets?.find((x) => x.seat === id)?.text ?? null;
/** What the Wraith sees with open eyes: every other evil player who has woken tonight, and whom they chose. */
export function wraithSees(state: GameState, id: SeatId): { seat: SeatId; chose: { targets: SeatId[]; character?: CharacterId }[] }[] {
	// (drunk or poisoned too: a page that went blank would tell them so, and at a table nobody could shut their eyes for them)
	if (!hasAbility(state, id, 'wraith') || !state.night) return [];
	const unseen = new Set(['mezepheles', 'yaggababble', 'xaan', 'gossip', 'sweetheart', 'moonchild', 'princess', 'barber', 'wraith']);
	const woke = new Set(state.night.done.filter((d) => d.includes(':') && !d.startsWith('hand-') && !unseen.has(d.split(':')[0])).map((d) => Number(d.split(':')[1])));
	return state.order.filter((x) => x !== id && woke.has(x) && state.seats[x].alignment === 'evil').map((x) => ({ seat: x, chose: (state.night!.seen ?? []).filter((q) => q.by === x && !unseen.has(q.role)).map((q) => ({ targets: q.targets, ...(q.character ? { character: q.character } : {}) })) }));
}
/** The third night, when the Summoner makes a Demon. */
export const SUMMON_NIGHT = 3;
/** Lost to the Courtier or the Preacher, the living Summoner's ability is the Storyteller's (the official jinxes). */
export const summonsByHand = (state: GameState, id: SeatId): boolean => !!state.seats[id].lent || state.effects.some((e) => e.target === id && inForce(state, e) && (e.kind === 'preached' || (e.kind === 'drunk' && e.role === 'courtier')));
/** There has been no Demon yet, and there may be one still: a living Summoner (or the Storyteller for them) has the third night to come. */
export function summonComes(state: GameState): boolean {
	const p = state.phase, n = p.kind === 'night' || p.kind === 'day' ? p.n : 0;
	if (state.seats.some((x) => teamOf(state, x.character) === 'demon')) return false;
	const later = p.kind === 'night' ? n < SUMMON_NIGHT || (n === SUMMON_NIGHT && (state.night?.reached ?? -Infinity) < otherNightOrder('summoner')!) : n < SUMMON_NIGHT;
	return later && state.seats.some((x) => (x.lent?.character === 'summoner' || (x.alive && (x.character === 'summoner' || x.gained?.character === 'summoner'))) && !state.spent.includes(`${x.id}:summoner`));
}
/** The Demons a Summoner may choose from: those nobody is, if there are any. */
export function summonable(state: GameState): CharacterId[] {
	const all = charactersOfTeam(getScript(state.scriptId), 'demon').map((c) => c.id).filter((c) => !NEVER_MADE.has(c)), free = all.filter((c) => !state.seats.some((x) => x.character === c));
	return free.length ? free : all;
}
/** How many Minions the Kazali is to choose. */
export const kazaliMinions = (state: GameState): number => Math.min(baseComposition(Math.max(MIN_PLAYERS, state.seats.filter((x) => !x.traveller).length)).minion, charactersOfTeam(getScript(state.scriptId), 'minion').length);
/** The players beside this one in the circle, dead or alive, clockwise first. */
export const beside = (state: GameState, id: SeatId): SeatId[] => { const o = state.order, i = o.indexOf(id), n = o.length; return n < 2 ? [] : [o[(i + 1) % n], o[(i + n - 1) % n]]; };
/** What a Minion or a Demon may choose to become at the Hatter's death: another of their kind that nobody is. (The Leviathan never after day 5: the official jinx.) */
export function hattable(state: GameState, id: SeatId): CharacterId[] {
	const me = state.seats[id], team = teamOf(state, me.character);
	// (the official jinx: with Legion in play the Hatter has no ability)
	if (state.seats.some((x) => x.character === 'legion')) return [];
	// (one that another player still to choose has now, they may take: that player must then choose another)
	const free = (c: CharacterId) => c !== me.character && !state.seats.some((x) => x.character === c && !(x.id !== id && team === 'minion' && atTea(state, x.id)));
	return charactersOfTeam(getScript(state.scriptId), team).map((c) => c.id).filter((c) => !isMisled(c) && free(c) && !(c === 'leviathan' && (state.night?.n ?? 0) > 5)
		// (the official jinx: the Demon who chooses Lil' Monsta becomes a Minion as well)
		&& (c !== 'lil-monsta' || (me.alive && !state.monsta && !state.seats.some((x) => x.id !== id && x.alive && teamOf(state, x.character) === 'demon') && charactersOfTeam(getScript(state.scriptId), 'minion').some((m) => !isMisled(m.id) && !state.seats.some((x) => x.character === m.id)))));
}
/** A Minion or a Demon, alive or dead, who is still to say who they become now the Hatter is dead. */
const atTea = (state: GameState, id: SeatId): boolean => !!state.party && !state.night?.done.includes(`tea:${id}`) && !isMisled(state.seats[id].character) && ['minion', 'demon'].includes(teamOf(state, state.seats[id].character));
/** Somebody took who they are at the Hatter's death: they cannot stay as they are. */
export const mustTurn = (state: GameState, id: SeatId): boolean => !!state.party && teamOf(state, state.seats[id].character) === 'minion' && state.seats.some((x) => x.id !== id && x.character === state.seats[id].character && !!state.night?.done.includes(`tea:${x.id}`));
/** Whom each Harpy made mad today, and about whom, while there is something to be done about it. */
export const harpied = (state: GameState): { by: SeatId; mad: SeatId; about: SeatId }[] => state.effects.filter((e) => e.kind === 'harpied' && e.by !== null && inForce(state, e) && !state.day?.harpies?.includes(e.by)).map((e) => ({ by: e.by!, mad: e.target, about: Number(e.note) }));

/** The Cannibal who ate an evil player: poisoned until a good player is executed (and eaten). */
const cannibalPoisoned = (state: GameState, id: SeatId) => {
	const s = seat(state, id);
	return s.character === 'cannibal' && !!s.eaten?.evil;
};

/** The Xaan's night: every Townsfolk is poisoned until dusk. */
const xaanPoisons = (state: GameState, id: SeatId, path: Path) => isTownsfolk(state, id) && state.effects.some((e) => e.kind === 'xaan-night' && inForce(state, e, path));

/** A Minion the Preacher chose has no ability while the Preacher has theirs. */
const preachedAt = (state: GameState, id: SeatId, path: Path) => state.effects.some((e) => e.kind === 'preached' && e.target === id && inForce(state, e, path)) && getScript(state.scriptId).characters.find((c) => c.id === state.seats[id].character)?.team === 'minion';
export const isPreached = (state: GameState, id: SeatId): boolean => preachedAt(state, id, []);

/** The Lleech's host, if it has one. */
export const hostOf = (state: GameState, lleech: SeatId): SeatId | null => state.effects.find((e) => e.kind === 'host' && e.by === lleech)?.target ?? null;
/** A Lleech with its ability cannot die while its host lives. */
export function hostKeeps(state: GameState, id: SeatId): boolean {
	const h = hostOf(state, id);
	return h !== null && reallyAlive(state, h) && abilityWorks(state, id, 'lleech');
}

/** Whoever is not in play together with the Heretic (the official jinxes). */
export const HERETIC_ALONE: ReadonlySet<CharacterId> = new Set(['baron', 'godfather', 'lleech', 'pit-hag', 'spy', 'widow']);
/** (the official jinx: with a Spy or a Widow in play, or once one has been, the Damsel is poisoned) */
const PEEPERS: ReadonlySet<CharacterId> = new Set(['spy', 'widow']);
const damselSeen = (state: GameState, id: SeatId) => state.seats[id].character === 'damsel' && (!!state.peeped || state.seats.some((x) => PEEPERS.has(x.character)));
/** (the official jinxes: somebody evil the Pit-Hag made this cannot be turned good by it) */
export const staysEvil = (state: GameState, id: SeatId): boolean => state.seats[id].alignment === 'evil' && state.effects.some((e) => e.kind === 'stays-evil' && e.target === id && e.note === state.seats[id].character);

function poisonedAt(state: GameState, id: SeatId, path: Path): boolean {
	return cannibalPoisoned(state, id) || damselSeen(state, id) || state.effects.some((e) => e.kind === 'poisoned' && e.target === id && inForce(state, e, path)) || noDashiiPoisons(state, id, path) || deadMinionPoisons(state, id, path) || xaanPoisons(state, id, path);
}

const isTownsfolk = (state: GameState, id: SeatId) => getScript(state.scriptId).characters.find((c) => c.id === state.seats[id].character)?.team === 'townsfolk';

/** The nearest Townsfolk one way round the circle from a seat, dead or alive. */
function townsfolkThatWay(state: GameState, from: SeatId, dir: 1 | -1): SeatId | null {
	const o = state.order, n = o.length, at = o.indexOf(from);
	for (let k = 1; k < n; k++) {
		const id = o[(at + dir * k + n * 2) % n];
		if (isTownsfolk(state, id)) return id;
	}
	return null;
}
/** The nearest Townsfolk each way round the circle from a seat, dead or alive. */
export const nearestTownsfolk = (state: GameState, from: SeatId): SeatId[] =>
	[...new Set([townsfolkThatWay(state, from, 1), townsfolkThatWay(state, from, -1)])].filter((x) => x !== null);
/** A Minion the Vigormortis killed poisons the nearest Townsfolk on the side the Storyteller chose, worked out afresh as things change. */
function deadMinionPoisons(state: GameState, id: SeatId, path: Path): boolean {
	return isTownsfolk(state, id) && state.effects.some((e) => e.kind === 'keeps-ability' && e.role === 'vigormortis' && townsfolkThatWay(state, e.target, e.note === 'back' ? -1 : 1) === id
		&& getScript(state.scriptId).characters.find((c) => c.id === state.seats[e.target].character)?.team === 'minion' && inForce(state, e, path));
}

/** The No Dashii poisons its nearest Townsfolk each way, worked out afresh as things change. */
function noDashiiPoisons(state: GameState, id: SeatId, path: Path): boolean {
	if (!isTownsfolk(state, id)) return false;
	return state.seats.some((x) => x.character === 'no-dashii' && (x.alive || x.undead) && (path.includes(x) || !droisonedAt(state, x.id, [...path, x])) && nearestTownsfolk(state, x.id).includes(id));
}

/** A Minion the Vigormortis killed, or a dead player the Bone Collector chose, keeps their ability while dead. */
export function keepsAbility(state: GameState, id: SeatId): boolean {
	return keptAt(state, id, []);
}
/** (a drunk or poisoned Vigormortis keeps no one's ability for them, until they are well) */
function keptAt(state: GameState, id: SeatId, path: Path): boolean {
	return state.effects.some((e) => e.kind === 'keeps-ability' && e.target === id && inForce(state, e, path));
}

function drunkAt(state: GameState, id: SeatId, path: Path): boolean {
	// The Drunk and the Marionette have no ability of their own: the good one they think they have never works.
	const c = seat(state, id).character;
	return c === 'drunk' || c === 'marionette' || state.effects.some((e) => e.kind === 'drunk' && e.target === id && inForce(state, e, path));
}

function droisonedAt(state: GameState, id: SeatId, path: Path): boolean {
	if (preachedAt(state, id, path)) return true;
	// The Barista's choice is sober and healthy until dusk, whatever else.
	if (state.effects.some((e) => e.kind === 'sober' && e.target === id && inForce(state, e, path))) return false;
	return drunkAt(state, id, path) || poisonedAt(state, id, path);
}

export function isPoisoned(state: GameState, id: SeatId): boolean {
	return !isSober(state, id) && poisonedAt(state, id, []);
}

/** Made sober and healthy by the Barista. */
export function isSober(state: GameState, id: SeatId): boolean {
	// (the Beggar is always so)
	return (state.seats[id].character === 'beggar' && state.seats[id].alive) || state.effects.some((e) => e.kind === 'sober' && e.target === id && inForce(state, e));
}

/** Living players who count for the evil win and the Mayor: not Travellers. */
export function livingResidents(state: GameState): Seat[] {
	return state.seats.filter((x) => (x.alive || x.undead) && !x.traveller);
}

/** Drunk: the Drunk always; anyone else while an effect makes them so. */
export function isDrunk(state: GameState, id: SeatId): boolean {
	return !isSober(state, id) && drunkAt(state, id, []);
}

/** Alive, or the Zombuul living on after its first death (it counts as dead, but the game knows better). */
export function reallyAlive(state: GameState, id: SeatId): boolean {
	const s = seat(state, id);
	return s.alive || !!s.undead;
}

/** The character's ability works: really alive (or undead), this character, sober and healthy. */
export function abilityWorks(state: GameState, id: SeatId, character: CharacterId): boolean {
	// (the Storyteller, for a dead Plague Doctor: never drunk or poisoned, but for the Organ Grinder's own choice)
	if (seat(state, id).lent?.character === character) return !state.effects.some((e) => e.kind === 'drunk' && e.role === 'organ-grinder' && e.target === id && e.by === id);
	return (reallyAlive(state, id) || keepsAbility(state, id)) && hasAbility(state, id, character) && !offFor(state, id, character);
}

/** The kind of character a Balloonist was shown last, if it was plainly of one. */
const shownLast = (state: GameState, id: SeatId): string | undefined => { const n = state.effects.find((e) => e.kind === 'chose-last' && e.role === 'balloonist' && e.by === id)?.note; return n === 'any' ? undefined : n; };

/**
 * Must this answer be false? Under a working Vortox Townsfolk abilities give false information: to every real
 * Townsfolk, "even if they are drunk or poisoned" (official wiki, Vortox). One who only thinks they are a Townsfolk
 * (the Drunk) may be told anything. The Mathematician's count is the Storyteller's to judge.
 */
export function vortoxForces(state: GameState, to: SeatId, role: string): boolean {
	// (what the Storyteller alone judges is neither true nor false)
	if (['mathematician', 'high-priestess', 'general', 'cult-leader'].includes(role) || !vortoxWorks(state)) return false;
	// (nothing is false of the first player a Balloonist is shown)
	if (role === 'balloonist' && !shownLast(state, to)) return false;
	if (getScript(state.scriptId).characters.find((c) => c.id === role)?.team !== 'townsfolk') return false;
	return !offFor(state, to, role) || teamOf(state, seat(state, to).character) === 'townsfolk';
}

/** A working Vortox: Townsfolk must be told false things, and a day without an execution loses the game for good. */
export function vortoxWorks(state: GameState): boolean {
	return state.seats.some((x) => abilityWorks(state, x.id, 'vortox'));
}

/** Ability kinds a player wakes for that are not their own ability (the Chambermaid does not count these). */
export const NOT_ABILITY_WAKES = new Set(['reveal', 'minion-info', 'demon-info', 'new-demon', 'exorcised', 'gossip', 'moonchild', 'lunatic-info', 'traveller-info', 'sweetheart', 'told', 'xaan', 'princess', 'life', 'tea', 'shears', 'mezepheles', 'yaggababble', 'legion', 'monsta-kill', 'amnesiac-hand', 'cacklejack', 'atheist', 'riot-rise', 'lil-monsta', 'riot']);

/** Did this player wake tonight to use their own ability (drunk or not)? */
export function wokeTonight(state: GameState, id: SeatId): boolean {
	return (state.night?.done ?? []).some((step) => {
		const [kind, at] = step.split(':');
		return Number(at) === id && !NOT_ABILITY_WAKES.has(kind) && !kind.startsWith('hand-');
	});
}

/** The Innkeeper keeps this player safe tonight, and the Innkeeper still can: a drunk or poisoned Innkeeper protects no one. */
export function innkeeperProtects(state: GameState, id: SeatId): boolean {
	return state.effects.some((e) => e.kind === 'safe-tonight' && e.target === id && inForce(state, e) && (e.by === null || !isDroisoned(state, e.by)));
}

/** This player's twin or twins (the Evil Twin and the good player paired with them): whom they know by it. */
export function twinsOf(state: GameState, id: SeatId): SeatId[] {
	return state.effects.flatMap((e) => (e.kind !== 'twin' || e.by === null || !hasAbility(state, e.by, 'evil-twin') ? [] : e.by === id ? [e.target] : e.target === id ? [e.by] : []));
}

/** Is there something this player has yet to be told? (A twin pairing that has since ended is not.) */
export function hasNews(state: GameState, id: SeatId): boolean {
	return !!state.news?.some((x) => x.seat === id && (x.character || !!x.sees?.length || !!x.words?.length || x.fears !== undefined || !!x.turned || !!x.gains || (x.twin && twinsOf(state, id).length > 0)));
}

/** The change to this player's own character that they have yet to be told, if any. */
export function changeNews(state: GameState, id: SeatId) {
	return state.news?.find((x) => x.seat === id && x.character) ?? null;
}

/**
 * The side a player knows themself to be on: their own, but for those who do not know what they are (their shown
 * character's usual side), and the Goon, whose side turns without a word.
 */
export function knownSide(state: GameState, id: SeatId, shown: CharacterId): Alignment {
	const s = seat(state, id);
	if (isUnaware(s) || s.character === 'goon' || s.quiet || shown !== s.believes) return teamAlignment(charDef(getScript(state.scriptId), shown).team);
	return s.alignment;
}

/** The characters who do not know what they are: the Storyteller says what each is shown. */
export const isMisled = (c: CharacterId): boolean => c === 'drunk' || c === 'lunatic' || c === 'marionette';

/**
 * What a player who becomes the Drunk, Lunatic or Marionette may be told they are: a Townsfolk, a Demon, a good
 * character, as at setup. Those no one else holds or thinks they hold come first.
 */
export function beliefOptions(state: GameState, id: SeatId, character: CharacterId): CharacterId[] {
	const teams = character === 'drunk' ? ['townsfolk'] : character === 'lunatic' ? ['demon'] : character === 'hermit' ? [...(outsiderHere(state, 'drunk') ? ['townsfolk'] : ['demon'])] : ['townsfolk', 'outsider'];
	const taken = new Set(state.seats.filter((x) => x.id !== id).flatMap((x) => [x.character, x.believes]));
	const all = getScript(state.scriptId).characters.filter((c) => teams.includes(c.team) && !isMisled(c.id)).map((c) => c.id);
	// (a Lunatic is most often shown the Demon in play)
	const first = (c: CharacterId) => (character === 'lunatic' ? taken.has(c) : !taken.has(c));
	return [...all.filter(first), ...all.filter((c) => !first(c))];
}

/** Whom the Storyteller may name as the twin of a player who has just become the Evil Twin: any other good player. */
export function twinOptions(state: GameState, evil: SeatId): SeatId[] {
	// (an opposing player: evil ones, for whoever is good and has the ability)
	const side = state.seats[evil]?.alignment === 'good' ? 'evil' : 'good';
	return state.seats.filter((x) => x.id !== evil && x.alignment === side).map((x) => x.id);
}

/**
 * Whether a working Tea Lady keeps this player alive (both her living neighbours good): she does, she does not,
 * or it turns on how a neighbour registers (a Spy as good, a Recluse as evil), which is the Storyteller's to say.
 */
export function teaLady(state: GameState, id: SeatId): { verdict: 'protects' | 'ask' | 'no'; doubt: SeatId[] } {
	const doubt = new Set<SeatId>();
	for (const x of state.seats) {
		if (!abilityWorks(state, x.id, 'tea-lady')) continue;
		const nb = livingNeighbours(state, x.id);
		if (!nb.includes(id) || nb.length !== 2) continue;
		const sides = nb.map((n) => registrations(state, n).alignments);
		if (sides.every((a) => a.every((v) => v === 'good'))) return { verdict: 'protects', doubt: [] };
		// Both could count as good, and one need not (a Spy, a Recluse): the Storyteller says.
		if (sides.every((a) => a.includes('good'))) nb.forEach((n, i) => { if (sides[i].length > 1) doubt.add(n); });
	}
	return { verdict: doubt.size ? 'ask' : 'no', doubt: [...doubt] };
}

/** Whom the Butler must follow, if anyone (given the Butler's seat: that Butler's master, as two can be in play). */
export function butlerMaster(state: GameState, butler?: SeatId): SeatId | null {
	return state.effects.find((e) => e.kind === 'master' && e.role === 'butler' && (butler === undefined || e.by === butler))?.target ?? null;
}

/** Protected from the Demon tonight (the Monk). */
export function safeFromDemon(state: GameState, id: SeatId): boolean {
	return state.effects.some((e) => e.kind === 'safe-from-demon' && e.target === id && inForce(state, e));
}

/** The poisoned player and who poisoned them (the Storyteller's hand: by null), if any. */
export function poisonOn(state: GameState, id: SeatId): Effect | null {
	return state.effects.find((e) => e.kind === 'poisoned' && e.target === id) ?? null;
}

/** Short reminders for a seat, as the Storyteller's Grimoire shows them. */
export function reminders(state: GameState, id: SeatId): string[] {
	const out: string[] = [], me = seat(state, id), word = (c: CharacterId) => getScript(state.scriptId).characters.find((x) => x.id === c)?.name ?? c;
	if (me.character === 'alchemist' && me.gained) out.push(`has: ${word(me.gained.character)}`);
	if (me.character === 'hermit' && isUnaware(me)) out.push(`thinks: ${word(me.believes)}`);
	const given = giftWake(state, id);
	if (given && given !== me.character) out.push(`has: ${word(given)}`);
	for (const e of state.effects) {
		if (e.target !== id) continue;
		if (['safe-from-demon', 'survives-execution', 'exorcised', 'mad', 'keeps-ability', 'no-demon-kill'].includes(e.kind) && !inForce(state, e)) continue;
		if (e.kind === 'safe-from-demon') out.push('safe');
		if (e.kind === 'master') out.push('master');
		if (e.kind === 'drunk' && inForce(state, e)) out.push('drunk');
		if (e.kind === 'poisoned' && e.role !== 'poisoner' && inForce(state, e)) out.push('poisoned');
		if (e.kind === 'safe-tonight' && (e.by === null || !isDroisoned(state, e.by))) out.push('safe');
		if (e.kind === 'survives-execution') out.push('survives');
		if (e.kind === 'grandchild') out.push('grandchild');
		if (e.kind === 'exorcised') out.push('exorcised');
		if (e.kind === 'cursed') out.push('cursed');
		if (e.kind === 'mad') out.push(`mad: ${e.note}`);
		if (e.kind === 'twin') out.push('good twin');
		if (e.kind === 'amigo') out.push('amigo');
		if (e.kind === 'not-me') out.push('not changed');
		if (e.kind === 'keeps-ability') out.push('keeps ability');
		if (e.kind === 'vote-x3') out.push('votes x3');
		if (e.kind === 'vote-minus') out.push('votes -1');
		if (e.kind === 'sober') out.push('sober');
		if (e.kind === 'twice' && inForce(state, e)) out.push('acts twice');
		if (e.kind === 'preached' && inForce(state, e)) out.push('no ability');
		if (e.kind === 'host') out.push('host');
		if (e.kind === 'registers-evil' && inForce(state, e)) out.push('seems evil');
		if (e.kind === 'no-demon-kill') out.push('no Demon kill');
		if (e.kind === 'acrobat') out.push('Acrobat chose');
		if (e.kind === 'harpied') out.push(`mad: ${state.seats[Number(e.note)]?.name} is evil`);
		if (e.kind === 'demon-must') out.push('the Demon must choose');
		if (e.kind === 'feared') out.push('feared');
		if (e.kind === 'bounty') out.push('bounty');
		if (e.kind === 'pixie') out.push('Pixie learned');
		if (e.kind === 'xaan-night') out.push('Townsfolk poisoned');
	}
	const own = state.seats[id];
	if (own.lent) out.push(`yours: ${own.lent.character}`);
	if (own.gained && own.character !== 'alchemist') out.push(`also: ${own.gained.character}`);
	if (state.turning?.some((x) => x.seat === id && !state.spent.includes(`${x.by}:mezepheles`))) out.push('turns evil');
	if (state.redHerring === id) out.push('red herring');
	if (state.spent.includes(`${id}:slayer`)) out.push('shot used');
	if (state.spent.includes(`${id}:virgin`)) out.push('Virgin spent');
	return [...new Set(out)];
}

export function isDroisoned(state: GameState, id: SeatId): boolean {
	return isDrunk(state, id) || isPoisoned(state, id) || isPreached(state, id);
}

/**
 * The Goon: the first player each night to choose them with their ability is drunk until dusk, and the Goon takes
 * that player's alignment (even if the chooser was already drunk or poisoned). The events if `by` choosing `target`
 * now is that catch, else none (not the Goon, not working, themself, or the Goon already caught someone tonight).
 */
export function goonCatchEvents(state: GameState, by: SeatId, target: SeatId): GameEvent[] {
	if (!abilityWorks(state, target, 'goon') || target === by) return [];
	if (state.effects.some((e) => e.kind === 'drunk' && e.role === 'goon')) return []; // already caught someone tonight
	const events: GameEvent[] = [{ type: 'effect-added', effect: { kind: 'drunk', target: by, by: target, role: 'goon', until: 'dusk' } }];
	const al = state.seats[by].alignment;
	// (the official jinx: the Boffin's Demon is not turned good by it)
	if (state.seats[target].alignment !== al && giftWake(state, target) !== 'goon' && !(al === 'good' && staysEvil(state, target))) events.push({ type: 'alignment-changed', seat: target, alignment: al, quiet: true });
	return events;
}

/** Roles that choose players inside their information step, and read from the answer whom they chose. */
const TELL_PICKERS = ['amnesiac', 'village-idiot', 'fortune-teller', 'chambermaid', 'seamstress', 'dreamer', 'ravenkeeper'];

/** The players an information role chooses with its ability, read from the answer: the Fortune Teller, Chambermaid, Seamstress, Dreamer and Ravenkeeper. */
export function tellChoices(role: string, info: Info): SeatId[] {
	switch (role) {
		case 'fortune-teller': return info.kind === 'fortune' ? [...info.players] : [];
		case 'chambermaid': return info.kind === 'woke' ? [...info.players] : [];
		case 'seamstress': return info.kind === 'same' ? [...info.players] : [];
		case 'dreamer': return info.kind === 'dream' ? [info.player] : [];
		case 'ravenkeeper': return info.kind === 'reveal' ? [info.player] : [];
		case 'village-idiot': return info.kind === 'side' ? [info.player] : [];
		case 'amnesiac': return info.kind === 'riddle' ? [...info.players] : [];
	}
	return [];
}

/** The game as it stands once this information role has chosen these players, the Goon's catch (if any) included. */
export function afterGoon(state: GameState, role: string, to: SeatId, chosen: SeatId[]): GameState {
	if (state.phase.kind !== 'night' || !TELL_PICKERS.includes(role)) return state;
	let s = state;
	for (const t of chosen) for (const e of goonCatchEvents(s, to, t)) s = reduce(s, e);
	return s;
}

/** The seat really is `character`, and that ability is working right now. */
export function hasWorkingAbility(state: GameState, id: SeatId, character: CharacterId): boolean {
	const s = seat(state, id);
	return s.alive && hasAbility(state, id, character) && !offFor(state, id, character);
}

export function teamOf(state: GameState, character: CharacterId) {
	return charDef(getScript(state.scriptId), character).team;
}

export function living(state: GameState): Seat[] {
	return state.seats.filter((s) => s.alive);
}

/** Is this player the Demon: by their character, or minding Lil' Monsta? */
export const isDemon = (state: GameState, id: SeatId): boolean => teamOf(state, state.seats[id].character) === 'demon' || state.monsta?.seat === id;
/** Is there a Legion with their ability (they may be poisoned, not all of them)? */
export const legionWorks = (state: GameState): boolean => state.seats.some((x) => abilityWorks(state, x.id, 'legion'));
/** Has the riot begun: the third day, with a Riot alive? */
export const rioting = (state: GameState): boolean => !!state.day?.riot && !state.day.riot.over && state.phase.kind === 'day' && state.seats.some((x) => x.alive && x.character === 'riot');
/** Under Riot, who has to nominate now: whoever was nominated last. Nobody yet: anybody may. */
export const rioter = (state: GameState): SeatId | null => (rioting(state) ? state.day!.nominations.at(-1)?.nominee ?? null : null);
/** The night deaths of a Demon who chooses nobody: the Storyteller's. By the character, and on whose behalf. */
export const NIGHT_HANDS: ReadonlySet<CharacterId> = new Set(['legion', 'monsta-kill', 'atheist']);
/** Those whose ability the Riot wakes by choosing them, since it does not kill by night (the official jinxes). */
export const RIOT_STIRS: readonly CharacterId[] = ['banshee', 'farmer', 'ravenkeeper', 'sage'];
/** Whom Riot or the Leviathan may choose tonight: the good and living, and nobody chosen before. */
export const mayStir = (s: GameState): SeatId[] => s.seats.filter((x) => x.alive && !x.traveller && x.alignment === 'good' && !s.riotChose?.includes(x.id)).map((x) => x.id);
/** May the Storyteller be put up for execution: is the Atheist on the script? */
export const mayTryStoryteller = (state: GameState): boolean => getScript(state.scriptId).characters.some((c) => c.id === 'atheist');
/** Nobody is made one of these in the middle of a game: they are the whole table's setup. */
export const NEVER_MADE: ReadonlySet<CharacterId> = new Set(['lil-monsta']);
/** The Minions who may mind Lil' Monsta. */
export const minders = (state: GameState): SeatId[] => state.order.filter((id) => state.seats[id].alive && state.seats[id].character !== 'marionette' && teamOf(state, state.seats[id].character) === 'minion');

/** Demons still in the game (a Zombuul that seems dead is one). */
export function livingDemons(state: GameState): Seat[] {
	return state.seats.filter((s) => (s.alive || s.undead) && isDemon(state, s.id));
}

export interface Registration {
	characters: CharacterId[];
	alignments: Alignment[];
}

/**
 * Everything this seat may register as to someone else's ability.
 * Assumption (see docs): Spy and Recluse keep registering while dead, but not
 * while droisoned.
 */
export function registrations(state: GameState, id: SeatId): Registration {
	const s = seat(state, id);
	const script = getScript(state.scriptId);
	const characters = [s.character];
	const alignments: Alignment[] = [s.alignment];
	const working = !isDroisoned(state, id);
	// Whoever minds Lil' Monsta is the Demon as well; Legion is a Minion as well.
	if (state.monsta?.seat === id) characters.push('lil-monsta');
	if (working && s.character === 'spy') {
		alignments.push('good');
		for (const c of [...charactersOfTeam(script, 'townsfolk'), ...charactersOfTeam(script, 'outsider')]) {
			characters.push(c.id);
		}
	}
	if ((working && hasAbility(state, id, 'recluse')) || (state.gift === 'recluse' && giftOf(state, id) === 'recluse')) {
		alignments.push('evil');
		for (const c of [...charactersOfTeam(script, 'minion'), ...charactersOfTeam(script, 'demon')]) {
			characters.push(c.id);
		}
	}
	// The Lycanthrope's one good player registers as evil, and as nothing else.
	if (state.effects.some((e) => e.kind === 'registers-evil' && e.target === id && inForce(state, e))) return { characters, alignments: ['evil'] };
	return { characters, alignments };
}

export function canRegisterAs(state: GameState, id: SeatId, character: CharacterId): boolean {
	return registrations(state, id).characters.includes(character);
}

export function canRegisterAsTeam(state: GameState, id: SeatId, team: string): boolean {
	if (team === 'minion' && state.seats[id].character === 'legion' && !isDroisoned(state, id)) return true;
	return registrations(state, id).characters.some((c) => teamOf(state, c) === team);
}

export function mustRegisterAsTeam(state: GameState, id: SeatId, team: string): boolean {
	// (both at once, and always: the Demon who is a Minion too)
	if ((team === 'demon' || team === 'minion') && (state.monsta?.seat === id || (state.seats[id].character === 'legion' && !isDroisoned(state, id)))) return team === 'demon' || state.seats[id].character === 'legion' || teamOf(state, state.seats[id].character) === 'minion';
	return registrations(state, id).characters.every((c) => teamOf(state, c) === team);
}

/** The players in circle order, starting just clockwise of `id` (excluding them). */
export function clockwiseFrom(state: GameState, id: SeatId): SeatId[] {
	const o = state.order;
	const at = o.indexOf(id);
	return Array.from({ length: o.length - 1 }, (_, k) => o[(at + 1 + k) % o.length]);
}

/** Nearest living player each way round the circle, skipping the dead. */
export function livingNeighbours(state: GameState, id: SeatId): SeatId[] {
	const o = state.order;
	const n = o.length;
	const at = o.indexOf(id);
	const found: SeatId[] = [];
	for (const dir of [-1, 1]) {
		for (let k = 1; k < n; k++) {
			const other = o[(((at + dir * k) % n) + n) % n];
			if (state.seats[other].alive) {
				if (!found.includes(other)) found.push(other);
				break;
			}
		}
	}
	return found.filter((x) => x !== id);
}

/**
 * Every value `count` can take over all allowed alignment registrations of
 * the given seats. Only Spy and Recluse are ambiguous, so this stays tiny.
 */
function possibleCounts(
	state: GameState,
	seats: SeatId[],
	count: (align: (id: SeatId) => Alignment) => number
): number[] {
	const options = seats.map((id) => registrations(state, id).alignments);
	const results = new Set<number>();
	const pick: Alignment[] = [];
	const walk = (i: number) => {
		if (i === seats.length) {
			results.add(count((id) => pick[seats.indexOf(id)]));
			return;
		}
		for (const a of new Set(options[i])) {
			pick[i] = a;
			walk(i + 1);
		}
	};
	walk(0);
	return [...results].sort((a, b) => a - b);
}

/**
 * The Chef's possible numbers. A Spy or Recluse may register differently for
 * each pair they are part of (the rules' own example: a Recluse between the
 * Imp and the Poisoner can make the Chef learn 1), so each pair is counted on
 * its own: every number from the pairs that must be evil to those that might.
 */
export function chefNumbers(state: GameState): number[] {
	const o = state.order;
	const n = o.length;
	const may = (id: SeatId) => registrations(state, id).alignments.includes('evil');
	const must = (id: SeatId) => registrations(state, id).alignments.every((a) => a === 'evil');
	let lo = 0;
	let hi = 0;
	for (let i = 0; i < n; i++) {
		const a = o[i], b = o[(i + 1) % n];
		if (must(a) && must(b)) lo++;
		if (may(a) && may(b)) hi++;
	}
	return Array.from({ length: hi - lo + 1 }, (_, k) => lo + k);
}

export function empathNumbers(state: GameState, empath: SeatId): number[] {
	const nbrs = livingNeighbours(state, empath);
	return possibleCounts(state, nbrs, (align) => nbrs.filter((x) => align(x) === 'evil').length);
}

/** The Fortune Teller's possible truthful answers for two chosen players. */
export function fortuneAnswers(state: GameState, players: SeatId[]): boolean[] {
	const yesPossible = players.some((p) => canRegisterAsTeam(state, p, 'demon') || state.redHerring === p);
	const yesForced = players.some((p) => mustRegisterAsTeam(state, p, 'demon') || state.redHerring === p);
	const out: boolean[] = [];
	if (yesPossible) out.push(true);
	if (!yesForced) out.push(false);
	return out;
}

/** Can "no Outsiders are in play" be true, with everyone registering some way? */
export function librarianNoneIsTrue(state: GameState): boolean {
	return state.seats.every((s) => !mustRegisterAsTeam(state, s.id, 'outsider'));
}

/** Which team a pair-showing role is about. */
export const PAIR_ROLE_TEAM: Record<string, 'townsfolk' | 'outsider' | 'minion'> = {
	washerwoman: 'townsfolk',
	librarian: 'outsider',
	investigator: 'minion'
};

export interface InfoVerdict {
	/** Shaped correctly for this role (right kind, real seats, right team). Always enforced. */
	wellFormed: boolean;
	/** Would be true information for a sober, healthy player. */
	truthful: boolean;
	reason: string;
}

/**
 * Judge a piece of information for `role`, given to seat `to`.
 * `role` is the ability being used (for the Drunk, the one they believe in).
 */
export function judgeInfo(state: GameState, to: SeatId, role: CharacterId, info: Info): InfoVerdict {
	// (the Barista's choice gets true information, whatever might make it false: a Recluse or a Spy who registers as something else, the red herring, the Lycanthrope's good player)
	if (state.effects.some((e) => e.kind === 'sober' && e.target === to && e.role === 'barista' && inForce(state, e))) state = plainly(state);
	return judged(state, to, role, info);
}
/** The same table, everybody registering as who they are. */
const plainly = (state: GameState): GameState => ({
	...state, redHerring: null, gift: state.gift === 'recluse' ? undefined : state.gift,
	effects: [...state.effects.filter((e) => e.kind !== 'registers-evil'), ...state.seats.filter((x) => x.character === 'spy' || hasAbility(state, x.id, 'recluse')).map((x) => ({ kind: 'drunk' as const, target: x.id, by: null, role: 'barista', until: 'dusk' as const }))]
});
function judged(state: GameState, to: SeatId, role: CharacterId, info: Info): InfoVerdict {
	const bad = (reason: string): InfoVerdict => ({ wellFormed: false, truthful: false, reason });
	if (role === 'word' || info.kind === 'secret') return role !== 'word' || info.kind !== 'secret' ? bad('They are to be given their word or phrase.') : !/[\p{L}\p{N}]/u.test(info.text) || info.text.length > 60 ? bad('Give them a word or a short phrase.') : { wellFormed: true, truthful: true, reason: 'true' };
	const verdict = (truthful: boolean, why: string): InfoVerdict => ({
		wellFormed: true,
		truthful,
		reason: truthful ? 'true' : why
	});
	const validSeat = (id: SeatId) => Number.isInteger(id) && id >= 0 && id < state.seats.length;
	const script = getScript(state.scriptId);
	const name = (id: SeatId) => state.seats[id].name;

	switch (role) {
		case 'washerwoman':
		case 'librarian':
		case 'investigator': {
			const team = PAIR_ROLE_TEAM[role];
			if (info.kind === 'none') {
				if (role !== 'librarian') return bad('Only the Librarian can be told there are none in play.');
				return verdict(librarianNoneIsTrue(state), 'There is an Outsider in play.');
			}
			if (info.kind !== 'pair') return bad(`The ${role} is shown two players and a character.`);
			const [a, b] = info.players;
			if (!validSeat(a) || !validSeat(b) || a === b) return bad('Choose two different players.');
			if (a === to || b === to) return bad('Do not show the player themselves.');
			const def = script.characters.find((c) => c.id === info.character);
			// (Legion is a Minion too: shown as the Legion)
			if (!def || (def.team !== team && !(role === 'investigator' && def.id === 'legion'))) return bad(`The character shown must be a ${team}.`);
			const ok = canRegisterAs(state, a, info.character) || canRegisterAs(state, b, info.character);
			return verdict(ok, `Neither ${name(a)} nor ${name(b)} can register as the ${def.name}.`);
		}
		case 'chef': {
			if (info.kind !== 'number') return bad('The Chef learns a number.');
			const ok = chefNumbers(state).includes(info.value);
			return verdict(ok, `The true count is ${chefNumbers(state).join(' or ')}.`);
		}
		case 'empath': {
			if (info.kind !== 'number' || info.value < 0 || info.value > 2) return bad('The Empath learns 0, 1 or 2.');
			const nums = empathNumbers(state, to);
			return verdict(nums.includes(info.value), `The true count is ${nums.join(' or ')}.`);
		}
		case 'fortune-teller': {
			if (info.kind !== 'fortune') return bad('The Fortune Teller chooses two players and learns yes or no.');
			const [a, b] = info.players;
			if (!validSeat(a) || !validSeat(b) || a === b) return bad('The Fortune Teller chooses two different players.');
			const answers = fortuneAnswers(state, info.players);
			return verdict(answers.includes(info.yes), `The true answer is ${answers.map((x) => (x ? 'yes' : 'no')).join(' or ')}.`);
		}
		case 'undertaker': {
			if (info.kind !== 'character') return bad('The Undertaker learns a character.');
			const ex = state.lastExecution;
			if (!ex) return bad('Nobody has died by execution.');
			// (two executions in a day, by the Butcher: either)
			const ok = canRegisterAs(state, ex.seat, info.character) || (ex.also !== undefined && canRegisterAs(state, ex.also, info.character));
			return verdict(ok, `${name(ex.seat)} cannot register as that character.`);
		}
		case 'ravenkeeper': {
			if (info.kind !== 'reveal' || !validSeat(info.player)) return bad('The Ravenkeeper chooses a player and learns their character.');
			const ok = canRegisterAs(state, info.player, info.character);
			return verdict(ok, `${name(info.player)} cannot register as that character.`);
		}
		case 'grandmother': {
			if (info.kind !== 'reveal' || !validSeat(info.player)) return bad('The Grandmother learns a good player and their character.');
			if (info.player === to) return bad('The grandchild is someone else.');
			const def = script.characters.find((c) => c.id === info.character);
			if (!def || (def.team !== 'townsfolk' && def.team !== 'outsider')) return bad('The grandchild is a Townsfolk or Outsider.');
			const ok = canRegisterAs(state, info.player, info.character) && registrations(state, info.player).alignments.includes('good');
			return verdict(ok, `${name(info.player)} is not a good ${def.name}.`);
		}
		case 'clockmaker': {
			if (info.kind !== 'number') return bad('The Clockmaker learns a number.');
			const n = state.order.length;
			const dist = (a: SeatId, b: SeatId) => { const d = Math.abs(state.order.indexOf(a) - state.order.indexOf(b)); return Math.min(d, n - d); };
			const ok = new Set<number>();
			// (the official jinx: the Summoner counts as the Demon)
			for (const d of state.seats.filter((x) => x.character === 'summoner' || x.gained?.character === 'summoner' || canRegisterAsTeam(state, x.id, 'demon'))) {
				const may = state.seats.filter((m) => m.id !== d.id && m.character !== 'summoner' && canRegisterAsTeam(state, m.id, 'minion')).map((m) => dist(d.id, m.id));
				const must = state.seats.filter((m) => m.id !== d.id && m.character !== 'summoner' && mustRegisterAsTeam(state, m.id, 'minion')).map((m) => dist(d.id, m.id));
				if (!may.length) continue;
				const hi = must.length ? Math.min(...must) : Math.max(...may);
				// Only a distance some such player really sits at: nothing in between.
				for (const v of may) if (v <= hi) ok.add(v);
			}
			return verdict(ok.has(info.value), `The true count is ${[...ok].join(' or ')}.`);
		}
		case 'dreamer': {
			if (info.kind !== 'dream' || !validSeat(info.player)) return bad('The Dreamer chooses a player and learns two characters.');
			if (info.player === to) return bad('The Dreamer chooses another player.');
			if (state.seats[info.player].traveller) return bad('The Dreamer cannot choose a Traveller.');
			const [a, b] = info.characters.map((c) => script.characters.find((d) => d.id === c));
			if (!a || !b || teamAlignment(a.team) === teamAlignment(b.team)) return bad('Show one good character and one evil character.');
			const ok = canRegisterAs(state, info.player, a.id) || canRegisterAs(state, info.player, b.id);
			return verdict(ok, `${name(info.player)} is neither.`);
		}
		case 'mathematician':
			if (info.kind !== 'number' || info.value < 0 || info.value > state.seats.length) return bad('The Mathematician learns a number.');
			// How many abilities went wrong is the Storyteller's to judge.
			return verdict(true, '');
		case 'flowergirl':
		case 'town-crier': {
			if (info.kind !== 'yesno') return bad('Yes or no.');
			const who = role === 'flowergirl' ? state.night?.dayVoters ?? [] : state.night?.dayNominators ?? [];
			const team = role === 'flowergirl' ? 'demon' : 'minion';
			const may = who.some((x) => canRegisterAsTeam(state, x, team));
			const must = who.some((x) => mustRegisterAsTeam(state, x, team));
			return verdict(info.yes ? may : !must, `The true answer is ${may && !must ? 'yes or no' : may ? 'yes' : 'no'}.`);
		}
		case 'oracle': {
			if (info.kind !== 'number') return bad('The Oracle learns a number.');
			const dead = state.seats.filter((x) => !x.alive);
			const lo = dead.filter((x) => registrations(state, x.id).alignments.every((a) => a === 'evil')).length;
			const hi = dead.filter((x) => registrations(state, x.id).alignments.includes('evil')).length;
			return verdict(info.value >= lo && info.value <= hi, `The true count is ${lo === hi ? lo : `${lo} to ${hi}`}.`);
		}
		case 'seamstress': {
			if (info.kind !== 'same') return bad('The Seamstress chooses two players and learns if they are on the same team.');
			const [a, b] = info.players;
			if (!validSeat(a) || !validSeat(b) || a === b) return bad('Choose two different players.');
			if (a === to || b === to) return bad('The Seamstress chooses two other players.');
			const A = registrations(state, a).alignments, B = registrations(state, b).alignments;
			const same = A.some((x) => B.includes(x)), differ = A.some((x) => B.some((y) => y !== x));
			return verdict(info.yes ? same : differ, `They are ${info.yes ? 'not' : ''} on the same team.`);
		}
		case 'juggler': {
			if (info.kind !== 'number') return bad('The Juggler learns a number.');
			const guesses = state.effects.filter((e) => e.kind === 'juggled' && e.by === to);
			const may = guesses.filter((g) => canRegisterAs(state, g.target, g.note ?? '')).length;
			const must = guesses.filter((g) => registrations(state, g.target).characters.every((c) => c === g.note)).length;
			return verdict(info.value >= must && info.value <= may, `The true count is ${must === may ? must : `${must} to ${may}`}.`);
		}
		case 'noble': {
			if (info.kind !== 'trio') return bad('The Noble learns three players.');
			const p = info.players;
			if (p.length !== 3 || !p.every(validSeat) || new Set(p).size !== 3) return bad('Show three different players.');
			if (p.includes(to)) return bad('Do not show the player themselves.');
			// Exactly one evil, as some way of registering has it (the Spy may pass as good, the Recluse as evil).
			const may = p.filter((x) => registrations(state, x).alignments.includes('evil')).length;
			const must = p.filter((x) => registrations(state, x).alignments.every((a) => a === 'evil')).length;
			return verdict(must <= 1 && may >= 1, must > 1 ? 'More than one of them is evil.' : 'None of them is evil.');
		}
		case 'steward': {
			if (info.kind !== 'seen' || !validSeat(info.player)) return bad('The Steward learns one player.');
			if (info.player === to) return bad('Do not show the player themselves.');
			return verdict(registrations(state, info.player).alignments.includes('good'), `${name(info.player)} is evil.`);
		}
		case 'choirboy': {
			if (info.kind !== 'seen' || !validSeat(info.player)) return bad('The Choirboy learns one player.');
			// The Demon that killed the King, not another (or one who may register as it).
			const killers = Object.entries(state.night?.demonKillers ?? {}).filter(([v]) => hasAbility(state, Number(v), 'king')).map(([, k]) => k).filter((k) => teamOf(state, state.seats[k].character) === 'demon');
			const p = info.player;
			return verdict(canRegisterAsTeam(state, p, 'demon') && (!killers.length || killers.includes(p) || teamOf(state, state.seats[p].character) !== 'demon'), `${name(p)} is not the Demon that killed the King.`);
		}
		case 'high-priestess':
		case 'balloonist': {
			if (info.kind !== 'seen' || !validSeat(info.player)) return bad('They are shown one player.');
			if (info.player === to) return bad('Do not show the player themselves.');
			const last = shownLast(state, to), kinds = new Set(registrations(state, info.player).characters.map((x) => teamOf(state, x)));
			return verdict(!last || [...kinds].some((k) => k !== last), 'They are shown a character of another kind than the last time.');
		}
		case 'amnesiac': {
			const rule = riddleOf(state, to)?.rule;
			if (!rule || info.kind !== 'riddle') return bad('The Amnesiac is told what their ability says.');
			if (info.players.length !== ruleChooses(rule) || new Set(info.players).size !== info.players.length || !info.players.every(validSeat)) return bad('Not the players this ability takes.');
			const all = outcomes(state, rule, to, info.players), it = all.find((o) => o.text === info.text);
			if (!it) return bad('Their ability does not say such a thing.');
			return verdict(it.truthful, `Their ability says: ${all.filter((o) => o.truthful).map((o) => o.text).join(' or ')}.`);
		}
		case 'general':
			// (which it is, is the Storyteller's to think)
			return info.kind === 'winning' ? verdict(true, '') : bad('The General learns who is winning.');
		case 'king': {
			if (info.kind !== 'character' || !script.characters.some((c) => c.id === info.character)) return bad('The King learns a character.');
			return verdict(state.seats.some((x) => x.alive && canRegisterAs(state, x.id, info.character)), 'No living player is that character.');
		}
		case 'pixie': {
			if (info.kind !== 'character' || script.characters.find((c) => c.id === info.character)?.team !== 'townsfolk') return bad('The Pixie learns a Townsfolk.');
			return verdict(state.seats.some((x) => x.id !== to && canRegisterAs(state, x.id, info.character)), 'No player is that character.');
		}
		case 'bounty-hunter': {
			if (info.kind !== 'seen' || !validSeat(info.player) || info.player === to) return bad('The Bounty Hunter learns one other player.');
			if (bounties(state, to).includes(info.player)) return bad(`They have been shown ${name(info.player)} already.`);
			return verdict(registrations(state, info.player).alignments.includes('evil'), `${name(info.player)} is good.`);
		}
		case 'cult-leader': {
			if (info.kind !== 'side' || info.player !== to) return bad('The Cult Leader learns which side they are on now.');
			const side = info.good ? 'good' : 'evil', from = livingNeighbours(state, to);
			// (not information, but what they are: it is so, or they are not told it. Drunk, poisoned or alone, nothing changes)
			if (!abilityWorks(state, to, 'cult-leader') || giftWake(state, to) === 'cult-leader' || !from.length) return side === state.seats[to].alignment ? { wellFormed: true, truthful: true, reason: '' } : bad(`Nothing changes tonight: they are still ${state.seats[to].alignment}.`);
			return from.some((x) => registrations(state, x).alignments.includes(side)) ? { wellFormed: true, truthful: true, reason: '' } : bad(`Neither living neighbour is ${side}.`);
		}
		case 'village-idiot': {
			if (info.kind !== 'side' || !validSeat(info.player)) return bad('The Village Idiot chooses a player and learns good or evil.');
			return verdict(registrations(state, info.player).alignments.includes(info.good ? 'good' : 'evil'), `${name(info.player)} is ${info.good ? 'evil' : 'good'}.`);
		}
		case 'shugenja': {
			if (info.kind !== 'way') return bad('The Shugenja learns a direction.');
			const round = clockwiseFrom(state, to).filter((x) => x !== to), n = round.length + 1;
			const steps = (clock: boolean, sure: boolean) => Math.min(n, ...round.flatMap((x, i) => { const a = registrations(state, x).alignments; return (sure ? a.every((q) => q === 'evil') : a.includes('evil')) ? [clock ? i + 1 : n - i - 1] : []; }));
			// (as near either way: the Storyteller says which)
			return verdict(steps(info.clockwise, false) <= steps(!info.clockwise, true), `The nearest is ${info.clockwise ? 'anticlockwise' : 'clockwise'}.`);
		}
		case 'knight': {
			if (info.kind !== 'players') return bad('The Knight learns two players.');
			const [a, b] = info.players;
			if (!validSeat(a) || !validSeat(b) || a === b) return bad('Show two different players.');
			if (a === to || b === to) return bad('Do not show the player themselves.');
			return verdict(!mustRegisterAsTeam(state, a, 'demon') && !mustRegisterAsTeam(state, b, 'demon'), 'One of them is the Demon.');
		}
		case 'sage': {
			if (info.kind !== 'players') return bad('The Sage learns two players.');
			const [a, b] = info.players;
			if (!validSeat(a) || !validSeat(b) || a === b) return bad('Show two different players.');
			// "It is 1 of 2 players": the Demon that killed them, not another (or a Recluse registering as the Demon).
			const killer = state.night?.demonKillers?.[to];
			const known = killer !== undefined && isDemon(state, killer);
			const counts = (p: SeatId) => canRegisterAsTeam(state, p, 'demon') && (!known || p === killer || teamOf(state, state.seats[p].character) !== 'demon');
			return verdict(counts(a) || counts(b), known ? 'Neither is the Demon that killed them.' : 'Neither is the Demon.');
		}
		case 'chambermaid': {
			if (info.kind !== 'woke') return bad('The Chambermaid chooses two players and learns how many woke.');
			const [a, b] = info.players;
			if (!validSeat(a) || !validSeat(b) || a === b) return bad('Choose two different players.');
			if (a === to || b === to) return bad('The Chambermaid cannot choose themself.');
			if (!state.seats[a].alive || !state.seats[b].alive) return bad('The Chambermaid chooses living players.');
			if (info.value < 0 || info.value > 2) return bad('The Chambermaid learns 0, 1 or 2.');
			const n = [a, b].filter((p) => wokeTonight(state, p)).length;
			return verdict(n === info.value, `${n} of them woke tonight to use their ability.`);
		}
		case 'godfather-info':
		case 'godfather': {
			if (info.kind !== 'characters') return bad('The Godfather learns which Outsiders are in play.');
			const outsiders = script.characters.filter((c) => c.team === 'outsider').map((c) => c.id);
			if (info.characters.some((c) => !outsiders.includes(c))) return bad('Only Outsiders are shown.');
			// Every Outsider that must be one is shown; every one shown is something a player might register as.
			const must = state.seats.filter((x) => mustRegisterAsTeam(state, x.id, 'outsider')).map((x) => x.character);
			const may = (c: CharacterId) => state.seats.some((x) => canRegisterAs(state, x.id, c));
			const ok = must.every((c) => info.characters.includes(c)) && info.characters.every(may);
			return verdict(ok, 'Those are not the Outsiders in play.');
		}
		default:
			return bad(`The ${role} is not given information.`);
	}
}

/**
 * The order hands are counted in: clockwise round the circle from the player after the nominee, the nominee
 * last. Every seat is listed, dead or alive; whether each may vote is for the caller (see canVote).
 */
export function voteOrder(state: GameState, nominee: SeatId): SeatId[] {
	// (the Storyteller on trial has no hand to raise)
	return nominee === STORYTELLER ? [...state.order] : [...clockwiseFrom(state, nominee), nominee];
}

export function canVote(state: GameState, id: SeatId): boolean {
	const s = seat(state, id);
	// The Voudon: only the Voudon and the dead vote, and the dead need no vote token.
	if (voudonVoting(state)) return !s.alive || s.character === 'voudon';
	// (the living Beggar has only the tokens the dead give them)
	if (s.character === 'beggar') return !!s.tokens || (!s.alive && s.ghostVote);
	return s.alive || s.ghostVote || banshee(state, id);
}

/** A working Voudon changes who votes on an execution, what it costs, and how many votes are needed. */
export function voudonVoting(state: GameState): boolean {
	return state.seats.some((x) => abilityWorks(state, x.id, 'voudon'));
}

/** Votes an execution needs today: half the living, rounded up; with a working Voudon, any vote at all. */
export function votesNeeded(state: GameState): number {
	return voudonVoting(state) ? 1 : Math.ceil(living(state).length / 2);
}

/** Characters this seat can truthfully be shown as (Undertaker, Ravenkeeper). */
export function truthfulCharacters(state: GameState, id: SeatId): CharacterId[] {
	return [...new Set(registrations(state, id).characters)];
}
