/**
 * practice.ts - the practice table's pages: a place to learn to run the game with nobody else there.
 *
 *   setting   how many, how good, which script, round a table or in the village
 *   talk      everything said, private words too, with the lies marked; what waits on the Storyteller; a word of advice
 *   one of them   whom they trust and suspect, what they are up to, what they have been told and are telling
 *
 * The bots themselves are src/bots. These pages only read them: what the Storyteller sees here no player sees.
 */
import * as G from '../core/index.ts';
import type { Command, GameState, SeatId } from '../core/index.ts';
import { as, blank, btn, buttonBlock, buttonRows, endPanel, field, INNER, navRow, rubric } from './ascii.ts';
import type { Row, Tone } from './ascii.ts';
import { Table } from '../bots/table.ts';
import { NEUTRAL } from '../avatar/rig.ts';
import { colourIn } from '../town/avatar.ts';
import { figureOf } from '../town/faceicon.ts';
import { drawFace, drawPerson } from '../town/letterface.ts';
import { testShape } from '../town/silhouette.ts';
import { botLookPage, lookOf } from './botlooks.ts';
import { CAST, MIXES, TIERS, company, difficulty, folkOf, tierOf } from '../bots/cast.ts';
import type { Folk, Mix, Tier } from '../bots/cast.ts';
import { rng } from '../core/index.ts';
import type { Scheme } from '../teller/teller.ts';
import type { Utter } from '../bots/mind.ts';
import type { Hear } from '../bots/speech.ts';
import { clueText } from '../bots/talk.ts';

export interface PracticeView {
	/** Which of the log is shown: all of it, what everyone heard, private words, or lies alone. */
	show: 'all' | 'open' | 'words' | 'lies';
	/** One player's page. */
	who: SeatId | null;
	/** How many of the lines, the latest first. */
	lines: number;
	/** 0 paused, else how fast the table's time runs. */
	speed: number;
	/** The last thing said aloud for the Storyteller that has been dealt with. */
	seen: number;
	/** Whether the hint is open: only while asked for. */
	hint: boolean;
	/** What is read out: nothing, what is said to all, or private words too; and whether with accents. */
	hear: Hear;
	accents: boolean;
	/** In natural voices, made on this device (voice/worker.ts). */
	natural: boolean;
}
export const freshPractice = (): PracticeView => ({ show: 'all', who: null, lines: 30, speed: 1, seen: 0, hint: false, hear: 'none', accents: true, natural: false });

export interface Setting { count: number; mix: Mix; /** Asked by name. */ asked: string[]; village: boolean; seed: number; /** I play, and a bot tells the story. */ play: boolean; name: string; scheme: Scheme; /** The side I would be dealt; left out, luck decides. */ side?: Side }
export type Side = 'good' | 'evil';
export const freshSetting = (seed: number, name = ''): Setting => ({ count: 8, mix: 'mixed', asked: [], village: false, seed, play: false, name, scheme: 'fair' });

export interface Ctx {
	state: () => GameState;
	table: () => Table | null;
	view: PracticeView;
	act: (c: Command) => boolean;
	name: (s: SeatId) => string;
	charName: (id: string) => string;
	prose: (text: string, tone?: Tone) => Row[];
	render: () => void;
	voices: Voices;
	village?: boolean;
	/** A real game with some of them at the table: no pace to set, and nothing private read out. */
	real?: boolean;
}

/** The voices of the table (src/bots/speech.ts), as the pages see them. */
export interface Voices { able: boolean; hear: Hear; accents: boolean; /** Natural voices, where this device can have them. */ natural?: { on: boolean; state: string; got: number }; set: (v: { hear?: Hear; accents?: boolean; natural?: boolean }) => void; /** One of them says something. */ sample?: (s: SeatId) => void }

