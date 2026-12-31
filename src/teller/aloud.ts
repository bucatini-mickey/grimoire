/**
 * aloud.ts - what players do in the middle of the day with the Storyteller who is nobody: the Klutz and the Moonchild
 * choose, the Juggler and the Gossip speak, the Savant, the Artist and the Fisherman come to be told something; and
 * those who must be mad about something are listened to.
 *
 * Everything is tapped, not said, so that it can be judged: a player, and what is said of them. Anybody may use the
 * public ones, true or not, and everyone hears the same either way. Pure: who asks and who is told is the page's.
 */
import * as G from '../core/index.ts';
import type { Heat, Rule, CharacterId, Command, GameState, Lean, SeatId } from '../core/index.ts';
import { fisherAdvice, savantPairs } from '../ui/helpers.ts';
import type { Said } from '../ui/helpers.ts';
import { leaning, rule } from './teller.ts';
import type { Scheme } from './teller.ts';

/** Something said of a player: a side, a kind, or a character. */
export const KINDS = ['evil', 'good', 'demon', 'minion', 'outsider', 'townsfolk'] as const;
export const KIND_WORDS: Record<string, string> = { evil: 'evil', good: 'good', demon: 'the Demon', minion: 'a Minion', outsider: 'an Outsider', townsfolk: 'a Townsfolk' };
/** One that may be used now. `mine`: it is their own, as they know themselves; else they would be pretending. */
export interface Power { role: CharacterId; mine: boolean; /** Not to call a cult, but to join this player's. */ joins?: SeatId; /** A Cannibal's to try, in private: it may be what they ate. */ tries?: boolean; /** How many players it takes. */ takes?: number }
export interface PowerUse { role: CharacterId; who?: SeatId; is?: string; guesses?: { player: SeatId; character: CharacterId }[]; /** The Alsaahir's whole guess. */ minions?: SeatId[]; demons?: SeatId[]; /** The Amnesiac's guess at their own ability; and whom they use one on, that is used by day. */ guess?: Rule; whom?: SeatId[] }
/** What the page keeps between one use and the next. */
export interface Memo { used?: string[]; /** How far into what was said it has listened for a word or a phrase. */ heardTo?: number; /** Whom each player points at, after the Boomdandy. */ points?: Record<number, SeatId>; /** Who each player takes themselves to be, and since which day. */ since?: Record<number, [CharacterId, number]> }
/** What a player is told, in words and (for a made-up player) in parts. */
export interface Told { role: CharacterId; lines: string[]; who?: SeatId; is?: string; yes?: boolean; says?: Said[]; mad?: CharacterId; /** How near an Amnesiac's guess was; and what an ability used by day said, of whom. */ heat?: Heat; guess?: Rule; answer?: { players: SeatId[]; text: string } }
export interface Outcome { /** Said in front of everybody, in these words and no others. */ says?: string; cmds: Command[]; /** For everyone. */ aloud?: { title: string; lines: string[] }; /** For whoever used it. */ told?: Told }

/** (not for the script's sheet: how an ability used by day is asked for) */
const PUBLIC = ['mayor', 'klutz', 'moonchild', 'juggler', 'gossip', 'psychopath', 'alsaahir', 'vizier', 'boomdandy', 'magician', 'alchemist', 'yaggababble'], PRIVATE = ['savant', 'artist', 'fisherman', 'puzzlemaster'], EATS = ['savant', 'artist', 'fisherman'];
export const POWERS = [...PUBLIC, ...PRIVATE];

/** Each morning: who has become somebody else since the last. */
export function wakeUp(s: GameState, m: Memo) {
	const n = s.day?.n ?? 1, since = (m.since ??= {});
	for (const x of s.seats) if (since[x.id]?.[0] !== x.believes) since[x.id] = [x.believes, n];
}

