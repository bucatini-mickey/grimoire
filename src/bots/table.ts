/**
 * table.ts - the practice table: a room full of pretend phones.
 *
 * To the Storyteller's page this is a link like any other (net/link.ts HostLink): it sends each phone what a player
 * may see, and the phones answer as a player's would. Nothing here knows more than a real table would, and nothing
 * goes over a network. Behind each phone sits a mind (mind.ts).
 *
 * The table also gives them a place to talk. In Party the pairs simply lean together; in the Village (walk.ts) they
 * must walk to one another, and whoever is near enough overhears. Everything said goes in the log, for the
 * Storyteller to read: who said what to whom, and whether they knew it for a lie.
 *
 * Time is the table's own: `tick(ms)` moves it on, so that a game can be run at any pace, paused, or played through
 * in a test in no time at all.
 */
import { nextPage } from '../ui/wakepages.ts';
import type { Page } from '../ui/wakepages.ts';
import type { SeatId } from '../core/index.ts';
import { rng } from '../core/index.ts';
import type { HostMsg, PlayerMsg } from '../net/protocol.ts';
import type { HostLink } from '../net/link.ts';
import { picked as picked_ } from '../net/protocol.ts';
import type { Wake } from '../net/views.ts';
import type { Look } from '../town/avatar.ts';
import { CAST, folkOf, levelOf, wearOf } from './cast.ts';
import type { Level } from './cast.ts';
import { Mind, newMemory } from './mind.ts';
import type { Memory, Say, Utter } from './mind.ts';
import { clueText, words } from './talk.ts';
import { Walkers } from './walk.ts';
import { FORMS } from './tap.ts';
import type { Tap, TalkLine } from './tap.ts';

export interface Seat { client: string; mem: Memory }
/** The whole table as it is put away with the saved game. */
export interface TableSave { level: Level | 'own'; seed: number; bots: Seat[]; log: Utter[]; n: number }

/** Who comes to the table: a mixed company, never two of the same. */
/** `level`: how well they all play, or each as they do (`own`). */
export function gather(count: number, level: Level | 'own', seed: number, folk?: string[]): TableSave {
	const r = rng(seed), pool = CAST.map((c) => c.id).filter((id) => !folk?.includes(id)).sort(() => r() - 0.5);
	const names = [...(folk ?? []), ...pool].slice(0, count);
	return { level, seed, bots: names.map((id) => ({ client: `bot-${id}-${seed.toString(36)}`, mem: newMemory(id, level === 'own' ? levelOf(folkOf(id)!) : folkOf(id)?.level ?? level) })), log: [], n: 0 };
}

interface Sitter { client: string; peer: string; mind: Mind; wake: { w: Wake; send: string; at: number; /** What is left to do on their pages, in turn, each after its own wait. */ left: { ms: number; run: () => void }[] } | null; handAt: number; hand: boolean; quietUntil: number }
interface Pair { a: Sitter; b: Sitter; said: { by: SeatId; say: Say }[]; turn: Sitter; next: number; idle: number; met: boolean; since: number }

const LOG_MAX = 1200;
const PEER = 'practice-storyteller';

export class Table {
	readonly link: HostLink;
	readonly save: TableSave;
	readonly sitters: Sitter[];
	private pairs: Pair[] = [];
	private inbox: { to: string; msg: HostMsg }[] = [];
	private r: () => number;
	private now = 0;
	private speakAt = 0;
	private nomAt = 0;
	private quiet = 0;
	private nomAsked: { by: SeatId; at: number } | null = null;
	private nomKey = '';
	private script: { at: number; run: () => void }[] = [];
	private stage: 'none' | 'talk' | 'nominate' = 'none';
	private dayKey = '';
	/** When the talk began today; nobody starts a new word once it has gone on long enough. */
	private talkedFrom = 0;
	private walkers: Walkers | null = null;
	/** Something was said, or something else worth redrawing for. */
	onChange: () => void = () => {};
	/** How long the talking has gone on without a pause today (for the coaching). */
	get talking() { return this.pairs.length; }