/** Whether they are heard, and how. */
export function voiceRows(v: Voices, village: boolean, prose: Ctx['prose'], real = false): Row[] {
	if (!v.able) return [rubric('Their voices'), ...prose('This browser has no voices to lend them.', 'dim'), endPanel()];
	const pick = (hear: Hear, l: string) => btn(l, () => v.set({ hear }), { style: v.hear === hear ? 'on' : 'quiet' });
	const n = v.natural, how = !n || v.hear === 'none' ? [] : [buttonBlock([btn('Natural', () => v.set({ natural: true }), { style: n.on ? 'on' : 'quiet' }), btn('Simple', () => v.set({ natural: false }), { style: n.on ? 'quiet' : 'on' })]),
		...prose(!n.on ? 'The voices this device came with.' : n.state === 'loading' ? `Fetching the natural voices (once only, about 90 MB): ${Math.round(n.got * 100)}%. The device\u2019s own voices stand in until then.` : n.state === 'failed' ? 'The natural voices could not be fetched. Tap Natural to try again.' : 'Made on this device, a different voice for everyone. Nothing said leaves it.', 'dim')];
	const accents = v.hear === 'none' ? [] : [...how, buttonBlock([btn('With accents', () => v.set({ accents: true }), { style: v.accents ? 'on' : 'quiet' }), btn('Plain English', () => v.set({ accents: false }), { style: v.accents ? 'quiet' : 'on' })])];
	// (in the village there is one way of hearing: whoever is near)
	if (village) return [rubric('Their voices'), buttonBlock([pick('none', 'Silent'), btn('Those near you', () => v.set({ hear: 'all' }), { style: v.hear === 'none' ? 'quiet' : 'on' })]),
		...prose(v.hear === 'none' ? 'You read what they say.' : 'You hear whoever is near, fainter with every step, and nobody beyond. Walk away and they fade out. At the nominations you hear everyone. Time waits for whoever you are listening to.', 'dim'), ...accents, endPanel()];
	return [rubric('Their voices'), buttonBlock([pick('none', 'Silent'), pick('aloud', 'Said to all'), ...(real ? [] : [pick('all', 'And private')])]),
		...prose(v.hear === 'none' ? (real ? 'What they say to all is on every phone, to read.' : 'You read what they say.') : real ? 'What they say to all is read out by this phone, for the whole table to hear.' : v.hear === 'aloud' ? 'What is said to the whole table is read out, each in a voice of their own.' : 'Every private word too. Time waits for whoever is speaking, so the days are longer.', 'dim'),
		...accents, endPanel()];
}

const SPEEDS: [number, string][] = [[0, 'Pause'], [1, '1x'], [2, '2x'], [4, '4x'], [10, '10x']];

/** How fast the table's time runs. */
export function speedRow(c: Ctx): Row {
	return buttonBlock(SPEEDS.map(([v, l]) => btn(l, () => { c.view.speed = v; c.render(); }, { style: c.view.speed === v ? 'on' : 'quiet' })));
}

/** What has been said aloud for the Storyteller to act on, not yet dealt with. */
function waiting(c: Ctx): Utter[] {
	const t = c.table();
	return t ? t.save.log.filter((u) => u.n > c.view.seen && u.say.k === 'use' && (u.open || c.state().phase.kind === 'night')) : [];
}
export const waitingFor = (c: Ctx) => waiting(c).length > 0;
export function forYou(c: Ctx): Row[] {
	const rows: Row[] = [], s = c.state();
	for (const u of waiting(c).slice(0, 3)) {
		if (u.say.k !== 'use') continue;
		const { role, who } = u.say, done = () => { c.view.seen = u.n; };
		rows.push(...c.prose(`${c.name(u.by)}: ${u.text}`, 'gold'));
		const go = (label: string, cmd: Command) => btn(label, () => { done(); c.act(cmd); c.render(); }, { style: 'primary' });
		const b = role === 'slayer' && who !== undefined && s.phase.kind === 'day' && s.seats[u.by]?.alive ? [go('Take the shot', { type: 'slay', by: u.by, target: who })]
			: role === 'goblin' && s.phase.kind === 'day' ? [go('They have said it', { type: 'claim-goblin', by: u.by })]
			: role === 'damsel' && who !== undefined && s.phase.kind === 'day' ? [go('Take the guess', { type: 'guess-damsel', by: u.by, target: who })]
			: role === 'klutz' && who !== undefined ? [go('So be it', { type: 'klutz', by: u.by, target: who })]
			: role === 'moonchild' && who !== undefined ? [go('So be it', { type: 'moonchild', by: u.by, target: who })]
			: role === 'gossip' && who !== undefined ? [go('It is true', { type: 'gossip', by: u.by, true: true }), btn('It is false', () => { done(); c.act({ type: 'gossip', by: u.by, true: false }); c.render(); })]
			: [];
		rows.push(...buttonRows([...b, btn('Seen', () => { done(); c.render(); }, { style: 'quiet' })]));
	}
	return rows.length ? [...rows, blank()] : rows;
}

