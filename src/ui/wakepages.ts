/**
 * wakepages.ts - a night wake (views.ts) drawn as the player's pages.
 *
 * The same pages whether the Storyteller hands over their own phone or the
 * wake arrives on the player's phone: who you are, then whom you choose,
 * then what you learn, then (for the Spy) the grimoire, then a last page.
 *
 * Every row also says what it is (Row.plain), and it is from that the page is shown, as a leaf of the book with
 * real buttons (page.ts, `card`); the lettered page beneath is the same, painted.
 *
 * Each is an illuminated page: what it says set in a block in the middle of the leaf, written from the
 * left as a book is, its headings in red; the character's portrait and name lettered large at its
 * head; the way on in the middle at the foot. The leaf round the block is the book's to decorate
 * (folio: the vines, the roundel). Handed over on the Storyteller's own phone, the pages come between
 * a page naming who takes the phone and one asking for it back (main.ts).
 */
import { COLS, as, blank, btn, center, centredButtons, endPanel, hasPortrait, headingRow, letteredRow, miniature, nameLines, namePlate, namePlates, roleEntry, rubric, starRow, pad, row, txt, wrap, segWidth } from './ascii.ts';
import { groundOf } from './backdrop.ts';
import type { Announcement } from '../net/protocol.ts';
import type { Button, Plain, Row, Tone, Worn } from './ascii.ts';
import { ALL_CHARACTERS, CATALOG, several, whole as wholeSet } from '../core/index.ts';
import type { SeatId } from '../core/index.ts';
import { NO } from '../net/protocol.ts';
import { bluffsOf } from '../net/views.ts';
import type { Section, Wake } from '../net/views.ts';

/** Cards are as wide as the page, so what a player is told is large and plain. */
export const CARD_COLS = COLS;
export const CARD_INNER = CARD_COLS - 4;
/** The block the writing stands in: inset from the page's writing so the book can decorate round it. */
const IND = 4, BLOCK = CARD_COLS - 2 * IND;

export type Page = 'who' | 'pick' | 'wait' | 'info' | 'bluffs' | 'twin' | 'grimoire' | 'done';

export interface PageHandlers {
	go(page: Page): void;
	toggle(id: SeatId): void;
	/** The character chosen so far, where one is; choosing it; and choosing none tonight. */
	role?: string | null;
	/** Whom they have ticked, where a character goes with it. */
	picked?: SeatId[];
	choose?(id: string): void;
	pass?(): void;
	/** The player confirmed their choice. */
	confirm(): void;
	/** The last page's button. */
	finish(): void;
	/** Wording for the last page: hand back, or close your eyes. */
	ending: 'hand-back' | 'own-phone';
	name(id: SeatId): string;
	/** What the chooser has noted of each, on their own phone. */
	worn?: (id: SeatId) => Worn;
	/** Already dead when the night began (marked on the pick list). */
	deadAtDusk(id: SeatId): boolean;
	/**
	 * Set when the page is shown again ("Remind me"): the way on is back to the list of pages, and a choice
	 * is only shown as it was made, not made again.
	 */
	recall?: () => void;
	/**
	 * A phone in the player's hand (their own in the village, wakeflow.ts, or the Storyteller's passed to them):
	 * every page after the first has a Back to the page they came from, and a confirmed choice is shown as it
	 * was made, with Next in place of Confirm.
	 */
	trail?: { back: (() => void) | null; made: boolean };
}

