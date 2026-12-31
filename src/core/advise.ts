/**
 * advise.ts - what the Storyteller might say to someone who learns something at night: every answer of the right
 * shape, each judged true or false by the rules (judgeInfo) and weighed for whom it helps.
 *
 * The weighing asks two things of an answer: whom does it cast suspicion on, and whom does it clear? Suspicion on an
 * evil player and trust in a good one help good; the other way about helps evil. A number that is right helps good,
 * and one that is wrong misleads. Answers are then sorted against one another, not against an ideal: "helps evil"
 * for a sober player is the true answer that gives good least.
 *
 * Only what may be said is offered: the truth to the sober and healthy, something false under a working Vortox,
 * anything at all to the drunk and poisoned.
 */
import type { CharacterId, GameState, Info, SeatId } from './types.ts';
import { baseComposition, charDef, charactersOfTeam, getScript, teamAlignment } from './script.ts';
import { possibleAnswers, trio } from './suggest.ts';
import { afterGoon, clockwiseFrom, offFor, judgeInfo, livingNeighbours, PAIR_ROLE_TEAM, registrations, teamOf, vortoxForces } from './rules.ts';

export type Lean = 'neutral' | 'good' | 'evil';
export const LEANS: readonly Lean[] = ['good', 'neutral', 'evil'];

export interface Candidate {
	lean: Lean;
	truthful: boolean;
	info: Info;
	/** In a sentence or two: true or not, and what it will do. */
	why: string;
}

export interface Advice {
	/** What the rules ask: the truth, something false (the Vortox), or whatever the Storyteller likes. */
	must: 'truth' | 'lie' | 'any';
	/** The answers by whom they help, the most telling first, each unlike the ones before it. */
	by: Record<Lean, Candidate[]>;
	/** The one thing that may be said, when there is no choice to make. */
	only: Candidate | null;
}

/** What the Storyteller's record knows that the state does not. */
export interface Known {
	/** How many abilities have gone wrong since dawn (the Mathematician). */
	wrong?: number;
	/** What this player has been told before by the same ability. */
	before?: Info[];
}

/** Characters shown in an answer that is not possible at this table are left out: nobody would believe them. */
function answers(state: GameState, role: string, to: SeatId, chosen: SeatId[]): Info[] {
	const script = getScript(state.scriptId), others = clockwiseFrom(state, to).filter((id) => id !== to);
	const numbers = (from: number, last: number): Info[] => Array.from({ length: Math.max(0, last - from + 1) }, (_, i) => ({ kind: 'number', value: from + i }));
	// (a Traveller is not on the script, and is seen as what they are)
	const named = (id: SeatId): CharacterId[] => [...new Set([...script.characters.map((c) => c.id), state.seats[id].character])];
	const evils = state.seats.filter((s) => s.alignment === 'evil').length;
	const good = script.characters.filter((c) => teamAlignment(c.team) === 'good').map((c) => c.id);
	if (role in PAIR_ROLE_TEAM) {
		// (never their own character: "one of these is the Washerwoman" tells the Washerwoman nothing)
		const chars = charactersOfTeam(script, PAIR_ROLE_TEAM[role]).map((c) => c.id).filter((c) => c !== role);
		const out: Info[] = role === 'librarian' ? [{ kind: 'none' }] : [];
		others.forEach((a, i) => others.slice(i + 1).forEach((b) => { for (const character of chars) out.push({ kind: 'pair', players: a < b ? [a, b] : [b, a], character }); }));
		return out;
	}
	switch (role) {
		case 'chef': return numbers(0, Math.max(1, evils));
		case 'empath': return numbers(0, Math.min(2, livingNeighbours(state, to).length));
		case 'clockmaker': return numbers(1, Math.floor(state.order.length / 2));
		case 'oracle': return numbers(0, state.seats.filter((s) => !s.alive).length);
		case 'juggler': return numbers(0, Math.max(1, state.effects.filter((e) => e.kind === 'juggled' && e.by === to).length));
		case 'mathematician': return numbers(0, Math.min(4, state.seats.length));
		case 'fortune-teller': return chosen.length === 2 ? [true, false].map((yes): Info => ({ kind: 'fortune', players: [chosen[0], chosen[1]], yes })) : [];
		case 'undertaker': return state.lastExecution ? named(state.lastExecution.seat).map((c): Info => ({ kind: 'character', character: c })) : [];
		case 'ravenkeeper': return chosen.length === 1 ? named(chosen[0]).map((c): Info => ({ kind: 'reveal', player: chosen[0], character: c })) : [];
		case 'grandmother': return others.flatMap((player) => good.filter((c) => c !== role).map((character): Info => ({ kind: 'reveal', player, character })));
		case 'noble': return possibleAnswers(state, role, to, chosen);
		case 'godfather': case 'godfather-info': {
			const all = charactersOfTeam(script, 'outsider').map((c) => c.id).slice(0, 6);
			return Array.from({ length: 1 << all.length }, (_, m): Info => ({ kind: 'characters', characters: all.filter((_c, i) => m >> i & 1) })).filter((i) => i.kind === 'characters' && i.characters.length <= 3);
		}
		case 'village-idiot': return chosen.length === 1 ? possibleAnswers(state, role, to, chosen) : [];
		case 'dreamer': return chosen.length === 1 ? possibleAnswers(state, role, to, chosen) : [];
		case 'seamstress': case 'chambermaid': return chosen.length === 2 ? possibleAnswers(state, role, to, chosen) : [];
	}
	return possibleAnswers(state, role, to, chosen);
}

