/**
 * sim.ts - a robot Storyteller and robot players, playing whole games at
 * random (Trouble Brewing and Bad Moon Rising), with the rules checked after
 * every event.
 *
 * The robots mostly play sensibly (wake in order, nominate, vote) but now and
 * then try something illegal, to make sure the engine refuses it. When the
 * engine asks the Storyteller a question (does the Mayor's death bounce?
 * which Minion catches the starpass? who is the Sailor's drunk?), the robot
 * answers at random.
 *
 * Everything is seeded: the same seed plays the same game. When a check
 * fails, `shrink` cuts the game down to the fewest commands that still fail.
 *
 * The checks (see Checker) are the rules written a second way, independent
 * of how engine.ts implements them, so a slip in either shows up. The
 * robots may use the engine's helpers (they only propose); the checker may not.
 */
import { readFileSync } from 'node:fs';
import {
	emptyState, perform, reduce, replay, nextStep, nightSteps, stepAction, getScript, customScriptId, CATALOG, isModelled, randomDeal, rng, pickSpec,
	living, infoCandidates, teamAlignment, charDef, canRegisterAsTeam, baseComposition, NEW_DEMON, plagueOptions, plagueSeats,
	ALL_RULES, HEATS, WISHES, heatOf, outcomes, ruleChooses, sayRule
} from '../../src/core/index.ts';
import type { Command, GameEvent, GameState, Info, Rule, SeatId, Script } from '../../src/core/index.ts';
import { publicView, cardFor, wakeFor } from '../../src/net/views.ts';
import { announce } from '../../src/net/announce.ts';

const NAMES = 'Ada Bram Cael Dorn Esme Fenn Gwen Hal Isolde Jory Kit Lior Maud Ned Orla'.split(' ');
/** A game that has not ended after this many commands is called a draw (and counted). */
const MAX_COMMANDS = 1500;
/** Trouble Brewing with the Marionette among its Minions: the robots play it too. */
const TB_MARIONETTE = customScriptId([...getScript('trouble-brewing').characters.map((c) => c.id), 'marionette']);
/** The scripts the robots play, by name. */
export const SIM_SCRIPTS = ['trouble-brewing', 'bad-moon-rising', 'sects-and-violets', TB_MARIONETTE];

export interface Violation {
	rule: string;
	detail: string;
	/** How many commands had been accepted when it happened. */
	at: number;
}

export interface Played {
	seed: number;
	scriptId: string;
	/** The accepted commands, in order: replaying them rebuilds the game. */
	commands: Command[];
	state: GameState;
	violations: Violation[];
	refusals: number;
	/** What happened, for coverage: event types and notable interactions. */
	stats: Record<string, number>;
}

// ---- the robots -----------------------------------------------------------------

type Rand = () => number;
const pick = <T>(xs: T[], r: Rand): T => xs[Math.floor(r() * xs.length)];
const chance = (p: number, r: Rand) => r() < p;
const seats = (s: GameState) => s.seats.map((x) => x.id);
const alive = (s: GameState) => living(s).map((x) => x.id);
const scriptOf = (s: GameState) => getScript(s.scriptId);

function openNomination(s: GameState) {
	if (!s.day || s.day.executed !== null) return null;
	const last = s.day.nominations[s.day.nominations.length - 1];
	return last && last.votes === null ? last : null;
}

/** Players whose characters make for the trickiest rulings: the robots aim at them more often. */
const TRICKY = new Set([
	'saint', 'slayer', 'virgin', 'soldier', 'mayor', 'monk', 'recluse', 'spy', 'scarlet-woman', 'ravenkeeper', 'butler', 'poisoner',
	'goon', 'fool', 'tea-lady', 'sailor', 'grandmother', 'moonchild', 'tinker', 'pacifist', 'minstrel', 'zombuul', 'lunatic', 'innkeeper', 'professor', 'gossip',
	'gunslinger', 'judge', 'voudon', 'bureaucrat', 'thief', 'deviant', 'klutz', 'mutant', 'sweetheart', 'barber', 'sage', 'evil-twin', 'witch', 'vortox', 'fang-gu', 'vigormortis', 'no-dashii', 'philosopher', 'snake-charmer'
]);
const interesting = (s: GameState) => s.seats.filter((x) => TRICKY.has(x.character)).map((x) => x.id);

/** The robot Storyteller's next command. */
export function propose(s: GameState, r: Rand): Command {
	if (s.phase.kind === 'night') return proposeNight(s, r);
	if (s.phase.kind === 'day') return proposeDay(s, r);
	return { type: 'note', text: 'idle' };
}

function proposeNight(s: GameState, r: Rand): Command {
	const step = nextStep(s);
	if (!step) return { type: 'end-night' };
	if (chance(0.02, r)) return { type: 'skip', reason: 'the robot skips' };
	if (chance(0.02, r)) return { type: 'end-night' }; // too early: must be refused
	if (chance(0.003, r) && s.seats.some((x) => x.character === 'evil-twin')) return { type: 'set-twin-info', namesOnly: chance(0.5, r) };
	if (chance(0.01, r) && s.seats.some((x) => x.character === 'tinker' && x.alive)) return { type: 'tinker', seat: s.seats.find((x) => x.character === 'tinker')!.id };
	if (s.night?.arbitrary && chance(0.3, r)) return { type: 'storyteller-kill', seat: pick(seats(s), r) };
	if (chance(0.01, r) && s.seats.some((x) => x.character === 'mutant' || x.character === 'cerenovus')) return { type: 'madness', seat: pick(alive(s), r) }; // at night too
	if (chance(0.005, r)) return { type: 'storyteller-kill', seat: pick(seats(s), r) }; // mostly refused
	const action = stepAction(step.kind);
	// The Storyteller's hand takes the red herring away now and then, and sometimes sets it before the Fortune Teller
	// is answered (else the answer itself must be asked for one).
	if (s.redHerring !== null && s.seats.some((x) => x.character === 'fortune-teller') && chance(0.005, r)) return { type: 'set-red-herring', seat: null };
	if (step.kind === 'fortune-teller' && s.redHerring === null && chance(0.3, r)) return { type: 'set-red-herring', seat: pick(seats(s), r) };
	if (step.kind === 'amnesiac-hand' && !s.riddles?.some((x) => x.seat === step.seat) && chance(0.95, r)) return riddle(step.seat!, r);
	if (action === 'acknowledge') return chance(0.97, r) ? { type: 'acknowledge' } : { type: 'choose', target: 0 };
	if (action === 'choose') return proposeChoice(s, step.kind, step.seat!, r);
	const own = step.kind === 'amnesiac' ? s.riddles?.find((x) => x.seat === step.seat)?.rule : undefined;
	// Information: the robot picks from the Storyteller's suggestions (true ones, and false ones when drunk or poisoned).
	const chosen = own ? [...seats(s)].sort(() => r() - 0.5).slice(0, ruleChooses(own)) : step.kind === 'fortune-teller'
		? twoDifferent(seats(s), r)
		: step.kind === 'ravenkeeper' || step.kind === 'village-idiot' ? [pick(seats(s), r)]
		: step.kind === 'chambermaid' ? twoDifferent(alive(s).filter((x) => x !== step.seat).concat(alive(s).length > 2 ? [] : seats(s)), r)
		: step.kind === 'dreamer' ? [pick(seats(s).filter((x) => x !== step.seat), r)]
		: step.kind === 'seamstress' ? twoDifferent(seats(s).filter((x) => x !== step.seat), r) : [];
	// A number, any number, for the counting roles.
	if (['clockmaker', 'oracle', 'juggler', 'mathematician'].includes(step.kind) && chance(0.3, r)) return { type: 'tell', info: { kind: 'number', value: Math.floor(r() * 5) } };
	if (chance(0.06, r)) return { type: 'tell', info: garbage(s, r), override: chance(0.5, r) };
	// Any number at all for a counting role, to test that every true number is accepted.
	if ((step.kind === 'chef' || step.kind === 'empath') && chance(0.25, r)) return { type: 'tell', info: { kind: 'number', value: Math.floor(r() * 4) } };
	if (step.kind === 'chambermaid' && chance(0.3, r)) return { type: 'tell', info: { kind: 'woke', players: chosen as [SeatId, SeatId], value: Math.floor(r() * 3) } };
	const cands = infoCandidates(s, step.kind, step.seat!, chosen);
	if (!cands.length) return { type: 'skip', reason: 'no information to give' };
	return { type: 'tell', info: pick(cands, r).info };
}

/** An ability for an Amnesiac: any that can be put together, or one in words alone. */
const riddle = (seat: SeatId, r: Rand): Command => (chance(0.12, r) ? { type: 'amnesiac-set', seat, name: '', text: 'If you die at night, you learn one Minion.' } : ((rule) => ({ type: 'amnesiac-set', seat, name: 'Made up', text: sayRule(rule), rule }) as Command)(pick([...ALL_RULES], r)));
/** A choice of the shape the ability asks for, mostly sensible, sometimes not. */
function proposeChoice(s: GameState, kind: string, by: SeatId, r: Rand): Command {
	const spec = pickSpec(s, kind, by);
	if (kind.replace(/^hand-/, '') === 'wizard' && chance(0.7, r)) {
		const w = pick([...WISHES], r), odd = chance(0.05, r);
		return chance(0.15, r) ? { type: 'choose', character: odd ? 'own:' : 'own:Let nobody nominate tomorrow.' } : { type: 'choose', character: w.id, targets: Array.from({ length: w.needs + (odd ? 1 : 0) }, () => pick(seats(s), r)) };
	}
	if (spec.noneAllowed && chance(kind === 'al-hadikhia' ? 0.1 : 0.4, r)) return { type: 'choose', none: true };
	if (spec.onlySelf) return { type: 'choose', targets: [chance(0.97, r) ? by : pick(seats(s), r)] };
	if (spec.upTo) return { type: 'choose', targets: seats(s).filter(() => chance(0.4, r)).slice(0, spec.count + (chance(0.05, r) ? 1 : 0)) };
	const chars = scriptOf(s).characters.map((c) => c.id);
	// Who somebody is to be: the Kazali's Minions, the Summoner's Demon, the Engineer's choice, the Hatter's tea.
	const plain = kind.replace(/^hand-/, '');
	if (/^cast-/.test(plain) || ['tea', 'engineer', 'summoner'].includes(plain)) {
		const of = (t: string) => scriptOf(s).characters.filter((c) => c.team === t).map((c) => c.id), out = (t: string) => of(t).filter((c) => !s.seats.some((x) => x.character === c)), odd = chance(0.04, r);
		const some = (xs: string[]) => (xs.length ? pick(xs, r) : pick(chars, r));
		if (plain === 'tea') return { type: 'choose', character: odd ? pick(chars, r) : some(chance(0.7, r) ? out(teamIn(s, s.seats[by].character)) : of(teamIn(s, s.seats[by].character))) };
		if (plain === 'engineer') {
			const n = s.seats.filter((x) => teamIn(s, x.character) === 'minion').length;
			if (chance(0.45, r)) return { type: 'choose', character: some(of('demon')) };
			return { type: 'choose', character: [...of('minion')].filter((c) => c !== 'marionette' || s.seats.some((x) => x.character === c)).sort(() => r() - 0.5).slice(0, odd ? n + 1 : n).join('+') };
		}
		const to = pick(seats(s).filter((x) => odd || (plain === 'summoner' ? chance(0.1, r) || s.seats[x].alive : x !== by && teamIn(s, s.seats[x].character) !== 'minion')).concat(odd ? [] : [pick(seats(s), r)]), r);
		return { type: 'choose', ...(spec.count ? { targets: [to] } : {}), character: plain === 'summoner' ? (s.night!.n < 3 && !odd ? 'pukka' : some(out('demon'))) : some(out('minion')) };
	}
	if (spec.character === 'instead') return { type: 'choose', character: spec.mustName && chance(0.8, r) ? spec.mustName : chance(0.6, r) ? pick(s.seats, r).character : pick(chars, r) };
	// The Pit-Hag now and then makes one of the characters that raise a question or must be told something.
	const asking = chars.filter((c) => ['evil-twin', 'fortune-teller', 'drunk', 'lunatic', 'marionette'].includes(c) && !s.seats.some((x) => x.character === c));
	const pool = () => {
		if (chance(0.35, r) && interesting(s).length) return pick(interesting(s), r);
		if (spec.dead) return chance(0.85, r) && s.seats.some((x) => !x.alive) ? pick(s.seats.filter((x) => !x.alive), r).id : pick(seats(s), r);
		return chance(0.9, r) ? pick(alive(s), r) : pick(seats(s), r);
	};
	let targets: SeatId[] = [];
	if (kind === 'imp' && chance(0.12, r)) targets = [by]; // the starpass
	else for (let k = 0; k < spec.count; k++) {
		let t = k === 0 && spec.must !== undefined && chance(0.8, r) ? spec.must : pool();
		for (let tries = 0; tries < 6 && targets.includes(t); tries++) t = pool();
		targets.push(t);
	}
	if (chance(0.03, r)) targets = targets.slice(1); // the wrong number: must be refused
	const cmd: Command = { type: 'choose', targets };
	if (spec.character === 'required') {
		// The Gambler: often a right guess, sometimes not.
		cmd.character = chance(0.5, r) && targets.length ? s.seats[targets[0]].character : pick(chars, r);
		if (kind === 'pit-hag' && asking.length && chance(0.35, r)) cmd.character = pick(asking, r);
	}
	return cmd;
}

function twoDifferent(xs: SeatId[], r: Rand): [SeatId, SeatId] {
	const ys = xs.length >= 2 ? xs : [0, 1];
	const a = pick(ys, r);
	let b = pick(ys, r);
	for (let k = 0; b === a && k < 20; k++) b = pick(ys, r);
	return [a, b];
}

/** Information of any shape, true or not: the engine must judge it right. */
function garbage(s: GameState, r: Rand): Info {
	const k = Math.floor(r() * 11);
	if (chance(0.04, r)) return { kind: 'winning', side: pick(['good', 'evil', 'neither'] as const, r) };
	const ids = seats(s);
	const chars = scriptOf(s).characters;
	if (k === 0) return { kind: 'number', value: Math.floor(r() * 4) };
	if (k === 1) return { kind: 'pair', players: twoDifferent(ids, r), character: pick(chars, r).id };
	if (k === 2) return { kind: 'fortune', players: twoDifferent(ids, r), yes: chance(0.5, r) };
	if (k === 3) return { kind: 'reveal', player: pick(ids, r), character: pick(chars, r).id };
	if (k === 4) return { kind: 'woke', players: twoDifferent(ids, r), value: Math.floor(r() * 3) };
	if (k === 5) return { kind: 'characters', characters: chars.filter(() => chance(0.2, r)).map((c) => c.id) };
	if (k === 7) return { kind: 'yesno', yes: chance(0.5, r) };
	if (k === 8) return { kind: 'dream', player: pick(ids, r), characters: [pick(chars, r).id, pick(chars, r).id] };
	if (k === 9) return { kind: 'players', players: twoDifferent(ids, r) };
	if (k === 10) return { kind: 'same', players: twoDifferent(ids, r), yes: chance(0.5, r) };
	if (k === 6 && chars.some((c) => c.id === 'noble')) return { kind: 'trio', players: [pick(ids, r), pick(ids, r), pick(ids, r)] };
	return { kind: 'character', character: pick(chars, r).id };
}

/** The living to the left and right of a seat, counted here. */
function neighboursAlive(s: GameState, id: SeatId): SeatId[] {
	const i = s.order.indexOf(id), n = s.order.length, find = (d: number) => { for (let k = 1; k < n; k++) { const x = s.order[(i + d * k + n * k) % n]; if (s.seats[x].alive) return x; } return id; };
	return [...new Set([find(1), find(-1)])].filter((x) => x !== id);
}
function proposeDay(s: GameState, r: Rand): Command {
	const day = s.day!;
	const nom = openNomination(s);
	if (nom) {
		// Hands: everyone who might, at random; now and then someone who may not (which must be refused).
		// With a working Voudon only the dead and the Voudon may, and the dead need no vote token.
		const hands = seats(s).filter((id) => chance(s.seats[id].alive ? 0.5 : 0.35, r));
		if (chance(0.1, r)) return { type: 'vote', voters: hands };
		const voudon = s.seats.some((x) => working(s, x.id, 'voudon'));
		const voters = hands.filter((id) => (voudon ? !s.seats[id].alive || s.seats[id].character === 'voudon' : s.seats[id].alive || s.seats[id].ghostVote));
		return { type: 'vote', voters };
	}
	if (chance(0.03, r)) return { type: 'swap-seats', ...pairOf(seats(s), r) };
	// The Storyteller changes a player's character by hand (never a Demon, nor one whose ability has something standing).
	if (chance(0.008, r)) {
		const free = s.seats.filter((x) => !x.traveller && teamIn(s, x.character) !== 'demon' && !s.effects.some((e) => e.by === x.id));
		const others = scriptOf(s).characters.filter((c) => c.team !== 'demon');
		if (free.length && others.length) return { type: 'adjust', seat: pick(free, r).id, character: pick(others, r).id };
	}
	// (or turns one to the other side, or brings a dead one back: what an ability of the Storyteller's own making might do)
	if (chance(0.012, r)) {
		const dead = s.seats.filter((x) => !x.alive && !x.undead && !x.traveller), minions = s.seats.filter((x) => x.alive && teamIn(s, x.character) === 'minion' && x.alignment === 'evil');
		if (dead.length && chance(0.5, r)) return { type: 'adjust', seat: (dead.find((x) => teamIn(s, x.character) === 'demon') ?? pick(dead, r)).id, alive: true };
		if (minions.length) return { type: 'adjust', seat: pick(minions, r).id, alignment: 'good' };
	}
	// A dead Moonchild (or a bluffer) chooses; the Gossip speaks; the Storyteller kills the Tinker.
	// (Now and then one who has chosen tries again, which must be refused.)
	const again = chance(0.05, r);
	const mc = s.seats.find((x) => !x.alive && x.believes === 'moonchild' && (again || !s.spent.includes(`${x.id}:moonchild`)) && !s.effects.some((e) => e.kind === 'moonchild' && e.by === x.id));
	if (mc && chance(0.5, r)) return { type: 'moonchild', by: mc.id, target: chance(0.9, r) ? pick(alive(s), r) : pick(seats(s), r) };
	for (const x of s.seats) if (x.believes === 'amnesiac' && x.alive) {
		const own = s.riddles?.find((q) => q.seat === x.id);
		if (chance(own ? 0.01 : 0.2, r)) return riddle(x.id, r);
		if (own && chance(0.05, r)) { const rule = chance(0.2, r) && own.rule ? own.rule : pick([...ALL_RULES], r); return { type: 'amnesiac-guess', by: x.id, text: sayRule(rule), rule, heat: chance(0.6, r) && own.rule ? heatOf(own.rule, rule) : pick([...HEATS], r) }; }
		if (own?.rule?.when === 'day' && chance(0.2, r)) { const whom = [...seats(s)].sort(() => r() - 0.5).slice(0, ruleChooses(own.rule)), all = outcomes(s, own.rule, x.id, whom); if (all.length) return { type: 'amnesiac-ask', by: x.id, players: whom, text: pick(all.slice(0, 5), r).text }; }
	}
	const gossip = s.seats.find((x) => x.alive && x.believes === 'gossip');
	if (gossip && chance(0.15, r) && !(s.day?.gossip.some((g) => g.by === gossip.id))) return { type: 'gossip', by: gossip.id, true: chance(0.5, r) };
	if (chance(0.02, r) && s.seats.some((x) => x.character === 'tinker' && x.alive)) return { type: 'tinker', seat: s.seats.find((x) => x.character === 'tinker')!.id };
	// The Fabled: the Doomsayer called; the Ferryman's final day.
	if (s.fabled?.some((f) => f.id === 'doomsayer') && chance(0.03, r)) return { type: 'doomsayer', by: pick(seats(s), r), victim: pick(seats(s), r) };
	if (s.fabled?.some((f) => f.id === 'ferryman') && chance(0.03, r)) return { type: 'ferryman' };
	// Travellers: one joins now and then; the group calls for an exile; the Gunslinger shoots; the Judge rules.
	// A custom script may call on every edition's Travellers; the robots keep Trouble Brewing + Marionette to Trouble Brewing's own.
	const own = s.scriptId === TB_MARIONETTE ? getScript('trouble-brewing').travellers ?? [] : scriptOf(s).travellers ?? [];
	const unused = own.filter((t) => !s.seats.some((x) => x.character === t.id));
	if (chance(s.scriptId!.startsWith('custom:') && !s.seats.some((x) => x.traveller) ? 0.12 : 0.03, r) && unused.length && s.seats.length < 20) {
		return { type: 'traveller-joins', name: `T${s.seats.length}`, character: pick(unused, r).id, alignment: chance(0.5, r) ? 'good' : 'evil', after: pick(seats(s), r) };
	}
	const trav = s.seats.filter((x) => x.traveller && x.alive);
	if (trav.length && chance(0.05, r)) return { type: 'exile', traveller: pick(trav, r).id, supporters: seats(s).filter(() => chance(0.5, r)) };
	for (const x of s.seats) if (x.traveller) {
		const wild = chance(0.03, r), who = (f: (y: GameState['seats'][number]) => boolean) => { const l = seats(s).filter((i) => wild || f(s.seats[i])); return l.length ? pick(l, r) : pick(seats(s), r); };
		if (x.character === 'beggar' && chance(0.15, r) && s.seats.some((y) => !y.alive && y.ghostVote)) return { type: 'give-token', from: who((y) => !y.alive && y.ghostVote), to: x.id };
		if (x.character === 'matron' && chance(0.1, r)) return { type: 'matron', by: x.id, ...pairOf(seats(s), r) };
		if (x.character === 'gangster' && chance(0.1, r)) { const at = neighboursAlive(s, x.id); return { type: 'gangster', by: x.id, target: wild || !at.length ? pick(seats(s), r) : pick(at, r) }; }
		if (x.character === 'gnome' && !s.effects.some((e) => e.kind === 'amigo' && e.by === x.id) && chance(0.6, r)) return { type: 'gnome-amigo', by: x.id, target: who((y) => y.id !== x.id && y.alignment === x.alignment) };
		if (x.character === 'gnome' && s.effects.some((e) => e.kind === 'amigo' && e.by === x.id && s.day?.nominations.at(-1)?.nominee === e.target) && chance(0.4, r)) return { type: 'gnome', by: x.id };
		if (x.character === 'cacklejack' && x.alive && chance(0.15, r)) return { type: 'cacklejack', by: x.id, target: pick(seats(s), r) };
		if (x.character === 'bishop' && s.day?.stage === 'nominations' && chance(0.4, r)) return { type: 'nominate', nominator: -1, nominee: pick(seats(s), r) };
		if (x.character === 'butcher' && s.day?.stage === 'nominations' && s.day.executed !== null && chance(0.6, r)) return { type: 'nominate', nominator: x.id, nominee: pick(seats(s), r) };
	}
	if (chance(0.05, r) && s.seats.some((x) => x.character === 'gunslinger')) return { type: 'gunslinger', by: s.seats.find((x) => x.character === 'gunslinger')!.id, target: pick(seats(s), r) };
	if (chance(0.05, r) && s.seats.some((x) => x.character === 'judge')) return { type: 'judge', by: s.seats.find((x) => x.character === 'judge')!.id, verdict: chance(0.5, r) ? 'pardon' : 'condemn' };
	if (chance(0.01, r) && trav.length) return { type: 'traveller-leaves', seat: pick(trav, r).id };
	// Sects & Violets by day: the Juggler's guesses, a dead Klutz's choice, an execution for madness.
	const juggler = s.seats.find((x) => x.alive && x.believes === 'juggler' && !s.spent.includes(`${x.id}:juggle`));
	if (juggler && chance(0.4, r)) {
		const players = seats(s).filter(() => chance(0.4, r)).slice(0, 5);
		const chars = scriptOf(s).characters.map((c) => c.id);
		return { type: 'juggle', by: juggler.id, guesses: players.map((p) => ({ player: p, character: chance(0.5, r) ? s.seats[p].character : pick(chars, r) })) };
	}
	for (const x of s.secrets ?? []) if (chance(0.06, r)) return { type: 'said-secret', whose: x.seat, by: holds(s.seats[x.seat], 'yaggababble') && chance(0.95, r) ? x.seat : pick(seats(s), r) };
	const mage = s.seats.find((x) => x.alive && x.character === 'magician');
	if (mage && scriptOf(s).characters.some((c) => c.id === 'wraith') && chance(0.1, r)) { const w = s.seats.find((x) => holds(x, 'wraith')); return { type: 'guess-wraith', by: chance(0.9, r) ? mage.id : pick(seats(s), r), target: w && chance(0.6, r) ? w.id : pick(seats(s), r) }; }
	if (s.boom && chance(0.85, r)) return { type: 'point', target: chance(0.9, r) ? pick(alive(s), r) : chance(0.5, r) ? null : pick(seats(s), r) };
	const mads = s.effects.filter((e) => e.kind === 'harpied');
	if (mads.length && chance(0.12, r)) { const e = pick(mads, r), two = [e.target, Number(e.note)]; return { type: 'harpy', by: e.by!, kill: chance(0.1, r) ? [pick(seats(s), r)] : two.filter(() => chance(0.5, r)) }; }
	if (scriptOf(s).characters.some((c) => c.id === 'psychopath') && chance(day.stage === 'discussion' ? 0.15 : 0.01, r)) { const p = s.seats.find((x) => x.character === 'psychopath'); return { type: 'psychopath', by: p && chance(0.8, r) ? p.id : pick(seats(s), r), target: pick(seats(s), r) }; }
	if (scriptOf(s).characters.some((c) => c.id === 'alsaahir') && chance(0.03, r)) {
		const a = s.seats.find((x) => x.character === 'alsaahir'), of = (t: string) => s.seats.filter((x) => teamIn(s, x.character) === t).map((x) => x.id), sure = chance(0.35, r), odd = s.seats.filter((x) => ['recluse', 'spy'].includes(x.character)).map((x) => x.id);
		const minions = sure ? of('minion') : chance(0.4, r) ? [...new Set([...of('minion'), ...odd])] : [pick(seats(s), r)], demons = sure || chance(0.6, r) ? of('demon').filter((x) => !minions.includes(x)) : [pick(seats(s), r)];
		return { type: 'guess-evil', by: a && chance(0.85, r) ? a.id : pick(seats(s), r), minions, demons };
	}
	const viz = s.seats.find((x) => x.character === 'vizier');
	if (viz && day.nominations.length && chance(0.2, r)) return { type: 'force-execution', by: chance(0.95, r) ? viz.id : pick(seats(s), r) };
	const fearer = s.seats.find((x) => x.alive && x.character === 'fearmonger'), dread = s.effects.find((e) => e.kind === 'feared');
	if (fearer && dread && day.stage === 'nominations' && day.executed === null && chance(0.3, r)) return { type: 'nominate', nominator: fearer.id, nominee: dread.target };
	const puzzler = s.seats.find((x) => x.character === 'puzzlemaster' && x.alive && !s.spent.includes(`${x.id}:puzzlemaster`));
	if (puzzler && chance(0.06, r)) { const d = s.effects.find((e) => e.role === 'puzzlemaster' && e.by === puzzler.id); return { type: 'guess-puzzle', by: puzzler.id, target: d && chance(0.4, r) ? d.target : pick(seats(s), r) }; }
	if (scriptOf(s).characters.some((c) => c.id === 'cult-leader')) {
		const lead = s.seats.find((x) => x.character === 'cult-leader');
		if (chance(0.06, r)) return { type: 'cult', by: lead && chance(0.7, r) ? lead.id : pick(seats(s), r) };
		const open = day.cults?.at(-1);
		if (open && chance(0.8, r)) { const out = s.seats.filter((x) => x.id !== open.by && !open.joined.includes(x.id)); if (out.length) { const good = out.filter((x) => x.alignment === 'good'); return { type: 'join-cult', by: open.by, seat: pick(good.length ? good : out, r).id }; } }
	}
	if (scriptOf(s).characters.some((c) => c.id === 'damsel') && chance(0.05, r)) {
		const m = s.seats.filter((x) => teamIn(s, x.character) === 'minion'), d = s.seats.find((x) => x.character === 'damsel');
		return { type: 'guess-damsel', by: m.length && chance(0.4, r) ? pick(m, r).id : pick(seats(s), r), target: d && chance(0.3, r) ? d.id : pick(seats(s), r) };
	}
	if (scriptOf(s).characters.some((c) => c.id === 'goblin') && day.nominations.length && chance(0.12, r)) return { type: 'claim-goblin', by: chance(0.8, r) ? pick(day.nominations, r).nominee : pick(seats(s), r) };
	const klutz = s.seats.find((x) => !x.alive && x.believes === 'klutz' && !s.spent.includes(`${x.id}:klutz`));
	if (klutz && chance(0.5, r)) return { type: 'klutz', by: klutz.id, target: pick(alive(s), r) };
	if (chance(0.02, r) && s.seats.some((x) => x.character === 'mutant' || x.character === 'cerenovus')) return { type: 'madness', seat: pick(alive(s), r) };
	if (chance(0.04, r)) {
		const slayer = s.seats.find((x) => x.character === 'slayer' || x.believes === 'slayer');
		const suspects = s.seats.filter((x) => canRegisterAsTeam(s, x.id, 'demon')).map((x) => x.id);
		if (slayer && chance(0.6, r)) return { type: 'slay', by: slayer.id, target: chance(0.5, r) && suspects.length ? pick(suspects, r) : pick(seats(s), r) };
		return { type: 'slay', by: pick(seats(s), r), target: pick(seats(s), r) };
	}
	// (the riot: whoever was nominated last nominates)
	if (day.riot && day.stage === 'nominations' && chance(0.9, r)) { const last = day.nominations.at(-1)?.nominee; if (chance(0.03, r)) return { type: 'stop-riot', by: s.seats.find((x) => x.character === 'mayor')?.id ?? 0 }; return { type: 'nominate', nominator: last === undefined || last === -1 || chance(0.04, r) ? pick(alive(s), r) : last, nominee: chance(0.06, r) ? -1 : pick(alive(s), r) }; }
	if (day.stage === 'nominations' && day.executed === null && scriptOf(s).characters.some((c) => c.id === 'atheist') && chance(0.12, r)) return { type: 'nominate', nominator: pick(alive(s), r), nominee: -1 };
	if (day.stage === 'discussion') return chance(0.92, r) ? { type: 'open-nominations' } : { type: 'end-day' };
	if (day.executed !== null || day.nominations.length >= 1 + Math.floor(r() * 4)) return { type: 'end-day' };
	// A Spy or Recluse nominating the Virgin: the Storyteller decides whether they register as a Townsfolk.
	const virgin = s.seats.find((x) => x.alive && x.character === 'virgin' && !day.nominations.some((n) => n.nominee === x.id));
	const odd = s.seats.filter((x) => x.alive && (x.character === 'spy' || x.character === 'recluse') && !day.nominations.some((n) => n.nominator === x.id));
	if (virgin && odd.length && chance(0.5, r)) return { type: 'nominate', nominator: pick(odd, r).id, nominee: virgin.id };
	// A drunk or poisoned Saint is put up often: the execution that must not end the game is rare otherwise.
	const saint = s.seats.find((x) => x.alive && x.character === 'saint' && dp(s, x.id) && !day.nominations.some((n) => n.nominee === x.id));
	if (saint && chance(0.4, r)) return { type: 'nominate', nominator: pick(alive(s), r), nominee: saint.id };
	const nominator = chance(0.92, r) ? pick(alive(s), r) : pick(seats(s), r);
	const nominee = chance(0.25, r) && interesting(s).length ? pick(interesting(s), r) : pick(seats(s), r);
	return { type: 'nominate', nominator, nominee };
}

function pairOf(xs: SeatId[], r: Rand) {
	const [a, b] = twoDifferent(xs, r);
	return { a, b };
}

