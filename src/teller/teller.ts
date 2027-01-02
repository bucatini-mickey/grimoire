/**
 * teller.ts - a Storyteller who is nobody: it deals, answers and rules, so that everyone at the table can play.
 *
 * It never breaks a rule. What it does with the room the rules leave (which true thing to say, what to tell the drunk
 * and the poisoned, who bounces the Mayor's death, whose Townsfolk the Drunk believes they are) is its scheming, and
 * how much of that there is, is chosen. It asks the same adviser the Storyteller's own page does (core/advise.ts).
 *
 * Whoever it is, it wants one thing: a last day with three alive that either side might win. So it helps whichever is
 * behind. How devious it is says how it goes about that: a gentle one tells people plainly what it can, a devious one
 * has them doubt everything they were told, and each other.
 */
import * as G from '../core/index.ts';
import type { Candidate, CharacterId, Command, GameState, Info, Lean, Script, SeatId } from '../core/index.ts';

export type Scheme = 'gentle' | 'fair' | 'sly' | 'devious';
export const SCHEMES: Record<Scheme, { name: string; about: string }> = {
	gentle: { name: 'Gentle', about: 'Aims for a close finish, and is plain about it: true wherever it can be, and it misleads softly. Best for new players.' },
	fair: { name: 'Fair', about: 'Aims for a close finish: it helps whichever side is behind, and lies only as far as that needs.' },
	sly: { name: 'Sly', about: 'Aims for a close finish by way of doubt: what the drunk and the poisoned hear is made to be believed.' },
	devious: { name: 'Devious', about: 'Aims for a close finish with everybody confused: every trick the rules allow, and if you are drunk or poisoned you will hear exactly the wrong thing. It eases off only if good is nearly beaten.' }
};
export const SCHEME_KEYS = Object.keys(SCHEMES) as Scheme[];

/**
 * Those it cannot run yet: what they do is a person's to hear or to make up. It deals round them. (What is said by day, it
 * hears by taps: aloud.ts.)
 */
const NEEDS_EARS = new Set<string>();
/** The script as it deals it. */
export function dealable(sc: Script): Script { return { ...sc, characters: sc.characters.filter((c) => !NEEDS_EARS.has(c.id) && G.isModelled(c.id)) }; }
/** Whom one who names a character by night may name, on their own phone: those it could run for them. */
export function offered(s: GameState, kind: string): CharacterId[] {
	const all = G.getScript(s.scriptId).characters.filter((c) => c.team !== 'traveller'), good = (c: { team: string }) => c.team === 'townsfolk' || c.team === 'outsider';
	const step = s.phase.kind === 'night' ? G.nextStep(s) : null, few = G.nameable(s, kind, step?.seat ?? null);
	if (few) return few.filter((c) => G.isModelled(c) && !NEEDS_EARS.has(c) && (kind !== 'pit-hag' || c !== 'marionette'));
	if (kind === G.LUNATIC) return s.phase.kind === 'night' && G.nextStep(s)?.seat != null && s.seats[G.nextStep(s)!.seat!].believes === 'ojo' ? all.map((c) => c.id) : [];
	if (kind === 'gambler' || kind === 'courtier' || kind === 'ojo') return all.map((c) => c.id);
	if (kind === 'cerenovus') return all.filter(good).map((c) => c.id);
	// (whoever is already in play is offered too: that nothing comes of it is theirs to find out)
	if (kind === 'pit-hag') return dealable(G.getScript(s.scriptId)).characters.filter((c) => c.team !== 'traveller' && c.id !== 'marionette').map((c) => c.id);
	return kind === 'philosopher' ? dealable(G.getScript(s.scriptId)).characters.filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && !['philosopher', 'drunk', 'lunatic', 'marionette'].includes(c.id)).map((c) => c.id) : [];
}
/** Whom it leaves out of this script, if anybody. */
export const leftOut = (sc: Script) => sc.characters.filter((c) => c.team !== 'traveller' && (NEEDS_EARS.has(c.id) || !G.isModelled(c.id))).map((c) => c.name);

/** What there is to say of a script before it deals it: whom it leaves out, and what it does not offer. */
export const limits = (sc: Script): string => [leftOut(sc).length ? `It cannot run ${leftOut(sc).join(', ')} yet, so it never deals ${leftOut(sc).length === 1 ? 'that one' : 'those'}.` : '', sc.characters.some((c) => c.id === 'barber') ? 'It does not offer the Demon the Barber\u2019s swap.' : ''].filter(Boolean).join(' ');