/** How near the good players are to the Demon: a Storyteller's most useful number, and one they never have at a real table. */
export function reckoning(c: Ctx): { right: number; of: number; evil: number } | null {
	const t = c.table(), s = c.state();
	if (!t || !s.seats.length || s.phase.kind === 'setup') return null;
	const demons = s.seats.filter((x) => x.alive && x.character && G.charDef(G.getScript(s.scriptId), x.character).team === 'demon').map((x) => x.id);
	let right = 0, of = 0, evil = 0;
	for (const x of s.seats) {
		const m = t.bySeat(x.id)?.mind;
		if (!m || x.alignment !== 'good' || !m.living.length) continue;
		of++;
		const b = m.believe(), top = s.seats.filter((q) => q.id !== x.id && q.alive).sort((p, q) => b.demon[q.id] - b.demon[p.id])[0];
		// (no better than a guess is not naming anybody)
		if (!top || b.demon[top.id] < 1.4 / Math.max(3, m.living.length - 1)) continue;
		if (demons.includes(top.id)) right++;
		else if (top.alignment === 'evil') evil++;
	}
	return of ? { right, of, evil } : null;
}

/** A word of advice for what is happening now. */
export function advice(c: Ctx): string[] {
	const t = c.table(), s = c.state(), p = s.phase;
	if (!t) return [];
	const r = reckoning(c), out: string[] = [], alive = G.living(s).length;
	if (p.kind === 'night') {
		const step = G.nextStep(s);
		if (p.n === 1 && !s.night?.done.length) out.push('The first night. The grimoire says who wakes next. Send each player their pages; they answer on their own.');
		if (!step) out.push('Everyone has woken. End the night, and tell the town who died before anything else.');
		else if (step.seat !== null && G.stepAction(step.kind) === 'tell') {
			out.push(G.isDroisoned(s, step.seat)
				? `${c.name(step.seat)} is drunk or poisoned, so you may tell them something false. The best false answer is one they have no reason to doubt.`
				: `${c.name(step.seat)} is sober and healthy, so what you tell them must be true. Where there is a choice, pick the one that makes the better game.`);
			if (r && p.n > 1) out.push(r.right / r.of > 0.5 ? 'The town is close to the Demon already: an answer that opens a new question keeps the game alive.' : r.right === 0 ? 'Nobody good is on the Demon yet: an answer that helps them would be kind.' : 'The game is well balanced: a plain answer will do.');
		} else out.push('Choices at night are theirs. Send the page, and wait for the answer.');
	} else if (p.kind === 'day') {
		const d = s.day!, nom = d.nominations.at(-1);
		if (d.executed !== null) out.push('One execution a day. End the day when they are ready.');
		else if (d.stage === 'discussion') {
			if (t.settled) out.push('The talk has died down. A good moment to open nominations.');
			else out.push(p.n === 1 ? 'Let them talk. Read what they say under Talk; you need do nothing yet. Shorter days keep a game moving.' : `${t.talking ? `${t.talking} ${t.talking === 1 ? 'pair is' : 'pairs are'} whispering.` : 'They are gathering.'} Give them time to compare last night.`);
		} else if (nom && nom.votes === null) out.push('Hear the accuser, then the accused, then count the hands from the player after the accused, all the way round.');
		else out.push(t.settled ? (d.block !== null ? `Nobody else means to nominate. End the day, and ${c.name(d.block)} is executed.` : 'Nobody else means to nominate. End the day: nobody dies.') : `Each living player may nominate once, and be nominated once. ${G.votesNeeded(s)} hands are needed today.`);
		if (alive <= 3) out.push('Three alive: this is the last day. If the Demon is not executed today, evil wins.');
	} else if (p.kind === 'over') out.push('The game is over. Tell them the whole story: who was what, and what went on at night. It is the best part.');
	if (r && p.kind !== 'over') out.push(`Of ${r.of} good players, ${r.right} would name the Demon if they had to, and ${r.evil} would name a Minion.`);
	return out;
}
/** The button that asks for it, at the head of the page. */
export const hintButton = (c: Ctx) => btn('Hint', () => { c.view.hint = !c.view.hint; c.render(); }, { style: c.view.hint ? 'on' : 'quiet' });
/** The hint itself, over the page while it is asked for. */
export function hintRows(c: Ctx): Row[] {
	if (!c.view.hint || !c.table()) return [];
	const rows = [rubric('Hint'), ...advice(c).flatMap((l) => c.prose(l))];
	for (const r of rows) r.over = true;
	return rows;
}