export function powersOf(s: GameState, by: SeatId, m: Memo): Power[] {
	const x = s.seats[by], day = s.day, on = (id: string) => G.getScript(s.scriptId).characters.some((c) => c.id === id), used = (k: string) => !!m.used?.includes(`${k}:${by}`);
	if (s.phase.kind !== 'day' || !x || x.traveller || !day || day.nominations.some((n) => n.votes === null)) return [];
	const out: Power[] = [], add = (role: string, ok: boolean) => { if (ok && on(role)) out.push({ role, mine: G.uses(s, by, role), ...(PRIVATE.includes(role) && !G.uses(s, by, role) ? { tries: true } : {}) }); };
	const dead = !x.alive && !x.undead;
	// After the Boomdandy there is only the pointing.
	if (s.boom) return m.points?.[by] === undefined ? [{ role: 'boomdandy', mine: true }] : [];
	add('psychopath', x.alive && day.stage === 'discussion' && !day.struck?.includes(by));
	add('alsaahir', x.alive && !day.accused?.includes(by));
	if (x.alive && G.uses(s, by, 'vizier')) add('vizier', day.executed === null && !!day.nominations.length && !day.forced?.includes(day.nominations.length - 1));
	// The Magician's guess at the Wraith; the Yaggababble's phrase, in front of everybody; and a word somebody said out of its hearing.
	if (on('wraith')) add('magician', x.alive && !day.guessedWraith?.includes(by));
	if (x.believes === 'alchemist' && G.GUESSED_BY_ALCHEMIST.has(x.gained?.character ?? '')) add('alchemist', x.alive && !day.guessedWraith?.includes(by));
	if (x.alive && x.believes === 'yaggababble' && G.secretOf(s, by) !== null) add('yaggababble', true);
	if (G.uses(s, by, 'mezepheles') && G.secretOf(s, by) !== null && !s.turning?.some((q) => q.by === by)) add('mezepheles', true);
	for (const k of ['klutz', 'moonchild']) add(k, dead && !used(k) && !s.spent.includes(`${by}:${k}`) && !s.effects.some((e) => e.kind === 'moonchild' && e.by === by && k === 'moonchild'));
	const first = x.believes === 'juggler' ? m.since?.[by]?.[1] ?? 1 : 1;
	add('juggler', x.alive && day.n === first && !s.spent.includes(`${by}:juggle`));
	add('cult-leader', x.alive && !day.cults?.some((c) => c.by === by));
	if (on('cult-leader')) for (const c of day.cults ?? []) if (c.by !== by && !c.joined.includes(by)) out.push({ role: 'cult-leader', mine: true, joins: c.by });
	if (x.believes === 'mayor' && G.hasAbility(s, by, 'mayor')) add('mayor', x.alive && G.rioting(s) && day.nominations.some((n) => n.riot));
	const own = x.alive && G.uses(s, by, 'amnesiac') ? G.riddleOf(s, by) : null;
	if (own?.rule && !day.riddled?.includes(by)) out.push({ role: 'amnesiac', mine: true });
	if (own?.rule?.when === 'day' && !day.asked?.includes(by)) out.push({ role: 'amnesiac-ask', mine: true, takes: G.ruleChooses(own.rule) });
	add('gossip', x.alive && !used('gossip@' + day.n));
	// (what is asked in private, nobody else sees: only for one who has it)
	if (x.alive) for (const k of PRIVATE) if (G.uses(s, by, k) || (x.believes === 'pixie' && x.eaten?.character === k)) add(k, !used(k === 'savant' ? k + '@' + day.n : k) && !(k === 'puzzlemaster' && s.spent.includes(`${by}:puzzlemaster`)));
	// (the Cannibal is not told whose ability they have: they may try any that is asked for, and see)
	if (x.alive && x.believes === 'cannibal' && x.eaten) for (const k of EATS) add(k, !used(tried(s, by, k)));
	return out;
}