/** The Storyteller answers a question the engine asked. */
function answer(cmd: Command, decision: string, s: GameState, r: Rand): Command {
	if (decision.startsWith('believes:')) {
		const [, at, c] = decision.split(':');
		const teams = c === 'drunk' || (c === 'hermit' && scriptOf(s).characters.some((x) => x.id === 'drunk')) ? ['townsfolk'] : c === 'lunatic' || c === 'hermit' ? ['demon'] : ['townsfolk', 'outsider'];
		const pool = scriptOf(s).characters.filter((x) => teams.includes(x.team)).map((x) => x.id);
		// Mostly a fair answer, sometimes any character at all (refused, and asked again).
		const believes = chance(0.85, r) ? pick(pool, r) : pick(scriptOf(s).characters, r).id;
		if (cmd.type === 'adjust') return { ...cmd, believes: pick(pool, r) } as Command;
		return { ...cmd, beliefs: { ...(cmd as { beliefs?: Record<number, string> }).beliefs, [Number(at)]: believes } } as Command;
	}
	if (decision.startsWith('newTwin:')) {
		const good = s.seats.filter((x) => (x.alignment !== s.seats[Number(decision.split(':')[1])].alignment || chance(0.3, r)) && x.id !== Number(decision.split(':')[1])).map((x) => x.id);
		return { ...cmd, evilTwin: chance(0.9, r) && good.length ? pick(good, r) : pick(seats(s), r) } as Command;
	}
	switch (decision) {
		case 'brew': return { ...cmd, brew: pick(scriptOf(s).characters.filter((x) => x.team === 'minion'), r).id } as Command;
		case 'gift': return { ...cmd, gift: pick(scriptOf(s).characters.filter((x) => (x.team === 'townsfolk' || x.team === 'outsider') && !s.seats.some((q) => q.character === x.id)), r)?.id } as Command;
		case 'mayorRedirect':
			return { ...cmd, mayorRedirect: chance(0.4, r) ? null : pick(seats(s), r) } as Command;
		case 'newDemon': {
			const minions = living(s).filter((x) => charDef(scriptOf(s), x.character).team === 'minion').map((x) => x.id);
			return { ...cmd, newDemon: chance(0.9, r) && minions.length ? pick(minions, r) : pick(seats(s), r) } as Command;
		}
		case 'nominatorIsTownsfolk':
			return { ...cmd, nominatorIsTownsfolk: chance(0.5, r) } as Command;
		case 'targetIsDemon':
			return { ...cmd, targetIsDemon: chance(0.5, r) } as Command;
		case 'drunk': {
			// The Sailor or their choice; one of the Innkeeper's guests; one holder of the character the Courtier or
			// Philosopher chose. Sometimes someone else (refused).
			const step = nextStep(s);
			const c = cmd as Extract<Command, { type: 'choose' }>;
			const options = step?.kind === 'courtier' || step?.kind === 'philosopher'
				? s.seats.filter((x) => x.character === c.character && !(step.kind === 'philosopher' && x.id === step.seat)).map((x) => x.id)
				: [...(c.targets ?? []), ...(step?.kind === 'sailor' && step.seat !== null ? [step.seat] : [])];
			return { ...cmd, drunk: chance(0.95, r) && options.length ? pick(options, r) : pick(seats(s), r) } as Command;
		}
		case 'redHerring': {
			const good = s.seats.filter((x) => x.alignment === 'good').map((x) => x.id);
			return { ...cmd, redHerring: chance(0.9, r) && good.length ? pick(good, r) : pick(seats(s), r) } as Command;
		}
		case 'regurgitate': {
			const dead = s.seats.filter((x) => !x.alive).map((x) => x.id);
			return { ...cmd, regurgitate: chance(0.5, r) || !dead.length ? null : pick(dead, r) } as Command;
		}
		case 'exorcised':
			return { ...cmd, exorcised: chance(0.5, r) ? 'acts' : 'idle' } as Command;
		case 'executionSurvives':
			return { ...cmd, executionSurvives: chance(0.4, r) } as Command;
		case 'teaLady':
			return { ...cmd, teaLady: chance(0.5, r) } as Command;
		case 'moonchildGood':
			return { ...cmd, moonchildGood: chance(0.5, r) } as Command;
		case 'klutzEvil':
			return { ...cmd, klutzEvil: chance(0.3, r) } as Command;
		case 'gamblerRight':
			return { ...cmd, gamblerRight: chance(0.5, r) } as Command;
		case 'nomineeIsDemon':
			return { ...cmd, nomineeIsDemon: chance(0.4, r) } as Command;
		case 'ogreEvil':
			return { ...cmd, ogreEvil: chance(0.5, r) } as Command;
		case 'wishGranted':
			return { ...cmd, wishGranted: chance(0.85, r) } as Command;
		case 'wishPrice':
			return { ...cmd, wishPrice: pick(['none', 'life', 'sleep', 'they may not vote tomorrow'], r) } as Command;
		case 'wishClue':
			return { ...cmd, wishClue: chance(0.7, r) ? 'Somebody has made a wish.' : '' } as Command;
		case 'widowTold': case 'fauxPaw':
			return { ...cmd, [decision]: pick(seats(s), r) } as Command;
		case 'ojoDies': {
			const c = (cmd as { character?: string }).character, held = s.seats.filter((x) => x.alive && x.character === c).map((x) => x.id);
			return { ...cmd, ojoDies: chance(0.9, r) ? pick(held.length ? held : alive(s), r) : pick(seats(s), r) } as Command;
		}
		case 'newTownsfolk':
			return { ...cmd, newTownsfolk: chance(0.95, r) ? pick(townsfolkOutPlain(s), r) : pick(scriptOf(s).characters, r).id } as Command;
		case 'engineered': {
			const list = ((cmd as { character?: string }).character ?? '').split('+'), go = s.seats.filter((x) => teamIn(s, x.character) === 'minion' && !list.includes(x.character)), come = list.filter((c) => !s.seats.some((x) => x.character === c)).sort(() => r() - 0.5);
			return { ...cmd, engineered: Object.fromEntries(go.map((x, i) => [x.id, chance(0.97, r) ? come[i] : come[0]])) } as Command;
		}
		case 'turnsEvil': return { ...cmd, turnsEvil: chance(0.3, r) ? null : pick(seats(s), r) } as Command;
		case 'typhonMinion':
			return { ...cmd, typhonMinion: pick(scriptOf(s).characters.filter((c) => c.team === 'minion'), r).id } as Command;
		case 'summonWho': case 'puppet':
		case 'evilTownsfolk': case 'puzzled': case 'drunkIdiot': case 'puzzleShown': case 'damselIs':
			return { ...cmd, [decision]: pick(seats(s), r) } as Command;
		case 'plague': {
			const all = plagueOptions(s), character = chance(0.96, r) && all.length ? pick(all, r) : pick(scriptOf(s).characters, r).id, may = plagueSeats(s, character), to = may?.length ? pick(may, r) : undefined;
			const good = s.seats.filter((x) => x.alignment === 'good' && x.id !== to).map((x) => x.id);
			const folk = s.seats.filter((x) => x.alive && x.alignment === 'good' && teamIn(s, x.character) === 'townsfolk').map((x) => x.id), out = scriptOf(s).characters.filter((c) => c.team === 'outsider' && !['drunk', 'lunatic', 'plague-doctor'].includes(c.id) && !s.seats.some((x) => x.character === c.id)).map((c) => c.id);
			return { ...cmd, plague: { character, ...(to !== undefined ? { to } : {}), ...(character === 'evil-twin' && good.length ? { twin: pick(good, r) } : {}), ...(character === 'baron' ? { outsiders: folk.slice(0, 2).flatMap((seat, i) => (out[i] ? [{ seat, character: out[i] }] : [])) } : {}) } } as Command;
		}
		case 'boomSurvivors': {
			const d = s.seats.filter((x) => x.alive && teamIn(s, x.character) === 'demon').map((x) => x.id), some = [...alive(s)].sort(() => r() - 0.5);
			return { ...cmd, boomSurvivors: chance(0.93, r) && d.length ? [d[0], ...some.filter((x) => x !== d[0]).slice(0, 2)] : some.slice(0, 3) } as Command;
		}
		case 'psychoLoses': case 'guessRight': case 'goodVoted':
		case 'pixieMad': case 'politicianBlame':
			return { ...cmd, [decision]: chance(0.5, r) } as Command;
		case 'lycanGood':
			return { ...cmd, lycanGood: chance(0.5, r) } as Command;
		case 'watchedAs': return { ...cmd, watchedAs: pick(seats(s), r) } as Command;
		case 'newFarmer': {
			const heirs = farmHeirs(s).map((x) => x.id);
			return { ...cmd, newFarmer: chance(0.9, r) && heirs.length ? pick(heirs, r) : pick(seats(s), r) } as Command;
		}
		case 'poisonNeighbour':
			return { ...cmd, poisonNeighbour: pick(seats(s), r) } as Command;
		case 'barista':
			return { ...cmd, barista: chance(0.5, r) ? 'sober' : 'twice' } as Command;
		case 'harlot':
			return { ...cmd, harlot: pick(['refused', 'shown', 'both-die'] as const, r) } as Command;
		case 'scapegoat':
			return { ...cmd, scapegoat: chance(0.5, r) } as Command;
		case 'tokenShows':
			return { ...cmd, tokenShows: chance(0.5, r) ? 'good' : 'evil' } as Command;
		case 'deviantFunny':
			return { ...cmd, deviantFunny: chance(0.5, r) } as Command;
	}
	return cmd;
}

/** The Townsfolk nobody is. */
const townsfolkOutPlain = (s: GameState) => { const all = scriptOf(s).characters.filter((c) => c.team === 'townsfolk').map((c) => c.id), free = all.filter((c) => !s.seats.some((x) => x.character === c)); return free.length ? free : all; };
/** The game ended with this command. */
const result_ = (events: GameEvent[]) => events.some((x) => x.type === 'game-over');
const nm_ = (s: GameState, id: number) => `${s.seats[id].name}(${s.seats[id].character})`;
const reallyAliveSeen = (s: GameState, id: number) => s.seats[id].alive;
/** Who won, before a Heretic turned it round. */
const heretic = (s: GameState) => s.seats.some((x) => (x.character === 'heretic' || x.character === 'hermit' && outsiders.has('heretic') || (x.alive && holds(x, 'heretic'))) && !dp(s, x.id));
const won = (s: GameState) => (s.phase.kind !== 'over' ? null : heretic(s) ? (s.phase.winner === 'good' ? 'evil' : 'good') : s.phase.winner);
/** Who could take up a dead Farmer's plough. */
const farmHeirs = (s: GameState) => s.seats.filter((x) => x.alive && !x.traveller && x.alignment === 'good' && x.character !== 'farmer');

// ---- the rules, written a second time ---------------------------------------------------
// The checker does not use rules.ts: if both used the same helper, one bug
// would fool both. Only the character lists (names, teams) and the official
// night sheet (data) are shared.

const teamIn = (s: GameState, c: string) => c === 'monsta-kill' ? 'demon' : c === 'riot-rise' ? 'demon' : charDef(getScript(s.scriptId), c).team;
const isAlive = (s: GameState, id: SeatId) => s.seats[id].alive;
/** Alive, or the Zombuul living on after its first death. */
const reallyAlive = (s: GameState, id: SeatId) => s.seats[id].alive || !!s.seats[id].undead;
const livingIds = (s: GameState) => s.seats.filter((x) => x.alive).map((x) => x.id);
/** Living players who count for "two left": not Travellers. */
const reallyLiving = (s: GameState) => s.seats.filter((x) => (x.alive || x.undead) && !x.traveller).length;
/** Players alive for the Mayor's "only three": Travellers count (official wiki, Mayor). */
const livingForMayor = (s: GameState) => reallyLiving(s) + s.seats.filter((x) => x.alive && x.traveller).length;
// (Legion, all of them, and the riot are one Demon between them; whoever minds Lil' Monsta is it)
const demonsAlive = (s: GameState) => {
	const at = s.seats.filter((x) => (x.alive || x.undead) && teamIn(s, x.character) === 'demon').map((x) => x.character), many = (c: string) => Math.min(1, at.filter((x) => x === c).length);
	return at.filter((x) => x !== 'legion' && x !== 'riot').length + many('legion') + many('riot') + (s.monsta && s.monsta.seat !== null && s.seats[s.monsta.seat].alive ? 1 : 0);
};

/**
 * Drunk or poisoned. The Drunk always; anyone with a drunk or poisoned effect
 * on them, as long as an effect that depends on its source still has it
 * (the source alive, sober and healthy: the Courtier, the Pukka). A short
 * list of what is being asked already stops the asking going round for ever: nothing undoes itself, and two who stop each other are both stopped.
 */
function dp(s: GameState, id: SeatId, path: unknown[] = []): boolean {
	// The Beggar is sober and healthy, whatever anybody does.
	if (s.seats[id].character === 'beggar' && s.seats[id].alive) return false;
	const up = (e: { by: SeatId | null }) => path.includes(e) ? path.at(-1) !== e : !dp(s, e.by!, [...path, e]);
	const lasts = (e: { by: SeatId | null; role?: string }) => e.by !== null && (reallyAlive(s, e.by) || keeps(s, e.by, [...path, e])) && up(e);
	// A Minion the Preacher chose has no ability while the Preacher has theirs.
	if (teamIn(s, s.seats[id].character) === 'minion' && s.effects.some((e) => e.kind === 'preached' && e.target === id && lasts(e))) return true;
	// The Barista's choice: sober and healthy, whatever else (while the Barista has the ability).
	if (s.effects.some((e) => e.kind === 'sober' && e.target === id && e.by !== null && reallyAlive(s, e.by) && up(e))) return false;
	// The Drunk and the Marionette: the ability they think they have is not theirs.
	if (s.seats[id].character === 'drunk' || s.seats[id].character === 'marionette') return true;
	// The Damsel, once a Spy or a Widow is or has been in play.
	if (s.seats[id].character === 'damsel' && (s.peeped || s.seats.some((x) => x.character === 'spy' || x.character === 'widow'))) return true;
	if (noDashiiNext(s, id, path) || vigorNext(s, id, path)) return true;
	// The Xaan's night: every Townsfolk.
	if (teamIn(s, s.seats[id].character) === 'townsfolk' && s.effects.some((e) => e.kind === 'xaan-night' && lasts(e))) return true;
	return s.effects.some((e) => (e.kind === 'poisoned' || e.kind === 'drunk') && e.target === id && (
		(!e.whileSourceWorks || e.by === null || byHand(s, e.by, e.role) || (e.role && s.gift === e.role && !holds(s.seats[e.by], e.role)) ? !e.whileSourceWorks || e.by === null || byHand(s, e.by, e.role) || giftPlain(s, e.by, [...path, e]) === e.role : (!(e.role && s.seats[e.by].character === 'cannibal' && !holds(s.seats[e.by], e.role) && !(e.role === 'philosopher' && holds(s.seats[e.by], s.seats[e.target].character))) && (reallyAlive(s, e.by) || keeps(s, e.by, [...path, e]) || e.role === 'puzzlemaster') && up(e)))
	));
}

/** A healthy No Dashii's nearest Townsfolk each way (dead or alive) are poisoned. */
function noDashiiNext(s: GameState, id: SeatId, path: unknown[]): boolean {
	if (teamIn(s, s.seats[id].character) !== 'townsfolk') return false;
	return s.seats.some((nd) => {
		if (nd.character !== 'no-dashii' || !(nd.alive || nd.undead) || (!path.includes(nd) && dp(s, nd.id, [...path, nd]))) return false;
		const o = s.order, n = o.length, at = o.indexOf(nd.id);
		for (const dir of [1, -1]) {
			for (let k = 1; k < n; k++) {
				const x = o[(at + dir * k + 2 * n) % n];
				if (teamIn(s, s.seats[x].character) === 'townsfolk') { if (x === id) return true; break; }
			}
		}
		return false;
	});
}
/** A dead Minion the Vigormortis kept poisons the first Townsfolk (dead or alive) met on the side it was given. */
function vigorNext(s: GameState, id: SeatId, path: unknown[]): boolean {
	return s.effects.some((e) => {
		if (e.kind !== 'keeps-ability' || e.role !== 'vigormortis' || e.by === null || teamIn(s, s.seats[e.target].character) !== 'minion') return false;
		const round = [...s.order, ...s.order], ring = e.note === 'back' ? round.reverse() : round, from = ring.indexOf(e.target);
		if (ring.slice(from + 1, from + s.order.length).find((x) => teamIn(s, s.seats[x].character) === 'townsfolk') !== id) return false;
		return path.includes(e) ? path.at(-1) !== e : reallyAlive(s, e.by) && !dp(s, e.by, [...path, e]);
	});
}
/** Read from the effects list as plain data. */
/** Whose lasting effect it is still has the ability it came from (what the Wizard's wish did is done). */
const sourceUp = (s: GameState, by: SeatId | null, role = '') => by === null || role === 'wizard' || (s.gift === role && s.seats[by].character !== role) ? by === null || role === 'wizard' || giftPlain(s, by) === role : ((reallyAlive(s, by) || keeps(s, by)) && !dp(s, by));
const protectedTonight = (s: GameState, id: SeatId) => s.effects.some((e) => e.kind === 'safe-from-demon' && e.target === id && sourceUp(s, e.by));
/** The Innkeeper keeps them safe tonight: the effect is there and the Innkeeper is not drunk or poisoned (read from the effects list as plain data). */
const innkeeperKeeps = (s: GameState, id: SeatId) => s.effects.some((e) => e.kind === 'safe-tonight' && e.target === id && sourceUp(s, e.by));
const masterOf = (s: GameState, by?: SeatId) => s.effects.find((e) => e.kind === 'master' && (by === undefined || e.by === by))?.target ?? null;
/** Alive (or the undead Zombuul), really this character, and neither drunk nor poisoned. */
/** A Minion the Vigormortis killed keeps their ability while dead. */
const keeps = (s: GameState, id: SeatId, path: unknown[] = []): boolean => s.effects.some((e) => e.kind === 'keeps-ability' && e.target === id && (e.by === null || (path.includes(e) ? path.at(-1) !== e : reallyAlive(s, e.by) && !dp(s, e.by, [...path, e]))));
/** The Outsiders of this game's script: what a Hermit is, all at once. */
let outsiders = new Set<string>();
const NAME_ONLY = ['marionette', 'mastermind', 'spy', 'widow', 'wraith'];
/** What the Boffin gives the first living Demon, while a Boffin (or an Alchemist with the ability) is alive and well. */
const giftPlain = (all: GameState, id: SeatId, path: unknown[] = []): string | null => { const s = !all.gift ? all : { ...all, effects: all.effects.filter((e) => !(e.by === id && e.role === all.gift && all.seats[id].character !== e.role)) }; return giftPlain_(s, id, path); };
const giftPlain_ = (s: GameState, id: SeatId, path: unknown[]): string | null => (s.gift && s.seats.find((x) => reallyAlive(s, x.id) && teamIn(s, x.character) === 'demon')?.id === id && s.seats.some((x) => (x.character === 'boffin' || x.gained?.character === 'boffin') && (x.alive || keeps(s, x.id)) && !dp(s, x.id, path)) ? s.gift : null);
const working = (s: GameState, id: SeatId, c: string) => byHand(s, id, c) || giftPlain(s, id) === c || ((reallyAlive(s, id) || keeps(s, id)) && holds(s.seats[id], c) && !dp(s, id));
/** Being this character, or the Cannibal who has its ability from somebody good they ate. */
/** The Storyteller, by a dead Plague Doctor, has this Minion ability: nothing makes it fail but the Organ Grinder's own choice. */
const byHand = (s: GameState, id: SeatId, c: string) => s.seats[id].lent?.character === c && !(c === 'organ-grinder' && s.effects.some((e) => e.role === 'organ-grinder' && e.kind === 'drunk' && e.target === id && e.by === id));
const holds = (x: { character: string; alive?: boolean; gained?: { character: string; idle?: boolean }; eaten?: { character: string; evil: boolean } }, c: string) => x.character === c || (x.character === 'hermit' && outsiders.has(c)) || ((!!x.alive || x.character === 'philosopher') && x.gained?.character === c && !x.gained.idle && !(x.character === 'alchemist' && NAME_ONLY.includes(c))) || ((x.character === 'cannibal' || x.character === 'pixie') && !!x.eaten && !x.eaten.evil && x.eaten.character === c);
/** Information roles that choose players inside their step, and whom the answer says they chose (read as plain data). */
const GOON_PICKERS = ['village-idiot', 'fortune-teller', 'chambermaid', 'seamstress', 'dreamer', 'ravenkeeper'];
function pointedAt(role: string, info: Info): SeatId[] {
	if (!GOON_PICKERS.includes(role)) return [];
	if ('players' in info && (info.kind === 'fortune' || info.kind === 'woke' || info.kind === 'same')) return [...info.players];
	if (info.kind === 'side' || info.kind === 'dream' || (info.kind === 'reveal' && role === 'ravenkeeper')) return [info.player];
	return [];
}
/** The first working Goon among those chosen, if the Goon has not yet caught anyone tonight. */
const goonToCatch = (s: GameState, by: SeatId, chosen: SeatId[]) => s.effects.some((x) => x.kind === 'drunk' && x.role === 'goon') ? undefined : chosen.find((c) => c !== by && working(s, c, 'goon'));
/** The game once this information role has chosen these players: if the Goon catches them, drunk until dusk and the Goon turned. */
function afterGoonPlain(s: GameState, role: string, by: SeatId, chosen: SeatId[]): GameState {
	if (!GOON_PICKERS.includes(role) || s.phase.kind !== 'night') return s;
	const goon = goonToCatch(s, by, chosen);
	if (goon === undefined) return s;
	const c = structuredClone(s);
	c.effects.push({ kind: 'drunk', target: by, by: goon, role: 'goon', until: 'dusk' });
	// (the official jinx: a Demon with the Goon's ability, by the Boffin, keeps their side)
	if (giftPlain(s, goon) !== 'goon') c.seats[goon].alignment = s.seats[by].alignment;
	return c;
}

/** Set while asking whether an answer would be true if no one registered as anything but themselves (for coverage only). */
let identityRegistration = false;

/**
 * What a seat may register as. The Spy may register as good and as any
 * Townsfolk or Outsider; the Recluse as evil and as any Minion or Demon; not
 * while drunk or poisoned (dead or alive, they still register).
 */
function mayRegister(s: GameState, id: SeatId): { chars: Set<string>; aligns: Set<string> } {
	const x = s.seats[id];
	const chars = new Set([x.character]);
	const aligns = new Set<string>([x.alignment]);
	if (identityRegistration) return { chars, aligns };
	const all = getScript(s.scriptId).characters;
	if (s.monsta?.seat === id) chars.add('lil-monsta');
	if (!dp(s, id) && x.character === 'spy') {
		aligns.add('good');
		for (const c of all) if (c.team === 'townsfolk' || c.team === 'outsider') chars.add(c.id);
	}
	if ((!dp(s, id) && holds(x, 'recluse')) || (s.gift === 'recluse' && giftPlain(s, id) === 'recluse')) {
		aligns.add('evil');
		for (const c of all) if (c.team === 'minion' || c.team === 'demon') chars.add(c.id);
	}
	// The good player the Lycanthrope makes seem evil: that and nothing else.
	if (s.effects.some((e) => e.kind === 'registers-evil' && e.target === id && e.by !== null && working(s, e.by, 'lycanthrope'))) return { chars, aligns: new Set(['evil']) };
	return { chars, aligns };
}
const swarm = (s: GameState, id: SeatId) => !identityRegistration && s.seats[id].character === 'legion' && !dp(s, id);
const mayBeTeam = (s: GameState, id: SeatId, team: string) => (team === 'minion' && swarm(s, id)) || [...mayRegister(s, id).chars].some((c) => teamIn(s, c) === team);
const mustBeTeam = (s: GameState, id: SeatId, team: string) => (team === 'minion' && swarm(s, id)) || (team === 'demon' && s.monsta?.seat === id && !identityRegistration) || (team === 'minion' && s.monsta?.seat === id && teamIn(s, s.seats[id].character) === 'minion') || [...mayRegister(s, id).chars].every((c) => teamIn(s, c) === team);

/** Every value `f` can take as each listed seat registers as evil or good in every allowed way. */
function overAlignments(s: GameState, ids: SeatId[], f: (evil: (id: SeatId) => boolean) => number): Set<number> {
	const out = new Set<number>();
	const choice = new Map<SeatId, boolean>();
	const go = (i: number) => {
		if (i === ids.length) { out.add(f((id) => choice.get(id)!)); return; }
		for (const a of mayRegister(s, ids[i]).aligns) { choice.set(ids[i], a === 'evil'); go(i + 1); }
	};
	go(0);
	return out;
}

/** The Demon the Boffin gives something to, whether or not it works just now. */
const givenTo = (s: GameState, id: SeatId, role: string) => s.gift === role && s.seats[id].character !== role && s.seats.find((x) => reallyAlive(s, x.id) && teamIn(s, x.character) === 'demon')?.id === id;
/** This ability of theirs fails: drunk or poisoned; a Hermit's, that they only think they have; not the Boffin's gift while the Boffin is well. */
const dpAs = (s: GameState, id: SeatId, role: string) => (givenTo(s, id, role) ? giftPlain(s, id) !== role : (!!s.seats[id].gained?.idle && s.seats[id].gained!.character === role) || (s.seats[id].character === 'hermit' && s.seats[id].believes !== 'hermit' && (s.seats[id].believes === role || s.seats[id].gained?.character === role)) || dp(s, id));
/** Which of a pair is the good twin (with a good Alchemist, the Alchemist). */
const goodTwin = (s: GameState, t: GameState['effects'][number]) => (t.kind !== 'twin' || t.by === null ? null : s.seats[t.by].alignment === 'good' ? t.by : t.target);
/** An ability they have besides their own. */
const besides = (s: GameState, id: SeatId, role: string) => givenTo(s, id, role) || (s.seats[id].character === 'hermit' && outsiders.has(role)) || s.seats[id].gained?.character === role;
const has_ = (s: GameState, id: SeatId, role: string) => holds(s.seats[id], role) || givenTo(s, id, role);
const blind = (s: GameState, x: { character: string; believes: string }) => ['drunk', 'lunatic', 'marionette'].includes(x.character) || (x.character === 'hermit' && scriptOf(s).characters.some((c) => c.id === 'drunk' || c.id === 'lunatic'));
/** The nearest living player each way round the circle (fewer if the circle is small). */
function nearestLiving(s: GameState, id: SeatId): SeatId[] {
	const o = s.order, n = o.length, at = o.indexOf(id);
	const found: SeatId[] = [];
	for (const dir of [1, -1]) {
		for (let k = 1; k < n; k++) {
			const other = o[(at + dir * k + n * 2) % n];
			if (isAlive(s, other)) { if (other !== id && !found.includes(other)) found.push(other); break; }
		}
	}
	return found;
}

/** Only this side, whatever they register as (not a working Spy or Recluse, who may count as either). */
const surely = (s: GameState, id: SeatId, side: string) => [...mayRegister(s, id).aligns].every((a) => a === side);
/** Could count as this side. */
const couldBe = (s: GameState, id: SeatId, side: string) => mayRegister(s, id).aligns.has(side);
/**
 * The Tea Lady's living neighbours, both good: they are safe. Surely (neither could register as evil), or perhaps
 * (both could register as good: safe if the Storyteller says so).
 */
function teaLadyGuards(s: GameState, id: SeatId, how: 'surely' | 'perhaps' = 'surely'): boolean {
	return s.seats.some((x) => {
		if (!working(s, x.id, 'tea-lady')) return false; // (a dead Tea Lady whose ability the Bone Collector gave back still guards: a rules question, see INBOX)
		const nb = nearestLiving(s, x.id);
		return nb.length === 2 && nb.includes(id) && nb.every((n) => (how === 'surely' ? surely : couldBe)(s, n, 'good'));
	});
}
/** Whether a Gambler's guess is right: 'either' where the player may register as that character or as another. */
function guessed(s: GameState, target: SeatId, character: string | undefined): 'right' | 'wrong' | 'either' {
	const may = mayRegister(s, target).chars;
	if (!character || !may.has(character)) return 'wrong';
	return may.size > 1 ? 'either' : 'right';
}

/** Woke tonight to use their own ability (drunk or not): not the evil team's first-night info, a reveal, or being told something. */
const NOT_OWN = new Set(['reveal', 'minion-info', 'demon-info', 'new-demon', 'exorcised', 'gossip', 'moonchild', 'lunatic-info', 'sweetheart', 'traveller-info', 'told', 'xaan', 'princess', 'life', 'mezepheles', 'yaggababble', 'tea', 'shears', 'legion', 'monsta-kill', 'atheist', 'riot-rise', 'lil-monsta', 'riot', 'amnesiac-hand', 'cacklejack']);
/** Steps whose named player is not woken (the Storyteller acts, or the Demon wakes for the Barber). */
const SLEEPS = new Set(['gossip', 'moonchild', 'sweetheart', 'barber', 'xaan', 'princess', 'mezepheles', 'yaggababble', 'legion', 'monsta-kill', 'atheist', 'riot-rise', 'amnesiac-hand', 'cacklejack']);
const wokeForAbility = (s: GameState, id: SeatId) => (s.night?.done ?? []).some((d) => {
	const [kind, at] = d.split(':');
	return Number(at) === id && !NOT_OWN.has(kind) && !kind.startsWith('hand-');
});

/**
 * What an Amnesiac's ability may truly say, worked out here anew: everybody who is surely what it asks after, with any
 * of those who only may be, counted, named or measured to.
 */
function riddleSays(s: GameState, to: SeatId, r: Rule, chosen: SeatId[], text: string): boolean | null {
	const n = s.order.length, at = s.order.indexOf(to), nm = (x: SeatId) => s.seats[x].name, takes = r.how === 'far' || r.how === 'way' ? 0 : r.how === 'character' ? 1 : r.who === 'one' ? 1 : r.who === 'two' ? 2 : r.who === 'three' ? 3 : 0;
	if (chosen.length !== takes || new Set(chosen).size !== takes) return null;
	const chars = getScript(s.scriptId).characters, called = (c: string) => charDef(getScript(s.scriptId), c).name;
	if (r.how === 'character') { const c = [...new Set([...chars.map((x) => x.id), ...mayRegister(s, chosen[0]).chars])].find((x) => text === `${nm(chosen[0])} is the ${called(x)}`); return c ? mayRegister(s, chosen[0]).chars.has(c) : null; }
	const round = Array.from({ length: n - 1 }, (_, k) => s.order[(at + k + 1) % n]), live = round.filter((x) => isAlive(s, x)), noms = s.day ? s.day.nominations.map((x) => x.nominator) : s.night?.dayNominators ?? [], votes = s.day ? s.day.nominations.flatMap((x) => x.voters) : s.night?.dayVoters ?? [];
	const about = r.how === 'far' || r.how === 'way' ? round : takes ? chosen : r.who === 'neighbours' ? [...new Set([live[0], live.at(-1)!])].filter((x) => x !== undefined) : r.who === 'living' ? live : r.who === 'dead' ? s.order.filter((x) => !isAlive(s, x)) : [...new Set(r.who === 'nominators' ? noms.filter((x) => x >= 0) : votes)];
	const spoilt = (x: SeatId) => s.seats[x].character === 'cannibal' && !!s.seats[x].eaten?.evil;
	const may = (x: SeatId) => (r.what === 'sick' ? dp(s, x) || spoilt(x) : r.what === 'evil' || r.what === 'good' ? mayRegister(s, x).aligns.has(r.what) : mayBeTeam(s, x, r.what)), must = (x: SeatId) => (r.what === 'sick' ? dp(s, x) : r.what === 'evil' || r.what === 'good' ? mayRegister(s, x).aligns.size === 1 && may(x) : mustBeTeam(s, x, r.what));
	// (a dead Cannibal who had eaten somebody evil: poisoned still, or not, as the Storyteller sees it)
	const sure = about.filter(must), maybe = about.filter((x) => may(x) && !must(x)), how = takes === 1 ? 'any' : r.how;
	for (let m = 0; m < 1 << Math.min(12, maybe.length); m++) {
		const are = [...sure, ...maybe.filter((_, i) => m >> i & 1)], cw = are.map((x) => round.indexOf(x) + 1);
		const say = how === 'any' ? [are.length ? 'Yes' : 'No'] : how === 'count' ? [String(are.length)] : how === 'which' ? (are.length ? are.map(nm) : ['None of them']) : !are.length ? ['There is none'] : how === 'far' ? [String(Math.min(...cw.map((k) => Math.min(k, n - k))))] : [Math.min(...cw) < n - Math.max(...cw) ? 'Clockwise' : Math.min(...cw) > n - Math.max(...cw) ? 'Anticlockwise' : 'The same both ways'];
		if (say.includes(text)) return true;
	}
	return false;
}