const heard = (c: Ctx, u: Utter): string => (u.open ? 'to all' : u.to.length ? 'to ' + c.name(u.to[0]) + (u.to.length > 1 ? `, overheard by ${u.to.slice(1).map(c.name).join(', ')}` : '') : 'to you');
function said(c: Ctx, list: Utter[]): Row {
	const s = c.state();
	return as({ k: 'said', lines: list.map((u) => ({ who: c.name(u.by), to: heard(c, u), text: u.text, open: u.open, lie: u.lie, evil: s.seats[u.by]?.alignment === 'evil', day: u.day, tap: () => { c.view.who = u.by; c.render(); } })) }, blank());
}

/** Everything said, the latest first. */
export function talkPage(c: Ctx): Row[] {
	const t = c.table(), v = c.view;
	if (!t) return [];
	if (v.who !== null && c.state().seats[v.who]) return mindPage(c, v.who);
	const all = t.save.log.filter((u) => (v.show === 'all' ? true : v.show === 'open' ? u.open : v.show === 'words' ? !u.open : u.lie));
	const shown = all.slice(-v.lines).reverse(), pick = (k: PracticeView['show'], l: string) => btn(l, () => { v.show = k; v.lines = 30; c.render(); }, { style: v.show === k ? 'on' : 'quiet' });
	return [
		...(c.real ? [] : [rubric('Pace'), speedRow(c)]), ...(c.voices.able && c.voices.hear !== 'none' && !c.real && c.view.speed > 2 ? c.prose('Too fast to be read aloud.', 'dim') : []),
		...(c.voices.able && c.voices.hear !== 'none' ? [buttonBlock([btn('Silence them', () => c.voices.set({ hear: 'none' }), { style: 'quiet' })])] : []), endPanel(),
		...forYou(c),
		rubric('The table'), ...c.prose('Tap a name to see what they think.', 'dim'),
		buttonBlock(c.state().order.filter((id) => t.bySeat(id)).map((id) => btn(c.name(id), () => { v.who = id; c.render(); }, { style: c.state().seats[id].alive ? undefined : 'quiet' }))), endPanel(),
		rubric('What is said'),
		buttonBlock([pick('all', 'All'), pick('open', 'Aloud'), pick('words', 'Private'), pick('lies', 'Lies')]),
		...(shown.length ? [said(c, shown)] : c.prose(v.show === 'lies' ? 'No lies yet.' : 'Nobody has spoken yet. They talk by day.', 'dim')),
		...(all.length > shown.length ? [buttonBlock([btn('Further back', () => { v.lines += 60; c.render(); }, { style: 'quiet' })])] : []),
		endPanel(), ...voiceRows(c.voices, !!c.village, c.prose, c.real)
	];
}