/** One use of an ability by a Cannibal: once for each player eaten, or once a day. */
const tried = (s: GameState, by: SeatId, k: string) => (s.seats[by].believes !== 'cannibal' ? k === 'savant' ? `${k}@${s.day!.n}` : k : `${k}~${s.seats[by].eaten!.day}${k === 'savant' ? '@' + s.day!.n : ''}`);
/** Whether it is so: surely, as the Storyteller likes (somebody who may pass for something else), or not. */
export function holds(s: GameState, who: SeatId, is: string): 'yes' | 'may' | 'no' {
	if (!(KINDS as readonly string[]).includes(is)) { const may = G.registrations(s, who).characters; return !may.includes(is) ? 'no' : may.length === 1 ? 'yes' : 'may'; }
	const got = G.outcomes(s, { when: 'once', who: 'one', what: is as G.RuleWhat, how: 'any' }, who, [who]).filter((o) => o.truthful).map((o) => o.text);
	return got.length > 1 ? 'may' : got[0] === 'Yes' ? 'yes' : 'no';
}
const word = (s: GameState, is: string) => KIND_WORDS[is] ?? 'the ' + G.charDef(G.getScript(s.scriptId), is).name;
const mustSay = (s: GameState, id: SeatId, role: string): 'truth' | 'any' | 'lie' => (G.vortoxForces(s, id, role) ? 'lie' : G.offFor(s, id, role) || !G.hasAbility(s, id, role) ? 'any' : 'truth');
/** How often it tells the drunk and the poisoned what is so all the same. */
const HONEST: Record<Scheme, number> = { gentle: 0.5, fair: 0.25, sly: 0.12, devious: 0 };
const FALLS: Record<Lean, Lean[]> = { good: ['good', 'neutral', 'evil'], neutral: ['neutral', 'good', 'evil'], evil: ['evil', 'neutral', 'good'] };

