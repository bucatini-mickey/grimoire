/**
 * teller.ts - a Storyteller who is nobody: it deals, answers and rules, so that everyone at the table can play.
 *
 * It never breaks a rule. What it does with the room the rules leave (which true thing to say, what to tell the drunk
 * and the poisoned, who bounces the Mayor's death, whose Townsfolk the Drunk believes they are) is its scheming, and
 * how much of that there is, is chosen. It asks the same adviser the Storyteller's own page does (core/advise.ts).
 */
import * as G from '../core/index.ts';
import type { Candidate, CharacterId, Command, GameState, Info, Lean, Script, SeatId } from '../core/index.ts';

export type Scheme = 'gentle' | 'fair' | 'sly' | 'devious';
export const SCHEMES: Record<Scheme, { name: string; about: string }> = {
	gentle: { name: 'Gentle', about: 'Tells the plainest truth it can and helps the good players along. When it has to mislead, it does so softly. Best for new players.' },
	fair: { name: 'Fair', about: 'Keeps it close: it helps whichever side is behind, as a good Storyteller would.' },
	sly: { name: 'Sly', about: 'Leans towards evil while good can bear it. Its lies are made to be believed.' },
	devious: { name: 'Devious', about: 'Every ruling it is free to make goes against good. If you are drunk or poisoned, you will hear exactly the wrong thing.' }
};
export const SCHEME_KEYS = Object.keys(SCHEMES) as Scheme[];

/**
 * Those it cannot run: they talk to the Storyteller in words, name a character aloud at night, or do something in the
 * middle of the day that only a person can hear. It deals round them.
 */
const NEEDS_EARS = new Set(['savant', 'artist', 'fisherman', 'amnesiac', 'juggler', 'gossip', 'moonchild', 'klutz', 'mutant', 'cerenovus', 'philosopher', 'courtier', 'pit-hag', 'gambler', 'cannibal', 'harpy', 'wizard', 'alsaahir', 'general', 'psychopath', 'goblin', 'golem', 'damsel', 'princess', 'nightwatchman', 'huntsman']);
/** The script as it deals it. */
export function dealable(sc: Script): Script { return { ...sc, characters: sc.characters.filter((c) => !NEEDS_EARS.has(c.id) && G.isModelled(c.id)) }; }
/** Whom it leaves out of this script, if anybody. */
export const leftOut = (sc: Script) => sc.characters.filter((c) => c.team !== 'traveller' && (NEEDS_EARS.has(c.id) || !G.isModelled(c.id))).map((c) => c.name);

/** What there is to say of a script before it deals it: whom it leaves out, and what it does not offer. */
export const limits = (sc: Script): string => [leftOut(sc).length ? `It never deals ${leftOut(sc).join(', ')}: they need a Storyteller to talk to.` : '', sc.characters.some((c) => c.id === 'barber') ? 'It does not offer the Demon the Barber\u2019s swap.' : ''].filter(Boolean).join(' ');

/** What it tells the Drunk they are, the more it schemes the sooner: those who learn things, so that what they learn is wrong. */
const TELLING = ['empath', 'undertaker', 'investigator', 'washerwoman', 'oracle', 'chef', 'clockmaker', 'flowergirl', 'librarian'];