/** One of them, from the inside. */
export function mindPage(c: Ctx, id: SeatId): Row[] {
	const t = c.table()!, m = t.bySeat(id)?.mind, s = c.state().seats[id], close = () => { c.view.who = null; c.render(); };
	if (!m || !s.character) return [buttonBlock([btn('Back to the talk', close)])];
	const n = { seat: c.name, char: (x: string) => c.charName(x).replace(/^the /i, ''), me: id, to: null };
	const rows: Row[] = [buttonBlock([btn('Back to the talk', close)]), rubric(m.folk.name), ...c.prose(m.folk.who + '.', 'dim'), ...(c.voices.able && c.voices.sample ? [buttonBlock([btn('Hear them', () => c.voices.sample!(id), { style: 'quiet' })])] : []),
		...c.prose(`The ${c.charName(s.character)}${s.believes !== s.character ? `, and thinks they are the ${c.charName(s.believes)}` : ''}. ${s.alignment === 'evil' ? 'Evil' : 'Good'}${s.alive ? '' : ', and dead'}.`, s.alignment === 'evil' ? 'evil' : 'good'), endPanel(),
		rubric('What they are up to'), ...m.plan(c.name, n.char).flatMap((l) => c.prose(l)), endPanel()];
	const tiers = m.living.length ? m.tiers() : [];
	rows.push(rubric(m.evil ? 'What they think the town thinks' : 'Whom they trust'));
	if (!tiers.length) rows.push(...c.prose('Too early to say.', 'dim'));
	else rows.push(as({ k: 'tiers', tiers: tiers.map((x, i) => ({ name: x.name, tone: x.name === 'Friends' ? 'evil' : (['good', 'good', 'gold', 'evil'] as Tone[])[['Trusts', 'Seems fair', 'Not sure', 'Suspects'].indexOf(x.name) >= 0 ? ['Trusts', 'Seems fair', 'Not sure', 'Suspects'].indexOf(x.name) : ['The town trusts', 'Nobody minds', 'In some doubt', 'Easy to blame'].indexOf(x.name)] ?? 'plain', names: x.seats.map((q) => ({ name: c.name(q), dead: !c.state().seats[q].alive, tap: () => { c.view.who = q; c.render(); } })), key: i })) }, blank()));
	rows.push(endPanel());
	const claims = [...m.claims()].filter(([q]) => q !== id);
	rows.push(rubric('Who has told them what'), ...(claims.length ? claims.flatMap(([q, r]) => c.prose(`${c.name(q)}: the ${n.char(r)}.`)) : c.prose('Nobody has told them anything yet.', 'dim')), endPanel());
	const mine = m.m.clues, made = m.m.fakes;
	if (mine.length) rows.push(rubric('What they learnt'), ...mine.flatMap((q) => c.prose(clueText(q, n))), endPanel());
	if (made.length) rows.push(rubric('Their made-up story'), ...made.flatMap((q) => c.prose(clueText(q, n), 'evil')), endPanel());
	const lines = t.save.log.filter((u) => u.by === id || u.to.includes(id)).slice(-24).reverse();
	if (lines.length) rows.push(rubric('Their words'), said(c, lines), endPanel());
	return rows;
}