export function useIt(s: GameState, by: SeatId, u: PowerUse, m: Memo, scheme: Scheme, r: () => number): Outcome | null {
	if (!powersOf(s, by, m).some((p) => p.role === u.role && (u.role !== 'cult-leader' || p.joins === u.who))) return null;
	const nm = (id: SeatId) => s.seats[id].name, me = nm(by), lean = leaning(s, scheme), use = (k: string) => { (m.used ??= []).push(`${k}:${by}`); };
	const real = (id?: SeatId): id is SeatId => id !== undefined && !!s.seats[id], script = G.getScript(s.scriptId), char = (c?: string): c is string => !!c && script.characters.some((x) => x.id === c);
	const saying = (is?: string): is is string => !!is && ((KINDS as readonly string[]).includes(is) || char(is));
	// A Cannibal who tries what they did not eat gets nothing (one who ate somebody evil always gets something).
	const x = s.seats[by];
	if (PRIVATE.includes(u.role) && x.believes === 'cannibal' && x.eaten && !x.eaten.evil && x.eaten.character !== u.role) { use(tried(s, by, u.role)); return { cmds: [], told: { role: 'cannibal', lines: [`You try the ${G.charDef(script, u.role).name}\u2019s ability.`, 'Nothing comes of it: that is not what you have.'] } }; }
	switch (u.role) {
		case 'klutz': case 'moonchild': {
			if (!real(u.who) || !s.seats[u.who].alive) return null;
			const cmd = rule(s, { type: u.role, by, target: u.who }, scheme, r);
			if (!cmd) return null;
			use(u.role);
			const over = G.perform(s, cmd), ends = over.ok && over.state.phase.kind === 'over';
			return { cmds: [cmd], aloud: { title: u.role === 'klutz' ? 'The Klutz?' : 'The Moonchild?', lines: [`${me} claims to be the ${u.role === 'klutz' ? 'Klutz' : 'Moonchild'}, and chooses ${nm(u.who)}.`, ...(ends || u.role === 'moonchild' ? [] : ['Nothing happens.'])] } };
		}
		case 'juggler': {
			const guesses = (u.guesses ?? []).filter((g, i, all) => real(g.player) && char(g.character) && all.findIndex((q) => q.player === g.player) === i).slice(0, 5);
			if (!guesses.length) return null;
			use('juggler');
			return { cmds: [{ type: 'juggle', by, guesses }], aloud: { title: 'The Juggler?', lines: [`${me} claims to be the Juggler.`, ...guesses.map((g) => `${nm(g.player)} is the ${G.charDef(script, g.character).name}.`)] } };
		}
		case 'mayor': return { cmds: [{ type: 'stop-riot', by }], aloud: { title: 'The Mayor', lines: [`${me} is the Mayor, and stops the riot.`] } };
		case 'psychopath': return real(u.who) ? { cmds: [{ type: 'psychopath', by, target: u.who }] } : null;
		case 'alsaahir': {
			const minions = (u.minions ?? []).filter(real), demons = (u.demons ?? []).filter(real), cmd = rule(s, { type: 'guess-evil', by, minions, demons }, scheme, r);
			return cmd && { cmds: [cmd] };
		}
		case 'magician': case 'alchemist': return real(u.who) && u.who !== by && s.seats[u.who].alive ? { cmds: [{ type: 'guess-wraith', by, target: u.who }] } : null;
		// (what is heard of it is the phrase, and nothing more: see `whispers`)
		case 'yaggababble': return { cmds: [{ type: 'said-secret', by, whose: by }], says: G.secretOf(s, by)! };
		// (whether whoever said it is good, they are not told)
		case 'mezepheles': {
			if (!real(u.who) || u.who === by) return null;
			const cmd: Command = { type: 'said-secret', by: u.who, whose: by };
			return { cmds: G.perform(s, cmd).ok ? [cmd] : [], told: { role: 'mezepheles', lines: [`Noted: ${nm(u.who)} said it.`, 'If they are the first good player to, they are evil from tonight.'] } };
		}
		case 'vizier': { const cmd = rule(s, { type: 'force-execution', by }, scheme, r); return cmd && { cmds: [cmd] }; }
		case 'boomdandy': {
			if (!real(u.who) || !s.seats[u.who].alive) return null;
			(m.points ??= {})[by] = u.who;
			const end = s.seats.every((q) => m.points![q.id] !== undefined) ? pointed(s, m, scheme, r) : null;
			return { cmds: end ? [end] : [] };
		}
		case 'cult-leader': {
			if (u.who === undefined) return { cmds: [{ type: 'cult', by }], aloud: { title: 'A cult', lines: [`${me} claims to be the Cult Leader, and asks everyone to join.`, 'If every good player joins, and it is true, the Cult Leader\u2019s team wins.'] } };
			return { cmds: [{ type: 'join-cult', by: u.who, seat: by }], aloud: { title: 'A cult', lines: [`${me} joins ${nm(u.who)}\u2019s cult.`] } };
		}
		case 'puzzlemaster': {
			if (!real(u.who) || !G.hasAbility(s, by, 'puzzlemaster')) return null;
			const cmd = rule(s, { type: 'guess-puzzle', by, target: u.who }, scheme, r) as (Command & { puzzleShown?: SeatId }) | null;
			if (!cmd || cmd.puzzleShown === undefined) return null;
			use('puzzlemaster');
			return { cmds: [cmd], told: { role: 'puzzlemaster', who: cmd.puzzleShown, is: 'demon', yes: true, lines: [`You say that ${nm(u.who)} is the one who is drunk. If you are right, this is the Demon:`, nm(cmd.puzzleShown)] } };
		}
		case 'gossip': {
			if (!real(u.who) || !saying(u.is)) return null;
			use('gossip@' + s.day!.n);
			const is = holds(s, u.who, u.is), so = is === 'yes' || (is === 'may' && lean !== 'good');
			return { cmds: G.hasAbility(s, by, 'gossip') ? [{ type: 'gossip', by, true: so }] : [], aloud: { title: 'Gossip', lines: [`${me} says: \u201c${nm(u.who)} is ${word(s, u.is)}.\u201d`] } };
		}
		case 'amnesiac': {
			const own = G.riddleOf(s, by)?.rule, g = u.guess;
			if (!own || !g || !(g.when in G.RULE_WHEN) || !(g.who in G.RULE_WHO) || !(g.what in G.RULE_WHAT) || !(g.how in G.RULE_HOW)) return null;
			const guess: Rule = { when: g.when, who: g.who, what: g.what, how: g.how }, is = G.heatOf(own, guess), must = mustSay(s, by, 'amnesiac'), at = G.HEATS.indexOf(is);
			// (a lie is a step away, or two: never the end of their guessing)
			const lies = G.HEATS.filter((h, i) => h !== is && h !== 'Bingo' && Math.abs(i - at) <= 2), heat = must === 'truth' || (must === 'any' && r() < HONEST[scheme]) ? is : lies[Math.floor(r() * lies.length)];
			return { cmds: [{ type: 'amnesiac-guess', by, text: G.sayRule(guess), rule: guess, heat }], told: { role: 'amnesiac', guess, heat, lines: ['You guess:', G.sayRule(guess), `${heat}.`] } };
		}
		case 'amnesiac-ask': {
			const own = G.riddleOf(s, by)?.rule, n = own ? G.ruleChooses(own) : 0, whom = [...new Set((u.whom ?? []).filter(real))].slice(0, n);
			if (!own || whom.length < n) return null;
			const must = mustSay(s, by, 'amnesiac'), all = G.outcomes(s, own, by, whom), want = must === 'truth' || (must === 'any' && r() < HONEST[scheme]), from = all.filter((o) => o.truthful === want), o = (from.length ? from : all)[Math.floor(r() * (from.length || all.length))];
			return { cmds: [{ type: 'amnesiac-ask', by, players: whom, text: o.text }], told: { role: 'amnesiac', answer: { players: whom, text: o.text }, lines: [...(n ? [`You ask about ${whom.map(nm).join(', ')}.`] : ['You ask.']), o.text] } };
		}
		case 'artist': {
			if (!real(u.who) || !saying(u.is)) return null;
			use(tried(s, by, 'artist'));
			const must = mustSay(s, by, 'artist'), is = holds(s, u.who, u.is), so = is === 'yes' || (is === 'may' && (lean === 'evil' ? r() < 0.6 : r() < 0.3));
			const yes = must === 'truth' ? so : must === 'lie' ? !so : r() < HONEST[scheme] ? so : !so;
			return { cmds: [], told: { role: 'artist', who: u.who, is: u.is, yes, lines: [`Is ${nm(u.who)} ${word(s, u.is)}?`, yes ? 'Yes.' : 'No.'] } };
		}
		case 'savant': {
			const by_ = savantPairs(s, by, Math.floor(r() * 1e6), mustSay(s, by, 'savant')), pair = FALLS[lean].map((l) => by_[l][0]).find(Boolean);
			if (!pair) return null;
			use(tried(s, by, 'savant'));
			return { cmds: [], told: { role: 'savant', says: pair.says.map((x) => x.said), lines: ['One of these is true, and one is false:', ...pair.says.map((x) => x.text)] } };
		}
		case 'fisherman': {
			const got = fisherAdvice(s, by, Math.floor(r() * 1e6), mustSay(s, by, 'fisherman')), a = FALLS[lean].flatMap((l) => got[l])[0];
			if (!a) return null;
			use(tried(s, by, 'fisherman'));
			return { cmds: [], told: { role: 'fisherman', ...(a.about ? { who: a.about.who, is: a.about.is, yes: true } : {}), lines: ['Advice to help your team win:', a.text] } };
		}
	}
	return null;
}

