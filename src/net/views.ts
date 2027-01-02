/**
 * views.ts - exactly what a player is allowed to see. Nothing else.
 *
 * Everything a player's eyes meet goes through here, whether the Storyteller
 * hands them the phone or it arrives on their own phone over the network:
 *
 *   publicView  the circle as the whole room knows it (names, who is dead
 *               as of dawn, the block, the clock); never a character
 *   cardFor     one player's own character, as THEY were told it (the Drunk
 *               sees the Townsfolk they think they are)
 *   wakeFor     the pages for one night wake: who they are, what they know
 *               about the evil team, whom they may choose, what they learn
 *   scriptSheet the script's characters and abilities (the sheet on the
 *               table): never who is which
 *   logEntry    what one wake told its player, for their own log of it
 *
 * All pure and tested (tests/views.test.ts), so a leak is a failing test.
 */
import * as G from '../core/index.ts';
import type { CharacterId, GameState, Info, SeatId } from '../core/index.ts';
import { NO } from './protocol.ts';

// ---- shapes -------------------------------------------------------------------------

/** A titled block of lines on a player's page. 'big' lines are names and answers. */
export interface Section {
	title: string;
	lines: string[];
	style: 'big' | 'text' | 'note';
	/** For lines that name characters: which character each line is, so the page can show its portrait. */
	roles?: CharacterId[];
}

export interface Pick {
	count: number;
	prompt: string;
	/** Seats they may choose (the Monk and Butler cannot choose themselves). */
	allowed: SeatId[];
	/** A character is chosen too, or in place of a player, from these (with nobody to tell it to). */
	characters?: CharacterId[];
	/** What a Wizard may wish for, by the names `characters` lists, and how many players each is about. */
	wishes?: { id: string; name: string; text: string; needs: number }[];
	/** They may keep it for another night. */
	optional?: boolean;
	/** A yes or a no instead of a player: their own seat is the yes, NO the no. */
	choice?: { yes: string; no: string };
	/** Several at once: one Demon, or so many Minions (as one string: see `several`). */
	minions?: number;
	/** Characters that suit only somebody sitting in these seats. */
	only?: Record<string, SeatId[]>;
	/** What it says to choose nobody. */
	keep?: string;
	/** One who has to be among those they choose. */
	must?: SeatId;
}

export interface GrimoireLine {
	name: string;
	character: string;
	evil: boolean;
	flags: string[];
	notes: string[];
}

/** One night wake, as pages: who (sections), then pick, info, the twin and the grimoire as they apply. */
export interface Wake {
	/** Unique per night and step, so a late answer cannot land on the wrong wake. */
	id: string;
	seat: SeatId | null;
	/** The character they are shown as, for the picture. */
	role: CharacterId;
	/** The Cannibal's: whose ability this wake is for, as they are led to think it (what the page asks of them shows it anyhow). */
	as?: CharacterId;
	sections: Section[];
	pick?: Pick;
	/** After choosing, the player waits for the Storyteller's answer (Fortune Teller, Ravenkeeper). */
	followUp?: boolean;
	info?: Section[];
	/** The Evil Twin and the good twin: the other one. On those two players' wakes only. */
	twin?: Section[];
	grimoire?: { lines: GrimoireLine[]; bluffs: string[] };
}

export interface PublicSeat {
	id: SeatId;
	name: string;
	/** As the room knows it: deaths in the night are not known until dawn. */
	alive: boolean;
	ghostVote: boolean;
	/** A Banshee the Demon killed: dead, they may nominate twice a day, and their hand counts twice. */
	wails?: boolean;
}

export interface PublicView {
	phase: 'setup' | 'night' | 'day' | 'over';
	/** The script being played (its look follows it: Laissez un Faire is occult). */
	script?: string;
	n: number;
	order: SeatId[];
	seats: PublicSeat[];
	block: { seat: SeatId; votes: number } | null;
	/** The day's first execution, once the Butcher has nominated again. */
	earlier?: SeatId;
	executed: SeatId | null;
	nominations: { nominator: SeatId; nominee: SeatId; votes: number | null; /** Taken in secret: `votes` says only that it is over. */ secret?: boolean; /** In a riot: no vote was taken. */ riot?: boolean }[];
	/** Everyone votes with their eyes closed today, and nobody is told the count. */
	hush?: boolean;
	winner: 'good' | 'evil' | null;
	reason: string;
	/** A Voudon sits at the table (a Traveller, so the room knows): the dead may raise a hand without a vote token. */
	freeDeadVotes?: boolean;
	/** With a living Bishop only the Storyteller nominates. The Butcher, who may nominate once more; the Beggar's vote tokens; the Gnome and their friend. */
	stNominates?: true;
	oncemore?: SeatId;
	begs?: { seat: SeatId; tokens: number };
	friend?: { of: SeatId; who: SeatId };
	/** How many of the seats are Travellers', who are not counted among the players a script deals to. */
	travellers?: number;
	/** The Sentinel is among the Fabled, which the table is told: the Outsiders may be one out. */
	sentinel?: boolean;
	/** A Leviathan is in play, as everyone is told: evil wins when day 5 ends, or when two good players have been executed. */
	leviathan?: boolean;
	/** A riot, as the room has seen by a death: no votes, and this player nominates next (null: anybody). */
	riot?: { next: SeatId | null };
	/** Who has said today, on being nominated, that they are the Goblin. */
	goblins?: SeatId[];
	/** Who has asked everyone to join their cult today, and who has. */
	cults?: { by: SeatId; joined: SeatId[] }[];
	/** Players everyone was told cannot die by day; and that everybody is to point at somebody now. */
	crowned?: SeatId[];
	pointing?: boolean;
	/** Who has publicly guessed at the Damsel. */
	guessers?: SeatId[];
}

export interface CharacterCard {
	id: CharacterId;
	name: string;
	ability: string;
	team: 'good' | 'evil';
}

/** The Demon's bluffs, if this wake shows them: they have a page of their own. */
export const bluffsOf = (w: Wake): Section | undefined => w.sections.find((s) => s.title === 'Not in play' && s.lines.length > 0);

// ---- helpers ----------------------------------------------------------------------------

const script = (s: GameState) => G.getScript(s.scriptId || 'trouble-brewing');
const charName = (s: GameState, id: CharacterId) => G.charDef(script(s), id).name;
const nameOf = (s: GameState, id: SeatId) => id === G.STORYTELLER ? 'the Storyteller' : s.seats[id]?.name ?? '?';