/** What several rows are, said once, on the first of them. */
const whole = (plain: Plain, rows: Row[]): Row[] => rows.map((r, i) => as(i ? { k: 'none' } : plain, r));
/** A line in the block. */
const line = (t: string, tone?: Tone, cls?: 'heading'): Row => row(txt(' '.repeat(IND) + t, tone, cls));
// What a player is told, from the left; the answer in gold.
export const big = (...lines: string[]): Row[] => lines.flatMap((l) => whole({ k: 'big', text: l }, wrap(l, BLOCK - 2).map((w) => line(w, 'gold', 'heading'))));
export const note = (text: string): Row[] => para(text, 'dim');
/** The way on, in the middle at the foot. */
export const cardButtons = (buttons: Button[]): Row[] => centredButtons(buttons, CARD_COLS);
/** A card's way back and way on, in the same places on every page: at the foot, back at the left, on at the right. */
export function footPair(buttons: Button[]): Row[] {
	const left = buttons.filter(isBack), right = buttons.filter((b) => !isBack(b));
	return whole({ k: 'feet', back: left, on: right }, pairRows(buttons, left, right));
}
const isBack = (b: Button) => /^(‹ )?(Back|Not now)\b/.test(b.label);
/** The ways off a page one under another, in the middle: what goes on first. */
const footStack = (...buttons: Button[]): Row[] => whole({ k: 'feet', back: buttons.slice(1), on: buttons.slice(0, 1) }, buttons.flatMap((b) => cardButtons([b])));
function pairRows(buttons: Button[], left: Button[], right: Button[]): Row[] {
	const used = buttons.reduce((k, b) => k + segWidth(b) + 1, 0);
	if (used > CARD_COLS) return cardButtons(buttons);
	const spread = (bs: Button[]) => bs.flatMap((b, i) => (i ? [txt(' '), b] : [b]));
	// (one each side: on a card too long for the screen they ride its page-turns, in the same two corners)
	const ways = left.length < 2 && right.length < 2 ? { foot: { back: left[0], on: right[0] } } : {};
	return [{ segs: [...spread(left), txt(' '.repeat(CARD_COLS - used + 1)), ...spread(right)], cls: 'foot', ...ways }];
}

/** A heading, in red. */
const heading = (title: string): Row => as({ k: 'head', text: title }, headingRow(line(title, 'rubric'), title, IND));
/** A paragraph. */
const para = (text: string, tone?: Tone): Row[] => whole({ k: 'para', text, tone }, wrap(text, BLOCK - 2).map((l) => line(l, tone)));

/** The ground a character's portrait stands on: by the team of the character shown, and nothing of its holder. */
const groundFor = (role?: string) => groundOf(ALL_CHARACTERS.find((c) => c.id === role)?.team);
const TEAM_NAME: Record<string, string> = { townsfolk: 'Townsfolk', outsider: 'Outsider', minion: 'Minion', demon: 'Demon', traveller: 'Traveller', fabled: 'Fabled' };
const teamName = (role: string): string => TEAM_NAME[ALL_CHARACTERS.find((c) => c.id === role)?.team ?? ''] ?? '';
/** Marks a page as illuminated (folio: the vine borders and the roundel). */
const illumined = (role?: string): Row => ({ segs: [], cls: 'illum-' + groundFor(role) });

/** Room above the first panel. */
export function pictureRows(_character?: string): Row[] {
	return [blank()];
}

export function sectionRows(sections: Section[], role?: string): Row[] {
	const rows: Row[] = [];
	for (const s of sections) {
		// Who you are: "You are the" small, the name large on one line.
		if (s.title === 'You are' && s.style === 'big' && s.lines.length === 1) {
			const l = s.lines[0], name = l.replace(/^(now )?the /i, '');
			// (a name of two words is lettered on two lines, so "Scarlet Woman" keeps well inside the border)
			const plate = namePlates(nameLines(name)) ?? namePlate(name, IND);
			// (the portrait in its arch above, once it has been drawn)
			const arch = miniature(role, groundFor(role), CARD_COLS);
			if (plate) { rows.push(...(arch ? [arch] : [blank()]), mid('You are ' + l.slice(0, l.length - name.length).trim(), 'dim'), as({ k: 'plate', text: name }, plate), blank()); continue; }
		}
		// (a section's heading stays small, so that what the player is told is the larger thing)
		if (s.title) rows.push(line(s.title, 'rubric'));
		// Characters named here are shown with their portrait where one is drawn (the page has room to scroll).
		if (s.roles?.length === s.lines.length && s.roles.some((r) => hasPortrait(r))) {
			s.roles.forEach((r, i) => rows.push(roleEntry(r, s.lines[i], groundFor(r), teamName(r), IND)));
			rows.push(blank());
			continue;
		}
		for (const l of s.lines) {
			if (s.style === 'big') rows.push(...big(l));
			else if (s.style === 'note') rows.push(...note(l));
			else rows.push(...para(l));
		}
		rows.push(blank());
	}
	return rows;
}

/** A player's own card, as they look it up by day: who they are and what they can do, as at night. */
/** A line in the middle of the page. */
const mid = (t: string, tone?: Tone): Row => as({ k: 'mid', text: t, tone }, row(txt(center(t, CARD_COLS), tone)));
/** A name, large in the middle of the page. */
const plate = (name: string): Row => as({ k: 'plate', text: name }, namePlate(name) ?? mid(name, 'gold'));

/**
 * Before a player's pages, on the Storyteller's own phone: whose turn it is, their name lettered as a
 * character's is, and the button they press once they hold the phone (so no one else reads on).
 */
