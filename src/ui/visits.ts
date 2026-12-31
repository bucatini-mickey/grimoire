/**
 * visits.ts - the players who come to the Storyteller with something of their own to be told: the Savant's two
 * statements, the Artist's question, the Fisherman's advice, the Amnesiac's secret ability. Each has a page: what might
 * be said, by whom it helps, or the Storyteller's own; and what was said is written down.
 */
import * as G from '../core/index.ts';
import type { GameState, Heat, Lean, Rule, SeatId } from '../core/index.ts';
import { as, blank, btn, buttonBlock, buttonRows, entryRow, field, row, rubric, tickGrid, txt, wrap, INNER, type Button, type Row, type Tone } from './ascii.ts';
import { paragraph } from './page.ts';
import { fisherAdvice, savantPairs } from './helpers.ts';

/** What the Storyteller has settled and said, by the visitor's seat; kept with the game. */
export interface Desk {
	/** The Amnesiac's ability: its name, its words, and its parts when the app can work it out. */
	ability?: { name: string; text: string; rule?: Rule };
	/** What they have been told, and when. */
	said?: { when: string; text: string }[];
	/** The Amnesiac's guesses, and how close they were said to be. */
	guesses?: { when: string; text: string; heat: Heat }[];
}
const HEATS = G.HEATS;
export const VISITORS = ['savant', 'artist', 'fisherman', 'amnesiac'];

/** What is open on the page, until it is shut. */
export interface Visit {
	seat: SeatId;
	lean: Lean | null;
	seed: number;
	/** Whom the fact, or the ability, is about; what is asked of them; and how. */
	who: SeatId[]; what: G.RuleWhat; how: 'any' | 'count';
	/** The Amnesiac's page: an ability being picked, built or written. */
	making: null | 'ready' | 'build' | 'write';
	rule: Rule;
	draft: string;
	guess: string;
}
export const newVisit = (seat: SeatId): Visit => ({ seat, lean: null, seed: 1, who: [], what: 'evil', how: 'any', making: null, rule: { when: 'night', who: 'two', what: 'evil', how: 'any' }, draft: '', guess: '' });

export interface VisitTools {
	state: GameState;
	desk: Desk;
	render: () => void;
	/** The desk has changed: keep it. */
	keep: () => void;
	/** The Amnesiac: their ability is made; a guess is judged; one they use by day is answered. */
	give: (ability: NonNullable<Desk['ability']>) => boolean;
	guess: (text: string, heat: Heat) => boolean;
	ask: (players: SeatId[], text: string) => boolean;
	/** Why they are drunk or poisoned, in a few words. */
	sick: string;
	/** Hold a page up to them on this phone, or send it to theirs. */
	show: (text: string) => void;
	phone: ((text: string) => void) | null;
}

const prose = (text: string, tone?: Tone): Row[] => paragraph(wrap(text, INNER).map((l) => row(txt(l, tone))), text, tone);
const LEAN: Record<Lean, string> = { good: 'Helps good', neutral: 'Neutral', evil: 'Helps evil' };

/** The players with something to be told, and what (the ability they think they have: a Drunk comes too). */
export const visitors = (s: GameState): { seat: SeatId; role: string }[] => s.order.filter((id) => s.seats[id].alive && VISITORS.includes(s.seats[id].believes)).map((seat) => ({ seat, role: s.seats[seat].believes }));

/** When it is now, as a word on a list. */
export const whenNow = (s: GameState): string => (s.phase.kind === 'night' ? `Night ${s.phase.n}` : s.phase.kind === 'day' ? `Day ${s.phase.n}` : '');

export function mustSay(s: GameState, id: SeatId, role: string): G.Advice['must'] { return G.vortoxForces(s, id, role) ? 'lie' : G.isDroisoned(s, id) ? 'any' : 'truth'; }

/** One line for the list of visitors: where they stand today. */
export function visitLine(s: GameState, id: SeatId, role: string, d: Desk): string {
	const now = whenNow(s), today = d.said?.filter((x) => x.when === now).length;
	const own = role === 'amnesiac' ? G.riddleOf(s, id) : null;
	if (role === 'amnesiac') return !own ? 'No ability yet: give them one.' : s.day?.riddled?.includes(id) ? `${own.name}. Has guessed today.` : own.name;
	if (role === 'savant') return today ? 'Has had today\u2019s two statements.' : 'Two statements, if they visit today.';
	if (d.said?.length) return `Used it on ${d.said[0].when.toLowerCase()}.`;
	return role === 'artist' ? 'One yes-or-no question, once.' : 'One piece of advice, once.';
}