/** What one answer does for good (above 0) or for evil, and why in a few words. */
function weigh(state: GameState, role: string, to: SeatId, info: Info, truthful: boolean, known: Known): { score: number; does: string } {
	const seat = (id: SeatId) => state.seats[id], name = (id: SeatId) => seat(id).name, evil = (id: SeatId) => seat(id).alignment === 'evil';
	const called = (c: CharacterId) => charDef(getScript(state.scriptId), c).name;
	// The Demon counts for most, an Outsider for a little less than a Townsfolk, the dead for less again.
	const worth = (id: SeatId) => ({ demon: 1.6, minion: 1, outsider: 0.8 } as Record<string, number>)[teamOf(state, seat(id).character)] ?? 1;
	const matters = (id: SeatId) => worth(id) * (seat(id).alive ? 1 : 0.6);
	const suspect = (ids: SeatId[]) => ids.reduce((n, id) => n + matters(id) * (evil(id) ? 1 : -1), 0), clear = (ids: SeatId[]) => -suspect(ids);
	const list = (ids: SeatId[]) => ids.map(name).join(' and ');
	const parts = (ids: SeatId[]) => ({ bad: ids.filter(evil), fine: ids.filter((x) => !evil(x)) });
	/** A count: right, or out by so many. */
	const count = (value: number, real: number, low: string, high: string) => value === real ? { score: 1, does: 'It is how things stand.' } : { score: -Math.abs(value - real), does: value < real ? low : high };
	const holds = (id: SeatId, c: CharacterId) => seat(id).character === c;

	switch (info.kind) {
		case 'none': {
			const real = state.seats.some((s) => teamOf(state, s.character) === 'outsider');
			return real ? { score: -1.5, does: 'It hides an Outsider: whoever claims one looks like a liar.' } : { score: 1, does: 'Anyone claiming an Outsider is lying.' };
		}
		case 'pair': {
			const { bad, fine } = parts(info.players), right = info.players.some((x) => holds(x, info.character)), c = called(info.character);
			if (PAIR_ROLE_TEAM[role] === 'minion') {
				const score = suspect(info.players) + (right ? 0.4 : 0);
				return { score, does: !fine.length ? 'Both are evil: either guess catches someone.' : !bad.length ? `Both are good: suspicion falls on ${list(fine)}.` : `Suspicion is split between ${name(bad[0])} (evil) and ${name(fine[0])} (good).` };
			}
			const score = clear(info.players) + (right ? 0.4 : bad.length ? -0.5 : -0.9);
			const claim = fine.length && !bad.length && !right ? ` Neither is the ${c}, so both will seem to be hiding something.` : '';
			return { score, does: !bad.length ? `Both are good: no cover handed to evil.${claim}` : !fine.length ? `Both are evil: one of them can claim the ${c}.` : `${name(bad[0])} is evil and can claim the ${c}.` };
		}
		case 'trio': {
			const { bad } = parts(info.players), demon = info.players.some((x) => teamOf(state, seat(x).character) === 'demon');
			return bad.length > 1 ? { score: 2, does: `${bad.length} of the three are evil: a rich place to look.` } : !bad.length ? { score: -2, does: 'All three are good: suspicion falls on the innocent.' }
				: demon ? { score: 1.2, does: `The evil one is ${name(bad[0])}, the Demon.` } : { score: 0.2, does: `The evil one is ${name(bad[0])}, a Minion: the trail leads away from the Demon.` };
		}
		case 'number': {
			if (role === 'chef') {
				const o = state.order, real = o.filter((id, i) => evil(id) && evil(o[(i + 1) % o.length])).length;
				return count(info.value, real, 'It hides evil players sitting together.', 'It sets good to look for evil neighbours who are not there.');
			}
			if (role === 'empath') {
				const n = livingNeighbours(state, to), real = n.filter(evil).length;
				return count(info.value, real, `It clears ${list(n.filter(evil)) || 'their neighbours'}.`, `It casts suspicion on ${list(n.filter((x) => !evil(x)))}.`);
			}
			if (role === 'clockmaker') {
				const o = state.order, at = (id: SeatId) => o.indexOf(id), minions = state.seats.filter((s) => teamOf(state, s.character) === 'minion'), demon = state.seats.find((s) => teamOf(state, s.character) === 'demon');
				const real = demon && minions.length ? Math.min(...minions.map((m) => { const d = Math.abs(at(m.id) - at(demon.id)); return Math.min(d, o.length - d); })) : 0;
				return real ? count(info.value, real, 'They will look for a Minion too close to the Demon.', 'They will look for a Minion too far from the Demon.') : { score: 0, does: '' };
			}
			if (role === 'oracle') return count(info.value, state.seats.filter((s) => !s.alive && s.alignment === 'evil').length, 'Good will think they have yet to catch anyone.', 'Good will think more evil players are dead than are: they may relax.');
			if (role === 'juggler') return count(info.value, state.effects.filter((e) => e.kind === 'juggled' && e.by === to && seat(e.target).character === e.note).length, 'It throws doubt on guesses that were right.', 'It backs up guesses that were wrong.');
			if (role === 'mathematician' && known.wrong !== undefined) return count(info.value, known.wrong, `By the record ${known.wrong} went wrong: good will trust what they should not.`, `By the record ${known.wrong} went wrong: good will doubt what is sound.`);
			return { score: 0, does: role === 'mathematician' ? 'How many went wrong is yours to judge.' : '' };
		}
		case 'fortune': {
			const demon = info.players.find((x) => teamOf(state, seat(x).character) === 'demon');
			if (!info.yes) return { score: clear(info.players), does: demon !== undefined ? `It hides the Demon, ${name(demon)}.` : 'Neither is the Demon, and now they know it.' };
			const herring = state.redHerring !== null && info.players.includes(state.redHerring) && demon === undefined;
			return { score: suspect(info.players), does: herring ? `${name(state.redHerring!)} is the red herring.` : demon !== undefined ? `${name(demon)} is the Demon.` : `It frames ${list(info.players)}.` };
		}
		// (what it says to one who does not know what was asked is anybody's guess)
		case 'riddle': return { score: 0, does: 'They do not know what it means, yet.' };
		case 'winning': {
			const left = state.seats.filter((x) => x.alive && !x.traveller), m = (left.length - 3) / 2 - 0.85 * left.filter((x) => evil(x.id)).length, real = m < -1 ? 'evil' : m > 0 ? 'good' : 'neither';
			return info.side === real ? { score: 0.6, does: 'By the numbers alone, that is how it stands.' } : info.side === 'neither' ? { score: 0, does: 'It gives little away.' } : info.side === 'good' ? { score: -0.8, does: 'Good will take their time.' } : { score: 0.2, does: 'Good will feel they must act.' };
		}
		case 'character': if (role === 'pixie') {
			const held = state.seats.find((x) => x.id !== to && x.character === info.character);
			return held ? { score: 0.4 + 0.1 * (info.character.length % 5), does: `${held.name} is that. If they die, and the Pixie has pretended well, the ability passes on.` } : { score: -0.6, does: 'Nobody is that: they will pretend for nothing.' };
		}
		if (role === 'king') {
			const who = state.seats.find((x) => x.alive && x.character === info.character), foe = teamAlignment(charDef(getScript(state.scriptId), info.character).team) === 'evil';
			if (!who) return foe ? { score: -0.6, does: `Good will look for a ${called(info.character)} who is not there.` } : { score: state.bluffs.includes(info.character) ? -2 : -1, does: `Whoever claims the ${called(info.character)} will be believed.` };
			return foe ? { score: 1.2, does: `Good will know there is a ${called(info.character)} alive.` } : { score: who.id === to ? -0.5 : 0.8, does: who.id === to ? 'They know that already.' : `It backs ${name(who.id)}\u2019s claim.` };
		}
		// (falls through: the Undertaker's)
		case 'reveal': {
			const id = info.kind === 'reveal' ? info.player : state.lastExecution!.seat, shown = teamAlignment(charDef(getScript(state.scriptId), info.character).team);
			if (holds(id, info.character)) return { score: evil(id) ? 2.4 : 2, does: evil(id) ? `${name(id)} is caught.` : `${name(id)} can be trusted.` };
			if (evil(id)) return shown === 'evil' ? { score: 1.2, does: `${name(id)} still looks evil, but as another character.` } : { score: (state.bluffs.includes(info.character) ? -2.2 : -1.8) * worth(id), does: `It clears ${name(id)}, who is evil${state.bluffs.includes(info.character) ? ', with one of the Demon\u2019s bluffs' : ''}.` };
			return shown === 'evil' ? { score: -2, does: `It frames ${name(id)}, who is good.` } : { score: -0.4, does: `${name(id)} still looks good, but their claim will not match.` };
		}
		case 'dream': {
			const [g, e] = info.characters, right = holds(info.player, g) || holds(info.player, e), taken = (c: CharacterId) => state.seats.some((s) => s.character === c);
			// The other character does the persuading: a bluff nobody else claims covers evil, one held by someone else gives them away.
			if (evil(info.player)) return right ? (taken(g) ? { score: 1.4, does: `Someone else is the ${called(g)}, so ${name(info.player)} is given away.` } : { score: state.bluffs.includes(g) ? -0.4 : 0.2, does: `Nobody else is the ${called(g)}: ${name(info.player)} can claim it.` }) : { score: -1.6, does: `${name(info.player)} is neither: good is sent the wrong way.` };
			return right ? (taken(e) ? { score: 0.3, does: `The ${called(e)} is in play, so ${name(info.player)} may still be doubted.` } : { score: 1.2, does: `The ${called(e)} is not in play: ${name(info.player)} should come out clean.` }) : { score: -1.8, does: `${name(info.player)} is neither: what they claim will look false.` };
		}
		case 'yesno': return { score: truthful ? 1 : -1, does: truthful ? 'It is how things stand.' : info.yes ? 'Good will suspect someone among them who is innocent.' : 'It clears the guilty.' };
		case 'same': {
			const [a, b] = info.players, real = evil(a) === evil(b);
			return info.yes === real ? { score: 1, does: `They are ${real ? 'on the same team' : 'on different teams'}.` } : { score: -1, does: info.yes ? 'It ties a good player to an evil one.' : 'It drives a wedge between two on the same side.' };
		}
		case 'woke': return { score: truthful ? 1 : -1, does: truthful ? 'It is how the night went.' : 'What those two claim will not fit.' };
		case 'seen': {
			const p = info.player;
			if (role === 'bounty-hunter') return evil(p) ? { score: worth(p), does: `${name(p)} is evil.` } : { score: -1.4 * worth(p), does: `It frames ${name(p)}, who is good.` };
			if (role === 'choirboy') return teamOf(state, seat(p).character) === 'demon' ? { score: 2.6, does: `${name(p)} is the Demon.` } : evil(p) ? { score: 0.6, does: `${name(p)} is a Minion, not the Demon.` } : { score: -2, does: `It frames ${name(p)}, who is good.` };
			if (role === 'steward') return evil(p) ? { score: -1.8 * worth(p), does: `It clears ${name(p)}, who is evil.` } : { score: worth(p), does: `${name(p)} can be trusted.` };
			if (role === 'high-priestess') return evil(p) ? { score: 1.2 * matters(p), does: `${name(p)} is evil: a talk may show it.` } : { score: seat(p).alive ? 0.2 : -0.2, does: `${name(p)} is good.` };
			return { score: 0, does: `${name(p)} is of the ${teamOf(state, seat(p).character)} kind.` };
		}
		case 'side': if (role === 'cult-leader') return { score: info.good ? 0.5 : -0.5, does: info.good ? 'They are good now.' : 'They are evil now.' }; return info.good === !evil(info.player) ? { score: worth(info.player), does: 'It is how things stand.' } : { score: -1.6 * worth(info.player), does: info.good ? `It clears ${name(info.player)}, who is evil.` : `It frames ${name(info.player)}, who is good.` };
		case 'way': return { score: truthful ? 0.6 : -0.6, does: truthful ? 'It is how they sit.' : 'They will look the wrong way.' };
		case 'players': {
			if (role === 'knight') { const { bad } = parts(info.players), demon = info.players.some((x) => teamOf(state, seat(x).character) === 'demon'); return demon ? { score: -2.2, does: 'It clears the Demon.' } : bad.length ? { score: -0.4, does: `${name(bad[0])} is a Minion, and may pass for good.` } : { score: 0.8, does: 'Both are good.' }; }
			const { bad, fine } = parts(info.players), demon = info.players.find((x) => teamOf(state, seat(x).character) === 'demon');
			return { score: suspect(info.players), does: demon !== undefined ? (fine.length ? `${name(demon)} is the Demon; ${name(fine[0])} is good and will share the blame.` : `${name(demon)} is the Demon, and the other is evil too.`) : bad.length ? 'The Demon is neither, though one is evil.' : `It frames ${list(info.players)}, who are good.` };
		}
		case 'secret': return { score: 0, does: '' };
		case 'characters': return { score: truthful ? -1 : 1, does: truthful ? 'Evil knows which claims to believe.' : 'Evil will trust the wrong claims.' };
	}
}