/** How many players the woken player chooses (with the game, exactly: the Po after a night of choosing no one picks three). */
export function playerPicks(stepKind: string, state?: GameState, seat?: SeatId | null): number {
	const kind = G.byHand(stepKind);
	if (G.stepAction(kind) === 'choose') return state ? G.pickSpec(state, kind, seat ?? null).count : 1;
	if (kind === 'fortune-teller' || kind === 'chambermaid' || kind === 'seamstress') return 2;
	if (kind === 'ravenkeeper' || kind === 'dreamer' || kind === 'village-idiot') return 1;
	if (kind === 'amnesiac') { const rule = state && seat != null ? G.riddleOf(state, seat)?.rule : undefined; return rule ? G.ruleChooses(rule) : 0; }
	return 0;
}

export const PICK_PROMPT: Record<string, string> = {
	shears: 'Choose two players to swap characters, or nobody',
	'lil-monsta': 'Choose which Minion minds Lil\u2019 Monsta tonight',
	leviathan: 'Choose a good player you have not chosen before. You kill nobody by night, but their ability may be woken',
	riot: 'Choose a good player. Riot kills nobody by night, but their ability may be woken',
	poisoner: 'Choose a player to poison',
	monk: 'Choose a player to protect',
	butler: 'Choose your master',
	imp: 'Choose a player to kill',
	'fortune-teller': 'Choose two players',
	ravenkeeper: 'Choose a player to learn their character',
	chambermaid: 'Choose two other living players',
	dreamer: 'Choose another player',
	'village-idiot': 'Choose a player to learn if they are good or evil',
	seamstress: 'Choose two other players',
	sailor: 'Choose a living player',
	innkeeper: 'Choose two players to keep safe',
	exorcist: 'Choose a player',
	gambler: 'Choose a player, then guess their character',
	courtier: 'Choose a character',
	professor: 'Choose a dead player',
	'devils-advocate': 'Choose a living player',
	assassin: 'Choose a player, or no one',
	godfather: 'Choose a player to kill',
	zombuul: 'Choose a player to kill',
	pukka: 'Choose a player',
	shabaloth: 'Choose two players to kill',
	po: 'Choose a player, or no one',
	nightwatchman: 'Once a game: choose a player, who learns that you are the Nightwatchman. Or keep it for another night.',
	widow: 'Choose a player to poison, for as long as you live',
	preacher: 'Choose a player. A Minion you choose loses their ability, and knows it',
	lycanthrope: 'Choose a living player. If they are good, they die, and the Demon kills no one tonight',
	harpy: 'Choose two players. Tomorrow the first must have it that the second is evil, or one of them, or both, might die',
	fearmonger: 'Choose a player. If you nominate them and they are executed, their team loses',
	acrobat: 'Choose a player. If they are drunk or poisoned tonight, you die',
	huntsman: 'Once a game: choose a living player. If they are the Damsel, they become a Townsfolk. Or keep it for another night.',
	lleech: 'Choose a player to kill',
	ojo: 'Choose a character: whoever has it dies',
	'organ-grinder': 'While you are sober, everyone votes with their eyes closed and the count is secret. Until dusk, do you want to be drunk?',
	'al-hadikhia': 'Choose three players, or no one. All learn who. Each chooses to live or die; but if all three live, all three die',
	life: 'The Al-Hadikhia chose you. Do you live, or die? But if all three choose to live, all three die.',
	ogre: 'Choose a player: you are on their side from now on, whichever it is. You are not told'
};

/** Who the woken player may choose: the rules of their ability (another player, the living, the dead, not last night's choice). */
export function pickAllowed(state: GameState, stepKind: string, by: SeatId | null, target: SeatId): boolean {
	const kind = G.byHand(stepKind);
	if (kind === 'chambermaid') return target !== by && state.seats[target].alive;
	if (kind === 'dreamer') return target !== by && !state.seats[target].traveller;
	if (kind === 'seamstress') return target !== by;
	if (G.stepAction(kind) !== 'choose') return true;
	const spec = G.pickSpec(state, kind, by);
	const t = state.seats[target];
	if (spec.notSelf && target === by) return false;
	if (spec.notMinion && (t.traveller || G.teamOf(state, t.character) === 'minion')) return false;
	if (kind === 'summoner' && t.traveller) return false;
	if (spec.onlySelf && target !== by) return false;
	if (spec.only && !spec.only.includes(target)) return false;
	if (spec.good && t.alignment !== 'good') return false;
	if (spec.must !== undefined && spec.count === 1 && target !== spec.must) return false;
	if (spec.alive && !t.alive) return false;
	if (spec.dead && t.alive) return false;
	if (spec.notLast && state.effects.some((e) => e.kind === 'chose-last' && e.by === by && e.target === target)) return false;
	return true;
}

/** The prompt for a pick (the Lunatic sees their believed Demon's). */
export function pickPrompt(state: GameState, kind: string, seat: SeatId | null): string {
	const k = kind === G.LUNATIC && seat !== null ? state.seats[seat].believes : kind;
	const n = playerPicks(kind, state, seat);
	if (k === 'lleech' && seat !== null && state.seats[seat].character === 'lleech' && G.hostOf(state, seat) === null) return `Choose your host: they are poisoned, and you cannot die while they live${(state.night?.n ?? 1) > 1 ? '. Then choose a player to kill' : ''}`;
	if (k === 'po' && n === 3) return 'Choose three players to kill';
	return PICK_PROMPT[k] ?? (n === 1 ? 'Choose a player' : `Choose ${n} players`);
}

/** What is asked of one who names a player and a character, on their own phone. */
const WITH_NAME: Record<string, string> = {
	gambler: 'Guess a player\u2019s character. If you are wrong, you die.',
	cerenovus: 'Choose a player, and the good character they must claim to be tomorrow, or they might be executed.',
	[G.CAST]: 'Choose a player, and the Minion they are. They are evil with you, and nobody has told them anything else yet.',
	summoner: 'Choose a player, and the Demon they become. They are evil from now on, and act tonight.',
	'pit-hag': 'Choose a player, and the character they become. If it is already in play, nothing happens.'
};