/** Is this information true for this role? (null: it is not information that role gets.) */
/** Told by the Barista that they are sober: nobody registers as anything but what they are. */
const plainFor = (s: GameState, to: SeatId): GameState => !s.effects.some((e) => e.kind === 'sober' && e.target === to && e.role === 'barista' && e.by !== null && working(s, e.by, 'barista')) ? s : {
	...s, redHerring: null, gift: s.gift === 'recluse' ? undefined : s.gift,
	effects: [...s.effects.filter((e) => e.kind !== 'registers-evil'), ...s.seats.filter((x) => x.character === 'spy' || holds(x, 'recluse')).map((x) => ({ kind: 'drunk' as const, target: x.id, by: null, role: 'x', until: 'dusk' as const }))]
};
function trueInfo(was: GameState, to: SeatId, role: string, info: Info): boolean | null {
	const s = plainFor(was, to);
	const pairTeam: Record<string, string> = { washerwoman: 'townsfolk', librarian: 'outsider', investigator: 'minion' };
	if (role in pairTeam) {
		if (role === 'librarian' && info.kind === 'none') {
			// "No Outsiders" is true if everyone can register as something other than an Outsider.
			return s.seats.every((x) => [...mayRegister(s, x.id).chars].some((c) => teamIn(s, c) !== 'outsider'));
		}
		if (info.kind !== 'pair' || info.players.includes(to) || info.players[0] === info.players[1] || teamIn(s, info.character) !== pairTeam[role]) return null;
		return info.players.some((p) => mayRegister(s, p).chars.has(info.character));
	}
	if (role === 'chef' && info.kind === 'number') {
		// Each neighbouring pair on its own: a Spy or Recluse may read differently for each pair.
		const o = s.order;
		let lo = 0, hi = 0;
		for (let i = 0; i < o.length; i++) {
			const pair = [o[i], o[(i + 1) % o.length]].map((id) => mayRegister(s, id).aligns);
			if (pair.every((a) => a.has('evil') && a.size === 1)) lo++;
			if (pair.every((a) => a.has('evil'))) hi++;
		}
		return info.value >= lo && info.value <= hi;
	}
	if (role === 'empath' && info.kind === 'number') {
		if (info.value < 0 || info.value > 2) return null; // an Empath only ever hears 0, 1 or 2
		const nb = nearestLiving(s, to);
		return overAlignments(s, nb, (evil) => nb.filter(evil).length).has(info.value);
	}
	if (role === 'fortune-teller' && info.kind === 'fortune') {
		const ps = info.players;
		const yesMay = ps.some((p) => mayBeTeam(s, p, 'demon') || s.redHerring === p);
		const yesMust = ps.some((p) => mustBeTeam(s, p, 'demon') || s.redHerring === p);
		return info.yes ? yesMay : !yesMust;
	}
	if (role === 'undertaker' && info.kind === 'character') return !!s.lastExecution && [s.lastExecution.seat, s.lastExecution.also].some((x) => x !== undefined && mayRegister(s, x).chars.has(info.character));
	if (role === 'ravenkeeper' && info.kind === 'reveal') return mayRegister(s, info.player).chars.has(info.character);
	if (role === 'grandmother' && info.kind === 'reveal') {
		const t = teamIn(s, info.character);
		if (info.player === to || (t !== 'townsfolk' && t !== 'outsider')) return null;
		const reg = mayRegister(s, info.player);
		return reg.chars.has(info.character) && reg.aligns.has('good');
	}
	if (role === 'chambermaid' && info.kind === 'woke') {
		const [a, b] = info.players;
		if (a === b || a === to || b === to || !isAlive(s, a) || !isAlive(s, b) || info.value < 0 || info.value > 2) return null;
		return [a, b].filter((p) => wokeForAbility(s, p)).length === info.value;
	}
	if ((role === 'godfather-info' || role === 'godfather') && info.kind === 'characters') {
		if (info.characters.some((c) => teamIn(s, c) !== 'outsider')) return null;
		const must = s.seats.filter((x) => mustBeTeam(s, x.id, 'outsider')).map((x) => x.character);
		return must.every((c) => info.characters.includes(c)) && info.characters.every((c) => s.seats.some((x) => mayRegister(s, x.id).chars.has(c)));
	}
	if (role === 'clockmaker' && info.kind === 'number') {
		const n = s.order.length;
		const dist = (a: SeatId, b: SeatId) => { const d = Math.abs(s.order.indexOf(a) - s.order.indexOf(b)); return Math.min(d, n - d); };
		return s.seats.some((d) => {
			// (the official jinx: the Summoner seems to be the Demon to the Clockmaker)
			if (!mayBeTeam(s, d.id, 'demon') && d.character !== 'summoner' && d.gained?.character !== 'summoner') return false;
			const may = s.seats.filter((m) => m.id !== d.id && m.character !== 'summoner' && mayBeTeam(s, m.id, 'minion')).map((m) => dist(d.id, m.id));
			const must = s.seats.filter((m) => m.id !== d.id && m.character !== 'summoner' && mustBeTeam(s, m.id, 'minion')).map((m) => dist(d.id, m.id));
			// The nearest of whoever counts as a Minion: a distance one of them sits at, no further than one who must count.
			return may.includes(info.value) && (!must.length || info.value <= Math.min(...must));
		});
	}
	if (role === 'dreamer' && info.kind === 'dream') {
		const al = info.characters.map((c) => teamAlignment(teamIn(s, c)));
		if (info.player === to || s.seats[info.player].traveller || al[0] === al[1]) return null;
		return info.characters.some((c) => mayRegister(s, info.player).chars.has(c));
	}
	if (role === 'mathematician' && info.kind === 'number') return info.value >= 0 && info.value <= s.seats.length ? true : null;
	if ((role === 'flowergirl' || role === 'town-crier') && info.kind === 'yesno') {
		const n = s.night!;
		const who = role === 'flowergirl' ? n.dayVoters ?? [] : n.dayNominators ?? [];
		const team = role === 'flowergirl' ? 'demon' : 'minion';
		return info.yes ? who.some((x) => mayBeTeam(s, x, team)) : !who.some((x) => mustBeTeam(s, x, team));
	}
	if (role === 'oracle' && info.kind === 'number') {
		const dead = s.seats.filter((x) => !x.alive);
		const lo = dead.filter((x) => !mayRegister(s, x.id).aligns.has('good')).length;
		const hi = dead.filter((x) => mayRegister(s, x.id).aligns.has('evil')).length;
		return info.value >= lo && info.value <= hi;
	}
	if (role === 'seamstress' && info.kind === 'same') {
		const [a, b] = info.players;
		if (a === b || a === to || b === to) return null;
		const A = [...mayRegister(s, a).aligns], B = [...mayRegister(s, b).aligns];
		return info.yes ? A.some((x) => B.includes(x)) : A.some((x) => B.some((y) => y !== x));
	}
	if (role === 'juggler' && info.kind === 'number') {
		const gs = s.effects.filter((e) => e.kind === 'juggled' && e.by === to);
		const may = gs.filter((g) => mayRegister(s, g.target).chars.has(g.note ?? '')).length;
		const must = gs.filter((g) => [...mayRegister(s, g.target).chars].every((c) => c === g.note)).length;
		return info.value >= must && info.value <= may;
	}
	if (role === 'noble' && info.kind === 'trio') {
		const p = info.players;
		if (new Set(p).size !== 3 || p.includes(to)) return null;
		// Exactly one of the three evil, some way they may register.
		const may = p.filter((x) => mayRegister(s, x).aligns.has('evil')).length;
		const must = p.filter((x) => !mayRegister(s, x).aligns.has('good')).length;
		return must <= 1 && may >= 1;
	}
	if (role === 'amnesiac' && info.kind === 'riddle') { const own = s.riddles?.find((x) => x.seat === to)?.rule; return own ? riddleSays(s, to, own, info.players, info.text) : null; }
	if (role === 'general' && info.kind === 'winning') return true;
	if (['word', 'mezepheles', 'yaggababble', 'cannibal', 'pixie'].includes(role) && info.kind === 'secret') return !!info.text.trim();
	if (role === 'choirboy' && info.kind === 'seen') {
		const ks = Object.entries(s.night?.demonKillers ?? {}).filter(([v, k]) => s.seats[Number(v)].character === 'king' && teamIn(s, s.seats[k].character) === 'demon').map(([, k]) => k);
		return mayBeTeam(s, info.player, 'demon') && (!ks.length || ks.includes(info.player) || teamIn(s, s.seats[info.player].character) !== 'demon');
	}
	if (role === 'pixie' && info.kind === 'character') return teamIn(s, info.character) === 'townsfolk' && s.seats.some((x) => x.id !== to && mayRegister(s, x.id).chars.has(info.character));
	if (role === 'bounty-hunter' && info.kind === 'seen') return mayRegister(s, info.player).aligns.has('evil');
	if (role === 'cult-leader' && info.kind === 'side') return true; // (checked with what it does: it is told as it is)
	if (role === 'king' && info.kind === 'character') return s.seats.some((x) => x.alive && mayRegister(s, x.id).chars.has(info.character));
	if (role === 'steward' && info.kind === 'seen') return info.player === to ? null : mayRegister(s, info.player).aligns.has('good');
	// Whom to show is the Storyteller's judgement: never wrong, but never themself.
	if (role === 'high-priestess' && info.kind === 'seen') return info.player === to ? null : true;
	// (another kind of character than the last one shown, unless either may seem to be of more than one)
	if (role === 'balloonist' && info.kind === 'seen') {
		if (info.player === to) return null;
		const last = s.effects.find((x) => x.kind === 'chose-last' && x.role === 'balloonist' && x.by === to)?.note, kinds = [...mayRegister(s, info.player).chars].map((x) => teamIn(s, x));
		return !last || last === 'any' || kinds.some((k) => k !== last);
	}
	if (role === 'village-idiot' && info.kind === 'side') return mayRegister(s, info.player).aligns.has(info.good ? 'good' : 'evil');
	if (role === 'knight' && info.kind === 'players') {
		const [a, b] = info.players;
		return a === b || a === to || b === to ? null : info.players.every((x) => !mustBeTeam(s, x, 'demon'));
	}
	if (role === 'shugenja' && info.kind === 'way') {
		// Some way of registering has the nearest evil player on that side, or as near on both.
		const o = s.order, at = o.indexOf(to), n = o.length;
		const near = (d: number, evil: (x: SeatId) => boolean) => { for (let k = 1; k < n; k++) if (evil(o[(at + d * k + n * k) % n])) return k; return n; };
		const d = info.clockwise ? 1 : -1;
		return near(d, (x) => mayRegister(s, x).aligns.has('evil')) <= near(-d, (x) => !mayRegister(s, x).aligns.has('good'));
	}
	if (role === 'sage' && info.kind === 'players') {
		if (info.players[0] === info.players[1]) return null;
		// The Demon that killed them, or one who is no Demon and may register as one.
		const killer = s.night?.demonKillers?.[to];
		const known = killer !== undefined && teamIn(s, s.seats[killer].character) === 'demon';
		return info.players.some((x) => mayBeTeam(s, x, 'demon') && (!known || x === killer || teamIn(s, s.seats[x].character) !== 'demon'));
	}
	return null;
}

const townsfolkRole = (s: GameState, kind: string) => getScript(s.scriptId).characters.some((c) => c.id === kind && c.team === 'townsfolk');
/** Both twins alive and a working Evil Twin: good cannot win. */
const twinsHold = (s: GameState) => s.effects.some((e) => e.kind === 'twin' && e.by !== null && s.seats[e.target].alive && working(s, e.by, 'evil-twin'));
/** A working Vortox: Townsfolk information must be false. */
const vortoxOn = (s: GameState) => s.seats.some((x) => working(s, x.id, 'vortox'));

/**
 * Must this player's answer be false? A working Vortox, a Townsfolk's information (not the Mathematician's count), and
 * the player really a Townsfolk (drunk and poisoned too) or at least sober.
 */
/** The Barista has them act twice until dusk. */
const twiceOn = (s: GameState, id: SeatId) => s.effects.some((x) => x.kind === 'twice' && x.target === id);
const mustLieTo = (s: GameState, to: SeatId, role: string) => vortoxOn(s) && !['mathematician', 'high-priestess', 'general', 'cult-leader'].includes(role) && !(role === 'balloonist' && ['any', undefined].includes(s.effects.find((x) => x.kind === 'chose-last' && x.role === 'balloonist' && x.by === to)?.note)) && townsfolkRole(s, role) && (!dpAs(s, to, role) || teamIn(s, s.seats[to].character) === 'townsfolk');
/**
 * The official night sheet (The Pandemonium Institute's data, read here from
 * docs/rules/characters.json, not from the engine): each wake's place.
 */
const SHEET = JSON.parse(readFileSync(new URL('../../docs/rules/characters.json', import.meta.url), 'utf8')) as {
	nightSheet: { firstNight: string[]; otherNight: string[] };
	characters: { id: string; name: string }[];
};
const ourId = (official: string) => {
	if (official === 'minioninfo') return 'minion-info';
	if (official === 'demoninfo') return 'demon-info';
	const c = SHEET.characters.find((x) => x.id === official);
	return c ? c.name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : official;
};
const FIRST_SHEET = SHEET.nightSheet.firstNight.map(ourId);
const OTHER_SHEET = SHEET.nightSheet.otherNight.map(ourId);
/** The Cannibal also acts as the good player they ate, or (poisoned, having eaten an evil one) as the ability they were shown. */
const cannibalHolds = (seat: { character: string; eaten?: { character: string; evil: boolean; told?: string | null } }, role: string) =>
	(seat.character === 'cannibal' || seat.character === 'pixie') && !!seat.eaten && (seat.eaten.evil ? seat.eaten.told === role : seat.eaten.character === role);
/** Where a step falls on the sheet tonight, or -1 if that kind never wakes tonight. */
function sheetPlace(kind: string, firstNight: boolean, madeTonight: boolean): number {
	const sheet = firstNight ? FIRST_SHEET : OTHER_SHEET;
	// (the Storyteller's own night deaths, where the sheet has the Demon's)
	if (kind === 'atheist' || kind === 'monsta-kill') return OTHER_SHEET.indexOf(kind === 'atheist' ? 'legion' : 'lil-monsta') + (kind === 'atheist' ? 0 : 0.5);
	if (kind === 'amnesiac-hand') return sheet.indexOf('amnesiac');
	if (kind === 'riot-rise') return OTHER_SHEET.indexOf('riot') + 0.5;
	if (kind === 'reveal') return firstNight ? 10_000 : -1;
	if (kind === 'wraith') return 20_000; // (the last of all: told what they saw)
	if (kind === 'life') return firstNight ? -1 : sheet.indexOf('al-hadikhia');
	if (/^cast-/.test(kind)) return firstNight ? sheet.indexOf('kazali') : -1;
	if (kind === 'tea') return firstNight ? -1 : sheet.indexOf('hatter');
	if (kind === 'shears') return firstNight ? -1 : sheet.indexOf('barber');
	if (kind === 'summoner-info') return firstNight ? sheet.indexOf('summoner') : -1;
	if (kind.startsWith('hand-')) return sheet.indexOf(kind.slice(5));
	if (kind === 'word') return Math.min(...['mezepheles', 'yaggababble'].map((c) => sheet.indexOf(c)).filter((x) => x >= 0)); // (which of the two: below)
	if (kind === NEW_DEMON) return madeTonight ? sheet.indexOf('kazali') + 0.5 : sheet.indexOf('scarlet-woman');
	if (kind === 'godfather-info') return firstNight ? sheet.indexOf('godfather') : -1;
	if (kind === 'lunatic-info' || kind === 'lunatic') return sheet.indexOf('lunatic');
	if (kind === 'exorcised') return firstNight ? -1 : sheet.indexOf('exorcist') + 0.5;
	return sheet.indexOf(kind);
}

/**
 * Grimoire's one departure from the sheet, asked for by its owner: with a Poisoner at the table they wake first on
 * the first night, and the evil team learn each other straight after, in the sheet's own order among themselves.
 */
const EVIL_TEAM = ['minion-info', 'lunatic-info', 'demon-info'];
const afterPoisoner = (kind: string) => FIRST_SHEET.indexOf('poisoner') + (EVIL_TEAM.indexOf(kind) + 1) / 10;

// ---- the checks -------------------------------------------------------------------------

/**
 * The rules, checked event by event. `before` is the state just before each
 * event, so a check sees exactly what the engine saw.
 */
export class Checker {
	violations: Violation[] = [];
	accepted = 0;
	private dead = new Set<SeatId>();
	/** The wake order of steps resolved tonight, to check they never go backwards. */
	private lastOrder = -Infinity;
	/** Living players just before the most recent death in this command. */
	private aliveBeforeDeath = 0;
	/** The last death in this command, if any. */
	/** The Banshees the Demon killed. */
	private wailing = new Set<number>();
	/** Whom each Fearmonger chose last, while it took; the Viziers everyone knows of; the Boomdandy's three. */
	private dreads = new Map<number, number>();
	private known = new Set<number>();
	/** Who has said a Mezepheles's word: the Mezepheles to them. How often each phrase was said today. */
	private saidIt = new Map<number, number>();
	private phrased = new Map<number, number>();
	/** What the ones the Al-Hadikhia chose have said tonight. */
	private lives: { by: number; seats: number[]; live: boolean[] } | null = null;
	private booming = false;
	/** The Hatters who died with their ability since the last dawn; those at the tea. */
	private hattersLost = 0;
	private atTea = new Set<number>();
	/** The Storyteller summons for a living Summoner who lost the ability to the Courtier or the Preacher, or who is one no more (the official jinxes). */
	private handSummons(b: GameState, id: number): boolean {
		return byHand(b, id, 'summoner') || (holds(b.seats[id], 'summoner') && b.effects.some((e) => e.target === id && (e.kind === 'preached' || (e.kind === 'drunk' && e.role === 'courtier')) && e.by !== null && (reallyAlive(b, e.by) || keeps(b, e.by)) && !dp(b, e.by, [e])));
	}
	/** Someone becomes another character by the Kazali, the Engineer, the Hatter's death or the Summoner: only as each may. */
	private remade(b: GameState, id: number, to: string, by: string): boolean {
		const old = teamIn(b, b.seats[id].character), team = teamIn(b, to), kind = this.due?.kind ?? '', night = b.night?.n ?? 0, free = !this.start!.seats.some((x) => x.character === to);
		switch (by) {
			case 'kazali': this.hit('the Kazali makes a Minion'); return night === 1 && /^cast-/.test(kind) && b.seats[this.due!.seat!].character === 'kazali' && old !== 'minion' && old !== 'demon' && team === 'minion' && free && !b.seats[id].traveller;
			case 'engineer': this.hit(`the Engineer makes a ${team}`); return kind === 'engineer' && working(this.start!, this.due!.seat!, 'engineer') && old === team && (team === 'minion' || team === 'demon') && free;
			case 'hatter': this.hit(`the Hatter's death: another ${team}`); {
				if (kind !== 'tea' || this.due!.seat !== id) return false;
				// (Lil' Monsta, and with it a Minion nobody is, for the one Demon)
				if (this.events.some((x) => x.type === 'monsta-comes')) { this.hit('the Demon chose Lil\u2019 Monsta at the Hatter\u2019s death'); return old === 'demon' && team === 'minion' && free && !demonsAlive({ ...b, seats: b.seats.filter((x) => x.id !== id) } as GameState); }
				// (one another Minion holds, if they are still to choose)
				const holder = this.start!.seats.find((x) => x.character === to);
				if (holder && !free) this.hit('a Minion took what another still was');
				return old === team && (free ? team === 'minion' || team === 'demon' : team === 'minion' && !this.start!.night!.done.includes(`tea:${holder!.id}`));
			}
			case 'summoner': return /^(hand-)?summoner$/.test(kind) && team === 'minion' && this.events.some((x) => x.type === 'became-demon' && x.via === 'summoner') && (to === 'marionette' || this.events.some((x) => x.type === 'became-demon' && x.character === 'lord-of-typhon'));
			default: return false;
		}
	}
	/** No Demon yet, and one is to come: a Summoner alive (or the Storyteller in their place), and no Demon at the table, dead or alive. */
	private awaited(s: GameState): boolean {
		if (s.atheist || (s.monsta && s.monsta.seat === null)) return true;
		return !s.seats.some((x) => x.character && teamIn(s, x.character) === 'demon') && s.seats.some((x) => byHand(s, x.id, 'summoner') || (x.alive && holds(x, 'summoner'))) && (s.phase.kind === 'night' ? s.phase.n <= 3 : s.phase.kind === 'day' && s.phase.n < 3);
	}
	private lastDeath: { seat: SeatId; character: string; gave: string | null; gained?: { character: string; idle?: boolean }; eaten?: { character: string; evil: boolean; told?: string | null }; cause: string; working: boolean; alignment: string } | null = null;
	/** The step due when the command began (a command resolves the step it began on). */
	private due: ReturnType<typeof nextStep> = null;
	/** Whom a working Monk protects tonight, as the checker saw it chosen. */
	private monkTonight = new Set<SeatId>(); // (more than one Monk can be in play: an Apprentice, a Pit-Hag)
	/** The state when the current command began. */
	private start: GameState | null = null;
	/** Those who juggled and are yet to be asked, at nightfall: they wake tonight. */
	private jugglersTonight: SeatId[] = [];
	/** All the events of the current command. */
	private events: GameEvent[] = [];
	/** How far through the official night sheet tonight has got. */
	private sheetAt = -Infinity;
	/** Dead players who have used their vote, counted here, not read from the game. */
	private ghostsUsed = new Set<SeatId>();
	/** Players whose alignment an ability changed (the Goon): no longer tied to their character's colour. */
	private turned = new Set<SeatId>();
	/** Deaths so far in this command, by seat and cause. */
	/** The wish granted by this very command; and the Amnesiacs who have used an ability they have once. */
	private wished: { by: SeatId; wish: string; targets: SeatId[]; price?: string } | null = null;
	private wonUsed = new Set<SeatId>();
	private deathsNow: { seat: SeatId; cause: string }[] = [];
	/** Working Grandmothers whose grandchild the Demon killed in this command. */
	private grandmothersDue: SeatId[] = [];
	/** Dead Minions the Vigormortis kept, at dusk: they wake tonight (if their ability wakes them). */
	private keptAtDusk: { seat: SeatId; character: string }[] = [];
	/** The Fang Gu has jumped (once a game). */
	private fangJumped = false;
	/** Seamstresses who have used their once-per-game ability (since they last came back). */
	private seamstressUsed = new Set<SeatId>();
	private watched = new Set<SeatId>();
	private kings = new Set<string>();
	private golems = new Set<SeatId>();
	private golemNow: SeatId | null = null;
	private farmsLost = 0;
	/** Turned without a word since they became what they are. */
	private quietly = new Set<SeatId>();
	/** Sages the Demon killed tonight: they must wake. */
	private damselGuessers = new Set<SeatId>();
	private goodDead = new Set<SeatId>();
	private sagesTonight: SeatId[] = [];
	/** The Pit-Hag has made a Demon: more than one may live. */
	private pitHagDemon = false;
	/** Whether an Outsider died in the day before this night, by the character they were when they died. */
	private dayOutsiderDied = false;
	/** Moonchilds who have chosen since they last died. */
	private moonchildChose = new Set<SeatId>();
	/** Players whose character changed and who have not been told: what they knew before, and whether their team changed. */
	private owedChange = new Map<SeatId, { was: string; alignment: boolean }>();
	/** Players changed by the command now being checked (the wake it resolves was shown before). */
	private changedNow = new Set<SeatId>();
	private owe(b: GameState, id: SeatId, alignment: boolean) {
		const old = this.owedChange.get(id);
		this.owedChange.set(id, { was: old?.was ?? b.seats[id].believes, alignment: alignment || !!old?.alignment });
		this.changedNow.add(id);
		this.hit('a player is owed word of a change');
	}
	/** Twins who have been paired and not yet shown each other: player to the twin they are owed. */
	private owedTwin = new Map<SeatId, SeatId>();
	/** Players paired by the command now being checked (the wake it resolves was shown before). */
	private pairedNow = new Set<SeatId>();
	/** A wake is over (or skipped): whatever its player is owed must have been on its pages. */
	private wakeOver(step: NonNullable<ReturnType<typeof nextStep>>, skipped: boolean) {
		const to = step.seat;
		if (to === null || SLEEPS.has(step.kind) || step.kind.startsWith('hand-') || !this.start) return;
		if (step.kind === 'told') {
			if (nightSteps(this.start).some((x) => !x.done && x.seat === to && x.kind !== 'told' && !x.kind.startsWith('hand-') && !SLEEPS.has(x.kind))) this.fail('told-twice', `${this.start.seats[to].name} was woken only to be told, with another wake of theirs still to come`);
			this.hit('a wake only to tell a player something new');
		}
		const owed = this.owedChange.get(to);
		if (owed && !this.changedNow.has(to)) {
			if (skipped) { if (step.kind === 'told') this.owedChange.delete(to); }
			else {
				const name = charDef(getScript(this.start.scriptId), this.start.seats[to].believes).name;
				const page = wakeFor(this.start, step);
				const you = page.sections[0]?.lines[0] ?? '';
				if (you !== `the ${name}` && you !== `now the ${name}`) this.fail('told-of-change', `${this.start.seats[to].name}’s wake as ${step.kind} did not say they are the ${name}: "${you}"`);
				const team = page.sections.find((x) => x.title === 'Your team')?.lines[0];
				const night1 = this.start.night?.n === 1;
				// (said where the change turned them, or where their side is not their new character's usual one)
				const them = this.start.seats[to];
				const odd = them.character !== 'goon' && (!this.quietly.has(them.id) || this.events.some((x) => x.type === 'alignment-changed' && x.seat === them.id && !!x.quiet)) && them.alignment !== teamAlignment(charDef(getScript(this.start.scriptId), them.believes).team);
				const stated = (owed.alignment || odd) && !blind(this.start, them);
				// (summoned as a Demon and changed again before they woke: the page tells both at once)
				const both = this.start.night?.made?.some((m) => m.seat === to && m.acts);
				if (!night1 && !both && !!team !== stated) this.fail('told-of-change', `${this.start.seats[to].name}’s page ${team ? 'states a team that did not change' : 'does not state their new team'}`);
				if (!night1 && team && team !== (this.start.seats[to].alignment === 'evil' ? 'Evil' : 'Good')) this.fail('told-of-change', `${this.start.seats[to].name} is told the wrong team`);
				this.hit(step.kind === 'told' ? 'a change told on a wake of its own' : 'a change told on the player’s own wake');
				this.owedChange.delete(to);
			}
		}
		// (changed again by the choice made on this very wake: its pages had told them what they were until then)
		else if (owed && !skipped) owed.was = this.start.seats[to].believes;
		const partner = this.owedTwin.get(to);
		if (partner === undefined || this.pairedNow.has(to)) return;
		if (skipped) { if (step.kind === 'told') this.owedTwin.delete(to); return; }
		const page = wakeFor(this.start, step).twin;
		if (!page?.some((x) => x.lines.includes(this.start!.seats[partner].name))) this.fail('twins-told', `${this.start.seats[to].name}’s wake as ${step.kind} did not show their twin ${this.start.seats[partner].name}`);
		else this.hit('a twin is shown their twin');
		this.owedTwin.delete(to);
	}
	/** Sweethearts who were drunk or poisoned at the moment they died (and have not come back since). */
	private wastedSweethearts = new Set<SeatId>();
	/** A Sweetheart dies: what counts is their state at that moment. */
	private sweetheartDies(b: GameState, id: SeatId) {
		if (b.seats[id].character !== 'sweetheart') return;
		if (dp(b, id)) { this.wastedSweethearts.add(id); this.hit('a Sweetheart dies drunk or poisoned'); }
		else { this.wastedSweethearts.delete(id); this.hit('a Sweetheart dies sober'); }
	}
	/** How often each tricky situation came up (the robots must reach them): merged into the game's stats. */
	cover: Record<string, number> = {};
	private hit(k: string) { this.cover[k] = (this.cover[k] ?? 0) + 1; }
	/** A Scarlet Woman who must take over in this command (a Demon died with five or more alive). */
	private swDue: SeatId | null = null;
	/** A working Saint was executed in this command: evil must win. */
	private saintDue: string | false = false;
	/** The Virgin's first nomination in this command: the nominator must (or must not) be executed. */
	private virginDue: { nominator: SeatId; expect: 'must' | 'never' | 'maybe' } | null = null;
	/** Virgins who have been nominated since they last came back to life (their ability is used up). */
	private virginSpent = new Set<SeatId>();
	/** Redirected Mayor kills in this command: the victim must die or be saved. */
	private redirected: SeatId[] = [];
	/** The block and the highest vote today, tracked here from the vote tallies alone (null when a Judge's pardon makes it unknowable). */
	private blockSeat: SeatId | null = null;
	/** Executions since dawn, and the Beggars' tokens, counted here. */
	private executedToday = 0;
	private exiledToday = new Set<SeatId>();
	private tokens = new Map<SeatId, number>();
	private blockVotes = 0;
	private blockKnown = true;
	private tiedToday = false;
	/** Who was alive when the night began, to check the dawn announcement. */
	private aliveAtNightfall = new Set<SeatId>();
	/** Everything accepted so far, to check that undo (drop the last events, replay) rebuilds the game. */
	private history: { before: GameState; cmd: Command; events: GameEvent[]; mark: number }[] = [];
	private allEvents: GameEvent[] = [];

	private fail(rule: string, detail: string) {
		this.violations.push({ rule, detail, at: this.accepted });
	}

	/** A refused vote: with a working Voudon, the dead (token or none) and the Voudon must never be turned down. */
	refusedVote(s: GameState, cmd: Command) {
		if (cmd.type !== 'vote' || s.phase.kind !== 'day' || !s.day || s.day.executed !== null) return;
		const last = s.day.nominations[s.day.nominations.length - 1];
		if (!last || last.votes !== null || !s.seats.some((x) => working(s, x.id, 'voudon'))) return;
		// (asked whether it was only evil hands)
		if (cmd.legionFails === undefined && s.seats.some((x) => x.character === 'legion')) return;
		if (new Set(cmd.voters).size === cmd.voters.length && cmd.voters.every((v) => s.seats[v] && (!s.seats[v].alive || s.seats[v].character === 'voudon'))) this.fail('voudon', 'a vote by the dead and the Voudon alone was refused');
	}

	/** A refused "tell": the engine must never turn down information that is true, nor anything well-formed for a drunk or poisoned player. */
	refusedTell(s: GameState, cmd: Command) {
		if (cmd.type !== 'tell' || s.phase.kind !== 'night' || cmd.override) return;
		const due = nextStep(s);
		if (!due || due.seat === null || stepAction(due.kind) !== 'tell') return;
		// A Fortune Teller with no red herring is asked for one first, whatever the answer.
		if (due.kind === 'fortune-teller' && s.redHerring === null && has_(s, due.seat, 'fortune-teller')) return;
		// (the Pixie is only ever shown a Townsfolk)
		if (due.kind === 'pixie' && cmd.info.kind === 'character' && teamIn(s, cmd.info.character) !== 'townsfolk') return;
		const truth = trueInfo(s, due.seat, due.kind, cmd.info);
		if (mustLieTo(s, due.seat, due.kind)) return; // the truth is not allowed
		const back = perform(s, cmd); if (!back.ok && back.decision?.startsWith('newTwin:')) return; // (true, and first another twin)
		if (truth === true) this.fail('true-info-refused', `${s.seats[due.seat].name} (${due.kind}) could not be told the truth: ${JSON.stringify(cmd.info)}`);
		else if (truth === false && dpAs(s, due.seat, due.kind)) this.fail('droisoned-info-refused', `${s.seats[due.seat].name} (${due.kind}, drunk or poisoned) could not be told ${JSON.stringify(cmd.info)}`);
	}

	/** An accepted command: check each event it caused, then the state it left. */
	accept(prev: GameState, cmd: Command, events: GameEvent[], result: GameState) {
		this.accepted++;
		this.lastDeath = null;
		this.start = prev;
		outsiders = new Set(prev.seats.length ? scriptOf(prev).characters.filter((x) => x.team === 'outsider' && !['hermit', 'drunk', 'lunatic'].includes(x.id)).map((x) => x.id) : []);
		this.events = events;
		this.deathsNow = [];
		this.golemNow = null;
		this.farmsLost = 0;
		this.pairedNow = new Set();
		this.changedNow = new Set();
		this.grandmothersDue = [];
		this.swDue = null;
		this.saintDue = false;
		this.virginDue = null;
		this.redirected = [];
		const blockAtStart = this.blockKnown ? this.blockSeat : undefined;
		this.due = prev.phase.kind === 'night' ? nextStep(prev) : null;
		this.wakePages(prev);
		const d = this.due;
		for (const e of events) {
			if (e.type === 'evil-info-shown' && prev.seats[e.to]?.character === 'marionette') this.fail('marionette-not-told', `${prev.seats[e.to].name} the Marionette was shown the evil team`);
		}
		const nightCommand = ['acknowledge', 'choose', 'tell', 'skip'].includes(cmd.type);
		if (d && d.seat !== null && nightCommand && !prev.seats[d.seat].alive && !prev.seats[d.seat].undead && !['ravenkeeper', 'moonchild', 'reveal', 'sage', 'sweetheart', 'barber', 'told', 'life', 'mezepheles'].includes(d.kind) && !d.kind.startsWith('hand-') && !(d.kind === 'al-hadikhia' && prev.mastermind) && !keeps(prev, d.seat)) {
			if (!['atheist', 'tea'].includes(d.kind)) this.fail('dead-do-not-wake', `${prev.seats[d.seat].name} (dead) woke as ${d.kind}`);
		}
		let cur = prev;
		for (const e of events) {
			const next = reduce(cur, e);
			this.event(cur, e, next, cmd);
			cur = next;
		}
		const folded = cur;
		this.state(result, prev);
		this.afterCommand(prev, cmd, events, result);
		this.later(prev, cmd, events, result, blockAtStart);
		this.undoRedo(prev, cmd, events, folded, result);
	}

	/** The pages a player is handed at their wake: never the truth about a misled or sickened player. */
	private wakePages(prev: GameState) {
		const d = this.due;
		if (!d || d.seat === null || prev.phase.kind !== 'night') return;
		const x = prev.seats[d.seat];
		let wake: ReturnType<typeof wakeFor>;
		try { wake = wakeFor(prev, d, null); } catch (err) { this.fail('wake-pages', `the pages for ${d.kind} crashed: ${(err as Error).message}`); return; }
		const text = JSON.stringify(wake);
		// A twin page goes to the two twins alone, names the other one, and shows both the same sort of thing.
		if (wake.twin) {
			const partners = prev.effects.flatMap((e) => (e.kind !== 'twin' || e.by === null ? [] : e.by === d.seat ? [e.target] : e.target === d.seat ? [e.by] : []));
			const allowed = new Set(partners.flatMap((p) => [prev.seats[p].name, ...(prev.twinNamesOnly ? [] : [charDef(getScript(prev.scriptId), prev.seats[p].character).name])]));
			if (!partners.length) this.fail('twin-leak', `${x.name}, who has no twin, is shown a twin page as ${d.kind}`);
			else if (wake.twin.some((q) => q.lines.some((l) => !allowed.has(l)))) this.fail('twin-leak', `${x.name}'s twin page shows ${JSON.stringify(wake.twin.map((q) => q.lines))}`);
		}
		if (x.character !== x.believes && d.kind !== NEW_DEMON) {
			const real = charDef(getScript(prev.scriptId), x.character).name;
			if (wake.role === x.character || new RegExp(`\\b${real}\\b`).test(text.replace('Drunk: votes are open', ''))) this.fail('wake-hides-misled', `${x.name} (really the ${real}) is shown the ${real} on their pages`);
		}
		// A drunk or poisoned player's pages are the same as a healthy one's (the Spy sees the whole grimoire, flags and all).
		// (nor the gift of a Boffin the Demon itself would have poisoned, were it well)
		// (a poisoned No Dashii poisons no Magician: not the page that differs, but who the Magician fools)
		if (dp(prev, d.seat) && d.kind !== 'spy' && d.kind !== 'widow' && !(d.kind === prev.gift && prev.effects.some((e) => e.by === d.seat && e.kind === 'poisoned' && (prev.seats[e.target].character === 'boffin' || prev.seats[e.target].gained?.character === 'boffin'))) && !(['no-dashii', 'xaan'].includes(x.character) && prev.seats.some((q) => q.character === 'magician' || q.character === 'poppy-grower'))) {
			this.hit('a drunk or poisoned player is woken');
			const healthy = { ...prev, effects: prev.effects.filter((e) => e.target !== d.seat || (e.kind !== 'poisoned' && e.kind !== 'drunk')) };
			if (JSON.stringify(wakeFor(healthy, d, null)) !== text) this.fail('wake-hides-poison', `${x.name}'s pages as ${d.kind} differ because they are drunk or poisoned`);
		}
		// What the Storyteller is offered to say: true to the sober (false under the Vortox), anything well-formed to the drunk and poisoned.
		if (stepAction(d.kind) === 'tell') {
			const others = prev.seats.map((s) => s.id).filter((id) => id !== d.seat);
			const alive = others.filter((id) => prev.seats[id].alive);
			const chosen = d.kind === 'chambermaid' ? alive.slice(0, 2) : d.kind === 'fortune-teller' || d.kind === 'seamstress' ? others.slice(0, 2) : d.kind === 'dreamer' ? others.filter((x) => !prev.seats[x].traveller).slice(0, 1) : d.kind === 'ravenkeeper' || d.kind === 'village-idiot' ? others.slice(0, 1) : [];
			const cands = infoCandidates(prev, d.kind, d.seat, chosen);
			// Choosing the Goon first tonight makes them drunk (and turns the Goon) before they learn anything.
			const seen = afterGoonPlain(prev, d.kind, d.seat, chosen);
			const mustLie = mustLieTo(seen, d.seat, d.kind);
			const sick = dpAs(seen, d.seat, d.kind);
			for (const c of cands) {
				const truth = trueInfo(seen, d.seat, d.kind, c.info);
				if (truth === null) { this.fail('candidate-well-formed', `${x.name} (${d.kind}) is offered ${JSON.stringify(c.info)}, of the wrong shape`); continue; }
				if (truth !== c.truthful) this.fail('candidate-marked-right', `${x.name} (${d.kind}) is offered ${JSON.stringify(c.info)} marked truthful=${c.truthful}, really ${truth}`);
				if (mustLie ? truth : !sick && !truth) this.fail('candidate-fits', `${x.name} (${d.kind}), sober, is offered ${truth ? 'a truth under the Vortox' : 'a falsehood'}: ${JSON.stringify(c.info)}`);
			}
			if (sick && cands.length && cands.some((c) => c.truthful)) this.hit(cands.some((c) => !c.truthful) ? 'a drunk or poisoned player is offered false answers' : 'a drunk or poisoned player is offered only true answers');
		}
	}