/** Whoever is at the table, by how hard they are to play against. */
const pips = (id: string) => { const f = folkOf(id)!; return `${f.name} \u00b7 ${difficulty(f)}`; };
/** Their face and their figure, as the village has them. */
function personRow(f: Folk): Row {
	const look = lookOf(f.id), who = { look, colour: colourIn(look, '#c8a040'), plated: false, letter: f.name[0] }, t = testShape(3, 0);
	return as({ k: 'pictures', items: [
		{ w: 320, h: 320, scale: 0.3, label: `${f.name}\u2019s face`, draw: (g) => drawFace(g, 320, { who, rig: { ...NEUTRAL, smile: 12 }, frame: t.f, at: t.at }) },
		{ w: 96, h: 96, scale: 1, label: `${f.name} in the village`, draw: (g) => drawPerson(g, 96, who, figureOf({ look }, 0)) }
	] }, blank());
}
const LEAST: [string, (f: Folk) => string][] = [
	['lies', (f) => (f.guile >= 0.75 ? 'lies well' : f.guile <= 0.25 ? 'cannot lie' : '')], ['wits', (f) => (f.wits >= 0.85 ? 'sharp' : f.wits <= 0.35 ? 'easily confused' : '')],
	['trust', (f) => (f.trusting >= 0.7 ? 'believes anyone' : f.trusting <= 0.2 ? 'trusts nobody' : '')], ['bold', (f) => (f.bold >= 0.85 ? 'speaks up' : f.bold <= 0.25 ? 'hangs back' : '')],
	['grudge', (f) => (f.grudge >= 0.8 ? 'holds a grudge' : '')], ['loyal', (f) => (f.loyal <= 0.2 ? 'loyal to nobody' : f.loyal >= 0.95 ? 'loyal to the end' : '')]
];
export interface Casting { tier: Tier | 'all'; query: string; last: string; /** Whose look is being changed. */ dressing: string | null }
export const freshCasting = (): Casting => ({ tier: 'all', query: '', last: '', dressing: null });
/** Choosing them by name: whoever is asked stands at the top; the rest by difficulty, or by a search. */
export function castPage(o: { view: Casting; picked: string[]; most: number; mayDrop: boolean; not: string[]; set: (next: string[]) => void; done: () => void; back: string; prose: Ctx['prose']; render: () => void; copy: () => void }): Row[] {
	if (o.view.dressing) return botLookPage({ id: o.view.dressing, done: () => { o.view.dressing = null; o.render(); }, render: o.render, copy: o.copy, prose: o.prose });
	const { view: v, picked, prose, render } = o, full = picked.length >= o.most, q = plain(v.query);
	const toggle = (id: string) => () => { v.last = id; if (picked.includes(id)) { if (o.mayDrop) o.set(picked.filter((x) => x !== id)); } else if (!full) o.set([...picked, id]); render(); };
	const last = v.last ? folkOf(v.last) : undefined, not = new Set(o.not.map((n) => n.toLowerCase()));
	const list = CAST.filter((f) => !not.has(f.name.toLowerCase()) && (v.tier === 'all' || tierOf(f) === v.tier) && (!q || plain(`${f.name} ${f.who}`).includes(q))).sort((a, b) => difficulty(a) - difficulty(b) || a.name.localeCompare(b.name));
	const at = last ? list.indexOf(last) : -1, block = (some: Folk[]) => (some.length ? [buttonBlock(some.map((f) => btn(pips(f.id), toggle(f.id), { style: picked.includes(f.id) ? 'on' : 'quiet' })))] : []);
	const aboutLast = last ? [personRow(last), ...prose(`${last.name}: ${last.who.startsWith(last.name) ? last.who.slice(last.name.length).replace(/^,? /, '') : last.who}.`, 'gold'), ...prose([TIERS[tierOf(last)].name, ...LEAST.map(([, f]) => f(last)).filter(Boolean)].join(', ') + '.', 'dim'), buttonBlock([btn(`Change ${last.name}\u2019s look`, () => { v.dressing = last.id; render(); })])] : [];
	return [navRow(o.back, o.done), rubric('Who comes'), ...prose(`${picked.length} chosen${o.most < 15 ? ` of ${o.most}` : ''}. The number is how hard they are to play against, out of 10.`, 'dim'),
		...(picked.length ? [buttonBlock(picked.map((id) => btn(pips(id), toggle(id), { style: 'on' })))] : []),
		...(last && !list.includes(last) ? aboutLast : []), endPanel(),
		rubric('Everyone'), buttonBlock((['all', 'easy', 'middling', 'hard'] as const).map((t) => btn(t === 'all' ? 'All' : TIERS[t].name, () => { v.tier = t; render(); }, { style: v.tier === t ? 'on' : 'quiet' }))),
		field('cast-search', 'Search', v.query, (x) => { v.query = x.trim(); render(); }, 30, 'a name, a film, a book', (x) => { v.query = x.trim(); render(); }),
		...(full ? prose('The table is full. Tap a chosen one to send them home.', 'dim') : []),
		// (what is said of the last one tapped stands under them, where they were tapped)
		...(list.length ? [block(list.slice(0, at + 1)), ...(at >= 0 ? aboutLast : []), block(list.slice(at + 1))].flat() : prose('Nobody by that name.', 'dim')), endPanel(),
		buttonBlock([btn('Done', o.done, { style: 'primary', width: INNER })])];
}
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const mixRows = (now: Mix, pick: (m: Mix) => void, prose: Ctx['prose']): Row[] => [buttonBlock((Object.keys(MIXES) as Mix[]).map((m) => btn(MIXES[m].name, () => pick(m), { style: m === now ? 'on' : 'quiet' }))), ...prose(MIXES[now].about, 'dim')];

/** Who sits at the practice table: those asked by name, and others to fill it. */
export const comers = (s: Setting): string[] => company(s.count - (s.play ? 1 : 0), s.mix, rng(s.seed), s.asked, s.play ? [s.name] : []);