	private emit: (peer: string, m: PlayerMsg) => void;

	constructor(save: TableSave, emit: (peer: string, m: PlayerMsg) => void) {
		this.save = save;
		this.emit = emit;
		this.r = rng((save.seed ^ (save.n * 7919 + save.log.length * 31 + 1)) >>> 0);
		this.sitters = save.bots.map((b) => ({ client: b.client, peer: `p-${b.client}`, mind: new Mind(b.mem, this.r), wake: null, handAt: 0, hand: false, quietUntil: 0 }));
		const peers = new Map(this.sitters.map((s) => [s.peer, { open: true }]));
		this.link = {
			room: 'PRACTICE', status: 'open', peers: peers as never,
			// (no voice, no video: a peer that never calls anyone)
			peer: { id: PEER, on() {}, off() {}, call() { return null; }, destroy() {} } as never,
			send: (to, msg) => { if (!peers.has(to)) return false; this.inbox.push({ to, msg: structuredClone(msg) }); return true; },
			retry() {}, close: () => { peers.clear(); this.inbox = []; }
		};
	}
	/** Everyone says hello, as a phone does when it finds the room. */
	arrive() { for (const s of this.sitters) this.emit(s.peer, { t: 'hello', clientId: s.client, name: folkOf(s.mind.m.folk)!.name }); }
	/** The character this player last named to the Storyteller with a choice of theirs. */
	spoken(seat: SeatId) { const u = this.save.log.filter((x) => x.by === seat && !x.open && x.say.k === 'use').at(-1); return u?.say.k === 'use' ? u.say.character ?? null : null; }
	bySeat(seat: SeatId) { return this.sitters.find((s) => s.mind.me === seat); }
	name(seat: SeatId) { return this.sitters[0]?.mind.view?.seats.find((x) => x.id === seat)?.name ?? this.sitters.find((s) => s.mind.me === seat)?.mind.folk.name ?? '?'; }
	private char(id: string) { return this.sitters[0]?.mind.sheet.find((c) => c.id === id)?.name ?? id; }

	// ---- saying things ---------------------------------------------------------------------------

	/** `to`: one of them, a real player's seat, or everyone. */
	private say(s: Sitter, x: { say: Say; lie: boolean }, whom: Sitter | SeatId | null, also: Sitter[] = []) {
		const to = typeof whom === 'number' ? null : whom, seat = typeof whom === 'number' ? whom : whom?.mind.me ?? null, m = s.mind, u: Utter = {
			n: ++this.save.n, day: m.view?.n ?? 0, by: m.me, to: seat === null ? [] : [seat, ...also.map((q) => q.mind.me)], open: seat === null, say: x.say, lie: x.lie, tell: m.tell(x.lie),
			text: words(x.say, m.folk, { seat: (q) => this.name(q), char: (c) => this.char(c), me: m.me, to: seat }, this.r)
		};
		this.save.log.push(u);
		if (this.save.log.length > LOG_MAX) this.save.log.splice(0, this.save.log.length - LOG_MAX);
		for (const q of to ? [to, ...also] : seat === null ? this.sitters : []) if (q !== s) q.mind.hear(u);
		this.walkers?.spoke(s.peer, this.now);
		this.onChange();
	}
	/** Said to the Storyteller alone. */
	private tellSt(s: Sitter, say: Say) {
		const m = s.mind;
		this.save.log.push({ n: ++this.save.n, day: m.view?.n ?? 0, by: m.me, to: [], open: false, say, lie: false, tell: 0, text: words(say, m.folk, { seat: (q) => this.name(q), char: (c) => this.char(c), me: m.me, to: null }, this.r) });
		this.onChange();
	}
	/** The Storyteller speaks to a player (their words are not understood, only what they mark: see the page). */
	private after(ms: number, run: () => void) { this.script.push({ at: this.now + ms, run }); }