	/** Consequences that must follow from what happened in a command: the other half of each rule. */
	private later(prev: GameState, cmd: Command, events: GameEvent[], result: GameState, blockAtStart: SeatId | null | undefined) {
		const has = (f: (e: GameEvent) => boolean) => events.some(f);
		const nm = (id: SeatId) => `${prev.seats[id]?.name}(${prev.seats[id]?.character})`;
		// Scarlet Woman: a Demon died with five or more alive, so a working one became the Demon (same command, no one else).
		if (this.swDue !== null && !this.saintDue) {
			if (!has((e) => e.type === 'became-demon' && e.via === 'scarlet-woman' && e.seat === this.swDue)) this.fail('scarlet-woman-takes-over', `a Demon died with ${this.aliveBeforeDeath} alive and ${nm(this.swDue)}, a working Scarlet Woman, did not take over`);
		}
		// Saint: executed (and working), evil has won.
		if (this.saintDue && !(result.phase.kind === 'over' && won(result) === this.saintDue)) this.fail('saint-loses', 'a working Saint was executed and their team did not lose');
		if (this.saintDue) this.swDue = null;
		// Virgin: Townsfolk nominator executed, anyone else not (for a Spy or Recluse the Storyteller decides).
		if (cmd.type === 'nominate' && this.virginDue) {
			const done = has((e) => e.type === 'executed' && (e.seat === this.virginDue!.nominator || events.some((x) => x.type === 'scapegoat' && x.seat === e.seat && x.instead === this.virginDue!.nominator)));
			const any = has((e) => e.type === 'executed');
			if (this.virginDue.expect === 'must' && !done && result.seats[this.virginDue.nominator].alive) this.fail('virgin-fires', `${nm(cmd.nominator)} is a Townsfolk, nominated a working Virgin for the first time, and was not executed`);
			if (this.virginDue.expect === 'never' && any) this.fail('virgin-fires', `${nm(cmd.nominator)} was executed though the Virgin could not fire (spent, drunk, poisoned, or a non-Townsfolk nominator)`);
			if (done) this.hit('virgin executes a Townsfolk');
		}
		// Mayor: the player the kill was bounced to dies or is saved (unless already dead).
		for (const to of this.redirected) {
			if (!has((e) => (e.type === 'died' || e.type === 'seems-dead') ? e.seat === to : e.type === 'kill-prevented' && e.target === to)) this.fail('mayor-bounce', `the kill bounced to ${nm(to)} and nothing happened to them`);
		}
		// Starpass: a working Imp choosing itself (unprotected) dies, and the Scarlet Woman, the only Minion, or the Storyteller's choice becomes the Imp.
		for (const e of events) {
			if (e.type !== 'chose' || e.role !== 'imp' || !e.effective || e.targets[0] !== e.by || !prev.seats[e.by].alive) continue;
			const goon = (s: GameState) => s.effects.some((x) => x.kind === 'drunk' && x.role === 'goon' && x.target === e.by);
			if (goon(prev) !== goon(result)) continue; // caught by the Goon on the way
			if (protectedTonight(prev, e.by)) {
				this.hit('starpass: the Monk protects the Imp');
				if (has((x) => x.type === 'died' && x.seat === e.by) || has((x) => x.type === 'became-demon')) this.fail('starpass', 'the Monk-protected Imp chose itself and something happened');
				continue;
			}
			if (innkeeperKeeps(prev, e.by)) {
				this.hit('starpass: the Innkeeper protects the Imp');
				if (has((x) => x.type === 'died' && x.seat === e.by) || has((x) => x.type === 'became-demon')) this.fail('innkeeper', 'the Imp the Innkeeper keeps safe chose itself and something happened');
				continue;
			}
			if (prev.effects.some((x) => x.kind === 'no-demon-kill' && sourceUp(prev, x.by, x.role))) { if (has((x) => x.type === 'died' && x.seat === e.by)) this.fail('no-demon-kill', 'the Imp killed itself on a night it kills no one'); continue; }
			if (!has((x) => x.type === 'died' && x.seat === e.by && x.cause === 'starpass')) { this.fail('starpass', `${nm(e.by)}, a working Imp, chose itself and did not die`); continue; }
			const sw = prev.seats.find((x) => x.alive && working(prev, x.id, 'scarlet-woman'));
			const minions = prev.seats.filter((x) => x.alive && x.id !== e.by && teamIn(prev, x.character) === 'minion').map((x) => x.id);
			const heirs = events.filter((x): x is Extract<GameEvent, { type: 'became-demon' }> => x.type === 'became-demon' && x.via !== 'pit-hag' && x.via !== 'barber');
			if (sw && reallyLiving(prev) >= 5) {
				this.hit('starpass: the Scarlet Woman catches it');
				if (!heirs.some((x) => x.seat === sw.id && x.via === 'scarlet-woman')) this.fail('starpass', 'the Imp passed on with five alive and the Scarlet Woman did not become the Imp');
			} else if (minions.length) {
				this.hit(minions.length === 1 ? 'starpass: the only Minion becomes the Imp' : 'starpass: the Storyteller picks the Minion');
				const heir = heirs.find((x) => x.via === 'starpass');
				if (!heir || !minions.includes(heir.seat) || (minions.length === 1 && heir.seat !== minions[0])) this.fail('starpass', `the Imp passed on and ${heir ? nm(heir.seat) + ' became the Imp' : 'no Minion became the Imp'}`);
			} else {
				this.hit('starpass: no Minion left');
				if (heirs.length) this.fail('starpass', 'the Imp passed on with no Minion left and someone became the Imp');
			}
		}
		// The block, tracked from the tallies alone: dusk executes whoever is on it, and no one when it is empty.
		if (cmd.type === 'end-day' && prev.day && prev.day.executed === null && blockAtStart !== undefined && !prev.mastermind && events.length) {
			const executed = events.filter((e): e is Extract<GameEvent, { type: 'executed' }> => e.type === 'executed');
			if (blockAtStart === null && executed.length) this.fail('block-tracking', `dusk executed ${nm(executed[0].seat)} with no one on the block`);
			// (the Storyteller, on trial: the game is over)
			if (blockAtStart === -1) { if (result.phase.kind !== 'over' || executed.length) this.fail('atheist', 'the Storyteller was on the block at dusk and the game went on'); }
			else if (blockAtStart !== null && (executed.length !== 1 || (executed[0].seat !== blockAtStart && !events.some((e) => e.type === 'scapegoat' && e.instead === blockAtStart && e.seat === executed[0].seat)))) this.fail('block-tracking', `dusk did not execute ${nm(blockAtStart)}, who was on the block`);
			if (blockAtStart !== null) this.hit('dusk executes the block');
		}
		// The Butler's word with the room: noted only for a working Butler voting without their master.
		for (const e of events) {
			if (e.type !== 'note' || !e.text.includes('the Butler, voted without their master')) continue;
			const voters = cmd.type === 'vote' ? cmd.voters : [];
			const noted = voters.find((v) => working(prev, v, 'butler') && e.text.startsWith(prev.seats[v].name));
			const m = noted === undefined ? null : masterOf(prev, noted);
			if (cmd.type !== 'vote' || m === null || voters.includes(m) || !voters.some((v) => working(prev, v, 'butler') && e.text.startsWith(prev.seats[v].name))) this.fail('butler', 'the Butler was noted as voting without their master when they did not');
		}
		// A Slayer's shot is always used up.
		if (cmd.type === 'slay' && events.some((e) => e.type === 'slayer-shot') && prev.seats[cmd.by].character === 'slayer' && !result.spent.includes(`${cmd.by}:slayer`)) this.fail('slayer-once', `${nm(cmd.by)} shot and can shoot again`);
		// A Farmer lost at night leaves another, while there is a good player to be it.
		if (this.farmsLost > 0 && result.phase.kind !== 'over' && farmHeirs(result).length) this.fail('farmer', 'a Farmer died at night and nobody took it up');
		// The Golem's nominee dies, unless they might be the Demon or something saves them.
		if (this.golemNow !== null) {
			const t = (cmd as Extract<Command, { type: 'nominate' }>).nominee;
			if (t !== -1 && working(prev, this.golemNow, 'golem') && result.phase.kind !== 'over' && result.seats[t].alive && !result.seats[t].undead && !mayBeTeam(prev, t, 'demon') && !events.some((x) => x.type === 'kill-prevented' && x.target === t)) this.fail('golem', `${prev.seats[t].name} lived through a Golem\u2019s nomination`);
			this.golems.add(this.golemNow);
		}
		// Announcements to the room: true, and nothing secret in them.
		this.announcements(prev, events, result);
	}

	/** The banners the room sees (src/net/announce.ts), checked against the events and the secrets. */
	private announcements(prev: GameState, events: GameEvent[], result: GameState) {
		const banners = announce(prev, events, result) ?? [];
		if (!result.scriptId) return;
		const script = getScript(result.scriptId);
		const names: Record<number, string> = { ...result.seats.map((x) => x.name), [-1]: 'The Storyteller' };
		const sayDies = (lines: string[], id: SeatId) => lines.includes(`${names[id]} dies.`);
		for (const b of banners) {
			// (that there is a Leviathan is told to everyone; the Goblin's word and the guess at the Damsel are said aloud)
			const text = [b.title, ...b.lines.filter((l) => !(/Leviathan|^Evil wins if two good players/.test(l) && result.seats.some((x) => x.character === 'leviathan')) && !(b.title === 'The Goblin?' && /their team wins/.test(l)) && !(b.title === 'A cult' && /^If every good player/.test(l)) && !(b.title === 'A Fearmonger' && /team loses/.test(l)) && !(b.title === 'The Vizier' && /They cannot die by day/.test(l)) && !(b.title === 'The Alsaahir' && /evil team|^Minions?:|^Demon:/.test(l)) && !(b.title === 'The Banshee' && /the Demon killed them/.test(l) && events.some((x) => x.type === 'day-began') && b.big?.length === 1))].join('\n');
			if (b.title === 'Good wins' || b.title === 'Evil wins') continue; // the end of the game may say why
			// Only the Virgin and the Slayer are named, and only when it happened.
			for (const c of script.characters) {
				const named = new RegExp(`\\b${c.name}\\b`).test(text);
				const allowed = (c.id === 'virgin' && b.title === 'The Virgin!') || (c.id === 'slayer' && b.title === 'The Slayer') || (c.id === 'goblin' && b.title === 'The Goblin?') || (c.id === 'damsel' && b.title === 'A guess at the Damsel') || (c.id === 'cult-leader' && b.title === 'A cult') || (c.id === 'banshee' && b.title === 'The Banshee') || (['vizier', 'psychopath', 'boomdandy', 'alsaahir'].includes(c.id) && b.title === `The ${c.name}`) || (c.id === 'fearmonger' && b.title === 'A Fearmonger') || (c.id === 'al-hadikhia' && b.title === 'The Al-Hadikhia') || (c.id === 'wraith' && b.title === 'A guess at the Wraith');
				if (named && !allowed) this.fail('announce-secret', `"${b.title}" names the ${c.name}: ${b.lines.join(' / ')}`);
			}
			const m = /poison|drunk|protect|starpass|minion|demon|\bimp\b|evil|\bgood\b|safe|bounce|redirect|spent|ability|saved|sober|catch|\bswap/i.exec(text);
			if (m) this.fail('announce-secret', `"${b.title}" says "${m[0]}": ${b.lines.join(' / ')}`);
			if (/^Day \d+ dawns$/.test(b.title)) {
				const listed = b.lines.filter((l) => l.endsWith(' died in the night.') && l !== 'Nobody died in the night.').map((l) => l.slice(0, -' died in the night.'.length)).sort();
				const truth = [...this.aliveAtNightfall].filter((id) => !result.seats[id].alive).map((id) => names[id]).sort();
				if (JSON.stringify(listed) !== JSON.stringify(truth)) this.fail('announce-dawn', `dawn says [${listed}] died, but [${truth}] did`);
			}
		}
		// Executions and shots: what the room is told is what the table sees.
		for (const e of events) {
			if (e.type === 'executed' && prev.phase.kind === 'night') {
				// A madness execution at night: the room is told at dawn, not while it sleeps.
				if (banners.some((x) => x.title === 'Execution')) this.fail('announce-execution', `${names[e.seat]}'s execution at night was announced before dawn`);
				continue;
			}
			if (e.type === 'executed') {
				const b = banners.find((x) => (x.title === 'Execution' || x.title === 'The Psychopath' || x.title === 'The Virgin!') && x.lines.includes(`${names[e.seat]} is executed.`));
				if (!b) { this.fail('announce-execution', `${names[e.seat]} was executed and the room was not told`); continue; }
				const dies = sayDies(b.lines, e.seat);
				const lives = b.lines.includes(`${names[e.seat]} does not die.`);
				const was = b.lines.includes(`${names[e.seat]} was already dead.`);
				if (dies && result.seats[e.seat].alive) this.fail('announce-execution', `the room is told ${names[e.seat]} dies, and they are alive`);
				if (lives && !result.seats[e.seat].alive) this.fail('announce-execution', `the room is told ${names[e.seat]} does not die, and they are dead`);
				if (was && (prev.seats[e.seat].alive || (prev.seats[e.seat].undead && !events.some((x) => x.type === "survived-execution" && x.seat === e.seat)))) this.fail('announce-execution', `the room is told ${names[e.seat]} was already dead, and they were not`);
				// Unless the game ended with the execution (the Mastermind's day, the Evil Twin), the room is told what became of them.
				if (!dies && !lives && !was && !((prev.seats[e.seat].alive || prev.seats[e.seat].undead) && result.phase.kind === 'over')) this.fail('announce-execution', `no word of what became of ${names[e.seat]} when executed`);
				if (lives) this.hit('the room is told an executed player does not die');
				if (prev.seats[e.seat].character === 'zombuul' && dies) this.hit('the Zombuul seems to die by execution');
			}
			if (e.type === 'slayer-shot') {
				const b = banners.find((x) => x.title === 'The Slayer');
				if (!b) { this.fail('announce-slayer', 'a shot and the room was not told'); continue; }
				if (sayDies(b.lines, e.target) !== (prev.seats[e.target].alive && !result.seats[e.target].alive)) this.fail('announce-slayer', `the room is told "${b.lines[1]}", and ${names[e.target]} is ${result.seats[e.target].alive ? 'alive' : 'dead'}`);
			}
			if (e.type === 'vote-tallied') {
				if (e.secret) { if (banners.some((x) => /\bvotes?\b.*\d|\d+ votes?|on the block/.test([x.title, ...x.lines].join(' ')))) this.fail('organ-grinder', 'a secret vote was told'); continue; }
				const b = banners.find((x) => x.title === `${e.votes} vote${e.votes === 1 ? '' : 's'} for ${names[e.nominee]}`);
				if (!b) { this.fail('announce-vote', `the vote for ${names[e.nominee]} was not announced`); continue; }
				const about = b.lines.includes(`${names[e.nominee]} is on the block.`);
				if (about !== (e.outcome === 'on-the-block')) this.fail('announce-vote', `"${b.lines.join(' / ')}" for a vote that was ${e.outcome}`);
				const still = b.lines.find((l) => l.endsWith(' is still on the block.'));
				if (e.outcome === 'not-enough' && result.day!.block !== null && still !== `${names[result.day!.block]} is still on the block.`) this.fail('announce-vote', 'the block is not named after a vote that left it standing');
				if (e.outcome !== 'not-enough' && still) this.fail('announce-vote', 'the block is named after a vote that changed it');
			}
		}
	}

	/**
	 * Undo is "drop the last command's events and replay": it must give back exactly the game as it was, and the
	 * command must play again the same. Every command: the state it left is what folding its events over the state
	 * before gives (so any prefix of the events replays to the state at that point). Now and then: the whole
	 * prefix replayed from the start, and the command played again.
	 */
	private undoRedo(prev: GameState, cmd: Command, events: GameEvent[], folded: GameState, result: GameState) {
		if (JSON.stringify(folded) !== JSON.stringify(result)) this.fail('undo-restores-state', `the game after ${cmd.type} is not what replaying its events over the game before gives`);
		this.history.push({ before: prev, cmd, events, mark: this.allEvents.length });
		this.allEvents.push(...events);
		const k = this.history.length - 1;
		if (k % 11 === 0) {
			const again = perform(prev, cmd);
			if (!again.ok || JSON.stringify(again.events) !== JSON.stringify(events)) this.fail('undo-restores-state', `after an undo, ${cmd.type} (command ${k + 1}) does not play the same again`);
			this.hit('undo: a command played again');
		}
		if (k % 120 === 119) {
			// Undo back to the start of an earlier command and compare with the game as it was then.
			const j = Math.max(0, k - 1 - ((k * 7) % 100));
			const h = this.history[j];
			if (JSON.stringify(replay(this.allEvents.slice(0, h.mark))) !== JSON.stringify(h.before)) this.fail('undo-restores-state', `undoing back to before command ${j + 1} (${h.cmd.type}) does not give back the game as it was`);
			this.hit('undo: back to an earlier command');
		}
	}

	/** What a command leaves behind, once it has played out. */
	private afterCommand(prev: GameState, cmd: Command, events: GameEvent[], result: GameState) {
		this.wished = null;
		for (const x of result.riddles ?? []) if (prev.seats[x.seat] && prev.seats[x.seat].character !== result.seats[x.seat].character && !events.some((y) => y.type === 'riddle-set' && y.seat === x.seat)) this.fail('amnesiac', `${result.seats[x.seat].name} is somebody else now, and keeps an Amnesiac's ability`);
		const goonCaught = (by: SeatId) => (result.phase.kind !== 'over' && events.some((x) => x.type === 'effect-added' && x.effect.kind === 'drunk' && x.effect.role === 'goon' && x.effect.target === by)) || result.effects.some((x) => x.kind === 'drunk' && x.role === 'goon' && x.target === by)
			&& !prev.effects.some((x) => x.kind === 'drunk' && x.role === 'goon' && x.target === by);
		for (const e of events) {
			if (e.type === 'wish-made' && e.granted && result.phase.kind !== 'over') {
				const t = e.targets[0], safe = (x: SeatId) => events.some((y) => (y.type === 'kill-prevented' && y.target === x) || (y.type === 'kill-redirected' && y.from === x) || ((y.type === 'died' || y.type === 'seems-dead') && y.seat === x)), drunk = (x: SeatId) => result.effects.some((y) => y.kind === 'drunk' && y.role === 'wizard' && y.target === x);
				if ((e.wish === 'cup' && !drunk(t)) || (e.wish === 'fever' && prev.seats.some((x) => x.alignment === 'good' && !drunk(x.id))) || (e.wish === 'doom' && !safe(t)) || (e.price === 'life' && result.seats[e.by].alive && prev.seats[e.by].alive && !safe(e.by))
					|| (e.price === 'sleep' && !result.effects.some((y) => y.kind === 'no-demon-kill' && y.role === 'wizard'))) this.fail('wizard', `the wish (${e.wish}, for ${e.price}) was granted and did not come about`);
			}
			if (e.type !== 'chose') continue;
			if (e.role === 'poisoner' && result.seats[e.by].character === 'poisoner' && !goonCaught(e.by)) {
				const poisoned = result.effects.some((x) => x.kind === 'poisoned' && x.target === e.targets[0] && x.by === e.by);
				if (e.effective !== poisoned) this.fail('poisoner', `${result.seats[e.by].name}'s poison ${e.effective ? 'did not land' : 'landed though they are drunk or poisoned'}`);
			}
			// The Po: three after choosing no one, else one (or no one). The Shabaloth: two.
			const charged = prev.effects.some((x) => x.kind === 'po-charged' && x.by === e.by);
			const toymaker = !!prev.fabled?.some((f) => f.id === 'toymaker');
			if (e.role === 'po' && e.targets.length !== (charged ? (toymaker && !e.targets.length ? 0 : 3) : e.targets.length ? 1 : 0)) this.fail('po', `the Po chose ${e.targets.length}${charged ? ' after choosing no one' : ''}`);
			if (e.role === 'shabaloth' && e.targets.length !== 2 && !(toymaker && e.targets.length === 0)) this.fail('shabaloth', `the Shabaloth chose ${e.targets.length}`);
			// A working Exorcist choosing the Demon: it does not act tonight.
			if (e.role === 'exorcist' && e.effective && !goonCaught(e.by) && teamIn(prev, prev.seats[e.targets[0]].character) === 'demon' && reallyAlive(prev, e.targets[0])
				&& !result.effects.some((x) => x.kind === 'exorcised' && x.target === e.targets[0])) this.fail('exorcist', 'the Exorcist chose the Demon and nothing happened');
			if (!['legion', 'monsta-kill', 'atheist', 'lil-monsta'].includes(e.role) && teamIn(prev, e.role) === 'demon' && prev.effects.some((x) => x.kind === 'exorcised' && x.target === e.by && sourceUp(prev, x.by, x.role))) this.fail('exorcist', `${prev.seats[e.by].name} acted as the Demon the night the Exorcist chose them`);
			// A working Gambler who guesses wrong dies (unless something saves them).
			if (e.role === 'gambler' && e.effective && !goonCaught(e.by) && result.seats[e.by].alive) {
				const judged = guessed(prev, e.targets[0], e.character);
				const wrong = judged === 'wrong' || (judged === 'either' && (cmd as { gamblerRight?: boolean }).gamblerRight === false);
				if (judged === 'either' && (cmd as { gamblerRight?: boolean }).gamblerRight === undefined && !events.some((x) => x.type === 'kill-prevented' && x.target === e.by)) this.fail('gambler', 'a guess that could be judged either way was judged without asking');
				if (wrong && !events.some((x) => x.type === 'kill-prevented' && x.target === e.by) && result.phase.kind !== 'over') this.fail('gambler', 'the Gambler guessed wrong and lived');
			}
			// The third group: what each choice must have done.
			if (e.effective && !goonCaught(e.by) && result.phase.kind !== 'over') {
				const t = e.targets[0] ?? e.by, saved = (x: SeatId) => events.some((y) => (y.type === 'kill-prevented' && y.target === x) || (y.type === 'kill-redirected' && y.from === x));
				const on = (kind: string, x: SeatId) => result.effects.some((y) => y.kind === kind && y.by === e.by && y.target === x);
				if (e.role === 'widow' && (!on('poisoned', t) || (prev.seats.some((x) => x.alignment === 'good' && x.id !== e.by) && !events.some((x) => x.type === 'news' && x.words?.includes('widow') && prev.seats[x.seat].alignment === 'good')))) this.fail('widow', 'the Widow chose, and nobody was poisoned, or nobody good told');
				if (e.role === 'preacher' && teamIn(prev, prev.seats[t].character) === 'minion' && !(on('preached', t) && dp(result, t))) this.fail('preacher', `${prev.seats[t].name}, a Minion the Preacher chose, keeps their ability`);
				if (e.role === 'preacher' && teamIn(prev, prev.seats[t].character) !== 'minion' && events.some((x) => x.type === 'effect-added' && x.effect.kind === 'preached')) this.fail('preacher', `${prev.seats[t].name}, no Minion, lost their ability`);
				if (e.role === 'lycanthrope' && surely(prev, t, 'good') && !result.effects.some((x) => x.kind === 'registers-evil' && x.target === t) && prev.seats[t].alive && result.seats[t].alive && !saved(t)) this.fail('lycanthrope', `${prev.seats[t].name} is good, and lived`);
				if (e.role === 'lycanthrope' && events.some((x) => (x.type === 'died' || x.type === 'seems-dead') && x.cause === 'lycanthrope') !== result.effects.some((x) => x.kind === 'no-demon-kill' && x.role === 'lycanthrope' && x.by === e.by)) this.fail('lycanthrope', 'the Demon kills or not, against what the Lycanthrope did');
				if (e.role === 'acrobat' && prev.seats[t].character !== 'marionette' && !(teamIn(prev, prev.seats[t].character) === 'minion' && prev.effects.some((x) => x.kind === 'preached' && x.target === t)) && dp(prev, t) && result.seats[e.by].alive && !saved(e.by)) this.fail('acrobat', `${prev.seats[t].name} was drunk or poisoned and the Acrobat lived`);
				if (e.role === 'huntsman' && prev.seats[t].character === 'damsel' && teamIn(result, result.seats[t].character) !== 'townsfolk') this.fail('huntsman', 'the Damsel was found and stayed the Damsel');
				if (e.role === 'lleech' && !prev.effects.some((x) => x.kind === 'host' && x.by === e.by) && !on('host', t)) this.fail('lleech', 'the Lleech chose and has no host');
				if (e.role === 'ojo') { const h = prev.seats.filter((x) => x.character === e.character && reallyAlive(prev, x.id)); if (h.length === 1 && result.seats[h[0].id].alive && !saved(h[0].id)) this.fail('ojo', `${h[0].name} is the ${e.character}, and lived`); }
				if (['widow', 'preacher', 'lycanthrope', 'acrobat', 'huntsman', 'lleech', 'ojo'].includes(e.role)) this.hit(`the ${e.role} chooses`);
			}
			if (e.role === 'butler' && masterOf(result, e.by) !== e.targets[0]) this.fail('butler', 'the Butler did not get the master they chose');
			// The Goon: the first player tonight to choose them with their ability is caught.
			const woken = e.role !== 'gossip' && e.role !== 'lunatic' && e.role !== 'sweetheart' && e.role !== 'barber';
			const goon = prev.seats[e.by].lent || ['yaggababble', 'legion', 'atheist', 'monsta-kill', 'lil-monsta', 'cacklejack'].includes(e.role) /* (the Storyteller chooses) */ ? undefined : e.targets.find((t) => t !== e.by && working(prev, t, 'goon'));
			const already = prev.effects.some((x) => x.kind === 'drunk' && x.role === 'goon');
			// (the Goon the Kazali makes a Minion is the Goon no more, and what they did is over with it)
			if (woken && !/^cast-/.test(this.due?.kind ?? '') && goon !== undefined && !already && !goonCaught(e.by) && result.phase.kind !== 'over') this.fail('goon', `${prev.seats[e.by].name} chose the Goon first tonight and was not made drunk`);
		}
		// The Goon also catches those whose choosing is inside their information step (Fortune Teller, Chambermaid, Dreamer, Seamstress, Ravenkeeper).
		for (const e of events) {
			if (e.type !== 'info-given') continue;
			const goon = goonToCatch(prev, e.to, pointedAt(e.role, e.info));
			if (goon !== undefined && !goonCaught(e.to)) this.fail('goon', `${prev.seats[e.to].name} chose the Goon first tonight in their information step and was not made drunk`);
			if (goon !== undefined) this.hit('the Goon catches an information role');
		}
		if (result.effects.filter((x) => x.kind === 'drunk' && x.role === 'goon').length > 1) this.fail('goon', 'the Goon caught more than one player in a night');
		// The Juggler's guesses are kept for whoever believes they are the Juggler (a Drunk too), so they wake the night after like a real one.
		if (cmd.type === 'juggle' && prev.seats[cmd.by].believes === 'juggler' && !prev.spent.includes(`${cmd.by}:juggle`) && prev.day!.n <= (prev.seats[cmd.by].since ?? 1)) {
			if (cmd.guesses.some((g) => !result.effects.some((x) => x.kind === 'juggled' && x.by === cmd.by && x.target === g.player && x.note === g.character))) this.fail('juggler-wakes', `${prev.seats[cmd.by].name}, who thinks they are the Juggler, juggled and their guesses were not kept`);
			else if (prev.seats[cmd.by].character === 'drunk') this.hit('a Drunk who thinks they are the Juggler juggles');
		}
		if (cmd.type === 'end-day' && prev.day && prev.day.executed === null && prev.day.block === null && livingForMayor(prev) === 3
			&& prev.seats.some((x) => x.alive && working(prev, x.id, 'mayor')) && result.phase.kind !== 'over' && !prev.mastermind && !twinsHold(prev)) {
			this.fail('mayor-wins', 'three alive, no execution, a working Mayor, and the game went on');
		}
		for (const e of events) {
			if (e.type !== 'chose') continue;
			// The Assassin's target dies, whatever protects them.
			const t = e.targets[0];
			if (e.role === 'assassin' && e.effective && t !== undefined && prev.seats[t].alive && result.phase.kind !== 'over'
				&& !this.deathsNow.some((x) => x.seat === t)) this.fail('assassin', `the Assassin chose ${prev.seats[t].name} and they lived`);
		}
		// The Evil Twin: the good twin executed (with a working Evil Twin), and evil wins.
		for (const x of events) {
			if (x.type !== 'executed' || prev.mastermind) continue;
			const twin = prev.effects.some((t) => goodTwin(prev, t) === x.seat && working(prev, t.by!, 'evil-twin'));
			if (twin && !(result.phase.kind === 'over' && won(result) === 'evil')) this.fail('evil-twin', `the good twin ${prev.seats[x.seat].name} was executed and evil did not win`);
		}
		// The Goblin: having said so today, and executed with their ability, their team wins.
		for (const x of events) {
			if (x.type !== 'executed' || prev.mastermind || !prev.day?.goblins?.includes(x.seat) || !working(prev, x.seat, 'goblin')) continue;
			this.hit('the Goblin executed, having said so');
			if (!(result.phase.kind === 'over' && won(result) === prev.seats[x.seat].alignment) && !twinsHold(prev)) this.fail('goblin', `${prev.seats[x.seat].name}, the Goblin, said so and was executed, and their team did not win`);
		}
		if (cmd.type === 'claim-goblin' && events.length && !prev.day?.nominations.some((n) => n.nominee === cmd.by)) this.fail('goblin', `${prev.seats[cmd.by].name} said they were the Goblin without being nominated`);
		// The Damsel: a Minion's first guess, right, ends it; no other does.
		if (cmd.type === 'guess-damsel' && events.length) {
			const minion = (id: SeatId) => teamIn(prev, prev.seats[id].character) === 'minion';
			const used = prev.seats.some((x) => minion(x.id) && this.damselGuessers.has(x.id)), hits = minion(cmd.by) && !used && prev.seats[cmd.target].alive && working(prev, cmd.target, 'damsel');
			if (hits !== (result.phase.kind === 'over')) this.fail('damsel', `${prev.seats[cmd.by].name} (${prev.seats[cmd.by].character}) guessed ${prev.seats[cmd.target].name} (${prev.seats[cmd.target].character}): ${hits ? 'it should have ended the game' : 'it should not have'}`);
			this.hit(hits ? 'the Damsel is found' : 'a guess at the Damsel comes to nothing');
			this.damselGuessers.add(cmd.by);
		}
		// The Leviathan: two good players executed, or five days gone, and evil has won.
		for (const x of events) if (x.type === 'executed' && prev.seats[x.seat].alignment === 'good') this.goodDead.add(x.seat);
		// (poisoned until dusk, it was poisoned when the day ended)
		if (!result.mastermind && result.phase.kind !== 'over' && result.seats.some((x) => working(result, x.id, 'leviathan') && working(prev, x.id, 'leviathan'))) {
			if (events.some((x) => x.type === 'executed' && prev.seats[x.seat].alignment === 'good') && this.goodDead.size > 1) this.fail('leviathan', 'a second good player was executed and the game went on');
			if (cmd.type === 'end-day' && prev.day!.n >= 5 && !result.boom && result.phase.kind !== 'day') this.fail('leviathan', 'the fifth day ended with a Leviathan and the game went on');
		}
		// The Mezepheles: the night after their word was said, the one who said it turns evil (once), if the Mezepheles is living, sober and healthy.
		if (this.due?.kind === 'mezepheles' && cmd.type === 'acknowledge' && events.length) {
			const m = this.due.seat!, t = this.saidIt.get(m), due = t !== undefined && !blind(prev, prev.seats[m]) && working(prev, m, 'mezepheles') && prev.seats[t].alignment === 'good';
			if (t !== undefined && due !== events.some((x) => x.type === 'alignment-changed' && x.seat === t)) this.fail('mezepheles', `${nm_(prev, t!)} ${due ? 'said the word and did not turn' : 'turned, and should not have'}`);
			if (due && !result.news?.some((x) => x.seat === t && x.turned === 'evil')) this.fail('mezepheles', `${nm_(prev, t!)} turned evil and is not to be told`);
		}
		// The Yaggababble: no more deaths than the phrase was said.
		for (const x of events) if (x.type === 'chose' && x.role === 'yaggababble') {
			if (x.targets.length > (this.phrased.get(x.by) ?? 0)) this.fail('yaggababble', `${x.targets.length} chosen, and the phrase was said ${this.phrased.get(x.by) ?? 0} times`);
			if (x.effective && result.phase.kind !== 'over') for (const t of x.targets) if (prev.seats[t].alive && result.seats[t].alive && !events.some((y) => (y.type === 'kill-prevented' && y.target === t) || (y.type === 'kill-redirected' && y.from === t))) this.fail('yaggababble', `${nm_(prev, t)} was to die and lived`);
			if (x.targets.length) this.hit('the Yaggababble kills');
		}
		// The Al-Hadikhia: once all three have said, those who chose to live, live (dead ones come back), and those who chose to die, die; all living, all die.
		if (this.lives && this.lives.live.length === this.lives.seats.length && events.some((x) => x.type === 'life-chosen') && result.phase.kind !== 'over' && !prev.mastermind) {
			const h = this.lives, all = h.live.every(Boolean), on = working(prev, h.by, 'al-hadikhia');
			h.seats.forEach((t, i) => {
				const lives = h.live[i] && !all, tried = events.some((y) => (y.type === 'died' && y.seat === t) || (y.type === 'seems-dead' && y.seat === t) || (y.type === 'kill-prevented' && y.target === t) || (y.type === 'kill-redirected' && y.from === t));
				if (!on) { if (events.some((y) => y.type === 'died' || y.type === 'revived')) this.fail('al-hadikhia', 'it does not work, and somebody died or came back'); return; }
				if (lives && !result.seats[t].alive && !result.seats[t].undead && !events.some((y) => y.type === 'died' && y.seat === t)) this.fail('al-hadikhia', `${nm_(prev, t)} chose to live and is dead`);
				if (!lives && reallyAlive(prev, t) && !tried && working(result, h.by, 'al-hadikhia')) this.fail('al-hadikhia', `${nm_(prev, t)} ${all ? 'and all chose to live' : 'chose to die'}, and nothing happened to them`);
				if (!lives && !reallyAlive(prev, t) && result.seats[t].alive) this.fail('al-hadikhia', `${nm_(prev, t)} came back without choosing to live alone`);
			});
			this.hit(all ? 'the Al-Hadikhia: all chose to live' : 'the Al-Hadikhia: not all chose to live');
		}
		// The Magician's jinx: found out, and somebody executed that day, the Wraith must be the Demon's choice (or among them).
		for (const x of events) if (x.type === 'chose' && teamIn(prev, x.role) === 'demon' && !prev.seats[x.by].lent && x.role !== 'yaggababble' && prev.night?.dayExecuted != null) {
			const must = prev.effects.find((q) => q.kind === 'demon-must')?.target;
			if (must !== undefined && prev.seats[must].character === 'wraith' && prev.seats[must].alive && x.by !== must && !prev.mastermind && !(x.role === 'ojo' ? x.character === prev.seats[must].character : x.targets.includes(must)) && x.role !== 'lunatic') this.fail('wraith', `the Demon chose ${x.targets.map((t) => nm_(prev, t)).join(', ')}, not ${nm_(prev, must)}, whom the Magician found out`);
			if (must !== undefined && x.targets.includes(must)) this.hit('the Demon must choose the Wraith');
		}
		// The Plague Doctor: dead with their ability, and the Storyteller has a Minion's, while there is one to have.
		for (const x of events) if (x.type === 'died' && holds(prev.seats[x.seat], 'plague-doctor') && working(prev, x.seat, 'plague-doctor') && !prev.seats[x.seat].lent && result.phase.kind !== 'over' && events.filter((q) => q.type === 'died').length === 1 && !events.some((q) => q.type === 'plague-gained')) {
			const plain = getScript(prev.scriptId).characters.filter((c) => c.team === 'minion' && ['poisoner', 'witch', 'cerenovus', 'devils-advocate', 'pit-hag', 'assassin', 'godfather', 'harpy', 'organ-grinder', 'mastermind'].includes(c.id) && !result.seats.some((q) => q.character === c.id) && !prev.seats.some((q) => q.character === c.id));
			if (plain.length) this.fail('plague-doctor', `${nm_(prev, x.seat)} died and the Storyteller gained nothing, with the ${plain[0].id} to have`);
		}
		if (events.some((x) => x.type === 'night-began')) this.lives = null;
		if (events.some((x) => x.type === 'day-began')) this.phrased.clear();
		// The Klutz: a working Klutz choosing an evil player loses the game for good.
		if (cmd.type === 'klutz' && events.length && holds(prev.seats[cmd.by], 'klutz') && !dp(prev, cmd.by)
			&& (surely(prev, cmd.target, 'evil') || (couldBe(prev, cmd.target, 'evil') && cmd.klutzEvil === true))
			// (good cannot win while the twins both live)
			&& !(prev.seats[cmd.by].alignment === 'evil' && twinsHold(prev))
			&& !(result.phase.kind === 'over' && won(result) !== prev.seats[cmd.by].alignment)) this.fail('klutz', 'the Klutz chose an evil player and their team did not lose');
		if (cmd.type === 'klutz' && events.length && holds(prev.seats[cmd.by], 'klutz') && !dp(prev, cmd.by) && cmd.klutzEvil === undefined
			&& couldBe(prev, cmd.target, 'evil') && !surely(prev, cmd.target, 'evil')) this.fail('klutz', 'a choice that could register either way was judged without asking');
		// The Fang Gu: its first choice of a living Outsider (if not the Goon's catch) makes them the Fang Gu.
		for (const x of events) {
			if (x.type !== 'chose' || x.role !== 'fang-gu' || !x.effective || this.fangJumped && !events.some((y) => y.type === 'became-demon' && y.via === 'fang-gu')) continue;
			const t = x.targets[0];
			if (t === undefined || t === x.by || !prev.seats[t].alive || teamIn(prev, prev.seats[t].character) !== 'outsider' || goonCaught(x.by) || result.phase.kind === 'over') continue;
			// An Outsider who does not die (the Monk, the Innkeeper, the Tea Lady...) does not become the Fang Gu (grim-040): it shows as kill-prevented.
			if (events.some((y) => y.type === 'kill-prevented' && y.target === t)) continue;
			if (!events.some((y) => y.type === 'became-demon' && y.via === 'fang-gu' && y.seat === t)) this.fail('fang-gu', `the Fang Gu chose ${prev.seats[t].name}, an Outsider, and did not jump`);
		}
		// An exile that passes kills the Traveller: no ability stops it (but a funny Deviant's own).
		for (const x of events) {
			if (x.type !== 'exile-decided' || !x.passed) continue;
			const funny = cmd.type === 'exile' && cmd.deviantFunny && prev.seats[x.seat].character === 'deviant';
			const kept = events.find((y) => y.type === 'kill-prevented' && y.target === x.seat) as { reason: string } | undefined;
			if (kept && !funny && !(kept.reason === 'the Tea Lady' || (kept.reason === 'its host lives' && holds(prev.seats[x.seat], 'lleech')) || (kept.reason === 'the Fool' && working(prev, x.seat, 'fool') && !prev.spent.includes(`${x.seat}:fool`)) || (kept.reason === 'the Sailor' && working(prev, x.seat, 'sailor')) || (kept.reason === 'the Vizier' && holds(prev.seats[x.seat], 'vizier')) || kept.reason === 'the Storm Catcher')) this.fail('exile', `${prev.seats[x.seat].name} was exiled and saved by ${kept.reason}`);
			if (!funny && !kept && result.seats[x.seat].alive) this.fail('exile', `${prev.seats[x.seat].name} was exiled and lived`);
		}
		// The Snake Charmer: a sober, living Snake Charmer choosing a Demon swaps with it.
		for (const x of events) {
			if (x.type !== 'chose' || x.role !== 'snake-charmer' || !x.effective || goonCaught(x.by) || result.phase.kind === 'over') continue;
			const t = x.targets[0];
			if (t === undefined || !prev.seats[x.by].alive || teamIn(prev, prev.seats[t].character) !== 'demon') continue;
			if (!events.some((y) => y.type === 'became-demon' && y.via === 'snake-charmer' && y.seat === x.by)) this.fail('snake-charmer', `${prev.seats[x.by].name} chose the Demon and did not swap`);
			else if (result.seats[x.by].alignment !== prev.seats[x.targets[0]].alignment || result.seats[x.targets[0]].alignment !== prev.seats[x.by].alignment) this.fail('snake-charmer', 'the Snake Charmer and the Demon did not swap sides');
		}
		// The Vortox: a day that ends without an execution, and evil wins.
		if (cmd.type === 'end-day' && prev.day && prev.day.executed === null && prev.day.earlier === undefined && prev.day.block === null && vortoxOn(prev) && !prev.mastermind
			&& !(result.phase.kind === 'over' && (won(result) === 'evil' || (result.phase.reason ?? '').includes('Mayor')))) this.fail('vortox', 'no execution today with a working Vortox, and evil did not win');
		// A nominator the Witch cursed (a working Witch, more than three alive) dies, unless something saves them.
		if (cmd.type === 'nominate' && events.some((x) => x.type === 'nominated') && cmd.nominator >= 0 && prev.seats[cmd.nominator].alive && livingIds(prev).length > 3
			&& prev.effects.some((x) => x.kind === 'cursed' && x.target === cmd.nominator && x.by !== null && working(prev, x.by, 'witch'))
			&& !this.deathsNow.some((x) => x.seat === cmd.nominator) && !events.some((x) => x.type === 'kill-prevented' && x.target === cmd.nominator)
			&& result.phase.kind !== 'over') this.fail('witch', `${prev.seats[cmd.nominator].name} nominated while cursed and lived`);
		// The Grandmother dies when the Demon kills her grandchild (unless something saves her).
		for (const by of this.grandmothersDue) {
			if (result.phase.kind === 'over') continue;
			{
				if (!this.deathsNow.some((x) => x.seat === by) && !events.some((x) => x.type === 'kill-prevented' && x.target === by)) this.fail('grandmother', `${prev.seats[by].name}'s grandchild was killed by the Demon and the Grandmother lived`);
			}
		}
		// The Minstrel: only a Minion's death by execution, with a working Minstrel, makes everyone drunk.
		const minstrel = events.some((e) => e.type === 'effect-added' && e.effect.role === 'minstrel');
		const minionExecuted = this.deathsNow.some((x) => x.cause === 'execution' && (teamIn(prev, prev.seats[x.seat].character) === 'minion' || (prev.seats[x.seat].character === 'legion' && !dp(prev, x.seat))));
		// (A Minstrel poisoned only by the Poisoner just executed is healthy the moment the Poisoner dies: a rules question, see INBOX.)
		const healthyAtDeath = (x: { id: SeatId; character: string; alive: boolean }) => working(prev, x.id, 'minstrel') || working(result, x.id, 'minstrel') || (x.character === 'minstrel' && x.alive && prev.effects.filter((p) => p.kind === 'poisoned' && p.target === x.id).every((p) => p.by !== null && this.deathsNow.some((d) => d.seat === p.by && d.cause === 'execution')));
		if (minstrel && !(minionExecuted && prev.seats.some((x) => healthyAtDeath(x)))) this.fail('minstrel', 'everyone made drunk without a Minion dying by execution');
		if (!minstrel && minionExecuted && prev.seats.some((x) => working(prev, x.id, 'minstrel') && x.alive && working(result, x.id, 'minstrel'))) this.fail('minstrel', 'a Minion died by execution and the Minstrel did nothing');
	}

