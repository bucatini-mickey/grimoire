/**
 * deal.ts - a random but legal deal, from a seed.
 *
 * Produces an `assign` command rather than events, so a dealt game goes
 * through exactly the same checks as one the Storyteller sets up by hand.
 * The same seed always gives the same deal.
 */
import type { CharacterId, Script, SeatId, Team } from './types.ts';
import type { Command } from './engine.ts';
import { BRINGS, allowedCompositions, baseComposition, charactersOfTeam, evilLearnEachOther, teamAlignment, charDef, withinRoom } from './script.ts';

/** mulberry32: small, fast, good enough for shuffling tokens. */
export function rng(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function shuffle<T>(xs: T[], rand: () => number): T[] {
	const a = [...xs];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

/**
 * The Marionette sits beside the Demon: if it does not, swap it onto a seat next to the
 * Demon (`order` is the seating). Returns the placing unchanged when there is nothing to do.
 */
export function seatMarionette<C extends CharacterId | null>(placed: C[], order: SeatId[], isDemon: (c: C) => boolean): C[] {
	const m = placed.indexOf('marionette' as C);
	const dm = placed.findIndex((c) => c !== null && isDemon(c));
	if (m < 0 || dm < 0) return placed;
	const n = order.length, at = order.indexOf(dm);
	const beside = [order[(at + 1) % n], order[(at + n - 1) % n]];
	if (beside.includes(m)) return placed;
	const to = beside[0];
	const out = [...placed];
	[out[m], out[to]] = [out[to], out[m]];
	return out;
}

export function randomDeal(script: Script, players: number, seed: number): Extract<Command, { type: 'assign' }> {
	const rand = rng(seed);
	const ids = (team: Team) => shuffle(charactersOfTeam(script, team).map((c) => c.id), rand);
	const comp = baseComposition(players);

	// Those whose setup wants more Outsiders than the script has (the Baron on a small script) go
	// last, so they are dealt only when nothing else will do. (On the editions every one fits, so
	// the deal is the same as it always was for a seed.)
	const room = charactersOfTeam(script, 'outsider').length;
	const fitsFirst = (pool: CharacterId[]) => {
		const fits = (c: CharacterId) => comp.outsider + (charDef(script, c).setup?.outsider ?? 0) <= room;
		return [...pool.filter(fits), ...pool.filter((c) => !fits(c))];
	};
	const demon = fitsFirst(ids('demon')).slice(0, comp.demon);
	const minions = fitsFirst(ids('minion')).slice(0, comp.minion);
	for (const m of [...minions, ...demon]) {
		const def = charDef(script, m);
		// A fixed change (the Baron), or one of the Storyteller's options (the Godfather), at random.
		// Only options that leave a possible setup (no fewer than zero Outsiders).
		const options = (def.setupOptions ?? []).filter((o) => comp.outsider + (o.outsider ?? 0) >= 0 && comp.townsfolk + (o.townsfolk ?? 0) >= 0);
		// (a Xaan's night is one of the first four)
		if (m === 'xaan') { const some = options.filter((o) => { const n = comp.outsider + (o.outsider ?? 0); return n >= 1 && n <= Math.min(4, room); }); if (some.length) options.splice(0, options.length, ...some); }
		const mod = def.setup ?? (options.length ? options[Math.floor(rand() * options.length)] : undefined);
		comp.townsfolk += mod?.townsfolk ?? 0;
		comp.outsider += mod?.outsider ?? 0;
	}
	if (comp.outsider < 0) { comp.townsfolk += comp.outsider; comp.outsider = 0; }
	Object.assign(comp, withinRoom(comp, room, charactersOfTeam(script, 'minion').length));
	// Only a count the engine takes: two changes that cannot both come off the same Outsider (the
	// Godfather's and the Vigormortis's) fall back to the first count it allows.
	const allowed = allowedCompositions(script, players, [...demon, ...minions]);
	if (allowed.length && !allowed.some((a) => a.townsfolk === comp.townsfolk && a.outsider === comp.outsider)) Object.assign(comp, allowed[0]);
	// The Drunk needs a Townsfolk left out of play to believe they are: where a small script has
	// none to spare, the Drunk goes last, as above.
	const townsfolkSpare = charactersOfTeam(script, 'townsfolk').length > comp.townsfolk;
	const outsiderPool = ids('outsider');
	const outsiders = (townsfolkSpare ? outsiderPool : [...outsiderPool.filter((c) => c !== 'drunk'), ...outsiderPool.filter((c) => c === 'drunk')]).slice(0, comp.outsider);
	const townsfolk = ids('townsfolk').slice(0, comp.townsfolk);
	// Who brings somebody (the Huntsman the Damsel, the Choirboy the King): they take another's place.
	for (const [who, brought] of Object.entries(BRINGS)) {
		const def = script.characters.find((c) => c.id === brought);
		if (!townsfolk.includes(who) || !def || townsfolk.includes(brought) || outsiders.includes(brought)) continue;
		if (def.team === 'outsider' && outsiders.length) { outsiders[outsiders.length - 1] = brought; continue; }
		const at = townsfolk.findIndex((c) => !(c in BRINGS) && !Object.values(BRINGS).includes(c));
		// (too few Townsfolk to make room: somebody else in place of the one who brings)
		if (at < 0) { const other = ids('townsfolk').find((c) => !townsfolk.includes(c) && !(c in BRINGS)); if (other) townsfolk[townsfolk.indexOf(who)] = other; continue; }
		if (def.team === 'outsider') { townsfolk.splice(at, 1); outsiders.push(brought); } else townsfolk[at] = brought;
	}
	const characters = seatMarionette(shuffle([...demon, ...minions, ...outsiders, ...townsfolk], rand), Array.from({ length: players }, (_, i) => i), (c) => charDef(script, c).team === 'demon');

	const inPlay = new Set(characters);
	const spareTownsfolk = ids('townsfolk').filter((c) => !inPlay.has(c));
	const drunkBelieves = inPlay.has('drunk') ? spareTownsfolk[0] : undefined;
	const marionetteBelieves = inPlay.has('marionette') ? [...spareTownsfolk.slice(drunkBelieves ? 1 : 0), ...ids('outsider').filter((c) => !inPlay.has(c) && c !== 'drunk' && c !== 'lunatic')][0] : undefined;

	const goodSeats: SeatId[] = characters
		.map((c, i) => (teamAlignment(charDef(script, c).team) === 'good' ? i : -1))
		.filter((i) => i >= 0);
	const believesFT = characters.includes('fortune-teller') || drunkBelieves === 'fortune-teller' || marionetteBelieves === 'fortune-teller';
	const redHerring = believesFT ? shuffle(goodSeats, rand)[0] : null;

	const bluffPool: CharacterId[] = shuffle(
		// Any good character not in play, the Drunk included.
		script.characters.filter((c) => teamAlignment(c.team) === 'good' && !inPlay.has(c.id) && c.id !== drunkBelieves && c.id !== marionetteBelieves).map((c) => c.id),
		rand
	);
	// A script with too few good characters left over also offers what the Drunk or Marionette believes.
	const believed = [drunkBelieves, marionetteBelieves].filter((c): c is CharacterId => !!c);
	const bluffs = evilLearnEachOther(players) || inPlay.has('snitch') ? [...bluffPool, ...believed].slice(0, 3) : [];

	// The Evil Twin's good twin: a good player.
	const evilTwin = characters.includes('evil-twin') ? shuffle(goodSeats, rand)[0] : undefined;
	// The good player who registers as evil while there is a Lycanthrope.
	const turned = characters.includes('bounty-hunter') ? shuffle(goodSeats.filter((i) => charDef(script, characters[i]).team === 'townsfolk' && characters[i] !== 'bounty-hunter' && i !== redHerring && i !== evilTwin), rand)[0] ?? characters.indexOf('bounty-hunter') : undefined;
	// (whoever the Puzzlemaster's puzzle is: somebody good with something to lose by it)
	const puzzled = characters.includes('puzzlemaster') ? shuffle(goodSeats.filter((i) => charDef(script, characters[i]).team === 'townsfolk'), rand)[0] ?? characters.findIndex((c) => c !== 'puzzlemaster') : undefined;
	const fauxPaw = characters.includes('lycanthrope') ? shuffle(goodSeats.filter((i) => characters[i] !== 'lycanthrope' && i !== turned), rand)[0] : undefined;
	return { type: 'assign', characters, ...(fauxPaw !== undefined ? { fauxPaw } : {}), ...(turned !== undefined ? { evilTownsfolk: turned } : {}), ...(puzzled !== undefined ? { puzzled } : {}), drunkBelieves, redHerring, bluffs, ...(evilTwin !== undefined ? { evilTwin } : {}), ...(marionetteBelieves ? { marionetteBelieves } : {}) };
}