/** Whom it borrows for a script with too few it can run, those that change a game least first. */
const STAND_INS: Record<string, CharacterId[]> = {
	demon: ['imp'],
	minion: ['poisoner', 'spy', 'scarlet-woman', 'witch', 'assassin'],
	townsfolk: ['empath', 'fortune-teller', 'undertaker', 'chef', 'dreamer', 'monk', 'washerwoman', 'ravenkeeper', 'oracle', 'investigator', 'soldier', 'clockmaker', 'steward', 'librarian'],
	outsider: ['recluse', 'butler', 'saint', 'sweetheart', 'drunk']
};
export interface Loan { /** The script it deals from: the same one, or with others sitting in. */ script: Script; lent: { out: string; in: string }[] }
const loans = new Map<string, Loan | null>();
/**
 * A script it can deal to so many: this one, if enough of its characters are ones it can run; else this one with as
 * few as will do of those it cannot swapped for others of their kind. Null only for a number no game is played with.
 */
export function onLoan(sc: Script, players: number): Loan | null {
	const key = `${sc.id}|${sc.characters.map((c) => c.id).join()}|${players}`, hit = loans.get(key);
	if (hit !== undefined) return hit;
	const make = (): Loan | null => {
		if (players < G.MIN_PLAYERS || players > G.MAX_PLAYERS) return null;
		// (asked of a few deals, that it does not turn on luck)
		const deals = (s: Script) => [1, 2, 3].every((seed) => dealFor(s, players, 'fair', seed * 977));
		if (deals(sc)) return { script: sc, lent: [] };
		const need = G.baseComposition(players), ids = sc.characters.map((c) => c.id), lent: Loan['lent'] = [], can = (id: CharacterId) => !NEEDS_EARS.has(id) && G.isModelled(id);
		const def = (id: CharacterId) => sc.characters.find((c) => c.id === id) ?? G.CATALOG.find((c) => c.id === id)!, able = (t: G.Team) => ids.filter((id) => def(id).team === t && can(id)).length;
		const borrow = (t: G.Team) => {
			const come = STAND_INS[t].find((id) => !ids.includes(id)), at = ids.findIndex((id) => def(id).team === t && !can(id));
			if (!come) return false;
			if (at >= 0) { lent.push({ out: def(ids[at]).name, in: def(come).name }); ids[at] = come; } else { lent.push({ out: '', in: def(come).name }); ids.push(come); }
			return true;
		};
		const now = () => G.getScript(G.customScriptId(ids, sc.name));
		// (two Townsfolk more than sit down, so that nobody can tell by the sheet who is in play)
		for (const [t, n] of [['demon', 1], ['minion', need.minion], ['outsider', need.outsider], ['townsfolk', need.townsfolk + 2]] as const) while (able(t) < n && borrow(t));
		for (let k = 0; k < 12; k++) { const s = now(); if (deals(s)) return { script: s, lent }; if (!borrow(k % 3 === 2 ? 'outsider' : k % 3 ? 'minion' : 'townsfolk')) borrow('townsfolk'); }
		return null;
	};
	const out = make();
	loans.set(key, out);
	return out;
}
/** Who sits in for whom, in words. */
export const lending = (l: Loan | null): string => {
	if (!l?.lent.length) return '';
	const swaps = l.lent.filter((x) => x.out).map((x) => `the ${x.in} for the ${x.out}`), more = l.lent.filter((x) => !x.out).map((x) => `the ${x.in}`);
	return `So that it can deal to this many, others sit in: ${[...swaps, ...more].join(', ')}. The script\u2019s sheet will show them.`;
};

/** What it tells the Drunk they are, the more it schemes the sooner: those who learn things, so that what they learn is wrong. */
const TELLING = ['empath', 'undertaker', 'investigator', 'washerwoman', 'oracle', 'chef', 'clockmaker', 'flowergirl', 'librarian'];

/** Those who make what others hear doubtful, or pass for what they are not. */
const MUDDLES = new Set(['drunk', 'recluse', 'spy', 'poisoner', 'scarlet-woman', 'baron', 'sweetheart', 'philosopher', 'no-dashii', 'vortox', 'widow', 'puzzlemaster', 'marionette', 'lunatic', 'pukka', 'godfather', 'evil-twin', 'witch', 'xaan', 'lleech', 'lycanthrope']);
/** How many deals it looks at, to take the most muddled of them. */
const LOOKS: Record<Scheme, number> = { gentle: 1, fair: 1, sly: 2, devious: 3 };