/** Setting the practice table. */
export function settingPage(o: { set: Setting; script: string; scriptId: string; choose: (id: string) => void; other: () => void; prose: Ctx['prose']; render: () => void; start: () => void; cast: () => void; voices: Voices; schemes: Row[]; limits: string; range: [number, number] }): Row[] {
	const { set, prose, render } = o, who = comers(set);
	const on = (yes: boolean) => ({ style: yes ? 'on' as const : 'quiet' as const });
	const known = [['trouble-brewing', 'Trouble Brewing'], ['bad-moon-rising', 'Bad Moon Rising'], ['sects-and-violets', 'Sects & Violets']];
	const hard = who.length ? who.reduce((n, id) => n + difficulty(folkOf(id)!), 0) / who.length : 0;
	return [
		...prose('A game with nobody but you. The others are made up: they whisper, bluff, vote and turn on one another, each in their own way.'),
		rubric('You are'), buttonBlock([btn('The Storyteller', () => { set.play = false; render(); }, on(!set.play)), btn('A player', () => { set.play = true; render(); }, on(set.play))]),
		...(set.play ? [...prose('A bot tells the story, and you are dealt a character like everybody else.', 'dim'), field('own-name', 'Your name', set.name, (v) => { set.name = v.trim().slice(0, 14); render(); }, 14, 'tap to type your name'),
			...prose('Which side would you be on?', 'dim'), buttonBlock([btn('Let luck decide', () => { set.side = undefined; render(); }, on(!set.side)), btn('Good', () => { set.side = 'good'; render(); }, on(set.side === 'good')), btn('Evil', () => { set.side = 'evil'; render(); }, on(set.side === 'evil'))]),
			...prose(set.side ? 'The character is still a surprise.' : 'A plain shuffle, whatever you were last time.', 'dim'), ...o.schemes] : prose('You run the game, as at any table.', 'dim')), endPanel(),
		rubric('Where'), buttonBlock([btn('Round a table', () => { set.village = false; render(); }, on(!set.village)), btn('In the village', () => { set.village = true; render(); }, on(set.village))]),
		...prose(set.village ? (set.play ? 'You walk the town with them. They come up to you for a word, and you hear those you stand near.' : 'They walk the town and meet in corners. Stand near enough and you hear them.') : set.play ? 'As in Party: your own pages, and a list of what is said.' : 'As in Party: you have the grimoire, they have their phones.', 'dim'), endPanel(),
		rubric('How many'), as({ k: 'choose', items: [{ label: set.play ? 'Players, with you' : 'Players', value: String(set.count), step: (d) => { set.count = Math.max(o.range[0], Math.min(o.range[1], set.count + d)); set.asked = set.asked.slice(0, set.count - (set.play ? 1 : 0)); render(); } }] }, blank()), ...(o.range[1] < 15 ? prose(`${o.script} is made for ${o.range[0]} to ${o.range[1]} players.`, 'dim') : []), endPanel(),
		rubric('Who comes'), ...mixRows(set.mix, (m) => { set.mix = m; render(); }, prose), ...prose(who.map(pips).join(', ') + '.'), ...prose(`On the whole: ${hard.toFixed(1)} out of 10.`, 'dim'),
		buttonBlock([btn('Choose them by name', o.cast), btn('Change how they look', o.cast), btn(set.asked.length ? 'Randomise the rest' : 'Randomise', () => { set.seed = Math.floor(Math.random() * 1e6); render(); }, { style: 'quiet' }), ...(set.asked.length ? [btn('Forget my choices', () => { set.asked = []; render(); }, { style: 'quiet' })] : [])]), endPanel(),
		rubric('The script'), buttonBlock([...known.map(([id, l]) => btn(l, () => o.choose(id), on(o.scriptId === id))), btn(known.some(([id]) => id === o.scriptId) ? 'Another script' : o.script, o.other, on(!known.some(([id]) => id === o.scriptId)))]),
		...prose(o.scriptId === 'trouble-brewing' ? 'The one they play best, and the one to learn on.' : 'They play this one, but with less cunning than Trouble Brewing.', 'dim'), ...(set.play && o.limits ? prose(o.limits, 'dim') : []), endPanel(),
		...voiceRows(o.voices, set.village, prose, set.play && !set.village),
		buttonBlock([btn(set.play && !set.name ? 'Type your name first' : set.play ? 'Sit down' : 'Seat them', o.start, { style: 'primary', width: INNER, disabled: set.play && !set.name })])
	];
}
