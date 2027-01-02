/**
 * mind.ts - one player at the practice table: what they know, what they believe, what they are up to.
 *
 * A mind is told only what a player's phone is told (their card, their night pages, the circle, the votes) and what
 * is said within their hearing. It never sees the grimoire (unless it is the Spy). From that it keeps
 *
 *   facts      everything it has heard, in order: claims, clues, deaths, votes, how people sounded
 *   a belief   a weight on every possible evil team (world.ts), worked out afresh from the facts
 *   a face     who it says it is: itself, a bait, or, for the evil, a bluff with a story to go with it
 *   a plan     whom it wants a word with, whom it wants dead, and why
 *
 * An evil mind keeps two beliefs: what is so, and what the town must be thinking; it lies to move the second. Its
 * false clues are true ones, of a false world (clue.ts madeUp), so they hang together as a real player's would.
 *
 * What is remembered is plain data (`Memory`), so that a game can be put down and picked up.
 */
import type { CharacterId, SeatId } from '../core/index.ts';
import { ALL_RULES, heatOf, ruleChooses } from '../core/rule.ts';
import type { Heat, Rule } from '../core/rule.ts';
import { NO } from '../net/protocol.ts';
import type { PublicView, SheetEntry, Wake } from '../net/views.ts';
import type { Told } from '../teller/aloud.ts';
import type { VoteView } from '../net/protocol.ts';
import { Belief, evidence, has, worlds } from './world.ts';
import type { Worlds } from './world.ts';
import { clueKey, fits, madeUp, neighbours, readWake, slip } from './clue.ts';
import type { Clue, Seen, Story } from './clue.ts';
import { folkOf, LEVELS } from './cast.ts';
import type { Folk, Level } from './cast.ts';

/** Why somebody is suspected: said aloud, so it must be something others can weigh. */
export type Why = 'clue' | 'double' | 'changed' | 'quiet' | 'voice' | 'gut' | 'votes' | 'alive';
/** What is said, before it is put into words. */
export type Say =
	| { k: 'hail' } | { k: 'bye' } | { k: 'dodge' } | { k: 'aside'; /** These very words. */ text?: string }
	| { k: 'ask' }
	| { k: 'claim'; role: CharacterId; was?: CharacterId }
	| { k: 'three'; roles: CharacterId[] }
	| { k: 'clue'; clue: Clue }
	| { k: 'nothing' }
	| { k: 'suspect'; who: SeatId; why: Why; by?: SeatId; role?: CharacterId }
	| { k: 'trust'; who: SeatId }
	| { k: 'rumour'; who: SeatId; role: CharacterId }
	| { k: 'counter'; who: SeatId; role: CharacterId }
	| { k: 'plan'; who: SeatId }
	| { k: 'agree'; who: SeatId } | { k: 'doubt'; who: SeatId }
	| { k: 'mourn'; who: SeatId } | { k: 'calm' }
	| { k: 'accuse'; who: SeatId; why: Why; by?: SeatId; role?: CharacterId } | { k: 'defend'; role?: CharacterId } | { k: 'back'; who: SeatId } | { k: 'spare'; who: SeatId }
	/** Between the evil only. */
	| { k: 'bluffs'; roles: CharacterId[] } | { k: 'cover'; role: CharacterId } | { k: 'frame'; who: SeatId }
	/** Asked by a real player (tap.ts), and what is said to them when there is no more to say. */
	| { k: 'learnt' } | { k: 'whom' } | { k: 'of'; who: SeatId } | { k: 'unsure'; who?: SeatId } | { k: 'thanks' }
	/** For the Storyteller: an ability used aloud, or a character to go with a choice. */
	| { k: 'use'; role: CharacterId; who?: SeatId; character?: CharacterId; text?: string };

/** Something said, and who was there to hear it. */
export interface Utter {
	n: number;
	day: number;
	by: SeatId;
	to: SeatId[];
	/** Said to everyone, or in a private word. */
	open: boolean;
	say: Say;
	text: string;
	/** They know it is not so (only the Storyteller's log shows this). */
	lie: boolean;
	/** How uneasy they sounded, 0 to 1: all that a listener has to go on besides the words. */
	tell: number;
}

type Fact =
	| { k: 'claim'; by: SeatId; role: CharacterId; day: number; hand?: boolean; /** Said for all to hear. */ open?: boolean }
	| { k: 'clue'; by: SeatId; clue: Clue }
	| { k: 'read'; by: SeatId; v: number }
	| { k: 'gone'; seat: SeatId; how: 'night' | 'executed'; alive: number }
	| { k: 'known'; seat: SeatId; evil: boolean };

export interface Memory {
	folk: string;
	level: Level;
	me: SeatId;
	facts: Fact[];
	/** An Amnesiac: the answers my ability has given me, how near my guesses at it were, and what it is once I know. */
	riddle?: { answers: { players: SeatId[]; text: string; day: boolean; night: number; seen: Seen }[]; guesses: { rule: Rule; heat: Heat }[]; is?: Rule };
	/** My own clues, and what I have told to whom. */
	clues: Clue[];
	told: Record<number, { role?: CharacterId; three?: boolean; clues: string[]; day: number; talks: number; /** The day I last would not say who I am. */ no?: number }>;
	/** For the evil: friends, the Demon, characters not in play. */
	mates: SeatId[];
	/** The Marionette, for the Demon who was told of them: a mate who does not know it, and must not hear it from me. */
	pawn?: SeatId;
	demon: SeatId | null;
	bluffs: CharacterId[];
	/** Who I say I am when it is not so, the story behind it, and the clues made up from it. */
	face: CharacterId | null;
	frame: SeatId[];
	fakes: Clue[];
	liking: Record<number, number>;
	spent: string[];
	/** What I have said to everyone today, and whom each player has spoken against in my hearing. */
	aired: string[];
	echoes: string[];
	day: number;
	night: number;
	spoke: number;
	nominated: number;
	lastVotes: { nominee: SeatId; voters: SeatId[] }[];
	voters: SeatId[];
	nominators: SeatId[];
	executed: SeatId | null;
	/** The players alive as last seen. */
	living: SeatId[];
	/** Once found out, or once it is time: the plain truth is out. */
	open: boolean;
	/** Those I went to kill, night by night: one still alive after it is no use going back to. */
	marked?: SeatId[];
	/** Somebody has been executed, and the game went on. */
	wrong?: boolean;
	/** Who I must say I am today, or be executed for it. */
	mad?: { as: CharacterId; day: number };
	/** The Harpy: whom I must blame today. */
	harped?: { who: SeatId; day: number };
	/** The Yaggababble's phrase, and what I have heard others say word for word (a phrase said over and over is no accident). */
	phrase?: string;
	refrains?: string[];
	/** Fearmonger: whom I chose. */
	feared?: SeatId;
	/** Those everyone was told cannot die by day. */
	crowned?: SeatId[];
	/** Abilities I have besides my card's: the Alchemist's Minion's, the Boffin's gift to its Demon. */
	also?: CharacterId[];
	/** A Minion, told there is a Damsel to be found. */
	damsel?: boolean;
	/** Those who have said, on being nominated, that they are the Goblin. */
	goblins?: SeatId[];
}

/** The characters by what a table expects of them: learns once, learns nightly, or has something to hide. */
const ONCE = new Set(['washerwoman', 'librarian', 'investigator', 'chef', 'clockmaker', 'grandmother', 'noble', 'seamstress', 'steward', 'knight', 'shugenja', 'pixie']);
const NIGHTLY = new Set(['empath', 'fortune-teller', 'undertaker', 'oracle', 'dreamer', 'flowergirl', 'town-crier', 'chambermaid', 'mathematician', 'savant', 'snake-charmer', 'exorcist', 'gambler', 'balloonist', 'general', 'king', 'village-idiot', 'high-priestess', 'bounty-hunter']);
/** Makes good bait: a Demon who believes it wastes a night on them. */
const BAIT = new Set(['ravenkeeper', 'soldier', 'sage', 'fool', 'grandmother', 'farmer']);
const KILLS = new Set(['imp', 'zombuul', 'pukka', 'shabaloth', 'po', 'fang-gu', 'vigormortis', 'no-dashii', 'vortox', 'godfather', 'assassin', 'lunatic', 'legion', 'ojo', 'al-hadikhia', 'lleech', 'lil-monsta', 'yaggababble', 'kazali', 'lord-of-typhon']);
const HARMS = new Set(['poisoner', 'witch', 'cerenovus', 'pit-hag', 'widow', 'harpy', 'fearmonger', 'xaan', 'wizard']);
const GUARDS = new Set(['monk', 'innkeeper', 'butler', 'professor', 'sailor', 'nightwatchman', 'tea-lady', 'ogre']);
const LEARNS = new Set(['fortune-teller', 'ravenkeeper', 'dreamer', 'seamstress', 'chambermaid', 'gambler', 'exorcist', 'snake-charmer', 'village-idiot', 'lycanthrope']);
/** Characters the evil kill first when they believe in them. */
const DREADED: Record<string, number> = { 'fortune-teller': 1, empath: 0.9, undertaker: 0.85, oracle: 0.8, dreamer: 0.8, monk: 0.75, flowergirl: 0.7, 'town-crier': 0.65, exorcist: 0.8, slayer: 0.7, 'snake-charmer': 0.7, savant: 0.8, artist: 0.6, innkeeper: 0.7, mayor: 0.5, virgin: 0.35, investigator: 0.45, soldier: -1, ravenkeeper: -0.6, sage: -0.5, fool: -0.5, saint: -0.6, recluse: -0.4, butler: 0 };

const WEIGHED = new Map<string, Float64Array>();
const EVILS: Record<number, number> = { 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 2, 11: 2, 12: 2, 13: 3, 14: 3, 15: 3 };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export const newMemory = (folk: string, level: Level): Memory => ({
	folk, level, me: -1, facts: [], clues: [], told: {}, mates: [], demon: null, bluffs: [], face: null, frame: [], fakes: [], liking: {}, spent: [], aired: [], echoes: [],
	day: 0, night: 0, spoke: 0, nominated: 0, lastVotes: [], voters: [], nominators: [], executed: null, living: [], open: false
});

/** A private word under way, as one of the two sees it. */
export interface Talk { with: SeatId; said: { by: SeatId; say: Say }[]; /** Somebody else is near enough to hear. */ overheard: boolean }

export class Mind {
	m: Memory;
	folk: Folk;
	view: PublicView | null = null;
	card: { id: CharacterId; team: 'good' | 'evil' } | null = null;
	sheet: SheetEntry[] = [];
	vote: VoteView | null = null;
	private r: () => number;
	private cache = new Map<string, { evil: Float64Array; demon: Float64Array }>();

	constructor(m: Memory, r: () => number) { this.m = m; this.r = r; this.folk = folkOf(m.folk)!; }

	// ---- small things ---------------------------------------------------------------------------------

	private get skill() { return LEVELS[this.m.level]; }
	private get wits() { return clamp(this.skill.logic * (0.75 + 0.5 * this.folk.wits)); }
	get me() { return this.m.me; }
	get evil() { return this.card?.team === 'evil'; }
	/** The card in my hand. One whose side has changed keeps the story they had, and who told them what. */
	onCard(card: { id: CharacterId; team: 'good' | 'evil' } | null) {
		if (this.card && card && this.card.team === 'good' && card.team === 'evil') { this.m.face ??= card.id; this.m.fakes = [...this.m.clues]; this.cache.clear(); }
		this.card = card;
	}
	/** An ability of mine, by my card or besides it. */
	private has(c: CharacterId): boolean { return this.card?.id === c || !!this.m.also?.includes(c) || (this.card?.id === 'hermit' && this.team(c) === 'outsider' && !['hermit', 'drunk', 'lunatic'].includes(c)); }
	private one<T>(a: T[]): T { return a[Math.floor(this.r() * a.length)]; }
	private chance(p: number) { return this.r() < p; }
	readonly team = (id: CharacterId) => this.sheet.find((c) => c.id === id)?.team ?? 'townsfolk';
	private charsOf = (t: string) => this.sheet.filter((c) => c.team === t).map((c) => c.id);
	private get order(): SeatId[] { return this.view?.order ?? []; }
	alive(s: SeatId) { return !!this.view?.seats.find((x) => x.id === s)?.alive; }
	get living() { return this.order.filter((s) => this.alive(s)); }
	private others(live = true) { return this.order.filter((s) => s !== this.me && (!live || this.alive(s))); }
	seen(): Seen {
		return { order: [...this.order], dead: this.order.filter((s) => !this.alive(s)), voters: [...this.m.voters], nominators: [...this.m.nominators], executed: this.m.executed };
	}
	private fact(f: Fact) { this.m.facts.push(f); this.cache.clear(); }
	/** The latest anyone has told me they are (or been said to be, `hand` for hearsay). */
	claims(): Map<SeatId, CharacterId> {
		const out = new Map<SeatId, CharacterId>(), sure = new Set<SeatId>();
		for (const f of this.m.facts) if (f.k === 'claim' && (!f.hand || !sure.has(f.by))) { out.set(f.by, f.role); if (!f.hand) sure.add(f.by); }
		return out;
	}