	private event(b: GameState, e: GameEvent, a: GameState, cmd: Command) {
		// (the Heretic turned it round: what came before that is what is judged)
		// (and the Politician, who changes sides as it ends)
		if (e.type === 'game-over') for (const x of this.events) if (x.type === 'alignment-changed' && holds(b.seats[x.seat], 'politician') && x.alignment === e.winner) b = { ...b, seats: b.seats.map((q) => (q.id === x.seat ? { ...q, alignment: x.alignment === 'good' ? 'evil' : 'good' } : q)) };
		if (e.type === 'game-over' && heretic(b)) { e = { ...e, winner: e.winner === 'good' ? 'evil' : 'good' }; this.hit('the Heretic turns the end round'); }
		const name = (id: SeatId) => `${b.seats[id]?.name}(${b.seats[id]?.character})`;
		const night = b.phase.kind === 'night';
		switch (e.type) {
			case 'died': {
				const v = b.seats[e.seat];
				if (!v.alive && !v.undead) this.fail('die-once', `${name(e.seat)} died twice`);
				this.aliveBeforeDeath = reallyLiving(b);
				if (night && (working(b, e.seat, 'farmer') || (giftPlain(this.start!, e.seat) === 'farmer' && !dp(this.start!, e.seat)))) this.farmsLost++;
				if (e.cause !== 'left' && working(b, e.seat, 'hatter')) this.hattersLost++;
				this.sweetheartDies(b, e.seat);
				this.lastDeath = { seat: e.seat, character: v.character, gave: giftPlain(b, e.seat), gained: v.gained, eaten: v.eaten, cause: e.cause, working: !dp(b, e.seat), alignment: v.alignment };
				this.deathsNow.push({ seat: e.seat, cause: e.cause });
				// The Scarlet Woman: with five or more alive (Travellers not counted) when the Demon dies, a working one takes over.
				if (teamIn(b, v.character) === 'demon' && !b.mastermind && demonsAlive(a) === 0) {
					const sw = a.seats.find((x) => x.alive && working(a, x.id, 'scarlet-woman'));
					if (sw && this.aliveBeforeDeath >= 5) this.swDue = sw.id;
					else if (sw) this.hit(livingIds(b).length >= 5 ? 'scarlet-woman declines: Travellers make up the five' : 'scarlet-woman declines: fewer than five alive');
					else if (a.seats.some((x) => x.alive && x.character === 'scarlet-woman')) this.hit('scarlet-woman declines: drunk or poisoned');
				}
				// The Saint: a working Saint executed, and evil wins.
				if (e.cause === 'execution' && giftPlain(b, e.seat) === 'saint' && !b.mastermind) this.saintDue = twinsHold(b) ? false : 'good';
				else if (e.cause === 'execution' && holds(v, 'saint') && !b.mastermind) {
					if (dp(b, e.seat)) this.hit('saint executed while drunk or poisoned');
					else this.saintDue = v.alignment === 'evil' ? (twinsHold(b) ? false : 'good') : 'evil';
				}
				if (e.cause === 'demon' && night && e.by !== (this.due?.kind === 'life' ? this.lives?.by : this.due?.seat ?? undefined)) this.fail('demon-killer', `${name(e.seat)}'s death names the wrong Demon`);
				if (e.cause === 'demon' && night && v.character === 'sage') this.sagesTonight.push(e.seat);
				if (e.cause === 'demon') for (const g of b.effects) if (g.kind === 'grandchild' && g.target === e.seat && g.by !== null && b.seats[g.by].alive && working(b, g.by, 'grandmother')) this.grandmothersDue.push(g.by);
				// Nothing kills the protected but the Assassin (and an Imp passing on, and the Saint's own execution).
				// No ability touches an exile (or a Traveller leaving).
				if (e.cause !== 'assassin' && e.cause !== 'starpass' && e.cause !== 'fang-gu' && e.cause !== 'exile' && e.cause !== 'left') {
					if (night && innkeeperKeeps(b, e.seat)) this.fail('innkeeper', `${name(e.seat)} died though the Innkeeper kept them safe`);
					if (teaLadyGuards(b, e.seat)) this.fail('tea-lady', `${name(e.seat)} died though the Tea Lady protects them`);
					if (e.cause !== 'lleech' && working(b, e.seat, 'sailor')) this.fail('sailor', `${name(e.seat)}, a sober Sailor, died`);
					if (e.cause !== 'execution' && e.cause !== 'doomsayer' && v.alignment === 'good' && b.fabled?.some((f) => f.id === 'storm-catcher' && f.character === v.character)) this.fail('storm-catcher', `${name(e.seat)}, the Storm Catcher's character, died by ${e.cause}`);
					if (e.cause !== 'lleech' && working(b, e.seat, 'fool') && !b.spent.includes(`${e.seat}:fool`)) this.fail('fool', `${name(e.seat)} died on the Fool's first death`);
				}
				if (working(b, e.seat, 'zombuul') && !v.undead && e.cause !== 'exile' && e.cause !== 'left') this.fail('zombuul', `${name(e.seat)} died for real at the Zombuul's first death`);
				// Nothing kills on the first night but the Tinker's own fate (and the Moonchild's curse that may follow).
				if (night && b.night?.n === 1 && e.cause !== 'tinker' && e.cause !== 'moonchild' && e.cause !== 'wizard' && !(e.cause === 'lleech' && this.wished)) this.fail('no-kill-night-one', `${name(e.seat)} died by ${e.cause} on the first night`);
				if (e.cause === 'demon') {
					if (!night) this.fail('demon-kills-at-night', `${name(e.seat)} killed by the Demon by day`);
					if (b.night?.n === 1) this.fail('no-kill-night-one', `${name(e.seat)} killed on the first night`);
					if (protectedTonight(b, e.seat)) this.fail('monk-protects', `${name(e.seat)} died though the Monk protected them`);
					if (!v.undead && working(b, e.seat, 'soldier')) this.fail('soldier-is-safe', `${name(e.seat)}, a working Soldier, was killed by the Demon`);
				}
				if (night && working(b, e.seat, 'mayor') && e.cause !== 'assassin' && e.cause !== 'starpass' && e.cause !== 'fang-gu' && !(('mayorRedirect' in cmd) && cmd.mayorRedirect === null) && !this.events.some((x) => x.type === 'kill-redirected' && x.to === e.seat)) {
					// A working Mayor dies at night only if the Storyteller chose no one to die instead.
					this.fail('mayor-bounce', `${name(e.seat)}, a working Mayor, died though the Storyteller redirected the kill`);
				}
				if (e.cause === 'starpass' && protectedTonight(b, e.seat)) this.fail('monk-protects', `${name(e.seat)}, the Monk-protected Imp, died choosing themself`);
				if (e.cause === 'starpass' && innkeeperKeeps(b, e.seat)) this.fail('innkeeper', `${name(e.seat)}, the Imp the Innkeeper keeps safe, died choosing themself (only the Assassin gets past)`);
				if (e.cause === 'starpass' && !(cmd.type === 'choose' && (cmd.target === e.seat || cmd.targets?.[0] === e.seat) && v.character === 'imp')) {
					this.fail('starpass', `${name(e.seat)} died by starpass without choosing themselves as the Imp`);
				}
				if (((e.cause === 'execution' && cmd.type !== 'madness') || e.cause === 'slayer') && b.phase.kind !== 'day') this.fail('day-deaths', `${name(e.seat)} died by ${e.cause} at night`);
				if (e.cause === 'gambler') {
					const c = cmd as Extract<Command, { type: 'choose' }>;
					const t = c.targets?.[0] ?? c.target;
					const judged = t === undefined ? 'wrong' : guessed(b, t, c.character);
					if (cmd.type !== 'choose' || t === undefined || !working(b, e.seat, 'gambler') || judged === 'right' || (judged === 'either' && c.gamblerRight !== false)) this.fail('gambler', `${name(e.seat)} died as a Gambler without a wrong guess`);
				}
				if (night && (e.cause === 'demon' || e.cause === 'starpass') && working(b, e.seat, 'banshee')) this.wailing.add(e.seat);
				if (!givenTo(b, e.seat, 'poppy-grower') && working(b, e.seat, 'poppy-grower') && !result_(this.events) && !a.seats.some((x) => x.id !== e.seat && working(a, x.id, 'poppy-grower')) && b.seats.filter((x) => !x.traveller).length >= 7) {
					this.hit('the Poppy Grower dies');
					for (const x of b.seats) if (['minion', 'demon'].includes(teamIn(b, x.character)) && x.character !== 'marionette' && x.alive && x.id !== e.seat && !this.events.some((q) => (q.type === 'news' && q.seat === x.id && q.words?.includes('poppy-grower')) || (q.type === 'died' && q.seat === x.id))) this.fail('poppy-grower', `${x.name} was never told who their team are`);
				}
				const hosted = b.effects.find((x) => x.kind === 'host' && x.by === e.seat);
				if (e.cause !== 'assassin' && e.cause !== 'exile' && hosted && reallyAlive(b, hosted.target) && working(b, e.seat, 'lleech')) this.fail('lleech', `${name(e.seat)}, the Lleech, died by ${e.cause} with its host alive`);
				if (e.cause === 'lleech' && !(hosted && !reallyAlive(b, hosted.target) && working(b, e.seat, 'lleech'))) this.fail('lleech', `${name(e.seat)} died as a Lleech whose host was alive`);
				if (e.cause === 'demon' && b.effects.some((x) => x.kind === 'no-demon-kill' && sourceUp(b, x.by, x.role))) this.fail('no-demon-kill', `${name(e.seat)} was killed by the Demon on a night it kills no one`);
				if (e.cause === 'lycanthrope' && !(cmd.type === 'choose' && this.due?.kind === 'lycanthrope' && (this.redirected.length > 0 || (couldBe(b, e.seat, 'good') && (surely(b, e.seat, 'good') || cmd.lycanGood === true))))) this.fail('lycanthrope', `${name(e.seat)} died to a Lycanthrope who could not kill them`);
				if (e.cause === 'acrobat' && !(this.start!.effects.some((x) => x.kind === 'acrobat' && x.by === e.seat) || this.events.some((x) => x.type === 'effect-added' && x.effect.kind === 'acrobat' && x.effect.by === e.seat))) this.fail('acrobat', `${name(e.seat)} died as an Acrobat who chose no one`);
				if (['lleech', 'lycanthrope', 'acrobat'].includes(e.cause)) this.hit(`a death by the ${e.cause}`);
				if (!night && e.cause !== 'exile' && e.cause !== 'left' && working(b, e.seat, 'vizier') && !(e.cause === 'execution' && b.monsta?.seat === e.seat)) this.fail('vizier', `${name(e.seat)}, the Vizier, died by day (${e.cause})`);
				if (e.cause === 'harpy' && !(cmd.type === 'harpy' && this.start!.effects.some((x) => x.kind === 'harpied' && x.by === cmd.by && [x.target, Number(x.note)].includes(e.seat)))) this.fail('harpy', `${name(e.seat)} died of the Harpy for nothing`);
				if (e.cause === 'psychopath' && !(cmd.type === 'psychopath' && cmd.target === e.seat && working(this.start!, cmd.by, 'psychopath') && this.start!.day!.stage === 'discussion')) this.fail('psychopath', `${name(e.seat)} was killed by no Psychopath`);
				if (e.cause === 'boomdandy' && !this.booming) this.fail('boomdandy', `${name(e.seat)} died of a Boomdandy never executed`);
				if (['harpy', 'psychopath', 'boomdandy'].includes(e.cause)) this.hit(`a death by the ${e.cause}`);
				if (e.cause === 'golem') {
					if (!(cmd.type === 'nominate' && cmd.nominee === e.seat && working(this.start!, cmd.nominator, 'golem') && !this.golems.has(cmd.nominator)) || mustBeTeam(this.start!, e.seat, 'demon')) this.fail('golem', `${name(e.seat)} died to a Golem who could not do it`);
					this.hit('the Golem kills');
				}
				if (e.cause === 'wizard') {
					const w = this.wished;
					if (!w || !((w.wish === 'doom' && (w.targets[0] === e.seat || this.events.some((x) => x.type === 'kill-redirected' && x.to === e.seat))) || (w.price === 'life' && w.by === e.seat))) this.fail('wizard', `${name(e.seat)} died of a wish nobody made`);
				}
				if (e.cause === 'godfather' && !this.dayOutsiderDied) this.fail('godfather', `the Godfather killed ${name(e.seat)} with no Outsider dead today`);
				if (e.cause === 'grandmother' && !((holds(v, 'grandmother') || giftPlain(b, e.seat) === 'grandmother') && this.deathsNow.some((x) => x.cause === 'demon' && b.effects.some((g) => g.kind === 'grandchild' && g.by === e.seat && g.target === x.seat)))) {
					this.fail('grandmother', `${name(e.seat)} died with a grandchild the Demon did not kill`);
				}
				if (e.cause === 'gossip' && !(this.start!.night?.gossip ?? []).length) this.fail('gossip', `${name(e.seat)} died to the Gossip with no true statement`);
				if (e.cause === 'moonchild' && !this.events.some((x) => x.type === 'kill-redirected' && x.to === e.seat) && !this.start!.effects.some((x) => x.kind === 'moonchild' && x.target === e.seat && x.note === 'good')) this.fail('moonchild', `${name(e.seat)} died to the Moonchild, unchosen or not good`);
				if (e.cause === 'witch' && !(cmd.type === 'nominate' && cmd.nominator === e.seat && livingIds(this.start!).length > 3
					&& this.start!.effects.some((x) => x.kind === 'cursed' && x.target === e.seat && x.by !== null && working(this.start!, x.by, 'witch')))) this.fail('witch', `${name(e.seat)} died to a curse they could not have`);
				if (e.cause === 'fang-gu' && !(v.character === 'fang-gu' && this.events.some((x) => x.type === 'became-demon' && x.via === 'fang-gu'))) this.fail('fang-gu', `${name(e.seat)} died as the old Fang Gu without a jump`);
				if (e.cause === 'storyteller' && !b.night?.arbitrary) this.fail('arbitrary-deaths', `${name(e.seat)} killed by the Storyteller on an ordinary night`);
				if (e.cause === 'doomsayer' && !(cmd.type === 'doomsayer' && b.fabled?.some((f) => f.id === 'doomsayer') && b.seats[cmd.by].alive
					&& livingIds(b).length >= 4 && b.seats[cmd.by].alignment === v.alignment && !this.start!.spent.includes(`${cmd.by}:doomsayer`))) this.fail('doomsayer', `${name(e.seat)} died to the Doomsayer wrongly`);
				if (e.cause === 'exile' && !(cmd.type === 'exile' && this.events.some((x) => x.type === 'exile-decided' && x.seat === e.seat && x.passed))) this.fail('exile', `${name(e.seat)} died by exile without one passing`);
				if (e.cause === 'left' && !(cmd.type === 'traveller-leaves' && v.traveller)) this.fail('traveller', `${name(e.seat)} left without being a Traveller`);
				if (e.cause === 'gangster' && !(cmd.type === 'gangster' && e.seat === cmd.target && working(b, cmd.by, 'gangster') && neighboursAlive(b, cmd.by).length === 2 && neighboursAlive(b, cmd.by).includes(e.seat))) this.fail('gangster', `${name(e.seat)} killed by a Gangster who could not`);
				if (e.cause === 'gnome' && !(cmd.type === 'gnome' && working(b, cmd.by, 'gnome') && b.day?.nominations.at(-1)?.nominator === e.seat && b.effects.some((x) => x.kind === 'amigo' && x.by === cmd.by && x.target === b.day!.nominations.at(-1)!.nominee))) this.fail('gnome', `${name(e.seat)} killed by a Gnome who could not`);
				if (e.cause === 'gangster' || e.cause === 'gnome') this.hit(`the ${e.cause} kills`);
				if (e.cause === 'gunslinger') {
					const first = this.start!.day?.nominations.find((n) => n.votes !== null);
					if (cmd.type !== 'gunslinger' || !working(b, cmd.by, 'gunslinger') || !(first?.voters ?? []).includes(e.seat)) this.fail('gunslinger', `${name(e.seat)} shot without having voted in the first vote`);
				}
				if (e.cause === 'assassin') {
					const by = this.due?.seat;
					if (by === undefined || by === null || this.start!.spent.includes(`${by}:assassin`) || !(holds(b.seats[by], 'assassin') || byHand(b, by, 'assassin'))) this.fail('assassin', `${name(e.seat)} died to an Assassin that could not`);
				}
				break;
			}
			case 'seems-dead': {
				const v = b.seats[e.seat];
				if (v.character !== 'zombuul' || v.undead || dp(b, e.seat)) this.fail('zombuul', `${name(e.seat)} seemed to die without being a working Zombuul's first death`);
				this.deathsNow.push({ seat: e.seat, cause: e.cause });
				break;
			}
			case 'revived': {
				const v = b.seats[e.seat];
				if (v.alive) this.fail('revive-the-dead', `${name(e.seat)} revived while alive`);
				if (e.by === 'professor' && teamIn(b, v.character) !== 'townsfolk') this.fail('professor', `the Professor revived ${name(e.seat)}, not a Townsfolk`);
				if (e.by === 'shabaloth' && teamIn(b, v.character) === 'demon') this.pitHagDemon = true; // a dead former Demon brought back: a rules question (INBOX), not judged here
				if (e.by === 'al-hadikhia') {
					const h = this.lives, i = h?.seats.indexOf(e.seat) ?? -1;
					if (!h || i < 0 || !h.live[i] || h.live.every(Boolean) || !working(b, h.by, 'al-hadikhia')) this.fail('al-hadikhia', `${name(e.seat)} came back, and did not choose to live, or all did`);
					if (teamIn(b, v.character) === 'demon') this.pitHagDemon = true;
					this.hit('the Al-Hadikhia brings back the dead');
				}
				if (e.by === 'shabaloth' && !b.effects.some((x) => x.kind === 'chose-last' && x.role === 'shabaloth' && x.target === e.seat)) this.fail('shabaloth', `the Shabaloth brought back ${name(e.seat)}, not chosen last night`);
				this.dead.delete(e.seat);
				this.wastedSweethearts.delete(e.seat);
				this.virginSpent.delete(e.seat);
				this.moonchildChose.delete(e.seat);
				this.wonUsed.delete(e.seat);
				this.seamstressUsed.delete(e.seat);
				this.watched.delete(e.seat);
				this.golems.delete(e.seat);
				this.ghostsUsed.delete(e.seat); // back to life: a fresh ghost vote when they next die
				break;
			}
			// The Bone Collector: what a dead player had used is unused again.
			case 'abilities-restored':
				this.virginSpent.delete(e.seat);
				this.moonchildChose.delete(e.seat);
				this.wonUsed.delete(e.seat);
				this.seamstressUsed.delete(e.seat);
				this.watched.delete(e.seat);
				this.golems.delete(e.seat);
				break;
			case 'adjusted':
				if (e.character !== undefined && e.character !== b.seats[e.seat].character) this.quietly.delete(e.seat);
				if (e.alive === false && b.seats[e.seat].alive) this.sweetheartDies(b, e.seat);
				if (e.character !== undefined || e.alignment !== undefined) this.turned.add(e.seat);
				if (e.alive && !b.seats[e.seat].alive) { this.dead.delete(e.seat); this.ghostsUsed.delete(e.seat); this.wastedSweethearts.delete(e.seat); if (teamIn(b, b.seats[e.seat].character) === 'demon') this.pitHagDemon = true; }
				if (e.character === undefined && e.alignment !== undefined && e.alignment !== b.seats[e.seat].alignment && !blind(a, a.seats[e.seat])) this.owe(b, e.seat, true);
				if (e.believes !== undefined && e.believes !== b.seats[e.seat].believes && b.phase.kind !== 'setup') {
					const misled = blind(a, a.seats[e.seat]);
					this.owe(b, e.seat, !misled && a.seats[e.seat].alignment !== b.seats[e.seat].alignment);
				}
				break;
			case 'effects-ended':
				if (e.match.kind === 'twin') for (const t of b.effects) if (t.kind === 'twin' && t.by === e.match.by) { this.owedTwin.delete(t.target); if (t.by !== null) this.owedTwin.delete(t.by); }
				break;
			case 'effect-added':
				if (e.effect.role === 'wizard') {
					const w = this.wished, x = e.effect, t = b.seats[x.target];
					if (!w || x.by !== w.by || !(x.kind === 'no-demon-kill' ? w.price === 'sleep' : x.kind === 'drunk' ? (w.wish === 'cup' ? x.target === w.targets[0] && x.until === 'game' : w.wish === 'fever' && t.alignment === 'good' && x.until === 'dusk') : x.kind === 'survives-execution' && w.wish === 'rope' && (teamIn(b, t.character) === 'demon' || b.monsta?.seat === x.target))) this.fail('wizard', `${name(x.target)} has ${x.kind} from no wish`);
				}
				if (e.effect.kind === 'twin' && e.effect.by !== null) {
					if (e.effect.target === e.effect.by || b.seats[e.effect.target].alignment !== (b.seats[e.effect.by].alignment === 'good' ? 'evil' : 'good')) this.fail('evil-twin-paired', `${name(e.effect.target)} was made the good twin`);
					this.owedTwin.set(e.effect.by, e.effect.target);
					this.owedTwin.set(e.effect.target, e.effect.by);
					this.pairedNow.add(e.effect.by).add(e.effect.target);
					if (cmd.type !== 'assign') this.hit('a twin pairing made mid-game');
				}
				if (e.effect.role === 'sweetheart' && e.effect.by !== null && this.wastedSweethearts.has(e.effect.by)) {
					this.fail('sweetheart-droisoned', `${name(e.effect.by)} died drunk or poisoned and still made ${name(e.effect.target)} drunk`);
				}
				// The Courtier and the Philosopher: a holder of the chosen character, and the Storyteller's pick of two or more.
				if (e.effect.kind === 'drunk' && (e.effect.role === 'courtier' || e.effect.role === 'philosopher') && cmd.type === 'choose' && this.events.some((x) => x.type === 'chose' && x.role === e.effect.role && x.by === e.effect.by)) {
					const chosen = cmd.character;
					const holders = this.start!.seats.filter((x) => x.character === chosen && !(e.effect.role === 'philosopher' && x.id === e.effect.by)).map((x) => x.id);
					if (!holders.includes(e.effect.target)) this.fail('duplicate-drunk', `${name(e.effect.target)} was made drunk by the ${e.effect.role}, who chose the ${chosen}`);
					if (holders.length > 1) {
						this.hit('a duplicated character: the Storyteller says who is drunk');
						if (cmd.drunk !== e.effect.target) this.fail('storyteller-chooses-copy', `two hold the ${chosen} and ${name(e.effect.target)} was made drunk without the Storyteller saying so`);
					}
				}
				if (e.effect.kind === 'moonchild' && e.effect.by !== null) {
					const said = (cmd as { moonchildGood?: boolean }).moonchildGood;
					const may = surely(b, e.effect.target, 'good') ? ['good'] : surely(b, e.effect.target, 'evil') ? ['evil'] : said === undefined ? [] : [said ? 'good' : 'evil'];
					if (!may.includes(e.effect.note ?? '')) this.fail('moonchild', `${name(e.effect.target)} was noted ${e.effect.note} to the Moonchild without cause`);
					if (this.moonchildChose.has(e.effect.by)) this.fail('moonchild', `${name(e.effect.by)} chose a second time as the Moonchild`);
					this.moonchildChose.add(e.effect.by);
				}
				break;
			case 'character-changed': {
				this.quietly.delete(e.seat);
				// (one of Legion made another Demon: there are two)
				if (b.seats[e.seat].character === 'legion' && teamIn(a, e.character) === 'demon') this.pitHagDemon = true;
				if (e.by === 'cacklejack') { const not = this.start!.effects.find((x) => x.kind === 'not-me'); if (!not || not.target === e.seat || b.phase.kind !== 'night') this.fail('cacklejack', `${name(e.seat)} changed for the Cacklejack who had chosen them, or nobody`); this.hit('the Cacklejack\u2019s change'); }
				// Their alignment no longer follows their character (the Barber, the Pit-Hag).
				this.turned.add(e.seat);
				// They are told what they now are, unless they chose it themself (or are made the Marionette, and must not know).
				const unaware = ['plague-doctor', 'kazali', 'summoner', 'lil-monsta'].includes(e.by) && e.character === 'marionette' && e.believes === b.seats[e.seat].believes;
				if (!unaware && !((e.by === 'philosopher' || (e.by === 'hatter' && !this.events.some((x) => x.type === 'monsta-comes')) || (e.by === 'pit-hag' && this.due?.seat === e.seat)) && e.believes === e.character)) this.owe(b, e.seat, (['kazali', 'summoner'].includes(e.by) && b.seats[e.seat].alignment !== 'evil') || e.by === 'snake-charmer' && b.seats.some((x) => holds(x, 'snake-charmer') && x.alignment !== b.seats[e.seat].alignment));
				// A new Drunk, Lunatic or Marionette believes what the Storyteller said.
				if (!unaware && ['drunk', 'lunatic', 'marionette'].includes(e.character) && (cmd as { beliefs?: Record<number, string> }).beliefs?.[e.seat] !== e.believes) this.fail('belief-asked', `${name(e.seat)} became the ${e.character} believing ${e.believes}, which the Storyteller did not say`);
				if (e.by === 'pit-hag' && (e.character === 'village-idiot' ? this.start!.seats.filter((x) => x.character === e.character).length > 2 : this.start!.seats.some((x) => x.character === e.character))) this.fail('pit-hag', `the Pit-Hag made ${name(e.seat)} the ${e.character}, already in play`);
				// (Riot's choice by night: a Farmer, a Ravenkeeper, a Sage are at work without dying)
				const stirred = (c: string) => this.events.some((x) => x.type === 'riot-chose' && working(b, x.seat, c));
				if (e.by === 'farmer') {
					if (!b.seats[e.seat].alive || (b.seats[e.seat].alignment !== 'good' && !(b.seats[e.seat].character === 'spy' && !dp(b, e.seat))) || e.character !== 'farmer' || (!this.farmsLost && !stirred('farmer')) || b.phase.kind !== 'night') this.fail('farmer', `${name(e.seat)} became the ${e.character} with no Farmer lost`);
					if (this.farmsLost) this.farmsLost--;
					this.hit('a new Farmer');
				}
				const ok = (e.by === 'plague-doctor' && this.events.some((x) => x.type === 'plague-gained' && x.how === 'becomes' && (x.character === 'baron' ? teamIn(b, b.seats[e.seat].character) === 'townsfolk' && teamIn(b, e.character) === 'outsider' && !b.seats.some((q) => q.character === e.character) : x.to === e.seat && x.character === e.character)))
					|| (e.by === 'al-hadikhia' && e.character === 'scarlet-woman' && teamIn(b, b.seats[e.seat].character) === 'demon' && this.events.some((x) => x.type === 'revived' && x.by === 'al-hadikhia' && teamIn(b, b.seats[x.seat].character) === 'demon') && this.allEvents.some((x) => x.type === 'became-demon' && x.via === 'scarlet-woman' && x.seat === e.seat))
					|| this.remade(b, e.seat, e.character, e.by) || e.by === 'farmer' || e.by === 'cacklejack' || e.by === 'pit-hag' || e.by === 'barber' || (e.by === 'apprentice' && b.seats[e.seat].traveller && b.seats[e.seat].character === 'apprentice') || (e.by === 'riot' && e.character === 'riot' && this.due?.kind === 'riot-rise' && b.night!.n >= 3 && teamIn(b, b.seats[e.seat].character) === 'minion') || (e.by === 'legion' && e.character === 'legion' && b.seats[e.seat].alignment === 'evil' && !this.start!.seats.some((x) => x.character === 'legion')) || (e.by === 'lil-monsta' && e.character === 'marionette' && !!this.start!.puppetLater) || (e.by === 'huntsman' && b.seats[e.seat].character === 'damsel' && this.due?.kind === 'huntsman' && working(b, this.due.seat!, 'huntsman') && teamIn(b, e.character) === 'townsfolk') || (e.by === 'philosopher' && holds(b.seats[e.seat], 'philosopher')) || (e.by === 'snake-charmer' && teamIn(b, b.seats[e.seat].character) === 'demon');
				if (!ok) this.fail('character-change', `${name(e.seat)} became the ${e.character} by ${e.by}`);
				break;
			}
			case 'votes-restored':
				if (!b.fabled?.some((f) => f.id === 'ferryman')) this.fail('ferryman', 'votes restored without the Ferryman');
				this.ghostsUsed.clear();
				break;
			case 'traveller-joined':
				this.turned.add(e.seat); // the Storyteller chose their alignment
				if (teamIn(b, e.character) !== 'traveller') this.fail('traveller', `${e.name} joined as the ${e.character}, not a Traveller`);
				break;
			case 'exile-decided': {
				if (!b.seats[e.seat].traveller) this.fail('exile', `${name(e.seat)} put up for exile, not a Traveller`);
				const needed = Math.ceil(b.seats.filter((x) => !this.allEvents.some((y) => y.type === 'died' && y.seat === x.id && y.cause === 'left')).length / 2);
				if (this.exiledToday.has(e.seat)) this.fail('exile', `${name(e.seat)} was called for exile twice in a day`);
				this.exiledToday.add(e.seat);
				if (e.needed !== needed || e.passed !== (e.supporters.length >= needed)) this.fail('exile', `exile: ${e.supporters.length} of ${needed} needed, passed ${e.passed}`);
				break;
			}
			case 'alignment-changed':
				if (holds(b.seats[e.seat], 'ogre') || holds(b.seats[e.seat], 'goon')) this.quietly.add(e.seat);
				// The Goon takes their chooser's; the Snake Charmer's swap (the old Demon is now the Snake Charmer).
				if (cmd.type === 'choose' && this.due?.kind === 'ogre' && this.due.seat === e.seat) {
					const t = (cmd.targets ?? [cmd.target!])[0];
					if (!couldBe(a, t, e.alignment) || t === e.seat || b.night?.n === undefined) this.fail('ogre', `${name(e.seat)} the Ogre became ${e.alignment} after choosing ${name(t)}`);
					this.hit('the Ogre takes a side');
				}
				else if (cmd.type === 'tell' && this.events.some((x) => x.type === 'info-given' && x.role === 'cult-leader' && x.to === e.seat && x.info.kind === 'side' && x.info.good === (e.alignment === 'good'))) { /* judged there */ }
				else if (this.due?.kind === 'mezepheles' && this.saidIt.get(this.due.seat!) === e.seat && e.alignment === 'evil' && working(b, this.due.seat!, 'mezepheles') && b.seats[e.seat].alignment === 'good') this.hit('the Mezepheles turns a player');
				else if (e.quiet && b.seats[e.seat].character === 'marionette' && e.alignment === 'evil' && this.events.some((x) => x.type === 'plague-gained' && x.character === 'marionette' && x.to === e.seat)) this.hit('the Plague Doctor makes a Marionette');
				else if (cmd.type === 'assign' && a.seats.some((x) => x.character === 'bounty-hunter') && teamIn(a, a.seats[e.seat].character) === 'townsfolk' && e.alignment === 'evil') this.hit('one Townsfolk is evil');
				else if (cmd.type === 'choose' && cmd.character === 'bounty-hunter' && this.events.some((x) => x.type === 'chose' && x.role === 'philosopher' && x.effective) && e.alignment === 'evil' && teamIn(b, b.seats[e.seat].character) === 'townsfolk') this.hit('the Philosopher hunts bounties, and a Townsfolk turns evil');
				else if (holds(b.seats[e.seat], 'politician') && !dp(b, e.seat) && (cmd as { politicianBlame?: boolean }).politicianBlame && this.events.some((x) => x.type === 'game-over' && x.winner === e.alignment)) this.hit('the Politician changes sides');
				else if (/^(cast-\d+|(hand-)?summoner)$/.test(this.due?.kind ?? '') && (e.alignment === 'evil' ? this.events.some((x) => x.type === 'character-changed' && x.seat === e.seat && (x.by === 'kazali' || x.by === 'summoner')) : this.start!.seats.some((x) => x.character === 'bounty-hunter'))) this.hit('chosen, and evil');
				else if (!this.events.some((x) => x.type === 'character-changed' && x.seat === e.seat && (x.by === 'lil-monsta' || x.by === 'snake-charmer')) && !holds(b.seats[e.seat], 'goon') && !holds(b.seats[e.seat], 'snake-charmer') && !this.events.some((x) => x.type === 'became-demon' && x.via === 'snake-charmer' && x.seat === e.seat)) this.fail('alignment', `${name(e.seat)} changed alignment`);
				this.turned.add(e.seat);
				break;
			case 'survived-execution': {
				const ok = (e.reason === 'the Devil’s Advocate' && b.effects.some((x) => x.kind === 'survives-execution' && x.target === e.seat && x.role !== 'wizard'))
					|| (e.reason === 'a wish' && b.effects.some((x) => x.kind === 'survives-execution' && x.target === e.seat && x.role === 'wizard'))
					|| (e.reason === 'the Tea Lady' && (teaLadyGuards(b, e.seat) || (cmd.teaLady === true && teaLadyGuards(b, e.seat, 'perhaps'))))
					|| (e.reason === 'the Innkeeper' && b.phase.kind === 'night' && innkeeperKeeps(b, e.seat))
					|| (e.reason === 'the Sailor' && working(b, e.seat, 'sailor'))
					|| (e.reason === 'its host lives' && working(b, e.seat, 'lleech') && b.effects.some((x) => x.kind === 'host' && x.by === e.seat && reallyAlive(b, x.target)))
					|| (e.reason === 'the Vizier' && b.phase.kind === 'day' && holds(b.seats[e.seat], 'vizier') && (working(b, e.seat, 'vizier') || b.effects.some((x) => x.target === e.seat && (x.kind === 'preached' || x.role === 'courtier'))))
					|| (e.reason === 'the Psychopath' && working(b, e.seat, 'psychopath') && (cmd as { psychoLoses?: boolean }).psychoLoses === false)
					|| (e.reason === 'the Fool' && has_(b, e.seat, 'fool'))
					|| (e.reason === 'the Pacifist' && couldBe(b, e.seat, 'good') && b.seats.some((x) => working(b, x.id, 'pacifist')));
				if (!ok) this.fail('survive-execution', `${name(e.seat)} survived execution by ${e.reason} without cause`);
				break;
			}
			case 'became-demon': {
				const v = b.seats[e.seat];
				this.owedChange.delete(e.seat); // the new Demon has a step of their own
				this.quietly.delete(e.seat);
				this.turned.add(e.seat); // a red herring made or passed the Demon is evil, rightly
				// A new character changes no one's side; the Fang Gu's jump alone makes the Outsider evil (the Snake Charmer's swap is checked apart).
				if (e.via === 'fang-gu' || e.via === 'summoner' ? a.seats[e.seat].alignment !== 'evil' : a.seats[e.seat].alignment !== v.alignment) this.fail('alignment', `${name(e.seat)} is on the wrong side as the new Demon`);
				if (e.via === 'summoner') {
					const by = this.due!.seat!, n = b.night?.n ?? 0;
					if (!/^(hand-)?summoner$/.test(this.due!.kind) || !(this.handSummons(b, by) || working(b, by, 'summoner')) || !(n === 3 || (n === 2 && e.character === 'pukka')) || (this.start!.seats.some((x) => x.character === e.character) && scriptOf(b).characters.some((c) => c.team === 'demon' && !this.start!.seats.some((x) => x.character === c.id)))) this.fail('summoner', `${name(e.seat)} became the ${e.character} on night ${n}`);
					if (demonsAlive(this.start!) || this.start!.monsta) this.pitHagDemon = true;
					this.hit(this.handSummons(b, by) ? 'the Storyteller summons' : 'the Summoner summons');
				}
				else if (!v.alive) this.fail('dead-stay-dead', `${name(e.seat)} became the Demon while dead`);
				// A Minion catches it (starpass, Scarlet Woman); the Snake Charmer swaps; the Fang Gu jumps to an Outsider; the Pit-Hag makes anyone one.
				const from = e.via === 'snake-charmer' ? 'snake-charmer' : e.via === 'fang-gu' ? 'outsider' : e.via === 'pit-hag' || e.via === 'barber' || e.via === 'summoner' ? 'any' : 'minion';
				if (from === 'minion' && teamIn(b, v.character) !== 'minion' && !(e.via === 'scarlet-woman' && v.character === 'alchemist' && v.gained?.character === 'scarlet-woman')) this.fail('only-minions-become-demon', `${name(e.seat)} became the Demon`);
				if (from === 'outsider' && teamIn(b, v.character) !== 'outsider') this.fail('fang-gu', `${name(e.seat)} caught the Fang Gu without being an Outsider`);
				if (from === 'snake-charmer' && !holds(v, 'snake-charmer') && b.gift !== 'snake-charmer') this.fail('snake-charmer', `${name(e.seat)} swapped with the Demon without being the Snake Charmer`);
				if (e.via === 'pit-hag') this.pitHagDemon = true;

				if (e.via === 'fang-gu') {
					if (this.fangJumped) this.fail('fang-gu', 'the Fang Gu jumped a second time');
					this.fangJumped = true;
				}
				if (e.via === 'scarlet-woman') {
					if (!holds(v, 'scarlet-woman') || dp(b, e.seat)) this.fail('scarlet-woman', `${name(e.seat)} caught the Demon without being a working Scarlet Woman`);
					if (this.aliveBeforeDeath < 5) this.fail('scarlet-woman-needs-five', `the Scarlet Woman caught the Demon with ${this.aliveBeforeDeath} alive`);
					if (!this.lastDeath || teamIn(b, this.lastDeath.character) !== 'demon') this.fail('scarlet-woman', 'the Scarlet Woman became the Demon though no Demon died');
				}
				break;
			}
			case 'chose': {
				const v = b.seats[e.by];
				// A Sweetheart who died sober makes the chosen player drunk, whatever has happened to them since.
				if (e.role === 'sweetheart' && holds(v, 'sweetheart') && !this.wastedSweethearts.has(e.by)
					&& !this.events.some((x) => x.type === 'effect-added' && x.effect.role === 'sweetheart' && x.effect.target === e.targets[0])) {
					this.fail('sweetheart', `${name(e.by)} died sober and no one became drunk`);
				}
				// (A Cannibal who ate a good player has that player's ability too.)
				const lentSummoner = e.role === 'summoner' && this.handSummons(b, e.by);
				const effective = byHand(b, e.by, e.role) || lentSummoner || e.role === 'hatter' || this.due?.kind === 'shears' || (e.role === 'kazali' && b.night?.n === 1) || giftPlain(b, e.by) === e.role || (v.character === 'hermit' && outsiders.has(e.role) && !dp(b, e.by)) || !dpAs(b, e.by, e.role) && (v.character === e.role || ((v.alive || v.character === 'philosopher') && v.gained?.character === e.role && !v.gained.idle) || ((v.character === 'cannibal' || v.character === 'pixie') && !!v.eaten && !v.eaten.evil && v.eaten.character === e.role));
				if (e.effective !== effective) this.fail('droisoned-abilities-fail', `${name(e.by)} as ${e.role}: effective ${e.effective}, should be ${effective}`);
				if (e.role === 'nightwatchman') { if (e.targets.length && this.watched.has(e.by) && !twiceOn(b, e.by)) this.fail('nightwatchman', `${name(e.by)} used the Nightwatchman twice`); if (e.targets.length) this.watched.add(e.by); }
				if ((['monk', 'butler', 'nightwatchman', 'ogre'].includes(e.role)) && e.targets[0] === e.by) this.fail('choose-another', `the ${e.role} chose themselves`);
				const asWho = e.role === 'lunatic' ? 'lunatic' : e.role === 'hatter' && this.due?.kind === 'tea' ? 'hatter' : this.due?.kind === 'shears' ? 'barber' : v.believes;
				if (!['lil-monsta', 'monsta-kill'].includes(e.role) && e.role !== asWho && v.lent?.character !== e.role && v.gained?.character !== e.role && !(e.role === 'lunatic' && ['lunatic', 'hermit'].includes(v.character)) && !besides(b, e.by, e.role) && !cannibalHolds(v, e.role)) this.fail('wake-as-yourself', `${name(e.by)} chose as ${e.role} but believes ${v.believes}`);
				if (e.role === 'monk' && e.effective) this.monkTonight.add(e.targets[0]);
				if (e.role === 'monk' && !e.effective && a.effects.some((x) => x.kind === 'safe-from-demon' && x.by === e.by)) this.fail('monk', 'a drunk or poisoned Monk protected someone');
				break;
			}
			case 'news':
				for (const x of e.sees ?? []) {
					if (x.as === 'nightwatchman' && !(cmd.type === 'choose' && (cmd.targets ?? [cmd.target!])[0] === e.seat && this.events.some((y) => y.type === 'chose' && y.role === 'nightwatchman' && (y.by === x.seat) !== mustLieTo(b, y.by, 'nightwatchman') && y.effective))) this.fail('nightwatchman', `${name(e.seat)} told of a Nightwatchman who did not choose them`);
					if (x.as === 'king') {
						if (!working(b, x.seat, 'king') || !b.seats[e.seat].alive || (teamIn(b, b.seats[e.seat].character) !== 'demon' && b.monsta?.seat !== e.seat) || this.kings.has(`${e.seat}:${x.seat}`)) this.fail('king', `${name(e.seat)} told that ${name(x.seat)} is the King`);
						this.kings.add(`${e.seat}:${x.seat}`);
						this.hit('the Demon learns who the King is');
					}
				}
				break;
			case 'kill-prevented': {
				if (e.reason === 'protected by the Monk' && !this.monkTonight.has(e.target)) this.fail('monk', `${name(e.target)} saved by a Monk who did not protect them`);
				if (e.reason === 'the Innkeeper' && !innkeeperKeeps(b, e.target)) this.fail('innkeeper', `${name(e.target)} saved by an Innkeeper who was drunk or poisoned, or who did not choose them`);
				if (e.reason === 'its host lives' && !(working(b, e.target, 'lleech') && b.effects.some((x) => x.kind === 'host' && x.by === e.target && reallyAlive(b, x.target)))) this.fail('lleech', `${name(e.target)} saved by a host they do not have`);
				if (e.reason === 'the Demon kills no one tonight' && !b.effects.some((x) => x.kind === 'no-demon-kill' && sourceUp(b, x.by, x.role))) this.fail('no-demon-kill', `${name(e.target)} saved from the Demon for no reason`);
				if (e.reason === 'the Soldier' && !working(b, e.target, 'soldier')) this.fail('soldier-is-safe', `${name(e.target)} saved as a Soldier without being a working one`);
				if (e.reason === 'the Fool' && !has_(b, e.target, 'fool')) this.fail('fool', `${name(e.target)} saved as the Fool without being one`);
				if (e.reason === 'the Fool' && this.start!.spent.includes(`${e.target}:fool`) && !this.events.some((x) => x.type === 'revived' && x.seat === e.target)) this.fail('fool', `${name(e.target)} saved by the Fool a second time`);
				break;
			}
			case 'info-given': {
				const believes = b.seats[e.to].believes;
				if (e.role !== believes && !(e.role === 'godfather-info' && (believes === 'godfather' || besides(b, e.to, 'godfather'))) && !besides(b, e.to, e.role) && !cannibalHolds(b.seats[e.to], e.role)) this.fail('wake-as-yourself', `${name(e.to)} told ${e.role} info but believes ${believes}`);
				// A real Fortune Teller is never answered before there is a red herring.
				if (e.role === 'fortune-teller' && b.seats[e.to].character === 'fortune-teller') {
					if (b.redHerring === null && b.seats.some((x) => x.alignment === 'good')) this.fail('red-herring-asked', `${name(e.to)} was answered with no red herring`);
					if (this.events.some((x) => x.type === 'red-herring-set')) this.hit('the red herring is asked before the first answer');
				}
				if (e.role === 'amnesiac') {
					const own = b.riddles?.find((x) => x.seat === e.to)?.rule;
					if (!own || own.when === 'day' || (own.when !== 'night' && this.wonUsed.has(e.to))) this.fail('amnesiac', `${name(e.to)} was told by an ability that is not for tonight`);
					if (own && own.when !== 'night') this.wonUsed.add(e.to);
				}
				if (e.role === 'seamstress') {
					// (made a real Seamstress again after thinking they were one: a new ability)
					if (this.events.length && this.allEvents.slice(this.allEvents.map((x) => x.type === 'info-given' && x.to === e.to && x.role === 'seamstress' && x !== e).lastIndexOf(true)).some((x) => x.type === 'character-changed' && x.seat === e.to)) this.seamstressUsed.delete(e.to);
					if (this.seamstressUsed.has(e.to) && !twiceOn(b, e.to)) this.fail('seamstress', `${name(e.to)} used the Seamstress twice`);
					this.seamstressUsed.add(e.to);
				}
				if (e.role === 'bounty-hunter' && e.info.kind === 'seen') {
					const shown = this.allEvents.filter((x) => x.type === 'info-given' && x.role === 'bounty-hunter' && x.to === e.to).map((x) => (x.type === 'info-given' && x.info.kind === 'seen' ? x.info.player : -1));
					if (shown.includes(e.info.player)) this.fail('bounty-hunter', `${name(e.info.player)} was shown twice`);
					if (shown.length && b.seats[shown.at(-1)!].alive) this.fail('bounty-hunter', 'shown another while the last one lives');
					this.hit(shown.length ? 'the Bounty Hunter learns another' : 'the Bounty Hunter learns one');
				}
				if (e.role === 'cult-leader' && e.info.kind === 'side') {
					const side = e.info.good ? 'good' : 'evil', n = b.order.length, at = b.order.indexOf(e.to), next = [1, -1].map((d) => { for (let k = 1; k < n; k++) { const x = b.order[(at + d * k + n * k) % n]; if (reallyAliveSeen(b, x)) return x; } return null; }).filter((x): x is number => x !== null && x !== e.to);
					if (!working(b, e.to, 'cult-leader') || givenTo(b, e.to, 'cult-leader') ? side !== b.seats[e.to].alignment : next.length && !next.some((x) => couldBe(b, x, side))) this.fail('cult-leader', `${name(e.to)} is ${side} from tonight, and no living neighbour is`);
					this.hit('the Cult Leader takes a side');
				}
				if (e.role === 'king' && !(b.seats.some((x) => x.character === 'riot' || x.character === 'leviathan') && b.seats.some((x) => !x.alive)) && b.seats.filter((x) => !x.alive).length < b.seats.filter((x) => x.alive).length) this.fail('king', `${name(e.to)} learned as the King with fewer dead than living`);
				if (e.role === 'ravenkeeper' && !b.night?.deaths.includes(e.to) && !this.allEvents.some((x) => x.type === 'riot-chose' && x.seat === e.to)) this.fail('ravenkeeper', `${name(e.to)} learned as the Ravenkeeper without dying tonight`);
				if (e.role === 'undertaker' && b.lastExecution?.day !== (b.night?.n ?? 0) - 1) this.fail('undertaker', `${name(e.to)} learned as the Undertaker with no execution yesterday`);
				const truth = trueInfo(b, e.to, e.role, e.info);
				if (truth !== null && b.seats.some((x) => x.character === 'spy' || x.character === 'recluse')) {
					identityRegistration = true;
					const plain = trueInfo(b, e.to, e.role, e.info);
					identityRegistration = false;
					if (plain !== null && plain !== truth) this.hit(truth ? 'registration makes an answer true' : 'registration makes an answer false');
				}
				if (truth === null) this.fail('info-well-formed', `${name(e.to)} given ${e.role} info of the wrong shape: ${JSON.stringify(e.info)}`);
				else if (truth !== e.truthful) this.fail('info-marked-right', `${name(e.to)} (${e.role}): ${JSON.stringify(e.info)} marked truthful=${e.truthful}, really ${truth}`);
				const droisoned = dpAs(b, e.to, e.role);
				// With a working Vortox, a Townsfolk must be told something false, drunk or poisoned too.
				const mustLie = mustLieTo(b, e.to, e.role);
				const fits = mustLie ? !e.truthful : e.truthful;
				if (!fits && !(droisoned && !mustLie) && !e.override) this.fail(mustLie ? 'vortox' : 'sober-told-truth', `${name(e.to)} (sober) told something ${mustLie ? 'true under the Vortox' : 'false'} without "I insist"`);
				if (e.override && (fits || (droisoned && !mustLie))) this.fail('override-only-when-needed', `override recorded for ${name(e.to)} when not needed`);
				break;
			}
			case 'nominated': {
				const d = b.day;
				if (!d || b.phase.kind !== 'day') { this.fail('nominate-by-day', 'a nomination outside the day'); break; }
				// Under Riot: the last nominee nominates, and whoever they name dies.
				if (e.riot) {
					const last = d.nominations.at(-1);
					if (d.n < 3 || !b.seats.some((x) => x.alive && x.character === 'riot')) this.fail('riot', 'a riot with no Riot, or too soon');
					if (last && last.nominee !== -1 && last.nominee !== e.nominator) this.fail('riot', `${name(e.nominator)} nominated, and it was for ${name(last.nominee)}`);
					if (!b.seats[e.nominee].alive || b.seats[e.nominee].traveller) this.fail('riot', `${name(e.nominee)} cannot be nominated`);
					if (!this.events.some((x) => x.type === 'game-over') && a.seats[e.nominee].alive && !this.events.some((x) => (x.type === 'died' || x.type === 'seems-dead') && x.seat === e.nominee) && !this.events.some((x) => x.type === 'kill-prevented' && x.target === e.nominee)) this.fail('riot', `${name(e.nominee)} was nominated, and lived`);
					this.hit('a riot nomination');
					break;
				}
				if (d.riot && e.nominee !== -1 && b.seats.some((x) => x.alive && x.character === 'riot')) this.fail('riot', 'a nomination without a death');
				if (e.nominee === -1) { if (!scriptOf(b).characters.some((c) => c.id === 'atheist')) this.fail('atheist', 'the Storyteller nominated with no Atheist on the script'); this.hit('the Storyteller is nominated'); if (d.riot) break; }
				if (d.stage !== 'nominations') this.fail('nominations-open-first', 'a nomination before nominations opened');
				const bishop = b.seats.some((x) => working(b, x.id, 'bishop'));
				if (!!e.again !== (d.executed !== null)) this.fail('no-nominations-after-execution', 'a nomination after an execution, or the Butcher\u2019s without one');
				if (e.again && (!working(b, e.nominator, 'butcher') || this.executedToday !== 1)) this.fail('butcher', 'nominated after an execution, and was not the Butcher with one execution behind them');
				if (e.again) { this.hit('the Butcher nominates again'); this.blockSeat = null; this.blockVotes = 0; }
				if ((e.nominator === -1) !== bishop) this.fail('bishop', bishop ? `${name(e.nominator)} nominated with a Bishop in play` : 'the Storyteller nominated with no Bishop');
				if (e.nominator === -1) {
					this.hit('the Storyteller nominates for the Bishop');
					if (!e.again && d.nominations.some((n) => n.nominee === e.nominee)) this.fail('nominated-once', `${name(e.nominee)} nominated twice in a day`);
					if (b.seats[e.nominee].traveller) this.fail('travellers-are-exiled', `${name(e.nominee)}, a Traveller, nominated for execution`);
					if (holds(b.seats[e.nominee], 'virgin') && b.seats[e.nominee].alive) this.virginSpent.add(e.nominee);
					break;
				}
				if (openNomination(b)) this.fail('one-nomination-at-a-time', 'a nomination while another was being voted on');
				const wail = !b.seats[e.nominator].alive && this.wailing.has(e.nominator);
				if (wail) this.hit('the Banshee nominates');
				if (!b.seats[e.nominator].alive && !wail) this.fail('dead-cannot-nominate', `${name(e.nominator)} nominated while dead`);
				if (holds(b.seats[e.nominator], 'golem') || giftPlain(b, e.nominator) === 'golem') { if (this.golems.has(e.nominator)) this.fail('golem', `${name(e.nominator)}, the Golem, nominated twice in a game`); this.golemNow = e.nominator; }
				if (!e.again && d.nominations.filter((n) => n.nominator === e.nominator).length >= (wail ? 2 : 1)) this.fail('nominate-once', `${name(e.nominator)} nominated twice in a day`);
				if (!e.again && d.nominations.some((n) => n.nominee === e.nominee)) this.fail('nominated-once', `${name(e.nominee)} nominated twice in a day`);
				if (e.nominee === -1) break;
				if (b.seats[e.nominee].traveller) this.fail('travellers-are-exiled', `${name(e.nominee)}, a Traveller, nominated for execution`);
				// The Virgin's first nomination (working or not) is her only one: a Townsfolk nominator is executed at once.
				if (holds(b.seats[e.nominee], 'virgin') && b.seats[e.nominee].alive) {
					if (this.virginSpent.has(e.nominee)) { this.virginDue = { nominator: e.nominator, expect: 'never' }; this.hit('virgin nominated a second time'); }
					else {
						this.virginSpent.add(e.nominee);
						if (dp(b, e.nominee)) { this.virginDue = { nominator: e.nominator, expect: 'never' }; this.hit('virgin nominated while drunk or poisoned'); }
						else if (mustBeTeam(b, e.nominator, 'townsfolk')) this.virginDue = { nominator: e.nominator, expect: 'must' };
						else if (!mayBeTeam(b, e.nominator, 'townsfolk')) { this.virginDue = { nominator: e.nominator, expect: 'never' }; this.hit('virgin nominated by a non-Townsfolk'); }
						else { this.virginDue = { nominator: e.nominator, expect: 'maybe' }; this.hit('virgin nominated by a Spy or Recluse'); }
					}
				}
				break;
			}
			case 'vote-tallied': {
				const d = b.day!;
				const voters = e.voters;
				if (new Set(voters).size !== voters.length) this.fail('vote-once', 'someone counted twice');
				const srcOk = (x: { by: SeatId | null; whileSourceWorks?: boolean }) => x.by === null || (reallyAlive(b, x.by) && !dp(b, x.by));
				const w = (v: SeatId) => (b.effects.some((x) => x.kind === 'vote-x3' && x.target === v && srcOk(x)) ? 3 : 1) * (b.effects.some((x) => x.kind === 'vote-minus' && x.target === v && srcOk(x)) ? -1 : 1) * (!b.seats[v].alive && this.wailing.has(v) ? 2 : 1);
				const voudon = b.seats.some((x) => working(b, x.id, 'voudon'));
				const grinders = b.seats.filter((x) => working(b, x.id, 'organ-grinder')), brewers = grinders.filter((x) => x.character === 'alchemist').length;
				const dark = grinders.length > 0 && !(brewers > 0 && brewers < grinders.length), idle = (v: SeatId) => dark && b.seats[v].alive && working(b, v, 'butler') && masterOf(b, v) !== null && !voters.includes(masterOf(b, v)!);
				if (!!e.secret !== dark) this.fail('organ-grinder', `a vote taken ${e.secret ? 'in secret with no Organ Grinder at work' : 'openly with one'}`);
				if (dark) this.hit('a vote in secret');
				// (Legion: only evil hands, and it counts for nothing; asked, if somebody might only register so)
				const legions = b.seats.some((x) => x.character === 'legion' && working(b, x.id, 'legion')) && voters.length > 0 && d.nominations.at(-1)?.nominee !== -1, dark_ = (v: SeatId) => b.seats[v].alignment === 'evil';
				const wicked = legions && (voters.every(dark_) || ((cmd as { legionFails?: boolean }).legionFails === true && voters.every((v) => dark_(v) || mayRegister(b, v).aligns.has('evil') || (['politician', 'zealot'].includes(b.seats[v].character) && !dp(b, v)))));
				if (wicked) this.hit('only evil voted, under Legion');
				if (e.votes !== (wicked ? 0 : voters.reduce((n, v) => n + (idle(v) ? 0 : w(v)), 0))) this.fail('votes-are-hands', `${e.votes} votes from ${voters.length} hands`);
				if (voudon && voters.some((v) => b.seats[v].alive && b.seats[v].character !== 'voudon')) this.fail('voudon', 'a living player voted with the Voudon in play');
				for (const v of voters) {
					const p = b.seats[v];
					const voudonNow = b.seats.some((x) => working(b, x.id, 'voudon'));
					if (p.character === 'beggar' && !p.alive && !p.ghostVote) continue;
					if (!p.alive && !p.ghostVote && !voudonNow && !this.wailing.has(v)) this.fail('ghost-vote-once', `${name(v)} voted dead with no ghost vote`);
					if (p.character === 'beggar' && (p.alive || !p.ghostVote) && !voudonNow) { const n = this.tokens.get(v) ?? 0; if (!n) this.fail('beggar', `${name(v)}, the Beggar, voted with no token`); this.tokens.set(v, n - 1); this.hit('the Beggar votes with a token'); }
					if (!p.alive && !voudonNow && !this.wailing.has(v)) {
						if (this.ghostsUsed.has(v)) this.fail('ghost-vote-once', `${name(v)} used a ghost vote twice`);
						this.ghostsUsed.add(v);
					}
					// A Butler who votes without their master is counted anyway, but always noted.
					if (b.seats[v].alive && working(b, v, 'butler') && masterOf(b, v) !== null && !voters.includes(masterOf(b, v)!) && !this.events.some((x) => x.type === 'note' && x.text.includes(b.seats[v].name))) {
						this.fail('butler', `${name(v)} (Butler) voted without their master, unnoted`);
					}
				}
				const ghosts = b.seats.some((x) => working(b, x.id, 'voudon')) ? [] : voters.filter((v) => !b.seats[v].alive && !this.wailing.has(v) && !(b.seats[v].character === 'beggar' && !b.seats[v].ghostVote)).sort();
				if (livingIds(b).length >= 5 && !voudon) for (const z of b.seats) if (z.alive && holds(z, 'zealot') && !voters.includes(z.id) && !this.events.some((x) => x.type === 'note' && x.text.includes('Zealot') && x.text.includes(z.name))) this.fail('zealot', `${z.name} (Zealot) did not vote, unnoted`);
				if (JSON.stringify(ghosts) !== JSON.stringify([...e.ghostsSpent].sort())) this.fail('ghost-votes-spent', 'the ghost votes spent do not match the dead who voted');
				const needed = b.seats.some((x) => working(b, x.id, 'voudon')) ? 1 : Math.ceil(livingIds(b).length / 2);
				if (e.needed !== needed) this.fail('half-the-living', `needed ${e.needed}, should be ${needed}`);
				const outcome = e.votes >= needed && e.votes > d.highest ? 'on-the-block' : e.votes >= needed && e.votes === d.highest ? 'tied' : 'not-enough';
				if (e.outcome !== outcome) this.fail('vote-outcome', `${e.votes} votes (needed ${needed}, highest ${d.highest}): ${e.outcome}, should be ${outcome}`);
				// The block, tracked here from the tallies alone: more than the highest so far takes it, equal to it empties it, less leaves it.
				if (this.blockKnown) {
					const before = this.blockSeat;
					if (e.votes >= needed && e.votes > this.blockVotes) { this.blockSeat = e.nominee; this.blockVotes = e.votes; }
					else if (e.votes >= needed && e.votes === this.blockVotes) this.blockSeat = null;
					if (a.day!.block !== this.blockSeat) this.fail('block-tracking', `after ${e.votes} votes for ${name(e.nominee)} the block is ${a.day!.block === null ? 'empty' : name(a.day!.block)}, should be ${this.blockSeat === null ? 'empty' : name(this.blockSeat)}`);
					if (a.day!.highest !== this.blockVotes) this.fail('block-tracking', `the highest vote is ${a.day!.highest}, should be ${this.blockVotes}`);
					if (e.outcome === 'tied') this.hit(before === null ? 'vote tied with an empty block' : 'vote tied with someone on the block');
					if (e.outcome === 'tied') this.tiedToday = true;
					else if (e.outcome === 'on-the-block' && this.tiedToday) this.hit('a tie broken by a higher vote');
				}
				if (e.ghostsSpent.length) this.hit('ghost vote used');
				if (e.voters.some((v) => b.seats[v].alive && working(b, v, 'butler')) && masterOf(b) !== null) this.hit(e.voters.includes(masterOf(b)!) ? 'butler votes with the master' : 'butler votes without the master');
				break;
			}
			case 'token-given': {
				const f = b.seats[e.from], sides = mayRegister(b, e.from).aligns;
				if (f.alive || !f.ghostVote || this.ghostsUsed.has(e.from)) this.fail('beggar', `${name(e.from)} gave a vote they did not have`);
				if (e.shows !== f.alignment && !sides.has(e.shows)) this.fail('beggar', `the Beggar was told ${name(e.from)} is ${e.shows}`);
				if (!f.alive) this.ghostsUsed.add(e.from);
				this.tokens.set(e.to, (this.tokens.get(e.to) ?? 0) + 1);
				this.hit('the Beggar is given a token');
				break;
			}
			case 'scapegoat':
				if (!working(b, e.seat, 'scapegoat') || (b.seats[e.seat].alignment !== b.seats[e.instead].alignment && !mayRegister(b, e.instead).aligns.has(b.seats[e.seat].alignment))) this.fail('scapegoat', `${name(e.seat)} was executed instead of ${name(e.instead)}`);
				this.hit('the Scapegoat is executed instead');
				break;
			case 'executed':
				// The only execution outside the day is the Storyteller's, for madness, at night after the first: it is the day just ended's one execution.
				if (b.phase.kind === 'night' && cmd.type === 'madness' && (b.night?.n ?? 0) >= 2) {
					let prior = false;
					for (let k = this.allEvents.length - 1; k >= 0 && this.allEvents[k].type !== 'day-began'; k--) if (this.allEvents[k].type === 'executed') prior = true;
					if (prior) this.fail('execute-once', 'two executions in one day (the second at night)');
					this.hit('madness execution at night');
					break;
				}
				if (b.phase.kind !== 'day') this.fail('execute-by-day', 'an execution outside the day');
				if (b.day?.executed !== null || (this.executedToday > 0 && !(this.executedToday === 1 && b.day?.earlier !== undefined))) this.fail('execute-once', 'two executions in one day');
				this.executedToday++;
				if (this.executedToday === 2) this.hit('a second execution, by the Butcher');
				if (cmd.type === 'force-execution') {
					const n = b.day!.nominations.at(-1)!;
					if ((e.seat !== n.nominee && !this.events.some((x) => x.type === 'scapegoat' && x.instead === n.nominee && x.seat === e.seat)) || n.votes === null || !working(b, cmd.by, 'vizier') || !n.voters.some((v) => couldBe(b, v, 'good')) || b.seats[e.seat].character === 'magician' || [...this.dreads].some(([f, t]) => t === e.seat && working(b, f, 'fearmonger'))) this.fail('vizier', `${name(e.seat)} was executed at the Vizier's word without cause`);
					this.hit('the Vizier has somebody executed');
				}
				{
					const up = b.day!.nominations.find((n) => n.nominee === e.seat)?.nominator, feared = up !== undefined && this.dreads.get(up) === e.seat && working(b, up, 'fearmonger') && ['end-day', 'judge', 'force-execution'].includes(cmd.type);
					const lost = this.events.some((x) => x.type === 'game-over' && x.reason.includes('Fearmonger'));
					if (feared !== lost) this.fail('fearmonger', `${name(e.seat)} was executed, ${feared ? 'as the Fearmonger meant, and nobody lost' : 'and somebody lost to a Fearmonger who had not meant it'}`);
					if (feared) this.hit('the Fearmonger has whom they chose executed');
				}
				if (b.seats[e.seat].alive && working(b, e.seat, 'boomdandy') && !result_(this.events)) {
					if (!this.events.some((x) => x.type === 'boom' && x.seat === e.seat)) this.fail('boomdandy', `${name(e.seat)}, the Boomdandy, was executed and nothing came of it`);
				}
				const goat = this.events.find((x) => x.type === 'scapegoat' && x.seat === e.seat), meant = goat?.type === 'scapegoat' ? goat.instead : e.seat;
				if (cmd.type === 'end-day' && meant !== b.day?.block) this.fail('execute-the-block', `${name(e.seat)} executed at dusk though ${b.day?.block === null ? 'nobody' : name(b.day!.block!)} was on the block`);
				if (cmd.type === 'nominate') {
					const virgin = b.seats[cmd.nominee];
					if (meant !== cmd.nominator || !has_(b, cmd.nominee, 'virgin') || !virgin.alive || dpAs(b, cmd.nominee, 'virgin') || !mayBeTeam(b, cmd.nominator, 'townsfolk')) {
						this.fail('virgin', `${name(e.seat)} executed on nominating ${name(cmd.nominee)}`);
					}
				}
				if (cmd.type !== 'end-day' && cmd.type !== 'nominate' && cmd.type !== 'madness' && cmd.type !== 'judge' && cmd.type !== 'force-execution') this.fail('execute-the-block', `an execution from ${cmd.type}`);
				break;
			case 'slayer-shot':
				if (!b.seats[e.by].alive) this.fail('slayer-alive', `${name(e.by)} shot while dead`);
				this.hit(e.hit ? 'slayer hits' : 'slayer misses');
				if (!e.hit && b.seats[e.by].character === 'slayer' && !dp(b, e.by) && b.seats[e.target].alive) this.hit(mayBeTeam(b, e.target, 'demon') ? 'slayer misses a Recluse the Storyteller chose' : 'slayer misses a non-Demon');
				if (this.start!.spent.includes(`${e.by}:slayer`)) this.fail('slayer-once', `${name(e.by)} shot a second time`);
				if (e.hit) {
					if (!working(b, e.by, 'slayer')) this.fail('slayer', `${name(e.by)} hit without being a working Slayer`);
					if (!mayBeTeam(b, e.target, 'demon') && !b.effects.some((x) => x.kind === 'host' && x.target === e.target)) this.fail('slayer', `${name(e.target)} was hit but cannot register as the Demon`);
				} else if (working(b, e.by, 'slayer') && b.seats[e.target].alive && mustBeTeam(b, e.target, 'demon')) {
					this.fail('slayer', `${name(e.by)} missed the Demon ${name(e.target)}`);
				}
				break;
			case 'step-done':
			case 'step-skipped': {
				const want = this.due;
				if (want && want.id === e.step) this.wakeOver(want, e.type === 'step-skipped');
				if (want && want.id === e.step) {
					const n = this.start!.night!;
					const madeNow = (n.made ?? []).some((m) => m.seat === want.seat);
					// A Demon made tonight is told straight after whatever made them: no fixed place.
					let place = want.kind === NEW_DEMON && madeNow ? this.sheetAt : sheetPlace(want.kind, n.n === 1, madeNow);
					if (/^(hand-)?lil-monsta$/.test(want.kind) && this.start!.monsta?.came === n.n) place = OTHER_SHEET.indexOf('hatter') + 0.5; // (chosen at the Hatter's death)
					if (want.kind === 'word') place = sheetPlace(holds(this.start!.seats[want.seat!], 'yaggababble') ? 'yaggababble' : 'mezepheles', n.n === 1, false);
					if (n.n === 1 && EVIL_TEAM.includes(want.kind) && this.start!.seats.some((x) => x.believes === 'poisoner' || (x.alive && x.gained?.character === 'poisoner'))) place = afterPoisoner(want.kind);
					// (the Engineer made the Poisoner somebody else after the evil team's own time had passed)
					// (nor does a Poisoner the Preacher has chosen first, who does not wake: they learn it there and then)
					if (n.n === 1 && EVIL_TEAM.includes(want.kind) && this.start!.effects.some((x) => x.kind === 'preached' && this.start!.seats[x.target].character === 'poisoner')) place = this.sheetAt;
					if (n.n === 1 && EVIL_TEAM.includes(want.kind) && place < this.sheetAt && this.allEvents.some((x) => x.type === 'character-changed' && x.by === 'engineer')) place = this.sheetAt;
					// A Cannibal acting on the ability they ate: at its place on other nights, or, if it only wakes the first night, early (the Philosopher's place) the night after.
					if (want.seat !== null && want.kind !== 'cannibal' && cannibalHolds(this.start!.seats[want.seat], want.kind)) place = OTHER_SHEET.includes(want.kind) && !['grandmother', 'tinker'].includes(want.kind) ? OTHER_SHEET.indexOf(want.kind) : OTHER_SHEET.indexOf('philosopher'); // (the Grandmother is on the other nights' sheet, but only as a note for the Storyteller)
					// Back from the dead with a first-night ability: it acts just after the Professor.
					const raised = this.allEvents.filter((x) => x.type === 'revived' && x.seat === want.seat).at(-1) as { by: string } | undefined, revivedAt = (raised ? OTHER_SHEET.indexOf(raised.by) : -1) + 0.02;
					// (whose own place had passed when they came back waits for the next night)
					if (want.seat !== null && raised && n.revived.includes(want.seat) && OTHER_SHEET.includes(want.kind) && getScript(b.scriptId).characters.find((c) => c.id === want.kind)?.otherNight !== null && place < revivedAt && !(n.changed ?? []).some((c) => c.seat === want.seat) && !['sage', 'ravenkeeper', 'sweetheart', 'barber', 'apprentice'].includes(want.kind)) this.fail('revived-too-late', `the ${want.kind} was woken after coming back when their place had passed`);
					// (but being told they are the new Demon still comes straight after what made them: a Scarlet Woman the Shabaloth brings back as it dies)
					if (want.seat !== null && want.kind !== NEW_DEMON && n.revived.includes(want.seat) && place < revivedAt) place = revivedAt;
					// Back with a first-night ability (the Grandmother): it acts at once, just after the Professor.
					const firstOnly = getScript(b.scriptId).characters.find((c) => c.id === want.kind)?.otherNight === null;
					if (want.seat !== null && want.kind !== 'wraith' && n.revived.includes(want.seat) && firstOnly) place = revivedAt;
					// Made this character tonight, one who acts only at the start: at once, whatever the place.
					const madeOnce = want.seat !== null && (n.changed ?? []).some((c) => c.seat === want.seat) && this.start!.seats[want.seat].believes === (want.kind === 'godfather-info' ? 'godfather' : want.kind) && (firstOnly || want.kind === 'godfather-info');
					// (chosen tonight by the Philosopher, the same)
					const tookOnce = want.seat !== null && firstOnly && n.n > 1 && this.start!.seats[want.seat].believes === 'philosopher' && this.start!.seats[want.seat].gained?.night === n.n && this.start!.seats[want.seat].gained!.character === want.kind;
					if (madeOnce) this.hit('made one who acts only at the start, and acted');
					// The Exorcist's Demon learns it just after the Exorcist chose, wherever that was.
					const exorcist = this.start!.effects.find((x) => x.kind === 'exorcised' && x.target === want.seat)?.by;
					// The Zombuul wakes only if no one died today.
					if (want.kind === 'zombuul' && (n.dayDeaths ?? []).length) this.fail('zombuul', 'the Zombuul woke though someone died today');
					if (want.kind === 'exorcised' && exorcist != null && n.revived.includes(exorcist) && place < revivedAt) this.fail('revived-too-late', 'the Demon was told of an Exorcist who came back too late to act');
					// The Moonchild's curse is resolved whenever the Moonchild has chosen, not at a wake.
					if (want.kind === 'moonchild' || want.kind === 'told' || madeOnce || tookOnce) { /* no place on the sheet to keep */ }
					// Woken by a death that came after their place: straight away.
					else if (want.kind === 'life' && this.start!.seats.filter((x) => x.character === 'al-hadikhia').length && n.revived.length) { /* a second Al-Hadikhia, brought back by the first */ }
					else if (['sage', 'ravenkeeper', 'sweetheart', 'barber', 'apprentice', 'undertaker', 'tea', 'shears'].includes(want.kind) && place < this.sheetAt) { /* late, allowed (the Undertaker: a madness execution at night after their place) */ }
					// An evil Traveller learns the Demon first thing; a Traveller's first night (the Apprentice) comes early.
					else if (want.kind === 'traveller-info' || (want.kind === 'reveal' && want.seat !== null && !!this.start!.seats[want.seat].traveller) || (want.seat !== null && this.start!.seats[want.seat].traveller && (place < 0 || (firstOnly && teamIn(this.start!, this.start!.seats[want.seat].character) !== 'traveller')))) { /* allowed: a Traveller turned into another character by the Pit-Hag acts at its early place (a rules question, see INBOX) */ }
					else if (place < 0) this.fail('official-night-order', `${want.kind} woke on night ${n.n}, which it never does`);
					else if (place < this.sheetAt) this.fail('official-night-order', `${want.kind} woke out of the sheet's order on night ${n.n}`);
					else this.sheetAt = place;
				}
				if (!want || want.id !== e.step) this.fail('wake-in-order', `resolved ${e.step}, but next was ${want?.id}`);
				else {
					if (want.order < this.lastOrder && !(want.kind === 'reveal' && this.start!.seats[want.seat!].traveller)) this.fail('wake-in-order', `${e.step} (order ${want.order}) after a step of order ${this.lastOrder}`);
					this.lastOrder = want.order;
				}
				break;
			}
			case 'night-began': {
				this.aliveAtNightfall = new Set(a.seats.filter((x) => x.alive).map((x) => x.id));
				this.monkTonight = new Set();
				this.jugglersTonight = a.seats.filter((x) => x.alive && x.believes === 'juggler' && a.spent.includes(`${x.id}:juggle`) && !a.spent.includes(`${x.id}:juggler`) && a.effects.some((k) => k.kind === 'juggled' && k.by === x.id)).map((x) => x.id);
				this.keptAtDusk = a.seats.filter((x) => !x.alive && a.effects.some((k) => k.kind === 'keeps-ability' && k.role === 'vigormortis' && k.target === x.id))
					.map((x) => ({ seat: x.id, character: x.character }));
				this.sheetAt = -Infinity;
				this.dayOutsiderDied = (b.day?.deaths ?? []).some((d) => teamIn(b, b.seats[d].character) === 'outsider');
				const want = b.phase.kind === 'setup' ? 1 : b.phase.kind === 'day' ? b.phase.n + 1 : -1;
				if (e.n !== want) this.fail('phase-sequence', `night ${e.n} after ${JSON.stringify(b.phase)}`);
				if (a.effects.some((x) => x.kind === 'poisoned' && (x.role === 'poisoner' || x.role === 'storyteller'))) this.fail('poison-wears-off', 'poison still set at dusk');
				this.lastOrder = -Infinity;
				break;
			}
			case 'secret-set': {
				const h = b.seats[e.seat];
				if (this.due?.kind !== 'word' || this.due.seat !== e.seat || !h.alive || !(holds(h, 'mezepheles') || holds(h, 'yaggababble')) || b.secrets?.some((x) => x.seat === e.seat)) this.fail('secret', `${name(e.seat)} was given a word or phrase`);
				this.hit(`a ${holds(h, 'yaggababble') ? 'phrase' : 'word'} given`);
				break;
			}
			case 'riddle-set': {
				const h = b.seats[e.seat];
				if (!(h.believes === 'amnesiac' || holds(h, 'amnesiac') || besides(b, e.seat, 'amnesiac') || cannibalHolds(h, 'amnesiac'))) this.fail('amnesiac', `${name(e.seat)}, no Amnesiac, was given an ability`);
				this.wonUsed.delete(e.seat);
				this.hit(e.rule ? 'an Amnesiac is given an ability' : 'an Amnesiac is given one to run by hand');
				break;
			}
			case 'riddle-guessed': {
				const own = b.riddles?.find((x) => x.seat === e.by), g = (cmd as { rule?: Rule }).rule;
				if (!b.seats[e.by].alive || !own || b.phase.kind !== 'day' || b.day!.riddled?.includes(e.by)) this.fail('amnesiac', `${name(e.by)} guessed when they could not`);
				if (own?.rule && g) {
					const same = (x: Rule) => (x.how === 'character' ? `${x.when} character` : x.how === 'far' || x.how === 'way' ? `${x.when} ${x.what} ${x.how}` : x.who === 'one' ? `${x.when} one ${x.what}` : `${x.when} ${x.who} ${x.what} ${x.how}`), honest = !mustLieTo(b, e.by, 'amnesiac') && !dpAs(b, e.by, 'amnesiac') && holds(b.seats[e.by], 'amnesiac');
					if (honest && (same(own.rule) === same(g)) !== (e.heat === 'Bingo')) this.fail('amnesiac', `${name(e.by)}'s guess ${same(g)} at ${same(own.rule)} was called ${e.heat}`);
					const plain = [own.rule, g].every((x) => ['any', 'count', 'which'].includes(x.how) && x.who !== 'one');
					// (what counts: 3 for what it asks after, 1.5 if that is only another way of asking after evil; 2 for how it answers; 1 each for whom and when)
					const foe = ['evil', 'demon', 'minion'], p = (own.rule.what === g.what ? 6 : foe.includes(own.rule.what) && foe.includes(g.what) ? 3 : 0) + (own.rule.how === g.how ? 4 : 0) + (own.rule.who === g.who ? 2 : 0) + (own.rule.when === g.when ? 2 : 0), is = p === 14 ? 'Bingo' : p >= 10 ? 'Hot' : p >= 6 ? 'Warm' : 'Cold';
					if (!plain) { /* (what does not matter to it is left out: judged above) */ } else if (mustLieTo(b, e.by, 'amnesiac') ? e.heat === is : !dpAs(b, e.by, 'amnesiac') && holds(b.seats[e.by], 'amnesiac') && e.heat !== is) this.fail('amnesiac', `${name(e.by)}'s guess is ${is}, and they were told ${e.heat}`);
					this.hit(`an Amnesiac's guess: ${e.heat}`);
				}
				break;
			}
			case 'riddle-answered': {
				const own = b.riddles?.find((x) => x.seat === e.by)?.rule, so = own ? riddleSays(b, e.by, own, e.players, e.text) : null;
				if (own?.when !== 'day' || !b.seats[e.by].alive || b.day?.asked?.includes(e.by) || so === null || so !== e.truthful) this.fail('amnesiac', `${name(e.by)} was answered by day wrongly: ${e.text}`);
				if (mustLieTo(b, e.by, 'amnesiac') ? so === true : so === false && !dpAs(b, e.by, 'amnesiac') && holds(b.seats[e.by], 'amnesiac') && !b.atheist) this.fail('amnesiac', `${name(e.by)}, sober and healthy, was told something false by day`);
				this.hit('an Amnesiac uses an ability by day');
				break;
			}
			case 'wish-made': {
				const said = cmd as Extract<Command, { type: 'choose' }>, may = this.events.some((x) => x.type === 'chose' && x.role === 'wizard' && x.effective), caught = this.events.some((x) => x.type === 'effect-added' && x.effect.role === 'goon' && x.effect.target === e.by), price = said.wishPrice;
				if (this.due?.kind.replace(/^hand-/, '') !== 'wizard' || this.due.seat !== e.by) this.fail('wizard', `${name(e.by)} wished out of turn`);
				if (this.start!.spent.includes(`${e.by}:wizard`)) this.fail('wizard', `${name(e.by)} wished twice`);
				if (e.granted !== (may && said.wishGranted === true && !caught)) this.fail('wizard', `a wish was ${e.granted ? 'granted' : 'refused'} against the rules`);
				if (e.granted && (e.price !== price || (e.clue ?? '') !== (said.wishClue ?? '').trim())) this.fail('wizard', 'not the price or the clue the Storyteller named');
				if (e.granted) this.wished = { by: e.by, wish: e.wish, targets: e.targets, price };
				this.hit(e.granted ? `a wish granted: ${e.wish}, for ${price && ['none', 'life', 'sleep'].includes(price) ? price : 'their own price'}` : 'a wish with nothing to come of it');
				break;
			}
			case 'secret-said':
				if (e.by === e.whose) {
					if (!holds(b.seats[e.by], 'yaggababble') || !b.seats[e.by].alive) this.fail('yaggababble', `${name(e.by)} said a phrase that does nothing`);
					this.phrased.set(e.by, (this.phrased.get(e.by) ?? 0) + 1);
				} else {
					if (!holds(b.seats[e.whose], 'mezepheles') || this.saidIt.has(e.whose) || b.seats[e.by].alignment !== 'good') this.fail('mezepheles', `${name(e.by)} was marked as saying ${name(e.whose)}'s word`);
					this.saidIt.set(e.whose, e.by);
				}
				break;
			case 'hadikhia-chose':
				if (new Set(e.seats).size !== 3 || this.due?.kind !== 'al-hadikhia' || !(b.mastermind ? holds(b.seats[e.by], 'al-hadikhia') && e.seats.every((x) => b.seats[x].alignment === 'good') : holds(b.seats[e.by], 'al-hadikhia'))) this.fail('al-hadikhia', `${name(e.by)} chose ${e.seats.map(name).join(', ')}`);
				this.lives = { by: e.by, seats: [...e.seats], live: [] };
				break;
			case 'life-chosen':
				if (!this.lives || this.lives.seats[this.lives.live.length] !== e.seat || (cmd.type === 'choose' && e.live === !!cmd.none)) this.fail('al-hadikhia', `${name(e.seat)} was asked out of turn, or misheard`);
				this.lives?.live.push(e.live);
				break;
			case 'plague-gained': {
				const minion = teamIn(b, e.character) === 'minion', t = e.to === undefined ? null : b.seats[e.to];
				if (!minion || b.seats.some((x) => x.character === e.character) || !this.events.some((x) => (x.type === 'died') && x.seat === e.seat)) this.fail('plague-doctor', `the Storyteller gained the ${e.character}`);
				if (e.how === 'gains' && !(t && t.alive && teamIn(b, t.character) === 'minion')) this.fail('plague-doctor', `${t?.name} gained the ${e.character}, and is no living Minion`);
				this.hit(`the Plague Doctor: ${e.character}`);
				break;
			}
			case 'wraith-guessed':
				const brewed = b.seats[e.by].character === 'alchemist' && ['spy', 'widow', 'wraith'].includes(b.seats[e.by].gained?.character ?? '') ? b.seats[e.by].gained!.character : null;
				if (e.right !== (brewed ? !dp(b, e.by) && b.seats[e.target].character === brewed : working(b, e.by, 'magician') && holds(b.seats[e.target], 'wraith'))) this.fail('wraith', `the guess was called ${e.right ? 'right' : 'wrong'}`);
				this.hit(e.right ? 'the Magician finds the Wraith' : 'the Magician guesses wrong');
				break;
			case 'fear-changed':
				if (this.events.some((x) => x.type === 'chose' && x.role === 'fearmonger' && x.by === e.by && (!x.effective || this.dreads.get(e.by) === x.targets[0]))) this.fail('fearmonger', 'a choice was called new that was not');
				this.hit('the Fearmonger chooses somebody new');
				break;
			case 'vizier-known':
				if (!holds(b.seats[e.seat], 'vizier') || !b.seats[e.seat].alive || this.known.has(e.seat) || b.seats.some((x) => x.character === 'alsaahir' || x.character === 'investigator')) this.fail('vizier', `${name(e.seat)} was shown to everyone as the Vizier`);
				this.known.add(e.seat);
				break;
			case 'vizier-forced':
				if (e.done !== this.events.some((x) => x.type === 'executed' || x.type === 'storyteller-executed')) this.fail('vizier', 'said to be done, and it was not');
				if (!e.done && working(b, e.by, 'vizier') && b.day!.nominations.at(-1)!.voters.some((v) => surely(b, v, 'good') && !['zealot', 'politician'].includes(b.seats[v].character)) && b.seats[e.nominee].character !== 'magician' && !b.effects.some((x) => x.kind === 'feared' && x.target === e.nominee)) this.fail('vizier', 'a good player voted, and the Vizier was refused');
				break;
			case 'roshambo':
				if (!working(b, e.seat, 'psychopath') || !this.events.some((x) => x.type === 'executed' && x.seat === e.seat)) this.fail('psychopath', `${name(e.seat)} played for their life without being an executed Psychopath`);
				this.hit(e.lost ? 'the Psychopath loses' : 'the Psychopath wins');
				break;
			case 'boom': {
				const live = b.seats.filter((x) => x.alive).map((x) => x.id), d = live.filter((x) => teamIn(b, b.seats[x].character) === 'demon');
				if (e.survivors.length !== Math.min(3, live.length) || e.survivors.some((x) => !live.includes(x)) || (d.length && live.length > 3 && !e.survivors.some((x) => d.includes(x)))) this.fail('boomdandy', `the wrong players were left: ${e.survivors.map(name).join(', ')}`);
				this.booming = true;
				this.hit('the Boomdandy goes off');
				break;
			}
			case 'pointed':
				if (!this.start!.boom) this.fail('boomdandy', 'pointed at for nothing');
				break;
			case 'evil-guessed': {
				const as = (x: number) => (e.minions.includes(x) ? 'minion' : e.demons.includes(x) ? 'demon' : ''), t = (x: number) => { const k = teamIn(b, b.seats[x].character); return k === 'minion' || k === 'demon' ? k : ''; };
				const exact = b.seats.every((x) => as(x.id) === t(x.id)), may = b.seats.every((x) => (as(x.id) ? mayBeTeam(b, x.id, as(x.id)) : !mustBeTeam(b, x.id, 'minion') && !mustBeTeam(b, x.id, 'demon')));
				if (e.right !== (working(b, e.by, 'alsaahir') && (exact || (may && (cmd as { guessRight?: boolean }).guessRight === true)))) this.fail('alsaahir', `the guess was called ${e.right ? 'right' : 'wrong'}`);
				this.hit(e.right ? 'the Alsaahir is right' : 'the Alsaahir is wrong');
				break;
			}
			case 'banshee-woken':
				if (!this.wailing.has(e.seat)) this.fail('banshee', `${name(e.seat)} wails, and is no Banshee the Demon killed`);
				this.hit('the Banshee is killed');
				break;
			case 'pixie-gained':
				if (!holds(b.seats[e.seat], 'pixie') || dp(b, e.seat) || !this.allEvents.concat(this.events).some((x) => x.type === 'info-given' && x.role === 'pixie' && x.to === e.seat && x.info.kind === 'character' && x.info.character === e.character) || (cmd as { pixieMad?: boolean }).pixieMad !== true) this.fail('pixie', `${name(e.seat)} gained the ${e.character} for nothing`);
				this.hit('the Pixie gains an ability');
				break;
			case 'puzzle-guessed': {
				const d = b.effects.find((x) => x.role === 'puzzlemaster' && x.by === e.by), right = d?.target === e.target;
				if (right !== e.right) this.fail('puzzlemaster', `${name(e.target)} was${right ? '' : ' not'} the drunk one`);
				if (!dp(b, e.by) && (right ? !mayBeTeam(b, e.shown, 'demon') : mustBeTeam(b, e.shown, 'demon'))) this.fail('puzzlemaster', `${name(e.shown)} was named as the Demon after a ${right ? 'right' : 'wrong'} guess`);
				this.hit(right ? 'the puzzle is solved' : 'the puzzle is guessed wrong');
				break;
			}
			case 'judged':
				this.blockKnown = false; // a pardon rewrites the block and the highest vote
				break;
			case 'kill-redirected': {
				if (!night || !working(b, e.from, 'mayor')) this.fail('mayor-bounce', `a kill was redirected from ${name(e.from)}, not a working Mayor at night`);
				if (e.to === e.from) this.fail('mayor-bounce', 'the kill was sent back to the Mayor');
				if (b.seats[e.to].alive) this.redirected.push(e.to);
				this.hit('mayor bounce');
				break;
			}
			case 'day-began': {
				this.executedToday = 0;
				this.exiledToday.clear();
				this.blockSeat = null; this.blockVotes = 0; this.blockKnown = true; this.tiedToday = false;
				if (b.phase.kind !== 'night' || b.phase.n !== e.n) this.fail('phase-sequence', `day ${e.n} after ${JSON.stringify(b.phase)}`);
				const nt = b.night!;
				const guests = b.seats.filter((x) => x.character !== 'marionette' && ['minion', 'demon'].includes(teamIn(b, x.character)) && this.start!.seats[x.id].character === x.character && scriptOf(b).characters.some((c) => c.team === teamIn(b, x.character) && c.id !== 'marionette' && c.id !== 'lil-monsta' && !b.seats.some((q) => q.character === c.id)));
				if (this.hattersLost && !b.seats.some((x) => x.character === 'legion')) for (const x of guests) if (!nt.done.includes(`tea:${x.id}`) && !(nt.changed ?? []).some((c) => c.seat === x.id) && !(nt.made ?? []).some((c) => c.seat === x.id)) this.fail('hatter', `the Hatter died, and ${name(x.id)} was not offered another character`);
				if (!this.hattersLost && nt.done.some((x) => x.startsWith('tea:'))) this.fail('hatter', 'tea with no Hatter dead');
				this.hattersLost = 0;
				if (e.n === 1 && b.seats.some((x) => x.character === 'kazali') && !this.allEvents.some((x) => x.type === 'step-skipped' && x.step.startsWith('cast-')) && b.seats.filter((x) => teamIn(b, x.character) === 'minion').length < Math.min(baseComposition(b.seats.filter((x) => !x.traveller).length).minion, scriptOf(b).characters.filter((c) => c.team === 'minion').length)) this.fail('kazali', 'too few Minions by the first morning');
				// Every step tonight resolved; each player woke at most once (a new Demon is told separately).
				if (nightSteps(b).some((st) => !st.done)) this.fail('everyone-wakes', 'day began with someone still to wake');
				for (const [to] of this.owedChange) this.fail('told-of-change', `day began and ${name(to)} was never told what they now are`);
				for (const [to, partner] of this.owedTwin) this.fail('twins-told', `day began and ${name(to)} was never shown their twin ${name(partner)}`);
				const wakes = new Map<number, number>(), several = (x: number) => b.seats[x].character === 'hermit' || (!!b.gift && (givenTo(b, x, b.gift) || teamIn(b, b.seats[x].character) === 'demon'));
				for (const id of nt.done) {
					// (the Kazali: once to choose, and once with everybody's Demon, for the bluffs)
					if (id.startsWith('demon-info:') && nt.done.includes('cast-1:' + id.split(':')[1])) continue;
					if (id.startsWith(NEW_DEMON + ':') || id.startsWith('exorcised:') || id.startsWith('traveller-info:') || id.startsWith('told:') || /^(cast-[2-9]|tea|life|shears|wraith|lil-monsta|riot|leviathan|hand-[a-z-]+):/.test(id) || SLEEPS.has(id.split(':')[0])) continue;
					const seat = Number(id.split(':')[1]);
					if (Number.isInteger(seat)) wakes.set(seat, (wakes.get(seat) ?? 0) + 1);
				}
				// Brought back, or given a new character tonight (the Philosopher; the Cannibal who ate one): they may wake again as it.
				for (const [seat, n] of wakes) if (n > 1 && !nt.done.includes(`philosopher:${seat}`) && !b.seats[seat].gained && !several(seat) && !nt.revived.includes(seat) && !nt.again?.some((x) => Number(x.step.split(':')[1]) === seat) && !(nt.changed ?? []).some((c) => c.seat === seat) && !(nt.made ?? []).some((c) => c.seat === seat)) this.fail('wake-once', `${name(seat)} woke ${n} times on night ${e.n}`);
				// A kept Minion wakes each night its ability wakes it (not the Godfather's, which depends on the day; nor the Witch with three alive).
				for (const k of this.keptAtDusk) {
					if (!OTHER_SHEET.includes(k.character) || k.character === 'godfather' || k.character === 'xaan' || k.character === 'mezepheles' || k.character === 'summoner' || k.character === 'scarlet-woman' || (k.character === 'witch' && livingIds(b).length <= 3)) continue;
					if (b.seats[k.seat].character !== k.character || (['assassin', 'wizard'].includes(k.character) && b.spent.includes(`${k.seat}:${k.character}`)) || !keeps(b, k.seat) || !keeps(this.start!, k.seat)) continue;
					if (!nt.done.includes(`${k.character}:${k.seat}`)) this.fail('vigormortis', `${name(k.seat)}, a dead ${k.character} the Vigormortis kept, never woke`);
				}
				// Whoever believes they are the Juggler, juggled, and has not yet been asked how many were right, wakes tonight (a Drunk too: staying asleep gives them away).
				for (const j of this.jugglersTonight) {
					if (b.seats[j].believes === 'juggler' && b.seats[j].alive && !nt.done.includes(`juggler:${j}`)) this.fail('juggler-wakes', `${name(j)}, who thinks they are the Juggler and juggled, did not wake the night after`);
				}
				// Made tonight a character who acts only at the start: they have acted, or the last change was too late for a wake.
				for (const c of new Set((nt.changed ?? []).map((x) => x.seat))) {
					const x = b.seats[c], def = getScript(b.scriptId).characters.find((q) => q.id === x.believes);
					if (!x.alive || !def || def.firstNight === null || (def.otherNight !== null && def.id !== 'godfather') || ['evil-twin', 'marionette', 'boffin'].includes(def.id)) continue;
					if (!nt.done.includes(`${def.id === 'godfather' ? 'godfather-info' : def.id}:${c}`)) this.fail('made-learns', `${name(c)}, made a ${def.id} tonight, was not woken for it`);
				}
				for (const sage of this.sagesTonight) if (b.seats[sage].character === 'sage' && !nt.done.includes(`sage:${sage}`)) this.fail('sage', `${name(sage)}, a Sage killed by the Demon, never woke`);
				this.sagesTonight = [];
				if (e.n === 1) for (const s of b.seats) if (s.alive && !wakes.has(s.id) && !nt.done.includes(`lil-monsta:${s.id}`) && !nt.done.some((d) => d.startsWith(`told:${s.id}`))) this.fail('first-night-everyone', `${name(s.id)} never woke on the first night`);
				break;
			}
			case 'game-over': {
				if (e.reason.includes('joined') && e.reason.includes('cult')) {
					const c = a.day!.cults!.at(-1)!, led = b.day!.cults?.length ? [...a.day!.cults!].find((x) => working(b, x.by, 'cult-leader') && b.seats.every((q) => q.alignment !== 'good' || q.id === x.by || x.joined.includes(q.id))) : c;
					if (!led || !working(b, led.by, 'cult-leader') || b.seats[led.by].alignment !== e.winner || b.seats.some((q) => q.alignment === 'good' && q.id !== led.by && !led.joined.includes(q.id))) this.fail('cult-leader', 'a cult won that should not have');
					this.hit('a cult wins');
					break;
				}
				if (e.reason.includes('Fearmonger')) {
					const x = this.events.find((q) => q.type === 'executed');
					if (!x || x.type !== 'executed' || (b.seats[x.seat].alignment === 'good') === (e.winner === 'good')) this.fail('fearmonger', 'the wrong team lost');
					break;
				}
				if (e.reason.includes('Al-Hadikhia')) {
					const h = this.lives!, all = h.live.every(Boolean);
					if (!b.mastermind || h.live.length !== h.seats.length || (e.winner === 'evil') !== all) this.fail('al-hadikhia', 'the Mastermind\u2019s three were judged wrong');
					this.hit(`the Al-Hadikhia and the Mastermind: ${e.winner}`);
					break;
				}
				if (e.reason.includes('Storyteller was executed')) {
					const has = b.seats.some((x) => (x.character === 'atheist' && !!b.atheist) || (holds(x, 'atheist') && !dp(b, x.id)));
					if ((b.day?.block !== -1 && !['nominate', 'judge', 'force-execution'].includes(cmd.type)) || (e.winner === 'good') !== has) this.fail('atheist', `the Storyteller was executed ${has ? 'with' : 'without'} an Atheist and ${e.winner} won`);
					this.hit(`the Storyteller is executed: ${e.winner}`);
					break;
				}
				if (e.reason.includes('stopped the riot')) { if (cmd.type !== 'stop-riot' || (e.winner === 'good') !== (b.seats.filter((x) => x.alive && x.character === 'riot').length === 1 && !dp(b, cmd.by))) this.fail('riot', 'the Mayor stopped it, and the wrong team won'); this.hit('the Mayor stops the riot'); break; }
				if (e.reason.includes('of the Riot')) {
					const t = (cmd as { nominee?: number }).nominee!, by = (cmd as { nominator?: number }).nominator!;
					if (e.winner !== 'good' || this.start!.seats[by].character !== 'riot' || !(b.day!.riot!.guarded.includes(t) || working(this.start!, t, 'soldier'))) this.fail('riot', 'good won for a nominee who was not protected');
					this.hit('Riot nominates one who is protected');
					break;
				}
				if (e.reason.includes(', the Leviathan, had')) {
					const t = this.events.find((x) => x.type === 'executed') as { seat: number } | undefined, nom = t && b.day!.nominations.find((x) => x.nominee === t.seat && x.votes !== null)?.nominator;
					if (e.winner !== 'good' || !t || nom === undefined || nom < 0 || !working(this.start!, nom, 'leviathan') || !(b.day!.guarded?.includes(t.seat) || working(this.start!, t.seat, 'soldier'))) this.fail('leviathan', 'good won for somebody executed who was not protected, or was not the Leviathan\u2019s to nominate');
					this.hit('the Leviathan has one who is protected executed');
					break;
				}
				if (e.reason.includes('before the Leviathan')) { if (e.winner !== 'good' || cmd.type !== 'end-day' || b.day!.n !== 5 || b.day!.executed !== null || !b.seats.some((x) => x.alive && working(b, x.id, 'mayor'))) this.fail('leviathan', 'the Mayor won against the Leviathan on the wrong day'); this.hit('the Mayor outlasts the Leviathan'); break; }
				if (e.reason.includes('executed under the Leviathan') && e.reason.includes('grandchild')) { const t = this.events.find((x) => x.type === 'executed') as { seat: number } | undefined; if (e.winner !== 'evil' || !t || a.seats[t.seat].alive || !b.effects.some((x) => x.kind === 'grandchild' && x.target === t.seat)) this.fail('leviathan', 'evil won for a grandchild who is not one'); this.hit('the grandchild is executed under the Leviathan'); break; }
				if (e.reason.includes('grandchild')) { if (e.winner !== 'evil' || !b.day?.riot || !b.effects.some((x) => x.kind === 'grandchild' && x.target === (cmd as { nominee?: number }).nominee)) this.fail('riot', 'evil won for a grandchild who is not one'); this.hit('Riot kills the grandchild'); break; }
				if (e.reason.includes('Nobody good')) { if (e.winner !== 'evil' || a.seats.some((x) => x.alive && x.alignment === 'good') || !b.seats.some((x) => x.alive && x.character === 'legion')) this.fail('legion', 'evil won with somebody good alive'); this.hit('Legion: nobody good is left'); break; }
				if (e.reason.includes('Alsaahir')) { if (e.winner !== 'good' || !this.events.some((x) => x.type === 'evil-guessed' && x.right)) this.fail('alsaahir', 'a win from nowhere'); break; }
				const mastermindDay = !!b.mastermind && b.day?.n === b.mastermind.day;
				if (e.winner === 'good') {
					const executedDemon = this.deathsNow.some((x) => x.cause === 'execution' && teamIn(b, this.start!.seats[x.seat].character) === 'demon');
					const mastermindStops = executedDemon && b.seats.some((x) => x.alive && working(b, x.id, 'mastermind')); // (worked out after the death, as the engine does: a rules question when the Demon's death frees the Mastermind's disabler, see INBOX)
					const demonDead = demonsAlive(b) === 0 && !b.mastermind && !mastermindStops;
					const mayorWin = b.phase.kind === 'day' && livingForMayor(b) === 3 && b.day?.executed === null
						&& b.seats.some((x) => x.alive && x.alignment === 'good' && working(b, x.id, 'mayor'));
					const mastermindLoss = mastermindDay && ['end-day', 'nominate', 'judge', 'madness', 'force-execution'].includes(cmd.type);
					if (twinsHold(b) && !mastermindLoss) this.fail('evil-twin', 'good won while both twins live');
					// (a Goblin turned good, or a Damsel turned evil)
					const turned = (cmd.type === 'klutz' && b.seats[cmd.by].alignment === 'evil' && has_(b, cmd.by, 'klutz')) || this.events.some((x) => (x.type === 'executed' && b.day?.goblins?.includes(x.seat) && b.seats[x.seat].alignment === 'good') || (x.type === 'damsel-guessed' && x.right && b.seats[x.target].alignment === 'evil'));
					if (!demonDead && !mayorWin && !mastermindLoss && !turned && !(this.lastDeath?.cause === 'execution' && this.saintDue === 'good')) this.fail('good-wins-fairly', `good won: ${e.reason}`);
				} else {
					const badMayor = cmd.type === 'end-day' && livingForMayor(b) === 3 && b.day?.executed === null && b.seats.some((x) => x.alive && x.alignment === 'evil' && working(b, x.id, 'mayor'));
					const two = reallyLiving(b) <= 2 && !b.mastermind;
					const saint = this.lastDeath?.cause === 'execution' && holds(this.lastDeath, 'saint') && this.lastDeath.working;
					const mastermindWin = mastermindDay && ['end-day', 'nominate', 'judge', 'madness', 'force-execution'].includes(cmd.type);
					const vortoxDay = cmd.type === 'end-day' && b.day?.executed === null && vortoxOn(b);
					const klutzWin = cmd.type === 'klutz' && has_(b, cmd.by, 'klutz') && !dp(b, cmd.by) && (surely(b, cmd.target, 'evil') || (couldBe(b, cmd.target, 'evil') && cmd.klutzEvil === true));
					const twin = (cmd.type === 'end-day' || cmd.type === 'nominate' || cmd.type === 'madness' || cmd.type === 'judge' || cmd.type === 'force-execution') && this.events.some((x) => x.type === 'executed'
						&& b.effects.some((t) => goodTwin(b, t) === x.seat && working(b, t.by!, 'evil-twin')));
					const lev = !b.mastermind && b.seats.some((x) => x.character === 'leviathan') && ((cmd.type === 'end-day' && b.day!.n >= 5) || (this.events.some((x) => x.type === 'executed') && new Set([...this.goodDead, ...this.events.flatMap((x) => (x.type === 'executed' && b.seats[x.seat].alignment === 'good' ? [x.seat] : []))]).size > 1));
					const goblin = this.events.some((x) => x.type === 'executed' && b.day?.goblins?.includes(x.seat) && working(b, x.seat, 'goblin')), damsel = cmd.type === 'guess-damsel' && holds(b.seats[cmd.target], 'damsel');
					if (!two && !saint && !mastermindWin && !vortoxDay && !klutzWin && !badMayor && !twin && !lev && !goblin && !damsel && !b.seats.some((x) => x.character === 'alchemist' && x.gained?.character === 'summoner' && !b.spent.includes(`${x.id}:summoner`) && demonsAlive(b) === 0 && (!this.awaited(b) || cmd.type === 'skip'))) this.fail('evil-wins-fairly', `evil won: ${e.reason}`);
				}
				break;
			}
		}
	}