export function handOverRows(who: string, holding: () => void, opts: { line?: string; cancel?: () => void } = {}): Row[] {
	return [
		illumined(), blank(),
		mid('The phone goes to', 'dim'),
		plate(who),
		blank(), mid(opts.line ?? 'Everyone else, eyes closed.', 'dim'), blank(),
		...footPair([btn('I am holding the phone', holding, { style: 'primary' }), ...(opts.cancel ? [btn('Not now', opts.cancel, { style: 'quiet' })] : [])])
	];
}

/**
 * "Remind me", first of all: the Storyteller is asked to be sure whom the phone goes to. It names the seat and
 * shows nothing of it, so a wrong tap on a seat (or beside Skip) costs one "Not now", never a page put in
 * front of the wrong person.
 */
export function handConfirmRows(who: string, yes: () => void, no: () => void): Row[] {
	return [
		illumined(), blank(),
		mid('Remind me', 'rubric'), blank(),
		plate(who),
		blank(), mid(`Hand to ${who}?`),
		mid('They will read again what they were shown.', 'dim'), blank(),
		...footPair([btn(`Hand to ${who}`, yes, { style: 'primary' }), btn('Not now', no, { style: 'quiet' })])
	];
}

/** One line of the index a player reads their pages from ("Remind me"). */
export interface RecallLine { label: string; night: number | null; open(): void }

/**
 * "Remind me": the pages this player was shown, to read again. What is about them comes first, then each
 * night in order, then the plain page that hands the phone back, so nothing is left on screen.
 * A player shown nothing yet is told so.
 */
export function recallIndexRows(who: string, role: string | undefined, lines: RecallLine[], handBack: () => void): Row[] {
	const rows: Row[] = [illumined(role), blank(), heading('Remind me'), ...para(`${who}, tap a page to read it again.`, 'dim'), blank()];
	if (!lines.length) rows.push(...big('Nothing yet'), ...para('You have not been shown anything yet.', 'dim'), blank());
	let group: number | null | undefined;
	for (const l of lines) {
		if (l.night !== group) {
			group = l.night;
			rows.push(heading(l.night === null ? 'About me' : `Night ${l.night}`));
		}
		rows.push(...whole({ k: 'entry', label: l.label, sub: '', act: l.open }, cardButtons([btn(l.label, l.open)])));
	}
	rows.push(endPanel(), blank(), as({ k: 'last', text: 'Nothing left to read? Hand the phone back.' }, mid('When you are ready, with nothing left to read:', 'gold')), ...footPair([btn('Hand the phone back', handBack, { style: 'primary' })]));
	return rows;
}

/** After them: the great star, "hand the phone back to the Storyteller", and the Storyteller's button. */
export function handBackRows(holding: () => void, back: (() => void) | null = null): Row[] {
	return [
		illumined(), starRow(), blank(),
		mid('Close your eyes, and hand the phone back to the', 'dim'),
		plate('Storyteller'),
		blank(),
		// (the second for the player who tapped on too soon, before the phone leaves their hand)
		...footStack(btn('Storyteller: holding the phone', holding, { style: 'primary' }), ...(back ? [btn('Back to my pages', back, { style: 'quiet' })] : []))
	];
}

/**
 * A character held up to a player, as its token would be: the Storyteller's words over it, its portrait and name
 * large, and its ability. Nothing else of the game is on the page.
 */
export function shownRows(c: { id: string; name: string; ability: string }, words: string, done: Button): Row[] {
	const arch = miniature(c.id, groundFor(c.id), CARD_COLS);
	return [
		illumined(c.id), ...(arch ? [arch] : [blank()]),
		...(words ? [mid(words, 'rubric'), blank()] : []),
		as({ k: 'plate', text: c.name }, namePlates(nameLines(c.name)) ?? namePlate(c.name, IND) ?? mid(c.name, 'gold')), blank(),
		...para(c.ability), endPanel(), blank(), ...footStack(done)
	];
}

export function characterRows(card: { id: string; name: string; ability: string; team: 'good' | 'evil' } | null, hide: Button): Row[] {
	if (!card) return [illumined(), blank(), heading('Your character'), ...para('It will appear here once the Storyteller deals.', 'dim'), endPanel(), blank(), ...footStack(hide)];
	return [
		...sectionRows([{ title: 'You are', lines: ['the ' + card.name], style: 'big' }, { title: 'Your ability', lines: [card.ability], style: 'text' }, { title: 'Your team', lines: [card.team === 'evil' ? 'Evil' : 'Good'], style: 'big' }], card.id),
		endPanel(), ...footStack(hide)
	];
}