/** The same question put before, and another answer given. */
function against(info: Info, before: Info[]): boolean {
	const q = (i: Info) => 'players' in i && (i.kind === 'fortune' || i.kind === 'same') ? i.kind + [...i.players].sort().join() : i.kind === 'reveal' || i.kind === 'side' ? i.kind + i.player : '';
	return !!q(info) && before.some((b) => q(b) === q(info) && JSON.stringify(b) !== JSON.stringify(info) && (!('yes' in b) || !('yes' in info) || b.yes !== info.yes));
}

/** All that might be said, sorted by whom it helps. `chosen` is whom they chose, for those who choose before they learn. */
export function advise(asNow: GameState, role: string, to: SeatId, chosen: SeatId[] = [], known: Known = {}): Advice {
	// Choosing the Goon first tonight makes them drunk (and turns the Goon) before they learn anything.
	const state = afterGoon(asNow, role, to, chosen), lying = vortoxForces(state, to, role), any = offFor(state, to, role) && !lying;
	const must: Advice['must'] = lying ? 'lie' : any ? 'any' : 'truth', by: Advice['by'] = { good: [], neutral: [], evil: [] };
	// (what a player on evil's side learns is evil's gain)
	const side = state.seats[to].alignment === 'evil' && role !== 'godfather' && role !== 'godfather-info' ? -1 : 1;
	const all: (Candidate & { score: number; who: string; turn: number })[] = [];
	const met = new Set<string>();
	const last = known.before?.at(-1), kindOf = (id: SeatId) => teamOf(state, state.seats[id].character);
	for (const info of answers(state, role, to, chosen)) {
		// The Balloonist: never two of a kind on nights together.
		if (role === 'balloonist' && must === 'truth' && last?.kind === 'seen' && info.kind === 'seen' && kindOf(last.player) === kindOf(info.player)) continue;
		const key = JSON.stringify(info); if (met.has(key)) continue; met.add(key);
		const v = judgeInfo(state, to, role, info);
		if (!v.wellFormed || (must === 'truth' && !v.truthful) || (must === 'lie' && v.truthful)) continue;
		const w = weigh(state, role, to, info, v.truthful, known), off = known.before && against(info, known.before);
		// True only because a Spy or a Recluse (or another who may) registers as something else.
		const ids = 'players' in info ? info.players : 'player' in info ? [info.player] : [], shown = 'character' in info ? [info.character] : [];
		const passing = v.truthful && shown.length ? (ids.length ? ids : [state.lastExecution?.seat ?? to]).find((x) => registrations(state, x).characters.includes(shown[0]) && !ids.some((y) => state.seats[y].character === shown[0]) && state.seats[x].character !== shown[0]) : undefined;
		const why = `${v.truthful ? (passing !== undefined ? `True if ${state.seats[passing].name} registers as the ${charDef(getScript(state.scriptId), shown[0]).name}.` : 'True.') : 'False.'}${w.does ? ' ' + w.does : ''}${off ? ' They were told otherwise before: they may work out that something is wrong.' : ''}`;
		all.push({ lean: 'neutral', truthful: v.truthful, info, why, score: w.score * side - (off ? 0.3 : 0), who: ids.join(), turn: mix(`${to}${state.night?.n ?? 0}${JSON.stringify(info)}`) });
	}
	if (!all.length) return { must, by, only: null };
	const bare = ({ lean, truthful, info, why }: Candidate): Candidate => ({ lean, truthful, info, why });
	if (all.length === 1) { by.neutral = [bare(all[0])]; return { must, by, only: by.neutral[0] }; }
	const scores = all.map((c) => c.score), lo = Math.min(...scores), hi = Math.max(...scores), mid = (lo + hi) / 2, band = (hi - lo) * 0.17;
	for (const c of all) c.lean = hi - lo < 0.05 || Math.abs(c.score - mid) <= band ? 'neutral' : c.score > mid ? 'good' : 'evil';
	// With nothing in the middle, what moves the game least of the rest stands there, if its own side can spare it.
	if (!all.some((c) => c.lean === 'neutral')) {
		const spare = (lean: Lean) => new Set(all.filter((c) => c.lean === lean).map((c) => c.score.toFixed(2))).size > 1;
		const near = all.filter((c) => spare(c.lean)).sort((a, b) => Math.abs(a.score - mid) - Math.abs(b.score - mid))[0];
		if (near) { const s = near.score.toFixed(2), l = near.lean; for (const c of all) if (c.lean === l && c.score.toFixed(2) === s) c.lean = 'neutral'; }
	}
	for (const lean of LEANS) {
		const pull = (c: { score: number }) => (lean === 'good' ? -c.score : lean === 'evil' ? c.score : Math.abs(c.score - mid));
		by[lean] = varied(all.filter((c) => c.lean === lean).sort((a, b) => Math.round((pull(a) - pull(b)) * 2.5) || a.turn - b.turn)).map(bare);
	}
	return { must, by, only: null };
}