	/** Things that are always true between commands. */
	private state(s: GameState, prev: GameState) {
		for (const x of this.events) if (x.type === 'chose' && x.role === 'fearmonger') { if (x.effective && s.effects.some((q) => q.kind === 'feared' && q.by === x.by)) this.dreads.set(x.by, x.targets[0]); else this.dreads.delete(x.by); }
		if (!s.boom && !this.events.some((x) => x.type === 'pointed')) this.booming = false;
		for (const x of s.seats) {
			if (!x.character) continue;
			// (every living Demon knows a working King)
			if (x.alive && (teamIn(s, x.character) === 'demon' || s.monsta?.seat === x.id) && ['night', 'day'].includes(s.phase.kind)) for (const k of s.seats) if (k.id !== x.id && working(s, k.id, 'king') && !this.kings.has(`${x.id}:${k.id}`)) this.fail('king', `${x.name} was never told that ${k.name} is the King`);
			if (!this.turned.has(x.id) && x.alignment !== teamAlignment(charDef(getScript(s.scriptId), x.character).team)) this.fail('alignment-follows-character', `${x.name} is ${x.alignment} as ${x.character}`);
			if (x.alive && !x.ghostVote) this.fail('ghost-vote-only-dead', `${x.name} is alive with their ghost vote spent`);
			if (this.dead.has(x.id) && x.alive) this.fail('dead-stay-dead', `${x.name} came back to life`);
			if (!x.alive) this.dead.add(x.id);
			const misled = blind(s, x);
			if (x.character === 'hermit' && misled && teamIn(s, x.believes) !== (scriptOf(s).characters.some((c) => c.id === 'drunk') ? 'townsfolk' : 'demon')) this.fail('hermit', `${x.name} the Hermit believes ${x.believes}`);
			if (x.believes !== x.character && !misled) this.fail('only-the-drunk-is-misled', `${x.name} is ${x.character} but believes ${x.believes}`);
			if (x.character === 'drunk' && teamIn(s, x.believes) !== 'townsfolk') this.fail('drunk-believes-townsfolk', `${x.name} the Drunk believes ${x.believes}`);
			if (x.character === 'lunatic' && teamIn(s, x.believes) !== 'demon') this.fail('lunatic-believes-demon', `${x.name} the Lunatic believes ${x.believes}`);
			if (x.character === 'marionette' && !['townsfolk', 'outsider'].includes(teamIn(s, x.believes)) && !(teamIn(s, x.believes) === 'demon' && this.allEvents.some((e) => e.type === 'character-changed' && e.seat === x.id && e.character === 'marionette' && ['lil-monsta', 'summoner'].includes(e.by)) || this.events.some((e) => e.type === 'character-changed' && e.seat === x.id && e.character === 'marionette' && ['lil-monsta', 'summoner'].includes(e.by)))) /* (a Lunatic, with nobody else to be it) */ this.fail('marionette-believes-good', `${x.name} the Marionette believes ${x.believes}`);
		}
		// When the characters are first dealt, the Marionette sits beside the Demon (seating is s.order).
		if (!prev.seats.some((x) => x.character) && s.seats.some((x) => x.character)) {
			const m = s.seats.find((x) => x.character === 'marionette');
			// The Lord of Typhon sits in a line of evil, a Minion each side; the Kazali and the Summoner's first deal.
			const team = (x: number) => teamIn(s, s.seats[x].character), bad = s.order.filter((x) => ['minion', 'demon'].includes(team(x))), has = (c: string) => s.seats.find((x) => x.character === c);
			const lord = has('lord-of-typhon'), table = s.order.length, base = baseComposition(s.seats.filter((x) => !x.traveller).length).minion;
			const script_ = (q: GameState, t: string) => scriptOf(q).characters.filter((c) => c.team === t).length;
			if (lord) {
				const at = s.order.indexOf(lord.id), runs = s.order.filter((x, i) => bad.includes(x) && !bad.includes(s.order[(i + 1) % table])).length;
				if (runs > 1 || [1, table - 1].some((d) => team(s.order[(at + d) % table]) !== 'minion') || bad.length !== Math.min(base + 1, script_(s, 'minion')) + 1) this.fail('lord-of-typhon', `dealt ${s.order.map((x) => s.seats[x].character).join(', ')}`);
				this.hit('the Lord of Typhon is dealt');
			}
			if (has('kazali') && bad.length !== 1) this.fail('kazali', `dealt with ${bad.length - 1} Minions`);
			if ((has('summoner') || s.seats.some((x) => x.gained?.character === 'summoner')) && bad.some((x) => team(x) === 'demon')) this.fail('summoner', 'dealt with a Demon');
			const summons = has('summoner') || s.seats.some((x) => x.character === 'alchemist' && x.gained?.character === 'summoner');
			const swarms = bad.filter((x) => s.seats[x].character === 'legion').length;
			if (swarms) { if (swarms * 2 <= table || bad.length !== swarms) this.fail('legion', `${swarms} Legion of ${table}, with ${bad.length - swarms} others evil`); this.hit('Legion is dealt'); }
			else if (s.atheist) { if (bad.length) this.fail('atheist', 'an evil character with the Atheist'); this.hit('the Atheist is dealt'); }
			else if (s.monsta) { if (bad.some((x) => team(x) === 'demon') || s.seats.some((x) => x.character === 'lil-monsta')) this.fail('lil-monsta', 'somebody was dealt the Demon'); this.hit('Lil\u2019 Monsta is dealt'); }
			else if (!summons && bad.filter((x) => team(x) === 'demon').length !== 1) this.fail('one-demon', 'not dealt one Demon');
			if (m) {
				const at = s.order.indexOf(m.id), n = s.order.length;
				const sides = [s.order[(at + 1) % n], s.order[(at + n - 1) % n]];
				if (!sides.some((id) => teamIn(s, s.seats[id].character) === 'demon')) this.fail('marionette-beside-demon', `${m.name} the Marionette sits between ${sides.map((id) => s.seats[id].character).join(' and ')}`);
			}
		}
		// Every Evil Twin has a twin (while there is a good player to be one), and no one else holds a pairing.
		if (s.phase.kind === 'night' || s.phase.kind === 'day') {
			for (const x of s.seats) {
				const paired = s.effects.some((e) => e.kind === 'twin' && e.by === x.id);
				if (x.character === 'evil-twin' && !paired && s.seats.some((o) => o.id !== x.id && !o.traveller && o.alignment !== x.alignment)) this.fail('evil-twin-paired', `${x.name} is the Evil Twin with no twin`);
				if (x.character !== 'evil-twin' && !(x.character === 'alchemist' && x.gained?.character === 'evil-twin') && paired) this.fail('evil-twin-paired', `${x.name}, the ${x.character}, still has a twin`);
			}
		}
		if ((s.phase.kind === 'night' || s.phase.kind === 'day') && !s.mastermind) {
			if (demonsAlive(s) < 1 && !twinsHold(s) && !this.awaited(s)) this.fail('one-demon', 'no living Demon and the game goes on');
			if (demonsAlive(s) > 1 && !this.pitHagDemon) this.fail('one-demon', `${demonsAlive(s)} living Demons`);
			if (reallyLiving(s) < 3) this.fail('two-left-evil-wins', `${reallyLiving(s)} alive and the game goes on`);
		}
		for (const x of s.effects) {
			if (x.kind !== 'poisoned' || x.by === null || s.phase.kind === 'over') continue;
			const p = s.seats[x.by];
			if (p.lent?.character === x.role) continue;
			if (!(p.alive || p.undead || s.effects.some((k) => k.kind === 'keeps-ability' && k.target === x.by)) || !holds(p, x.role)) this.fail('poison-needs-poisoner', `poison held by ${p.name} (${p.character}, ${p.alive ? 'alive' : 'dead'})`);
		}
		for (const g of this.ghostsUsed) if (s.seats[g].ghostVote && !s.seats[g].alive) this.fail('ghost-votes-spent', `${s.seats[g].name} still has the ghost vote they used`);
		for (const g of [...this.ghostsUsed]) if (s.seats[g].alive) this.ghostsUsed.delete(g); // brought back to life: a fresh ghost vote later
		if (s.redHerring !== null && s.seats[s.redHerring].alignment !== 'good' && !this.turned.has(s.redHerring)) this.fail('red-herring-good', 'the red herring is evil');
		if (s.day) {
			const by = s.day.nominations.filter((n, i, all) => n.nominator >= 0 && !(s.day!.earlier !== undefined && i === all.length - 1)).map((n) => n.nominator), of = s.day.nominations.filter((_, i, all) => !(s.day!.earlier !== undefined && i === all.length - 1)).map((n) => n.nominee);
			if (!s.day.riot && new Set(by.filter((x) => !this.wailing.has(x))).size !== by.filter((x) => !this.wailing.has(x)).length || (!s.day.riot && new Set(of).size !== of.length)) this.fail('nominate-once', 'a repeated nominator or nominee today');
		}
		// What the phones see.
		const view = JSON.stringify(publicView(s));
		// Nothing secret: scramble every character, belief, alignment, effect, bluff and the red herring, and the room's view must not change.
		// (that votes are taken with eyes closed everyone is told: an Organ Grinder at work stays as they are)
		const grinds = (x: { character: string; gained?: { character: string } }) => x.character === 'organ-grinder' || x.gained?.character === 'organ-grinder';
		const dark = s.phase.kind === 'day' && (s.seats.some((x) => working(s, x.id, 'organ-grinder')) || s.effects.some((q) => ['drunk', 'poisoned'].includes(q.kind) && grinds(s.seats[q.target])));
		const scrambled: GameState = { ...s, seats: s.seats.map((x) => ({ ...x, ...(x.character === 'marionette' || x.character === 'drunk' ? { gained: undefined } : {}), character: x.traveller || x.character === 'leviathan' || (dark && x.character === 'boffin') || (s.seats.some((q) => q.character === 'alchemist' && q.gained?.character === 'organ-grinder') && s.seats.some((q) => ['no-dashii', 'xaan'].includes(q.character))) || (dark && (holds(x, 'organ-grinder') || x.gained?.character === 'organ-grinder' || x.lent?.character === 'organ-grinder' || s.effects.some((q) => q.by === x.id))) ? x.character : 'x', believes: x.gained?.character === 'organ-grinder' ? x.believes : 'x', alignment: x.alignment === 'good' ? 'evil' : 'good', undead: false })), effects: dark || s.seats.some((x) => holds(x, 'organ-grinder') || x.lent?.character === 'organ-grinder') ? s.effects : s.effects.filter((q) => q.kind === 'amigo'), bluffs: [], redHerring: null, spent: s.spent.filter((x) => x.endsWith(':damsel-guess')), fabled: undefined };
		if (JSON.stringify(publicView(scrambled)) !== view) this.fail('public-view-hides-secrets', 'the public view changes with the characters, alignments, effects or bluffs');
		for (const x of s.seats) {
			if (x.character && x.character !== 'leviathan' && !(x.character === 'riot' && s.day?.nominations.some((n) => n.riot)) && view.includes(`"${x.character}"`)) this.fail('public-view-hides-characters', `the public view mentions ${x.character}`);
			const card = cardFor(s, x.id);
			// (once the game is over nothing is waiting to be told)
			const knows = (s.phase.kind === 'over' ? undefined : this.owedChange.get(x.id)?.was) ?? x.believes;
			if (x.believes && card?.id !== knows) this.fail('card-shows-belief', `${x.name}'s card shows ${card?.id}, they know themself as the ${knows}`);
		}
		if (s.phase.kind === 'night' && s.night) {
			const pv = publicView(s);
			// Until dawn the room sees the circle as it was when night fell: no death, no coming back to life shows.
			for (const x of pv.seats) if (x.alive !== this.aliveAtNightfall.has(x.id)) this.fail('night-deaths-hidden', `${s.seats[x.id].name} shows ${x.alive ? 'alive' : 'dead'} before dawn, and was ${this.aliveAtNightfall.has(x.id) ? 'alive' : 'dead'} at dusk`);
		}
		if (prev.phase.kind === 'over' && JSON.stringify(prev) !== JSON.stringify(s)) this.fail('over-is-over', 'the game changed after it ended');
	}
}

