/**
 * deal.ts - a random but legal deal, from a seed.
 *
 * Produces an `assign` command rather than events, so a dealt game goes
 * through exactly the same checks as one the Storyteller sets up by hand.
 * The same seed always gives the same deal.
 */
import type { CharacterId, Composition, Script, SeatId, Team } from './types.ts';
import type { Command } from './engine.ts';
import { HERETIC_ALONE, UNBREWED, brewable, giftable } from './rules.ts';
import { pretendDemon, BRINGS, allowedCompositions, baseComposition, charactersOfTeam, evilLearnEachOther, teamAlignment, charDef, withinRoom } from './script.ts';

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

/**
 * The Lord of Typhon's evil characters sit in a line with it in the middle: moved together, if they do not, around where
 * it sits. Returns the placing unchanged when there is nothing to do.
 */
export function seatLine<C extends CharacterId | null>(placed: C[], order: SeatId[], isEvil: (c: C) => boolean): C[] {
	const at = placed.indexOf('lord-of-typhon' as C);
	if (at < 0 || inLine(placed, order, isEvil)) return placed;
	const n = order.length, others = order.filter((id) => id !== at && placed[id] !== null && isEvil(placed[id]));
	// (the Marionette beside it)
	others.sort((a, b) => Number(placed[b] === 'marionette') - Number(placed[a] === 'marionette'));
	const out = [...placed], mine = order.indexOf(at);
	others.forEach((_, i) => {
		const to = order[(mine + (i % 2 ? -1 : 1) * (Math.floor(i / 2) + 1) + n) % n], want = placed[others[i]], from = out.indexOf(want);
		[out[from], out[to]] = [out[to], out[from]];
	});
	return out;
}
/** Does every evil character sit in one line, with the Lord of Typhon between two of them (if there are two)? */
export function inLine<C extends CharacterId | null>(placed: C[], order: SeatId[], isEvil: (c: C) => boolean): boolean {
	const n = order.length, evil = order.map((id) => placed[id] !== null && isEvil(placed[id])), k = evil.filter(Boolean).length, at = order.findIndex((id) => placed[id] === 'lord-of-typhon');
	if (k >= n) return true;
	const start = evil.findIndex((e, i) => e && !evil[(i + n - 1) % n]);
	if (!evil.every((e, i) => e === ((i - start + n) % n < k))) return false;
	const place = (at - start + n) % n;
	return k < 3 || (place > 0 && place < k - 1);
}
/** Wherever the setup says who sits by whom: the Marionette beside the Demon, the Lord of Typhon's evil in a line. */
export const seatEvil = <C extends CharacterId | null>(script: Script, placed: C[], order: SeatId[]): C[] => {
	const team = (c: C) => (c === null ? null : charDef(script, c).team);
	return seatLine(seatMarionette(placed, order, (c) => team(c) === 'demon'), order, (c) => team(c) === 'demon' || team(c) === 'minion');
};

