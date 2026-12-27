/**
 * helpers.ts - what the Storyteller might say to a player who comes to them by day: the Savant's two statements, and
 * advice for the Fisherman, each sorted by whom it helps. Suggestions only: nothing here changes the game.
 */
import * as G from '../core/index.ts';
import type { GameState, Lean, SeatId } from '../core/index.ts';

/** A statement for the Savant, whether it is true, and how much it would tell someone who believed it. */
export interface Statement { text: string; true: boolean; tells: number; }

function rng(seed: number) {
	let s = (seed * 2654435761) >>> 0 || 1;
	return () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
}

/** True and false statements drawn from the grimoire, for the Savant at `savant`. */
export function savantStatements(state: GameState, savant: SeatId, seed: number): Statement[] {
	const r = rng(seed);
	const pick = <T>(xs: T[]) => xs[Math.floor(r() * xs.length)];
	const others = state.order.filter((id) => id !== savant);
	const nm = (id: SeatId) => state.seats[id].name;
	const team = (id: SeatId) => G.teamOf(state, state.seats[id].character);
	const evil = (id: SeatId) => state.seats[id].alignment === 'evil';
	const out: Statement[] = [];
	const both = (truth: string, lie: string, tells = 1, lies = tells) => { out.push({ text: truth, true: true, tells }, { text: lie, true: false, tells: lies }); };
	// How many evil among three.
	const three = [...others].sort(() => r() - 0.5).slice(0, 3);
	if (three.length === 3) {
		const n = three.filter(evil).length;
		const lie = n === 0 ? 1 : n === 3 ? 2 : pick([n - 1, n + 1]);
		const say = (k: number) => `Exactly ${k} of ${three.map(nm).join(', ').replace(/, ([^,]*)$/, ' and $1')} ${k === 1 ? 'is' : 'are'} evil.`;
		both(say(n), say(lie), 1.3);
	}
	// How many Outsiders.
	const outsiders = state.order.filter((id) => team(id) === 'outsider').length, count = (k: number) => `There ${k === 1 ? 'is' : 'are'} ${k} Outsider${k === 1 ? '' : 's'} in play.`;
	both(count(outsiders), count(outsiders === 0 ? 1 : outsiders - 1), 0.7);
	// How far the Demon sits.
	const demon = state.order.find((id) => team(id) === 'demon');
	if (demon !== undefined && demon !== savant) {
		const n = state.order.length, a = state.order.indexOf(savant), b = state.order.indexOf(demon), far = Math.floor(n / 2);
		const d = Math.min((a - b + n) % n, (b - a + n) % n), other = d < far ? d + 1 : d - 1, steps = (k: number) => `The Demon sits ${k} seat${k === 1 ? '' : 's'} from you.`;
		if (other > 0) both(steps(d), steps(other), 1.8);
	}
	// Someone cleared or accused outright.
	const good = others.filter((id) => !evil(id) && state.seats[id].character !== 'recluse'), bad = others.filter((id) => evil(id) && state.seats[id].character !== 'spy');
	if (good.length && bad.length) {
		const g = pick(good), b = pick(bad);
		out.push({ text: `${nm(b)} is evil.`, true: true, tells: 2.4 }, { text: `${nm(g)} is evil.`, true: false, tells: 2 }, { text: `${nm(g)} is good.`, true: true, tells: 2 }, { text: `${nm(b)} is good.`, true: false, tells: 2.4 });
	}
	// What kind of character someone is.
	const x = pick(others);
	const kinds = ['a Townsfolk', 'an Outsider', 'a Minion', 'the Demon'];
	const real = { townsfolk: 0, outsider: 1, minion: 2, demon: 3 }[team(x) as string] ?? 0;
	both(`${nm(x)} is ${kinds[real]}.`, `${nm(x)} is ${kinds[(real + 1 + Math.floor(r() * 3)) % 4]}.`);
	// Two players, one team or not.
	const [p, q] = [...others].sort(() => r() - 0.5);
	if (q !== undefined) {
		const same = evil(p) === evil(q);
		both(`${nm(p)} and ${nm(q)} are ${same ? 'on the same team' : 'on different teams'}.`, `${nm(p)} and ${nm(q)} are ${same ? 'on different teams' : 'on the same team'}.`);
	}
	// Evil sitting together.
	const n = state.order.length;
	const together = state.order.some((id, i) => evil(id) && evil(state.order[(i + 1) % n]));
	both(together ? 'Two evil players sit next to each other.' : 'No two evil players sit next to each other.', together ? 'No two evil players sit next to each other.' : 'Two evil players sit next to each other.', 0.8);
	return out;
}