/**
 * What the Storyteller announces (a death, an execution, the end), as a page: its title, then the names
 * that died (or the winning team) lettered large in the textura in their own ink, then the words.
 */
export function revealRows(items: Announcement[]): Row[] {
	const rows: Row[] = [];
	for (const a of items) {
		rows.push(rubric(a.title, CARD_COLS));
		for (const b of a.big ?? []) {
			const lettered = letteredRow(b.text, CARD_COLS, b.ink, true) ?? namePlate(b.text, 2);
			if (lettered) rows.push(blank(), lettered);
			else rows.push(row(txt(center(b.text.toUpperCase(), CARD_COLS - 2), 'rubric', 'heading')));
		}
		if (a.big?.length) rows.push(blank());
		for (const l of a.lines) rows.push(...wrap(l, CARD_INNER - 2).map((w) => row(txt(center(w, CARD_INNER - 2), 'gold', 'heading'))));
	}
	rows.push(endPanel());
	return rows;
}

/** The page after this one. */
export function nextPage(w: Wake, from: Page): Page {
	// (the Widow reads the grimoire before she chooses)
	const order: Page[] = w.role === 'widow' && w.pick ? ['who', 'bluffs', 'twin', 'grimoire', 'pick', 'info', 'done'] : ['who', 'pick', 'info', 'bluffs', 'twin', 'grimoire', 'done'];
	for (let i = order.indexOf(from) + 1; i < order.length; i++) {
		const p = order[i];
		if (p === 'bluffs' && !bluffsOf(w)) continue;
		if (p === 'pick' && !w.pick) continue;
		if (p === 'info' && !w.info) continue;
		if (p === 'twin' && !w.twin) continue;
		if (p === 'grimoire' && !w.grimoire) continue;
		return p;
	}
	return 'done';
}

/** What a choice about to be confirmed costs whoever makes it, if they might not mean it. */
function dear(w: Wake, picks: SeatId[], h: PageHandlers): string {
	const team = ALL_CHARACTERS.find((c) => c.id === w.role)?.team;
	if (team !== 'demon') return '';
	if (w.seat !== null && picks.includes(w.seat)) return w.role === 'imp' ? 'That is you. You will die, and a Minion becomes the Imp.' : 'That is you. You may die by it.';
	const gone = picks.filter(h.deadAtDusk);
	return gone.length ? `${gone.map(h.name).join(' and ')} ${gone.length > 1 ? 'are' : 'is'} already dead.` : '';
}