export function randomDeal(script: Script, players: number, seed: number): Extract<Command, { type: 'assign' }> {
	const rand = rng(seed);
	// (the Atheist is a whole game of its own: no evil characters at all)
	const ids = (team: Team) => shuffle(charactersOfTeam(script, team).map((c) => c.id), rand).filter((c) => c !== 'atheist');
	const comp = baseComposition(players);
	const godless = charactersOfTeam(script, 'townsfolk').some((c) => c.id === 'atheist') && charactersOfTeam(script, 'townsfolk').length >= players - comp.outsider + 1 && rand() < 0.35;

	// Those whose setup wants more Outsiders than the script has (the Baron on a small script) go
	// last, so they are dealt only when nothing else will do. (On the editions every one fits, so
	// the deal is the same as it always was for a seed.)
	const room = charactersOfTeam(script, 'outsider').length;
	const fitsFirst = (pool: CharacterId[]) => {
		const fits = (c: CharacterId) => comp.outsider + (charDef(script, c).setup?.outsider ?? 0) <= room;
		return [...pool.filter(fits), ...pool.filter((c) => !fits(c))];
	};
	let demon = fitsFirst(ids('demon')).slice(0, comp.demon);
	const hands = charactersOfTeam(script, 'minion').filter((c) => c.id !== 'summoner').length, short = hands < Math.max(1, Math.min(comp.minion + 1, charactersOfTeam(script, 'minion').length));
	const legion = demon.includes('legion') && !godless, monsta = demon.includes('lil-monsta') && !godless && hands > 0 && (!short || !ids('demon').some((c) => c !== 'lil-monsta' && c !== 'legion'));
	const pool = godless || legion ? [] : fitsFirst(ids('minion')).filter((c) => !monsta || c !== 'summoner').sort((a, b) => (monsta ? Number(a === 'marionette') - Number(b === 'marionette') : 0));
	if (demon.includes('lil-monsta') && !monsta) demon = fitsFirst(ids('demon')).filter((c) => c !== 'lil-monsta' && c !== 'legion').slice(0, comp.demon);
	// Nobody is dealt Lil' Monsta: another Minion in its place.
	if (monsta) { demon = []; comp.demon = 0; comp.minion++; }
	if (godless) { demon = []; comp.demon = 0; }
	// Most of the table is Legion, and the rest are good.
	if (legion) { const c = allowedCompositions(script, players, ['legion']).filter((x) => x.outsider <= 2); Object.assign(comp, c[Math.floor(rand() * Math.min(3, c.length))] ?? allowedCompositions(script, players, ['legion'])[0]); demon = Array.from({ length: comp.demon }, () => 'legion'); }
	if (demon.includes('lord-of-typhon')) { comp.minion++; comp.townsfolk--; }
	const minions = demon.includes('kazali') ? [] : pool.slice(0, comp.minion);
	comp.townsfolk += comp.minion - minions.length; comp.minion = minions.length;
	if (godless) comp.townsfolk++;
	const own = [...(monsta ? ['lil-monsta'] : []), ...(godless ? ['atheist'] : [])];
	// The Summoner: no Demon yet. (Its own changes are made here, and not again below.)
	if (minions.includes('summoner')) { if (demon.includes('lord-of-typhon') && minions.length > baseComposition(players).minion) { minions.pop(); comp.minion--; comp.townsfolk++; if (!minions.includes('summoner')) minions[0] = 'summoner'; } demon = []; comp.demon = 0; comp.townsfolk++; }
	for (const m of [...minions, ...demon]) {
		const def = charDef(script, m);
		// A fixed change (the Baron), or one of the Storyteller's options (the Godfather), at random.
		// Only options that leave a possible setup (no fewer than zero Outsiders).
		const options = (def.setupOptions ?? []).filter((o) => comp.outsider + (o.outsider ?? 0) >= 0 && comp.townsfolk + (o.townsfolk ?? 0) >= 0);
		// (a Xaan's night is one of the first four)
		if (m === 'xaan') { const some = options.filter((o) => { const n = comp.outsider + (o.outsider ?? 0); return n >= 1 && n <= Math.min(4, room); }); if (some.length) options.splice(0, options.length, ...some); }
		// (the Kazali's and the Lord of Typhon's Outsiders: one more or fewer than usual, or as usual)
		if (m === 'kazali' || m === 'lord-of-typhon') { const near = options.filter((o) => Math.abs(o.outsider ?? 0) <= 1); options.splice(0, options.length, ...near); }
		const mod = (m === 'summoner' || m === 'lord-of-typhon' ? undefined : def.setup) ?? (options.length ? options[Math.floor(rand() * options.length)] : undefined);
		comp.townsfolk += mod?.townsfolk ?? 0;
		comp.outsider += mod?.outsider ?? 0;
	}
	if (comp.outsider < 0) { comp.townsfolk += comp.outsider; comp.outsider = 0; }
	Object.assign(comp, withinRoom(comp, room, charactersOfTeam(script, 'minion').length));
	// Only a count the engine takes: two changes that cannot both come off the same Outsider (the
	// Godfather's and the Vigormortis's) fall back to the first count it allows.
	const allowed = allowedCompositions(script, players, [...demon, ...minions, ...own]);
	if (allowed.length && !allowed.some((a) => a.townsfolk === comp.townsfolk && a.outsider === comp.outsider)) Object.assign(comp, allowed[0]);
	// (more Townsfolk than there are to deal: another count the setup allows)
	const folk = charactersOfTeam(script, 'townsfolk').filter((c) => godless || c.id !== 'atheist').length, lack = (a: Composition) => Math.max(0, a.minion - minions.length), fit = comp.townsfolk + lack(comp) > folk ? allowed.find((a) => a.townsfolk + lack(a) <= folk && a.outsider <= room) : undefined;
	if (fit) Object.assign(comp, fit);
	// (a Minion the setup asks for and cannot have: the Summoner with Lil' Monsta)
	if (lack(comp)) { comp.townsfolk += lack(comp); comp.minion = minions.length; }
	// The Drunk needs a Townsfolk left out of play to believe they are: where a small script has
	// none to spare, the Drunk goes last, as above.
	const townsfolkSpare = charactersOfTeam(script, 'townsfolk').length > comp.townsfolk;
	const all = ids('outsider'), alone = [...demon, ...minions].some((c) => HERETIC_ALONE.has(c)) && all.length > comp.outsider;
	const outsiderPool = alone ? all.filter((c) => c !== 'heretic') : all;
	const outsiders = (townsfolkSpare ? outsiderPool : [...outsiderPool.filter((c) => c !== 'drunk'), ...outsiderPool.filter((c) => c === 'drunk')]).slice(0, comp.outsider);
	const townsfolk = [...(godless ? ['atheist'] : []), ...ids('townsfolk')].slice(0, comp.townsfolk);
	// Who brings somebody (the Huntsman the Damsel, the Choirboy the King): they take another's place.
	for (const [who, brought] of Object.entries(BRINGS)) {
		const def = script.characters.find((c) => c.id === brought);
		if (!townsfolk.includes(who) || !def || townsfolk.includes(brought) || outsiders.includes(brought)) continue;
		if (def.team === 'outsider' && outsiders.length) { outsiders[outsiders.length - 1] = brought; continue; }
		const at = townsfolk.findIndex((c) => c !== 'atheist' && !(c in BRINGS) && !Object.values(BRINGS).includes(c));
		// (too few Townsfolk to make room: somebody else in place of the one who brings)
		if (at < 0) { const other = ids('townsfolk').find((c) => !townsfolk.includes(c) && !(c in BRINGS)); if (other) townsfolk[townsfolk.indexOf(who)] = other; continue; }
		if (def.team === 'outsider') { townsfolk.splice(at, 1); outsiders.push(brought); } else townsfolk[at] = brought;
	}
	// The Alchemist's Minion, which changes the setup as if it were in play; one whose changes do not fit is passed over.
	let brew: CharacterId | undefined, odd = false;
	if (townsfolk.includes('alchemist')) {
		const has = (c: CharacterId) => [...demon, ...minions, ...outsiders, ...townsfolk].includes(c), out = (team: Team, not: CharacterId[]) => ids(team).filter((c) => !has(c) && !not.includes(c));
		for (const c of shuffle(brewable(script.id, [...demon, ...minions, ...outsiders, ...townsfolk]), rand)) {
			// (nobody deals a game with no Demon and nobody to be told so)
			if (c === 'evil-twin' && godless) continue;
			if (c === 'summoner' && (!minions.length || monsta || legion || demon.some((d) => d === 'kazali' || d === 'lord-of-typhon') || minions.includes('marionette'))) continue;
			const T = [...townsfolk], O = [...outsiders], chars = () => [...(c === 'summoner' ? [] : demon), ...minions, ...O, ...T];
			if (c === 'summoner') { const more = out('townsfolk', [])[0]; if (!more) continue; T.push(more); }
			const right = () => allowedCompositions(script, players, [...chars(), ...(UNBREWED.has(c) ? [] : [c]), ...(monsta ? ['lil-monsta'] : [])]).some((a) => a.townsfolk === T.length && a.outsider === O.length);
			const extra = out('outsider', ['drunk']);
			for (let k = 0; k < 4 && !right() && extra.length; k++) { const at = T.findIndex((x) => x !== 'alchemist' && !(x in BRINGS) && !Object.values(BRINGS).includes(x)); if (at < 0) break; T.splice(at, 1); O.push(extra.shift()!); }
			if (!right()) { O.splice(0, O.length, ...outsiders); T.splice(0, T.length, ...townsfolk); const more = out('townsfolk', []); if (c === 'summoner') T.push(more.shift()!); for (let k = 0; k < 2 && !right() && O.length && more.length; k++) { const at = O.findIndex((x) => !Object.values(BRINGS).includes(x)); if (at < 0) break; O.splice(at, 1); T.push(more.shift()!); } }
			if (!right() || (c === 'xaan' && (O.length < 1 || O.length > 4))) continue;
			brew = c; if (c === 'summoner') demon = [];
			townsfolk.splice(0, townsfolk.length, ...T); outsiders.splice(0, outsiders.length, ...O);
			break;
		}
	}
	// (nothing it could have fits this table: somebody else, then)
	if (townsfolk.includes('alchemist') && !brew && brewable(script.id, [...demon, ...minions]).length) {
		const other = shuffle(ids('townsfolk').filter((c) => !townsfolk.includes(c) && (!(c in BRINGS) || !script.characters.some((x) => x.id === BRINGS[c]))), rand)[0];
		if (other) townsfolk[townsfolk.indexOf('alchemist')] = other;
		// (every Townsfolk there is sits down already: an Outsider)
		else { const out = ids('outsider').find((c) => !outsiders.includes(c)); if (out) { townsfolk.splice(townsfolk.indexOf('alchemist'), 1); outsiders.push(out); odd = true; } }
	}
	// (every Outsider there is sits down: the Heretic with somebody the jinxes would keep them from)
	if (outsiders.includes('heretic') && [...demon, ...minions].some((c) => HERETIC_ALONE.has(c))) odd = true;
	// (every Townsfolk sits down already, and there is nobody left for the Drunk to think they are: another Outsider)
	if (outsiders.includes('drunk') && !script.characters.some((c) => c.team === 'townsfolk' && c.id !== 'alchemist' && !townsfolk.includes(c.id))) { const out = ids('outsider').find((c) => !outsiders.includes(c)); if (out) outsiders[outsiders.indexOf('drunk')] = out; }
	// One, two or three Village Idiots, in place of other Townsfolk.
	if (townsfolk.includes('village-idiot')) for (let more = Math.floor(rand() * 3); more > 0; more--) {
		const at = townsfolk.findIndex((c) => !['village-idiot', 'atheist', 'alchemist'].includes(c) && !(c in BRINGS) && !Object.values(BRINGS).includes(c));
		if (at >= 0) townsfolk[at] = 'village-idiot';
	}
	const round = Array.from({ length: players }, (_, i) => i);
	const characters = seatEvil(script, shuffle([...demon, ...minions, ...outsiders, ...townsfolk], rand), round);

	const inPlay = new Set(characters);
	// (nobody thinks they are the Alchemist where there is no Minion ability to tell them of)
	const feigned = brewable(script.id, characters).filter((c) => !['evil-twin', 'boffin', 'summoner', 'spy', 'widow', 'wraith', 'marionette', 'mastermind', 'vizier'].includes(c));
	const spareTownsfolk = ids('townsfolk').filter((c) => !inPlay.has(c) && (c !== 'alchemist' || brew || feigned.length));
	// (somebody has to be thought of: the Atheist, when there is nobody else left)
	if (!inPlay.has('atheist') && script.characters.some((c) => c.id === 'atheist')) spareTownsfolk.push('atheist');
	const drunkBelieves = inPlay.has('drunk') ? spareTownsfolk[0] : undefined;
	const marionetteBelieves = inPlay.has('marionette') ? [...spareTownsfolk.slice(drunkBelieves ? 1 : 0), ...ids('outsider').filter((c) => !inPlay.has(c) && c !== 'drunk' && c !== 'lunatic')][0] : undefined;

	// What a Hermit with the Drunk's or the Lunatic's ability thinks they are.
	const onSheet = (c: CharacterId) => script.characters.some((x) => x.id === c);
	const hermitBelieves = !inPlay.has('hermit') ? undefined : onSheet('drunk') ? spareTownsfolk.find((c) => c !== drunkBelieves && c !== marionetteBelieves) ?? townsfolk[0] : onSheet('lunatic') ? demon[0] ?? pretendDemon(script) : undefined;
	// (one who thinks they are the Alchemist is told a Minion as well)
	if (!brew && [drunkBelieves, marionetteBelieves, hermitBelieves].includes('alchemist')) brew = shuffle(feigned, rand)[0];
	// (a gift the Demon can do something with, if there is one)
	const gifts = inPlay.has('boffin') || brew === 'boffin' ? shuffle(giftable(script.id, characters).filter((c) => !monsta || c !== marionetteBelieves), rand) : [], dull = ['huntsman', 'choirboy', 'king', 'damsel', 'snitch', 'village-idiot', 'bounty-hunter', 'balloonist', 'mutant', 'poppy-grower', 'magician'];
	const gift = gifts.find((c) => !dull.includes(c)) ?? gifts[0];

	const goodSeats: SeatId[] = characters
		.map((c, i) => (teamAlignment(charDef(script, c).team) === 'good' ? i : -1))
		.filter((i) => i >= 0);
	const believesFT = characters.includes('fortune-teller') || drunkBelieves === 'fortune-teller' || marionetteBelieves === 'fortune-teller' || hermitBelieves === 'fortune-teller';
	const redHerring = believesFT ? shuffle(goodSeats, rand)[0] : null;

	const bluffPool: CharacterId[] = shuffle(
		// Any good character not in play, the Drunk included.
		script.characters.filter((c) => teamAlignment(c.team) === 'good' && !inPlay.has(c.id) && c.id !== drunkBelieves && c.id !== marionetteBelieves && c.id !== hermitBelieves).map((c) => c.id),
		rand
	);
	// A script with too few good characters left over also offers what the Drunk or Marionette believes.
	const believed = [drunkBelieves, marionetteBelieves, script.characters.some((c) => c.id === hermitBelieves && c.team === 'townsfolk') ? hermitBelieves : undefined].filter((c): c is CharacterId => !!c && !inPlay.has(c));
	const bluffs = monsta || godless ? [] : evilLearnEachOther(players) || inPlay.has('snitch') || (inPlay.has('hermit') && onSheet('snitch')) || inPlay.has('summoner') ? [...bluffPool, ...believed].slice(0, 3) : [];

	// The Evil Twin's good twin: a good player.
	let evilTwin = characters.includes('evil-twin') ? shuffle(goodSeats, rand)[0] : undefined;
	// (not the Marionette: where the Demon comes later, so does the Marionette)
	if (brew === 'evil-twin') evilTwin = shuffle(characters.flatMap((c, i) => (c !== 'marionette' && ['minion', 'demon'].includes(charDef(script, c).team) ? [i] : [])), rand)[0];
	// The good player who registers as evil while there is a Lycanthrope.
	const turned = characters.includes('bounty-hunter') ? shuffle(goodSeats.filter((i) => charDef(script, characters[i]).team === 'townsfolk' && characters[i] !== 'bounty-hunter' && i !== redHerring && i !== evilTwin), rand)[0] ?? characters.indexOf('bounty-hunter') : undefined;
	// (whoever the Puzzlemaster's puzzle is: somebody good with something to lose by it)
	const puzzler = characters.includes('puzzlemaster') ? 'puzzlemaster' : inPlay.has('hermit') && onSheet('puzzlemaster') ? 'hermit' : gift === 'puzzlemaster' ? 'demon' : null;
	const idiots = characters.flatMap((c, i) => (c === 'village-idiot' ? [i] : [])), drunkIdiot = idiots.length > 1 ? shuffle(idiots, rand)[0] : undefined;
	const puzzled = puzzler ? shuffle(goodSeats.filter((i) => charDef(script, characters[i]).team === 'townsfolk'), rand)[0] ?? characters.findIndex((c) => c !== 'puzzlemaster' && c !== 'hermit' && charDef(script, c).team !== puzzler) : undefined;
	const fauxPaw = characters.includes('lycanthrope') ? shuffle(goodSeats.filter((i) => characters[i] !== 'lycanthrope' && i !== turned), rand)[0] : undefined;
	// (the one evil Townsfolk cannot be the good twin)
	if (evilTwin !== undefined && evilTwin === turned) evilTwin = goodSeats.find((i) => i !== turned);
	return { type: 'assign', characters, ...(monsta ? { monsta: true, ...(short ? { allowNonstandard: true } : {}) } : {}), ...(odd ? { allowNonstandard: true } : {}), ...(fauxPaw !== undefined ? { fauxPaw } : {}), ...(turned !== undefined ? { evilTownsfolk: turned } : {}), ...(puzzled !== undefined ? { puzzled } : {}), ...(drunkIdiot !== undefined ? { drunkIdiot } : {}), drunkBelieves, redHerring, bluffs, ...(evilTwin !== undefined ? { evilTwin } : {}), ...(marionetteBelieves ? { marionetteBelieves } : {}), ...(hermitBelieves ? { hermitBelieves } : {}), ...(brew ? { brew } : {}), ...(gift ? { gift } : {}) };
}