	// ---- what the phone says ------------------------------------------------------------------------------

	/** The circle as the room knows it: deaths, days and nights are taken in here. */
	onView(v: PublicView) {
		const was = this.m.living, first = !was.length;
		this.view = v;
		const now = this.living, gone = was.filter((s) => !now.includes(s));
		if (!first) for (const s of gone) {
			const how = v.executed === s ? 'executed' : 'night';
			if (how === 'executed') this.m.wrong = true;
			if (s !== this.me) this.fact({ k: 'gone', seat: s, how, alive: mask(now) });
		}
		if (now.length) this.m.living = [...now];
		if (v.phase === 'night' && v.n !== this.m.night) this.m.night = v.n;
		if (v.phase === 'day' && v.n !== this.m.day) {
			Object.assign(this.m, { day: v.n, spoke: 0, voters: [], nominators: [], executed: null, lastVotes: [], aired: [], echoes: [] });
			for (const t of Object.values(this.m.told)) t.talks = 0;
			this.dawn();
		}
		if (v.phase === 'day' || v.phase === 'night') {
			if (v.executed !== null) this.m.executed = v.executed;
			for (const s of v.crowned ?? []) if (!this.m.crowned?.includes(s)) { this.m.crowned = [...(this.m.crowned ?? []), s]; if (s !== this.me) this.fact({ k: 'known', seat: s, evil: true }); }
			for (const s of v.goblins ?? []) if (!this.m.goblins?.includes(s)) { this.m.goblins = [...(this.m.goblins ?? []), s]; if (s !== this.me) this.fact({ k: 'claim', by: s, role: 'goblin', day: v.n, open: true }); }
			// (nobody but a Minion has much to gain by it)
			for (const s of v.guessers ?? []) if (s !== this.me && !this.m.spent.includes('guess' + s)) { this.m.spent.push('guess' + s); this.fact({ k: 'read', by: s, v: 1.4 }); }
			if (v.nominations.length) this.m.nominators = v.nominations.map((n) => n.nominator);
		}
	}
	/** The hands of the vote under way (kept, once it is over, as who voted for whom). */
	onVote(v: VoteView | null) {
		if (v?.voting && !v.hush && v.at === null && v.counted.length && !this.m.lastVotes.some((x) => x.nominee === v.nominee)) {
			this.m.lastVotes.push({ nominee: v.nominee, voters: [...v.counted] });
			this.m.voters = [...new Set([...this.m.voters, ...v.counted])];
			// Someone who wants me dead is not forgotten.
			if (v.nominee === this.me) for (const s of [v.nominator, ...v.counted].filter((x) => x >= 0)) this.like(s, -0.3 * this.folk.grudge);
		}
		this.vote = v;
	}
	/** Those I can speak plainly with: my side, but for one who does not know it. */
	get friends() { return this.m.mates.filter((s) => s !== this.m.pawn); }
	private like(s: SeatId, by: number) { this.m.liking[s] = clamp((this.m.liking[s] ?? 0) + by, -1, 1); }