/** Two statements to give together, and whom the pair helps: a telling truth beside a feeble lie helps good, the other way about evil. */
export interface Pair { says: [Statement, Statement]; lean: Lean; why: string; }

/**
 * Pairs for the Savant. `must`: one true and one false, as the rules say; both false, under a working Vortox; or, for
 * the drunk and poisoned, anything, two truths and two lies among them.
 */
export function savantPairs(state: GameState, savant: SeatId, seed: number, must: G.Advice['must']): Record<Lean, Pair[]> {
	const all = [seed, seed + 101, seed + 202].flatMap((k) => savantStatements(state, savant, k)), seen = new Set<string>(), said = all.filter((s) => !seen.has(s.text) && !!seen.add(s.text));
	const r = rng(seed + 7), found: (Pair & { score: number })[] = [];
	// (never the same thing said two ways)
	const topic = (t: string) => t.replace(/\b(not|same|different|No|Exactly|\d+|on the|teams?|good|evil)\b/g, '').replace(/\s+/g, ' ').slice(0, 24);
	for (const a of said) for (const b of said) {
		if (a === b || topic(a.text) === topic(b.text)) continue;
		if (must === 'lie' ? a.true || b.true : must === 'truth' ? !a.true || b.true : a.text > b.text && a.true === b.true || !a.true && b.true) continue;
		const score = (a.true ? a.tells : -a.tells) + (b.true ? b.tells : -b.tells);
		const why = a.true && b.true ? 'Two truths: they will throw one of them away.' : !a.true && !b.true ? 'Two lies: whichever they believe, they are wrong.' : a.tells > b.tells + 0.4 ? 'The truth tells more than the lie.' : b.tells > a.tells + 0.4 ? 'The lie is the more tempting of the two.' : 'Neither stands out.';
		found.push({ says: r() < 0.5 ? [a, b] : [b, a], lean: 'neutral', why, score });
	}
	const by: Record<Lean, Pair[]> = { good: [], neutral: [], evil: [] };
	if (!found.length) return by;
	const scores = found.map((p) => p.score), lo = Math.min(...scores), hi = Math.max(...scores), mid = must === 'truth' ? 0 : (lo + hi) / 2, band = (hi - lo) * 0.17;
	for (const p of found) p.lean = Math.abs(p.score - mid) <= band ? 'neutral' : p.score > mid ? 'good' : 'evil';
	for (const lean of G.LEANS) {
		// (no statement twice among those offered together)
		const used = new Set<string>(), few = found.filter((p) => p.lean === lean).sort(() => r() - 0.5);
		for (const p of few) if (by[lean].length < 3 && !p.says.some((s) => used.has(s.text))) { p.says.forEach((s) => used.add(s.text)); by[lean].push(p); }
	}
	return by;
}