// ---- playing ------------------------------------------------------------------------------

/** Freeze a state all the way down, so changing it in place throws. */
function deepFreeze<T>(o: T): T {
	if (o && typeof o === 'object' && !Object.isFrozen(o)) {
		Object.freeze(o);
		for (const v of Object.values(o as object)) deepFreeze(v);
	}
	return o;
}

/**
 * A custom script of modelled characters, picked from the seed: 8-12 Townsfolk, 2-4 Outsiders,
 * 2-5 Minions and 1-2 Demons, like the community's scripts but at random. Never too small for the
 * table: at least the setup's own counts, with three Townsfolk to spare (the setup abilities, the
 * Drunk's belief) and four Outsiders to spare (the Baron, Godfather and Fang Gu add them).
 */
export function mixScript(seed: number, players = 5, always: string[] = []): string {
	const r = rng(seed * 104729 + 7);
	const pool = (team: string) => CATALOG.filter((c) => c.team === team && isModelled(c.id)).map((c) => c.id);
	const take = (team: string, lo: number, hi: number) => {
		const ids = pool(team);
		const n = Math.min(ids.length, lo + Math.floor(r() * (hi - lo + 1)));
		for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
		ids.sort((a, b) => Number(always.includes(b)) - Number(always.includes(a)));
		return ids.slice(0, Math.max(n, ids.filter((c) => always.includes(c)).length));
	};
	const need = baseComposition(players);
	const atLeast = (team: string, lo: number, hi: number, n: number) => take(team, Math.max(lo, n), Math.max(hi, n));
	return customScriptId([...atLeast('townsfolk', 8, 12, need.townsfolk + 3), ...atLeast('outsider', 2, 4, need.outsider + 4), ...atLeast('minion', 2, 5, need.minion), ...take('demon', 1, 2)]);
}