/** What a made-up player says of an ability, as it is used. */
export function botUse(s: { role: CharacterId; who?: SeatId; text?: string }): PowerUse | null {
	if (!POWERS.includes(s.role) && !['amnesiac', 'amnesiac-ask'].includes(s.role)) return null;
	const who = s.who === undefined ? {} : { who: s.who };
	if (s.role === 'alsaahir') { const [a, b] = (s.text ?? ';').split(';').map((x) => x.split(',').filter(Boolean).map(Number)); return { role: s.role, minions: a, demons: b }; }
	if (s.role === 'amnesiac') { const [when, who_, what, how] = (s.text ?? '').split('/'); return { role: s.role, guess: { when, who: who_, what, how } as Rule }; }
	if (s.role === 'amnesiac-ask') return { role: s.role, whom: (s.text ?? '').split(',').filter(Boolean).map(Number) };
	if (s.role === 'juggler') return { role: s.role, guesses: (s.text ?? '').split(',').filter(Boolean).map((x) => { const [a, b] = x.split(':'); return { player: Number(a), character: b }; }) };
	return { role: s.role, ...who, ...(s.role === 'gossip' ? { is: 'evil' } : s.role === 'artist' ? { is: 'demon' } : {}) };
}

/** A riot that has come to a stop: it must go on, so whoever's turn it is names somebody (or, where nobody has begun, somebody does). */
export function riotDue(s: GameState, r: () => number): Command | null {
	if (!G.rioting(s) || s.day!.stage !== 'nominations') return null;
	const next = G.rioter(s), live = s.seats.filter((x) => x.alive && !x.traveller).map((x) => x.id), one = (a: SeatId[]) => a[Math.floor(r() * a.length)], by = next === null || next === G.STORYTELLER ? one(live) : next, others = live.filter((x) => x !== by);
	return others.length ? { type: 'nominate', nominator: by, nominee: one(others) } : null;
}