/** A deal it can run (null: this script has too few characters for so many without the ones it cannot). `mine`: a seat that is to be on this side. */
export function dealFor(sc: Script, players: number, scheme: Scheme, seed: number, mine?: { seat: SeatId; side: 'good' | 'evil' }): Extract<Command, { type: 'assign' }> | null {
	const from = dealable(sc), r = G.rng(seed ^ 0x5eed);
	const fits = (d: Extract<Command, { type: 'assign' }>) => d.characters.length === players && d.characters.every(Boolean);
	let best: { d: Extract<Command, { type: 'assign' }>; worth: number } | null = null, seen = 0;
	for (let k = 0; k < 60 && seen < LOOKS[scheme]; k++) {
		let d: Extract<Command, { type: 'assign' }>;
		try { d = G.randomDeal(from, players, seed + k * 101); } catch { continue; }
		if (!fits(d)) continue;
		// (nor, having asked for a side, one who would be told the other)
		if (mine && (G.teamAlignment(G.charDef(sc, d.characters[mine.seat]).team) !== mine.side || ['marionette', 'lunatic', ...(G.misleads(sc.id, 'hermit') ? ['hermit'] : [])].includes(d.characters[mine.seat]))) continue;
		// (nor is anyone wrongly told they are the Philosopher: that their choice did nothing would give it away)
		if (d.drunkBelieves === 'philosopher' || d.marionetteBelieves === 'philosopher' || d.hermitBelieves === 'philosopher') continue;
		// (a big table can leave too few to bluff: those it does not deal are bluffs as good as any)
		if (d.bluffs.length < 3 && (G.evilLearnEachOther(players) || d.characters.includes('snitch') || (d.characters.includes('hermit') && sc.characters.some((c) => c.id === 'snitch')) || d.characters.includes('summoner'))) d = { ...d, bluffs: [...d.bluffs, ...sc.characters.filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && c.id !== 'drunk' && !d.characters.includes(c.id) && !d.bluffs.includes(c.id) && c.id !== d.drunkBelieves && c.id !== d.marionetteBelieves).map((c) => c.id)].slice(0, 3) };
		// (a kind one leaves the Drunk out as often as not)
		if (scheme === 'gentle' && d.characters.includes('drunk') && r() < 0.6 && k < 40) continue;
		if (d.drunkBelieves && d.drunkBelieves !== 'fortune-teller' && (scheme === 'sly' || scheme === 'devious')) {
			const spare = TELLING.filter((c) => from.characters.some((x) => x.id === c) && !d.characters.includes(c) && !d.bluffs.includes(c) && c !== d.marionetteBelieves && c !== d.hermitBelieves);
			if (spare.length) d = { ...d, drunkBelieves: spare[Math.floor(r() * Math.min(spare.length, scheme === 'devious' ? 3 : 6))] };
		}
		const made = G.performAll(G.emptyState(), [{ type: 'create', names: Array.from({ length: players }, (_, i) => 'P' + i), scriptId: sc.id }, d, { type: 'begin' }]);
		if (!made.ok) continue;
		seen++;
		const worth = d.characters.filter((c) => MUDDLES.has(c)).length;
		if (!best || worth > best.worth) best = { d, worth };
	}
	return best?.d ?? null;
}

/** How comfortable good is: the wrong executions it can still afford, less what evil has left. Below nothing, evil is ahead. */
export function comfort(s: GameState): number {
	if (s.phase.kind === 'over') return s.phase.winner === 'good' ? 20 : -20;
	const live = s.seats.filter((x) => x.alive && !x.traveller), evil = live.filter((x) => x.alignment === 'evil').length;
	// (nobody dies by night of a Leviathan: it is the days that run out, and the one mistake)
	if (s.seats.some((x) => x.alive && x.character === 'leviathan')) return 0.9 - (s.goodExecuted?.length ?? 0) - 0.3 * ((s.day?.n ?? s.night?.n ?? 1) - 1);
	return (live.length - 3) / 2 - evil * 0.85 + 0.15 * s.seats.filter((x) => !x.alive && x.alignment === 'evil').length;
}

/**
 * Whom it would help just now: whoever is behind. Below the first mark good is; above the second, evil. (Found by
 * playing many games of each: good, who are many and talk, start ahead, and evil needs the more help of the two.)
 */
const MARKS: Record<Scheme, [number, number]> = { gentle: [-0.7, 0.1], fair: [-0.8, -0.2], sly: [-1, -0.4], devious: [-1.1, -0.6] };
export function leaning(s: GameState, scheme: Scheme): Lean {
	const c = comfort(s), [low, high] = MARKS[scheme];
	return c < low ? 'good' : c > high ? 'evil' : 'neutral';
}