/** The character a step is about: the evil-team and reveal steps are about the player's own. */
export function stepRole(state: GameState, stepKind: string, seat: SeatId | null): CharacterId {
	const kind = G.byHand(stepKind);
	if (stepKind.startsWith(G.HAND) || G.characterOf(kind) !== kind) return G.characterOf(kind);
	// (Lil' Monsta is nobody's character: they are who they are)
	if (kind === 'lil-monsta' && seat !== null) return state.seats[seat].believes;
	if (kind === G.NEW_DEMON) return seat !== null ? state.seats[seat].character : 'imp';
	if (kind === G.GODFATHER_INFO) return 'godfather';
	if (kind === G.SUMMONER_INFO) return 'summoner';
	if (kind === G.CAST) return 'kazali';
	if (kind === G.SHEARS) return seat !== null ? state.seats[seat].believes : 'barber';
	if (kind === G.TEA) return seat !== null ? state.seats[seat].believes : 'hatter';
	if (seat !== null && (kind === G.WORD || kind === G.LIFE || kind === G.TOLD || kind === G.REVEAL || kind === G.MINION_INFO || kind === G.DEMON_INFO || kind === G.EXORCISED || kind === G.LUNATIC_INFO || kind === G.LUNATIC || kind === G.TRAVELLER_INFO)) return state.seats[seat].believes;
	// (another Minion's ability, that a Plague Doctor's death gave them)
	if (seat !== null && (state.seats[seat].gained?.character === kind || state.seats[seat].character === 'hermit' || G.giftWake(state, seat) === kind) && kind !== state.seats[seat].character) return state.seats[seat].believes;
	// (nobody tells the Cannibal whose ability it is)
	if (seat !== null && G.borrows(state.seats[seat]) && kind !== state.seats[seat].character) return state.seats[seat].character;
	return kind;
}

/** Dead as the room knows it: at night, as it was when night fell (whoever is killed or brought back since is a secret until dawn). */
export function deadAtDusk(state: GameState, id: SeatId): boolean {
	if (state.phase.kind === 'night' && state.night) return !state.night.aliveAtDusk.includes(id);
	return !state.seats[id].alive;
}

// ---- the public circle -------------------------------------------------------------------

/** What everybody can see of the Travellers' doings. */
function travellerViews(state: GameState): Partial<PublicView> {
	const at = (c: string) => state.seats.find((s) => s.traveller && s.character === c && !deadAtDusk(state, s.id)), butcher = at('butcher'), beggar = at('beggar'), day = state.day, friend = state.effects.find((e) => e.kind === 'amigo' && e.by !== null);
	return {
		...(at('bishop') ? { stNominates: true as const } : {}),
		...(butcher && state.phase.kind === 'day' && day && day.executed !== null && day.earlier === undefined ? { oncemore: butcher.id } : {}),
		...(beggar ? { begs: { seat: beggar.id, tokens: beggar.tokens ?? 0 } } : {}),
		...(friend ? { friend: { of: friend.by!, who: friend.target } } : {})
	};
}
export function publicView(state: GameState): PublicView {
	const p = state.phase, hush = G.votesSecret(state), secret = hush || !!state.day?.nominations.some((n) => n.secret);
	// (a dead player's vote given in secret is not seen to be gone until the day is over)
	const given = p.kind === 'day' && secret ? state.day!.nominations.filter((n) => n.secret).flatMap((n) => n.voters) : [];
	return {
		phase: p.kind,
		script: state.scriptId,
		n: p.kind === 'night' || p.kind === 'day' ? p.n : 0,
		order: [...state.order],
		seats: state.seats.map((s) => ({ id: s.id, name: s.name, alive: !deadAtDusk(state, s.id), ghostVote: s.ghostVote || given.includes(s.id), ...(state.banshees?.includes(s.id) && deadAtDusk(state, s.id) ? { wails: true } : {}) })),
		block: state.day && state.day.block !== null && !secret ? { seat: state.day.block, votes: state.day.highest } : null,
		executed: state.day?.executed ?? null,
		...(state.day?.earlier !== undefined ? { earlier: state.day.earlier } : {}),
		nominations: (state.day?.nominations ?? []).map((n) => ({ nominator: n.nominator, nominee: n.nominee, votes: n.secret ? 0 : n.votes, ...(n.secret ? { secret: true } : {}), ...(n.riot ? { riot: true } : {}) })),
		...(p.kind === 'day' && state.day?.riot && !state.day.riot.over && state.day.nominations.some((n) => n.riot) ? { riot: { next: ((x) => (x === undefined || x === G.STORYTELLER ? null : x))(state.day.nominations.at(-1)?.nominee) } } : {}),
		...(hush ? { hush: true } : {}),
		winner: p.kind === 'over' ? p.winner : null,
		reason: p.kind === 'over' ? p.reason : '',
		// (from what the room can see only: never whether the Voudon is drunk or poisoned)
		...(state.seats.some((s) => s.traveller && s.character === 'voudon' && !deadAtDusk(state, s.id)) ? { freeDeadVotes: true } : {}),
		...travellerViews(state),
		...(state.seats.some((s) => s.traveller) ? { travellers: state.seats.filter((s) => s.traveller).length } : {}),
		...(state.fabled?.some((f) => f.id === 'sentinel') ? { sentinel: true } : {}),
		...(p.kind !== 'setup' && state.seats.some((s) => s.character === 'leviathan' && !deadAtDusk(state, s.id)) ? { leviathan: true } : {}),
		...(state.viziers?.length ? { crowned: [...state.viziers] } : {}),
		...(state.boom ? { pointing: true } : {}),
		...(state.day?.cults?.length ? { cults: state.day.cults.map((c) => ({ by: c.by, joined: [...c.joined] })) } : {}),
		...(state.day?.goblins?.length ? { goblins: [...state.day.goblins] } : {}),
		...(state.spent.some((x) => x.endsWith(':damsel-guess')) ? { guessers: state.spent.filter((x) => x.endsWith(':damsel-guess')).map((x) => Number(x.split(':')[0])) } : {})
	};
}

// ---- the script, and a player's own log -----------------------------------------------------------

/** One character on the script's sheet. */
export interface SheetEntry { id: CharacterId; name: string; team: string; ability: string; }

/** The script's characters and what they do, as the sheet on the table shows them: nothing about the seats. */
export function scriptSheet(state: GameState): SheetEntry[] {
	return script(state).characters.map((c) => ({ id: c.id, name: c.name, team: c.team, ability: c.ability }));
}

/** One wake, as its player's log keeps it: when, and what they were told (the wake's id says which). */
export interface LogEntry { id: string; title: string; lines: string[]; }

/**
 * What a wake told its player, for their log: what they know of the evil team and what they learned.
 * Only from that player's own wake (so only what they were shown); null when it told them nothing to keep.
 * The Spy's look at the grimoire is noted, not copied.
 */
export function logEntry(wake: Wake, night: number): LogEntry | null {
	const skip = new Set(['You are', 'Your ability', 'Your team']);
	const lines: string[] = [];
	for (const s of [...wake.sections.filter((x) => !skip.has(x.title)), ...(wake.info ?? []), ...(wake.twin ?? [])]) {
		const body = s.lines.join(', ');
		// An answer under its question (a section with no title) goes on the question's line.
		if (body && !s.title && lines.length) lines[lines.length - 1] += ': ' + body;
		else if (body) lines.push(s.title ? `${s.title}: ${body}` : body);
	}
	if (wake.grimoire) lines.push('You saw the grimoire.');
	const you = wake.sections[0]?.lines[0] ?? '';
	if (/^now /.test(you)) lines.unshift(`You are ${you}.`);
	if (!lines.length) return null;
	const role = wake.sections[0]?.lines[0]?.replace(/^(now )?the /, '') ?? '';
	return { id: wake.id, title: `Night ${night}${role ? ' · ' + role : ''}`, lines };
}