/** A Klutz or a Moonchild who has let the day go by: the choice has to be made, so it is made for them. */
export function overdue(s: GameState, m: Memo, r: () => number): { by: SeatId; use: PowerUse } | null {
	for (const x of s.seats) {
		if (!['klutz', 'moonchild'].includes(x.character) || x.believes !== x.character || !powersOf(s, x.id, m).some((p) => p.role === x.character)) continue;
		const live = s.seats.filter((q) => q.alive);
		if (live.length) return { by: x.id, use: { role: x.character, who: live[Math.floor(r() * live.length)].id } };
	}
	return null;
}

/** The time to point is up: whoever most point at dies. Between two or more, the Storyteller says. */
export function pointed(s: GameState, m: Memo, scheme: Scheme, r: () => number): Command {
	const n = new Map<SeatId, number>(), all = Object.values(m.points ?? {}).filter((x) => s.seats[x]?.alive);
	for (const x of all) n.set(x, (n.get(x) ?? 0) + 1);
	delete m.points;
	const top = Math.max(0, ...n.values()), tied = [...n].filter(([, k]) => k === top).map(([x]) => x);
	if (!tied.length) return { type: 'point', target: null };
	// (it is the end of the game: which way a tie falls is luck, not the Storyteller's to give)
	return rule(s, { type: 'point', target: tied[Math.floor(r() * tied.length)] }, scheme, r) ?? { type: 'point', target: null };
}

/** Something said, as the log has it. */
export interface Heard { n: number; day: number; by: SeatId; open: boolean; text: string }
/**
 * The Mezepheles's word and the Yaggababble's phrase, listened for in what has been said since it last listened: the
 * word in all of it, the phrase only in what its owner said to everybody. `self`: whose phrase is counted another way
 * (a real player says it with a button).
 */
export function whispers(s: GameState, said: readonly Heard[], m: Memo, self: (id: SeatId) => boolean = () => false): Command[] {
	const from = m.heardTo ?? 0, out: Command[] = [];
	if (s.phase.kind !== 'day') return out;
	m.heardTo = said.at(-1)?.n ?? from;
	let now = s;
	for (const u of said) if (u.n > from && u.day === s.day!.n) for (const q of s.secrets ?? []) {
		const yagg = s.seats[q.seat].character === 'yaggababble', times = yagg ? (u.open && u.by === q.seat && !self(u.by) ? G.saidIn(u.text, q.text) : 0) : u.by !== q.seat && G.saidIn(u.text, q.text) ? 1 : 0;
		for (let k = 0; k < times; k++) { const c: Command = { type: 'said-secret', by: u.by, whose: q.seat }, x = G.perform(now, c); if (x.ok) { now = x.state; out.push(c); } }
	}
	return out;
}

// ---- madness --------------------------------------------------------------------------------------