/** Whether the list should press this visitor on the Storyteller: an Amnesiac with no ability, or with something to learn now. */
export const visitDue = (s: GameState, role: string, id: SeatId): boolean => role === 'amnesiac' && !G.riddleOf(s, id);

export function visitRows(v: Visit, role: string, t: VisitTools): Row[] {
	const { state: s, desk: d } = t, id = v.seat, must = mustSay(s, id, role), name = (x: SeatId) => s.seats[x].name, me = name(id);
	const set = (change: Partial<Visit>) => () => { Object.assign(v, change); t.render(); };
	const said = (text: string) => () => { (d.said ??= []).push({ when: whenNow(s), text }); t.keep(); t.render(); };
	const last = d.said?.[d.said.length - 1], now = last?.when === whenNow(s) ? last : null;
	const rows: Row[] = [];
	const rule_ = () => prose(must === 'lie' ? 'The Vortox: they must be told something false.' : must === 'any' ? `${t.sick}: tell them anything, true or false.` : role === 'savant' ? 'Sober and healthy: one true, one false, in either order.' : role === 'fisherman' ? 'Sober and healthy: honest advice.' : 'Sober and healthy: they must be told the truth.', must === 'truth' ? 'dim' : 'evil');
	const leans = (has: (l: Lean) => boolean, lean: Lean) => buttonBlock(G.LEANS.map((l) => btn(LEAN[l], set({ lean: l }), { style: l === lean ? 'on' : 'quiet', disabled: !has(l) })));
	const choose = (has: (l: Lean) => boolean): Lean => { const w = G.standing(s).lean; return v.lean ?? (has(w) ? w : G.LEANS.find(has) ?? 'neutral'); };
	const card = (text: string, why: string, act: () => void, truth?: boolean, tag?: string): Row => as({ k: 'answer', tone: truth === undefined ? 'gold' : truth ? 'good' : 'evil', truthful: !!truth, tag: tag ?? (truth === undefined ? '' : undefined), text, why, on: false, act }, buttonBlock([btn(text, act)]));
	/** What was just said, and the ways to put it before them. */
	const told = (what: string) => [rubric('To tell them'), ...prose(what, 'gold'), ...buttonRows([
		...(t.phone ? [btn(`Send to ${me}\u2019s phone`, () => t.phone!(what), { style: 'primary' })] : []), btn('Hold it up', () => t.show(what), { style: t.phone ? undefined : 'primary' }),
		btn('Take it back', () => { d.said!.pop(); t.keep(); t.render(); }, { style: 'quiet' })])];
	const before = () => { const past = (d.said ?? []).filter((x) => x !== now); return past.length ? [rubric('Told before'), ...past.flatMap((x) => prose(`${x.when}: ${x.text.replace(/\n/g, ' ')}`, 'dim'))] : []; };

	if (role === 'savant') {
		rows.push(...rule_());
		if (now) return [...rows, ...told(now.text), ...before()];
		const by = savantPairs(s, id, v.seed * 31 + (s.day?.n ?? 0), must), has = (l: Lean) => by[l].length > 0, lean = choose(has);
		rows.push(...prose(G.standing(s).says, 'dim'), blank(), leans(has, lean));
		for (const p of by[lean]) rows.push(blank(), card(p.says.map((x) => `${x.text} (${x.true ? 'true' : 'FALSE'})`).join('\n'), p.why, said(p.says.map((x) => x.text).join('\n'))));
		if (!has(lean)) rows.push(blank(), ...prose('Nothing here to say: try another.', 'dim'));
		rows.push(blank(), ...buttonRows([btn('Another set', set({ seed: v.seed + 1 }), { style: 'quiet' })]));
		return [...rows, ...own(), ...factRows(v, t, set), ...before()];
	}
	if (role === 'fisherman') {
		rows.push(...rule_());
		if (last) return [...rows, ...(now ? told(now.text) : before())];
		const by = fisherAdvice(s, id, v.seed, must), has = (l: Lean) => by[l].length > 0, lean = choose(has);
		rows.push(...prose(G.standing(s).says, 'dim'), blank(), leans(has, lean));
		for (const a of by[lean]) rows.push(blank(), card(a.text, a.why, said(a.text)));
		rows.push(blank(), ...buttonRows([btn('Other advice', set({ seed: v.seed + 1 }), { style: 'quiet' })]));
		return [...rows, ...own()];
	}
	if (role === 'artist') {
		rows.push(...rule_());
		if (last) return [...rows, ...(now ? told(now.text) : before())];
		rows.push(...prose('They ask one question that can be answered yes or no. If you are not sure, look it up below.', 'dim'), blank(), ...buttonRows(['Yes', 'No', 'I don\u2019t know'].map((a) => btn(a, said(a)))));
		return [...rows, ...factRows(v, t, set)];
	}

	// ---- the Amnesiac ----
	const mine = G.riddleOf(s, id), give = (ability: NonNullable<Desk['ability']>) => () => { if (t.give(ability)) Object.assign(v, { making: null, who: [], draft: '' }); t.render(); };
	if (!mine || v.making) {
		const back = mine || v.making ? [btn('Back', set({ making: null }), { style: 'quiet' })] : [];
		if (!v.making) return [...prose('They do not know their ability, and may guess at it each day. Give them one that can be worked out.', 'dim'), blank(),
			entryRow('*', 'Pick a ready one', 'Eleven the app works out for you, and more you run by hand.', set({ making: 'ready' })), blank(),
			entryRow('+', 'Build one', 'From parts: when, about whom, and what they learn.', set({ making: 'build' })), blank(),
			entryRow('~', 'I\u2019ll handle it', 'Write it down, and run it yourself.', set({ making: 'write' }))];
		if (v.making === 'ready') {
			const plate = (r: typeof G.READY_RULES[number]) => [blank(), card(r.name, r.rule ? G.sayRule(r.rule) : r.text!, give({ name: r.name, text: r.rule ? G.sayRule(r.rule) : r.text!, rule: r.rule }))];
			return [rubric('The app works these out'), ...G.READY_RULES.filter((r) => r.rule).flatMap(plate), rubric('You run these'), ...G.READY_RULES.filter((r) => !r.rule).flatMap(plate), blank(), ...buttonRows(back)];
		}
		if (v.making === 'write') return [field('visit-write', 'Their ability', v.draft, (x) => { v.draft = x; t.render(); }, 160, 'in your own words'), blank(),
			...buttonRows([btn('Give it to them', give({ name: 'Your own', text: v.draft.trim() }), { style: 'primary', disabled: !v.draft.trim() }), ...back])];
		const r = v.rule, part = <K extends string>(title: string, words: Record<K, string>, on: K, put: (k: K) => Rule, ok: (k: K) => boolean = () => true): Row[] => [rubric(title), ...buttonRows((Object.keys(words) as K[]).filter(ok).map((k) => btn(words[k], set({ rule: put(k) }), { style: k === on ? 'on' : undefined })))];
		const round = r.how === 'far' || r.how === 'way', char = r.how === 'character';
		return [...prose(G.sayRule(r), 'gold'), ...buttonRows([btn('Give it to them', give({ name: 'Your own rule', text: G.sayRule(r), rule: { ...r } }), { style: 'primary' }), ...back]),
			...part('When', G.RULE_WHEN, r.when, (when) => ({ ...r, when })),
			...part('They learn', G.RULE_HOW, r.how, (how) => ({ ...r, how })),
			...(round || char ? [] : part('About', G.RULE_WHO, r.who, (who) => ({ ...r, who }))),
			...(char ? [] : part(round ? 'Of whom' : 'Whether they are', G.RULE_WHAT, r.what, (what) => ({ ...r, what })))];
	}
	const a = mine;
	rows.push(...prose(a.text, 'gold'));
	const answered = s.day?.asked?.includes(id);
	if (a.rule && a.rule.when !== 'day') rows.push(...prose(G.riddleWakes(s, id) ? 'They are woken for it at their place in the night, and you are shown the answers.' : 'It has been used.', 'dim'));
	else if (a.rule && s.phase.kind !== 'day') rows.push(...prose('They use it by day, when they come to you.', 'dim'));
	else if (a.rule) {
		rows.push(...rule_());
		if (now) rows.push(...told(now.text));
		else if (answered) rows.push(...prose('They have used it today.', 'dim'));
		else {
			const n = G.ruleChooses(a.rule), at = v.who.slice(0, n);
			if (n) rows.push(rubric(n === 1 ? 'Whom do they choose?' : `Which ${n} do they choose?`), ...names(v, t, n));
			const all = at.length < n ? [] : G.outcomes(s, a.rule, id, at), may = all.filter((o) => must === 'any' || o.truthful === (must === 'truth'));
			if (all.length) {
				rows.push(rubric(must === 'truth' && may.length === 1 ? 'What they learn' : 'What might they learn?'));
				const lead = n && a.rule.how !== 'character' ? `${at.map(name).join(', ')}: ` : '';
				for (const o of may.slice(0, 10)) rows.push(blank(), card(lead + o.text, o.truthful && all.filter((x) => x.truthful).length > 1 ? 'A Spy or a Recluse may count either way.' : '', () => { if (t.ask(at, o.text)) said(lead + o.text)(); }, o.truthful));
				if (!may.length) rows.push(...prose('There is nothing false to say here.', 'dim'));
			}
		}
	} else rows.push(...prose('You run this one.', 'dim'));
	// Their guess, once a day.
	rows.push(rubric('Their guess'));
	if (s.phase.kind !== 'day') rows.push(...prose('They may guess once each day.', 'dim'));
	else if (s.day!.riddled?.includes(id)) rows.push(...prose('They have guessed today.', 'dim'));
	else rows.push(...(must === 'truth' ? [] : prose(must === 'lie' ? 'The Vortox: say anything but how near it is.' : 'They are drunk or poisoned: say what you like.', 'dim')), field('visit-guess', 'What they guess it is', v.guess, (x) => { v.guess = x; t.render(); }, 120, 'their words'), ...buttonRows(HEATS.map((heat) => btn(heat, () => { if (t.guess(v.guess.trim() || 'a guess', heat)) v.guess = ''; t.render(); }))));
	for (const g of [...a.guesses ?? []].reverse()) rows.push(...prose(`Day ${g.day}: ${g.text}. ${g.heat}.`, 'dim'));
	return [...rows, ...before(), blank(), ...buttonRows([btn('Change their ability', set({ making: 'ready' }), { style: 'quiet' }), btn('Build another', set({ making: 'build' }), { style: 'quiet' })])];

	/** The Storyteller's own words. */
	function own(): Row[] {
		return [rubric('Or in your own words'), field('visit-own', 'What you will say', v.draft, (x) => { v.draft = x; t.render(); }, 200, role === 'savant' ? 'both statements' : 'your advice'), ...(v.draft.trim() ? buttonRows([btn('Say this', said(v.draft.trim()), { style: 'primary' })]) : [])];
	}
}