/** Someone a player has been told is evil: their Demon, or a Minion. By name, as their own pages gave it. */
export interface Known { name: string; as: 'Demon' | 'Minion' }
/** Whom this wake tells its player is on the evil team with them: only from the pages they were shown, true or not. */
export function toldEvil(wake: Wake): Known[] {
	const AS: Record<string, Known['as']> = { 'Your Demon': 'Demon', 'Fellow Minions': 'Minion', 'Your Minions': 'Minion' };
	return wake.sections.flatMap((s) => (AS[s.title] ? s.lines.map((l) => ({ name: l.replace(/ \(the Marionette\)$/, ''), as: AS[s.title] })) : []));
}

// ---- one player's own character -------------------------------------------------------------

export function cardFor(state: GameState, seat: SeatId): CharacterCard | null {
	const s = state.seats[seat];
	if (!s?.believes) return null;
	// A change not yet told to them waits for its wake: until then the card is what they know.
	const waiting = state.phase.kind === 'over' ? null : G.changeNews(state, seat);
	const def = G.charDef(script(state), waiting?.was || s.believes);
	// Their own side, whatever the character (a good player made a Minion stays good). The Drunk is told a Townsfolk,
	// so their card says good, like any Townsfolk; a change of side not yet told waits too.
	// (a word that turned them, they do not know of until tonight)
	const turned = state.phase.kind === 'over' ? undefined : state.news?.find((q) => q.seat === seat)?.turned;
	const team = turned ? (turned === 'evil' ? 'good' : 'evil') : waiting?.alignment ? G.teamAlignment(def.team) : G.knownSide(state, seat, def.id);
	return { id: def.id, name: def.name, ability: def.ability, team };
}

// ---- one night wake -----------------------------------------------------------------------

/** What the evil team learns of each other on the first night (7+ players). */
function evilKnowledge(state: GameState, kind: string, seat: SeatId | null): Section[] {
	return [...evilTeam(state, kind, seat), ...snitched(state, kind, seat), ...damselWord(state, kind, seat)];
}
/** With a Snitch in play, each Minion learns three characters that are not, on their first wake. */
function snitched(state: GameState, kind: string, seat: SeatId | null): Section[] {
	if (seat === null || state.night?.n !== 1 || !G.wakesPlayer(kind) || kind === G.DEMON_INFO || !state.bluffs.length) return [];
	const c = state.seats[seat].character;
	if (kind !== G.SUMMONER_INFO && (G.teamOf(state, c) !== 'minion' || c === 'marionette' || !state.seats.some((x) => G.abilityWorks(state, x.id, 'snitch')))) return [];
	return [{ title: 'Not in play', lines: state.bluffs.map((b) => charName(state, b)), style: 'big', roles: [...state.bluffs] }];
}
/** The Minions know that there is a Damsel, at any size of table: on their first wake, or the night somebody becomes one. (Not the Marionette, who thinks they are good.) */
function damselWord(state: GameState, kind: string, seat: SeatId | null): Section[] {
	if (seat === null || !G.wakesPlayer(kind) || G.teamOf(state, state.seats[seat].character) !== 'minion' || state.seats[seat].character === 'marionette') return [];
	const d = state.seats.find((x) => x.character === 'damsel');
	if (!d || !(state.night?.n === 1 || state.night?.changed?.some((c) => c.seat === d.id))) return [];
	return [{ title: 'A Damsel is in play', lines: ['By day, a Minion may say aloud who it is. If the first guess is right, you win. A wrong one is wasted.'], style: 'note' }];
}
function evilTeam(state: GameState, kind: string, seat: SeatId | null): Section[] {
	const demon = state.seats.filter((x) => G.teamOf(state, x.character) === 'demon');
	const minions = state.seats.filter((x) => G.teamOf(state, x.character) === 'minion');
	// The Magician: the Demon takes them for a Minion, and the Minions for another Demon.
	const tricks = G.magicians(state), withTricks = (xs: typeof demon) => state.seats.filter((x) => xs.includes(x) || tricks.includes(x.id));
	const big = G.evilLearnEachOther(state.seats.filter((x) => !x.traveller).length) || !!state.fabled?.some((f) => f.id === 'toymaker');
	// The Poppy Grower: nobody evil learns who the others are until they die, and then as if it were the first night.
	const late = seat !== null && G.wakesPlayer(kind) && !!state.news?.some((q) => q.seat === seat && q.words?.includes('poppy-grower')), dark = !late && G.poppies(state);
	const isDemon = kind === G.DEMON_INFO || (seat !== null && G.wakesPlayer(kind) && kind !== G.NEW_DEMON && (late || (state.night?.n === 1 && G.charDef(G.getScript(state.scriptId), state.seats[seat].character).firstNight !== null)) && G.teamOf(state, state.seats[seat].character) === 'demon');
	// The Demon alone knows the Marionette; the other Minions do not, and the Marionette itself thinks it is good.
	if (isDemon) {
		// (a small table: the Marionette alone)
		if (!big && tricks.length && !dark && minions.some((m) => m.character === 'marionette')) return [{ title: 'Your Marionette', lines: ['It is one of your two neighbours.'], style: 'note' }];
		if (!big) return dark || !minions.some((m) => m.character === 'marionette') ? [] : [{ title: 'Your Minions', lines: minions.filter((m) => m.character === 'marionette').map((m) => `${m.name} (the Marionette)`), style: 'big' }];
		// (Legion: the others of them. With the Magician about, whom they are not: the good players, but for the Magician)
		if (seat !== null && state.seats[seat].character === 'legion') return [
			...(dark ? [] : [tricks.length ? { title: 'These are good', lines: state.order.map((x) => state.seats[x]).filter((x) => x.alignment === 'good' && !tricks.includes(x.id)).map((x) => x.name), style: 'big' as const } : { title: 'Legion too', lines: demon.filter((x) => x.id !== seat).map((x) => x.name), style: 'big' as const }]),
			...(late || !state.bluffs.length ? [] : [{ title: 'Not in play', lines: state.bluffs.map((b) => charName(state, b)), style: 'big' as const, roles: [...state.bluffs] }])
		];
		return [
			...(dark ? [] : [{ title: 'Your Minions', lines: withTricks(minions).map((m) => m.name + (m.character === 'marionette' && !tricks.length ? ' (the Marionette)' : '')), style: 'big' as const }]),
			// (the official jinx: with the Magician alive, which neighbour it is they are not told)
			...(!dark && tricks.length && minions.some((m) => m.character === 'marionette') ? [{ title: 'Your Marionette', lines: ['It is one of your two neighbours.'], style: 'note' as const }] : []),
			...(late || !state.bluffs.length ? [] : [{ title: 'Not in play', lines: state.bluffs.map((b) => charName(state, b)), style: 'big' as const, roles: [...state.bluffs] }])
		];
	}
	// An evil Traveller who joins is shown the Demon (and no one else).
	if (kind === G.TRAVELLER_INFO) return [{ title: 'Your Demon', lines: demon.map((d) => d.name), style: 'big' }];
	const learn = (state.night?.n === 1 && !dark && big) || late;
	if (!learn || seat === null || G.teamOf(state, state.seats[seat].character) !== 'minion' || state.seats[seat].character === 'marionette') return [];
	const others = minions.filter((m) => m.id !== seat && m.character !== 'marionette');
	const alone = !demon.length && !tricks.length;
	return [
		state.monsta ? { title: 'The Demon is Lil\u2019 Monsta', lines: ['Nobody has the character. Each night the Minions choose who minds it, and that Minion is the Demon.'], style: 'note' } : alone ? { title: 'There is no Demon yet', lines: [state.seats[seat].character === 'summoner' ? 'You make one, on the third night.' : state.seats.some((x) => x.character === 'summoner') ? 'One of you, the Summoner, makes one on the third night.' : 'One is made on the third night, if somebody good lives to do it.'], style: 'note' } : { title: 'Your Demon', lines: withTricks(demon).map((d) => d.name), style: 'big' },
		...(others.length ? [{ title: 'Fellow Minions', lines: others.map((m) => m.name), style: 'big' as const }] : [])
	];
}

