/**
 * night.ts - the wake order.
 *
 * The queue is never stored. It is worked out from the state each time it
 * is asked for, so it always reflects what has happened so far tonight: an
 * Empath the Imp killed drops out, a Ravenkeeper the Imp killed drops in.
 * Steps already resolved stay listed as done.
 *
 * Players wake as the character they BELIEVE they are, so the Drunk wakes as
 * their pretend Townsfolk and the Storyteller plays along.
 */
import type { Effect, GameState, SeatId } from './types.ts';
import { charDef, evilLearnEachOther, getScript } from './script.ts';
import { offFor, riddleOf, riddleWakes, hasAbility, hasWorkingAbility, inForce, keepsAbility, isPreached, isDroisoned, minders, magicians, poppies, teamOf, RIOT_STIRS, mayStir, UNBREWED, giftWake, isUnaware, thinksDemon, SUMMON_NIGHT, kazaliMinions, summonsByHand, borrows, bounties, changeNews, hasNews, hostOf, secretOf } from './rules.ts';
import { firstNightOrder, otherNightOrder } from './scripts/night-order.ts';

export type StepKind = string; // a character id, or one of the specials below

/**
 * First night: a player who would not otherwise wake is woken just to see
 * their character. Everyone who does wake sees it as part of their own turn.
 * These extra wakes come at the END of the night, after the Spy, so the real
 * night order is untouched.
 */
export const REVEAL = 'reveal';
/** After every first-night ability (the Spy is 27). */
const REVEAL_ORDER = 999;
/** The official sheet's places for the evil team's first-night info, and for a new Demon being told. */
const MINION_INFO_ORDER = firstNightOrder('minion-info')!;
const DEMON_INFO_ORDER = firstNightOrder('demon-info')!;
/** Made by day (the Scarlet Woman's place on the sheet): told before the Demon wakes. Made tonight: just after the last Demon on the sheet (the Imp's starpass, the Fang Gu's jump, the Snake Charmer). */
const NEW_DEMON_BY_DAY = otherNightOrder('scarlet-woman')!;
const NEW_DEMON_TONIGHT = otherNightOrder('kazali')! + 0.5;
export const MINION_INFO = 'minion-info';
export const DEMON_INFO = 'demon-info';
export const NEW_DEMON = 'new-demon';
/** The Godfather's first night: learning the Outsiders in play. */
export const GODFATHER_INFO = 'godfather-info';
/** A Demon the Exorcist chose, told who the Exorcist is (they then do not act tonight). */
export const EXORCISED = 'exorcised';
/** The Lunatic's first night: shown pretend Minions and bluffs, as if they were the Demon. */
export const LUNATIC_INFO = 'lunatic-info';
/** The Lunatic each other night: chooses as the Demon they think they are (to no effect). */
export const LUNATIC = 'lunatic';
/** An evil Traveller, woken to learn the Demon. */
export const TRAVELLER_INFO = 'traveller-info';
/** The first night's wakes where the evil team (or the Lunatic, who thinks they are of it) learn who is who, in their order. */
const EVIL_TEAM_STEPS = [MINION_INFO, 'lunatic-info', DEMON_INFO];
/** A wake only to tell a player their news (a changed character, a new twin), when no other wake of theirs is still to come tonight. */
export const TOLD = 'told';
/** Steps the player named in them is not woken for: the Storyteller acts, or (the Barber) the Demon wakes. */
const NOT_WOKEN = new Set(['gossip', 'moonchild', 'sweetheart', 'barber', 'xaan', 'princess', 'mezepheles', 'yaggababble', 'legion', 'monsta-kill', 'atheist', 'riot-rise', 'amnesiac-hand', 'cacklejack']);
/** The Mezepheles is told their word, the Yaggababble their phrase. */
export const WORD = 'word';
/** One the Al-Hadikhia chose: do they live, or die? */
export const LIFE = 'life';
/** Before a kind of step: the Storyteller uses that ability themself, for a dead Plague Doctor (nobody wakes). */
export const HAND = 'hand-';
/** The Kazali makes a Minion of somebody, once for each there is to be (`cast-1`, `cast-2`...). */
export const CAST = 'cast';
/** The Hatter is dead: a Minion or the Demon may become another. */
export const TEA = 'tea';
/** The Barber is dead: the Demon may have two players swap characters. */
export const SHEARS = 'shears';
/** The Summoner's first night: three bluffs. */
export const SUMMONER_INFO = 'summoner-info';
/** The ability a step is of, whoever uses it. */
/** The character a step belongs to, where the step has a name of its own. */
export const characterOf = (kind: StepKind): StepKind => (kind === 'monsta-kill' ? 'lil-monsta' : kind === 'riot-rise' ? 'riot' : kind === 'amnesiac-hand' ? 'amnesiac' : kind);
export const byHand = (kind: StepKind): StepKind => (kind.startsWith(HAND) ? kind.slice(HAND.length) : kind.startsWith(CAST + '-') ? CAST : kind);
const HAS_SECRET = new Set(['mezepheles', 'yaggababble']);
/** Is the player of this step woken, and so told whatever news they have? */
export const wakesPlayer = (kind: StepKind): boolean => !NOT_WOKEN.has(kind) && !kind.startsWith(HAND);
/** The place news from before tonight is given: at the start. */
const TOLD_AT_DUSK = 0.6;
/** `spent` mark of a Sweetheart who was drunk or poisoned when they died: they never make anyone drunk. */
export const SWEETHEART_WASTED = 'sweetheart-wasted';