/** The players by name, to be turned on and off, no more than `most` at once. */
function names(v: Visit, t: VisitTools, most: number): Row[] {
	const s = t.state;
	return tickGrid(s.order.filter((x) => x !== v.seat || most > 3).map((x) => ({ label: s.seats[x].name, on: v.who.includes(x), pic: s.seats[x].character, act: () => { v.who = v.who.includes(x) ? v.who.filter((y) => y !== x) : [...v.who, x].slice(-most); t.render(); } })), 2, INNER);
}

/** Looking up a fact: whom, what, and the true answer. */
function factRows(v: Visit, t: VisitTools, set: (c: Partial<Visit>) => () => void): Row[] {
	const s = t.state, many = v.who.length > 1, how = many ? v.how : 'any';
	const out: Row[] = [rubric('Check a fact'), ...names(v, t, 20), blank(), ...buttonRows((Object.keys(G.RULE_WHAT) as G.RuleWhat[]).map((w) => btn(G.RULE_WHAT[w], set({ what: w }), { style: v.what === w ? 'on' : undefined })))];
	if (many) out.push(blank(), ...buttonRows([btn('Any of them?', set({ how: 'any' }), { style: how === 'any' ? 'on' : undefined }), btn('How many?', set({ how: 'count' }), { style: how === 'count' ? 'on' : undefined })]));
	if (!v.who.length) return [...out, ...prose('Tap the players it is about.', 'dim')];
	const truths = G.outcomes(s, { when: 'day', who: many ? (v.who.length > 2 ? 'three' : 'two') : 'one', what: v.what, how }, v.seat, v.who).filter((o) => o.truthful).map((o) => o.text), what = G.RULE_WHAT[v.what].replace(/^(The|An?|Evil|Good|Drunk)\b/, (w) => w.toLowerCase());
	const who = v.who.map((x) => s.seats[x].name).join(', ').replace(/, ([^,]*)$/, how === 'count' ? ' and $1' : ' or $1');
	return [...out, ...prose(`${how === 'count' ? `How many of ${who} are ${what.replace(/^(a|an|the) /, '')}?` : `Is ${who} ${what}?`} ${truths.join(' or ')}.`, 'gold'), ...(truths.length > 1 ? prose('A Spy or a Recluse may count either way: both are true.', 'dim') : [])];
}
export type { Button };