const YESNO_QUESTION: Record<string, string> = { flowergirl: 'Did a Demon vote today?', 'town-crier': 'Did a Minion nominate today?' };

/** The information pages for an answer the Storyteller has chosen. */
export function infoSections(state: GameState, kind: string, info: Info): Section[] {
	const nm = (id: SeatId) => nameOf(state, id);
	const cn = (id: CharacterId) => charName(state, id);
	switch (info.kind) {
		case 'pair': return [{ title: 'You learn', lines: ['One of these is the'], style: 'note' }, { title: '', lines: [cn(info.character)], style: 'big', roles: [info.character] }, { title: 'They are', lines: info.players.map(nm), style: 'big' }];
		case 'none': return [{ title: 'You learn', lines: ['No Outsiders'], style: 'big' }, { title: '', lines: ['are in play'], style: 'note' }];
		case 'number': return [{ title: 'You learn', lines: [kind === 'chef' ? 'Pairs of evil players sitting together' : 'Of your living neighbours, evil'], style: 'note' }, { title: '', lines: [String(info.value)], style: 'big' }];
		case 'fortune': return [{ title: 'You learn', lines: [`Is ${nm(info.players[0])} or ${nm(info.players[1])} the Demon?`], style: 'note' }, { title: '', lines: [info.yes ? 'Yes' : 'No'], style: 'big' }];
		case 'riddle': return [...(info.players.length ? [{ title: 'You chose', lines: info.players.map((x) => nameOf(state, x)), style: 'big' as const }] : []), { title: 'The answer', lines: [info.text], style: 'big' }, { title: '', lines: ['What was asked, you do not know. Each day you may guess at your ability.'], style: 'note' }];
		case 'winning': return [{ title: 'The Storyteller thinks', lines: [info.side === 'neither' ? 'Neither team' : info.side === 'good' ? 'Good' : 'Evil'], style: 'big' }, { title: '', lines: ['is winning'], style: 'note' }];
		case 'character': return [{ title: 'You learn', lines: [kind === 'pixie' ? 'Somebody is' : kind === 'king' ? 'Alive tonight' : 'Executed today'], style: 'note' }, { title: '', lines: [cn(info.character)], style: 'big', roles: [info.character] }];
		case 'reveal': return [{ title: 'You learn', lines: [nm(info.player)], style: 'big' }, { title: '', lines: ['is the'], style: 'note' }, { title: '', lines: [cn(info.character)], style: 'big', roles: [info.character] }];
		case 'woke': return [{ title: 'You learn', lines: [`Of ${nm(info.players[0])} and ${nm(info.players[1])}, woke tonight`], style: 'note' }, { title: '', lines: [String(info.value)], style: 'big' }];
		case 'characters': return [{ title: 'Outsiders in play', lines: info.characters.length ? info.characters.map(cn) : ['None'], style: 'big', roles: info.characters.length ? [...info.characters] : undefined }];
		case 'yesno': return [{ title: 'You learn', lines: [YESNO_QUESTION[kind] ?? ''], style: 'note' }, { title: '', lines: [info.yes ? 'Yes' : 'No'], style: 'big' }];
		case 'dream': return [{ title: 'You learn', lines: [nm(info.player)], style: 'big' }, { title: '', lines: ['is one of'], style: 'note' }, { title: '', lines: info.characters.map(cn), style: 'big', roles: [...info.characters] }];
		case 'players': return [{ title: kind === 'knight' ? 'Neither of these is the Demon' : 'One of these is the Demon', lines: info.players.map(nm), style: 'big' }];
		case 'seen': return [{ title: kind === 'bounty-hunter' ? 'This player is evil' : kind === 'steward' ? 'This player is good' : kind === 'choirboy' ? 'The Demon that killed the King' : kind === 'high-priestess' ? 'The player to talk to' : 'You are shown', lines: [nm(info.player)], style: 'big' }];
		case 'side': if (kind === 'cult-leader') return [{ title: 'From tonight', lines: [info.good ? 'You are good' : 'You are evil'], style: 'big' }, { title: '', lines: ['as one of your living neighbours is'], style: 'note' }]; return [{ title: 'You learn', lines: [`Is ${nm(info.player)} good or evil?`], style: 'note' }, { title: '', lines: [info.good ? 'Good' : 'Evil'], style: 'big' }];
		case 'way': return [{ title: 'You learn', lines: ['The nearest evil player to you sits'], style: 'note' }, { title: '', lines: [info.clockwise ? 'Clockwise' : 'Anticlockwise'], style: 'big' }];
		case 'trio': return [{ title: 'One of these is evil', lines: info.players.map(nm), style: 'big' }];
		case 'secret': return state.seats[G.nextStep(state)?.seat ?? -1]?.character === 'yaggababble'
			? [{ title: 'Your phrase', lines: [`\u201c${info.text}\u201d`], style: 'big' }, { title: '', lines: ['For each time you say it in public in a day, somebody might die.'], style: 'note' }]
			: [{ title: 'Your word', lines: [`\u201c${info.text}\u201d`], style: 'big' }, { title: '', lines: ['The first good player to say it becomes evil that night.'], style: 'note' }];
		case 'same': return [{ title: 'You learn', lines: [`Are ${nm(info.players[0])} and ${nm(info.players[1])} on the same team?`], style: 'note' }, { title: '', lines: [info.yes ? 'Yes' : 'No'], style: 'big' }];
	}
}