export interface NightStep {
	id: string;
	kind: StepKind;
	seat: SeatId | null;
	order: number;
	done: boolean;
}

/** What sort of command resolves a step. */
export type StepAction = 'acknowledge' | 'choose' | 'tell';

/** The living Demon, whoever that is tonight. */
export const fiendOf = (state: GameState): SeatId | null => state.seats.find((x) => x.alive && (state.monsta?.seat === x.id || getScript(state.scriptId).characters.find((c) => c.id === x.character)?.team === 'demon'))?.id ?? null;
export function stepAction(kind: StepKind): StepAction {
	switch (byHand(kind)) {
		case 'wizard':
		case 'organ-grinder':
		case 'al-hadikhia':
		case 'yaggababble':
		case 'legion':
		case 'monsta-kill':
		case 'atheist':
		case 'lil-monsta':
		case 'riot':
		case 'leviathan':
		case CAST:
		case TEA:
		case SHEARS:
		case 'engineer':
		case 'summoner':
		case 'kazali':
		case 'lord-of-typhon':
		case LIFE:
		case 'poisoner':
		case 'monk':
		case 'butler':
		case 'imp':
		case 'sailor':
		case 'exorcist':
		case 'innkeeper':
		case 'gambler':
		case 'courtier':
		case 'professor':
		case 'devils-advocate':
		case 'assassin':
		case 'godfather':
		case 'zombuul':
		case 'pukka':
		case 'shabaloth':
		case 'po':
		case 'gossip':
		case LUNATIC:
		case 'snake-charmer':
		case 'witch':
		case 'cerenovus':
		case 'pit-hag':
		case 'philosopher':
		case 'barber':
		case 'sweetheart':
		case 'fang-gu':
		case 'vigormortis':
		case 'no-dashii':
		case 'vortox':
		case 'bureaucrat':
		case 'thief':
		case 'barista':
		case 'harlot':
		case 'bone-collector':
		case 'cacklejack':
		case 'apprentice':
		case 'nightwatchman':
		case 'ogre':
		case 'widow':
		case 'lleech':
		case 'ojo':
		case 'preacher':
		case 'harpy':
		case 'fearmonger':
		case 'lycanthrope':
		case 'acrobat':
		case 'huntsman':
			return 'choose';
		case WORD:
		case 'choirboy':
		case 'pixie':
		case 'bounty-hunter':
		case 'cult-leader':
		case 'noble':
		case 'steward':
		case 'knight':
		case 'shugenja':
		case 'high-priestess':
		case 'balloonist':
		case 'village-idiot':
		case 'general':
		case 'amnesiac':
		case 'king':
		case 'clockmaker':
		case 'dreamer':
		case 'mathematician':
		case 'flowergirl':
		case 'town-crier':
		case 'oracle':
		case 'seamstress':
		case 'juggler':
		case 'sage':
			return 'tell';
		case 'grandmother':
		case 'chambermaid':
		case GODFATHER_INFO:
		case 'washerwoman':
		case 'librarian':
		case 'investigator':
		case 'chef':
		case 'empath':
		case 'fortune-teller':
		case 'undertaker':
		case 'ravenkeeper':
			return 'tell';
		default:
			return 'acknowledge';
	}
}