const ORDER: Record<Lean, Lean[]> = { good: ['good', 'neutral', 'evil'], neutral: ['neutral', 'good', 'evil'], evil: ['evil', 'neutral', 'good'] };

/** What it tells a player, of all that may be said. `before`: what they have been told already. */
/** The Atheist's game, as it is made to look to one player: a Demon and Minions among the others, the same from night to night while they live. */
function guise(s: GameState, to: SeatId): GameState {
	const sc = G.getScript(s.scriptId), at = s.order.map((_, i, o) => o[(i * 7 + 3 * s.seats.length + s.seats[0].name.length) % o.length]).filter((x, i, a) => a.indexOf(x) === i), all = [...at, ...s.order.filter((x) => !at.includes(x))].filter((x) => x !== to && !s.seats[x].traveller);
	const minions = G.charactersOfTeam(sc, 'minion').map((c) => c.id).filter((c) => !['marionette', 'summoner', 'legion'].includes(c)).slice(0, G.baseComposition(s.seats.length).minion), from = [...all.filter((x) => s.seats[x].alive), ...all.filter((x) => !s.seats[x].alive)];
	const as = new Map<SeatId, CharacterId>([[from[0], G.pretendDemon(sc)], ...minions.flatMap((c, i): [SeatId, CharacterId][] => (from[i + 1] === undefined ? [] : [[from[i + 1], c]]))]);
	const { atheist: _, ...rest } = s;
	return { ...rest, seats: s.seats.map((x) => (as.has(x.id) ? { ...x, character: as.get(x.id)!, believes: as.get(x.id)!, alignment: 'evil' as const, gained: undefined, eaten: undefined } : x)) };
}
export function answer(s: GameState, role: string, to: SeatId, chosen: SeatId[], before: Info[], scheme: Scheme, r: () => number): Info | null {
	// (but for what makes them good or evil themselves: nobody is)
	if (s.atheist && role !== 'cult-leader') s = guise(s, to);
	// (who is winning, it knows best; and tells one who is drunk or poisoned what will mislead them)
	if (role === 'general') {
		const c = comfort(s), [low, high] = MARKS[scheme], so = c < low ? 'evil' : c > high ? 'good' : 'neither', wrong = so === 'evil' ? 'good' : so === 'good' ? 'evil' : r() < 0.5 ? 'good' : 'evil';
		const free = G.offFor(s, to, role) || !G.hasAbility(s, to, role);
		return { kind: 'winning', side: free && r() > { gentle: 0.55, fair: 0.25, sly: 0.12, devious: 0 }[scheme] ? wrong : so };
	}
	const a = G.advise(s, role, to, chosen, { before });
	if (a.only) return a.only.info;
	const lean = leaning(s, scheme), all = ORDER[lean].flatMap((l) => a.by[l]);
	if (!all.length) return null;
	let from: Candidate[] = all;
	// Free to say anything (they are drunk or poisoned): a kind one often says what is true all the same; the others seldom.
	if (a.must === 'any') { const honest = r() < { gentle: 0.55, fair: 0.25, sly: 0.12, devious: 0 }[scheme], same = all.filter((c) => c.truthful === honest); if (same.length) from = same; }
	// What is true only because somebody passes for something else is a trick, and a kind one does not play it.
	if (scheme === 'gentle') { const plain = from.filter((c) => !/^True if/.test(c.why)); if (plain.length) from = plain; }
	const first = from.filter((c) => c.lean === from[0].lean);
	return first[Math.floor(r() * Math.min(first.length, scheme === 'devious' ? 2 : 4))].info;
}