/** Play one whole game from a seed (the script alternates with the seed unless given). */
/** `watch`: shown every accepted command, and what it did. */
export function play(seed: number, scriptArg?: string, forcedPlayers?: number, watch?: (before: GameState, cmd: Command, events: GameEvent[], after: GameState) => void): Played {
	const r = rng(seed * 7919 + 13);
	const rolled = 5 + Math.floor(r() * 11);
	const players = forcedPlayers ?? rolled;
	// (`mix:kazali,hatter`: these always on the script)
	const scriptId = scriptArg === 'mix' ? mixScript(seed, players) : scriptArg?.startsWith('mix:') ? mixScript(seed, players, scriptArg.slice(4).split(',')) : scriptArg ?? SIM_SCRIPTS[seed % SIM_SCRIPTS.length];
	const script: Script = getScript(scriptId);
	const checker = new Checker();
	const stats: Record<string, number> = {};
	const commands: Command[] = [];
	let state = deepFreeze(emptyState());
	let refusals = 0;
	const allEvents: GameEvent[] = [];
	const count = (k: string) => (stats[k] = (stats[k] ?? 0) + 1);

	const apply = (first: Command) => {
		let cmd = first;
		for (let tries = 0; tries < 4; tries++) {
			// The state is frozen: if the engine tried to change it in place, this throws.
			let res: ReturnType<typeof perform>;
			try {
				res = perform(state, cmd);
			} catch (err) {
				checker.violations.push({ rule: 'engine-is-pure', detail: `${cmd.type}: ${(err as Error).stack?.split(String.fromCharCode(10)).slice(0, 3).join(' ')}`, at: checker.accepted });
				commands.push(cmd);
				return;
			}
			if (res.ok) {
				checker.accept(state, cmd, res.events, res.state);
				watch?.(state, cmd, res.events, res.state);
				for (const e of res.events) {
					count(e.type);
					if (e.type === 'became-demon') count(`via ${e.via}`);
					if (e.type === 'kill-prevented') count(`saved: ${e.reason}`);
					if (e.type === 'died') count(`died: ${e.cause}`);
					if (e.type === 'survived-execution') count(`survived execution: ${e.reason}`);
					if (e.type === 'revived') count(`revived by the ${e.by}`);
					if (e.type === 'game-over') count(`won: ${e.winner}: ${e.reason.startsWith('The Mastermind') ? 'the Mastermind' : e.reason.startsWith('The Klutz') ? 'the Klutz' : e.reason.startsWith('The good twin') ? 'the Evil Twin' : e.reason}`);
					if (e.type === 'executed' && cmd.type === 'nominate') count('virgin executes nominator');
					if (e.type === 'effect-added' && e.effect.role === 'goon') count('the Goon catches someone');
					if (e.type === 'effect-added' && e.effect.role === 'minstrel') count('the Minstrel plays');
				}
				allEvents.push(...res.events);
				commands.push(cmd);
				state = deepFreeze(res.state);
				return;
			}
			refusals++;
			checker.refusedTell(state, cmd);
			checker.refusedVote(state, cmd);
			if (!res.decision) return;
			count(`asked: ${res.decision}`);
			cmd = answer(cmd, res.decision, state, r);
		}
	};

	apply({ type: 'create', names: NAMES.slice(0, players), scriptId });
	// Now and then the Storyteller announces Fabled that change the rules.
	const deal = randomDeal(script, players, seed);
	const fabled = ['doomsayer', 'toymaker', 'ferryman', 'storm-catcher'].filter(() => chance(0.12, r)).map((id) => (id === 'storm-catcher'
		? { id, character: pick(script.characters.filter((c) => c.team === 'townsfolk'), r).id } : { id }));
	const bluffs = fabled.some((f) => f.id === 'toymaker') && !deal.bluffs.length
		? script.characters.filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && !deal.characters.includes(c.id) && c.id !== deal.drunkBelieves).slice(0, 3).map((c) => c.id) : deal.bluffs;
	apply({ ...deal, bluffs, ...(fabled.length ? { fabled } : {}) });
	// The app's own random deal must always be one the engine takes: a game that never starts tests nothing.
	if (state.seats.some((x) => !x.character)) {
		const res = perform(state, { ...deal, bluffs, ...(fabled.length ? { fabled } : {}) });
		checker.violations.push({ rule: 'random-deal-accepted', detail: `${players} players on ${scriptId}: ${res.ok ? 'accepted only after answering' : (res as { error?: string }).error}`, at: checker.accepted });
	}
	for (const f of fabled) count(`fabled: ${f.id}`);
	apply({ type: 'begin' });
	for (let i = 0; i < MAX_COMMANDS && state.phase.kind !== 'over' && state.phase.kind !== 'setup'; i++) {
		apply(propose(state, r));
	}
	if (state.phase.kind !== 'over') count('unfinished');
	else {
		// Once it is over, nothing but notes is allowed.
		const late = perform(state, { type: 'end-day' });
		if (late.ok) checker.violations.push({ rule: 'over-is-over', detail: 'a command was accepted after the game ended', at: checker.accepted });
	}
	if (JSON.stringify(replay(allEvents)) !== JSON.stringify(state)) checker.violations.push({ rule: 'replay', detail: 'replaying the events does not rebuild the game', at: checker.accepted });
	for (const [k, v] of Object.entries(checker.cover)) stats[`cover: ${k}`] = (stats[`cover: ${k}`] ?? 0) + v;
	count(`players: ${players}`);
	count(`script: ${scriptId}`);
	return { seed, scriptId, commands, state, violations: checker.violations, refusals, stats };
}

/**
 * Replay a list of commands (skipping any now refused) and report the first violations (or, given a rule, go on past
 * other rules' violations until that one breaks, so a game that breaks two rules can be cut down for either).
 */
export function check(commands: Command[], rule?: string): Violation[] {
	const checker = new Checker();
	let state = emptyState();
	for (const cmd of commands) {
		let res: ReturnType<typeof perform>;
		try {
			res = perform(state, cmd);
		} catch (err) {
			checker.violations.push({ rule: 'engine-is-pure', detail: `${cmd.type}: ${(err as Error).message}`, at: checker.accepted });
			break;
		}
		if (res.ok) {
			checker.accept(state, cmd, res.events, res.state);
			state = res.state;
		}
		if (rule ? checker.violations.some((v) => v.rule === rule) : checker.violations.length) break;
	}
	return checker.violations;
}

/**
 * Cut a failing game down: drop commands while the same rule still breaks.
 * Commands that become illegal on the way are skipped by `check`.
 */
export function shrink(commands: Command[], rule: string): Command[] {
	let cur = [...commands];
	const fails = (cmds: Command[]) => check(cmds, rule).some((v) => v.rule === rule);
	if (!fails(cur)) return cur;
	// Everything after the failure is noise.
	for (let n = 1; n <= cur.length; n++) if (fails(cur.slice(0, n))) { cur = cur.slice(0, n); break; }
	for (let size = Math.ceil(cur.length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) {
		for (let i = 0; i + size <= cur.length;) {
			// Keep the game's creation, dealing and first night start.
			if (i < 3) { i = 3; continue; }
			const tryCmds = [...cur.slice(0, i), ...cur.slice(i + size)];
			if (fails(tryCmds)) cur = tryCmds;
			else i += size;
		}
	}
	return cur;
}