/** The same answers in another order: each unlike those before it, in whom it names, what it calls them and whether it is true. At most a dozen. */
function varied<T extends Candidate & { who: string }>(from: T[]): T[] {
	const left = [...from], out: T[] = [], used = new Map<string, number>(), marks = (c: T) => [...c.who.split(',').filter(Boolean).map((x) => 'p' + x), 'character' in c.info ? 'c' + c.info.character : '', 'characters' in c.info ? 'c' + c.info.characters.join() : '', 't' + c.truthful].filter(Boolean);
	while (left.length && out.length < 12) {
		let best = 0, low = Infinity;
		left.forEach((c, i) => { const n = i / 12 + marks(c).reduce((k, m) => k + (used.get(m) ?? 0) * (m[0] === 't' ? 0.6 : 1), 0); if (n < low) { low = n; best = i; } });
		const [c] = left.splice(best, 1);
		out.push(c);
		for (const m of marks(c)) used.set(m, (used.get(m) ?? 0) + 1);
	}
	return out;
}

/** A number from some text, the same each time: what is offered first changes from night to night, not from look to look. */
function mix(text: string): number { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; }

/** Every answer offered, in one list: a few of each lean. */
export function infoCandidates(state: GameState, role: string, to: SeatId, chosen: SeatId[] = []): Candidate[] {
	const { by } = advise(state, role, to, chosen);
	return [by.neutral, by.good, by.evil].flatMap((l) => l.slice(0, 4));
}

/** How the game stands, from who is left: which side is ahead, and what a kind Storyteller might lean towards. */
export function standing(state: GameState): { ahead: Lean; lean: Lean; says: string } {
	const at = state.seats.filter((s) => s.alive && !s.traveller), evil = at.filter((s) => s.alignment === 'evil').length, good = at.length - evil, n = state.seats.filter((s) => !s.traveller).length;
	const base = baseComposition(Math.min(15, Math.max(5, n))), first = (base.minion + base.demon) / Math.max(1, n), now = evil / Math.max(1, at.length);
	const ahead: Lean = at.length === n ? 'neutral' : now > first * 1.28 ? 'evil' : now < first * 0.85 ? 'good' : 'neutral';
	const left = `${good} good and ${evil} evil alive`;
	return ahead === 'neutral' ? { ahead, lean: 'neutral', says: `${left}: an even game.` } : { ahead, lean: ahead === 'evil' ? 'good' : 'evil', says: `${left}: ${ahead} is ahead. Helping ${ahead === 'evil' ? 'good' : 'evil'} keeps it close.` };
}