/**
 * What a twin is shown: the other one's name, and their character unless the Storyteller chose names only. Both
 * twins are shown the same things, so neither learns more than the other.
 */
function twinSections(state: GameState, seat: SeatId): Section[] {
	return G.twinsOf(state, seat).flatMap((other): Section[] => {
		const c = state.seats[other].character;
		return [
			{ title: 'Your twin', lines: [nameOf(state, other)], style: 'big' },
			...(state.twinNamesOnly ? [] : [{ title: '', lines: [charName(state, c)], style: 'big' as const, roles: [c] }])
		];
	});
}

/** The Spy's view: every seat as the grimoire holds it, and the bluffs. */
function grimoire(state: GameState): Wake['grimoire'] {
	const tricks = G.magicians(state);
	const lines = state.order.map((id) => {
		const s = state.seats[id];
		const flags: string[] = [];
		if (!s.alive) flags.push(s.ghostVote ? '†' : '×');
		if (G.isPoisoned(state, id)) flags.push('P');
		if (s.character === 'drunk') flags.push('D');
		if (s.character === 'marionette') flags.push('M');
		if (state.redHerring === id) flags.push('R');
		const notes: string[] = [];
		if (s.character !== s.believes) notes.push(`thinks: ${charName(state, s.believes)}`);
		if (G.butlerMaster(state) === id) notes.push("Butler's master");
		if (G.safeFromDemon(state, id)) notes.push('Monk protects');
		// (the official jinxes: with the Magician about, their token and the Demon's are taken away first)
		if (tricks.length && (tricks.includes(id) || G.teamOf(state, s.character) === 'demon')) return { name: s.name, character: 'No token', evil: false, flags: [], notes: [] };
		return { name: s.name, character: charName(state, s.character), evil: s.alignment === 'evil', flags, notes };
	});
	return { lines, bluffs: state.bluffs.map((b) => charName(state, b)) };
}

/**
 * The pages for the next wake. `answer` is the information the Storyteller
 * has settled on, if any (for roles that learn something); `characters`,
 * whom one who names a character may choose from on their own phone.
 */