	// ---- real players among them ------------------------------------------------------------------------

	/** What they are about to say to a real player, each in its time. */
	private replies: { at: number; run: () => void }[] = [];
	/** In the village: one of them on the way to a real player, or standing with them. */
	private calls: { s: Sitter; to: SeatId; say: { say: Say; lie: boolean }[]; since: number; until: number; /** Asked over: they stay with the player wherever they go, until it is called off. */ stays?: boolean; met?: boolean }[] = [];
	private place(seat: SeatId) { return this.sitters[0]?.mind.view?.order.indexOf(seat) ?? -1; }
	/** Off to them with something to say. */
	private callOn(s: Sitter, to: SeatId, say: { say: Say; lie: boolean }[]): boolean {
		const now = this.calls.find((c) => c.s === s && c.to === to);
		if (now) { now.say.push(...say); now.since = this.now; now.until = 0; return true; }
		if (!this.walkers?.seek(s.peer, this.place(to))) return false;
		this.calls = this.calls.filter((c) => c.s !== s);
		this.calls.push({ s, to, say, since: this.now, until: 0 });
		return true;
	}
	private calling() {
		for (const c of [...this.calls]) {
			const near = this.walkers?.beside(c.s.peer, this.place(c.to)), over = () => { this.calls = this.calls.filter((q) => q !== c); this.walkers?.leave(c.s.peer); };
			if (c.stays) { const with_ = !!this.walkers?.meets(c.s.peer, this.place(c.to)); if (c.met && !with_) { over(); continue; } c.met ||= with_; }
			if (!c.say.length) { if (this.now > c.until) over(); else if (c.stays && !near) this.walkers?.seek(c.s.peer, this.place(c.to)); continue; }
			if (this.now < c.until) continue;
			// (a player who will not be caught up with is left alone; an answer they asked for is called after them)
			if (!near && (this.now - c.since > 40000 || !this.walkers?.seek(c.s.peer, this.place(c.to)))) { over(); continue; }
			if (!near) continue;
			// (what only the evil may hear waits until nobody else can)
			const also = this.about(c.s);
			if (this.hushed(c.s, c.say[0].say, also)) { if (this.now - c.since > 60000) over(); continue; }
			this.say(c.s, c.say.shift()!, c.to, also);
			c.until = this.now + (c.say.length ? 1700 : c.stays ? 90000 : 9000);
		}
	}
	/** Those with a real phone, or none at all. */
	private get people(): SeatId[] { return this.sitters[0]?.mind.view?.order.filter((id) => !this.bySeat(id)) ?? []; }
	/** The others in earshot of this one: a word is private only where there are none. */
	private about(s: Sitter): Sitter[] { const at = this.walkers?.hearers(s.peer) ?? []; return this.sitters.filter((q) => q !== s && at.includes(q.peer)); }
	private hushed(s: Sitter, say: Say, also: Sitter[]) { return ['bluffs', 'cover', 'frame'].includes(say.k) && also.some((q) => !s.mind.friends.includes(q.mind.me)); }
	/** A real player says something, to one of them or to all. False when nobody is awake to hear it. */
	tap(by: SeatId, to: SeatId | null, t: Tap): boolean {
		const one = to === null ? null : this.bySeat(to), first = this.sitters[0]?.mind;
		if (this.stage === 'none' || !first || (to !== null && !one)) return false;
		// (in the village they must be near enough to hear it, and so may others be)
		if (one && this.walkers && !this.walkers.hears(one.peer, this.place(by))) return false;
		const near = one && this.walkers ? this.walkers.about(this.place(by)) : [], also = this.sitters.filter((s) => s !== one && near.includes(s.peer)), open = !!one && also.some((s) => !one.mind.friends.includes(s.mind.me));
		const day = first.view?.n ?? 1, friend = !!one && one.mind.evil && one.mind.friends.includes(by) && !open;
		let say: Say;
		if (t.k === 'clue') { const f = FORMS[t.role]; say = { k: 'clue', clue: { role: t.role, night: f.once ? 1 : day, kind: t.none ? 'none' : f.kind, players: t.players, characters: t.characters, ...(t.value === undefined ? {} : { value: t.value }), ...(t.yes === undefined ? {} : { yes: t.yes }), seen: first.seen() } }; }
		// (between friends in evil, who I am is what I will say I am, and whom I suspect is whom we blame)
		else if (friend && t.k === 'claim') say = { k: 'cover', role: t.role };
		else if (friend && (t.k === 'suspect' || t.k === 'plan')) say = { k: 'frame', who: t.who };
		else say = t.k === 'suspect' ? { k: 'suspect', who: t.who, why: 'gut' } : t;
		const u: Utter = { n: ++this.save.n, day, by, to: to === null ? [] : [to, ...also.map((s) => s.mind.me)], open: to === null, say, lie: false, tell: 0.42, text: tapText(t, (q) => (q === to ? 'you' : this.name(q)), (c) => this.char(c), by, day) };
		this.save.log.push(u);
		for (const s of one ? [one, ...also] : this.sitters) s.mind.hear(u);
		if (one) {
			const said = one.mind.reply(by, say, open);
			if (this.walkers && said.length) {
				for (const p of this.pairs.filter((q) => q.a === one || q.b === one)) this.end(p);
				if (this.callOn(one, by, said)) { this.onChange(); return true; }
			}
			let at = this.now + 900 + this.r() * 900;
			for (const x of said) { this.replies.push({ at, run: () => this.say(one, x, by, this.about(one)) }); at += 1500; }
		}
		this.onChange();
		return true;
	}
	/** A real player uses an ability aloud: everyone hears it, as they would one of these. */
	heardUse(by: SeatId, say: Extract<Say, { k: 'use' | 'aside' }>) {
		if (this.bySeat(by) || !this.sitters.length) return;
		const u: Utter = { n: ++this.save.n, day: this.sitters[0]?.mind.view?.n ?? 1, by, to: [], open: true, say, lie: false, tell: 0.42, text: words(say, this.sitters[0].mind.folk, { seat: (q) => this.name(q), char: (c) => this.char(c), me: by, to: null }, this.r) };
		this.save.log.push(u);
		for (const s of this.sitters) s.mind.hear(u);
		this.onChange();
	}
	/** What this seat has heard: all that was said aloud, and what passed between them and one of these. */
	heardBy(seat: SeatId, most = 80): TalkLine[] {
		return this.save.log.filter((u) => u.open || (u.to.length && (u.by === seat || u.to[0] === seat))).slice(-most).map((u) => ({ n: u.n, day: u.day, by: u.by, to: u.open ? null : u.to[0], text: u.text, ...(['three', 'clue', 'suspect', 'trust', 'rumour', 'plan', 'accuse', 'agree', 'doubt', 'back', 'spare'].includes(u.say.k) ? { tells: true } : {}), ...(u.say.k === 'claim' || u.say.k === 'defend' || u.say.k === 'counter' || u.say.k === 'cover' ? { is: u.say.role } : u.say.k === 'three' ? { among: u.say.roles } : {}) }));
	}
	/** Now and then one of them goes to a real player first. */
	private approach(s: Sitter): boolean {
		const people = this.people, best = s.mind.seek().slice(0, 3).find((x) => people.includes(x));
		if (best === undefined) return false;
		const today = this.save.log.filter((u) => u.day === (s.mind.view?.n ?? 0) && u.to[0] === best);
		// (three times in a day at most, and never the same one again before they have answered)
		if (new Set(today.map((u) => u.by)).size >= 3 || today.some((u) => u.by === s.mind.me)) return false;
		const x = s.mind.open(best);
		if (!x) return false;
		if (this.walkers) return this.callOn(s, best, [x]);
		this.say(s, x, best);
		return true;
	}