/** Is this character a Demon? */
export const isDemon = (id: string): boolean => ALL_CHARACTERS.find((c) => c.id === id)?.team === 'demon';
/** The Wizard's wish: which, and of whom. */
function wishPage(w: Wake, h: PageHandlers, made: boolean, onward: (from: Page) => Row[]): Row[] {
	const p = w.pick!, on = p.wishes!.find((x) => x.id === h.role), picks = h.picked ?? [];
	const list = p.wishes!.map((x) => btn(x.name, made ? () => {} : () => h.choose?.(x.id), { style: x.id === h.role ? 'on' : undefined, disabled: made && x.id !== h.role }));
	const people = on?.needs ? p.allowed.map((id) => btn(h.deadAtDusk(id) ? `${h.name(id)} \u2020` : h.name(id), made ? () => {} : () => h.toggle(id), { style: picks.includes(id) ? 'on' : undefined, disabled: made && !picks.includes(id), of: h.worn?.(id) })) : [];
	return [blank(), heading(made ? 'Your choice' : 'A wish'), ...para(p.prompt, 'dim'), blank(), ...whole({ k: 'buttons', buttons: list }, centredButtons(list, CARD_COLS, 2)),
		...(on ? [blank(), ...para(on.text, 'gold'), ...(on.id === 'own' ? para('Tell the Storyteller, quietly, what you wish for.', 'dim') : [])] : []),
		...(people.length ? [blank(), ...whole({ k: 'buttons', buttons: people, names: true }, centredButtons(people, CARD_COLS, 2))] : []),
		...(made ? [blank(), ...para(h.role ? 'Confirmed and sent. It cannot be changed here.' : 'You keep it for another night.', 'dim')] : []), endPanel(), blank(),
		...(made ? onward('pick') : footPair([btn('Not tonight', () => h.pass?.(), { style: 'quiet' }), btn('Make this wish', h.confirm, { style: 'primary', disabled: !on || picks.length !== on.needs })]))];
}
/** Choosing a character, by portrait and name: what it does is read before it is taken. */
function rolePage(w: Wake, h: PageHandlers, made: boolean, onward: (from: Page) => Row[]): Row[] {
	if (w.pick!.wishes) return wishPage(w, h, made, onward);
	const p = w.pick!, of = (id: string) => CATALOG.find((c) => c.id === id), on = h.role ? of(several(h.role).at(-1)!) : undefined;
	const named = several(h.role), ready = p.minions === undefined ? !!h.role : wholeSet(h.role, p.minions, isDemon);
	// (a character that has to sit somewhere is only shown for somebody who does)
	const chars = p.characters!.filter((id) => !p.only?.[id] || (h.picked ?? []).every((x) => p.only![id].includes(x))).map((id) => btn(of(id)?.name ?? id, made ? () => {} : () => h.choose?.(id), { pic: id, style: named.includes(id) ? 'on' : undefined, disabled: made && !named.includes(id) }));
	const whom = h.picked?.map(h.name).join(' and ');
	return [blank(), heading(made ? 'Your choice' : whom ? `${whom}, the\u2026` : 'Choose a character'), ...para(p.prompt, 'dim'), blank(),
		...whole({ k: 'buttons', buttons: chars }, centredButtons(chars, CARD_COLS, 2)),
		...(on ? [blank(), ...para(on.ability, 'gold')] : []),
		...(made ? [blank(), ...para(h.role || !p.optional ? 'Confirmed and sent. It cannot be changed here.' : p.keep ? 'You stay as you are.' : 'You keep it for another night.', 'dim')] : []), endPanel(), blank(),
		...(made ? onward('pick') : footPair([p.optional ? btn(p.keep ?? 'Not tonight', () => h.pass?.(), { style: 'quiet' }) : btn('Someone else', () => h.picked?.forEach(h.toggle), { style: 'quiet' }), btn('Confirm', h.confirm, { style: 'primary', disabled: !ready })]))];
}