/** Up to five of these, from all over the list, those that do nothing for somebody new left to last. */
const few = (all: CharacterId[]): CharacterId[] => { const good = all.filter((c) => !['huntsman', 'choirboy', 'king', 'damsel', 'snitch', 'village-idiot', 'bounty-hunter', 'baron', 'marionette', 'mastermind'].includes(c)), from = good.length ? good : all, step = Math.max(1, Math.floor(from.length / 5)); return from.filter((_, i) => i % step === 0).slice(0, 5); };
/** The answers a question of the engine's may have. */
function options(s: GameState, key: string): unknown[] {
	const seats = s.seats.map((x) => x.id), chars = G.getScript(s.scriptId).characters.map((c) => c.id);
	switch (key) {
		// (refused only now and then: a wish is there to be granted. What it costs, and whether it leaves a clue, is where the balance is kept)
		case 'wishGranted': return [true];
		case 'wishPrice': return ['none', 'life', 'sleep'];
		case 'mayorRedirect': case 'regurgitate': return [null, ...seats];
		case 'newDemon': case 'drunk': case 'poisonNeighbour': case 'evilTwin': case 'redHerring': case 'newFarmer': case 'watchedAs': case 'widowTold': case 'fauxPaw': case 'evilTownsfolk': case 'puzzled': case 'drunkIdiot': case 'puzzleShown': return seats;
// (the Demon and two more: a dozen of the ways, spread about the table, or it would think for minutes)
		case 'boomSurvivors': {
			const live = s.order.filter((x) => s.seats[x].alive), demon = live.find((x) => G.teamOf(s, s.seats[x].character) === 'demon') ?? live[0], rest = live.filter((x) => x !== demon), all: SeatId[][] = [];
			for (let gap = 1; gap < rest.length && all.length < 12; gap++) for (let a = 0; a + gap < rest.length && all.length < 12; a += 1 + (rest.length > 6 ? 1 : 0)) all.push([demon, rest[a], rest[a + gap]]);
			return all;
		}
		// (what falls to the Storyteller of the Ojo's kills falls on somebody good)
		case 'ojoDies': { const good = seats.filter((x) => s.seats[x].alive && s.seats[x].alignment === 'good'); return good.length ? [...good, ...seats.filter((x) => s.seats[x].character !== '' && s.seats[x].alignment === 'evil' && s.seats.filter((q) => q.character === s.seats[x].character).length > 1)] : seats; }
		case 'newTownsfolk': return G.townsfolkOut(s);
		// (each ability once or twice, with whoever might have it: a handful in all)
		case 'plague': return G.plagueOptions(s).flatMap((character): unknown[] => {
			const to = G.plagueSeats(s, character);
			if (character === 'baron') { const out = G.charactersOfTeam(G.getScript(s.scriptId), 'outsider').map((c) => c.id).filter((c) => !['drunk', 'lunatic', 'plague-doctor'].includes(c) && !s.seats.some((x) => x.character === c)), town = s.seats.filter((x) => x.alive && x.alignment === 'good' && G.teamOf(s, x.character) === 'townsfolk'), n = Math.min(2, out.length, town.length); return [{ character, outsiders: town.slice(-n || town.length).map((x, i) => ({ seat: x.id, character: out[i] })) }, { character, outsiders: [] }]; }
			if (!to) return [{ character }];
			if (character === 'evil-twin') return to.slice(0, 2).flatMap((x) => G.twinOptions(s, x).slice(0, 1).map((twin) => ({ character, to: x, twin })));
			return to.slice(0, 2).map((x) => ({ character, to: x }));
		});
		case 'summonWho': case 'puppet': return seats;
		case 'typhonMinion': return G.charactersOfTeam(G.getScript(s.scriptId), 'minion').map((c) => c.id).filter((c) => !s.seats.some((x) => x.character === c));
		// (what the Alchemist has, or the Boffin gives: a few, those that do something)
		case 'brew': return few(G.brewable(s.scriptId, s.seats.flatMap((x) => (x.character === 'alchemist' ? [] : [x.character]))));
		case 'gift': return few(G.giftable(s.scriptId, s.seats.map((x) => x.character)));
		case 'exorcised': return ['acts', 'idle'];
		case 'barista': return ['sober', 'twice'];
		case 'harlot': return ['refused', 'shown', 'both-die'];
		case 'tokenShows': return ['good', 'evil'];
		case 'scapegoat': case 'executionSurvives': case 'teaLady': case 'moonchildGood': case 'klutzEvil': case 'gamblerRight': case 'nomineeIsDemon': case 'ogreEvil': case 'lycanGood': case 'pixieMad': case 'politicianBlame': case 'legionFails': case 'guessRight': case 'goodVoted': case 'nominatorIsTownsfolk': case 'targetIsDemon': return [true, false];
		default: return [true, false, null, ...seats];
	}
}
/** A command with every question it raises answered: the same command, or null if it cannot be carried out at all. */
export function rule(s: GameState, cmd: Command, scheme: Scheme, r: () => number, deep = 0, asked = ''): Command | null {
	const x = G.perform(s, cmd);
	if (x.ok) return cmd;
	// (asked the very same again: that was no answer to it)
	if (!x.decision || deep > 4 || x.decision === asked) return null;
	// Whose twin a new Evil Twin is: any good player.
	if (x.decision.startsWith('newTwin:')) { const from = G.twinOptions(s, Number(x.decision.split(':')[1])); return from.length ? rule(s, { ...cmd, evilTwin: from[Math.floor(r() * from.length)] } as Command, scheme, r, deep + 1, x.decision) : null; }
	// Who the Drunk, the Lunatic or the Marionette takes themself for: somebody nobody is, if there is one.
	if (x.decision.startsWith('believes:')) {
		const [, seat, character] = x.decision.split(':'), all = G.beliefOptions(s, Number(seat), character), free = all.filter((c) => !s.seats.some((q) => q.character === c || q.believes === c)), from = free.length ? free : all, c = from[Math.floor(r() * from.length)];
		return rule(s, (cmd.type === 'adjust' ? { ...cmd, believes: c } : { ...cmd, beliefs: { ...(cmd as { beliefs?: object }).beliefs, [Number(seat)]: c } }) as Command, scheme, r, deep + 1, x.decision);
	}
	// (rock-paper-scissors is luck, whoever is behind)
	// (which Minion is which: any way round will do)
	if (x.decision === 'engineered' && cmd.type === 'choose') {
		const list = G.several(cmd.character), go = s.seats.filter((q) => G.teamOf(s, q.character) === 'minion' && !list.includes(q.character)), come = list.filter((c) => !s.seats.some((q) => q.character === c));
		for (let i = come.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [come[i], come[k]] = [come[k], come[i]]; }
		return rule(s, { ...cmd, engineered: Object.fromEntries(go.map((q, i) => [q.id, come[i]])) }, scheme, r, deep + 1, x.decision);
	}
	if (x.decision === 'wishClue') return rule(s, { ...cmd, wishClue: r() < { gentle: 1, fair: 0.9, sly: 0.7, devious: 0.5 }[scheme] ? G.wishOf((cmd as { character?: string }).character?.split(':')[0])?.clue ?? '' : '' } as Command, scheme, r, deep + 1, x.decision);
	if (x.decision === 'psychoLoses') return rule(s, { ...cmd, psychoLoses: r() < 0.5 }, scheme, r, deep + 1, x.decision);
	const ways: { cmd: Command; worth: number }[] = [];
	for (const v of options(s, x.decision)) {
		// (twice is worth nothing to somebody whose second time would be the same as the first)
		if (v === 'twice' && x.decision === 'barista' && cmd.type === 'choose') { const who = s.seats[cmd.target ?? cmd.targets?.[0] ?? 0].character; if (!G.TWICE_A_NIGHT.has(who) && !G.TWICE_A_GAME.has(who)) continue; }
		const done = rule(s, { ...cmd, [x.decision]: v } as Command, scheme, r, deep + 1, x.decision);
		if (!done) continue;
		const y = G.perform(s, done);
		// (the Mayor's death never ends the game by bouncing: nobody would forgive that)
		if (y.ok && x.decision === 'mayorRedirect' && v !== null && y.state.phase.kind === 'over') continue;
		if (y.ok) ways.push({ cmd: done, worth: comfort(y.state) + r() * 0.05 });
	}
	if (!ways.length) return null;
	ways.sort((a, b) => a.worth - b.worth);
	const lean = leaning(s, scheme);
	return ways[lean === 'evil' ? 0 : lean === 'good' ? ways.length - 1 : Math.floor(r() * ways.length)].cmd;
}