	// ---- the phones ---------------------------------------------------------------------------------

	private receive(s: Sitter, msg: HostMsg) {
		const m = s.mind;
		switch (msg.t) {
			case 'welcome': if (msg.you !== null) m.m.me = msg.you; break;
			case 'script': m.sheet = msg.chars; break;
			case 'card': m.onCard(msg.card && { id: msg.card.id, team: msg.card.team }); break;
			case 'public': {
				m.onView(msg.view);
				if (s !== this.sitters[0]) break;
				const v = msg.view, l = msg.clock?.label, stage = v.phase !== 'day' ? 'none' : l === 'day' ? 'talk' : 'nominate', key = `${v.phase}:${v.n}`;
				if (key !== this.dayKey) { this.dayKey = key; this.breakUp(); if (v.phase === 'day') this.morning(); }
				if (stage !== this.stage) { this.stage = stage; if (stage === 'nominate') { this.breakUp(); this.nomAt = this.now + 2500; this.quiet = this.now; } }
				break;
			}
			case 'vote': {
				const was = m.vote;
				m.onVote(msg.vote);
				const v = msg.vote;
				if (v && (!was || was.nominee !== v.nominee)) { s.hand = false; s.handAt = this.now + 5000 + this.r() * 3500; if (s === this.sitters[0]) this.hearing(v.nominator, v.nominee); }
				if (v?.voting && !was?.voting) s.handAt = Math.min(s.handAt, this.now + 100 + this.r() * 900);
				if (!v && was && s === this.sitters[0]) { this.nomAt = this.now + 3500; this.quiet = this.now; this.nomAsked = null; }
				break;
			}
			case 'wake':
				if (s.wake && s.wake.send === (msg.send ?? '') && s.wake.w.id === msg.wake.id) break;
				m.onWake(msg.wake);
				s.wake = { w: msg.wake, send: msg.send ?? '', at: 0, left: [] };
				this.reads(s);
				break;
			case 'sleep': s.wake = null; break;
			case 'told': m.onTold(msg.told); break;
			case 'note':
				if (/nominat|executed|Wait/.test(msg.text) && !/^Sent/.test(msg.text)) { if (this.nomAsked?.by === m.me) this.nomAsked = null; }
				break;
			case 'village':
				(this.walkers ??= new Walkers(this.r, (p, up) => this.emit(p, { t: 'village', m: up }))).receive(s.peer, msg.m, this.now, (from) => { const f = this.sitters.find((q) => q.peer === from); return !!f && !this.busy(s) && !s.wake && m.grants(f.mind.me); });
				if (msg.m.t === 'asked') {
					// (a real player asks to meet: they come over, with a word to say if they have one)
					const place = this.walkers.placeOf(msg.m.from), seat = place === null ? undefined : m.view?.order[place];
					if (seat !== undefined && !this.bySeat(seat) && this.stage === 'talk') {
						for (const p of this.pairs.filter((q) => q.a === s || q.b === s)) this.end(p);
						const x = m.open(seat);
						if (this.callOn(s, seat, x ? [x] : [])) { const c = this.calls.find((q) => q.s === s)!; c.stays = true; if (!x) c.until = this.now + 90000; }
					}
				}
				if (msg.m.t === 'off') { this.walkers = null; this.calls = []; }
				if (msg.m.t === 'welcome') this.emit(s.peer, { t: 'village', m: { t: 'look', look: { figure: 0, face: 0, ...wearOf(m.m.folk) } as Look } });
		}
	}
	/** A woken player goes through their pages a page and a tap at a time, so that whoever looks on can follow. */
	private reads(s: Sitter) {
		const k = s.wake!, w = k.w, picked: SeatId[] = [];
		const turn = (page: Page, made = false) => this.emit(s.peer, { t: 'turn', wakeId: w.id, send: k.send, page, picks: [...picked], made });
		const then = (ms: number, run: () => void) => k.left.push({ ms, run });
		const shut = () => { s.wake = null; this.emit(s.peer, { t: 'done', wakeId: w.id }); };
		// (what they learn, sent after a choice, opens on its own page)
		let page: Page = w.info && w.pick ? 'info' : 'who';
		if (w.pick && !w.info) {
			then(1800 + this.r() * 900, () => turn('pick'));
			then(900 + this.r() * 900, () => {
				const { picks, character } = s.mind.choose(w);
				if (picked_(picks).length < w.pick!.count && !w.pick!.choice || character) this.tellSt(s, { k: 'use', role: w.as ?? w.role, ...(picks.length ? { who: picks[0] } : {}), ...(character ? w.pick!.wishes ? { text: w.pick!.wishes.find((x) => x.id === character)!.text } : { character } : {}) });
				const next = picks.map((id) => ({ ms: 800 + this.r() * 700, run: () => { picked.push(id); turn('pick'); } }));
				const takes = w.pick!.wishes ? w.pick!.wishes.find((x) => x.id === character)?.needs ?? 0 : w.pick!.count;
				// (a Fortune Teller waits, their pages open, for the answer; the rest see it is sent and close them)
				if (picks.length === takes) next.push({ ms: 1300, run: () => { turn(w.followUp ? 'wait' : 'pick', true); if (w.followUp) s.wake = null; this.emit(s.peer, { t: 'answer', wakeId: w.id, picks: picked_(picks), ...(w.pick!.characters && character ? { character } : {}) }); } });
				if (!w.followUp || picks.length !== takes) next.push({ ms: 1900, run: shut });
				k.left.push(...next);
			});
		} else {
			if (w.role && ['philosopher', 'courtier', 'ojo'].includes(w.role) && !w.info) then(1500, () => { const { character } = s.mind.choose({ ...w, pick: { count: 0, prompt: '', allowed: [], characters: w.pick?.characters } }); if (character) this.tellSt(s, { k: 'use', role: w.role, character }); });
			for (; (page = nextPage(w, page)) !== 'done';) { const p = page; then(2000 + this.r() * 900, () => turn(p)); }
			then(2600 + this.r() * 900, shut);
		}
		k.at = this.now + k.left[0].ms;
	}
	private night() {
		for (const s of this.sitters) {
			for (let k = s.wake; k && k === s.wake && this.now >= k.at && k.left.length;) {
				k.left.shift()!.run();
				k.at = this.now + (this.hurry.has(k.w.id) ? 0 : k.left[0]?.ms ?? 0);
			}
		}
	}
	/** The wakes the Storyteller will not wait for. */
	private hurry = new Set<string>();
	get reading() { return this.sitters.some((s) => !!s.wake); }
	/** Whoever is at their pages is done with them now. */
	skip() { for (const s of this.sitters) if (s.wake) { this.hurry.add(s.wake.w.id); s.wake.at = this.now; } this.night(); }