export function wakeRows(w: Wake, page: Page, picks: SeatId[], h: PageHandlers): Row[] {
	const rows: Row[] = [illumined(w.role)];
	// (on the Storyteller's phone, the page-turn that gives it back says so, and asks the player to be ready)
	const live = h.ending === 'hand-back' && !!h.trail && !h.recall;
	const handing = (from: Page) => live && nextPage(w, from) === 'done';
	const next = (from: Page) => (h.recall ? btn('Back to my pages', h.recall, { style: 'primary' }) : btn(handing(from) ? 'I am ready' : 'Next', () => h.go(nextPage(w, from)), { style: 'primary' }));
	const before = h.trail?.back;
	const back: Button[] = before ? [btn('Back', before, { style: 'quiet' })] : [];
	const ready: Row[] = [blank(), ...whole({ k: 'last', text: 'When you are ready, the phone goes back. Your pages will be put away.' }, [line('If you are ready to hand the phone back:', 'gold'), line('your pages will be put away.', 'dim')])];
	const onward = (from: Page) => [...(handing(from) ? ready : []), ...footPair([...back, next(from)])];
	switch (page) {
		case 'who':
			rows.push(...sectionRows(w.sections.filter((s) => s !== bluffsOf(w)), w.role), endPanel(), ...onward('who'));
			break;
		case 'bluffs': {
			// The Demon's bluffs, apart from the rest, so the Demon sees at once what to say.
			const b = bluffsOf(w)!;
			rows.push(blank(), heading('Your bluffs'), ...para('These characters are not in play. If asked, you may say you are one of them.', 'dim'), blank(),
				...sectionRows([{ ...b, title: '' }], w.role), endPanel(), ...onward('bluffs'));
			break;
		}
		case 'pick': {
			const p = w.pick!, made = !!h.trail?.made;
			if (p.wishes || (p.characters && picks.length === p.count)) { rows.push(...rolePage(w, { ...h, picked: picks }, made, onward)); break; }
			rows.push(blank(), heading(made ? 'Your choice' : p.choice ? 'Choose' : p.count === 3 ? 'Choose three' : p.count === 2 ? 'Choose two' : 'Choose one'), ...para(p.prompt, 'dim'), blank());
			const said = (id: SeatId) => (p.choice ? (id === NO ? p.choice.no : p.choice.yes) : h.deadAtDusk(id) ? `${h.name(id)} †` : h.name(id)), lacks = p.must !== undefined && !picks.includes(p.must);
			// (a choice already confirmed is only shown: those chosen stay marked, nothing can be tapped to change it)
			const seats = p.allowed.map((id) => btn(said(id), made ? () => {} : () => h.toggle(id), {
				style: picks.includes(id) ? 'on' : undefined, disabled: made && !picks.includes(id), of: p.choice ? undefined : h.worn?.(id)
			}));
			const cost = made || p.choice ? '' : dear(w, picks, h);
			rows.push(...whole({ k: 'buttons', buttons: seats, names: true }, centredButtons(seats, CARD_COLS, 2)));
			if (cost) rows.push(blank(), as({ k: 'warn', text: cost }, line(cost, 'gold')));
			if (made) rows.push(blank(), ...para(h.ending === 'hand-back' ? 'Confirmed. It cannot be changed here.' : 'Confirmed and sent. It cannot be changed here.', 'dim'));
			const foot = h.recall ? footPair([btn('Back to my pages', h.recall, { style: 'primary' })])
				: made ? onward('pick')
				: footPair([btn('Back', before ?? (() => h.go('who')), { style: 'quiet' }), p.characters ? btn('Then a character', h.confirm, { style: 'primary', disabled: true }) : btn(cost && picks.includes(w.seat ?? -1) ? 'Yes, choose myself' : 'Confirm', h.confirm, { style: 'primary', disabled: picks.length !== p.count || lacks })]);
			// (a choice that goes straight to the hand-back: say so before it is made)
			if (!made && live && !w.info && !w.followUp && nextPage(w, 'pick') === 'done') rows.push(blank(), ...whole({ k: 'last', text: 'Confirm only when you are ready: it cannot be changed, and the phone goes back.' }, [line('Confirm only when you are ready: it cannot', 'gold'), line('be changed, and the phone goes back.', 'dim')]));
			if (p.optional && !p.characters && !made && !h.recall && h.pass) rows.push(blank(), ...cardButtons([btn('No one tonight', h.pass, { style: 'quiet' })]));
			rows.push(endPanel(), blank(), ...foot);
			break;
		}
		case 'wait':
			rows.push(blank(), heading('Chosen'), ...big(...picks.map(h.name)), blank(), ...para('The Storyteller will answer in a moment. Keep the phone to yourself.', 'dim'), endPanel(),
				...(back.length ? [blank(), ...footPair(back)] : []));
			break;
		case 'info':
			rows.push(blank(), ...sectionRows(w.info ?? [], w.role), endPanel(), ...onward('info'));
			break;
		case 'twin':
			// The Evil Twin and the good twin, each shown the other.
			rows.push(blank(), ...para('You and this player are twins: you know each other.', 'dim'), blank(), ...sectionRows(w.twin ?? [], w.role), endPanel(), ...onward('twin'));
			break;
		case 'grimoire': {
			const g = w.grimoire!;
			rows.push(blank(), heading('The Grimoire'));
			const seen: Row[] = [line(pad('Player', 9) + pad('Character', 13) + 'Flag', 'dim')];
			for (const l of g.lines) {
				seen.push(row(txt(' '.repeat(IND) + pad(l.name, 9)), txt(pad(l.character, 13), l.evil ? 'evil' : 'good'), txt(l.flags.join('').slice(0, 3), 'gold')));
				for (const n of l.notes) seen.push(line('  ' + n, 'dim'));
			}
			rows.push(...whole({ k: 'table', head: ['Player', 'Character', 'Flags'], rows: g.lines.map((l) => ({ cells: [{ t: l.name }, { t: l.character, tone: l.evil ? 'evil' : 'good' }, { t: l.flags.join(' '), tone: 'gold' }], notes: l.notes })) }, seen));
			// (the bluffs, if the game has them: a small game has none)
			if (g.bluffs.length) rows.push(blank(), heading('Not in play'), ...note('The Demon’s bluffs'), ...big(...g.bluffs));
			rows.push(endPanel(), blank(), ...onward('grimoire'));
			break;
		}
		case 'done':
			rows.push(blank(), heading('Done'),
				...para(h.ending === 'hand-back' ? 'Hand the phone back to the Storyteller, and close your eyes.' : 'That is all for now. Put your phone down and close your eyes.', 'dim'),
				endPanel(), blank(), blank(),
				...footPair([...back, btn(h.ending === 'hand-back' ? 'Storyteller: continue' : 'Done', h.finish, { style: h.ending === 'hand-back' ? 'quiet' : 'primary' })]));
			break;
	}
	return rows;
}