/** A deal it can run (null: this script has too few characters for so many without the ones it cannot). */
export function dealFor(sc: Script, players: number, scheme: Scheme, seed: number): Extract<Command, { type: 'assign' }> | null {
	const from = dealable(sc), r = G.rng(seed ^ 0x5eed);
	const fits = (d: Extract<Command, { type: 'assign' }>) => d.characters.length === players && d.characters.every(Boolean);
	for (let k = 0; k < 60; k++) {
		let d: Extract<Command, { type: 'assign' }>;
		try { d = G.randomDeal(from, players, seed + k * 101); } catch { continue; }
		if (!fits(d)) continue;
		// (a big table can leave too few to bluff: those it does not deal are bluffs as good as any)
		if (d.bluffs.length < 3) d = { ...d, bluffs: [...d.bluffs, ...sc.characters.filter((c) => (c.team === 'townsfolk' || c.team === 'outsider') && c.id !== 'drunk' && !d.characters.includes(c.id) && !d.bluffs.includes(c.id) && c.id !== d.drunkBelieves && c.id !== d.marionetteBelieves).map((c) => c.id)].slice(0, 3) };
		// (a kind one leaves the Drunk out as often as not)
		if (scheme === 'gentle' && d.characters.includes('drunk') && r() < 0.6 && k < 40) continue;
		if (d.drunkBelieves && d.drunkBelieves !== 'fortune-teller' && (scheme === 'sly' || scheme === 'devious')) {
			const spare = TELLING.filter((c) => from.characters.some((x) => x.id === c) && !d.characters.includes(c) && !d.bluffs.includes(c) && c !== d.marionetteBelieves);
			if (spare.length) d = { ...d, drunkBelieves: spare[Math.floor(r() * Math.min(spare.length, scheme === 'devious' ? 3 : 6))] };
		}
		const made = G.performAll(G.emptyState(), [{ type: 'create', names: Array.from({ length: players }, (_, i) => 'P' + i), scriptId: sc.id }, d, { type: 'begin' }]);
		if (made.ok) return d;
	}
	return null;
}

/** How comfortable good is: the wrong executions it can still afford, less what evil has left. Below nothing, evil is ahead. */
export function comfort(s: GameState): number {
	if (s.phase.kind === 'over') return s.phase.winner === 'good' ? 20 : -20;
	const live = s.seats.filter((x) => x.alive && !x.traveller), evil = live.filter((x) => x.alignment === 'evil').length;
	return (live.length - 3) / 2 - evil * 0.85 + 0.15 * s.seats.filter((x) => !x.alive && x.alignment === 'evil').length;
}

/** Whom it would help just now. */
export function leaning(s: GameState, scheme: Scheme, r: () => number): Lean {
	const c = comfort(s);
	if (scheme === 'gentle') return c < 0.8 || r() < 0.5 ? 'good' : 'neutral';
	if (scheme === 'fair') return c > 1.1 ? 'evil' : c < 0.1 ? 'good' : 'neutral';
	if (scheme === 'sly') return c < -1.2 ? 'neutral' : r() < 0.75 ? 'evil' : 'neutral';
	return 'evil';
}

const ORDER: Record<Lean, Lean[]> = { good: ['good', 'neutral', 'evil'], neutral: ['neutral', 'good', 'evil'], evil: ['evil', 'neutral', 'good'] };

/** What it tells a player, of all that may be said. `before`: what they have been told already. */
export function answer(s: GameState, role: string, to: SeatId, chosen: SeatId[], before: Info[], scheme: Scheme, r: () => number): Info | null {
	const a = G.advise(s, role, to, chosen, { before });
	if (a.only) return a.only.info;
	const lean = leaning(s, scheme, r), all = ORDER[lean].flatMap((l) => a.by[l]);
	if (!all.length) return null;
	let from: Candidate[] = all;
	// Free to say anything (they are drunk or poisoned): a kind one often says what is true all the same; the others seldom.
	if (a.must === 'any') { const honest = r() < { gentle: 0.55, fair: 0.25, sly: 0.12, devious: 0 }[scheme], same = all.filter((c) => c.truthful === honest); if (same.length) from = same; }
	// What is true only because somebody passes for something else is a trick, and a kind one does not play it.
	if (scheme === 'gentle') { const plain = from.filter((c) => !/^True if/.test(c.why)); if (plain.length) from = plain; }
	const first = from.filter((c) => c.lean === from[0].lean);
	return first[Math.floor(r() * Math.min(first.length, scheme === 'devious' ? 2 : 4))].info;
}