	// ---- the day ----------------------------------------------------------------------------------------

	private busy(s: Sitter) { return this.calls.some((c) => c.s === s) || this.pairs.some((p) => p.a === s || p.b === s); }
	private breakUp() { for (const p of this.pairs) this.walkers?.part(p.a.peer, p.b.peer); for (const c of this.calls) this.walkers?.leave(c.s.peer); this.calls = []; this.pairs = []; this.script = []; }
	private pick<T>(a: T[]): T | undefined { return a[Math.floor(this.r() * a.length)]; }
	private morning() {
		this.talkedFrom = this.now;
		// (the day begins with words between neighbours: whatever is for everyone comes out of those)
		this.speakAt = this.now + 25000;
	}
	/** The talk has had its time: about four minutes with eight at the table, longer on the first day. */
	private get talkedOut() { return this.now - this.talkedFrom > (90 + 17 * this.sitters.length + (this.dayKey === 'day:1' ? 40 : 0)) * 1000; }
	private meet() {
		if (this.talkedOut) return;
		const free = this.sitters.filter((s) => !this.busy(s) && this.now >= s.quietUntil && s.mind.card).sort(() => this.r() - 0.5);
		// (never the whole table at once: some stand about and listen)
		for (const s of free) {
			if (this.busy(s) || this.pairs.length >= Math.max(1, Math.ceil(this.sitters.length / 2) - 1)) continue;
			const other = s.mind.seek().map((x) => this.bySeat(x)).find((q) => q && q !== s && !this.busy(q));
			s.quietUntil = this.now + 5000 + this.r() * 9000;
			if (this.people.length && this.calls.length < 1 && this.r() < 0.6 && this.approach(s)) continue;
			if (!other) continue;
			if (this.walkers) {
				// They ask; the walk begins when the other says yes (or do not, and that is that).
				if (!other.mind.grants(s.mind.me) || !this.walkers.pair(s.peer, other.peer)) continue;
			} else if (!other.mind.grants(s.mind.me)) continue;
			this.pairs.push({ a: s, b: other, said: [], turn: s, next: this.now + 800, idle: 0, met: !this.walkers, since: this.now });
			this.onChange();
			return;
		}
	}
	private talk() {
		for (const p of [...this.pairs]) {
			if (!p.met) {
				p.met = this.walkers ? this.walkers.together(p.a.peer, p.b.peer) : true;
				if (!p.met) { if (this.now - p.since > 45000) this.end(p); continue; }
				p.next = this.now + 600;
			}
			if (this.now < p.next) continue;
			const me = p.turn, you = me === p.a ? p.b : p.a, near = this.walkers?.hearers(me.peer).map((id) => this.sitters.find((q) => q.peer === id)!).filter((q) => q && q !== you && q !== me) ?? [];
			const x = me.mind.converse({ with: you.mind.me, said: p.said, overheard: near.length > 0 });
			p.turn = you;
			if (x) { p.said.push({ by: me.mind.me, say: x.say }); this.say(me, x, you, near); p.idle = 0; p.next = this.now + 2200 + this.r() * 1600; }
			else { p.idle++; p.next = this.now + 200; }
			if (p.idle >= 2 || p.said.length >= 12) this.end(p);
		}
	}
	private end(p: Pair) {
		this.pairs = this.pairs.filter((q) => q !== p);
		this.walkers?.part(p.a.peer, p.b.peer);
		for (const s of [p.a, p.b]) s.quietUntil = this.now + 3000 + this.r() * 9000;
		this.onChange();
	}
	/** What does not wait its turn: each in a moment of their own. */
	private urgent() {
		if (this.now < this.urgentAt) return;
		this.urgentAt = this.now + 700 + this.r() * 900;
		for (const s of [...this.sitters].sort(() => this.r() - 0.5)) { const x = s.mind.atOnce(); if (x) return this.say(s, x, null); }
	}
	private urgentAt = 0;
	/** One of them speaks to the whole table. */
	private public() {
		if (this.now < this.speakAt || (this.talkedOut && !this.pairs.length)) return;
		const n = this.sitters.length;
		this.speakAt = this.now + 9000 + this.r() * 110000 / Math.max(5, n);
		for (const s of [...this.sitters].sort(() => this.r() - 0.5).slice(0, this.walkers ? 7 : 4)) {
			// (not across a word they are having; on the way to one, they may)
			if (this.walkers && (this.calls.some((c) => c.s === s) || this.pairs.some((p) => p.met && (p.a === s || p.b === s)))) continue;
			const x = s.mind.speakUp();
			if (x) return this.say(s, x, null);
		}
	}
	/** A nomination: the accuser speaks, the accused answers, and a few put in a word. */
	private hearing(by: SeatId, who: SeatId) {
		const a = this.bySeat(by), b = this.bySeat(who);
		this.nomAsked = null;
		if (a) this.after(500, () => this.say(a, a.mind.accuse(who), null));
		if (b) this.after(2600, () => this.say(b, b.mind.goblinSay() ?? b.mind.defend(), null));
		[...this.sitters].sort(() => this.r() - 0.5).slice(0, 3).forEach((s, i) => { if (s !== a && s !== b) this.after(4300 + i * 1200, () => { const x = s.mind.comment(who); if (x) this.say(s, x, null); }); });
	}
	private hands() {
		for (const s of this.sitters) {
			const v = s.mind.vote;
			if (!v || !s.handAt || this.now < s.handAt) continue;
			s.handAt = 0;
			const up = s.mind.raise(v.nominee);
			// (a Butler looks again: their master's hand may come later)
			if (!up && s.mind.card?.id === 'butler' && v.at !== null) s.handAt = this.now + 700;
			if (up !== s.hand) { s.hand = up; this.emit(s.peer, { t: 'hand', up }); }
		}
	}
	private nominations() {
		const v = this.sitters[0]?.mind;
		if (this.nomAsked && this.now - this.nomAsked.at > 40000) this.nomAsked = null;
		if (v?.vote || this.nomAsked || this.now < this.nomAt) return;
		this.nomAt = this.now + 1800 + this.r() * 1500;
		const wait = Math.min(1, (this.now - this.quiet) / 14000);
		for (const s of [...this.sitters].sort(() => this.r() - 0.5)) {
			const who = s.mind.nominate(wait);
			if (who === null) continue;
			s.mind.asked();
			this.nomAsked = { by: s.mind.me, at: this.now };
			this.emit(s.peer, { t: 'nominate', nominee: who });
			return;
		}
	}
	/** Everyone has said what they came to say: nobody is talking, nor about to. */
	get settled(): boolean { return this.stage === 'talk' ? !this.pairs.length && this.talkedOut : this.stage === 'nominate' ? !this.nomAsked && !this.sitters[0].mind.vote && this.now - this.quiet > 32000 : false; }
	/** A nomination the Storyteller turned down or let pass. */
	refused() { this.nomAsked = null; }