/** Those the Cerenovus chose, and who they must say they are today. */
export const madToday = (s: GameState): { seat: SeatId; as: CharacterId }[] => s.effects.filter((e) => e.kind === 'mad' && e.note && G.inForce(s, e) && s.seats[e.target].alive).map((e) => ({ seat: e.target, as: e.note as CharacterId }));
export const madWords = (s: GameState, as: CharacterId): Told => ({ role: 'cerenovus', mad: as, lines: ['The Cerenovus chose you.', `Today, make them believe you are the ${G.charDef(G.getScript(s.scriptId), as).name}.`, 'If you do not, you might be executed.'] });

/** What one the Harpy made mad is told in the morning. */
export const harpyWords = (s: GameState, h: { about: SeatId }): Told => ({ role: 'harpy', who: h.about, lines: ['The Harpy chose you.', `Today, make them believe that ${s.seats[h.about].name} is evil.`, 'If you do not, one of you, or both, might die. Say it with a tap, or nominate them, so that the Storyteller hears it.'] });
/**
 * What it does at the end of the day about whoever the Harpy made mad: nothing for one who kept it up. `blamed`: who
 * has said today, to anybody, that somebody is evil (or put them up).
 */
export function harpyDue(s: GameState, blamed: { by: SeatId; who: SeatId }[], scheme: Scheme, r: () => number): Command | null {
	if (s.phase.kind !== 'day' || s.boom) return null;
	for (const h of G.harpied(s)) {
		const mad = s.seats[h.mad], about = s.seats[h.about];
		if (!mad.alive || h.mad === h.about || blamed.some((x) => x.by === h.mad && x.who === h.about) || s.day!.nominations.some((n) => n.nominator === h.mad && n.nominee === h.about)) continue;
		const lean = leaning(s, scheme), helps = mad.alignment === 'good' ? 'evil' : 'good', p = (lean === helps ? 0.95 : lean === 'neutral' ? 0.6 : 0.2) * (scheme === 'gentle' ? 0.6 : 1);
		if (r() >= p) return { type: 'harpy', by: h.by, kill: [] };
		// (seldom both, and never so that the game ends of it)
		const ways = [[h.mad], ...(about.alive ? [[h.about], ...((scheme === 'sly' || scheme === 'devious') && r() < 0.3 ? [[h.mad, h.about]] : [])] : [])];
		const open = ways.map((kill): Command => ({ type: 'harpy', by: h.by, kill })).filter((c) => { const x = G.perform(s, c); return x.ok && x.state.phase.kind !== 'over'; });
		if (!open.length) return { type: 'harpy', by: h.by, kill: [] };
		return r() < 0.65 ? open[0] : open[Math.floor(r() * open.length)];
	}
	return null;
}

/**
 * Whom it executes for breaking madness, if anyone. `said`: who has claimed to be what today, to anybody. It may, and
 * need not: it does when that helps whoever is behind, and a gentle one seldom.
 */
export function broke(s: GameState, said: { by: SeatId; role: CharacterId }[], scheme: Scheme, r: () => number): SeatId | null {
	if (s.phase.kind !== 'day' || s.day!.executed !== null) return null;
	const team = (c: CharacterId) => G.charDef(G.getScript(s.scriptId), c).team, lean = leaning(s, scheme);
	const mad = new Map(madToday(s).map((x) => [x.seat, x.as]));
	for (const x of s.seats) {
		if (!x.alive) continue;
		const as = mad.get(x.id), mine = said.filter((c) => c.by === x.id);
		const off = as !== undefined ? mine.some((c) => c.role !== as) : G.abilityWorks(s, x.id, 'mutant') && mine.some((c) => team(c.role) === 'outsider');
		if (!off) continue;
		const helps = x.alignment === 'good' ? 'evil' : 'good', p = (lean === helps ? 0.95 : lean === 'neutral' ? 0.6 : 0.15) * (scheme === 'gentle' ? 0.6 : 1);
		if (r() < p) return x.id;
	}
	return null;
}