export interface Advised { text: string; lean: Lean; why: string; }
/** Advice for the Fisherman: pointed (helps good), gentle (neither way), or, for the drunk and poisoned, misleading. */
export function fisherAdvice(state: GameState, to: SeatId, seed: number, must: G.Advice['must']): Record<Lean, Advised[]> {
	const r = rng(seed + 13), some = <T>(xs: T[]) => [...xs].sort(() => r() - 0.5), nm = (id: SeatId) => state.seats[id].name;
	const others = state.order.filter((id) => id !== to), alive = others.filter((id) => state.seats[id].alive), evil = (id: SeatId) => state.seats[id].alignment === 'evil', team = (id: SeatId) => G.teamOf(state, state.seats[id].character);
	const bad = some(alive.filter(evil)), good = some(alive.filter((id) => !evil(id))), demon = bad.find((id) => team(id) === 'demon'), minion = bad.find((id) => team(id) === 'minion'), healthy = good.filter((id) => !G.isDroisoned(state, id) && team(id) === 'townsfolk'), sick = good.filter((id) => G.isDroisoned(state, id) && team(id) !== 'outsider');
	const by: Record<Lean, Advised[]> = { good: [], neutral: [], evil: [] }, say = (lean: Lean, text: string, why: string, ok = true) => { if (ok) by[lean].push({ lean, text, why }); };
	const true_ = must !== 'lie', false_ = must !== 'truth';
	if (true_) {
		if (demon !== undefined) { say('good', `Execute ${nm(demon)}.`, `${nm(demon)} is the Demon: as strong as advice gets.`); say('good', `Whatever ${nm(demon)} has told you, ask how they know it.`, 'It points at the Demon without saying so.'); }
		if (minion !== undefined) say('good', `Do not trust ${nm(minion)}.`, `${nm(minion)} is a Minion.`);
		if (healthy.length) say('good', `Build on what ${nm(healthy[0])} knows.`, `${nm(healthy[0])} is good, sober and healthy.`);
		if (sick.length) say('good', `Something is wrong with what ${nm(sick[0])} has been told.`, `${nm(sick[0])} is drunk or poisoned.`);
		if (healthy.length > 1) say('neutral', `${nm(healthy[0])} and ${nm(healthy[1])} should compare notes.`, 'Both are good. It asks for work, and gives no answer.');
		const mix = bad.length && good.length ? some([bad[0], good[0]]) : [];
		if (mix.length) say('neutral', `Look harder at ${nm(mix[0])} and ${nm(mix[1])}.`, `One is evil (${nm(bad[0])}) and one is good.`);
		say('neutral', 'Someone here is keeping quiet for the wrong reasons. Go round the circle and hear from everybody.', 'Sound advice in any game.');
		say('neutral', 'Do not let a day pass without an execution.', 'Each one is a chance at the Demon.', alive.length > 4);
		const dead = others.filter((id) => !state.seats[id].alive);
		say('evil', 'Save your votes for the final day.', 'True enough, and it gives nothing away.');
		say('evil', dead.length ? 'Think again about how the dead came to die.' : 'Watch who is slow to share what they know.', 'Vague: it helps evil only by helping good so little.');
	}
	if (false_) {
		if (good.length) { say('evil', `Execute ${nm(good[0])}.`, `Misleading: ${nm(good[0])} is good.`); }
		if (good.length > 1) say('evil', `Do not trust ${nm(good[1])}.`, `Misleading: ${nm(good[1])} is good.`);
		if (demon !== undefined) say('evil', `${nm(demon)} is worth protecting.`, `Misleading: ${nm(demon)} is the Demon.`);
		if (minion !== undefined) say('evil', `Build on what ${nm(minion)} knows.`, `Misleading: ${nm(minion)} is a Minion.`);
		if (!true_ && bad.length && good.length) say('neutral', `${nm(bad[0])} and ${nm(good[0])} should compare notes.`, 'It hides that one of them is evil.');
		if (!true_ && good.length) say('good', `Look harder at ${nm(good[0])}.`, `Misleading, but mildly: ${nm(good[0])} is good and can answer for themselves.`);
	}
	for (const lean of G.LEANS) by[lean] = by[lean].slice(0, 4);
	return by;
}