	/** A night page: what it says of the evil is learnt, and any clue kept. */
	onWake(w: Wake) {
		const names = this.view?.seats ?? [], id = (n: string) => names.find((x) => x.name === n.replace(/ \(.*/, ''))?.id;
		const seats = (t: string) => (w.sections.find((s) => s.title === t)?.lines ?? []).map(id).filter((x): x is number => x !== undefined);
		if (w.seat !== null) this.m.me = w.seat;
		if (w.sections.some((s) => s.title === 'A Damsel is in play')) this.m.damsel = true;
		for (const s of w.sections) {
			if (!s.roles?.length) continue;
			// (nobody has the character the Boffin gives an ability of: who better for the Demon to say they are?)
			if (s.title === 'The Boffin gives you') { this.m.also = [...new Set([...(this.m.also ?? []), ...s.roles])]; if (this.evil && !this.m.face && this.team(s.roles[0]) === 'townsfolk' && this.chance(0.7)) this.m.face = s.roles[0]; }
			if (s.title === 'You have the ability of') this.m.also = [...s.roles];
		}
		const demon = seats('Your Demon'), mates = [...seats('Fellow Minions'), ...seats('Your Minions')];
		// (Lil' Monsta: whoever minds it tonight is the Demon; Legion: they all are)
		const minds = seats('Minding Lil\u2019 Monsta'), swarm = seats('Legion too');
		if (w.sections.some((s) => s.title === 'You mind Lil\u2019 Monsta')) this.m.demon = this.me; else if (minds.length) this.m.demon = minds[0];
		if (swarm.length) { this.m.mates = [...new Set([...this.m.mates, ...swarm])]; this.m.demon = this.me; }
		if (minds.length && !this.m.mates.includes(minds[0])) this.m.mates = [...this.m.mates, minds[0]];
		if (demon.length) { this.m.demon = demon[0]; this.m.mates = [...new Set([...this.m.mates, ...demon, ...mates])]; }
		else if (mates.length) { this.m.mates = [...new Set([...this.m.mates, ...mates])]; this.m.demon = this.me; }
		// (the Wraith's own eyes: whoever wakes with the evil is one)
		const awake = seats('Awake tonight').filter((s) => s !== this.me);
		if (awake.length && this.evil) this.m.mates = [...new Set([...this.m.mates, ...awake])];
		const phrase = w.info?.find((s) => s.title === 'Your phrase')?.lines[0];
		if (phrase) this.m.phrase = phrase.replace(/[\u201c\u201d]/g, '');
		const pawn = w.sections.find((s) => s.title === 'Your Minions')?.lines.find((l) => / \(the Marionette\)$/.test(l));
		if (pawn) this.m.pawn = id(pawn);
		const bluffs = w.sections.find((s) => s.title === 'Not in play')?.roles;
		if (bluffs) { this.m.bluffs = [...bluffs]; if (this.team(w.role) === 'demon') this.m.demon = this.me; }
		// (somebody who is what they say: one who chose to tell me, or the King, to a Demon who will want to know)
		for (const [t, role] of [['The Nightwatchman is', 'nightwatchman'], ['The King is', 'king']]) for (const s of seats(t)) { this.fact({ k: 'claim', by: s, role, day: 0 }); if (!this.evil) this.m.clues.push({ role: 'nightwatchman', night: this.view?.n || 1, kind: 'is', players: [s], characters: [role], seen: this.seen() }); }
		if (w.twin) { const t = w.twin.flatMap((s) => s.lines).map(id).find((x) => x !== undefined); if (t !== undefined) this.fact({ k: 'known', seat: t, evil: !this.evil }); }
		if (w.grimoire && this.evil) {
			const hidden = w.grimoire.lines.some((l) => l.character === 'No token'), knew = hidden ? [...this.m.mates, ...(this.m.demon === undefined || this.m.demon === null ? [] : [this.m.demon])] : [];
			this.m.mates = w.grimoire.lines.filter((l) => l.evil).map((l) => id(l.name)).filter((x): x is number => x !== undefined && x !== this.me);
			for (const k of knew) if (k !== this.me && !this.m.mates.includes(k)) this.m.mates.push(k);
			const d = w.grimoire.lines.find((l) => this.sheet.find((c) => c.name === l.character)?.team === 'demon');
			if (d) this.m.demon = id(d.name) ?? this.m.demon;
			// (the Spy knows what everyone is)
			for (const l of w.grimoire.lines) { const s = id(l.name), c = this.sheet.find((x) => x.name === l.character)?.id; if (s !== undefined && c && s !== this.me && !l.evil) this.fact({ k: 'claim', by: s, role: c, day: 0 }); }
			if (!this.m.bluffs.length) this.m.bluffs = this.charsOf('townsfolk').filter((c) => !w.grimoire!.lines.some((l) => l.character === this.sheet.find((x) => x.id === c)?.name));
		}
		if ((w.as ?? w.role) === 'amnesiac' && w.info?.length) { const at = (t: string) => w.info!.find((s) => s.title === t)?.lines ?? [], said = at('The answer')[0]; if (said) this.answered(at('You chose').map(id).filter((x): x is number => x !== undefined), said, false); }
		const c = readWake(w, this.view?.n || 1, names, this.sheet, this.seen());
		if (c && !this.m.clues.some((x) => clueKey(x) === clueKey(c))) { this.m.clues.push(c); this.cache.clear(); }
	}

	/** An answer to a question I do not know. */
	private answered(players: SeatId[], text: string, day: boolean) {
		const q = (this.m.riddle ??= { answers: [], guesses: [] }), night = Math.max(1, this.view?.n || 1);
		if (q.answers.some((a) => a.night === night && a.day === day)) return;
		q.answers.push({ players, text, day, night, seen: this.seen() });
		if (q.is) this.solve(q.is, q.answers.slice(-1));
	}
	/** Would my ability, if it were this, have given me those answers, and those guesses been as near? */
	private could(r: Rule): boolean {
		const q = this.m.riddle!, n = ruleChooses(r), one = n === 1 && r.how !== 'character';
		const shape = (t: string) => (/^(Yes|No)$/.test(t) ? r.how === 'any' || one : /^\d+$/.test(t) ? !one && (r.how === 'count' || r.how === 'far') : /^(Clockwise|Anticlockwise|The same both ways)$/.test(t) ? r.how === 'way' : / is the /.test(t) ? r.how === 'character' : t === 'There is none' ? r.how === 'far' || r.how === 'way' : r.how === 'which' && !one);
		return q.answers.every((a) => a.players.length === n && (r.when === 'day') === a.day && shape(a.text)) && q.guesses.every((g) => heatOf(r, g.rule) === g.heat) && (q.answers.length < 2 || r.when === 'night' || r.when === 'day');
	}
	/** What I would guess it is today. */
	private guess(): Rule {
		const q = (this.m.riddle ??= { answers: [], guesses: [] }), fits_ = ALL_RULES.filter((r) => this.could(r) && !q.guesses.some((g) => g.rule === r)), usual = fits_.filter((r) => r.what !== 'sick' && (q.answers.length ? r.when === (q.answers[0].day ? 'day' : 'night') : true));
		return this.one(usual.length ? usual : fits_.length ? fits_ : [...ALL_RULES]);
	}
	/** I know what was asked: so I know what those answers mean. */
	private solve(r: Rule, answers = this.m.riddle!.answers) {
		if (!['evil', 'good', 'demon', 'minion'].includes(r.what) || !['any', 'count', 'which'].includes(r.how)) return;
		for (const a of answers) {
			const about = ruleChooses(r) ? a.players : r.who === 'neighbours' ? neighbours(this.me, a.seen) : r.who === 'living' ? a.seen.order.filter((s) => !a.seen.dead.includes(s)) : r.who === 'dead' ? a.seen.dead : r.who === 'voters' ? a.seen.voters : a.seen.nominators;
			const who = this.view?.seats.find((x) => x.name === a.text)?.id, base = { role: 'amnesiac', night: a.night, characters: [], seen: a.seen, is: r.what };
			if (!about.length) continue;
			this.m.clues.push(who !== undefined ? { ...base, kind: 'asked', players: [who], yes: true } : about.length === 1 ? { ...base, kind: 'asked', players: [about[0]], yes: a.text === 'Yes' || a.text === '1' } : { ...base, kind: 'riddle', players: [...about], ...(/^\d+$/.test(a.text) ? { value: Number(a.text) } : { yes: a.text === 'Yes' }) });
		}
		this.cache.clear();
	}

	/** Something for me alone, by day: an answer I came for, or a madness. */
	onTold(t: Told) {
		if (t.role === 'harpy' && t.who !== undefined) { this.m.harped = { who: t.who, day: this.m.day }; return; }
		if (t.mad) { this.m.mad = { as: t.mad, day: this.m.day }; return; }
		if (t.guess && t.heat) { const q = (this.m.riddle ??= { answers: [], guesses: [] }), rule = ALL_RULES.find((x) => heatOf(x, t.guess!) === 'Bingo')!; q.guesses.push({ rule, heat: t.heat }); if (t.heat === 'Bingo' && !q.is) { q.is = rule; this.solve(rule); } return; }
		if (t.answer) return this.answered(t.answer.players, t.answer.text, true);
		const base = { role: t.role, night: Math.max(1, this.m.day), players: t.who === undefined ? [] : [t.who], characters: [], seen: this.seen() };
		const c: Clue | null = t.says ? { ...base, kind: 'two', says: t.says } : t.who !== undefined && t.is ? { ...base, kind: 'asked', is: t.is, yes: !!t.yes } : null;
		if (c) { this.m.clues.push(c); this.cache.clear(); }
	}

	/** What a clue says of every possible evil team. The same for whoever hears it, so worked out once and shared. */
	private weigh(W: Worlds, c: Clue, by: SeatId, told: boolean): Float64Array {
		const key = `${W.n}/${W.e}|${by}|${told}|${clueKey(c)}|${c.seen.order.join()}|${c.seen.dead.join()}|${c.seen.voters.join()}|${c.seen.nominators.join()}`, hit = WEIGHED.get(key);
		if (hit) return hit;
		const L = evidence(W, (E, D) => fits(c, by, E, D, this.team) !== false, slip(c), told ? by : -1);
		if (WEIGHED.size > 300) WEIGHED.delete(WEIGHED.keys().next().value!);
		WEIGHED.set(key, L);
		return L;
	}

	// ---- believing --------------------------------------------------------------------------------------------

	/**
	 * How likely each seat is to be evil, and to be the Demon. `asTown`: only from what everybody could have heard, as an
	 * outsider would work it out (what an evil player reckons the town thinks).
	 */
	believe(asTown = false): { evil: Float64Array; demon: Float64Array } {
		const key = asTown ? 'town' : 'mine', hit = this.cache.get(key);
		if (hit) return hit;
		const n = this.order.length, size = Math.max(n, ...this.order.map((s) => s + 1));
		if (n < 5) return { evil: new Float64Array(size), demon: new Float64Array(size) };
		const mins = EVILS[Math.min(15, n)] ?? 3, W = worlds(size, mins + 1, 1), b = new Belief(W);
		const own = !asTown, me = this.me, w = this.wits;
		if (own && this.evil) {
			const team = new Set([me, ...this.m.mates]);
			b.restrict((E, D) => [...team].every((s) => has(E, s)) && (this.m.demon === null || has(D, this.m.demon)));
			if (this.m.mates.length + 1 >= mins + 1) { const { evil, demon } = b.marginals(); const out = { evil: evil.slice(), demon: demon.slice() }; this.cache.set(key, out); return out; }
		} else if (own) b.restrict((E) => !has(E, me));
		const add = (L: Float64Array, k = 1) => b.apply(L, k * w);
		// What they have said they are: two of one character cannot both be honest.
		const claims = this.claims(), by = new Map<CharacterId, SeatId[]>();
		for (const [s, c] of claims) by.set(c, [...(by.get(c) ?? []), s]);
		const mine = own && !this.evil ? this.card?.id : null;
		for (const [c, who] of by) {
			// (there may be three Village Idiots)
			if (c === 'village-idiot' && who.length + Number(mine === c && !who.includes(me)) <= 3) continue;
			if (mine === c) for (const s of who) if (s !== me) add(evidence(W, (E) => has(E, s), 0.1));
			if (who.length > 1) add(evidence(W, (E) => who.some((s) => has(E, s)), 0.12));
		}
		const reads = new Float64Array(size), heard = new Set<string>(), changes = new Map<SeatId, Set<CharacterId>>();
		for (const f of this.m.facts) {
			if (f.k === 'read' && own) reads[f.by] += f.v;
			else if (f.k === 'claim' && !f.hand) { const set = changes.get(f.by) ?? new Set(); set.add(f.role); changes.set(f.by, set); }
			else if (f.k === 'known' && own) b.restrict((E) => has(E, f.seat) === f.evil);
			else if (f.k === 'clue') {
				// (told twice, it is still one clue)
				const key = `${f.by}|${clueKey(f.clue)}`;
				if (heard.has(key)) continue;
				heard.add(key);
				add(this.weigh(W, f.clue, f.by, true), 0.8);
				// Their clue names a character, and the two it points at both say they are something else: one of the three is lying.
				if (f.clue.kind === 'pair' && this.team(f.clue.characters[0]) !== 'minion') {
					const [p, q] = f.clue.players, cp = claims.get(p), cq = claims.get(q), c = f.clue.characters[0];
					if (cp && cq && cp !== c && cq !== c) add(evidence(W, (E) => has(E, p) || has(E, q), 0.3, f.by));
					for (const [s, said] of [[p, cp], [q, cq]] as const) if (said === c) add(evidence(W, (E) => !has(E, s), 0.25, f.by));
				}
			} else if (f.k === 'gone') {
				if (f.how === 'night') add(evidence(W, (E) => !has(E, f.seat), 0.28));
				else if (f.seat < size) b.survive(f.seat, f.alive, !this.view?.leviathan);
			}
		}
		if (own && !this.evil) for (const c of this.m.clues) add(this.weigh(W, c, me, false), 1.1);
		// (a Philosopher becomes someone else, and says so; and where there is madness about, or a Pit-Hag, a changed story is no news)
		if (!this.sheet.some((c) => c.id === 'cerenovus' || c.id === 'pit-hag')) for (const [s, set] of changes) if (set.size - Number(set.has('philosopher')) > 1) reads[s] += 0.35;
		// Late in the game, one who has never said who they are.
		if (this.m.day >= 3) for (const s of this.others()) if (!claims.has(s)) reads[s] += 0.4;
		// Whoever voted for the trusted dead, and those the Demon has left alone so long.
		if (own) for (const s of this.others(false)) reads[s] -= 0.25 * (this.m.liking[s] ?? 0);
		for (let s = 0; s < size; s++) reads[s] = Math.max(-2, Math.min(2, reads[s])) * (0.5 + 0.5 * w);
		b.applyReads(reads);
		const { evil, demon } = b.marginals(), out = { evil: evil.slice(), demon: demon.slice() };
		this.cache.set(key, out);
		return out;
	}
	/** How much I would like this player gone (the higher the sooner). For the evil: not what they say, what they want. */
	private want(s: SeatId): number {
		if (!this.evil) { const b = this.believe(); return b.demon[s] + 0.35 * b.evil[s] - 0.05 * (this.m.liking[s] ?? 0) - (this.claims().get(s) === 'saint' || this.m.goblins?.includes(s) ? 0.12 : 0); }
		if (s === this.m.demon) return this.turncoat ? 0.15 : -1;
		if (this.m.mates.includes(s)) return this.turncoat ? 0.3 : -0.4;
		return 0.3 + 0.5 * this.believe(true).evil[s] + (this.m.frame.includes(s) ? 0.2 : 0) + 0.25 * (DREADED[this.claims().get(s) ?? ''] ?? 0.2) - 0.1 * (this.m.liking[s] ?? 0) - (this.m.spent.includes('host' + s) ? 0.8 : 0);
	}
	/** An evil player whose friends are losing anyway, and who never cared for them: they would sooner be believed. */
	private get turncoat() { return this.evil && this.m.demon !== this.me && this.folk.loyal < 0.35 && this.m.day >= 2; }
	private ranked(list = this.others()) { return [...list].sort((a, b) => this.want(b) - this.want(a)); }
	/** Those I would trust with something: the least likely evil (for the evil, whoever the town trusts, to be near them). */
	private friendly(s: SeatId) { return this.evil ? 0.5 : 1 - this.believe().evil[s] * 1.6 + 0.2 * (this.m.liking[s] ?? 0) + 0.2 * (this.folk.trusting - 0.5); }

	// ---- who I say I am ----------------------------------------------------------------------------------------

	/** At dawn: a face is put on, a story kept up. */
	private dawn() {
		if (!this.card) return;
		if (this.evil) { this.coverUp(); this.invent(); return; }
		// The Damsel is somebody else from first to last: a Minion who hears the word wins by it.
		if (this.card.id === 'damsel' || this.card.id === 'mutant' || (this.card.id === 'hermit' && this.sheet.some((x) => x.id === 'damsel' || x.id === 'mutant'))) {
			const taken = new Set(this.claims().values()), free = this.charsOf('townsfolk').filter((c) => !taken.has(c)), quiet = free.filter((c) => !NIGHTLY.has(c) && !ONCE.has(c) && c !== 'slayer');
			if (!this.m.face) this.m.face = this.one(quiet.length ? quiet : free.length ? free : this.charsOf('townsfolk')) ?? null;
			if (this.m.day >= 3 || this.living.length <= 4) this.m.open = true;
			return;
		}
		// The good may lie a little too: someone the Demon should waste a night on, playing a player worth killing.
		if (this.m.day === 1 && BAIT.has(this.card.id) && this.chance(this.folk.guile * 0.7 + (this.m.level === 'veteran' ? 0.15 : 0))) this.m.face = this.one(['fortune-teller', 'empath', 'undertaker', 'oracle', 'dreamer'].filter((c) => this.sheet.some((x) => x.id === c)).concat(this.card.id));
		if (this.m.day >= 3 || this.living.length <= 4) { this.m.open = true; if (this.m.face) this.m.face = null; }
	}
	/** Who the evil say they are: one of the characters known not to be in play, else one nobody has claimed. */
	private coverUp() {
		const claims = this.claims(), taken = new Set(claims.values());
		// (a better player drops a bluff that somebody real has turned up for, while few have heard it)
		const heard = Object.values(this.m.told).filter((t) => t.role).length;
		if (this.m.face && !(taken.has(this.m.face) && heard <= 1 && this.chance(this.skill.craft))) return;
		const town = this.charsOf('townsfolk'), good = [...town, ...this.charsOf('outsider')];
		const free = (list: CharacterId[]) => list.filter((c) => !taken.has(c) && this.team(c) !== 'minion' && this.team(c) !== 'demon');
		const safe = free(this.m.bluffs), easy = free(town).filter((c) => !NIGHTLY.has(c));
		this.m.face = (safe.length ? this.one(safe) : this.chance(this.skill.craft) && easy.length ? this.one(easy) : free(good).length ? this.one(free(good)) : this.one(good)) ?? null;
		this.m.fakes = [];
	}
	/** The false world, and tonight's false clue from it. */
	private invent() {
		const face = this.m.face;
		if (!face) return;
		const n = EVILS[Math.min(15, this.order.length)] + 1, team = new Set([this.me, ...this.m.mates]);
		const still = this.m.frame.filter((s) => !team.has(s));
		if (still.length < n || !still.some((s) => this.alive(s))) {
			const town = this.believe(true), pool = this.order.filter((s) => !team.has(s));
			// Those already in doubt are easiest to blame; a clumsy liar blames anyone.
			const by = (s: SeatId) => (this.chance(this.skill.craft) ? town.evil[s] : this.r()) + (this.alive(s) ? 0.3 : 0) + 0.15 * this.r();
			const rate = new Map(pool.map((s) => [s, by(s)]));
			this.m.frame = [...still.filter((s) => this.alive(s)), ...pool.sort((a, b) => rate.get(b)! - rate.get(a)!).filter((s) => !still.includes(s))].slice(0, n);
			// One who keeps no faith puts a friend among the guilty: it makes the rest ring true.
			if (this.turncoat && this.m.mates.length) this.m.frame[this.m.frame.length - 1] = this.one(this.m.mates.filter((s) => s !== this.m.demon).concat(this.folk.loyal < 0.05 ? this.m.demon! : []).concat(this.m.frame[this.m.frame.length - 1]));
		}
		const demon = this.m.frame.find((s) => this.alive(s)) ?? this.m.frame[0], story: Story = { evil: this.m.frame, demon, claims: this.claims() };
		for (let night = 1; night <= Math.max(1, this.m.night); night++) {
			if (this.m.fakes.some((c) => c.night === night)) continue;
			const seen = night === this.m.night ? this.seen() : { ...this.seen(), dead: [], executed: null };
			const c = madeUp(face, this.me, night, story, seen, this.sheet, this.r);
			if (c) this.m.fakes.push(c);
		}
	}
	/** Who I say I am, just now. */
	get face(): CharacterId { return this.mad ?? this.m.face ?? this.card!.id; }
	private get mad() { return this.m.mad?.day === this.m.day ? this.m.mad.as : undefined; }
	private get myClues() { return this.mad ? [] : this.evil ? this.m.fakes : this.m.face ? [] : this.m.clues; }

	/** How ready I am to say it to this player (or to everyone: null). */
	private ready(to: SeatId | null): number {
		if (this.m.open || this.mad) return 1;
		const c = this.face, day = this.m.day, base = ONCE.has(c) ? 0.75 : NIGHTLY.has(c) ? 0.35 : BAIT.has(c) || c === 'virgin' || c === 'slayer' || c === 'monk' ? 0.25 : this.team(c) === 'outsider' ? 0.6 : 0.45;
		if (to === null) return clamp(base - 0.45 + 0.28 * (day - 1) + 0.25 * (this.folk.bold - 0.5));
		return clamp(base + 0.3 * (this.friendly(to) - 0.5) + 0.22 * (day - 1) + (this.claims().has(to) ? 0.25 : 0) + 0.25 * (this.folk.trusting - 0.5));
	}

	// ---- talking ---------------------------------------------------------------------------------------------------

	private note(to: SeatId) { return (this.m.told[to] ??= { clues: [], day: 0, talks: 0 }); }

	/** Whom I would like a word with now, best first: those I need to know more of, and those I trust. Empty when I have had my fill. */
	seek(): SeatId[] {
		const claims = this.claims(), b = this.evil ? this.believe(true) : this.believe();
		const talks = Object.values(this.m.told).reduce((n, t) => n + t.talks, 0);
		if (talks >= 1 + Math.round(3.2 * this.folk.chatty) + (this.m.day === 1 ? 1 : 0)) return [];
		const score = (s: SeatId) => {
			const t = this.m.told[s];
			let v = 0.4 * this.r() + 0.2 * (this.m.liking[s] ?? 0);
			if (t?.talks) v -= 0.9;
			// The evil find each other early, and not too often: people notice.
			if (this.evil && this.friends.includes(s)) return v + (this.m.day === 1 ? 0.9 : 0.25) * this.skill.craft - (this.alive(s) ? 0 : 0.5);
			if (!claims.has(s)) v += 0.5;
			const p = b.evil[s];
			v += p < 0.2 ? 0.35 * this.folk.trusting + 0.1 : p > 0.5 ? 0.1 + 0.3 * this.folk.bold : 0.3;
			return this.alive(s) ? v : v - 0.35;
		};
		const rate = new Map(this.others(false).map((s) => [s, score(s)]));
		return [...rate.keys()].filter((s) => rate.get(s)! > 0.3).sort((a, b2) => rate.get(b2)! - rate.get(a)!);
	}
	/** Asked for a private word: shall I? */
	grants(from: SeatId): boolean {
		if (this.friends.includes(from)) return this.chance(0.9);
		return this.chance(clamp(0.8 + 0.25 * (this.m.liking[from] ?? 0) + 0.2 * (this.folk.trusting - 0.5) - (!this.evil && this.believe().evil[from] > 0.75 ? 0.35 : 0) - (this.note(from).talks > 1 ? 0.4 : 0)));
	}

	/** Why I suspect them, in a way I can say aloud. */
	private why(s: SeatId): { why: Why; by?: SeatId; role?: CharacterId } {
		const claims = this.claims(), c = claims.get(s);
		if (c && c !== 'village-idiot' && c === this.face) return { why: 'double', by: this.me, role: c };
		const twin = c && c !== 'village-idiot' ? [...claims].find(([x, r]) => x !== s && r === c) : undefined;
		if (twin) return { why: 'double', by: twin[0], role: c };
		const bit = (1 << s), points = (q: Clue, by: SeatId) => {
			const [E, D] = [bit, bit]; // would it be explained by them?
			return q.players.includes(s) && (this.team(q.characters[0] ?? '') === 'minion' || this.team(q.characters[0] ?? '') === 'demon' || q.kind === 'trio' || q.kind === 'one-demon' || (q.kind === 'fortune' && !!q.yes) || (q.kind === 'side' && !q.yes)) && fits(q, by, E, D, this.team) !== null
				|| (q.role === 'empath' && (q.value ?? 0) > 0 && neighbours(by, q.seen).includes(s));
		};
		if (this.myClues.some((q) => points(q, this.me))) return { why: 'clue', by: this.me };
		const f = this.m.facts.find((x) => x.k === 'clue' && x.by !== s && points(x.clue, x.by));
		if (f && f.k === 'clue') return { why: 'clue', by: f.by };
		if (new Set(this.m.facts.flatMap((x) => (x.k === 'claim' && x.by === s && !x.hand && x.role !== 'philosopher' ? [x.role] : []))).size > 1) return { why: 'changed' };
		if (this.m.day >= 2 && !c) return { why: 'quiet' };
		if (this.m.day >= 3 && !this.view?.leviathan && c && (DREADED[c] ?? 0) > 0.6 && this.alive(s)) return { why: 'alive', role: c };
		if (this.m.facts.some((x) => x.k === 'read' && x.by === s && x.v > 0.2)) return { why: 'voice' };
		return { why: 'gut' };
	}
	/** Whom I say I suspect, and whom I speak for. */
	private get harped(): SeatId | null { return this.m.harped?.day === this.m.day ? this.m.harped.who : null; }
	private accusing(): SeatId | null {
		if (this.harped !== null && this.harped !== this.me && this.alive(this.harped)) return this.harped;
		if (this.card?.id === 'fearmonger' && this.m.feared !== undefined && this.alive(this.m.feared) && !this.m.mates.includes(this.m.feared) && this.m.feared !== this.m.demon) return this.m.feared;
		if (this.evil) { const f = this.m.frame.filter((s) => this.alive(s) && s !== this.me); return f[0] ?? this.ranked()[0] ?? null; }
		return this.ranked()[0] ?? null;
	}
	private vouching(): SeatId | null {
		if (this.evil) { const mates = this.m.mates.filter((s) => this.alive(s)); return mates.length && this.chance(0.35 * this.folk.loyal * (1.4 - this.skill.craft)) ? this.one(mates) : this.others().filter((s) => !this.m.frame.includes(s))[0] ?? null; }
		const b = this.believe(), base = (EVILS[Math.min(15, this.order.length)] + 1) / this.order.length;
		const s = this.others().sort((x, y) => b.evil[x] - b.evil[y])[0];
		return s !== undefined && b.evil[s] < base * 0.45 ? s : null;
	}
	/** Is this worth saying of them now? A bare feeling mostly is not, and nothing is worth saying to everyone twice in a day. */
	private worth(s: SeatId, w: { why: Why }, to: SeatId | null): boolean {
		if (to === null) { const k = `${s}`; if (this.m.aired.includes(k)) return false; if (w.why === 'gut' && !this.chance(0.12 + 0.2 * this.folk.bold)) return false; this.m.aired.push(k); return true; }
		return w.why !== 'gut' || this.chance(this.m.day === 1 ? 0.2 : 0.4);
	}
	private say(say: Say, to: SeatId | null, lie = false): { say: Say; lie: boolean } {
		if (to !== null) {
			const t = this.note(to);
			if (say.k === 'claim') t.role = say.role;
			if (say.k === 'three') t.three = true;
			if (say.k === 'clue') t.clues.push(clueKey(say.clue));
		} else if (say.k === 'claim' || say.k === 'clue') for (const s of this.others(false)) { const t = this.note(s); if (say.k === 'claim') t.role = say.role; else t.clues.push(clueKey(say.clue)); }
		return { say, lie };
	}
	private claimTo(to: SeatId | null): { say: Say; lie: boolean } {
		const role = this.face, before = to === null ? undefined : this.note(to).role;
		return this.say({ k: 'claim', role, ...(before && before !== role ? { was: before } : {}) }, to, role !== this.card!.id);
	}

	/** The next thing I say in a private word, or null: I have said what I came to say. */
	converse(t: Talk): { say: Say; lie: boolean } | null {
		const mine = t.said.filter((x) => x.by === this.me).map((x) => x.say), theirs = t.said.filter((x) => x.by !== this.me).map((x) => x.say), last = theirs.at(-1);
		const did = (k: Say['k']) => mine.some((s) => s.k === k), n = this.note(t.with), to = t.with;
		if (mine.length >= 6 || did('bye')) return null;
		if (!mine.length) { n.talks++; n.day = this.m.day; if (!t.said.length) { const lost = this.chance(0.5) ? this.loss(to) : null; if (lost !== null) return this.say({ k: 'mourn', who: lost }, to); if (this.chance(0.4)) return this.say({ k: 'hail' }, to); } }
		// The evil among themselves, when nobody can hear.
		if (this.evil && this.friends.includes(to) && !t.overheard) {
			if (this.me === this.m.demon && this.m.bluffs.length > 1 && !did('bluffs') && !n.three) { n.three = true; return { say: { k: 'bluffs', roles: [...this.m.bluffs] }, lie: false }; }
			if (!did('cover') && this.m.face && n.role !== this.m.face) { n.role = this.m.face; return { say: { k: 'cover', role: this.m.face }, lie: false }; }
			const f = this.m.frame.find((s) => this.alive(s));
			if (!did('frame') && !theirs.some((s) => s.k === 'frame') && f !== undefined) return { say: { k: 'frame', who: f }, lie: false };
			return last?.k === 'frame' && !did('agree') ? { say: { k: 'agree', who: last.who }, lie: false } : null;
		}
		if (last?.k === 'ask' && !did('claim') && !did('three') && !did('dodge')) return this.answer(to);
		if ((last?.k === 'claim' || last?.k === 'counter') && last.role === this.face && !did('counter')) return this.say({ k: 'counter', who: to, role: this.face }, to, this.evil);
		if (last?.k === 'suspect' && !did('agree') && !did('doubt') && last.who !== this.me) {
			const yes = this.evil ? !this.m.mates.includes(last.who) && last.who !== this.m.demon : this.believe().evil[last.who] > (EVILS[Math.min(15, this.order.length)] + 1) / this.order.length;
			if (this.chance(0.7)) return this.say({ k: yes ? 'agree' : 'doubt', who: last.who }, to);
		}
		if (!n.role && !did('three') && !did('claim') && !did('dodge') && (theirs.some((s) => s.k === 'claim' || s.k === 'three') || this.chance(0.35))) return this.answer(to);
		if (!this.claims().has(to) && !did('ask') && !theirs.some((s) => s.k === 'three' || s.k === 'dodge')) return this.say({ k: 'ask' }, to);
		if (n.role === this.face) {
			const c = this.myClues.filter((x) => !n.clues.includes(clueKey(x))).at(-1);
			if (c && mine.filter((s) => s.k === 'clue').length < 2) return this.say({ k: 'clue', clue: c }, to, this.evil);
			if (!this.myClues.length && !did('nothing') && did('claim') && (ONCE.has(this.face) || NIGHTLY.has(this.face)) && this.chance(0.6)) return this.say({ k: 'nothing' }, to);
		}
		if (!did('suspect')) { const s = this.accusing(); const w = s === null ? null : this.why(s); if (s !== null && w && s !== to && this.chance(0.85) && this.worth(s, w, to)) return this.say({ k: 'suspect', who: s, ...w }, to, this.evil && !this.m.mates.includes(s)); }
		// What someone else said in confidence: a gossip passes it on.
		if (!did('rumour') && this.chance(0.35 * this.folk.chatty * (1.2 - this.folk.loyal))) {
			const known = this.secrets().filter(([s]) => s !== to && !this.m.aired.includes(`r${s}>${to}`));
			if (known.length) { const [who, role] = this.one(known); this.m.aired.push(`r${who}>${to}`); return this.say({ k: 'rumour', who, role }, to); }
		}
		if (!did('trust') && this.chance(0.35)) { const s = this.vouching(); if (s !== null && s !== to) return this.say({ k: 'trust', who: s }, to, this.evil && this.m.mates.includes(s)); }
		if (!did('plan') && this.chance(this.m.day === 1 ? 0.2 : 0.55)) { const s = this.accusing(); if (s !== null && s !== to && (did('suspect') || this.why(s).why !== 'gut')) return this.say({ k: 'plan', who: s }, to); }
		return t.said.length > 3 && this.chance(0.5) ? this.say({ k: 'bye' }, to) : null;
	}
	/** What others have said they are, that the whole table has not heard. */
	private secrets() {
		const out = new Set(this.m.facts.flatMap((f) => (f.k === 'claim' && f.open ? [f.by] : [])));
		return [...this.claims()].filter(([s]) => s !== this.me && !out.has(s));
	}
	private answer(to: SeatId): { say: Say; lie: boolean } {
		if (this.note(to).role === this.face || this.chance(this.ready(to))) return this.claimTo(to);
		if (this.chance(0.75)) {
			// Three for three: my own (or my bluff) among two others.
			const rest = [...this.charsOf('townsfolk'), ...this.charsOf('outsider')].filter((c) => c !== this.face).sort(() => this.r() - 0.5);
			return this.say({ k: 'three', roles: [this.face, ...rest.slice(0, 2)].sort(() => this.r() - 0.5) }, to, this.face !== this.card!.id);
		}
		return this.say({ k: 'dodge' }, to);
	}

	// ---- answering a real player, who asks by tapping (tap.ts) ---------------------------------------------------

	/** Who I am, to someone who asks: once I will not say, I will not that day; and three characters are named only once. */
	private whoIAm(to: SeatId): { say: Say; lie: boolean } {
		const n = this.note(to);
		if (n.role === this.face) return this.claimTo(to);
		if (n.no === this.m.day) return this.say({ k: 'dodge' }, to);
		const had = n.three, a = this.answer(to);
		if (a.say.k !== 'claim') n.no = this.m.day;
		return a.say.k === 'three' && had ? this.say({ k: 'dodge' }, to) : a;
	}
	/** What I say back to something said to me: a line or two. */
	/** `open`: others are near enough to hear what is said. */
	reply(from: SeatId, s: Say, open = false): { say: Say; lie: boolean }[] {
		if (!this.card) return [];
		// (two of the evil keep their secrets for a room with a door)
		if (open && this.evil && this.friends.includes(from) && ['ask', 'learnt', 'whom', 'of'].includes(s.k)) return [this.say({ k: 'aside' }, from)];
		const n = this.note(from), me = this.me, thanks = () => this.say({ k: 'thanks' }, from);
		const mates = (x: SeatId) => this.evil && (this.m.mates.includes(x) || x === this.m.demon);
		if (this.evil && this.friends.includes(from)) {
			const out: { say: Say; lie: boolean }[] = [], f = this.m.frame.find((x) => this.alive(x));
			if (me === this.m.demon && this.m.bluffs.length > 1 && (s.k === 'ask' || s.k === 'learnt' || !n.three)) { n.three = true; out.push({ say: { k: 'bluffs', roles: [...this.m.bluffs] }, lie: false }); }
			if (this.m.face && (s.k === 'ask' || n.role !== this.m.face)) { n.role = this.m.face; out.push({ say: { k: 'cover', role: this.m.face }, lie: false }); }
			if (s.k === 'frame') out.push({ say: { k: 'agree', who: s.who }, lie: false });
			else if (f !== undefined && ['whom', 'of', 'plan', 'learnt'].includes(s.k)) out.push({ say: { k: 'frame', who: f }, lie: false });
			return out.length ? out.slice(0, 2) : [thanks()];
		}
		const b = this.evil ? this.believe(true) : this.believe(), base = (EVILS[Math.min(15, this.order.length)] + 1) / Math.max(1, this.order.length);
		const fresh = () => this.myClues.filter((x) => !n.clues.includes(clueKey(x))).at(-1);
		/** Who I am, if they have not been told, or else something I have learnt. */
		const inReturn = () => {
			if (n.role !== this.face) return n.no === this.m.day ? thanks() : this.whoIAm(from);
			const c = fresh();
			return c ? this.say({ k: 'clue', clue: c }, from, this.evil) : thanks();
		};
		switch (s.k) {
			case 'ask': return [this.whoIAm(from)];
			case 'learnt': {
				const out: { say: Say; lie: boolean }[] = [];
				if (n.role !== this.face) { const a = this.whoIAm(from); out.push(a); if (a.say.k !== 'claim') return out; }
				const c = fresh() ?? this.myClues.at(-1);
				return [...out, c ? this.say({ k: 'clue', clue: c }, from, this.evil) : this.say({ k: 'nothing' }, from)];
			}
			case 'whom': {
				const x = this.accusing(), w = x === null ? null : this.why(x);
				if (x === null || !w || (w.why === 'gut' && this.m.day === 1)) return [this.say({ k: 'unsure' }, from)];
				return [this.say({ k: 'suspect', who: x, ...w }, from, this.evil && !mates(x))];
			}
			case 'of': {
				if (s.who === me) return [this.whoIAm(from)];
				const p = b.evil[s.who];
				if (this.evil ? this.m.frame.includes(s.who) : p > base * 1.3) return [this.say({ k: 'suspect', who: s.who, ...this.why(s.who) }, from, this.evil)];
				if (this.evil ? mates(s.who) && this.folk.loyal > 0.4 : p < base * 0.6) return [this.say({ k: 'trust', who: s.who }, from, this.evil)];
				return [this.say({ k: 'unsure', who: s.who }, from, this.evil && mates(s.who))];
			}
			case 'claim': if (s.role === this.face) return [this.say({ k: 'counter', who: from, role: this.face }, from, this.evil)]; return [inReturn()];
			case 'clue': return [inReturn()];
			case 'suspect': case 'plan': {
				if (s.who === me) return [this.whoIAm(from)];
				const yes = this.evil ? !mates(s.who) : b.evil[s.who] > base;
				return [this.say({ k: yes ? 'agree' : 'doubt', who: s.who }, from, this.evil)];
			}
			default: return [thanks()];
		}
	}
	/** I go to a real player and begin: what I would say first. */
	open(to: SeatId): { say: Say; lie: boolean } | null {
		const x = this.converse({ with: to, said: [], overheard: false });
		return x?.say.k === 'hail' ? this.converse({ with: to, said: [{ by: this.me, say: x.say }], overheard: false }) : x;
	}

	/**
	 * Something to say to the whole table now, or null. Calling out to everyone is for what matters: an ability used,
	 * a claim made or disputed, what bears on the Demon, a suspicion there is good reason for. All the rest (gossip, a
	 * feeling, a friend vouched for, who died) is for a word with whoever is near.
	 */
	/** What will not wait its turn: pointing, after the Boomdandy; the Vizier, once the hands are counted. Null: nothing. */
	atOnce(): { say: Say; lie: boolean } | null {
		const v = this.view;
		if (!v || v.phase !== 'day' || !this.card) return null;
		if (v.pointing) {
			if (this.m.spent.includes('pointed')) return null;
			this.m.spent.push('pointed');
			const b = this.believe(), live = this.others(), who = this.evil ? live.filter((s) => s !== this.m.demon && !this.m.mates.includes(s)).sort((x, y) => b.evil[y] - b.evil[x])[0] ?? live.find((s) => s !== this.m.demon) : live.sort((x, y) => b.demon[y] - b.demon[x])[0];
			return this.say({ k: 'use', role: 'boomdandy', who: who ?? this.living[0] }, null);
		}
		const n = v.nominations.at(-1), key = `v${v.n}:${v.nominations.length}`;
		if (!this.has('vizier') || !this.alive(this.me) || v.executed !== null || !n || n.votes === null || this.vote || this.m.spent.includes(key)) return null;
		this.m.spent.push(key);
		const friend = (s: SeatId) => s === this.me || s === this.m.demon || this.m.mates.includes(s), voters = this.m.lastVotes.find((x) => x.nominee === n.nominee)?.voters ?? [];
		if (friend(n.nominee) || !this.alive(n.nominee) || (n.secret ? !this.chance(0.5) : !voters.some((s) => !friend(s)))) return null;
		// (one already for it anyway is left to the town; and it is worth keeping for somebody who matters)
		if (v.block?.seat === n.nominee && this.chance(0.7)) return null;
		return this.chance(0.55 + 0.3 * this.folk.bold) ? this.say({ k: 'use', role: 'vizier', who: n.nominee }, null) : null;
	}
	speakUp(): { say: Say; lie: boolean } | null {
		// Mad today that somebody is evil: said to everyone, and soon.
		if (this.card && this.harped !== null && this.alive(this.me) && this.alive(this.harped) && !this.m.spent.includes('harped' + this.m.day)) {
			this.m.spent.push('harped' + this.m.day);
			if (this.chance(0.88)) return this.say({ k: 'suspect', who: this.harped, why: 'gut' }, null, true);
		}
		// The phrase, dropped as if it were nothing: once most days, and twice when there is little time left.
		if (this.card?.id === 'yaggababble' && this.m.phrase && this.alive(this.me)) {
			const k = this.m.spent.filter((x) => x === 'phrase' + this.m.day).length, most = this.m.day >= 2 && (this.folk.bold > 0.6 || this.living.length > 7) ? 2 : 1;
			if (k < most && this.chance(0.3)) { this.m.spent.push('phrase' + this.m.day); return this.say({ k: 'aside', text: this.m.phrase }, null); }
		}
		if (!this.card || this.m.spoke >= 1 + (this.m.day >= 3 ? 1 : 0) + Math.round(0.8 * this.folk.bold)) return null;
		const out = this.upTo();
		if (out) this.m.spoke++;
		return out;
	}
	private upTo(): { say: Say; lie: boolean } | null {
		const claims = this.claims(), all = this.others(false), publicly = all.length > 0 && all.every((s) => this.note(s).role === this.face);
		const use = this.aloud();
		if (use) return use;
		// Somebody else says they are what I say I am.
		const rival = [...claims].find(([s, c]) => c === this.face && this.alive(s) && s !== this.me);
		if (rival && !this.m.spent.includes('rival' + rival[0]) && this.chance(0.4 + 0.5 * this.folk.bold)) { this.m.spent.push('rival' + rival[0]); this.m.open = true; return this.say({ k: 'counter', who: rival[0], role: this.face }, null, this.evil); }
		if (!publicly && this.chance(0.6 * this.ready(null))) return this.claimTo(null);
		if (publicly) { const c = this.myClues.find((x) => !all.every((s) => this.note(s).clues.includes(clueKey(x)))); if (c && this.chance(0.7)) return this.say({ k: 'clue', clue: c }, null, this.evil); }
		const s = this.accusing();
		const w = s === null ? null : this.why(s);
		// (a reason the others can weigh; and late in the game, when there is little time left, a hunch will do)
		const sound = !!w && (['double', 'clue', 'changed'].includes(w.why) || (this.living.length <= 5 && w.why !== 'quiet'));
		return s !== null && w && sound && this.chance(0.2 + 0.4 * this.folk.bold) && this.worth(s, w, null) ? this.say({ k: 'suspect', who: s, ...w }, null, this.evil && !this.m.mates.includes(s)) : null;
	}
	/** Put up: do I say I am the Goblin? One who is, mostly; another of the evil now and then, where there might be one. */
	goblinSay(): { say: Say; lie: boolean } | null {
		const real = this.has('goblin');
		if (!this.sheet.some((c) => c.id === 'goblin') || !this.alive(this.me) || !(real ? this.chance(0.65 + 0.3 * this.folk.guile) : this.evil && this.chance(0.3 * this.folk.guile * this.skill.craft))) return null;
		return this.say({ k: 'use', role: 'goblin' }, null, !real);
	}
	/** Who the Damsel might be, to a Minion who has one guess: whoever has said so to a friend, else whoever's story does not hold. Null: not yet. */
	private damselGuess(): SeatId | null {
		const v = this.view;
		if (!this.m.damsel || this.m.spent.includes('damsel') || v?.guessers?.some((s) => s === this.me || this.m.mates.includes(s))) return null;
		const claims = this.claims(), all = [...claims.values()], rate = new Map(this.others().filter((s) => !this.m.mates.includes(s) && s !== this.m.demon).map((s) => {
			const c = claims.get(s), clues = this.m.facts.some((f) => f.k === 'clue' && f.by === s);
			return [s, (c === 'damsel' ? 9 : !c ? 0.5 + 0.15 * this.m.day : this.m.bluffs.includes(c) ? 3 : all.filter((x) => x === c).length > 1 ? 1 : (ONCE.has(c) || NIGHTLY.has(c)) && !clues ? 0.6 : clues ? 0 : 0.4) + 0.4 * this.r()] as const;
		}));
		const top = [...rate].sort((a, b) => b[1] - a[1])[0];
		if (!top) return null;
		const late = this.living.length <= 4 || (!!v?.leviathan && this.m.day >= 5);
		return top[1] >= 3 || (late && this.chance(0.5)) || (this.m.day >= 3 && this.chance(0.08 + 0.12 * this.folk.bold)) ? top[0] : null;
	}
	/** An ability used aloud, for the Storyteller to act on. The evil may pretend to one. */
	private aloud(): { say: Say; lie: boolean } | null {
		const c = this.face, once = (k: string) => !this.m.spent.includes(k) && (this.m.spent.push(k), true), b = this.believe(this.evil);
		const d = this.damselGuess();
		// Asked to join a cult: yes, for one who seems good (if they are, it is a win; if they are not, it is a loss).
		for (const q of this.view?.cults ?? []) if (q.by !== this.me && !q.joined.includes(this.me) && once(`cult${this.m.day}>${q.by}`) && (this.evil ? this.chance(0.4) : b.evil[q.by] < 0.3 + 0.15 * this.folk.trusting && this.chance(0.75))) return this.say({ k: 'use', role: 'cult-leader', who: q.by }, null);
		if (d !== null && once('damsel')) return this.say({ k: 'use', role: 'damsel', who: d }, null);
		if (!this.alive(this.me)) {
			if (this.has('klutz') && once('klutz')) return this.say({ k: 'use', role: 'klutz', who: this.others().sort((x, y) => b.evil[x] - b.evil[y])[0] }, null);
			if (this.has('moonchild') && once('moonchild')) return this.say({ k: 'use', role: 'moonchild', who: this.ranked()[0] }, null);
			return null;
		}
		if (this.mad) return null;
		if (this.has('psychopath') && this.view?.nominations.length === 0 && this.chance(0.8) && once('struck' + this.m.day)) {
			const cl = this.claims(), at = this.others().filter((s) => s !== this.m.demon && !this.m.mates.includes(s)).sort((x, y) => (DREADED[cl.get(y) ?? ''] ?? 0.25) - (DREADED[cl.get(x) ?? ''] ?? 0.25) + 0.3 * (this.r() - 0.5))[0];
			if (at !== undefined) return this.say({ k: 'use', role: 'psychopath', who: at }, null);
		}
		const brewed = this.card!.id === 'alchemist' && !!this.m.also?.some((x) => ['spy', 'widow', 'wraith'].includes(x));
		if ((brewed || (c === 'magician' && this.sheet.some((x) => x.id === 'wraith'))) && !this.evil && this.m.day >= 2 && this.chance(0.4) && once('wraith' + this.m.day)) {
			const at = this.others().sort((x, y) => b.evil[y] - b.demon[y] - b.evil[x] + b.demon[x])[0];
			if (at !== undefined) return this.say({ k: 'use', role: brewed ? 'alchemist' : 'magician', who: at }, null);
		}
		if (c === 'alsaahir' && this.m.day >= 2 && once('accused' + this.m.day)) {
			const n = EVILS[Math.min(15, this.order.length)], known = (this.m.crowned ?? []).filter((s) => s !== this.me), all = this.others(false), D = all.filter((s) => !known.includes(s)).sort((x, y) => b.demon[y] - b.demon[x])[0];
			const ms = [...known, ...all.filter((s) => s !== D && !known.includes(s)).sort((x, y) => b.evil[y] - b.demon[y] - b.evil[x] + b.demon[x])].slice(0, n);
			if (D !== undefined) return this.say({ k: 'use', role: 'alsaahir', text: `${ms.join()};${D}` }, null, this.evil);
		}
		if (c === 'slayer') {
			const s = this.evil ? this.accusing() : this.others().sort((x, y) => b.demon[y] - b.demon[x])[0];
			if (s !== null && s !== undefined && (b.demon[s] > 0.38 || this.m.day >= 3 + Math.round(1 - this.folk.bold)) && (!this.evil || this.chance(0.5 * this.folk.guile)) && once('slayer')) return this.say({ k: 'use', role: 'slayer', who: s }, null, this.evil);
		}
		if (c === 'juggler' && !this.evil && this.m.day === 1 && [...this.claims()].length >= 2 && once('juggler')) return this.say({ k: 'use', role: 'juggler', text: [...this.claims()].slice(0, 5).map(([s, r]) => `${s}:${r}`).join() }, null);
		// (a gossip that is true kills somebody: said of whoever is most likely the Demon, or not at all)
		if (c === 'gossip' && this.chance(this.evil ? 0.4 : 0.7) && once('gossip' + this.m.day)) { const who = this.accusing(); if (who !== null) return this.say({ k: 'use', role: 'gossip', who, text: 'evil' }, null, this.evil); }
		if (c === 'cult-leader' && !this.mad && this.m.day >= 2 && this.has('cult-leader') && this.chance(0.6) && once('cult' + this.m.day)) return this.say({ k: 'use', role: 'cult-leader' }, null);
		if (this.has('puzzlemaster') && !this.evil && this.m.day >= 2 && this.chance(0.5) && once('puzzlemaster')) {
			// (whoever's word fits the rest the least, and does not seem evil for it)
			const who = this.others(true).sort((x, y) => (b.evil[x] < 0.5 ? b.evil[y] < 0.5 ? b.evil[y] - b.evil[x] : -1 : 1))[0];
			return this.say({ k: 'use', role: 'puzzlemaster', who }, null);
		}
		// The Amnesiac guesses once a day; and if no night has woken them for it, sees whether it is one to ask for.
		if (c === 'amnesiac' && this.has('amnesiac') && !this.m.riddle?.answers.some((a) => !a.day) && once('ask' + this.m.day)) return this.say({ k: 'use', role: 'amnesiac-ask', text: this.others().sort((x, y) => b.evil[y] - b.evil[x]).slice(0, 3).join() }, null);
		if (c === 'amnesiac' && this.has('amnesiac') && !this.m.riddle?.is && once('guess' + this.m.day)) { const g = this.guess(); return this.say({ k: 'use', role: 'amnesiac', text: [g.when, g.who, g.what, g.how].join('/') }, null); }
		if ((c === 'savant' || c === 'artist' || c === 'fisherman') && (!this.evil || this.has(c)) && once(c + (c === 'savant' ? this.m.day : ''))) return this.say({ k: 'use', role: c, who: this.accusing() ?? undefined }, null);
		// The Cannibal tries what the last one executed said they were, if that is something to ask for.
		const ate = c === 'cannibal' && !this.evil ? this.m.facts.filter((f) => f.k === 'gone' && f.how === 'executed').at(-1) : undefined, was = ate?.k === 'gone' ? this.claims().get(ate.seat) : undefined;
		if (was && ['savant', 'artist', 'fisherman'].includes(was) && once(`try${was}${was === 'savant' ? this.m.day : ''}`)) return this.say({ k: 'use', role: was, who: this.accusing() ?? undefined }, null);
		return null;
	}

	/** Whoever was lost in the night, if I have not yet spoken of it to this one. */
	private loss(to: SeatId): SeatId | null {
		const lost = this.m.facts.filter((f) => f.k === 'gone').at(-1), k = `m${this.m.day}>${to}`;
		if (this.m.night < 2 || lost?.k !== 'gone' || lost.how !== 'night' || this.alive(lost.seat) || lost.seat === to || lost.seat === this.me || this.m.aired.some((x) => x.startsWith(`m${this.m.day}>`))) return null;
		this.m.aired.push(k);
		return lost.seat;
	}

	/** Something said in my hearing. */
	hear(u: Utter) {
		if (u.by === this.me) return;
		const s = u.say, ours = this.evil && this.friends.includes(u.by);
		// (a poor memory loses some of it, though never what was said to its face)
		if (u.open && !this.chance(this.skill.recall)) return;
		// How they sounded: a little to go on, and easily misread.
		if (!ours && s.k !== 'use') this.fact({ k: 'read', by: u.by, v: (u.tell - 0.42 + 0.3 * (this.r() - 0.5)) * 0.2 * this.wits });
		switch (s.k) {
			case 'claim': case 'counter': {
				this.fact({ k: 'claim', by: u.by, role: s.role, day: this.m.day, open: u.open });
				if (this.evil && this.m.demon === this.me) this.coverIfTaken(s.role);
				if (!u.open) this.like(u.by, 0.12 * this.folk.trusting);
				break;
			}
			case 'clue': this.fact({ k: 'clue', by: u.by, clue: s.clue }); break;
			case 'rumour': if (s.who !== this.me && !this.claims().has(s.who)) this.fact({ k: 'claim', by: s.who, role: s.role, day: this.m.day, hand: true, open: u.open }); break;
			case 'suspect': case 'accuse': case 'plan':
				// (once said to everyone it need not be said to everyone again)
				if (u.open && s.k === 'suspect' && !this.m.aired.includes(`${s.who}`)) this.m.aired.push(`${s.who}`);
				if (s.who === this.me) this.like(u.by, -0.25 * this.folk.grudge);
				else if (!this.evil && !this.m.echoes.includes(`${u.by}>${s.who}`)) { this.m.echoes.push(`${u.by}>${s.who}`); const b = this.believe(); const trust = 0.5 - b.evil[u.by]; if (trust > 0) this.fact({ k: 'read', by: s.who, v: 0.12 * trust * (0.5 + this.folk.trusting) }); }
				break;
			// (the very same words again, where there might be a Yaggababble)
			case 'aside': if (s.text && u.open && this.sheet.some((c) => c.id === 'yaggababble')) { const key = `${u.by}:${s.text}`; if (this.m.refrains?.includes(key)) { if (!this.evil) this.fact({ k: 'read', by: u.by, v: 0.35 }); } else this.m.refrains = [...(this.m.refrains ?? []), key]; } break;
			case 'trust': if (s.who === this.me) this.like(u.by, 0.15); break;
			// (one who kills in front of everybody is what they say they are)
			case 'use': if (s.role === 'psychopath') { if (!this.evil) this.fact({ k: 'read', by: u.by, v: 2.5 }); break; }
				if (!['klutz', 'moonchild', 'goblin', 'damsel', 'boomdandy', 'vizier'].includes(s.role)) this.fact({ k: 'claim', by: u.by, role: s.role, day: this.m.day }); break;
			case 'bluffs':
				if (ours) { this.m.bluffs = [...s.roles]; if (!Object.values(this.m.told).some((t) => t.role)) { this.m.face = null; this.m.fakes = []; this.coverUp(); this.invent(); } }
				else if (!this.evil) for (const x of [u.by]) this.fact({ k: 'read', by: x, v: 2 });
				break;
			case 'cover':
				if (ours && s.role === this.m.face && !Object.values(this.m.told).some((t) => t.role)) { this.fact({ k: 'claim', by: u.by, role: s.role, day: this.m.day }); this.m.face = null; this.coverUp(); this.invent(); }
				else if (!this.evil) this.fact({ k: 'read', by: u.by, v: 2 });
				break;
			case 'frame':
				if (ours && !this.m.frame.includes(s.who) && s.who !== this.me && this.m.frame.length) { this.m.frame = [s.who, ...this.m.frame.slice(0, -1)]; }
				else if (!this.evil) this.fact({ k: 'read', by: u.by, v: 2 });
		}
	}
	private coverIfTaken(role: CharacterId) { if (this.m.face === role && !Object.values(this.m.told).some((t) => t.role)) { this.m.face = null; this.coverUp(); this.invent(); } }

	/** How uneasy I sound, saying this: a good liar hardly at all, and an honest player now and then for no reason. */
	tell(lie: boolean): number {
		const slack = lie ? 0.62 - 0.3 * this.folk.guile * (0.5 + 0.5 * this.skill.craft) : 0.34 + 0.06 * (1 - this.folk.bold);
		return clamp(slack + 0.36 * (this.r() - 0.5));
	}

	// ---- nominating and voting ------------------------------------------------------------------------------

	/** The day it must be done on, or never. */
	private get lastDay() { return !!this.view?.leviathan && this.m.day >= 5; }
	/** Whom I nominate now, or null. `wait`: how long the table has sat with nobody nominated (0 fresh, 1 an age). */
	nominate(wait: number): SeatId | null {
		const v = this.view;
		// In a riot whoever was nominated last nominates, dead as they are, and there is no choosing not to.
		if (v?.riot && v.phase === 'day' && v.executed === null) {
			if (v.riot.next !== null && v.riot.next !== this.me) return null;
			if (v.riot.next === null && !this.alive(this.me)) return null;
			const free = this.others().filter((s) => this.alive(s)), theirs = free.filter((s) => !this.m.mates.includes(s) && s !== this.m.demon);
			return this.ranked(this.evil && theirs.length ? theirs : free)[0] ?? null;
		}
		if (v && v.phase === 'day' && this.alive(this.me) && this.m.nominated !== this.m.day && v.executed === null && !v.block && !v.nominations.some((n) => n.nominator === this.me || n.nominee === NO) && this.trial() > 0 && this.chance(this.trial() * 0.5 * (0.3 + wait))) return NO;
		if (!v || v.phase !== 'day' || !(this.alive(this.me) || v.seats.find((s) => s.id === this.me)?.wails) || this.m.nominated === this.m.day || v.executed !== null) return null;
		if (v.stNominates || v.earlier !== undefined) return null;
		// (nobody puts up one who cannot die by day)
		const free = this.others().filter((s) => !v.nominations.some((n) => n.nominee === s) && !v.crowned?.includes(s));
		if (!free.length || v.nominations.some((n) => n.nominator === this.me)) return null;
		if (this.has('golem') && this.m.spent.includes('golem')) return null;
		if (this.card?.id === 'fearmonger' && this.m.feared !== undefined && free.includes(this.m.feared) && this.accusing() === this.m.feared && this.chance(0.25 + 0.4 * wait)) return this.m.feared;
		const target = this.evil ? (free.includes(this.accusing() ?? -1) ? this.accusing()! : this.ranked(free)[0]) : this.ranked(free)[0], alive = this.living.length;
		if (this.evil && (target === this.m.demon || this.m.mates.includes(target)) && !this.turncoat) return null;
		// Someone already on the block I would sooner see go: let it stand.
		if (v.block && this.want(v.block.seat) >= this.want(target) - 0.05) return null;
		const fair = 1.35 / Math.max(3, alive), keen = this.evil ? 0.3 + 0.35 * this.folk.bold : clamp((this.want(target) - fair) * 2.2) + 0.2 * this.folk.bold;
		// (the first day there is little to go on: many games pass it by, some do not)
		const p = clamp(keen + (this.lastDay ? 0.4 : this.view?.leviathan && this.m.wrong && !this.evil ? -0.25 : 0) + 0.7 * wait - (this.m.day === 1 ? 0.3 : 0) + (this.claims().get(this.me) === 'mayor' && alive === 3 ? -1 : 0));
		// (the Golem has one blow: kept for somebody they are nearly sure of, or for when time is short)
		if (this.has('golem') && alive > 4 && this.believe().demon[target] < 0.45) return null;
		// (each name put up makes the next less worth the time)
		return this.chance((p * 0.5) / (1 + 0.8 * v.nominations.length)) ? target : null;
	}
	/** How much I would have the Storyteller executed (only where there may be an Atheist: good wins by it if there is one, and evil if not). */
	private trial(): number {
		if (!this.sheet.some((c) => c.id === 'atheist') || this.m.day < 2) return 0;
		const alive = this.living.length, late = alive <= 4 ? 0.35 : alive <= 6 ? 0.15 : 0;
		if (this.card?.id === 'atheist') return 0.45 + 2 * late;
		const said = [...this.claims()].filter(([s, c]) => c === 'atheist' && s !== this.me).map(([s]) => s);
		if (this.evil) return said.length ? 0.35 + late : late;
		return said.length ? clamp(0.3 + late * 2 - this.believe().evil[said[0]] * 0.7) : late / 3;
	}
	asked() { this.m.nominated = this.m.day; if (this.has('golem')) this.m.spent.push('golem'); }

	/** My words when I have put somebody up, when I am put up myself, and when others are. */
	accuse(who: SeatId): { say: Say; lie: boolean } { if (who === NO) return { say: { k: 'aside', text: 'I think there is nobody evil here at all. I nominate the Storyteller.' }, lie: this.evil }; return this.say({ k: 'accuse', who, ...this.why(who) }, null, this.evil && !this.m.mates.includes(who)); }
	defend(): { say: Say; lie: boolean } {
		this.m.open = true;
		if (!this.evil && !['damsel', 'mutant', 'hermit'].includes(this.card!.id)) this.m.face = null;
		const lie = this.face !== this.card!.id;
		for (const s of this.others(false)) this.note(s).role = this.face;
		return { say: { k: 'defend', role: this.face }, lie };
	}
	comment(nominee: SeatId): { say: Say; lie: boolean } | null {
		if (nominee === NO || nominee === this.me || !this.chance(0.25 + 0.4 * this.folk.chatty)) return null;
		const yes = this.raise(nominee, true);
		return this.say({ k: yes ? 'back' : 'spare', who: nominee }, null, this.evil && yes !== !this.m.mates.includes(nominee));
	}
	/** Does my hand go up for this player? */
	raise(nominee: SeatId, onlyThinking = false): boolean {
		const v = this.view, seat = v?.seats.find((s) => s.id === this.me);
		if (!v || !seat) return false;
		const dead = !seat.alive && !seat.wails, alive = this.living.length, last = alive <= 4 || this.lastDay;
		if (dead && !seat.ghostVote && !v.freeDeadVotes && !seat.wails) return false;
		// The Zealot must, with five or more alive.
		if (this.has('zealot') && !dead && this.living.length >= 5) return true;
		if (nominee === NO) return this.evil ? !onlyThinking && this.chance(0.45 + this.trial()) : this.chance(this.card?.id === 'atheist' ? 1 : this.trial() * 1.6);
		if (nominee === this.me && this.card?.id === 'goblin' && v.goblins?.includes(this.me)) return this.chance(0.6);
		if (nominee === this.me) return !this.evil && this.folk.id === 'candide' && this.chance(0.1);
		// The Butler follows their master (as best a player can: their hand up already).
		if (this.has('butler') && !onlyThinking && this.vote && !this.vote.raised.includes(this.m.liking[-1] as number ?? -1) && this.m.spent.some((x) => x.startsWith('master'))) {
			const master = Number(this.m.spent.filter((x) => x.startsWith('master')).at(-1)!.slice(6));
			if (!this.vote.raised.includes(master) && !this.vote.counted.includes(master)) return false;
		}
		if (this.chance(this.skill.noise * 0.6)) return this.chance(0.4);
		const w = this.want(nominee), field = this.ranked(), rank = field.indexOf(nominee), block = v.block && v.block.seat !== nominee ? v.block.seat : null;
		if (this.evil) {
			if (nominee === this.m.demon) return this.turncoat && this.chance(0.35) && !last;
			if (v.goblins?.includes(nominee) && this.m.mates.includes(nominee)) return !dead || last || this.chance(0.6);
			if (this.m.mates.includes(nominee)) return !last && (this.turncoat || this.chance(0.3 * this.skill.craft));
			// The evil vote where a good player might: often, but not on every hand.
			if (dead && !last) return this.chance(0.1);
			return last || this.chance(0.45 + 0.35 * this.believe(true).evil[nominee] + (block !== null && (block === this.m.demon || this.m.mates.includes(block)) ? 0.4 : 0));
		}
		if (block !== null && this.want(block) > w + 0.03) return false;
		// The Goblin dead by our hands is the end: only for one who is surely the Demon, saying so to be spared.
		if (v.goblins?.includes(nominee)) return this.believe().demon[nominee] > 0.7;
		// Under a Leviathan one mistake is all there is.
		if (v.leviathan && !last && this.m.wrong && this.believe().demon[nominee] < 0.5) return false;
		if (last) return rank === 0 || (rank === 1 && w > this.want(field[0]) - 0.06);
		const fair = 1.35 / Math.max(3, field.length + 1);
		// A dead player's one vote is kept for when it counts.
		if (dead) return (this.believe().demon[nominee] > 0.42 && rank === 0) || (alive <= 6 && rank === 0 && this.chance(0.5));
		const eager = this.m.day === 1 ? 0.12 : 0;
		return w > fair * (0.95 + eager) || (rank <= Math.floor(field.length / 4) && this.chance(0.45 - eager));
	}

	// ---- the night ---------------------------------------------------------------------------------------------

	/** My choice on a night page: players, and a character to tell the Storyteller where one goes with it. */
	choose(w: Wake): { picks: SeatId[]; character?: CharacterId } {
		const p = w.pick!;
		if (p.choice) return { picks: [this.yes(w) ? w.seat! : NO] };
		const out = this.chooses(w);
		if (p.characters?.length && out.character && !out.character.split('+').every((c) => p.characters!.includes(c))) out.character = p.characters[0];
		// (one they have to choose tonight, whoever else)
		return p.must === undefined || out.picks.includes(p.must) ? out : { ...out, picks: [p.must, ...out.picks.slice(1)] };
	}
	/** A yes or a no: to live, whom the Al-Hadikhia chose; to be drunk until dusk, the Organ Grinder. */
	private yes(w: Wake): boolean {
		if (/drunk/i.test(w.pick!.choice!.yes)) return this.chance(this.m.demon !== null && this.believe(true).demon[this.m.demon] > 0.45 ? 0.1 : 0.3);
		// (if all three live, all three die: somebody has to give way, and it is easier for the dead, and for one whose night is done)
		if (!this.alive(this.me)) return this.chance(this.evil ? 0.55 : 0.6);
		if (w.as === 'lil-monsta') return this.chance(0.6);
		if (this.m.demon === this.me) return true;
		return this.chance(this.evil ? 0.8 : ONCE.has(this.card?.id ?? '') || this.team(this.card?.id ?? '') === 'outsider' ? 0.5 : 0.72);
	}
	private chooses(w: Wake): { picks: SeatId[]; character?: CharacterId } {
		const p = w.pick!, role = w.as ?? w.role, can = p.allowed, b = this.believe(), claims = this.claims();
		const best = (score: (s: SeatId) => number, n = p.count) => {
			const rate = new Map(can.map((s) => [s, score(s) + 0.12 * this.r() + (this.skill.noise > 0.2 ? 0.3 * this.r() : 0)]));
			return [...can].sort((x, y) => rate.get(y)! - rate.get(x)!).slice(0, n);
		};
		const mates = new Set([this.me, ...this.m.mates]), live = (s: SeatId) => (this.alive(s) ? 0 : -8);
		// Who somebody is to be: the Kazali's Minions, the Summoner's Demon, the Engineer's choice, and what the Hatter's death offers.
		// The dead Barber's swap: hand the Demon on to a Minion when the town is closing in; else muddle two of the good; or leave it.
		if (w.as === 'barber') {
			const about = can.filter((s) => this.alive(s) && s !== this.me), pals = about.filter((s) => this.m.mates.includes(s)), good = about.filter((s) => !pals.includes(s));
			const town = this.believe(true);
			if (can.includes(this.me) && pals.length && town.demon[this.me] > 0.4 && this.chance(0.7)) return { picks: [this.me, pals.reduce((x, y) => (town.evil[y] < town.evil[x] ? y : x))] };
			if (good.length < 2 || this.chance(0.45)) return { picks: [] };
			const one = this.one(good);
			return { picks: [one, this.one(good.filter((s) => s !== one))] };
		}
		if (p.characters?.length && (w.as === 'hatter' || ['kazali', 'summoner', 'engineer'].includes(role))) {
			const from = p.characters, demons = from.filter((c) => this.team(c) === 'demon');
			if (w.as === 'hatter') return !p.optional || this.chance(0.65) ? { picks: [], character: this.one(from) } : { picks: [] };
			if (role === 'engineer') {
				if (this.m.night < 5 && this.chance(this.m.night === 1 ? 0.8 : 0.45)) return { picks: [] };
				const minions = from.filter((c) => !demons.includes(c)), n = p.minions ?? 0;
				if (demons.length && (this.chance(0.55) || minions.length < n || !n)) return { picks: [], character: this.one(demons) };
				const some: CharacterId[] = [];
				while (some.length < n) some.push(this.one(minions.filter((c) => !some.includes(c))));
				return { picks: [], character: some.join('+') };
			}
			// (one that must sit somewhere, only if somebody they would choose sits there)
			if (p.optional && this.chance(0.6)) return { picks: [] };
			// (anybody will do for a Minion; for the Demon, somebody the table likes, and more often not one of the Minions it may already doubt)
			const picks = p.count ? best((s) => (s === this.me ? -9 : 0) + (this.alive(s) ? 0 : -8) + (role === 'summoner' ? -b.evil[s] + (this.m.mates.includes(s) ? -0.2 : 0) + 0.6 * this.r() : this.r())) : [];
			const fit = from.filter((c) => !p.only?.[c] || picks.every((s) => p.only![c].includes(s)));
			return { picks, character: this.one(fit.length ? fit : from) };
		}
		// (whoever the table doubts least minds it)
		if (role === 'lil-monsta') return { picks: best((s) => -this.want(s) + live(s) + 0.3 * this.r()) };
		// One wish: not the first night, and for whatever evil lacks.
		if (p.wishes) {
			if (this.m.night < 2 || this.chance(this.m.night === 2 ? 0.4 : 0.15)) return { picks: [] };
			const have = (x: string) => p.wishes!.some((q) => q.id === x), hot = this.m.demon !== null && this.believe(true).demon[this.m.demon] > 0.35;
			const wish = hot && have('rope') ? 'rope' : this.one(p.wishes.filter((x) => x.id !== 'own' && x.id !== 'rope').map((x) => x.id)), mark = (s: SeatId) => (s === this.me || mates.has(s) ? -10 : 0) + live(s) + (DREADED[claims.get(s) ?? ''] ?? 0.25);
			return { picks: p.wishes.find((x) => x.id === wish)!.needs ? best(mark, 1) : [], character: wish };
		}
		let picks: SeatId[];
		// (it is worth more once there is somebody to trust with it)
		if (role === 'huntsman') {
			const found = [...claims].find(([s, c]) => c === 'damsel' && this.alive(s) && can.includes(s))?.[0];
			if (found !== undefined) return { picks: [found] };
			if (this.m.night < 4 && this.chance(this.m.night === 1 ? 0.85 : 0.6)) return { picks: [] };
			// (whoever is cagey about who they are, and does not seem evil)
			return { picks: best((s) => live(s) - (s === this.me ? 9 : 0) - b.evil[s] + (claims.has(s) ? (this.team(claims.get(s)!) === 'outsider' ? 0.1 : -0.4) : 0.3)) };
		}
		if (role === 'ojo') {
			// (they aim at a player, by what that player says they are)
			const town = this.believe(true), marks = this.others(true).filter((s) => !mates.has(s)), said = new Set(claims.values());
			const at = marks.map((s) => [s, 0.8 * (DREADED[claims.get(s) ?? ''] ?? 0.1) - 0.7 * town.evil[s] + 0.5 * this.r()] as const).filter(([s]) => claims.has(s) && this.team(claims.get(s)!) !== 'demon' && !this.m.spent.includes('ojo:' + claims.get(s))).sort((x, y) => y[1] - x[1])[0];
			const loose = this.charsOf('townsfolk').filter((c) => !this.m.bluffs.includes(c) && !said.has(c)), character = at ? claims.get(at[0])! : this.one(loose.length ? loose : this.charsOf('townsfolk'));
			this.m.spent.push('ojo:' + character);
			return { picks: [], character };
		}
		if (role === 'lleech' && /host/i.test(p.prompt)) {
			// (somebody good, whom nobody will hurry to kill)
			const picks = best((s) => live(s) + (mates.has(s) ? -2 : 0) - (s === this.me ? 9 : 0) + 0.4 * this.r());
			this.m.spent.push('host' + picks[0]);
			return { picks };
		}
		if (role === 'nightwatchman' && this.m.night < 3 && this.chance(this.m.night === 1 ? 0.75 : 0.4)) return { picks: [] };
		if (KILLS.has(role)) {
			const town = this.believe(true);
			// The Imp in a corner: better a Minion inherits than the game ends.
			const heir = this.m.mates.find((s) => this.alive(s));
			if (role === 'imp' && can.includes(this.me) && heir !== undefined && this.m.level !== 'novice' && this.m.night >= 3 && town.demon[this.me] > 0.4 && town.evil[heir] < 0.45 && this.chance(0.7)) picks = [this.me];
			else picks = best((s) => (mates.has(s) || this.m.spent.includes('host' + s) || (role === 'al-hadikhia' && s === this.me) ? -5 : 0) - (s === this.me ? 1.5 : 0) + live(s) + 0.8 * (DREADED[claims.get(s) ?? ''] ?? 0.25) * this.skill.craft - 0.7 * town.evil[s] - (this.m.frame.includes(s) ? 0.5 : 0) - 0.15 * Math.min(4, this.m.liking[s] ?? 0) - 0.8 * (this.m.marked ?? []).filter((x) => x === s).length);
			this.m.marked = [...(this.m.marked ?? []), ...picks];
		} else if (HARMS.has(role)) picks = best((s) => (mates.has(s) ? -10 : 0) + live(s) + (NIGHTLY.has(claims.get(s) ?? '') ? 0.8 : 0) + (this.m.night === 1 ? 0 : 0.3 * this.r()));
		else if (role === 'devils-advocate') picks = best((s) => (s === this.m.demon ? 1 + this.believe(true).evil[s] : mates.has(s) ? 0.6 : 0));
		else if (GUARDS.has(role)) picks = best((s) => (role === 'professor' ? 0 : live(s)) - b.evil[s] + 0.5 * (DREADED[claims.get(s) ?? ''] ?? 0.1) + 0.2 * (this.m.liking[s] ?? 0));
		else if (LEARNS.has(role)) {
			const known = new Set(this.m.clues.flatMap((c) => c.players));
			picks = best((s) => live(s) * (role === 'ravenkeeper' ? 0.1 : 1) + b.demon[s] + 0.3 * b.evil[s] - (known.has(s) ? 0.25 : 0) - (s === this.me ? 1 : 0) + 0.2 * this.r());
		} else picks = best((s) => live(s) + (this.evil ? (mates.has(s) ? -1 : 0) : b.evil[s]));
		if (role === 'fearmonger') {
			// (a new choice is told to everyone: the old one is kept while they live)
			const old = this.m.feared;
			if (old !== undefined && this.alive(old) && !mates.has(old) && this.chance(0.8)) return { picks: [old] };
			const bb = this.believe(true), at = this.others().filter((s) => !mates.has(s) && s !== this.m.demon).sort((x, y) => bb.evil[y] - bb.evil[x] + 0.1 * (this.r() - 0.5))[0];
			this.m.feared = at ?? picks[0];
			return { picks: [this.m.feared] };
		}
		if (role === 'butler') this.m.spent.push('master' + picks[0]);
		if (role === 'philosopher') {
			// Not at once, mostly: once others have said who they are, it is plainer what is missing.
			const from = w.pick?.characters ?? this.charsOf('townsfolk'), said = new Set(claims.values()), lost = new Set([...claims].filter(([s]) => !this.alive(s)).map(([, c]) => c));
			if (this.m.night < 3 && this.chance(this.m.night === 1 ? 0.7 : 0.35)) return { picks: [] };
			const rate = new Map(from.filter((c) => this.team(c) === 'townsfolk').map((c) => [c, (DREADED[c] ?? 0.2) + (lost.has(c) ? 0.3 : said.has(c) ? -1 : 0) + (ONCE.has(c) && this.m.night > 1 ? 0.2 : 0) + 0.4 * this.r()]));
			const top = [...rate].sort((x, y) => y[1] - x[1])[0];
			return top ? { picks: [], character: top[0] } : { picks: [] };
		}
		const need = ['gambler', 'cerenovus', 'pit-hag', 'courtier', 'philosopher'].includes(role);
		if (!need) return { picks };
		const free = this.charsOf('townsfolk').filter((c) => ![...claims.values()].includes(c));
		if (role === 'pit-hag') {
			// (one that is already about cannot be made again: what came of nothing before is not tried twice)
			const said = new Set([...claims.values(), this.card!.id]), left = (t: string) => this.charsOf(t).filter((c) => (w.pick?.characters ?? this.sheet.map((x) => x.id)).includes(c) && !said.has(c) && !this.m.spent.includes('hag:' + c));
			const out = left('outsider'), plain = left('townsfolk').filter((c) => (DREADED[c] ?? 0) < 0.6), c = this.one(out.length && this.chance(0.75) ? out : plain.length ? plain : left('townsfolk').concat(this.charsOf('outsider')));
			this.m.spent.push('hag:' + c);
			return { picks, character: c };
		}
		const character = role === 'gambler' ? claims.get(picks[0]) ?? this.one(this.charsOf('townsfolk')) : role === 'courtier' ? this.one(this.charsOf('demon')) : role === 'cerenovus' ? this.one(this.charsOf('townsfolk')) : this.one(free.length ? free : this.charsOf('townsfolk'));
		return { picks, character };
	}

	// ---- for the Storyteller to look at -------------------------------------------------------------------------

	/** What they make of everyone: from sure of to sure against (the evil: friends, and what they think the town thinks). */
	tiers(): { name: string; seats: SeatId[] }[] {
		const b = this.evil ? this.believe(true) : this.believe(), base = (EVILS[Math.min(15, this.order.length)] + 1) / Math.max(5, this.order.length - 1);
		const all = this.others(false).sort((x, y) => b.evil[x] + b.demon[x] - b.evil[y] - b.demon[y]), free = all.filter((s) => !this.m.mates.includes(s)), part = (lo: number, hi: number) => free.filter((s) => b.evil[s] / base >= lo && b.evil[s] / base < hi);
		return [
			...(this.evil && this.m.mates.length ? [{ name: 'Friends', seats: this.m.mates.slice() }] : []),
			{ name: this.evil ? 'The town trusts' : 'Trusts', seats: part(0, 0.5) }, { name: this.evil ? 'Nobody minds' : 'Seems fair', seats: part(0.5, 0.95) },
			{ name: this.evil ? 'In some doubt' : 'Not sure', seats: part(0.95, 1.5) }, { name: this.evil ? 'Easy to blame' : 'Suspects', seats: part(1.5, 99) }
		].filter((t) => t.seats.length);
	}
	/** What they are up to, in a line or two. `name` gives a player's name, `char` a character's. */
	plan(name: (s: SeatId) => string, char: (c: CharacterId) => string): string[] {
		if (!this.card || !this.order.length) return ['Waiting for a character.'];
		const out: string[] = [], a = this.accusing(), seek = this.living.length ? this.others(false).filter((s) => !this.claims().has(s)) : [];
		if (this.evil) {
			if (this.m.face) out.push(`Says they are the ${char(this.m.face)}.`);
			if (a !== null) out.push(`Wants the town to blame ${name(a)}.`);
			if (this.turncoat) out.push('Would give up a friend to be believed.');
		} else {
			if (this.m.face) out.push(`Says they are the ${char(this.m.face)}, hoping the Demon wastes a night on them.`);
			else if (!this.m.open) out.push(this.ready(null) > 0.4 ? 'Means to tell the table who they are.' : 'Is keeping their character quiet for now.');
			if (a !== null && this.order.length >= 5) out.push(`Would execute ${name(a)} today.`);
		}
		if (seek.length && this.m.day) out.push(`Wants to know more about ${seek.slice(0, 2).map(name).join(' and ')}.`);
		return out;
	}
}
const mask = (s: SeatId[]) => s.reduce((m, x) => m | (1 << x), 0);