	tick(ms: number) {
		this.now += ms;
		// (what arrives is answered in the order it came, and what that brings is taken too)
		for (let k = 0; this.inbox.length && k < 4000; k++) { const { to, msg } = this.inbox.shift()!; const s = this.sitters.find((q) => q.peer === to); if (s) this.receive(s, msg); }
		for (const x of this.script.filter((q) => q.at <= this.now)) { this.script = this.script.filter((q) => q !== x); x.run(); }
		for (const x of this.replies.filter((q) => q.at <= this.now)) { this.replies = this.replies.filter((q) => q !== x); if (this.stage !== 'none') x.run(); }
		this.night();
		if (this.stage !== 'none') this.urgent();
		if (this.stage === 'talk') { this.meet(); this.talk(); this.calling(); this.public(); }
		if (this.stage === 'nominate') { this.hands(); this.nominations(); }
		this.walkers?.tick(this.now);
	}
}

/** A tapped sentence in words. */
export function tapText(t: Tap, seat: (s: SeatId) => string, char: (c: string) => string, me: SeatId, day: number): string {
	const w = 'who' in t ? seat(t.who) : '';
	switch (t.k) {
		case 'ask': return 'What are you?';
		case 'learnt': return 'What have you learnt?';
		case 'whom': return 'Whom do you suspect?';
		case 'of': return w === 'you' ? 'What are you?' : `What do you make of ${w}?`;
		case 'claim': return `I am the ${char(t.role)}.`;
		case 'suspect': return `I suspect ${w}.`;
		case 'trust': return `I trust ${w}.`;
		case 'plan': return `Vote with me against ${w}.`;
		case 'rumour': return w === 'you' ? `I hear you are the ${char(t.role)}.` : `${w} says they are the ${char(t.role)}.`;
		case 'clue': return `As the ${char(t.role)}: ${clueText({ role: t.role, night: FORMS[t.role].once ? 1 : day, kind: t.none ? 'none' : FORMS[t.role].kind, players: t.players, characters: t.characters, value: t.value, yes: t.yes, seen: { order: [], dead: [], voters: [], nominators: [], executed: null } }, { seat, char, me, to: null })}`;
	}
}