export function wakeFor(state: GameState, step: G.NightStep, answer: Info | null = null, characters: CharacterId[] = []): Wake {
	const kind = step.kind;
	// A character that changed and has not been told yet: this wake tells it, whatever else the wake is for.
	const changed = step.seat !== null && kind !== G.NEW_DEMON && G.wakesPlayer(kind) ? G.changeNews(state, step.seat) : null;
	const role = changed ? state.seats[changed.seat].believes : stepRole(state, kind, step.seat);
	const def = G.charDef(script(state), role);
	// ("now" only to someone who knew what they were before: not on a first wake of the first night)
	const knew = !!changed && ((state.night?.n ?? 0) > 1 || !!state.night?.done.some((d) => Number(d.split(':')[1]) === changed.seat));
	const sections: Section[] = [{ title: 'You are', lines: [kind === G.NEW_DEMON || knew ? `now the ${def.name}` : `the ${def.name}`], style: 'big' }];
	if (kind === G.EXORCISED && step.seat !== null) {
		const ex = state.effects.find((e) => e.kind === 'exorcised' && e.target === step.seat);
		if (ex?.by != null) sections.push({ title: 'The Exorcist chose you', lines: [nameOf(state, ex.by)], style: 'big' }, { title: '', lines: ['You do not act tonight.'], style: 'note' });
	}
	if (role === 'pixie' && !changed && kind !== 'pixie' && G.CATALOG.some((c) => c.id === kind)) sections.push({ title: 'Your wish has come true', lines: [`You have the ability of the ${charName(state, kind)}.`], style: 'note' });
	if (role === 'cannibal' && !changed && kind !== 'cannibal' && G.CATALOG.some((c) => c.id === kind)) sections.push({ title: 'What you ate is at work', lines: ['You have the ability of the last player executed. Which that is, you are not told.'], style: 'note' });
	if (step.seat !== null && G.wakesPlayer(kind)) for (const x of state.news?.find((q) => q.seat === step.seat)?.sees ?? []) sections.push({ title: `The ${charName(state, x.as)} is`, lines: [nameOf(state, x.seat)], style: 'big' });
	if (step.seat !== null && G.wakesPlayer(kind)) for (const x of new Set(state.news?.find((q) => q.seat === step.seat)?.words ?? [])) {
		if (x === 'widow') sections.push({ title: 'A Widow is in play', lines: ['They saw who everybody is, and have poisoned somebody. You are not told who they are, nor whom they poisoned.'], style: 'note' });
		if (x === 'lil-monsta' && state.monsta?.seat != null) sections.push(state.monsta.seat === step.seat ? { title: 'You mind Lil\u2019 Monsta', lines: ['You are the Demon while you do. If you die, the Demon is dead.'], style: 'big' } : { title: 'Minding Lil\u2019 Monsta', lines: [nameOf(state, state.monsta.seat)], style: 'big' });
		if (x === 'courtier') sections.push({ title: 'The Courtier chose the Vizier', lines: ['You have no ability for three nights and three days. You still cannot die by day.'], style: 'note' });
		if (x === 'barista-sober') sections.push({ title: 'The Barista: number 1', lines: ['Until dusk you are sober and healthy, and what you are told is true.'], style: 'note' });
		if (x === 'barista-twice') sections.push({ title: 'The Barista: number 2', lines: ['Until dusk your ability works twice. If you wake for it tonight, you wake for it again.'], style: 'note' });
		if (x === 'ogre-evil') sections.push({ title: 'The one you chose', lines: ['They count as evil to you: you are evil.'], style: 'note' });
		if (x === 'ate-butler' || x === 'ate-zealot') sections.push({ title: 'What you ate', lines: [`You have the ability of the ${charName(state, x.slice(4))}.`], style: 'note', roles: [x.slice(4)] });
		if (x === 'preacher') sections.push({ title: 'The Preacher chose you', lines: ['You have no ability while the Preacher has theirs.'], style: 'note' });
	}
	const told = step.seat !== null && G.wakesPlayer(kind) ? state.news?.find((q) => q.seat === step.seat) : undefined;
	if (told?.turned) sections.push({ title: 'From tonight', lines: [`You are ${told.turned}`], style: 'big' }, { title: '', lines: ['You said the word that turns whoever says it. You win with the evil team now. Your character and ability are the same.'], style: 'note' });
	if (told?.gains) sections.push({ title: 'You have another ability', lines: [charName(state, told.gains)], style: 'big', roles: [told.gains] }, { title: '', lines: [G.charDef(script(state), told.gains).ability], style: 'text' });
	const extra = step.seat !== null && !changed && (state.seats[step.seat].gained?.character === kind || (state.seats[step.seat].character === 'hermit' && kind !== state.seats[step.seat].believes) || G.giftWake(state, step.seat) === kind) && kind !== state.seats[step.seat].character && G.CATALOG.some((c) => c.id === kind);
	if (extra) sections.push({ title: 'This is for', lines: [`Your other ability: the ${charName(state, kind)}.`], style: 'note' });
	const me = step.seat === null ? null : state.seats[step.seat];
	// The Alchemist's Minion ability: said on every wake of theirs.
	if (me?.believes === 'alchemist' && me.gained && G.wakesPlayer(kind)) {
		const c = me.gained.character;
		sections.push({ title: 'You have the ability of', lines: [charName(state, c)], style: 'big', roles: [c] }, { title: '', lines: [c === 'boffin' ? 'The Demon has a good character\u2019s ability by you. You are not told which.' : c === 'mastermind' ? 'It does nothing for you; but there is no Mastermind in play.' : c === 'marionette' ? 'It does nothing for you; but there is a Marionette in play.' : ['spy', 'widow', 'wraith'].includes(c) ? `It does nothing for you; but there is a ${charName(state, c)} in play. After an execution you may guess aloud who: if you are right, the Demon must choose them that night.` : c === 'summoner' ? 'There is no Demon. On the third night you choose which Demon there is to be, but not who. Die before then, and evil wins.' : G.charDef(script(state), c).ability], style: 'text' });
	}
	// What the Boffin gives the Demon: both are told.
	const given = step.seat !== null && G.wakesPlayer(kind) && kind !== G.LUNATIC && kind !== G.LUNATIC_INFO ? G.giftWake(state, step.seat) : null;
	if (given && (kind === given || kind === G.NEW_DEMON || told?.words?.includes('boffin'))) sections.push({ title: 'The Boffin gives you', lines: [charName(state, given)], style: 'big', roles: [given] }, { title: '', lines: [`You have this ability as well, even drunk or poisoned, while the Boffin is alive and well. ${G.charDef(script(state), given).ability}`], style: 'text' });
	if (me?.character === 'boffin' && state.gift && (kind === 'boffin' || changed)) sections.push({ title: 'The Demon also has the ability of', lines: [charName(state, state.gift)], style: 'big', roles: [state.gift] }, { title: '', lines: [G.charDef(script(state), state.gift).ability], style: 'text' });
	if (kind === G.LIFE && state.night?.hadikhia) sections.push({ title: 'The Al-Hadikhia chose', lines: state.night.hadikhia.seats.map((x) => nameOf(state, x)), style: 'big' });
	if (kind === G.CAST && step.seat !== null) {
		const have = state.seats.filter((x) => G.teamOf(state, x.character) === 'minion');
		if (have.length) sections.push({ title: 'Your Minions so far', lines: have.map((x) => `${x.name}, the ${charName(state, x.character)}`), style: 'text' });
	}
	if (kind === G.SHEARS) sections.push({ title: 'The Barber is dead', lines: ['You may have two players swap characters. Each keeps their own side, and is told who they are now. You may be one of the two.'], style: 'note' });
	if (kind === G.TEA) sections.push({ title: 'The Hatter is dead', lines: ['You may become another ' + (G.teamOf(state, state.seats[step.seat!].character) === 'demon' ? 'Demon' : 'Minion') + ', with all it can do' + (G.mustTurn(state, step.seat!) ? '. Another Minion has just become who you were, so you cannot stay as you are.' : ', or stay as you are.')], style: 'note' });
	if (changed?.dealt) sections.push({ title: 'The Kazali chose you', lines: [`You were dealt the ${charName(state, changed.dealt)}. Nobody is, now, so you may well say you are.`], style: 'note' });
	if (kind === 'wraith' && step.seat !== null) {
		const saw = G.wraithSees(state, step.seat);
		sections.push(saw.length ? { title: 'Awake tonight', lines: saw.map((x) => nameOf(state, x.seat)), style: 'big' } : { title: 'Awake tonight', lines: ['You did not see anybody wake.'], style: 'note' });
		const chose = saw.flatMap((x) => x.chose.map((c) => `${nameOf(state, x.seat)} chose ${[...c.targets.map((t) => (t === x.seat ? 'themself' : nameOf(state, t))), ...(c.character ? G.several(c.character).map((x) => `the ${charName(state, x)}`) : [])].join(' and ') || 'nobody'}.`));
		if (chose.length) sections.push({ title: '', lines: chose, style: 'text' });
	}
	const fears = step.seat !== null && G.wakesPlayer(kind) ? state.news?.find((q) => q.seat === step.seat)?.fears : undefined;
	if (fears !== undefined) sections.push({ title: 'The Fearmonger chose', lines: [nameOf(state, fears)], style: 'big' }, { title: '', lines: ['You cannot have them executed at once.'], style: 'note' });
	const side = step.seat === null ? G.teamAlignment(def.team) : G.knownSide(state, step.seat, def.id);
	const team: Section = { title: 'Your team', lines: [side === 'evil' ? 'Evil' : 'Good'], style: 'big' };
	// A side that is not the character's usual one (a good player made a Minion or the Demon) is always said.
	const odd = side !== G.teamAlignment(def.team);
	if (state.night?.n === 1) {
		sections.push({ title: 'Your ability', lines: [def.ability], style: 'text' });
		sections.push(team);
	} else if (changed) {
		sections.push({ title: 'Your ability', lines: [def.ability], style: 'text' });
		// Otherwise a team is stated only where the change itself changed it, and never to one who does not know what they are.
		if ((changed.alignment || odd) && !G.isUnaware(state.seats[changed.seat])) sections.push(team);
	} else if (kind === G.NEW_DEMON && state.night?.made?.some((m) => m.seat === step.seat && m.acts)) sections.push({ title: 'The Summoner chose you', lines: ['You are the Demon now. The other evil players are not told who you are, nor you who they are.'], style: 'note' }, { title: 'Your ability', lines: [def.ability], style: 'text' }, team);
	else if (kind === G.NEW_DEMON && odd) sections.push(team);
	sections.push(...evilKnowledge(state, kind, step.seat));
	if (step.id.endsWith(':again')) sections.unshift({ title: 'Once more', lines: ['The Barista has you act twice.'], style: 'note' });
	const wake: Wake = { id: `${state.night?.n ?? 0}:${step.id}`, seat: step.seat, role, sections };
	if (extra) wake.as = kind;
	if ((role === 'cannibal' || role === 'pixie') && kind !== role && G.CATALOG.some((c) => c.id === kind)) wake.as = kind;
	if (kind === G.TEA) wake.as = 'hatter';
	if (kind === G.SHEARS) wake.as = 'barber';
	if (kind === 'lil-monsta') wake.as = kind;
	const foundOut = (s: GameState) => (s.effects.some((e) => e.kind === 'demon-must' && e.by !== null && s.seats[e.by].character === 'alchemist') ? 'The Alchemist guessed right' : 'The Magician found the Wraith out');
	const need = playerPicks(kind, state, step.seat);
	if (need && !answer) {
		wake.pick = {
			count: need,
			prompt: pickPrompt(state, kind, step.seat),
			allowed: state.order.filter((id) => pickAllowed(state, kind, step.seat, id))
		};
		if (G.stepAction(kind) === 'choose') {
			const spec = G.pickSpec(state, kind, step.seat);
			// (the last of the Minions, where nobody else would: theirs to mind, and there is nothing to choose)
			if (kind === 'lil-monsta' && spec.onlySelf && !spec.noneAllowed) wake.pick.prompt = 'Nobody else took Lil\u2019 Monsta: you mind it tonight. Tap yourself';
			else if (spec.onlySelf) { wake.pick.choice = kind === 'lil-monsta' ? { yes: 'I mind it', no: 'Not I' } : kind === G.LIFE ? { yes: 'I live', no: 'I die' } : { yes: 'Drunk: votes are open', no: 'Sober: votes are secret' }; wake.pick.allowed.push(NO); }
			if (spec.must !== undefined) { wake.pick.must = spec.must; wake.pick.prompt += `. ${foundOut(state)}: tonight ${nameOf(state, spec.must)} must be ${spec.count > 1 ? 'one of them' : 'the one'}`; }
		}
		if (G.stepAction(kind) === 'tell') wake.followUp = true;
		if (kind === 'seamstress' || (G.stepAction(kind) === 'choose' && G.pickSpec(state, kind, step.seat).noneAllowed && !wake.pick.choice)) wake.pick.optional = true;
	}
	if (kind === 'amnesiac' && wake.pick && step.seat !== null) {
		wake.pick.prompt = `Choose ${wake.pick.count === 1 ? 'a player' : wake.pick.count === 2 ? 'two players' : 'three players'}. You are not told why`;
		if (G.riddleOf(state, step.seat)?.rule?.when === 'once') { wake.pick.optional = true; wake.pick.prompt = `Once a game: ${wake.pick.prompt.replace(/^C/, 'c')}. Or keep it for another night`; }
	}
	if (kind === 'wizard' && !answer) {
		const wishes = [...G.WISHES, G.OWN_WISH].map(({ id, name, text, needs }) => ({ id, name, text, needs }));
		wake.pick = { count: 0, optional: true, prompt: 'Once a game, you may make a wish. It may not be granted. If it is, it may have a price, and leave a clue.', allowed: state.order.filter((x) => x !== step.seat), characters: wishes.map((x) => x.id), wishes };
	}
	const names = !answer && characters.length && step.seat !== null ? G.pickSpec(state, kind, step.seat).character : undefined;
	const asks = kind === G.LUNATIC && step.seat !== null ? state.seats[step.seat].believes : kind;
	const named = names ? G.pickSpec(state, kind, step.seat!).mustName : undefined;
	if (names === 'instead' && asks === 'ojo') wake.pick = { count: 0, prompt: PICK_PROMPT.ojo + (named ? `. ${foundOut(state)}: tonight it must be the ${G.charDef(G.getScript(state.scriptId), named).name}` : ''), allowed: [], characters: named ? [named] : characters };
	else if (names === 'instead' && (kind === G.TEA || kind === 'engineer' || kind === 'summoner')) {
		const n = G.pickSpec(state, kind, step.seat).minions, early = kind === 'summoner' && G.pickSpec(state, kind, step.seat).noneAllowed;
		wake.pick = { count: 0, allowed: [], characters, ...((kind === 'summoner' && !early) || (kind === G.TEA && G.mustTurn(state, step.seat!)) ? {} : { optional: true }), ...(n === undefined ? {} : { minions: n }), ...(kind === G.TEA && !G.mustTurn(state, step.seat!) ? { keep: 'Stay as I am' } : {}),
			prompt: kind === G.TEA ? (G.mustTurn(state, step.seat!) ? 'Choose who you become: you cannot stay as you are.' : 'Choose who you become, or stay as you are.') : kind === 'summoner' ? `${step.seat !== null && state.seats[step.seat].character === 'alchemist' ? 'Choose' : 'The Poppy Grower lives, so you choose'} the Demon, but not who it is.` : `Once a game: choose the Demon there is to be, or ${n === 1 ? 'the Minion' : `all ${n} Minions`}. The players stay evil; who they are changes. Or keep it for another night.` };
	}
	else if (names === 'instead') wake.pick = { count: 0, prompt: kind === 'courtier' ? 'Choose a character, once a game: whoever has it is drunk for three nights and three days. Or keep it for another night.' : 'Choose the character whose ability you take, once a game; or keep it for another night.', allowed: [], characters, optional: true };
	else if (names === 'required' && wake.pick) Object.assign(wake.pick, { characters, prompt: kind === 'summoner' && wake.pick.optional ? 'The Pukka may be summoned a night early. Choose a player and the Pukka, or wait for the third night.' : WITH_NAME[G.byHand(kind)] ?? wake.pick.prompt });
	if (wake.pick?.characters && step.seat !== null) {
		const only = Object.fromEntries(wake.pick.characters.flatMap((c) => { const at = G.suits(state, step.kind, step.seat, c); return at ? [[c, at] as const] : []; }));
		if (Object.keys(only).length) wake.pick.only = only;
	}
	if (answer) wake.info = infoSections(state, kind, answer);
	// Twins learn each other: on their wakes of the first night, and on the wake that gives them a new pairing.
	if (step.seat !== null && G.wakesPlayer(kind) && (state.night?.n === 1 || G.hasNews(state, step.seat))) {
		const twin = twinSections(state, step.seat);
		if (twin.length) wake.twin = twin;
	}
	if ((kind === 'spy' || kind === 'widow') && !G.poppies(state)) wake.grimoire = grimoire(state);
	return wake;
}