/** A Cannibal who ate somebody evil is poisoned, and must not know it: it chooses the good ability they seem to have. */
export function feed(s: GameState, scheme: Scheme, r: () => number): Command | null {
	const c = s.phase.kind === 'night' ? s.seats.find((x) => x.character === 'cannibal' && x.alive && x.eaten?.evil && x.eaten.told === undefined) : undefined;
	if (!c) return null;
	const town = G.getScript(s.scriptId).characters.filter((x) => x.team === 'townsfolk' && x.otherNight !== null), held = new Set(s.seats.filter((x) => x.alignment === 'good').map((x) => x.character));
	// (one that teaches something, and that nobody has: a gentle one leaves them to wonder)
	const from = town.filter((x) => TELLING.concat('fortune-teller', 'dreamer').includes(x.id)), free = from.filter((x) => !held.has(x.id) && x.id !== 'fortune-teller'), some = free.length ? free : from;
	return { type: 'cannibal-tell', seat: c.id, character: some.length && !(scheme === 'gentle' && r() < 0.5) ? some[Math.floor(r() * some.length)].id : null };
}

/** What it does with a night step: settles it alone, or wakes the player (for a choice; or to tell them; or only to be seen). */
export type Turn = { do: 'act'; cmd: Command } | { do: 'wake'; seat: SeatId; info: Info | null };
/** `heard`: what the player did on their pages: the players they picked, or closed them (`null`); undefined, not woken yet. `character`: one they named. `asleep`: theirs is settled without waking them. */
export function turn(s: GameState, heard: SeatId[] | null | undefined, before: Info[], scheme: Scheme, r: () => number, need: (kind: string, seat: SeatId) => number, character?: CharacterId): Turn {
	const fed = feed(s, scheme, r);
	if (fed) return { do: 'act', cmd: fed };
	const step = G.nextStep(s), out = (cmd: Command | null): Turn => ({ do: 'act', cmd: cmd ?? { type: 'skip', reason: 'The bot had nothing to do here' } });
	if (!step) return { do: 'act', cmd: { type: 'end-night' } };
	const action = G.stepAction(step.kind), seat = step.seat;
	// (an Amnesiac with no ability yet: one that it can work the answers out for)
	if (step.kind === 'amnesiac-hand' && !G.riddleOf(s, seat!)) { const a = G.READY_RULES.filter((x) => x.rule), one = a[Math.floor(r() * a.length)]; return out({ type: 'amnesiac-set', seat: seat!, name: one.name, text: G.sayRule(one.rule!), rule: one.rule }); }
	if (seat === null || (!G.wakesPlayer(step.kind) && action === 'acknowledge')) return out(rule(s, { type: 'acknowledge' }, scheme, r));
	const wakes = G.wakesPlayer(step.kind);
	// The Storyteller's own: a dead Plague Doctor's Minion ability, and how many the Yaggababble's phrase kills.
	if (action === 'choose' && (step.kind.startsWith(G.HAND) || ['yaggababble', 'legion', 'atheist', 'monsta-kill'].includes(step.kind))) return out(byOwnHand(s, step.kind, seat, scheme, r));
	if (wakes && heard === undefined) {
		if (action === 'tell' && !need(step.kind, seat)) { const info = answer(s, step.kind, seat, [], before, scheme, r); return info ? { do: 'wake', seat, info } : out(null); }
		return { do: 'wake', seat, info: null };
	}
	if (action === 'acknowledge') return out(rule(s, { type: 'acknowledge' }, scheme, r));
	if (action === 'choose') {
		if (character) { const c = rule(s, { type: 'choose', targets: heard ?? [], character }, scheme, r); if (c) return out(c); }
		if (heard?.length) { const c = rule(s, { type: 'choose', targets: heard }, scheme, r); if (c) return out(c); }
		return out(rule(s, { type: 'choose', none: true }, scheme, r) ?? (wakes ? null : settle(s, scheme, r)));
	}
	// (they have chosen, and are to be told)
	const info = answer(s, step.kind, seat, heard ?? [], before, scheme, r);
	return info ? { do: 'wake', seat, info } : out(null);
}
/** A choice that is the Storyteller's own (whom a Demon made tonight kills, say). */
function settle(s: GameState, scheme: Scheme, r: () => number): Command | null {
	const ways = s.seats.map((x) => rule(s, { type: 'choose', target: x.id }, scheme, r)).filter((c): c is Command => !!c);
	// (whoever dies by it, the game does not end by the Storyteller's own hand; and it helps whoever is behind)
	const went = ways.map((cmd) => { const y = G.perform(s, cmd); return { cmd, over: y.ok && y.state.phase.kind === 'over', worth: y.ok ? comfort(y.state) : 0 }; }), open = went.filter((x) => !x.over), from = open.length ? open : went, lean = leaning(s, scheme);
	if (!from.length) return null;
	const best = lean === 'good' ? Math.max(...from.map((x) => x.worth)) : lean === 'evil' ? Math.min(...from.map((x) => x.worth)) : null, some = best === null ? from : from.filter((x) => Math.abs(x.worth - best) < 0.01);
	return some[Math.floor(r() * some.length)].cmd;
}
/** The choice is the Storyteller's, of an ability that takes more than a player: a few ways are weighed, for whoever is behind. */
function byOwnHand(s: GameState, kind: string, seat: SeatId, scheme: Scheme, r: () => number): Command | null {
	const spec = G.pickSpec(s, kind, seat), lean = leaning(s, scheme), own = G.byHand(kind), chars = G.getScript(s.scriptId).characters, one = <T>(a: T[]): T => a[Math.floor(r() * a.length)];
	const none: Command = { type: 'choose', none: true };
	// (who minds Lil' Monsta, with the Magician about: any of them)
	if (own === 'lil-monsta') return spec.only?.length ? { type: 'choose', targets: [one([...spec.only])] } : null;
	// (the third night's Demon, for a Summoner who has lost the ability: always, and on the third night)
	if (own === 'summoner' && spec.noneAllowed) return none;
	// (a Minion's wish that has come to the Storyteller: once a game, when evil could do with it)
	if (own === 'wizard') {
		if (lean === 'good' || s.night!.n < 2) return none;
		const w = one([...G.WISHES]), live = s.seats.filter((x) => x.alive && x.alignment === 'good');
		return (w.needs && !live.length ? null : rule(s, { type: 'choose', character: w.id, targets: w.needs ? [one(live).id] : [] }, scheme, r)) ?? none;
	}
	if (spec.onlySelf) return r() < (lean === 'good' ? 0.6 : 0.3) ? { type: 'choose', targets: [seat] } : none;
	// (their phrase, said once and more: the Demon's kill for the night, and seldom all of it)
	const most = spec.upTo ? Math.min(spec.count, lean === 'evil' ? 3 : lean === 'neutral' || own === 'legion' ? 1 : r() < 0.6 ? 1 : 0) : spec.count;
	if (!most && spec.count) return none;
	const from = s.seats.filter((x) => (!spec.alive || x.alive) && (spec.upTo || own === 'assassin' || own === 'godfather' ? x.alive && (x.alignment === 'good' || (own === 'legion' && lean === 'good')) : x.alive) && !(spec.notLast && s.effects.some((e) => e.kind === 'chose-last' && e.by === seat && e.target === x.id))).map((x) => x.id);
	const named = own === 'cerenovus' ? chars.filter((c) => c.team === 'townsfolk' || c.team === 'outsider') : own === 'summoner' ? chars.filter((c) => G.nameable(s, kind, seat)!.includes(c.id) && G.isModelled(c.id)) : own === 'pit-hag' ? dealable(G.getScript(s.scriptId)).characters.filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && !G.isMisled(c.id) && !s.seats.some((x) => x.character === c.id)) : [];
	const ways: { cmd: Command; worth: number; over: boolean }[] = [];
	for (let k = 0; k < 8; k++) {
		const pool = [...from], targets: SeatId[] = [], n = spec.upTo ? 1 + Math.floor(r() * most) : most;
		while (targets.length < n && pool.length) targets.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
		if (targets.length < n || (spec.character && !named.length)) break;
		const cmd = rule(s, { type: 'choose', targets, ...(spec.character ? { character: one(named).id } : {}) }, scheme, r), y = cmd && G.perform(s, cmd);
		if (cmd && y?.ok) ways.push({ cmd, worth: comfort(y.state), over: y.state.phase.kind === 'over' });
	}
	const open = ways.filter((x) => !x.over).sort((a, b) => a.worth - b.worth);
	// (once a game: not before it is wanted)
	if (own === 'assassin' && lean !== 'evil') return none;
	// (a death that ends the game is not the Storyteller's to deal: but a table that can only go round and round is put out of it)
	if (!open.length && ['legion', 'atheist', 'monsta-kill'].includes(own) && !s.night?.dayDeaths?.length && s.seats.filter((x) => x.alive).length <= 4) { const any = s.seats.filter((x) => x.alive).map((x) => rule(s, { type: 'choose', targets: [x.id] }, scheme, r)).filter((c): c is Command => { const y = c && G.perform(s, c); return !!y && y.ok && y.state.seats.some((x) => !x.alive && s.seats[x.id].alive); }); if (any.length) return one(any); }
	if (!open.length) return spec.noneAllowed ? none : ways[0]?.cmd ?? null;
	return (lean === 'evil' ? open[0] : lean === 'good' ? open[open.length - 1] : one(open)).cmd;
}
/** Telling them, once they have seen it. */
export function tell(s: GameState, info: Info, scheme: Scheme = 'fair'): Command {
	const c: Command = { type: 'tell', info }, x = G.perform(s, c);
	if (x.ok) return c;
	// (somebody dies of what they were told, and that raises a question: the Acrobat, whose choice the Goon has just made drunk)
	if (x.decision && x.decision !== 'redHerring') return rule(s, c, scheme, () => 0.5) ?? { ...c, override: true };
	if (x.decision !== 'redHerring') return { ...c, override: true };
	// (a Philosopher who took the Fortune Teller's place: somebody good is their red herring from now on, whoever fits what they are told)
	const good = s.seats.filter((q) => q.alignment === 'good').map((q) => q.id), from = good.length ? (s.seats.length * 7 + (s.night?.n ?? 0) * 3) % good.length : 0;
	const turned = [...good.slice(from), ...good.slice(0, from)], fit = turned.find((id) => G.perform(s, { ...c, redHerring: id }).ok);
	return { ...c, redHerring: fit ?? turned[0], ...(fit === undefined ? { override: true } : {}) };
}
export type { CharacterId };