export function nightSteps(state: GameState): NightStep[] {
	const night = state.night;
	if (!night) return [];
	const script = getScript(state.scriptId);
	const n = night.n;
	const steps: NightStep[] = [];
	const add = (kind: StepKind, seat: SeatId | null, order: number, applies: boolean) => {
		const id = seat === null ? kind : `${kind}:${seat}`;
		if (steps.some((x) => x.id === id)) return;
		const done = night.done.includes(id);
		if (done || applies) steps.push({ id, kind, seat, order, done });
		// (the Barista: the same wake again, straight after, if there is still anything to do in it)
		const again = night.again?.find((x) => x.step === id), second = `${id}:again`;
		if (again && (applies || night.done.includes(second))) steps.push({ id: second, kind, seat, order: again.order, done: night.done.includes(second) });
	};

	// Night one: every player is woken exactly once.
	//  - Someone with a first-night ability learns everything in that one wake
	//    (a Poisoner or Spy also learns their Demon and fellow Minions there).
	//  - A Minion with no first-night ability wakes at the Minion-info point,
	//    and the Demon at the Demon-info point, to learn the evil team.
	//  - Anyone else is woken at the end, just to see their character.
	// The Toymaker: the evil team always learns each other.
	const evilInfo = n === 1 && (evilLearnEachOther(state.seats.length) || !!state.fabled?.some((f) => f.id === 'toymaker'));
	// The Demon is told who the Marionette is at any size of table: that is the Marionette's ability, not the evil team's meeting.
	const puppet = n === 1 && state.seats.some((s) => s.character === 'marionette');
	const backAt = (id: SeatId) => Math.max(...(night.back ?? []).filter((x) => x.seat === id).map((x) => x.at), night.back ? -Infinity : otherNightOrder('professor') ?? 0);
	const has = (kind: Effect['kind'], seat: SeatId) => state.effects.some((e) => e.kind === kind && e.target === seat && inForce(state, e));
	const spent = (seat: SeatId, ability: string) => state.spent.includes(`${seat}:${ability}`);
	if (n === 1) {
		for (const s of state.seats) {
			if (!s.believes) continue;
			// Changed tonight (the Philosopher, the Snake Charmer's swap): if they have not woken yet, they see their new character at the end.
			if ((night.changed ?? []).some((c) => c.seat === s.id) || (night.made ?? []).some((m) => m.seat === s.id)) {
				const woke = night.done.some((d) => d.endsWith(`:${s.id}`) && !d.startsWith(REVEAL));
				if (!woke) add(REVEAL, s.id, REVEAL_ORDER, true);
				continue;
			}
			// The Lunatic is woken as a Demon would be, with pretend Minions and bluffs (never the real ones).
			// In a small game the Demon is shown no Minions or bluffs, so the Lunatic is only shown their character.
			if (thinksDemon(state, s)) {
				if (evilInfo) add(LUNATIC_INFO, s.id, firstNightOrder('lunatic')!, true);
				else add(REVEAL, s.id, REVEAL_ORDER, true);
				continue;
			}
			const team = charDef(script, s.believes).team;
			// (an Amnesiac whose ability does not wake them tonight still sees who they are)
			const wakes = charDef(script, s.believes).firstNight !== null && !(s.believes === 'amnesiac' && !riddleWakes(state, s.id));
			if (wakes) continue;
			if (evilInfo && team === 'minion') add(MINION_INFO, s.id, MINION_INFO_ORDER, true);
			else if ((evilInfo || puppet) && team === 'demon') add(DEMON_INFO, s.id, DEMON_INFO_ORDER, true);
			// (told already, though what they were woken for is over now)
			else if (!night.done.some((d) => d === `${DEMON_INFO}:${s.id}` || d === `${MINION_INFO}:${s.id}`)) add(REVEAL, s.id, REVEAL_ORDER, true);
		}
	}

	// Made by day (Scarlet Woman): told before the Demon wakes, so they can kill.
	// Made tonight (a starpass, the Snake Charmer, the Fang Gu, the Pit-Hag): told just after the step that made them.
	const made = night.made ?? [];
	// (made tonight, and so not acting tonight: but for the Summoner's, whose place is still to come)
	const idle = (seat: SeatId) => made.some((m) => m.seat === seat && !m.acts);
	const madeAt = (seat: SeatId) => made.filter((m) => m.seat === seat).map((m) => m.at + 0.01)[0];
	if (state.newDemon && state.newDemon.during === 'day') add(NEW_DEMON, state.newDemon.seat, NEW_DEMON_BY_DAY, state.seats[state.newDemon.seat].alive);
	for (const m of made) add(NEW_DEMON, m.seat, m.at + 0.01, state.seats[m.seat].alive);
	for (const id of night.done.filter((d) => d.startsWith(NEW_DEMON + ':'))) {
		const seat = Number(id.split(':')[1]);
		if (madeAt(seat) === undefined && state.newDemon?.seat !== seat) add(NEW_DEMON, seat, NEW_DEMON_BY_DAY, false);
	}

	const pukkaEarly = script.characters.some((c) => c.id === 'pukka') && !state.seats.some((x) => x.character === 'pukka');
	for (const s of state.seats) {
		if (!s.believes) continue;
		// The Cannibal who ate a good player also has their ability, and wakes when it would.
		const held = [charDef(script, s.believes)];
		// (another Minion's ability besides, by a Plague Doctor's death: from its place on)
		if (s.gained && (s.alive || s.believes === 'philosopher') && s.gained.character !== s.character && !(s.gained.night === n && s.gained.at > 0 && ((n === 1 ? firstNightOrder : otherNightOrder)(s.gained.character) ?? 0) <= s.gained.at && !night.done.includes(`${s.gained.character}:${s.id}`))) held.push(charDef(script, s.gained.character));
		if (s.believes === 'alchemist' && held.length > 1 && UNBREWED.has(held[1].id)) held.pop();
		// The Hermit has every Outsider's ability; the ones they would have to wake for, only if they know what they are.
		if (s.character === 'hermit') for (const c of script.characters) if (c.team === 'outsider' && !['hermit', 'drunk', 'lunatic'].includes(c.id) && !(isUnaware(s) && ['butler', 'ogre'].includes(c.id))) held.push(c);
		// The Demon, by a Boffin's gift.
		const gift = thinksDemon(state, s) ? null : giftWake(state, s.id);
		if (gift && gift !== s.character && !has('exorcised', s.id) && !(state.giftAt?.night === n && ((n === 1 ? firstNightOrder : otherNightOrder)(gift) ?? 0) <= state.giftAt.at && !night.done.includes(`${gift}:${s.id}`))) held.push(charDef(script, gift));
		if (borrows(s) && s.eaten && !s.eaten.evil && s.alive) held.push(charDef(script, s.eaten.character));
		// One who ate an evil player is poisoned, and wakes as the good ability the Storyteller showed them (what they learn is false).
		if (s.character === 'cannibal' && s.eaten?.evil && s.eaten.told && s.alive) held.push(charDef(script, s.eaten.told));
		for (const def of held) {
			const eaten = def !== held[0] && borrows(s) && s.gained?.character !== def.id;
			// The Lunatic wakes at the Lunatic's place, as the Demon they think they are (each night it would act).
			if (thinksDemon(state, s) && def === held[0]) {
				const at = otherNightOrder('lunatic')!;
				if (night.revived.includes(s.id) && at <= backAt(s.id) && !night.done.includes(`${LUNATIC}:${s.id}`)) continue;
				// Made the Lunatic tonight (the Barber, the Pit-Hag) after their place has passed: they act from the next night.
				const turnedAt = (night.changed ?? []).filter((c) => c.seat === s.id).map((c) => c.at);
				if (turnedAt.length && at <= Math.max(...turnedAt) && !night.done.includes(`${LUNATIC}:${s.id}`)) continue;
				if (n > 1 && def.otherNight !== null && !['legion', 'riot', 'lil-monsta'].includes(def.id)) add(LUNATIC, s.id, at, s.alive);
				continue;
			}
			// A Traveller's "first night" is the first night after they joined (the Apprentice).
			const firstForThem = n === 1 || (s.traveller && !state.spent.includes(`${s.id}:first-night`) && def.otherNight === null && def.firstNight !== null);
			let order = firstForThem ? def.firstNight : def.otherNight;
			if (firstForThem && n > 1 && order !== null) order = otherNightOrder('philosopher') ?? order;
			// An eaten first-night ability acts once, the night after the execution, early (as the Philosopher's would).
			// (An execution at night, by madness, is eaten at that moment: the night after is the next one.)
			if (eaten) {
				const meal = s.eaten!;
				const ready = meal.night === undefined ? meal.day === n - 1 : meal.night === n - 1;
				order = def.otherNight ?? (def.firstNight !== null && ready ? otherNightOrder('philosopher') ?? def.firstNight : null);
				// Eaten tonight, after its place has passed, or when they have already woken tonight (as the meal before): it acts from the next night.
								const woke = night.done.some((d) => d.endsWith(`:${s.id}`) && !/^(told|new-demon|exorcised|traveller-info):/.test(d));
								if (order !== null && meal.night === n && (order <= (night.reached ?? -Infinity) || woke) && !night.done.includes(`${def.id}:${s.id}`)) continue;
			}
			if (order === null) continue;
			// Back from the dead tonight after their place has passed: they act from the next night (official: the Professor, the Shabaloth).
			if (def.otherNight !== null && (def.id === 'undertaker' || !DEATH_TRIGGERED.has(def.id)) && night.revived.includes(s.id) && order <= backAt(s.id) && !night.done.includes(`${def.id}:${s.id}`)) continue;
			const alive = s.alive || !!s.undead;
			// A character the Pit-Hag, Snake Charmer, Barber or Philosopher gave them tonight acts only if its place is still to come.
			// (A Demon made tonight, by the Snake Charmer's swap or a starpass, is the same: the old Demon's place has gone.)
			const changedAt = [...(night.changed ?? []), ...(night.made ?? [])].filter((c) => c.seat === s.id).map((c) => c.at);
			if (changedAt.length && order <= Math.max(...changedAt) && !night.done.includes(`${def.id}:${s.id}`)) continue;
			// (nor what the Boffin's gift would have woken them for, had the Boffin been there: one brought back, or made tonight)
			if (gift === def.id && def !== held[0] && order < (night.reached ?? -Infinity) && !DEATH_TRIGGERED.has(def.id) && !night.done.includes(`${def.id}:${s.id}`)) continue;
			// A Minion the Vigormortis killed keeps their ability, and wakes (from the next night).
			let applies = s.alive || (keepsAbility(state, s.id) && !night.deaths.includes(s.id));
			// A Minion the Preacher chose is not woken for their ability (the Summoner's is the Storyteller's to see to: the official jinx).
			if (def.id === s.character && def.id !== 'summoner' && isPreached(state, s.id) && !night.done.includes(`${def.id}:${s.id}`)) continue;
			// Free to act again only after their place has passed (the Preacher or the Exorcist dead or drunk since): from the next night.
			if (['minion', 'demon'].includes(def.team as string) && def.id === s.character && (n === 1 ? def.firstNight : def.otherNight) !== null && order < (night.reached ?? -Infinity) && !night.done.includes(`${def.id}:${s.id}`)) continue;
			// A dead player's regained ability (the Bone Collector) acts tonight only if its place is still to come.
			if (!s.alive && applies && order < (night.reached ?? -Infinity) && !night.done.includes(`${def.id}:${s.id}`)) continue;
			// The word or phrase first of all, once; after that nobody is woken: the Storyteller acts on it.
			if (HAS_SECRET.has(def.id)) {
				add(WORD, s.id, order, s.alive && secretOf(state, s.id) === null);
				if (n === 1) continue;
			}
			// The Amnesiac: woken for an ability that wakes them; for any other the Storyteller sees to it, and has first to give them one.
			if (def.id === 'amnesiac') {
				const own = riddleOf(state, s.id);
				add('amnesiac-hand', s.id, order - 0.01, applies && !own?.rule);
				add('amnesiac', s.id, order, applies && riddleWakes(state, s.id));
				continue;
			}
			switch (def.id) {
				// (their nights are the table's, not each of theirs: below)
				case 'legion': case 'riot': case 'atheist': continue;
				case 'mezepheles': applies = !spent(s.id, 'mezepheles') && !!state.turning?.some((x) => x.by === s.id); break;
				case 'yaggababble': applies = s.alive && !!night.phrases?.some((x) => x.by === s.id) && !idle(s.id) && !has('exorcised', s.id); break;
				// (the official jinx: executed with a Mastermind alive, they choose once more, dead)
				case 'al-hadikhia': applies = (s.alive || state.mastermind?.hadikhia === s.id) && !idle(s.id) && !has('exorcised', s.id); break;
				case 'ravenkeeper': applies = night.deaths.includes(s.id) || !!night.stirred?.includes(s.id); break;
				case 'undertaker': applies = applies && state.lastExecution?.day === n - 1; break;
				case 'imp': applies = s.alive && !idle(s.id) && !has('exorcised', s.id); break;
				// Demons: not tonight if the Exorcist chose them. The Zombuul wakes only if no one died today, even while it seems dead.
				case 'zombuul': applies = alive && night.dayDeaths.length === 0 && !idle(s.id) && !has('exorcised', s.id); break;
				case 'pukka':
				case 'shabaloth':
				case 'po':
				case 'fang-gu':
				case 'vigormortis':
				case 'no-dashii':
				case 'kazali':
				case 'lord-of-typhon':
				case 'ojo':
				// A dead Demon does not wake to kill, even with an ability regained (the Bone Collector).
				case 'vortox': applies = s.alive && !idle(s.id) && !has('exorcised', s.id); break;
				case 'wizard':
				case 'courtier':
				case 'engineer':
				case 'professor':
				case 'assassin':
				case 'seamstress':
				case 'huntsman':
				case 'nightwatchman':
				case 'philosopher': applies = applies && !spent(s.id, def.id); break;
				// (one made tonight, with its place still to come, takes a host at once)
				case 'lleech': applies = s.alive && (!idle(s.id) || hostOf(state, s.id) === null) && !has('exorcised', s.id); break;
				// The Demon killed the King tonight.
				// The first they are shown; and another once the last of them is dead, while there is one they do not know.
				case 'bounty-hunter': { const known = bounties(state, s.id), last = known.at(-1); applies = applies && (last === undefined || !state.seats[last].alive) && state.seats.some((x) => (x.alignment === 'evil' || state.atheist || last === undefined) && x.id !== s.id && !known.includes(x.id)); break; }
				case 'choirboy': applies = applies && (night.demonKills ?? []).some((k) => hasAbility(state, k, 'king')); break;
				// As many dead as living, or more.
				// (the official jinx: with Riot in play, one dead is enough)
				case 'king': applies = applies && state.seats.some((x) => x.alive && (x.character === 'riot' || x.character === 'leviathan')) ? state.seats.some((x) => !x.alive) : applies && state.seats.filter((x) => x.alive).length * 2 <= state.seats.length; break;
				// (nobody wakes for a living Hatter: the others do, once they are dead)
				case 'hatter': continue;
				case 'juggler': applies = applies && !spent(s.id, 'juggler') && state.effects.some((e) => e.kind === 'juggled' && e.by === s.id); break;
				// Killed by the Demon tonight: the Sage wakes, though dead.
				// Not woken if there are not two other living players to choose.
				case 'chambermaid': applies = applies && state.seats.filter((x) => x.alive && x.id !== s.id).length >= 2; break;
				case 'sage': applies = (night.demonKills ?? []).includes(s.id) || (!!night.stirred?.includes(s.id) && hasWorkingAbility(state, s.id, 'sage')); break;
				// The Storyteller acts for a dead Sweetheart; the Demon wakes for a dead Barber.
				case 'sweetheart': applies = !s.alive && !s.bornDead && !spent(s.id, 'sweetheart') && !spent(s.id, SWEETHEART_WASTED); break;
				case 'barber': applies = !s.alive && !s.bornDead && !spent(s.id, 'barber') && (night.dayDeaths.includes(s.id) || night.deaths.includes(s.id));
					// (it is the Demon who wakes for it; the Storyteller's own if the Barber was drunk or poisoned, or there is no Demon to ask)
					if (applies && hasAbility(state, s.id, 'barber') && !offFor(state, s.id, 'barber')) { const f = fiendOf(state); if (f !== null) { add(SHEARS, f, order, true); continue; } }
					break;
				// (A player brought back after her place has passed does not make her wake late: she was a Witch with three alive.)
				case 'witch': applies = applies && state.seats.filter((x) => x.alive).length > 3 && (order >= (night.reached ?? -Infinity) || night.done.includes(`witch:${s.id}`)); break;
				case 'bone-collector': applies = applies && !spent(s.id, def.id); break;
				// The Storyteller changes somebody, once the Cacklejack has said by day who it is not.
				case 'cacklejack': applies = applies && (state.effects.some((e) => e.kind === 'not-me' && e.by === s.id) || night.done.includes(`cacklejack:${s.id}`)); break;
				case 'summoner': {
					// (the official jinx: no bluffs for an Alchemist)
					if (n === 1) { if (s.character !== 'alchemist') add(SUMMONER_INFO, s.id, order, s.alive); continue; }
					// (the Pukka may be summoned a night early, and an ability lost to the Courtier or the Preacher is the Storyteller's: the official jinxes)
					const tonight = !spent(s.id, 'summoner') && (n === SUMMON_NIGHT || (n === SUMMON_NIGHT - 1 && pukkaEarly));
					if (summonsByHand(state, s.id)) { if (!s.lent) add(HAND + 'summoner', s.id, order, applies && tonight); continue; }
					// (once a night: not theirs again if whoever took it dies after the Storyteller has settled it)
					applies = applies && tonight && !night.done.includes(`${HAND}summoner:${s.id}`);
					break;
				}
				case 'godfather':
					if (n === 1) { add(GODFATHER_INFO, s.id, order, s.alive); continue; }
					applies = applies && (night.dayOutsiderDied ?? night.dayDeaths.some((d) => charDef(script, state.seats[d].character).team === 'outsider'));
					break;
				// Not woken: the Storyteller acts on their behalf at their place in the night.
				case 'gossip': applies = applies && night.gossip.some((g) => g.by === s.id); break;
				case 'moonchild': applies = state.effects.some((e) => e.kind === 'moonchild' && e.by === s.id); break;
			}
			add(def.id, s.id, order, applies);
		}
	}

	// What is one night's step for the whole table: the same step, whoever it was put to, once done.
	const once = (kind: StepKind, seat: SeatId | undefined, order: number, applies: boolean) => {
		const did = night.done.find((d) => d.startsWith(kind + ':'));
		if (did !== undefined) add(kind, Number(did.slice(kind.length + 1)), order, false);
		// (a place gone by tonight, for one made since, is tomorrow's)
		else if (seat !== undefined) add(kind, seat, order, applies && order >= (night.reached ?? -Infinity));
	};
	const round = state.order.filter((id) => state.seats[id].alive);
	if (n > 1) {
		// Legion's night death, and the Atheist's game's: the Storyteller's to choose.
		const legion = round.filter((id) => state.seats[id].character === 'legion');
		once('legion', legion.find((id) => !isDroisoned(state, id)) ?? legion[0], otherNightOrder('legion')!, true);
		if (state.atheist) once('atheist', state.seats.find((x) => x.character === 'atheist')?.id, otherNightOrder('legion')!, true);
	}
	// Lil' Monsta: the Minions choose who minds it, each night; and somebody might die.
	if (state.monsta) {
		const order = state.monsta.came === n ? otherNightOrder('hatter')! + 0.5 : (n === 1 ? firstNightOrder('lil-monsta') : otherNightOrder('lil-monsta'))!, from = minders(state), kept = !!state.monsta.keeps, taken = state.monsta.night === n && !kept;
		// (the official jinx: with the Magician alive the Storyteller chooses)
		if (magicians(state).length) once(HAND + 'lil-monsta', from[0], order, !kept && !taken);
		// (and with the Poppy Grower they wake one by one, until one of them takes it)
		else if (poppies(state)) from.forEach((id, i) => add('lil-monsta', id, order + i / 1000, !kept && !taken));
		else once('lil-monsta', from[0], order, !kept && !taken);
		for (const d of night.done) if (d.startsWith('lil-monsta:')) add('lil-monsta', Number(d.slice(11)), order, false);
		const by = state.monsta.seat;
		if (n > 1 && state.monsta.came !== n) once('monsta-kill', by ?? undefined, order + 0.1, by !== null && state.seats[by].alive && !has('exorcised', by));
	}
	// Riot: by night nobody dies of it. The Minions become Riot as the third day comes.
	// (chosen by the Exorcist, the Demon does not act)
	// The Leviathan kills nobody: but one it chooses by night may use their ability (the official jinxes), somebody new each night.
	if (n > 1 && script.characters.some((c) => RIOT_STIRS.includes(c.id))) for (const id of round) if (state.seats[id].character === 'leviathan') once('leviathan', id, otherNightOrder('leviathan')!, state.seats[id].alive && !has('exorcised', id) && mayStir(state).length > 0);
	const riots = round.filter((id) => state.seats[id].character === 'riot'), riot = riots.find((id) => !has('exorcised', id)) ?? riots[0];
	if (n > 1) {
		const wakes = n < 4 && script.characters.some((c) => RIOT_STIRS.includes(c.id)) && mayStir(state).length > 0;
		once('riot', riot, otherNightOrder('riot')!, wakes && riot !== undefined && !has('exorcised', riot));
		if (n >= 3) once('riot-rise', riot, otherNightOrder('riot')! + 0.1, state.seats.some((x) => x.alive && teamOf(state, x.character) === 'minion'));
	}

	// The Kazali's Minions, before anybody else wakes.
	if (n === 1) for (const s of state.seats) if (s.character === 'kazali' && !(night.changed ?? []).some((c) => c.seat === s.id) && !(night.made ?? []).some((c) => c.seat === s.id)) for (let i = 1; i <= kazaliMinions(state); i++) add(`${CAST}-${i}`, s.id, firstNightOrder('kazali')! + i / 100, true);
	// The Hatter's death: every Minion, and the Demon. (Not the Marionette, who thinks they are good.)
	if (state.party || night.done.some((d) => d.startsWith(TEA + ':'))) for (const s of state.seats) add(TEA, s.id, otherNightOrder('hatter')! + 0.001 * state.order.indexOf(s.id), !!state.party && !(night.done.some((d) => d.startsWith(TEA + ':')) && [...(night.changed ?? []), ...(night.made ?? [])].some((c) => c.seat === s.id && c.at >= otherNightOrder('hatter')!)) && s.character !== 'marionette' && ['minion', 'demon'].includes(charDef(script, s.character).team));
	for (const d of night.done) if (d.startsWith(SHEARS + ':')) add(SHEARS, Number(d.split(':')[1]), otherNightOrder('barber')!, false);
	// Whom the Al-Hadikhia chose, one after another: to live, or to die.
	if (night.hadikhia) night.hadikhia.seats.forEach((id, i) => add(LIFE, id, Math.max(otherNightOrder('al-hadikhia')!, night.done.includes(`${LIFE}:${id}`) ? 0 : night.reached ?? 0) + 0.001 * (i + 1), true));
	// The Wraith wakes whenever another evil player does: told at the end what they saw.
	for (const s of state.seats) if (s.character !== 'alchemist' && (s.character === 'wraith' || s.gained?.character === 'wraith') && s.believes) add('wraith', s.id, REVEAL_ORDER + 1, s.alive || state.effects.some((e) => e.kind === 'keeps-ability' && e.target === s.id));
	// The Storyteller's Minion ability, for a dead Plague Doctor.
	for (const s of state.seats) {
		if (!s.lent) continue;
		const c = s.lent.character, id = `${HAND}${c}:${s.id}`, order = n === 1 ? firstNightOrder(c) : otherNightOrder(c);
		if (order === null || order === undefined || (s.lent.night === n && order <= s.lent.at && !night.done.includes(id))) continue;
		const alive = state.seats.filter((x) => x.alive).length;
		const applies = c === 'summoner' ? !spent(s.id, c) && (n === SUMMON_NIGHT || (n === SUMMON_NIGHT - 1 && pukkaEarly)) : c === 'assassin' ? !spent(s.id, c) : c === 'witch' ? alive > 3 : c === 'godfather' ? n > 1 && !!night.dayOutsiderDied : true;
		add(HAND + c, s.id, order, applies);
	}
	// The Storyteller's own: the Xaan's night, and the night after the Princess's nominee was executed.
	for (const s of state.seats) {
		const xaan = (s.character === 'xaan' || s.gained?.character === 'xaan') && state.xaan === n, princess = hasAbility(state, s.id, 'princess') && ((s.character === 'princess' ? s.since : s.gained?.night) ?? 1) === n - 1 && night.dayExecutedBy === s.id && night.dayExecuted !== s.id;
		if (!xaan && !princess) continue;
		const kind = xaan ? 'xaan' : 'princess', order = (n === 1 ? firstNightOrder(kind) : otherNightOrder(kind))!;
		if ((night.changed ?? []).some((c) => c.seat === s.id && c.at >= order)) continue;
		const kept = keepsAbility(state, s.id);
		add(kind, s.id, order, (s.alive || kept) && order >= (night.reached ?? -Infinity));
	}

	// An evil Traveller learns who the Demon is, at the start of their first night.
	for (const s of state.seats) {
		if (s.traveller && s.alignment === 'evil' && s.alive) add(TRAVELLER_INFO, s.id, 0.5, !state.spent.includes(`${s.id}:traveller-info`));
	}
	// A Demon the Exorcist chose is told so, just after the Exorcist.
	for (const e of state.effects) {
		if (e.kind !== 'exorcised' || e.by === null || !inForce(state, e)) continue;
		const at = otherNightOrder('exorcist')!;
		add(EXORCISED, e.target, at + 0.1, state.seats[e.target].alive || !!state.seats[e.target].undead);
	}
	// Back from the dead tonight with a first-night ability: it acts again, at once.
	for (const id of night.revived) {
		const def = charDef(script, state.seats[id].believes);
		const at = backAt(id) + 0.02;
		// (Made a different character after that place by the Barber or Pit-Hag: not woken late for it.)
		const turnedLater = (night.changed ?? []).some((c) => c.seat === id && c.at >= at) && !night.done.includes(`${def.id}:${id}`);
		if (def.firstNight !== null && def.otherNight === null && state.seats[id].alive && !turnedLater) add(def.id, id, at, true);
	}

	// Made tonight a character who learns or chooses only once, at the start (the Clockmaker, the Steward, the Ogre): it acts at once.
	for (const id of new Set((night.changed ?? []).map((c) => c.seat))) {
		const at = Math.max(...(night.changed ?? []).filter((c) => c.seat === id).map((c) => c.at)), def = charDef(script, state.seats[id].believes);
		const once = def.id === 'godfather' ? GODFATHER_INFO : def.id;
		if (def.firstNight === null || (def.otherNight !== null && once === def.id) || ['evil-twin', 'marionette', 'boffin'].includes(def.id) || HAS_SECRET.has(def.id)) continue;
		if (steps.some((x) => x.id === `${once}:${id}`) || (n === 1 && def.firstNight > at)) continue;
		add(once, id, Math.max(at, 0) + 0.02, state.seats[id].alive);
	}

	// The Philosopher's chosen ability, if it acts only at the start: tonight, at once.
	for (const s of state.seats) if (s.believes === 'philosopher' && s.gained?.night === n && n > 1) {
		const def = charDef(script, s.gained.character);
		if (def.firstNight !== null && def.otherNight === null && !HAS_SECRET.has(def.id)) add(def.id, s.id, s.gained.at + 0.02, s.alive);
	}

	// (the Kazali has been told who they are already, choosing)
	for (let i = steps.length - 1; i >= 0; i--) if (steps[i].kind === REVEAL && steps.some((x) => x.seat === steps[i].seat && x.kind.startsWith(CAST + '-'))) steps.splice(i, 1);
	// (nor is anybody woken at the end to be told what a wake for one of their other abilities told them)
	for (let i = steps.length - 1; i >= 0; i--) if (steps[i].kind === REVEAL && !steps[i].done && steps.some((x) => x.seat === steps[i].seat && script.characters.some((c) => c.id === x.kind) && wakesPlayer(x.kind) && (x.done || x.order < REVEAL_ORDER))) steps.splice(i, 1);
	// Changed on the first night with a wake of their own still to come: that wake shows them, not a second one at the end.
	for (let i = steps.length - 1; i >= 0; i--) {
		const r = steps[i];
		const telling = (x: NightStep) => !x.done && x.seat === r.seat && x.order < REVEAL_ORDER && ![REVEAL, NEW_DEMON, TRAVELLER_INFO].includes(x.kind) && wakesPlayer(x.kind);
		if (r.kind === REVEAL && !r.done && changeNews(state, r.seat!) && steps.some(telling)) steps.splice(i, 1);
	}

	// News no other wake tonight will carry: told just after it happened.
	for (const d of night.told ?? []) steps.push({ id: d.id, kind: TOLD, seat: Number(d.id.split(':')[1]), order: d.order, done: true });
	for (const x of state.news ?? []) {
		if (!hasNews(state, x.seat)) continue;
		if (steps.some((st) => !st.done && st.seat === x.seat && wakesPlayer(st.kind))) continue;
		const before = (night.told ?? []).filter((d) => Number(d.id.split(':')[1]) === x.seat).length;
		steps.push({ id: before ? `${TOLD}:${x.seat}:${before + 1}` : `${TOLD}:${x.seat}`, kind: TOLD, seat: x.seat, order: x.at === undefined ? TOLD_AT_DUSK : x.at + 0.02, done: false });
	}

	// The Poisoner wakes first of all: with one at the table, the evil team learn each other straight after, not
	// before as the official sheet has it (nothing shown in those wakes is an ability that poison could touch).
	const poisoner = n === 1 ? steps.find((x) => x.kind === 'poisoner') : undefined;
	if (poisoner) for (const st of steps) {
		const at = EVIL_TEAM_STEPS.indexOf(st.kind);
		if (at >= 0) st.order = poisoner.order + (at + 1) / 10;
	}
	// (the Poisoner made somebody else, by the Engineer, after the time the evil team would have woken: they wake now)
	if (n === 1 && night.reached !== undefined) for (const st of steps) { const at = EVIL_TEAM_STEPS.indexOf(st.kind); if (at >= 0 && !st.done && st.order < night.reached) st.order = night.reached + (at + 1) / 1000; }

	// Woken by a death (the Sage, the Sweetheart, the Barber): a death after their place is dealt with straight away.
	const progress = Math.max(night.reached ?? -Infinity, ...steps.filter((x) => x.done).map((x) => x.order));
	for (const st of steps) if (!st.done && DEATH_TRIGGERED.has(st.kind) && st.order < progress) st.order = progress + 0.001;
	return steps.sort((a, b) => a.order - b.order || (a.seat ?? -1) - (b.seat ?? -1));
}

/** Steps dealt with as soon as they arise (a death; a Traveller joining at night; news). */
const DEATH_TRIGGERED = new Set(['sage', 'ravenkeeper', 'sweetheart', 'barber', TRAVELLER_INFO, 'apprentice', 'undertaker', TOLD, TEA, SHEARS]);

export function nextStep(state: GameState): NightStep | null {
	return nightSteps(state).find((s) => !s.done) ?? null;
}