/** The answers a question of the engine's may have. */
function options(s: GameState, key: string): unknown[] {
	const seats = s.seats.map((x) => x.id), chars = G.getScript(s.scriptId).characters.map((c) => c.id);
	switch (key) {
		case 'mayorRedirect': case 'regurgitate': return [null, ...seats];
		case 'newDemon': case 'drunk': case 'poisonNeighbour': case 'evilTwin': case 'redHerring': return seats;
		case 'exorcised': return ['acts', 'idle'];
		case 'barista': return ['sober', 'twice'];
		case 'harlot': return ['refused', 'shown', 'both-die'];
		case 'executionSurvives': case 'teaLady': case 'moonchildGood': case 'klutzEvil': case 'gamblerRight': case 'nominatorIsTownsfolk': case 'targetIsDemon': return [true, false];
		case 'beliefs': return seats.flatMap((x) => chars.map((c) => ({ [x]: c })));
		default: return [true, false, null, ...seats];
	}
}
/** A command with every question it raises answered: the same command, or null if it cannot be carried out at all. */
export function rule(s: GameState, cmd: Command, scheme: Scheme, r: () => number, deep = 0): Command | null {
	const x = G.perform(s, cmd);
	if (x.ok) return cmd;
	if (!x.decision || deep > 4) return null;
	const ways: { cmd: Command; worth: number }[] = [];
	for (const v of options(s, x.decision)) {
		const done = rule(s, { ...cmd, [x.decision]: v } as Command, scheme, r, deep + 1);
		if (!done) continue;
		const y = G.perform(s, done);
		// (the Mayor's death never ends the game by bouncing: nobody would forgive that)
		if (y.ok && x.decision === 'mayorRedirect' && v !== null && y.state.phase.kind === 'over') continue;
		if (y.ok) ways.push({ cmd: done, worth: comfort(y.state) + r() * 0.05 });
	}
	if (!ways.length) return null;
	ways.sort((a, b) => a.worth - b.worth);
	const lean = leaning(s, scheme, r);
	return ways[lean === 'evil' ? 0 : lean === 'good' ? ways.length - 1 : Math.floor(r() * ways.length)].cmd;
}

/** What it does with a night step: settles it alone, or wakes the player (for a choice; or to tell them; or only to be seen). */
export type Turn = { do: 'act'; cmd: Command } | { do: 'wake'; seat: SeatId; info: Info | null };
/** `heard`: what the player did on their pages: the players they picked, or closed them (`null`); undefined, not woken yet. `asleep`: theirs is settled without waking them. */
export function turn(s: GameState, heard: SeatId[] | null | undefined, before: Info[], scheme: Scheme, r: () => number, need: (kind: string, seat: SeatId) => number): Turn {
	const step = G.nextStep(s), out = (cmd: Command | null): Turn => ({ do: 'act', cmd: cmd ?? { type: 'skip', reason: 'The bot had nothing to do here' } });
	if (!step) return { do: 'act', cmd: { type: 'end-night' } };
	const action = G.stepAction(step.kind), seat = step.seat;
	if (seat === null || (!G.wakesPlayer(step.kind) && action === 'acknowledge')) return out(rule(s, { type: 'acknowledge' }, scheme, r));
	const wakes = G.wakesPlayer(step.kind);
	if (wakes && heard === undefined) {
		if (action === 'tell' && !need(step.kind, seat)) { const info = answer(s, step.kind, seat, [], before, scheme, r); return info ? { do: 'wake', seat, info } : out(null); }
		return { do: 'wake', seat, info: null };
	}
	if (action === 'acknowledge') return out(rule(s, { type: 'acknowledge' }, scheme, r));
	if (action === 'choose') {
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
	return ways.length ? ways[Math.floor(r() * ways.length)] : null;
}
/** Telling them, once they have seen it. */
export const tell = (s: GameState, info: Info): Command => { const c: Command = { type: 'tell', info }; return G.perform(s, c).ok ? c : { ...c, override: true }; };
export type { CharacterId };
