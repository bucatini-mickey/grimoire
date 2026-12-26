/**
 * ascii.ts - the screen layer, drawn as cells on a pseudo-terminal (term/pterm.ts).
 *
 * A screen is a list of rows; a row is a list of segments (text or button), or a
 * `block` that draws itself into cells. `paint` lays the rows out as lines,
 * splits them into pages that fit the viewport (the page never scrolls), and
 * draws the page with a `[< Back]` / `[Next >]` bar when there is more than one.
 * Buttons are ASCII boxes three rows tall, so a thumb can hit them.
 *
 * Nothing here knows about the game.
 */

import { wireKeys } from './keys.ts';
import { wireTaps } from './onetap.ts';
import { CLOCK_INKS, CLOCK_SIDE, clockPixels } from './clock.ts';
import { GROUNDS, glowTone } from './backdrop.ts';
import type { Ground } from './backdrop.ts';
import { ringStart } from './pov.ts';
import { STONE } from './emblem.ts';
import { texturaGlyph } from './textura.ts';
import { bookKey, themeOfKey } from './theme.ts';
import { letter } from './typeface.ts';
import type { Theme } from './theme.ts';
import { SIGHT } from '../town/map.ts';
import { CLEAR, Term, expand, shade } from '../term/pterm.ts';
import type { Grid, Palette, Rect } from '../term/pterm.ts';

export const COLS = 52;
/** The width inside a panel's frame: a border and a space each side. */
export const INNER = COLS - 4;

export type Tone = 'plain' | 'rubric' | 'gold' | 'evil' | 'good' | 'dim' | 'title' | 'poison' | 'drunk';

export interface Text {
	t: string;
	tone?: Tone;
	/** Kept for the callers that mark art or headings; both draw in the one terminal font. */
	face?: 'art' | 'heading';
	/** Text filled in as it is drawn (the clocks): `timer` names the clock. */
	data?: Record<string, string>;
}

export interface Button {
	label: string;
	act: () => void;
	/** primary = the main thing to do now; on = toggled/selected; danger = irreversible-ish. */
	/** 'on' chosen (gold); 'target' chosen as the one acted on (red); 'split' both at once (themselves). */
	style?: 'primary' | 'on' | 'danger' | 'quiet' | 'target' | 'split';
	disabled?: boolean;
	/** The symbol before the label, where the usual one (see faceOf) will not do. */
	icon?: string;
	/** Exact width in columns (label is padded/cut to fit). Used inside art. */
	width?: number;
	aria?: string;
	/** The character it stands for: a page of real controls (page.ts) shows their portrait. */
	pic?: string;
	/** On a list of answers: this one is true. */
	truth?: boolean;
}

export type Seg = Text | Button;

/** Where a block draws, and how to put buttons on it. */
export interface Ctx {
	g: Grid;
	x: number;
	y: number;
	w: number;
	ink: (t: Tone | undefined) => number;
	hit: (r: Rect, fn: (x: number, y: number) => void) => void;
}

export interface Block {
	h: number;
	draw: (c: Ctx) => void;
}

/** What a row is, for a page of real controls (page.ts), where the row itself says only how it is painted. */
export type Plain =
	| { k: 'none' }
	| { k: 'para'; text: string; tone?: Tone }
	| { k: 'buttons'; buttons: Button[]; names?: boolean; answers?: boolean }
	| { k: 'list'; text: string; tone?: Tone; buttons: Button[]; /** A picture before it, drawn 96 pixels square. */ draw?: (g: CanvasRenderingContext2D) => void }
	| { k: 'tabs'; tabs: Tab[] }
	| { k: 'nav'; label: string; act: () => void; right?: Button }
	| { k: 'entry'; label: string; sub: string; act: () => void; style?: Button['style']; /** A switch, and which way it stands: no page behind it. */ on?: boolean; /** Its badge, a letter to a tone of the stone (emblem.ts). */ art?: string[] }
	| { k: 'ticks'; items: { label: string; on: boolean; tone?: Tone; /** Whose portrait goes with it. */ pic?: string; act: () => void }[] }
	/** The book's own name at the head of a leaf, and the words under it. */
	| { k: 'book'; lines: string[] }
	/** What has happened lately, small, the newest last. */
	| { k: 'past'; lines: string[] }
	/** A way into a part of the book: a painted initial, its name, a line on what it holds. */
	| { k: 'door'; label: string; sub: string; act: () => void; colour: 'red' | 'blue'; style?: Button['style'] }
	/** A room's code, large enough to be read across a table. */
	| { k: 'code'; text: string }
	/** A character's portrait, large, or a script's badge, with its name. */
	| { k: 'portrait'; id: string; ground: Ground }
	| { k: 'badge'; art: string[]; name: string }
	/** Colours to choose between. */
	| { k: 'chips'; items: { hex: string; on: boolean; act: () => void }[] }
	| { k: 'field'; id: string; label: string; value: string; set: (v: string) => void; max: number; placeholder: string; live?: (v: string) => void }
	| { k: 'answer'; lean: string; tone: Tone; truthful: boolean; text: string; why: string; on: boolean; act: () => void }
	| { k: 'steps'; steps: ('done' | 'now' | 'later')[] }
	| { k: 'hands'; hands: { name: string; mark: 'up' | 'down' | 'now' | 'none' | 'later' }[] }
	/** What is read out to the table. */
	| { k: 'told'; items: { title: string; big: string[]; lines: string[] }[] }
	/** Pictures drawn on the spot, `scale` screen pixels to one of theirs; those with an act are chosen between. */
	| { k: 'pictures'; items: { w: number; h: number; scale: number; draw: (g: CanvasRenderingContext2D) => void; label: string; /** Words under it. */ cap?: string; on?: boolean; act?: () => void }[] }
	/** Things chosen by stepping back and forth through a list. */
	| { k: 'choose'; items: { label: string; value: string; step: (d: number) => void }[] }
	| { k: 'circle'; seats: CircleSeat[]; middle: string[]; timer?: string; tap: (id: number) => void };

/** One player on a circle of real controls. */
export interface CircleSeat {
	id: number;
	name: string;
	pic?: string;
	role: string;
	tone: Tone;
	notes: string[];
	says?: string;
	dead: boolean;
	mark?: string;
	look?: 'on' | 'now' | 'off' | 'target';
}

export interface Row {
	/** What it is, for a page of real controls. */
	plain?: Plain;
	/** Part of what is opened over the page (a tapped seat), there. */
	over?: boolean;
	segs: Seg[];
	cls?: string;
	/** Set on a rubric row: the title of the panel it opens (see paneled). */
	title?: string;
	/** A row that draws itself (the seating circle, a field, a picture). */
	block?: Block;
	/** Set on a pinned last row: its ways back and on, which a long screen puts on its page-turns. */
	foot?: { back?: Button; on?: Button };
	/** Set on the heading of a page itself (see mainRubric). */
	main?: boolean;
	/** A title's illuminated form: in the book, taken where the page has room (see enlarge). */
	larger?: Block;
	/** A page's own heading with no initial, double size on two lines: taken where the illuminated form will not go. */
	compact?: Block;
	/** A wider form of a space, taken where the page still has room once its titles are illuminated (see enlarge). */
	spare?: Block;
}

export const isButton = (s: Seg): s is Button => 'act' in s;

export const txt = (t: string, tone?: Tone, face?: Text['face']): Text => (face ? { t, tone, face } : { t, tone });
export const btn = (label: string, act: () => void, extra: Partial<Button> = {}): Button => ({ label, act, ...extra });
export const row = (...segs: (Seg | string)[]): Row => ({ segs: segs.map((s) => (typeof s === 'string' ? txt(s) : s)) });
export const blank = (): Row => row('');
/** A row, and what it is for a page of real controls. */
export const as = (plain: Plain, r: Row): Row => { r.plain = plain; return r; };
export const blockRow = (h: number, draw: Block['draw'], cls?: string): Row => ({ segs: [], cls, block: { h, draw } });

/** The symbols buttons carry, by what they do: the same one everywhere in the app (all CP437). */
const SYMBOLS: [RegExp, string][] = [
	[/^Back\b/, '◄'], [/^Close$/, 'x'], [/^Home$/, '⌂'], [/^(Confirm|Done|Accept)\b/, '√'], [/^(Not now|Cancel|Withdraw)$/, 'x'], [/^Skip$/, '»'],
	[/^(Grimoire|Open the grimoire)$/, '§'], [/^Wake /, '☼'], [/^(Talk|Unmute)$/, '♪'], [/^(Mute|Listen only)$/, '♫'], [/^Stop listening$/, '■'],
	[/^Lock$/, '■'], [/^Unlock$/, '□'], [/^My seat$/, 'π'], [/^Leave$/, '◄'], [/^(Visit|Join)$/, '→'], [/^Ask$/, '?'], [/^Hand up$/, '↑'],
	[/^No hand$/, '↓'], [/^People$/, '☺'], [/^My game$/, '♣'], [/^Storyteller tools$/, '♠'], [/^(My face|Faces)$/, '☻']
];

/** A button's lines as written on it: its symbol before the first, an arrow after a way onward. */
export function faceOf(b: Button): string[] {
	const lines = b.label.split('\n');
	const words = lines[0].replace(/^[‹<]\s*/, '').replace(/\s*>$/, '');
	const bare = words.replace(/\s*›$/, '');
	const back = words !== lines[0] && /^[‹<]/.test(lines[0]);
	// (an arrow after a way onward: "Next", or a label that ends pointing on)
	if (/^Next\b/.test(bare) || bare !== words) lines[0] = bare + ' ►';
	else {
		const sym = b.icon ?? (bare === 'Close' ? 'x' : back ? '◄' : SYMBOLS.find(([re]) => re.test(bare))?.[1]);
		lines[0] = sym ? sym + ' ' + bare : lines[0];
	}
	return lines;
}

/** The narrowest a button is made: wide enough for a thumb. */
const MIN_BUTTON = 7;

/** The width a segment takes on the grid. A button is a plate: its face and a space each side. */
export function segWidth(s: Seg): number {
	if (!isButton(s)) return [...s.t].length;
	if (s.width !== undefined) return s.width;
	// (as much plate each side, so the words sit in the middle)
	const n = Math.max(...faceOf(s).map((l) => [...l].length));
	return n + 2 * Math.ceil((Math.max(MIN_BUTTON, n + 2) - n) / 2);
}

/** How tall a button is: three lines, and one more for each further line of a label that wraps. */
export const buttonH = (b: Button): number => 2 + b.label.split('\n').length;

/** Names longer than this, and made of more than one word, are set on two lines. */
export const WRAP_NAME_AT = 10;

/**
 * A character's name as the lines it is set on: one for a short name or a single word, otherwise
 * two, broken at the space that leaves the lines most even (the first the longer on a tie), so a
 * button or heading takes less width. The name itself is never changed.
 */
export function nameLines(name: string): string[] {
	const words = name.split(' ');
	if (words.length < 2 || [...name].length <= WRAP_NAME_AT) return [name];
	let best = [name], widest = Infinity;
	for (let i = 1; i < words.length; i++) {
		const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
		const w = Math.max([...a].length, [...b].length);
		if (w < widest) { widest = w; best = [a, b]; }
	}
	return best;
}

/** The slots of the standard taskbar, in the order they are always drawn, left to right. */
export const TASKBAR_SLOTS = ['menu', 'voice', 'action', 'people', 'more'] as const;
export type TaskbarSlot = (typeof TASKBAR_SLOTS)[number];
export type TaskbarSlots = Partial<Record<Exclude<TaskbarSlot, 'more'>, Button>>;

/**
 * The standard taskbar (the village's bottom row), the same on every screen: Menu first and always on the bar,
 * then voice, the one action of the moment, People, and More. A slot with nothing to offer is left out; the others
 * keep their order. If the row is too narrow, People, then the action, then voice give way to More (Menu and More never do).
 * `rest` is whatever else could be offered; it waits behind More, which is drawn only when it has something to hold.
 */
export function taskbar(slots: TaskbarSlots, rest: Button[], cols: number, more: Button): { bar: Button[]; more: Button[] } {
	const width = (bs: Button[]) => bs.reduce((k, b) => k + segWidth(b), 0);
	const order = ['menu', 'voice', 'action', 'people'] as const;
	const menu = slots.menu ? { ...slots.menu, style: slots.menu.style === 'on' ? ('on' as const) : ('primary' as const) } : undefined;
	const dropped = new Set<string>();
	const spill = () => order.filter((k) => dropped.has(k)).map((k) => slots[k]!);
	const full = () => [...spill(), ...rest];
	const build = () => {
		const bar = order.filter((k) => !dropped.has(k)).map((k) => (k === 'menu' ? menu : slots[k])).filter((b): b is Button => !!b);
		return full().length ? [...bar, more] : bar;
	};
	for (const k of ['people', 'action', 'voice'] as const) {
		if (width(build()) <= cols) break;
		if (slots[k]) dropped.add(k);
	}
	return { bar: build(), more: full() };
}

export function center(text: string, width = COLS): string {
	const len = [...text].length;
	if (len >= width) return text;
	const left = Math.floor((width - len) / 2);
	return ' '.repeat(left) + text;
}

export function pad(text: string, width: number): string {
	const chars = [...text];
	if (chars.length >= width) return chars.slice(0, width).join('');
	return text + ' '.repeat(width - chars.length);
}

/** Break prose into lines no wider than `width`. */
export function wrap(text: string, width = INNER): string[] {
	const out: string[] = [];
	for (const para of text.split('\n')) {
		let line = '';
		for (let word of para.split(/\s+/).filter(Boolean)) {
			// (a word longer than the line, a link, is cut to fit: it must not run off the screen)
			while (word.length > width) {
				if (line) { out.push(line); line = ''; }
				out.push(word.slice(0, width));
				word = word.slice(width);
			}
			if (!line) line = word;
			else if (line.length + 1 + word.length <= width) line += ' ' + word;
			else {
				out.push(line);
				line = word;
			}
		}
		out.push(line);
	}
	return out;
}

/** A run of buttons, wrapped onto as many rows as needed. */
export function buttonRows(buttons: Button[], width = INNER, gap = 1): Row[] {
	const rows: Row[] = [];
	let cur: Seg[] = [];
	let used = 0;
	for (const b of buttons) {
		const w = segWidth(b);
		if (cur.length && used + gap + w > width) {
			rows.push({ segs: cur });
			cur = [];
			used = 0;
		}
		if (cur.length && gap) {
			cur.push(txt(' '.repeat(gap)));
			used += gap;
		}
		cur.push(b);
		used += w;
	}
	if (cur.length) rows.push({ segs: cur });
	// (the first of its lines stands for the whole run)
	rows.forEach((r, i) => { r.plain = i ? { k: 'none' } : { k: 'buttons', buttons }; });
	return rows;
}

// ---- frames ----------------------------------------------------------------

/** A ruled heading in the manner of a manuscript rubric:  --§ Title §-- */
export function rubric(title: string, width = COLS): Row {
	const inner = ` ${title} `;
	const len = [...inner].length + 2;
	const left = Math.max(1, Math.floor((width - len) / 2));
	const right = Math.max(1, width - len - left);
	return { ...row(txt('─'.repeat(left) + '§', 'dim'), txt(inner, 'rubric'), txt('§' + '─'.repeat(right), 'dim')), title };
}

/** The heading of a page itself: where the page is illuminated, lettered larger than anything under it. */
export const mainRubric = (title: string): Row => ({ ...rubric(title), main: true });

/** The top of a frame: `+-= Title =---+`, drawn by paint (class frame-top). */
export function frameTop(title: string, width = COLS, main = false): Row[] {
	// (illuminated, it starts where the writing under it does, two columns in; a page's own heading is a small
	// calligraphic one, with no square or banner about it)
	const larger = (main ? titleForm(title, width) : undefined) ?? headingForm(title, 2, width);
	const compact = main ? titleForm(title, width, true) : undefined;
	return [{ segs: [txt(title)], cls: 'frame-top', larger, compact }];
}

/** The foot of a frame. */
export function frameBottom(width = COLS): Row {
	void width;
	return { segs: [], cls: 'frame-bot' };
}

/** Ends the current panel early (see paneled). */
export const endPanel = (): Row => ({ segs: [], cls: 'end-panel' });

const isBlank = (r: Row) => !r.block && r.segs.every((g) => !isButton(g) && !g.t.trim());

/**
 * Turn a flat screen into boxed sections. Each rubric row opens a panel
 * titled with it; the rows after it go inside the frame until the next
 * rubric, an endPanel(), a block row marked 'wide' or a full-width ('wide') row.
 * Side rules are drawn by paint down every line of a frame-mid row.
 */
export function paneled(rows: Row[], width = COLS): Row[] {
	const out: Row[] = [];
	const inner = width - 4;
	let body: Row[] | null = null;
	let title = '';
	let opener: Row | null = null;
	const close = () => {
		if (!body) return;
		while (body.length && isBlank(body[body.length - 1])) body.pop();
		if (!body.length) {
			// A heading with nothing under it: in the book, a heading like any other.
			out.push(isBook() ? frameTop(title, width, opener!.main)[0] : opener!);
			body = null;
			return;
		}
		out.push(...frameTop(title, width, opener?.main));
		for (const r of body) {
			const used = r.segs.reduce((a, g) => a + segWidth(g), 0);
			out.push({ ...r, segs: [txt('  '), ...r.segs, txt(' '.repeat(Math.max(0, inner - used))), txt('  ')], cls: ['frame-mid', r.cls ?? ''].join(' ').trim() });
		}
		out.push(frameBottom(width));
		body = null;
	};
	for (const r of rows) {
		if (r.title !== undefined) {
			close();
			body = [];
			title = r.title;
			opener = r;
		} else if (r.cls === 'end-panel') {
			close();
		} else if (body && (r.cls?.includes('wide') || r.cls === 'foot' || r.cls === 'frame-top' || r.cls === 'frame-bot')) {
			close();
			out.push(r);
		} else if (body) {
			if (body.length || !isBlank(r)) body.push(r);
		} else {
			out.push(r);
		}
	}
	close();
	return out;
}

export function rule(width = COLS): Row {
	return row(txt(center('-=§=-', width), 'dim'));
}

// ---- canvas: free placement of text and buttons ---------------------------

interface Placed {
	x: number;
	y: number;
	seg: Seg;
}

/** A fixed grid you can stamp text and buttons onto anywhere. Later stamps win. */
export class Canvas {
	width: number;
	height: number;
	private items: Placed[] = [];

	constructor(width: number, height: number) {
		this.width = width;
		this.height = height;
	}

	put(x: number, y: number, seg: Seg | string) {
		this.items.push({ x: Math.round(x), y: Math.round(y), seg: typeof seg === 'string' ? txt(seg) : seg });
	}

	/** One block row: text stamped at its place, buttons as boxes at theirs (a button spans three lines). */
	rows(): Row[] {
		const items = this.items;
		return [blockRow(this.height, (c) => {
			for (const p of items) {
				if (isButton(p.seg)) drawButton(c, c.x + p.x, c.y + p.y, segWidth(p.seg), p.seg);
				else c.g.text(c.x + p.x, c.y + p.y, p.seg.t, c.ink(p.seg.tone));
			}
		})];
	}
}

// ---- cells ----------------------------------------------------------------

/**
 * Palettes: slot 0 page, 1 panel, 2 rule, 3 dim, 4 ink, 5 bright, 6 gold,
 * 7 amber, 8 rubric, 9 deep rubric, 10 green, 11 deep green, 12 lapis,
 * 13 deep lapis, 14 violet, 15 brown. Manuscript: ink and rubric on vellum;
 * the Victorian variant drowns it in greens and brass.
 */
export const PALETTES: Record<string, Palette> = {
	'manuscript-night': ['#15110f', '#241d1a', '#5a4c40', '#978872', '#e0d5bf', '#f4ebd6', '#c29d5e', '#bd7640', '#c43d30', '#7e2620', '#8f9c6c', '#3d4430', '#7f99b8', '#2d3d56', '#9c7aa2', '#5c4432'],
	// The home page is the book's cover: brown calf, blind-tooled, gilt lettering and brass.
	// The book's first page, opened: clean vellum, dark ink, red and brass.
	folio: ['#ece5d4', '#ddd4c0', '#a89b84', '#64594c', '#241c17', '#100b08', '#c49b44', '#cd5a30', '#9a2e24', '#74201a', '#5f6b42', '#e3bd98', '#3f6288', '#a58260', '#75527d', '#d6bf9c'],
	// (In the books, slots 7, 11, 13 and 15 are the colours of the hares in its margins: vermilion,
	// flesh, a hare's brown and fawn.)
	// The same leaf read by candlelight: the vellum in shadow, the ink pale, the gold and colours kept.
	'folio-night': ['#46382a', '#524232', '#7e6a50', '#c8b89c', '#f3e8d0', '#fff7e4', '#e8be60', '#f28058', '#ff8c72', '#a8392c', '#abbd84', '#dcb896', '#a6c3e2', '#b08c68', '#c4a2cc', '#dcc6a2'],
	cover: ['#341f14', '#452a1c', '#6c4630', '#b6936d', '#ecd9b2', '#fbedca', '#d4a64c', '#bd7439', '#c83f32', '#75201a', '#8f9c6c', '#45442d', '#7f99b8', '#2d3d56', '#9c7aa2', '#5c4432'],
	leather: ['#341f14', '#452a1c', '#6c4630', '#b6936d', '#ecd9b2', '#fbedca', '#d4a64c', '#bd7439', '#c83f32', '#75201a', '#8f9c6c', '#45442d', '#7f99b8', '#2d3d56', '#9c7aa2', '#5c4432'],
	'manuscript-day': ['#ece5d4', '#ddd4c0', '#a89b84', '#64594c', '#241c17', '#100b08', '#8f7035', '#a25a2e', '#9a2e24', '#74201a', '#5f6b42', '#bcc0a2', '#3f6288', '#c8d0da', '#75527d', '#b8a98f'],
	'victorian-night': ['#121b16', '#1b2821', '#4a6354', '#8ca394', '#dbe2cc', '#f4f3dc', '#d4ae52', '#c9832f', '#c85a42', '#7a3026', '#9cc577', '#37562f', '#7fabba', '#264b57', '#9c7ab2', '#54422a'],
	// Each script's own book (src/ui/theme.ts), by day and by candlelight, in the same slots as the folio:
	// 0 page, 1 panel, 2 rule, 3 dim, 4 ink, 5 strong, 6 gold, 7 vermilion, 8 rubric, 9 deep rubric,
	// 10 green, 11 flesh, 12 lapis, 13 a hare's brown, 14 violet, 15 fawn.
	// Laissez un Faire, Lovecraftian: sea-damp leaves, verdigris for rubric, tarnished brass.
	'folio-lovecraft': ['#dde0cf', '#cdd2bd', '#939a86', '#52594f', '#1b2421', '#0b1210', '#b59d3f', '#b55a3c', '#2f6a62', '#24504b', '#52734f', '#d6b891', '#33587a', '#917b5a', '#644f7a', '#c6b592'],
	'folio-lovecraft-night': ['#263a39', '#304746', '#52766e', '#a9c5b9', '#e2eedf', '#f5fcee', '#dcbe68', '#ea906a', '#8fe2c8', '#3a7c70', '#9abe8e', '#cfae8e', '#95bfde', '#b29870', '#bea4d4', '#dccaa6'],
	// Sects & Violets, clockwork London: soot-stained paper, blood for rubric, brass; gaslight at night.
	'folio-clockwork': ['#e6dccb', '#d7ccb4', '#9a8b74', '#5e5447', '#1f1a16', '#0c0907', '#c29a40', '#b84c30', '#8c2420', '#5a1814', '#566249', '#d8b892', '#3a5170', '#9a7a55', '#644c70', '#cdb48e'],
	'folio-clockwork-night': ['#3c372f', '#48433a', '#706758', '#c2b6a0', '#f0e6d1', '#fef5e1', '#eac266', '#f0845a', '#ff8a7c', '#a0362d', '#acbe8a', '#dcba98', '#a9c1d9', '#b8946a', '#c0a6cc', '#e2caa6'],
	// Bad Moon Rising, a grim German fairy tale: birch-white leaves, pine green, blood red; the dark wood at night.
	'folio-grimm': ['#e8e6dc', '#d9d7ca', '#969a8a', '#5a5d55', '#1a1d1a', '#0a0c0a', '#b8953f', '#bc4a32', '#962020', '#641616', '#44653f', '#e0bf9e', '#3f5a78', '#947450', '#644d72', '#d1bd97'],
	'folio-grimm-night': ['#2f3e35', '#3a4b41', '#5e7064', '#b2bfb0', '#eaeee1', '#fbfdf4', '#deb862', '#f08866', '#ff8e7e', '#a0362d', '#9aca86', '#dcba98', '#abc5e4', '#b8946a', '#bca2ce', '#e2caa6'],
	// The village's own inks, one set per theme, chosen for what a town is made of (grass and pine, stone,
	// water, wood, brick, flame and gaslight, snow) so it is drawn true and moody rather than tinted by the
	// book's. The same slots stay dark (0-1), light (4-5), gold (6), red (8) and tan (15), for the
	// parchment labels laid over the map.
	'map-medieval': ['#101213', '#232729', '#55595a', '#9d9a91', '#e2dccd', '#fbf5e8', '#e3ae4a', '#cf7430', '#b8412f', '#7a5434', '#5a8a3e', '#34562b', '#5a8bbc', '#304768', '#8a66ae', '#b4925f'],
	'map-lovecraft': ['#0c1011', '#1b2427', '#47585a', '#8a9896', '#d3dad0', '#f3f7ee', '#e0c878', '#c4743f', '#a8403a', '#66503a', '#54794f', '#2b4a34', '#4a8799', '#23455a', '#7864a0', '#96865f'],
	'map-grimm': ['#0e1013', '#1e242a', '#505b64', '#9aa5ad', '#d8dfe5', '#f8fbfc', '#e8b250', '#cc6230', '#aa2c30', '#66503a', '#46763f', '#24442c', '#6491bc', '#314869', '#7c64a0', '#a8926f'],
	'map-clockwork': ['#0f0f0e', '#232220', '#524f48', '#968f84', '#d8cfbc', '#f8f0de', '#deda90', '#cf8440', '#a63429', '#664634', '#62764f', '#30402d', '#5476a0', '#2c3d56', '#78668a', '#b0864f'],
	'victorian-day': ['#ebe5ca', '#dcd6b8', '#9aa58c', '#545e4d', '#1e2a22', '#0c150f', '#99761f', '#aa6424', '#9e3327', '#761f18', '#46662c', '#b4c29a', '#2f6573', '#bdd2d2', '#6a4486', '#b3a37a']
};

/**
 * An important word (a main action, a tab's title): laid on a band of the book's pale gold (its fawn
 * ink), the word in the darkest ink, its first letter (or its numeral, "III.") in the deep red, bold.
 * Light enough to sit with the page rather than against it; dark on light, so it reads at a distance.
 */
export const HL = { bg: 15, get fg() { return paletteKey().endsWith('-night') ? 0 : 5; }, get cap() { return paletteKey().endsWith('-night') ? 9 : 8; } };
/** Write a word highlighted (HL) at (x, y); returns the x after it. */
export function highlight(g: Grid, x: number, y: number, text: string): number {
	const chars = [...text];
	const lead = text.match(/^[IVXLC]+(?=\.)/)?.[0].length ?? (/\p{L}/u.test(chars[0] ?? '') ? 1 : 0);
	chars.forEach((ch, i) => { g.set(x + i, y, ch, i < lead ? HL.cap : HL.fg, HL.bg); if (i < lead) g.bold(x + i, y); });
	return x + chars.length;
}

const TONE: Record<Tone, number> = { plain: 4, rubric: 8, gold: 6, evil: 8, good: 12, dim: 3, title: 5, poison: 10, drunk: 14 };

let term: Term | null = null;
/**
 * The second grid, of finer cells, laid over the first. On a phone held upright the town's map takes big cells
 * (PHONE_MAP_TILES across) and its bars, lines and notices are written on this one, so they stay small.
 * Cleared (see-through, no buttons) whenever it is not in use; a tap on it that hits nothing goes to the map.
 */
let overlay: Term | null = null;
/** The overlay is in use this frame. */
let split = false;
/** How many columns the overlay's finer cells make across a phone (the book's pages use COLS, 52). */
export const PHONE_UI_COLS = 44;
/** The columns the village's bars are written in: the overlay's when it is in use. */
export const barCols = () => (split && overlay ? overlay.cols : term?.cols ?? 44);
interface Layer { rows: Row[]; width: number; page: number; sig: string; shown?: Row[] }
const layers = new Map<unknown, Layer>();
/** Latest on top: the card layer (set by the caller) covers the app layer. */
const order: unknown[] = [];
let dynamic: (d: Record<string, string>) => string | null = () => null;
let paletteKey: () => string = () => 'manuscript-night';
/** Anything drawn after the page layers (the village, set by main). */
/**
 * Each player's colour, by their place round the circle, the same on the map, the circle and the grimoire:
 * [ink, ground]. The first seven are bright inks on the ground; the rest dark letters on a plate of colour.
 */
const PERSON: [number, number][] = [[8, 0], [12, 0], [10, 0], [14, 0], [6, 0], [7, 0], [5, 0], [0, 8], [0, 12], [0, 10], [0, 14], [0, 7], [0, 5], [0, 4], [4, 0]];
export const personInk = (k: number): [number, number] => PERSON[((k % PERSON.length) + PERSON.length) % PERSON.length];
/** The faint backing of a player's letter: a plate's own ground, or for a letter in a bright ink that ink's darkest shade, so it stands out of busy ground. */
export const letterPlate = (fg: number, bg: number): number => bg || shade(fg, 0);
/** A player's colour as one ink (the plate's, for those drawn on a plate). */
export const seatInk = (k: number) => { const [f, b] = personInk(k); return b || f; };
let townBig = () => true;
/** Whether the town wants its big cells now (the village's council room does not). */
export const setTownBig = (f: () => boolean) => { townBig = f; };
let townSlides = () => false;
/** Whether the town slides under those who walk it, and so needs a square to spare off every edge of the screen. */
export const setTownSlides = (f: () => boolean) => { townSlides = f; };
let hoverFn: ((cell: { x: number; y: number } | null) => void) | null = null;
/** Where the mouse is over the grid (the village shows a name there). */
export const setHover = (f: typeof hoverFn) => { hoverFn = f; };
/** The village, drawn under the pages; `ui` is the overlay's grid when the map and its bars are split. */
let extra: ((g: Grid, ui?: Grid) => boolean) | null = null;

/** A leaf of the book (by day, or by candlelight at night): written on, not boxed. Over the town map
 * the pages are sheets laid on the dark streets instead, boxed as they always were. */
export const isBook = () => paletteKey().startsWith('folio') && !(extra && extraShown());
/** The town map of a game kept in the book is showing: what lies on it is parchment. */
export const onMap = () => paletteKey().startsWith('folio') && !!extra && extraShown();
export const setDynamic = (f: typeof dynamic) => { dynamic = f; };
export const setPalette = (f: () => string) => { paletteKey = f; };
export const setExtra = (f: typeof extra, shown: () => boolean = () => true) => { extra = f; extraShown = shown; };
let extraShown: () => boolean = () => false;
export const redraw = () => term?.draw();

let parsed: { pal: Palette; rgb: number[][]; memo: Int16Array } | null = null;
/**
 * The palette entry nearest to an [r, g, b] colour (0-255), for drawing the town in the page's inks:
 * the 16 inks and their shade steps, so a light fading out stays its own hue. Memoised at 6 bits a channel.
 */
/** The book's own inks and their shades: the first entries of every palette. */
const INKS = 80;

/** Every tone a portrait can stand on (backdrop.ts). */
const GROUND_ALL: number[][] = Object.values(GROUNDS).flat();

/**
 * The pictures' own colours (the margin figures, art/margin-*.png, and the portraits): every colour they are drawn in,
 * kept as the artist chose it rather than taken to the nearest of the book's inks, which turned blues
 * grey and browns green. Each page's palette carries them after its own inks, as the page would paint
 * them (paintedOn): laid on the vellum by day, by candlelight at night, a breath of the book's look.
 */
const ART_HEX: string[] = (() => {
	const seen = new Set<string>();
	const M = typeof __MARGINS__ !== 'undefined' && __MARGINS__ ? Object.values(__MARGINS__) : [];
	for (const m of M) for (const r of m.px) for (const c of r) if (c) seen.add(c.toLowerCase());
	// (and the portraits' and the ornaments')
	for (const P of [typeof __PORTRAITS__ !== 'undefined' ? __PORTRAITS__ : null, typeof __ORNAMENTS__ !== 'undefined' ? __ORNAMENTS__ : null]) {
		if (P) for (const f of Object.values(P.figures)) for (const r of f) for (const ch of r) if (P.ink[ch]) seen.add(P.ink[ch].toLowerCase());
	}
	// (a cell's colours are keyed fg * 256 + bg in pterm: the palette stays under 256 entries)
	// (after them come the paper's twelve tones, the initials' twelve, the stone's five and the portraits' grounds)
	return [...seen].slice(0, 256 - INKS - 29 - GROUND_ALL.length);
})();
const ART_AT = new Map(ART_HEX.map((h, i) => [h, INKS + i]));

/**
 * The tones of a leaf's skin, each so far from the page's own ink by day and by candlelight: close enough
 * to one another to read as one sheet, mottled. They follow the pictures' colours in a book's palette.
 */
const PAPER: Record<'light' | 'pale' | 'base' | 'soft' | 'shade' | 'warm' | 'deep' | 'fox' | 'edge' | 'worn' | 'glow' | 'rim', [number[], number[]]> = {
	light: [[4, 4, 4], [4, 3, 2]], pale: [[2, 2, 2], [2, 2, 1]], base: [[0, 0, 0], [0, 0, 0]], soft: [[-2, -3, -4], [-2, -1, -1]],
	shade: [[-4, -6, -8], [-3, -3, -2]], warm: [[0, -3, -8], [3, 1, -1]], deep: [[-4, -9, -17], [6, 2, 0]],
	fox: [[-24, -36, -48], [15, 8, 2]], edge: [[-15, -22, -31], [-8, -7, -6]], worn: [[-28, -37, -50], [-13, -12, -10]],
	// (by candlelight only: the faintest light round a painted figure, and the tone its darkest edge is drawn in)
	glow: [[0, 0, 0], [9, 7, 5]], rim: [[0, 0, 0], [46, 38, 28]]
};
type Tint = keyof typeof PAPER;
const PAPER_AT = INKS + ART_HEX.length;
const paperAt = (t: Tint) => PAPER_AT + Object.keys(PAPER).indexOf(t);

/**
 * The pigments of a painted initial's ground, laid unevenly as a brush would: for each colour its deep,
 * its body and its bright, a warmer and a cooler turn of it, and the paler line it is ruled with.
 */
const PIGMENT = {
	red: [[100, 18, 24], [132, 30, 28], [166, 44, 30], [164, 72, 24], [114, 22, 68], [190, 80, 58]],
	blue: [[22, 30, 78], [36, 54, 112], [52, 84, 150], [70, 42, 116], [20, 82, 112], [86, 120, 178]]
};
const PIGMENT_AT = PAPER_AT + Object.keys(PAPER).length;
const pigmentAt = (colour: keyof typeof PIGMENT, k: number) => PIGMENT_AT + (colour === 'red' ? 0 : PIGMENT.red.length) + k;
/** The grey stone of the script menus' tiles (emblem.ts), after the pigments in a book's palette. */
const STONE_AT = PIGMENT_AT + PIGMENT.red.length + PIGMENT.blue.length;

/** The tones of the portraits' grounds (backdrop.ts), after the stone in a book's palette, ground by ground. */
const GROUND_AT = STONE_AT + Object.keys(STONE).length;
const groundAt = (ground: Ground, k: number) => GROUND_AT + GROUND_ALL.indexOf(GROUNDS[ground][k]);

/**
 * A picture's colour as the page paints it: a little less bright than a screen's (pigment, not light),
 * warmed by the vellum by day; by candlelight dimmer and warmer, the darkest lines lifted so they show
 * on the dark leaf; and a breath of each look's air (the grimm wood's chill, the clockwork's soot, the
 * sea's green). Hues are kept: a blue stays blue.
 */
export function paintedOn(rgb: number[], theme: string, night: boolean): number[] {
	const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
	let c = rgb.map((v) => v + (lum - v) * 0.14);
	const AIR: Record<string, number[]> = { grimm: [150, 162, 154], clockwork: [160, 132, 96], lovecraft: [118, 150, 136] };
	if (AIR[theme]) c = c.map((v, k) => v + (AIR[theme][k] - v) * 0.08);
	if (night) {
		c = [c[0] * 0.98, c[1] * 0.94, c[2] * 0.89];
		if (lum < 60) c = c.map((v, k) => v + ([92, 76, 58][k] - v) * (1 - lum / 60) * 0.7);
	} else c = [c[0] * 0.97, c[1] * 0.95, c[2] * 0.9];
	return c.map((v) => Math.max(0, Math.min(255, Math.round(v))));
}
const hex2 = (c: number[]) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const withArt = new Map<string, Palette>();
/** A book page's palette: its inks and their shades, then the pictures' colours as that page paints them. */
function bookPalette(key: string): Palette {
	if (!withArt.has(key)) {
		const night = key.endsWith('-night'), theme = themeOfKey(key);
		const inks = expand(PALETTES[key]);
		const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
		// (the skin's own tone: by day the ink nearest the vellum, by candlelight the page's own)
		const vellum = [230, 219, 196];
		const far = (h: string) => rgb(h).reduce((k, v, i) => k + [2, 4, 3][i] * (v - vellum[i]) ** 2, 0);
		const skin = rgb(night ? inks[0] : inks.slice(0, INKS).reduce((a, b) => (far(b) < far(a) ? b : a)));
		const paper = Object.values(PAPER).map((d) => hex2(skin.map((v, i) => Math.max(0, Math.min(255, v + d[night ? 1 : 0][i])))));
		const pigment = [...PIGMENT.red, ...PIGMENT.blue].map((c) => hex2(paintedOn(c, theme, night)));
		// (stone stays grey under any book's air; by candlelight it only dims)
		const stone = Object.values(STONE).map((c) => hex2(night ? c.map((v) => Math.round(v * 0.86)) : c));
		withArt.set(key, [...inks, ...ART_HEX.map((h) => hex2(paintedOn(rgb(h), theme, night))), ...paper, ...pigment, ...stone, ...GROUND_ALL.map((c) => hex2(paintedOn(c, theme, night)))]);
	}
	return withArt.get(key)!;
}
/**
 * The town's own colours (src/town/grade.ts fits them to the town and the hour): after the look's 16 inks
 * and their shades (which the labels, bars and people keep), at palette index MAP_AT on. Up to MAP_ROOM.
 */
export const MAP_AT = INKS, MAP_ROOM = 256 - INKS - 4;
let mapColours: string[] = [];
let mapCached: { key: string; cols: string[]; pal: Palette } | null = null;
export const setMapColours = (cols: string[]) => { mapColours = cols.slice(0, MAP_ROOM); };
function mapPalette(key: string): Palette {
	if (!mapCached || mapCached.key !== key || mapCached.cols !== mapColours) mapCached = { key, cols: mapColours, pal: [...expand(PALETTES[key]), ...mapColours] };
	return mapCached.pal;
}
/** The palette entry of a picture's colour on a book's page (its own, else the nearest ink). */
const artInk = (hex: string) => ART_AT.get(hex.toLowerCase()) ?? quant([1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)));

export function quant(c: number[]): number {
	const pal = term?.palette ?? PALETTES['manuscript-night'];
	if (!parsed || parsed.pal !== pal) parsed = { pal, rgb: pal.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]), memo: new Int16Array(1 << 18).fill(-1) };
	const r = Math.max(0, Math.min(255, c[0])) >> 2, g = Math.max(0, Math.min(255, c[1])) >> 2, b = Math.max(0, Math.min(255, c[2])) >> 2;
	const key = (r << 12) | (g << 6) | b;
	const hit = parsed.memo[key];
	if (hit >= 0) return hit;
	const [cr, cg, cb] = [r * 4 + 2, g * 4 + 2, b * 4 + 2];
	let best = 0, bd = Infinity;
	parsed.rgb.slice(0, INKS).forEach((p, i) => {
		const d = 2 * (p[0] - cr) ** 2 + 4 * (p[1] - cg) ** 2 + 3 * (p[2] - cb) ** 2;
		if (d < bd) { bd = d; best = i; }
	});
	parsed.memo[key] = best;
	return best;
}
export { shade };
export const theTerm = () => term;
/** The finer grid laid over the town on a phone held upright (null until first wanted). */
export const theOverlay = () => overlay;
/** Whether a painted page lies over the town. */
export const pageUp = () => order.some((k) => !!layers.get(k)?.rows.length);

const lineH = (r: Row) => (r.cls === 'leaf-break' ? 0 : r.block ? r.block.h : r.segs.some(isButton) ? Math.max(...r.segs.filter(isButton).map(buttonH)) : 1);

/**
 * Where the right-hand leaf begins when the book lies open on a wide screen (what comes before is the
 * left leaf). On one leaf alone (a phone) it is nothing.
 */
export const leafBreak = (): Row => ({ segs: [], cls: 'leaf-break' });
/** Whether pages are shown as the open book's two leaves (so a page can be laid out for both). */
export const twoLeaves = () => isBook() && wideScreen() && (term?.cols ?? 0) >= 2 * (COLS + 12);

/** A button's inks by its style: the words and the plate (-1: none, the page shows). */
function buttonInks(st: NonNullable<Button['style']> | 'off' | 'normal'): [number, number] {
	const pick = (t: Record<string, [number, number]>) => t[st === 'split' ? 'on' : st] ?? t.normal;
	if (isBook()) {
		const night = paletteKey().endsWith('-night');
		const q = (r: number, g: number, b: number) => quant([r, g, b]);
		const red = q(132, 30, 28), gold = q(204, 160, 66), dark = q(38, 26, 16), cream = q(240, 226, 192);
		const plate = night ? q(122, 98, 70) : q(196, 176, 134), faint = night ? q(98, 80, 60) : q(212, 197, 160);
		return pick({
			normal: [night ? cream : dark, plate], primary: [cream, red], on: [dark, gold], target: [cream, red],
			// (red words on a brown plate are lost by candlelight: there the plate is the red)
			danger: night ? [cream, red] : [red, plate], quiet: [night ? cream : 3, faint], off: [night ? 3 : 2, -1]
		});
	}
	// (over the town in a game kept in the book, plates of parchment laid on the map)
	if (onMap()) return pick({ normal: [0, 4], primary: [4, 8], on: [0, 6], target: [0, 8], danger: [8, 4], quiet: [0, 3], off: [2, -1] });
	return pick({ normal: [5, 1], primary: [0, 8], on: [0, 6], target: [0, 8], danger: [8, 1], quiet: [3, 1], off: [2, -1] });
}

/**
 * Draw a button, the one shape the whole app uses: a plate with its symbol and words, three lines to the
 * thumb, of which the plate fills the middle one and half of each of the others. The main action is red, a
 * chosen one gold.
 */
export function drawButton(c: Ctx, x: number, y: number, w: number, b: Button) {
	const g = c.g;
	const st = b.disabled ? 'off' : b.style ?? 'normal';
	const [fg, bg] = buttonInks(st);
	const lines = faceOf(b), h = lines.length + 2;
	const under = (i: number, j: number) => g.get(x + i, y + j)?.bg ?? 0;
	if (bg >= 0) for (let i = 0; i < w; i++) { g.set(x + i, y, '▄', bg, under(i, 0)); g.set(x + i, y + h - 1, '▀', bg, under(i, h - 1)); }
	lines.forEach((l, k) => {
		for (let i = 0; i < w; i++) g.set(x + i, y + 1 + k, ' ', fg, bg < 0 ? under(i, 1 + k) : bg);
		const t = [...l].slice(0, w);
		const lx = Math.floor((w - t.length) / 2);
		t.forEach((ch, i) => { g.set(x + lx + i, y + 1 + k, ch, fg); if (st === 'primary') g.bold(x + lx + i, y + 1 + k); });
	});
	// (one who picks themselves: the right half red)
	if (st === 'split') for (let i = x + Math.floor(w / 2); i < x + w; i++) { const cl = g.get(i, y + 1); if (cl) cl.bg = quant([132, 30, 28]); }
	if (!b.disabled) c.hit({ x, y, w, h }, b.act);
}

/**
 * The logo (art/logo.png, 16 x 16): a bleeding clock on boards. Each pixel
 * is two cells, so it is square; each colour is a ground with its own glyph,
 * as the logo was drawn.
 */
const LOGO = [
	'aaaaaaaaaaaaaaaa', 'abcccbbbbbbcccba', 'accbbddddddbbcca', 'accbdeeeeeedbcca',
	'acbdeefgffeedbca', 'abbdeffgfffedbba', 'abcdeffgfffedcba', 'accdeffgggfedccb',
	'abbdeffffffedbbb', 'abcdeeffffeedcba', 'abbcdheeeehdcbbb', 'abbbbhhhhhdbbbba',
	'abbbbichhhcbbbba', 'accbbbchbibbbcca', 'acccbbbibcbbccca', 'accccaaabaacccca'
];
/** Logo colour -> [ground rgb, glyph]. */
const LOGO_INK: Record<string, [number[], string]> = {
	a: [[170, 151, 110], '+'], b: [[128, 89, 45], '='], c: [[83, 50, 13], '-'], d: [[242, 194, 58], '*'], e: [[18, 13, 8], '#'],
	f: [[251, 243, 207], ' '], g: [[194, 134, 26], '|'], h: [[227, 38, 28], '~'], i: [[125, 15, 10], ':']
};

/**
 * The logo as pixels: art/logo.png when the build found one (any size, any colours, transparent
 * pixels left empty; edit it in any pixel editor), else the drawing above. Each colour gets a
 * glyph of its own, from dark to light.
 */
declare const __LOGO__: { w: number; h: number; px: (string | null)[][] } | undefined;
let logoMemo: { w: number; h: number; px: (number[] | null)[][]; glyph: (rgb: number[]) => string } | null = null;
function logo() {
	if (logoMemo) return logoMemo;
	const hex = (s: string) => [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16));
	const src = typeof __LOGO__ !== 'undefined' && __LOGO__ ? __LOGO__ : null;
	const px: (number[] | null)[][] = src
		? src.px.map((r) => r.map((c) => (c ? hex(c) : null)))
		: LOGO.map((ln) => [...ln].map((k) => LOGO_INK[k][0]));
	const colours = [...new Set(px.flat().filter(Boolean).map((c) => c!.join(',')))].sort((a, b) => {
		const l = (s: string) => s.split(',').map(Number).reduce((k, v, i) => k + v * [0.3, 0.59, 0.11][i], 0);
		return l(a) - l(b);
	});
	const GLYPHS = ['#', '-', '=', ':', '+', '~', '*', '|', '%', 'o', ' '];
	const builtIn = !src ? new Map(Object.values(LOGO_INK).map(([rgb, gl]) => [rgb.join(','), gl])) : null;
	const glyph = (rgb: number[]) => builtIn?.get(rgb.join(',')) ?? GLYPHS[Math.min(GLYPHS.length - 1, colours.indexOf(rgb.join(',')))] ?? '+';
	logoMemo = { w: src?.w ?? 16, h: src?.h ?? 16, px, glyph };
	return logoMemo;
}

/** Lettering for the name, five rows tall, in the logo's manner: each stroke a coloured cell with its glyph. */
const LETTERS: Record<string, string[]> = {
	G: ['.###', '#...', '#.##', '#..#', '.###'], R: ['###.', '#..#', '###.', '#.#.', '#..#'], I: ['###', '.#.', '.#.', '.#.', '###'],
	M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'], E: ['####', '#...', '###.', '#...', '####'],
	A: ['.##.', '#..#', '####', '#..#', '#..#'], S: ['.###', '#...', '.##.', '...#', '###.'], L: ['#...', '#...', '#...', '#...', '####'],
	T: ['###', '.#.', '.#.', '.#.', '.#.'], V: ['#...#', '#...#', '.#.#.', '.#.#.', '..#..'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
	B: ['###.', '#..#', '###.', '#..#', '###.'], C: ['.###', '#...', '#...', '#...', '.###'], D: ['###.', '#..#', '#..#', '#..#', '###.'],
	F: ['####', '#...', '###.', '#...', '#...'], H: ['#..#', '#..#', '####', '#..#', '#..#'], J: ['..##', '...#', '...#', '#..#', '.##.'],
	K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], P: ['###.', '#..#', '###.', '#...', '#...'], Q: ['.##.', '#..#', '#..#', '#.##', '.###'],
	U: ['#..#', '#..#', '#..#', '#..#', '.##.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], X: ['#..#', '#..#', '.##.', '#..#', '#..#'],
	Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['####', '..#.', '.#..', '#...', '####']
};

/**
 * The title's own face: narrow, single-stemmed letters with their corners cut on the slant,
 * as a scribe's pen cuts them. # is a stroke; / and \\ are the cut corners.
 */
const TITLE_FACE: Record<string, string[]> = {
	G: ['/###\\', '#....', '#..##', '#...#', '\\###/'], R: ['###\\.', '#..#.', '###/.', '#.\\..', '#..\\#'],
	I: ['/#\\', '.#.', '.#.', '.#.', '\\#/'], M: ['#\\./#', '##.##', '#.#.#', '#...#', '#...#'],
	O: ['/###\\', '#...#', '#...#', '#...#', '\\###/'], E: ['####', '#...', '###.', '#...', '####']
};

function lettering(g: Grid, x0: number, y: number, word: string, face = LETTERS) {
	let x = x0;
	[...word.toUpperCase()].forEach((ch, k) => {
		const art = face[ch] ?? LETTERS[ch];
		if (!art) { x += 3; return; }
		// The first letter is rubricated, the rest in ink; each stroke a filled cell with its own glyph,
		// a cut corner a stroke cell with the slant cut through it in the page's ground.
		const [bg, fg, gl] = k === 0 ? [8, 9, '%'] : [4, 3, ':'];
		art.forEach((ln, j) => [...ln].forEach((p, i) => {
			if (p === '#') g.set(x + i, y + j, gl, fg, bg);
			else if (p === '/' || p === '\\') g.set(x + i, y + j, p, 0, bg);
		}));
		x += art[0].length + 1;
	});
}
export const letteringWidth = (word: string, face = LETTERS) => [...word.toUpperCase()].reduce((a, ch) => a + ((face[ch] ?? LETTERS[ch])?.[0].length ?? 2) + 1, -1);

/**
 * A small textura for names written large (who you are, who is nominated): drawn as pixels, two to a
 * cell, one-pixel strokes. Lower case on twelve rows (ascenders 0-2, the body 3-9, descenders 10-11),
 * capitals on ten, a stem doubled where the pen pressed, and rubricated. Rows are joined with '/'.
 */

/** The glyphs of a name in the textura, each word's first letter a capital; null if one is missing. */
function texturaGlyphs(word: string, capFirst = true): { px: string[]; cap: boolean }[] | null {
	const out: { px: string[]; cap: boolean }[] = [];
	for (const [k, ch] of [...word].entries()) {
		if (ch === ' ') { out.push({ px: Array(12).fill('...'), cap: false }); continue; }
		const cap = (k === 0 && capFirst) || word[k - 1] === ' ';
		const px = texturaGlyph(ch, cap) ?? (cap ? texturaGlyph(ch, false) : undefined);
		if (!px) return null;
		out.push({ px, cap });
	}
	return out;
}

/**
 * A name in the textura as pixels, twelve rows high: 1 where a capital's ink is, 2 the rest. `tight`
 * condenses it as a scribe short of room would: the four-wide letters lose a column (".##." to ".#.").
 */
export function texturaPixels(word: string, tight: boolean | 0 | 1 | 2 | 3, capFirst = true): { at: (0 | 1 | 2)[][]; w: number } | null {
	const gl = texturaGlyphs(word, capFirst);
	if (!gl) return null;
	// (tighter still, 2: every small letter four wide or more loses a middle column, and the spaces narrow;
	// 3: the capitals too)
	const level = +tight;
	const cut = (r: string, cap: boolean) => (level >= 1 && r.length === 4 ? r[0] + r[1] + r[3] : level >= 2 && !cap && r.length >= 5 ? r.slice(0, 2) + r.slice(3) : level >= 2 && r === '...' ? '..' : level >= 3 && cap && r.length >= 6 ? r.slice(0, 3) + r.slice(4) : r);
	const w = gl.reduce((k, g) => k + cut(g.px[0], g.cap).length + 1, -1);
	const at: (0 | 1 | 2)[][] = Array.from({ length: 12 }, () => Array(w).fill(0));
	let x = 0;
	for (const g of gl) {
		g.px.forEach((r, y) => [...cut(r, g.cap)].forEach((p, i) => { if (p === '#') at[y][x + i] = g.cap ? 1 : 2; }));
		x += cut(g.px[0], g.cap).length + 1;
	}
	return { at, w };
}

declare const __PORTRAITS__: { ink: Record<string, string>; figures: Record<string, string[]> } | null | undefined;
declare const __ORNAMENTS__: { ink: Record<string, string>; figures: Record<string, string[]>; off?: string[] } | null | undefined;
/** An ornament drawn in the art editor (art/ornaments.json) and on the pages, as its colours by pixel; null if not. */
function ornamentArt(name: string): (string | null)[][] | null {
	const O = typeof __ORNAMENTS__ !== 'undefined' ? __ORNAMENTS__ : null, f = O?.figures[name];
	if (!O || !f || O.off?.includes(name)) return null;
	const w = Math.max(...f.map((r) => r.length));
	return f.map((r) => Array.from({ length: w }, (_, i) => O.ink[r[i]] ?? null));
}

/** A character's portrait (art/portraits.json) as its colours by pixel, null where the ground shows; null if none is drawn yet. */
export function portraitOf(id: string | undefined): (string | null)[][] | null {
	const P = typeof __PORTRAITS__ !== 'undefined' ? __PORTRAITS__ : null;
	const f = id ? P?.figures[id] : undefined;
	if (!P || !f) return null;
	return f.map((r) => [...r].map((ch) => P.ink[ch] ?? null));
}
export const hasPortrait = (id: string | undefined) => !!portraitOf(id);

/** Draw pixels (palette indices, or -1 for none) two to a cell at (x, y), over whatever is there. */
function stampPixels(g: Grid, x: number, y: number, px: number[][]) {
	for (let j = 0; j < px.length; j += 2) for (let i = 0; i < px[j].length; i++) {
		const t = px[j][i], b = px[j + 1]?.[i] ?? -1;
		if (t < 0 && b < 0) continue;
		const under = g.get(x + i, y + j / 2)?.bg ?? 0;
		const ti = t < 0 ? under : t, bi = b < 0 ? under : b;
		if (ti === bi) g.set(x + i, y + j / 2, ' ', 4, ti);
		else g.set(x + i, y + j / 2, '▀', ti, bi);
	}
}

/** The turning clock (clock.ts) as a row of the page, its long hand in its place number `step`. */
export const clockRow = (step: number): Row => blockRow(Math.ceil(CLOCK_SIDE / 2), (c) => {
	stampPixels(c.g, c.x + Math.max(0, Math.floor((c.w - CLOCK_SIDE) / 2)), c.y, clockPixels(step).map((r) => [...r].map((ink) => (ink === '.' ? -1 : quant(CLOCK_INKS[ink])))));
});

/** How many rows the screen has (0 before there is one). */
export const screenRows = () => term?.rows ?? 0;

/**
 * Where `n` tokens sit round an oval `rx` columns by `ry` rows from its middle, clockwise from `start` (a fraction of
 * the way round from the top: see pov.ts), spaced
 * evenly by the distance round it as the eye sees it (a row is about two columns tall). The oval is a little
 * square at the shoulders, so the tokens at its top and foot have room side by side. Each place is a middle.
 */
export function ringPlaces(n: number, rx: number, ry: number, start = 0): { x: number; y: number }[] {
	const STEPS = 1440;
	const swell = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
	const at = (k: number) => { const a = (2 * Math.PI * k) / STEPS; return { x: rx * swell(Math.sin(a)), y: -ry * swell(Math.cos(a)) }; };
	const along = [0];
	for (let k = 1; k <= STEPS; k++) { const p = at(k - 1), q = at(k); along.push(along[k - 1] + Math.hypot(q.x - p.x, 2 * (q.y - p.y))); }
	return Array.from({ length: n }, (_, i) => {
		const want = along[STEPS] * ((start + i / n) % 1);
		let k = 0;
		while (k < STEPS && along[k] < want - 1e-6) k++;
		return at(k);
	});
}

/** The token shapes of the grimoire's circle, the roomiest first: columns wide, rows tall. */
const RING_SHAPES: [number, number][] = [[13, 4], [11, 4], [10, 3]];
const rings = new Map<string, { tw: number; th: number; rx: number; ry: number; h: number; places: { x: number; y: number }[] }>();

/**
 * The grimoire's circle for `n` players on a page `width` columns wide and a screen `rows` tall: how big each
 * token is, how tall the whole, and each token's top left corner. The roomiest tokens that leave the screen
 * space under the circle for what the Storyteller does next; on a short screen with a full table, smaller ones,
 * and the shortest circle in which none meet.
 */
export const bigRing = (n: number, width: number, rows: number) => fitRing(n, width, rows - 24, RING_SHAPES);

/** The name plates of the circle the table is set by: three rows tall, the roomiest first. */
const PLATE_SHAPES: [number, number][] = [[14, 3], [12, 3], [10, 3], [9, 3], [8, 3]];
/** The circle the table is set by: smaller, leaving the page room for the ways of changing it. */
export const plateRing = (n: number, width: number, rows: number) => fitRing(n, width, rows - 28, PLATE_SHAPES, 1);

/** A ring of `n` tokens of the first of `shapes` that goes in `room` rows (else the shortest in which none meet),
 * `apart` columns at least between two side by side. */
function fitRing(n: number, width: number, room: number, shapes: [number, number][], apart = 0) {
	const key = `${n}|${width}|${room}|${shapes[0]}`;
	const known = rings.get(key);
	if (known) return known;
	const lay = (tw: number, th: number, ry: number) => {
		const rx = Math.floor((width - tw) / 2), h = 2 * ry + th + 1;
		// (the Storyteller's circles: they sit at six o'clock, the first seat on their left)
				const places = ringPlaces(n, rx, ry, ringStart(n)).map((p) => ({ x: Math.max(0, Math.min(width - tw, Math.round(width / 2 + p.x - tw / 2))), y: Math.round(ry + p.y) }));
		const clear = places.every((a, i) => a.y + th <= h && places.slice(i + 1).every((b) => !(a.x < b.x + tw + apart && b.x < a.x + tw + apart && a.y < b.y + th && b.y < a.y + th)));
		return { tw, th, rx, ry, h, places, clear };
	};
	let best: ReturnType<typeof lay> | undefined;
	for (const [tw, th] of shapes) {
		let least = lay(tw, th, 5);
		while (!least.clear && least.ry < 30) least = lay(tw, th, least.ry + 1);
		if (least.h <= room) {
			// (as tall as the room allows, up to a good round)
			let ry = Math.max(least.ry, Math.min(Math.floor((room - th - 1) / 2), 15, 5 + n));
			let fit = lay(tw, th, ry);
			while (!fit.clear && ry > least.ry) fit = lay(tw, th, --ry);
			best = fit;
			break;
		}
		if (!best || least.h < best.h) best = least;
	}
	const { clear: _, ...ring } = best!;
	rings.set(key, ring);
	return ring;
}

/**
 * The miniature at the head of a player's page, if the character's portrait has been drawn: a pointed
 * arch edged in gold, its ground pale in the colour of the character's team (backdrop.ts) and sown with
 * gold points at its edges, the portrait standing in it in its own colours (paintedOn), twice the size on
 * a tall screen.
 */
export function miniature(role: string | undefined, ground: Ground, width: number): Row | null {
	const pic = portraitOf(role);
	if (!pic) return null;
	const S = (term?.rows ?? 0) >= 60 ? 2 : 1;
	const aw = 16 * S + 8, ARCH = 10 * S, H = 2 + ARCH / 2 + 16 * S + 2;
	return as({ k: 'portrait', id: role!, ground }, blockRow(Math.ceil(H / 2), (c) => {
		const ax = c.x + Math.floor((Math.min(c.w, width) - aw) / 2), half = aw / 2;
		const GOLD = [204, 160, 66];
		const rise = (i: number) => { const x = Math.min(i + 0.5, aw - i - 0.5); return Math.sqrt(Math.max(0, aw * aw - (aw - x) ** 2)) / (0.866 * aw) * ARCH; };
		const inside = (i: number, y: number) => i >= 0 && i < aw && y < H - 1 && y >= 2 + ARCH - rise(i);
		const px: number[][] = Array.from({ length: H + 1 }, () => Array(aw).fill(-1));
		for (let y = 0; y < H; y++) for (let i = 0; i < aw; i++) {
			if (!inside(i, y)) continue;
			const edge = !inside(i - 1, y) || !inside(i + 1, y) || !inside(i, y - 1) || !inside(i, y + 1);
			// A glow behind the head, and gold points sown in the shade round it.
			const tone = glowTone(i, y, half, H - 2 - 9 * S, 11 * S);
			px[y][i] = edge ? quant(GOLD) : tone === 2 && i % 4 === 0 && y % 4 === 0 ? quant([150, 118, 52]) : groundAt(ground, tone);
		}
		const mid = Math.floor(half);
		for (const [i, y] of [[mid, 0], [mid, 1], [mid - 1, 1], [mid, 2]]) px[y][i] = quant(GOLD);
		// The portrait, standing on the arch's foot.
		const top = H - 2 - 16 * S, left = Math.floor((aw - 16 * S) / 2);
		pic.forEach((r, j) => r.forEach((hex, i) => {
			if (!hex) return;
			for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) if (inside(left + i * S + dx, top + j * S + dy)) px[top + j * S + dy][left + i * S + dx] = artInk(hex);
		}));
		stampPixels(c.g, ax, c.y, px);
	}));
}

/**
 * A great star of eight points, gilt, a jewel at its heart and fine rays between its points, as a
 * page of hours sets one over the words that end a rite: the sign that the phone goes back.
 */
/**
 * A great button lettered in the textura, framed in a double rule of red: the choices on the book's
 * first page (Play, the Codex).
 */
export function gothicButton(word: string, act: () => void, width = 0, tight: 0 | 1 = 0): Row {
	return blockRow(8, (c) => {
		// Within the writing: condensed if it must be; as wide as asked (so a pair can match), else snug.
		let t = texturaPixels(word, tight);
		for (const level of [1, 2, 3] as const) if (t && t.w + 6 > c.w) t = texturaPixels(word, level);
		if (!t) { drawButton(c, c.x, c.y + 2, c.w, { label: word, act, style: 'primary' }); return; }
		const bw = Math.min(c.w, Math.max(width, t.w + 6)), x0 = c.x + Math.floor((c.w - bw) / 2);
		const at = (x: number, y: number, ch: string) => { const cl = c.g.get(x, y); c.g.set(x, y, ch, 8, cl ? cl.bg : 0); };
		for (let i = 1; i < bw - 1; i++) { at(x0 + i, c.y, '═'); at(x0 + i, c.y + 7, '═'); }
		for (let j = 1; j < 7; j++) { at(x0, c.y + j, '║'); at(x0 + bw - 1, c.y + j, '║'); }
		at(x0, c.y, '╔'); at(x0 + bw - 1, c.y, '╗'); at(x0, c.y + 7, '╚'); at(x0 + bw - 1, c.y + 7, '╝');
		// The word: the capital gilt, the rest in the page's ink.
		const px: number[][] = Array.from({ length: 12 }, () => Array(t.w).fill(-1));
		t.at.forEach((r, y) => r.forEach((p, i) => { if (p) px[y][i] = p === 1 ? 6 : c.ink('plain'); }));
		stampPixels(c.g, x0 + Math.floor((bw - t.w) / 2), c.y + 1, px);
		c.hit({ x: x0, y: c.y, w: bw, h: 8 }, act);
	});
}

/**
 * A chapter's opening, as a manuscript sets one: a small ornament in red, the title lettered large in
 * the textura (its capital gilt), a rule of gold ornament under it, and a line on what it holds. The
 * whole of it is tapped to open it.
 */
export function chapterRow(title: string, subtitle: string, act: () => void): Row {
	const t = texturaPixels(title, 0);
	const lines = wrap(subtitle, INNER - 4);
	const h = 1 + 6 + 1 + lines.length;
	return as({ k: 'door', label: title, sub: subtitle, act, colour: 'red' }, blockRow(h, (c) => {
		const mid = (s: string) => c.x + Math.floor((c.w - [...s].length) / 2);
		// A small ornament in red.
		const head = '~ ♦ ~';
		c.g.text(mid(head), c.y, head, 8);
		// The title.
		if (t) {
			const px: number[][] = Array.from({ length: 12 }, () => Array(t.w).fill(-1));
			t.at.forEach((r, y) => r.forEach((p, i) => { if (p) px[y][i] = p === 1 ? 6 : c.ink('plain'); }));
			stampPixels(c.g, c.x + Math.floor((c.w - t.w) / 2), c.y + 1, px);
		} else c.g.text(mid(title), c.y + 3, title, c.ink('gold'));
		// A rule of gold ornament under it: a lozenge at its heart, dots and dashes running out.
		const rw = Math.min(c.w - 8, Math.max(20, (t?.w ?? title.length) + 10)), rx = c.x + Math.floor((c.w - rw) / 2);
		for (let i = 0; i < rw; i++) { const d = Math.abs(i - (rw >> 1)); c.g.set(rx + i, c.y + 7, d === 0 ? '♦' : d % 4 === 2 ? '·' : d % 4 === 0 ? '♦' : '-', d === 0 ? 8 : 6); }
		// The subtitle.
		lines.forEach((l, k) => c.g.text(mid(l), c.y + 8 + k, l, c.ink('dim')));
		c.hit({ x: c.x, y: c.y, w: c.w, h }, act);
	}));
}

/**
 * A word in a square box, an answer tapped from across the table (the vote's Up and Down): a double
 * rule of red, a lozenge of gold at each corner and at the middle of each side, the word lettered in
 * the textura with its capital gilt and edged in red, a small flourish under it. About square on the
 * screen: 24 columns by 11 lines.
 */
export function wordBox(word: string, act: () => void, w = 24, h = 11): Row {
	return blockRow(h, (c) => {
		const x0 = c.x + Math.floor((c.w - w) / 2), y0 = c.y;
		const at = (x: number, y: number, ch: string, fg: number) => { const cl = c.g.get(x, y); c.g.set(x, y, ch, fg, cl ? cl.bg : 0); };
		for (let i = 1; i < w - 1; i++) { at(x0 + i, y0, '═', 8); at(x0 + i, y0 + h - 1, '═', 8); }
		for (let j = 1; j < h - 1; j++) { at(x0, y0 + j, '║', 8); at(x0 + w - 1, y0 + j, '║', 8); }
		for (const [x, y] of [[x0, y0], [x0 + w - 1, y0], [x0, y0 + h - 1], [x0 + w - 1, y0 + h - 1], [x0 + (w >> 1), y0], [x0 + (w >> 1), y0 + h - 1], [x0, y0 + (h >> 1)], [x0 + w - 1, y0 + (h >> 1)]]) at(x, y, '♦', 6);
		// (a dot of gold in each inner corner)
		for (const [x, y] of [[x0 + 2, y0 + 1], [x0 + w - 3, y0 + 1], [x0 + 2, y0 + h - 2], [x0 + w - 3, y0 + h - 2]]) at(x, y, '·', 6);
		const t = texturaPixels(word, 0);
		const wy = y0 + 1 + Math.max(0, Math.floor((h - 2 - 8) / 2));
		if (t) {
			// The capital gilt, edged in red; the rest in the page's ink.
			const pw = t.w + 2, px: number[][] = Array.from({ length: 14 }, () => Array(pw).fill(-1));
			t.at.forEach((r, y) => r.forEach((p, i) => { if (p) px[y + 1][i + 1] = p === 1 ? 6 : c.ink('plain'); }));
			// (the edge only round the outside of the capital: its counters, the holes in a D or an O, stay clear)
			const cap = (y: number, i: number) => t.at[y - 1]?.[i - 1] === 1;
			const outside = Array.from({ length: 14 }, () => Array(pw).fill(false));
			const todo: [number, number][] = [];
			for (let y = 0; y < 14; y++) for (let i = 0; i < pw; i++) if ((y === 0 || i === 0 || y === 13 || i === pw - 1) && px[y][i] === -1) { outside[y][i] = true; todo.push([y, i]); }
			while (todo.length) {
				const [y, i] = todo.pop()!;
				for (const [dy, dx] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
					const yy = y + dy, ii = i + dx;
					if (yy >= 0 && ii >= 0 && yy < 14 && ii < pw && !outside[yy][ii] && px[yy][ii] === -1) { outside[yy][ii] = true; todo.push([yy, ii]); }
				}
			}
			for (let y = 0; y < 14; y++) for (let i = 0; i < pw; i++) {
				if (px[y][i] === -1 && outside[y][i] && [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dy, dx]) => cap(y + dy, i + dx))) px[y][i] = 8;
			}
			stampPixels(c.g, c.x + Math.floor((c.w - pw) / 2), wy, px);
		} else at(c.x + Math.floor((c.w - word.length) / 2), wy + 3, word, 5);
		const fl = '-·♦·-';
		c.g.text(c.x + Math.floor((c.w - fl.length) / 2), wy + 7, fl, 6);
		c.hit({ x: x0, y: y0, w, h }, act);
	});
}

/**
 * A fletched arrow pointing up, fifteen pixels by eighteen, the same on both sides: a broad head and its two
 * fletchings in the colour of the answer (L lit, S shaded), gilt along its spine and edges (P, G, D).
 */
const ARROW = [
	'.......P.......', '......PGD......', '.....PLGSD.....', '....PLLGSSD....', '...PLLLGSSSD...', '..PLLLLGSSSSD..', '.PLLLLLGSSSSSD.', 'PLLLLLLGSSSSSSD', 'PDD..PGGGD..PDD',
	'......LGS......', '......LGS......', '......LGS......', '......LGS......', '.....PLGSD.....', '....PLLGSSD....', '...PLLPGDSSD...', '...LL.LGS.SS...', '...D..PGD..D...'
];
const GILT: Record<string, [number, number, number]> = { P: [236, 214, 150], G: [214, 172, 74], D: [150, 112, 44] };
const ARROW_TONES: Record<'up' | 'down', Record<string, [number, number, number]>> = {
	up: { ...GILT, L: [186, 58, 42], S: [126, 30, 26] },
	down: { ...GILT, L: [70, 104, 160], S: [40, 62, 108] }
};

/**
 * An answer tapped from across the table (the vote's hand up, hand down), in a square box: a double
 * rule with a gold lozenge at each corner, a fletched arrow pointing up (vermilion) or down (azure), and
 * under it what it means.
 */
export function arrowBox(dir: 'up' | 'down', label: string, act: () => void, w = 24, h = 12): Row {
	return blockRow(h, (c) => {
		const x0 = c.x + Math.floor((c.w - w) / 2), y0 = c.y;
		const at = (x: number, y: number, ch: string, fg: number) => { const cl = c.g.get(x, y); c.g.set(x, y, ch, fg, cl ? cl.bg : 0); };
		for (let i = 1; i < w - 1; i++) { at(x0 + i, y0, '═', 8); at(x0 + i, y0 + h - 1, '═', 8); }
		for (let j = 1; j < h - 1; j++) { at(x0, y0 + j, '║', 8); at(x0 + w - 1, y0 + j, '║', 8); }
		for (const [x, y] of [[x0, y0], [x0 + w - 1, y0], [x0, y0 + h - 1], [x0 + w - 1, y0 + h - 1]]) at(x, y, '♦', 6);
		const art = dir === 'down' ? [...ARROW].reverse() : ARROW;
		const aw = art[0].length, tone = ARROW_TONES[dir];
		const px: number[][] = art.map((r) => [...r].map((ch) => (ch in tone ? quant(tone[ch]) : -1)));
		const ay = y0 + 1 + Math.max(0, Math.floor((h - 3 - px.length / 2) / 2));
		stampPixels(c.g, c.x + Math.floor((c.w - aw) / 2), ay, px);
		c.g.text(c.x + Math.floor((c.w - label.length) / 2), ay + px.length / 2, label, 8);
		c.hit({ x: x0, y: y0, w, h }, act);
	});
}

export function starRow(R = 13): Row {
	// Drawn in the art editor (art/ornaments.json "star"), in its own colours; else drawn here.
	const f = ornamentArt('star');
	if (f) {
		const w = f[0].length;
		return blockRow(Math.ceil(f.length / 2), (c) => {
			const px = f.map((r) => r.map((hex) => (hex ? artInk(hex) : -1)));
			if (px.length % 2) px.push(Array(w).fill(-1));
			stampPixels(c.g, c.x + Math.floor((c.w - w) / 2), c.y, px);
		});
	}
	const D = 2 * R + 3, H = D + (D % 2);
	return blockRow(H / 2, (c) => {
		const cx = R + 1, cy = R + 1;
		// The star's outline: eight points, the valleys between them a little under half way in.
		const pts: [number, number][] = [];
		for (let k = 0; k < 16; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 8, r = k % 2 ? R * 0.42 : k % 4 ? R * 0.8 : R; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
		const inStar = (x: number, y: number) => {
			let on = false;
			for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
				const [xi, yi] = pts[i], [xj, yj] = pts[j];
				if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
			}
			return on;
		};
		const GOLD = quant([214, 172, 74]), DEEP = quant([150, 112, 44]), PALE = quant([236, 214, 150]), JEWEL = quant([176, 40, 34]);
		const px: number[][] = Array.from({ length: H }, () => Array(D).fill(-1));
		for (let y = 0; y < H; y++) for (let x = 0; x < D; x++) {
			const fx = x + 0.5, fy = y + 0.5;
			if (inStar(fx, fy)) {
				const edge = !inStar(fx - 1, fy) || !inStar(fx + 1, fy) || !inStar(fx, fy - 1) || !inStar(fx, fy + 1);
				// (lit from above left: the facets towards it pale, those away deep)
				const lit = (fx - cx) * -0.6 + (fy - cy) * -0.8 > 0;
				px[y][x] = edge ? DEEP : lit ? PALE : GOLD;
			} else {
				// Fine rays between the points.
				const a = Math.atan2(fy - cy, fx - cx), d = Math.hypot(fx - cx, fy - cy);
				const between = Math.abs(((a + Math.PI / 2) / (Math.PI / 8)) % 2 - 1) < 0.12;
				if (between && d > R * 0.5 && d < R * 1.08) px[y][x] = DEEP;
			}
		}
		for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0], [0, -1]]) px[cy + dy][cx + dx] = JEWEL;
		stampPixels(c.g, c.x + Math.floor((c.w - D) / 2), c.y, px);
	});
}

/**
 * A character's name lettered large in the textura on one line, in the middle of the page, its
 * capital gilt. Condensed as far as it must be to fit the line; it may
 * reach out over the margin rather than wrap. Null if the face lacks a letter.
 */
export function namePlate(name: string, indent = 0): Row | null {
	if (!texturaPixels(name, 0)) return null;
	return blockRow(6, (c) => {
		// In the middle of the writing, condensed as little as will do; only the longest names reach out
		// over the rule into the margin.
		const left = c.x, right = c.x + c.w;
		let t = texturaPixels(name, 0)!;
		for (const level of [1, 2, 3] as const) if (t.w + 1 > right - left) t = texturaPixels(name, level)!;
		const x0 = t.w + 1 <= right - left ? left + 1 + Math.floor((right - left - 1 - t.w) / 2) : Math.max(1, left + Math.floor((right - left - t.w) / 2));
		// (the capital in gold, the rest in the page's ink)
		const px: number[][] = Array.from({ length: 12 }, () => Array(t.w + 1).fill(-1));
		t.at.forEach((r, y) => r.forEach((p, i) => { if (p) px[y][i + 1] = p === 1 ? 6 : c.ink('plain'); }));
		stampPixels(c.g, x0 - 1, c.y, px);
	});
}

/**
 * A name lettered on its lines (see nameLines) as one block, so the lines never part across the
 * foot of a leaf. Null if the face lacks a letter.
 */
export function namePlates(lines: string[]): Row | null {
	const plates = lines.map((l) => namePlate(l));
	if (plates.some((p) => !p?.block)) return null;
	if (plates.length === 1) return plates[0];
	return blockRow(plates.reduce((k, p) => k + p!.block!.h, 0), (c) => {
		let y = c.y;
		for (const p of plates) { p!.block!.draw({ ...c, y }); y += p!.block!.h; }
	});
}

/** How many columns a role's small portrait takes (see roleEntry): sixteen pixels wide and a frame. */
export const ROLE_PIC_W = 18;
/** Whether a character has a portrait to show beside its name (roleEntry takes less room without). */
export const roleHasPicture = hasPortrait;
/**
 * One character named on a player's page: its small portrait at the left in a frame, on its team's ground
 * (if its portrait has been drawn; else none, and the name has the whole line), and beside it the name
 * in gold on one or two lines, then what it is (`sub`). Starts `indent` columns in.
 */
export function roleEntry(role: string, name: string, ground: Ground, sub: string, indent: number): Row {
	const pic = portraitOf(role);
	const lines = nameLines(name);
	const H = pic ? 10 : 2 + lines.length;
	return blockRow(H, (c) => {
		let tx = c.x + indent;
		if (pic) {
			const GOLD = [204, 160, 66], W = 16 + 2, Hp = 16 + 2;
			const px: number[][] = Array.from({ length: Hp }, () => Array(W).fill(-1));
			for (let y = 0; y < Hp; y++) for (let i = 0; i < W; i++) {
				const edge = y === 0 || y === Hp - 1 || i === 0 || i === W - 1;
				px[y][i] = edge ? quant(GOLD) : groundAt(ground, glowTone(i, y, W / 2, 8, 10));
			}
			pic.forEach((r, j) => r.forEach((hex, i) => { if (hex && px[1 + j]) px[1 + j][1 + i] = artInk(hex); }));
			stampPixels(c.g, tx, c.y, px);
			tx += ROLE_PIC_W + 2;
		}
		const room = c.x + c.w - tx;
		const y0 = c.y + (pic ? 3 : 0);
		lines.forEach((l, k) => c.g.text(tx, y0 + k, [...l].slice(0, room).join(''), c.ink('gold')));
		c.g.text(tx, y0 + lines.length, [...sub].slice(0, room).join(''), c.ink('dim'));
	});
}

/** Portraits side by side in a gallery. */
const GALLERY_ACROSS = 3;
/**
 * The codex's gallery: characters three abreast, each its portrait on its team's ground with its name
 * under it, the whole tapped to open it. One not yet drawn stands as its first letters. A row of three
 * is one block, so the leaves break between rows.
 */
export function portraitRows(items: { role: string; name: string; ground: Ground; act: () => void }[]): Row[] {
	const rows: Row[] = [];
	for (let k = 0; k < items.length; k += GALLERY_ACROSS) {
		const of = items.slice(k, k + GALLERY_ACROSS);
		// (8 rows of portrait, up to 2 of name, 1 between)
		rows.push(as(k ? { k: 'none' } : { k: 'buttons', names: true, buttons: items.map((it) => btn(it.name, it.act, { pic: it.role })) }, blockRow(11, (c) => {
			// Three of sixteen and two gaps: a column out over the rule at each side where the writing is narrower.
			const W = 16, gap = 1, x0 = c.x + Math.floor((c.w - (GALLERY_ACROSS * W + (GALLERY_ACROSS - 1) * gap)) / 2);
			of.forEach((it, n) => {
				const x = x0 + n * (W + gap);
				const pic = portraitOf(it.role);
				const px: number[][] = Array.from({ length: W }, (_, y) => Array.from({ length: W }, (_, i) => groundAt(it.ground, glowTone(i, y, W / 2, 7, 10))));
				pic?.forEach((r, j) => r.forEach((hex, i) => { if (hex && px[j]) px[j][i] = artInk(hex); }));
				stampPixels(c.g, x, c.y, px);
				if (!pic) {
					const words = it.name.split(/[ -]+/);
					const mark = words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 3) : words[0][0];
					const mx = x + Math.floor((W - mark.length) / 2);
					[...mark].forEach((ch, i) => c.g.set(mx + i, c.y + 3, ch, c.ink('plain'), c.g.get(mx + i, c.y + 3)?.bg ?? 0));
				}
				nameLines(it.name).slice(0, 2).forEach((line, l) => {
					const s = [...line].slice(0, W).join('');
					c.g.text(x + Math.floor((W - [...s].length) / 2), c.y + 8 + l, s, c.ink(pic ? 'plain' : 'dim'));
				});
				c.hit({ x, y: c.y, w: W, h: 10 }, it.act);
			});
		})));
	}
	return rows;
}

/**
 * The way back and the way on, pinned to the foot of the page (the last row of a page that fits on one
 * leaf), each in the same place whatever it says: one at the left of the writing, one at the right.
 */
export function footButtons(back?: Button, on?: Button): Row {
	return { ...blockRow(3, (c) => drawWays(c, c.x, c.y, c.w, back, on), 'foot'), foot: { back, on } };
}
/** One small quiet button in the foot's left-hand corner (the Credits mark on the first page). */
export function cornerButton(b: Button): Row {
	return { ...blockRow(3, (c) => drawButton(c, c.x, c.y, Math.min(c.w, segWidth(b) + 2), { ...b, style: 'quiet' }), 'foot'), foot: { back: { ...b, style: 'quiet' } } };
}
/**
 * The way back in the left-hand corner of a line `w` wide and the way on in the right, each as wide as its
 * words ask; where both will not go whole, the longer is cut short.
 */
function drawWays(c: Ctx, x: number, y: number, w: number, back?: Button, on?: Button) {
	const want = (b?: Button) => (b ? Math.max(12, segWidth(b) + 2) : 0);
	const room = w - 2;
	let l = want(back), r = want(on);
	if (l + r > room) {
		const half = Math.floor(room / 2);
		if (l <= half) r = room - l;
		else if (r <= half) l = room - r;
		else l = r = half;
	}
	const fit = (b: Button, to: number): Button => ([...b.label].length > to - 4 ? { ...b, label: [...b.label].slice(0, to - 5).join('') + '\u2026' } : b);
	if (back) drawButton(c, x, y, l, fit(back, l));
	if (on) drawButton(c, x + w - r, y, r, fit(on, r));
}
/** A pinned row's place: at the foot of the page, if the writing above leaves room. */
const pinned = (r: Row, y: number, bottom: number) => (r.cls === 'foot' ? Math.max(y, bottom - lineH(r)) : y);
/** The height of a page's pinned foot row, if it has one. */
const footH = (rows: Row[]) => (rows.length && rows[rows.length - 1].cls === 'foot' ? lineH(rows[rows.length - 1]) : 0);
/** The height of a first row kept at the head of every leaf of a long page (cls 'keep': a night page's Talk or Mute). */
const keepH = (rows: Row[]) => (rows.length && rows[0].cls === 'keep' ? lineH(rows[0]) : 0);

/** Buttons in the middle of the line, so the way on is plain to see. */
export function centredButtons(buttons: Button[], width = COLS, gap = 2): Row[] {
	return buttonRows(buttons, width, gap).map((r) => {
		const used = r.segs.reduce((k, s) => k + segWidth(s), 0);
		return { ...r, segs: [txt(' '.repeat(Math.max(0, Math.floor((width - used) / 2)))), ...r.segs] };
	});
}

/** A name written large in the textura, at the left like the writing; null when it will not fit in `width` or has letters the face lacks. */
export function letteredRow(word: string, width: number, ink?: number, centred = false): Row | null {
	const gl = texturaGlyphs(word);
	if (!gl) return null;
	const w = gl.reduce((k, g) => k + g.px[0].length + 1, -1);
	if (w + 2 > width) return null;
	return blockRow(6, (c) => {
		// Pixel (x, y) of the name: a capital's ink is the rubric, the rest the page's ink.
		const at: (number | null)[][] = Array.from({ length: 12 }, () => Array(w).fill(null));
		let x = 0;
		for (const g of gl) {
			g.px.forEach((r, y) => [...r].forEach((p, i) => { if (p === '#') at[y][x + i] = g.cap ? (ink === 8 ? 6 : 8) : ink ?? 4; }));
			x += g.px[0].length + 1;
		}
		const ox = centred ? c.x + Math.max(0, Math.floor((c.w - w) / 2)) : c.x + 2;
		for (let y = 0; y < 12; y += 2) for (let i = 0; i < w; i++) {
			const t = at[y][i], b = at[y + 1][i];
			if (t === null && b === null) continue;
			const ground = c.g.get(ox + i, c.y + y / 2)?.bg ?? 0;
			if (t === b) c.g.set(ox + i, c.y + y / 2, ' ', 4, t!);
			else c.g.set(ox + i, c.y + y / 2, '▀', t ?? ground, b ?? ground);
		}
	});
}

// ---- titles illuminated where there is room ----------------------------------------------------

/** The lines a painted initial stands: fourteen pixels, a capital of ten with two of its ground above and below. */
const INITIAL_H = 7;

/** A title's initial (the textura's capital) with how wide its square is; null if the face lacks it. */
function initialOf(title: string): { cap: string[]; w: number; rest: string } | null {
	const cap = texturaGlyph(title[0] ?? '', true);
	return cap ? { cap, w: cap[0].length + 4, rest: title.slice(1) } : null;
}

/**
 * An initial painted at (x, y): the capital in gold on a square of red or blue, ruled round inside in a
 * paler line of the same, a bead of gold at each corner. The ground is mottled, lighter toward the upper
 * left, with patches turned warm or cool; `seed` (the title) gives each square its own.
 */
function paintInitial(g: Grid, x: number, y: number, cap: string[], colour: 'red' | 'blue', seed: string) {
	const gold = quant([188, 146, 62]), letter = quant([246, 214, 128]);
	const w = cap[0].length + 4, h = INITIAL_H * 2;
	const mark = hashOf(seed);
	const ox = mark % 211, oy = (mark >>> 8) % 223;
	// (some squares lean warm, some cool)
	const lean = (((mark >>> 16) % 100) / 100) * 0.24 - 0.12;
	const px = Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => {
		const edgeX = i === 0 || i === w - 1, edgeY = j === 0 || j === h - 1;
		if (edgeX && edgeY) return gold;
		const fine = cellHash(i * 3 + ox, j * 7 + oy) / 1023 - 0.5;
		const light = vnoise(i / 3.5 + ox, j / 3.5 + oy, 41) + fine * 0.35 + (0.5 - (i / w + j / h) / 2) * 0.45;
		const turn = vnoise(i / 4.5 + oy, j / 4.5 + ox, 53) + fine * 0.2 + lean;
		if (edgeX || edgeY) return pigmentAt(colour, light < 0.42 ? 2 : 5);
		const tone = light < 0.36 ? 0 : turn > 0.66 ? 3 : turn < 0.34 ? 4 : light > 0.64 ? 2 : 1;
		return pigmentAt(colour, tone);
	}));
	cap.forEach((r, j) => [...r].forEach((p, i) => { if (p === '#') px[j + 2][i + 2] = letter; }));
	stampPixels(g, x, y, px);
}

/** A line-filler from column `from` up to `to`: lozenges of red and blue by turns, a point of gold between. */
function lineFiller(g: Grid, from: number, to: number, y: number) {
	for (let x = from; x < to; x++) {
		const n = (x - from) % 4;
		g.set(x, y, n === 0 ? '\u2666' : n === 2 ? '\u00b7' : '-', n === 0 ? ((x - from) % 8 ? 12 : 8) : 6);
	}
}

/** Words of a title written bold, as the rest of a line begun by an initial. */
function boldText(g: Grid, x: number, y: number, text: string, ink: number) {
	g.text(x, y, text, ink);
	for (let i = 0; i < [...text].length; i++) g.bold(x + i, y);
}

/**
 * A heading's illuminated form: a painted initial, the rest of the title in red beside it, and a
 * line-filler out to the margin. Starts `indent` columns in; undefined if the title will not go. At
 * `size` 2 (a page's own heading) the rest is written double size, in the same height.
 */
export function headingForm(title: string, indent: number, width = COLS, size: 1 | 2 = 1): Block | undefined {
	const t = initialOf(title);
	if (!t) return undefined;
	const room = Math.floor((width - indent - t.w - 1) / size);
	const lines = wrap(t.rest, room);
	// (no word is broken to make it go)
	if (lines.length * size > INITIAL_H || lines.length > 3 || t.rest.split(' ').some((word) => [...word].length > room)) return undefined;
	return {
		h: INITIAL_H + 1,
		draw: (c) => {
			const x = c.x + indent, tx = x + t.w + 1, first = c.y + Math.floor((INITIAL_H - lines.length * size) / 2);
			paintInitial(c.g, x, c.y, t.cap, 'blue', title);
			lines.forEach((l, k) => {
				if (size === 1) boldText(c.g, tx, first + k, l, c.ink('rubric'));
				else [...l].forEach((ch, i) => c.g.big(tx + i * size, first + k * size, ch, c.ink('rubric')));
			});
			// (on the foot of the last line's letters; a stub of two or three would look a slip, so none)
			const from = tx + [...lines[lines.length - 1]].length * size + 1, to = c.x + c.w - 1;
			if (to - from >= 6) lineFiller(c.g, from, to, first + lines.length * size - 1);
		}
	};
}

/** A heading that is not a panel's title (a night page's, a codex page's), written `indent` columns in. */
export const headingRow = (plain: Row, title: string, indent = 0): Row => ({ ...plain, larger: headingForm(title, indent, INNER) });

/**
 * The capitals that open the book's page titles, written small with a broad pen: eight pixels high, a heavy
 * stem, a hairline spur at its head. A title beginning with any other letter takes the textura's capital.
 */
const PEN_CAPITALS: Record<string, string[]> = {
	C: ['..####.', '.##..##', '##....#', '##.....', '##.....', '##....#', '.##..##', '..####.'],
	F: ['#.#####', '.##...#', '.##....', '.####.#', '.##..##', '.##....', '.##....', '####...'],
	H: ['##.....', '.##....', '.##....', '.##.##.', '.###.##', '.##..##', '.##..##', '###...#'],
	P: ['#.####.', '.##..##', '.##..##', '.##..##', '.#####.', '.##....', '.##....', '####...'],
	T: ['.######', '#.##..#', '..##...', '..##...', '..##...', '..##...', '..##..#', '...###.'],
	W: ['##...#...#', '.##..##..#', '.##..##..#', '.##..##..#', '.##.##.#.#', '.##.##.#.#', '.###..###.', '..#....#..']
};

/**
 * A page's own heading, small and set left as a scribe opens a leaf: the capital written with a broad pen in
 * vermilion, the rest of the title bold beside it along its foot, and a fine flourish running out to the
 * margin. `short` is the line of words alone, its first letter gilt, for a leaf with no room for the capital.
 * Undefined if the title will not go on one line.
 */
export function titleForm(title: string, width = COLS, short = false): Block | undefined {
	const cap = PEN_CAPITALS[title[0]] ?? initialOf(title)?.cap;
	if (!cap) return undefined;
	const cw = cap[0].length, rest = title.slice(1), tail = [...rest].length;
	if (2 + (short ? 1 : cw + 1) + tail > width - 1) return undefined;
	const rows = Math.ceil(cap.length / 2);
	return {
		h: short ? 2 : rows + 1,
		draw: (c) => {
			const x = c.x + 2, y = short ? c.y : c.y + rows - 1;
			let at = x;
			if (short) {
				c.g.set(at, y, title[0], c.ink('gold'));
				c.g.bold(at, y);
				at += 1;
			} else {
				const red = c.ink('rubric');
				stampPixels(c.g, x, c.y, cap.map((r) => [...r].map((p) => (p === '#' ? red : -1))));
				at = x + cw + 1;
			}
			boldText(c.g, at, y, rest, c.ink('rubric'));
			const from = at + tail + 1, to = c.x + c.w - 1;
			if (to - from >= 6) lineFiller(c.g, from, to, y);
		}
	};
}

/**
 * A choice on one of the book's leaves: a button with a line on what it does; where the page has room, a
 * painted initial (red or blue by turns, `n`) with the rest of its name double size beside it, the words
 * on what it does under the name, its numeral ("II.") and a pointer at the foot, and the whole of it tapped.
 */
export function choiceRows(title: string, sub: string, act: () => void, n = 0, extra: Partial<Button> = {}): Row[] {
	return choiceRowsPainted(title, sub, act, n, extra).map((r, i) => as(i ? { k: 'none' } : { k: 'door', label: title.replace(/^[IVX]+\.\s+/, ''), sub, act, colour: n % 2 ? 'blue' : 'red', style: extra.style }, r));
}
function choiceRowsPainted(title: string, sub: string, act: () => void, n: number, extra: Partial<Button>): Row[] {
	const [, numeral, name] = /^(?:([IVX]+)\.\s+)?(.*)$/.exec(title)!;
	const button = buttonBlock([btn(title, act, { width: INNER, ...extra })]).block!;
	const under = wrap(sub, INNER);
	const plain = blockRow(button.h + under.length, (c) => {
		button.draw(c);
		under.forEach((l, k) => c.g.text(c.x, c.y + button.h + k, l, c.ink('dim')));
	});
	const t = initialOf(name);
	if (!t) return [plain];
	const room = INNER - t.w - 1, half = Math.floor(room / 2);
	const lines = wrap(t.rest, half);
	if (lines.length > 2 || t.rest.split(' ').some((word) => [...word].length > half)) return [plain];
	const mark = (numeral ? numeral + ' ' : '') + '\u25ba';
	const beside = wrap(sub, room);
	// (the name, a line, then what it does, ending in the numeral and pointer: on a line of their own if need be)
	const under2 = lines.length * 2 + 1;
	const own = [...beside[beside.length - 1]].length + 1 + [...mark].length > room ? 1 : 0;
	const h = Math.max(INITIAL_H, under2 + beside.length + own);
	return [{
		...plain,
		larger: {
			h,
			draw: (c) => {
				const tx = c.x + t.w + 1;
				paintInitial(c.g, c.x, c.y, t.cap, n % 2 ? 'blue' : 'red', name);
				lines.forEach((l, k) => [...l].forEach((ch, i) => c.g.big(tx + i * 2, c.y + k * 2, ch, c.ink('plain'))));
				beside.forEach((l, k) => c.g.text(tx, c.y + under2 + k, l, c.ink('dim')));
				c.g.text(c.x + c.w - [...mark].length, c.y + under2 + beside.length - 1 + own, mark, c.ink('rubric'));
				c.hit({ x: c.x, y: c.y, w: c.w, h }, act);
			}
		}
	}];
}

/** A gold rule across the middle of the leaf, dotted away at its ends, a red lozenge between two curls at its heart. */
function flourish(c: Ctx, y: number) {
	const arm = '· - ' + '─'.repeat(7), end = '─'.repeat(7) + ' - ·', heart = ' ~ ♦ ~ ';
	const x = c.x + Math.floor((c.w - arm.length - heart.length - end.length) / 2);
	c.g.text(x, y, arm, 6);
	c.g.text(x + arm.length, y, heart, 8);
	c.g.text(x + arm.length + heart.length, y, end, 6);
}

/** The space between two of a leaf's choices: a line; where the page has room, three, a flourish across the middle one. */
export const choiceGap = (): Row => ({ ...blank(), spare: { h: 3, draw: (c) => flourish(c, c.y + 1) } });

/** Between a heading and the first choice under it: a line more, where the page has room. */
export const headingGap = (): Row => ({ ...blockRow(0, () => {}), plain: { k: 'none' }, spare: { h: 1, draw: () => {} } });

/** The head of the home page: the logo, and the book's name lettered under it. Small screens get the logo at half size. */
export function titleRow(word = 'Grimoire'): Row {
	const L = logo();
	const big = (term?.rows ?? 0) >= 44 + L.h, none = (term?.rows ?? 99) < 36;
	const h = none ? 7 : (big ? L.h + 1 : Math.ceil(L.h / 2) + 1) + 7;
	return blockRow(h, (c) => {
		let y = c.y;
		if (none) { /* a short screen: the lettered name alone */ }
		else if (big) {
			// Each pixel two cells wide, so it is square; each colour its ground and its own glyph.
			const lx = c.x + Math.floor((c.w - L.w * 2) / 2);
			for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) {
				const rgb = L.px[j][i];
				if (!rgb) continue;
				const bg = quant(rgb), fg = quant(rgb.map((v) => (v > 128 ? v * 0.7 : v * 1.6 + 20))), gl = L.glyph(rgb);
				c.g.set(lx + i * 2, y + j, gl, fg, bg);
				c.g.set(lx + i * 2 + 1, y + j, gl, fg, bg);
			}
			y += L.h + 1;
		} else {
			// Half size: two pixels a cell, the upper one the glyph's ink, the lower its ground.
			const lx = c.x + Math.floor((c.w - L.w) / 2);
			for (let j = 0; j < L.h; j += 2) for (let i = 0; i < L.w; i++) {
				const top = L.px[j][i], bot = L.px[j + 1]?.[i] ?? null;
				if (top || bot) c.g.set(lx + i, y + j / 2, '▀', top ? quant(top) : 0, bot ? quant(bot) : 0);
			}
			y += Math.ceil(L.h / 2) + 1;
		}
		if (word === 'Grimoire') scriptTitle(c.g, c.x, c.w, y);
		else lettering(c.g, c.x + Math.floor((c.w - letteringWidth(word, TITLE_FACE)) / 2), y, word, TITLE_FACE);
	}, 'title');
}

/**
 * A lowercase hand, five rows: a row above for the dot of the i, four for the letters. Strokes
 * are filled cells like the capitals, so it reads at a phone's size; the slant is added as it
 * is drawn.
 */
const SCRIPT: Record<string, string[]> = {
	r: ['....', '#.##', '##..', '#...', '#...'],
	i: ['.#.', '...', '##.', '.#.', '.##'],
	m: ['.....', '##.#.', '#.#.#', '#.#.#', '#.#.#'],
	o: ['....', '.##.', '#..#', '#..#', '.##.'],
	e: ['....', '.##.', '####', '#...', '.###']
};

/**
 * The book's name as a scribe would head a page: an illuminated capital G, rubricated in its
 * brass frame, and the rest of the word running on beside it in a lowercase hand.
 */
function scriptTitle(g: Grid, x0: number, w: number, y: number) {
	const rest = [...'rimoire'];
	// The hand leans a little: its upper half sits one column to the right of its foot.
	const SLANT = 1;
	const lean = (j: number) => (j <= 2 ? SLANT : 0);
	const restW = rest.reduce((k, ch) => k + SCRIPT[ch][0].length + 1, -1) + SLANT;
	const capW = 9, total = capW + 1 + restW;
	const x = x0 + Math.max(0, Math.floor((w - total) / 2));
	// The capital: a plate of red in a brass double rule, the letter in bone with its corners cut.
	g.fill({ x, y, w: capW, h: 7 }, ' ', 4, 8);
	g.box({ x, y, w: capW, h: 7 }, 6, 8, '', 6, 'double');
	TITLE_FACE.G.forEach((ln, j) => [...ln].forEach((p, i) => {
		if (p === '#') g.set(x + 2 + i, y + 1 + j, '%', 5, 4);
		else if (p === '/' || p === '\\') g.set(x + 2 + i, y + 1 + j, p, 8, 4);
	}));
	// The hand, standing on the capital's foot, in bone with the grain of the ink in it.
	let sx = x + capW + 1;
	for (const ch of rest) {
		SCRIPT[ch].forEach((ln, j) => [...ln].forEach((p, i) => { if (p === '#') g.set(sx + i + lean(j), y + 1 + j, ':', 3, 4); }));
		sx += SCRIPT[ch][0].length + 1;
	}
	sx += SLANT - 1;
	// A hairline flourish under the word, ending in a small lozenge.
	for (let k = x + capW + 1; k < sx - 1; k++) g.set(k, y + 6, '~', 6);
	g.set(sx - 1, y + 6, '♦', 8);
}


/**
 * A text field: tap it to type; the hidden input echoes into these cells. With `live`, every
 * keystroke is handed on as it is typed (a search that narrows as you go), not only the last.
 */
function fieldPainted(id: string, label: string, value: string, set: (v: string) => void, max = 14, placeholder = '', live?: (v: string) => void): Row {
	if (live) liveFields.set(id, live); else liveFields.delete(id);
	return blockRow(3, (c) => {
		const active = term?.editing && fieldId === id;
		const shown = active ? term!.entry : value;
		c.g.fill({ x: c.x, y: c.y, w: c.w, h: 3 }, ' ', 4, 1);
		c.g.box({ x: c.x, y: c.y, w: c.w, h: 3 }, active ? 6 : 3, 1, label, 8, 'single');
		const room = c.w - 4;
		const view = [...shown].slice(-room).join('');
		if (view) c.g.text(c.x + 2, c.y + 1, view, 5, 1);
		else c.g.text(c.x + 2, c.y + 1, placeholder, 3, 1);
		if (active) c.g.set(c.x + 2 + [...view].length, c.y + 1, '_', 6, 1);
		c.hit({ x: c.x, y: c.y, w: c.w, h: 3 }, () => {
			fieldId = id;
			term?.startEntry(value, max, (v) => { if (v !== null) set(v); term?.draw(); }, label || placeholder);
		});
	});
}
let fieldId = '';
/** Fields that hear each keystroke. The grid's hidden input is its own; its input events bubble up to here. */
const liveFields = new Map<string, (v: string) => void>();
if (typeof document !== 'undefined') document.addEventListener('input', () => {
	if (term?.editing) liveFields.get(fieldId)?.(term.entry);
});

/**
 * The corners of a panel: small gilt bosses, as on the corners of a bound book,
 * in place of the plain joins.
 */
function cornerBosses(g: Grid, x0: number, y: number, width: number) {
	g.set(x0, y, '◘', 6, 0);
	g.set(x0 + width - 1, y, '◘', 6, 0);
}


/** Stamp one row at (x, y); returns nothing. */
function drawRow(g: Grid, r: Row, x0: number, y: number, width: number, h: number, ink: (t: Tone | undefined) => number) {
	const ctx: Ctx = { g, x: x0, y, w: width, ink, hit: (rc, fn) => g.hit(rc, fn) };
	// On a leaf of the book there are no boxes: a heading is written in red, centred, with a
	// flourish each side, and the words below it stand on the page.
	const book = isBook();
	if (book && (r.cls === 'frame-top' || r.cls === 'frame-bot')) {
		if (r.block) return r.block.draw(ctx);
		const t = r.cls === 'frame-top' && r.segs[0] && !isButton(r.segs[0]) ? r.segs[0].t : '';
		if (t) {
			// A rubric, set at the left of the text like a heading in a book, a flourish after it.
			g.text(x0, y, t, 8);
			g.text(x0 + [...t].length + 1, y, '~~', 6);
		}
		return;
	}
	// A panel is a leaf of vellum in a gold double rule, its title rubricated on the rule between two lozenges.
	if (r.cls === 'frame-top') {
		g.set(x0, y, '╔', 6, 0);
		for (let i = 1; i < width - 1; i++) g.set(x0 + i, y, '═', 6, 0);
		g.set(x0 + width - 1, y, '╗', 6, 0);
		cornerBosses(g, x0, y, width);
		const t = r.segs[0] && !isButton(r.segs[0]) ? r.segs[0].t : '';
		if (t) {
			const tx = x0 + 2;
			g.text(tx, y, '╡ ', 6, 0);
			g.text(tx + 2, y, t, 5, 0);
			g.text(tx + 2 + [...t].length, y, ' ╞', 6, 0);
		}
		return;
	}
	if (r.cls === 'frame-bot') {
		g.set(x0, y, '╚', 6, 0);
		for (let i = 1; i < width - 1; i++) g.set(x0 + i, y, '═', 6, 0);
		g.set(x0 + width - 1, y, '╝', 6, 0);
		cornerBosses(g, x0, y, width);
		return;
	}
	const inPanel = !!r.cls?.includes('frame-mid') && !book;
	if (inPanel) g.fill({ x: x0 + 1, y, w: width - 2, h }, ' ', 4, 1);
	const sides = () => { if (inPanel) for (let j = 0; j < h; j++) { g.set(x0, y + j, '║', 6, 0); g.set(x0 + width - 1, y + j, '║', 6, 0); } };
	if (r.block) {
		// A block inside a frame sits within the side rules.
		const inFrame = r.cls?.includes('frame-mid');
		r.block.draw(inFrame ? { ...ctx, x: x0 + 2, w: width - 4 } : ctx);
		if (inFrame) sides();
		return;
	}
	let x = x0;
	// Words beside buttons sit on the buttons' middle line, level with their labels.
	const ty = h === 3 ? y + 1 : y;
	for (const s of r.segs) {
		const w = segWidth(s);
		if (isButton(s)) drawButton(ctx, x, y, w, s);
		else {
			const text = s.data ? dynamic(s.data) ?? s.t : s.t;
			g.text(x, ty, text, ink(s.tone));
		}
		x += w;
	}
	sides();
}

const inFrame = (r: Row | undefined) => !!r?.cls?.includes('frame-mid');

/**
 * Split lines into pages. A panel that fits on a page is kept together;
 * a long one runs on to the next page, closed by a rule at the foot of one
 * and reopened at the head of the next, so no page is left half empty.
 */
export function paginate(rows: Row[], avail: number, leaves = false): { from: number; to: number }[] {
	const pages: { from: number; to: number }[] = [];
	let from = 0, used = 0;
	for (let i = 0; i < rows.length; i++) {
		const r = rows[i], h = lineH(r);
		// The right-hand leaf starts here (on the open book only).
		if (r.cls === 'leaf-break') {
			if (leaves && pages.length % 2 === 0) { pages.push({ from, to: i }); from = i + 1; used = keepH(rows); }
			continue;
		}
		// (a space not yet opened takes no part in where the pages break)
		if (!h && r.spare) continue;
		let need = h + (inFrame(r) ? 1 : 0);
		if (r.cls === 'frame-top') {
			let whole = 0;
			for (let j = i; j < rows.length; j++) { whole += lineH(rows[j]); if (rows[j].cls === 'frame-bot') break; }
			// Keep it whole if it fits on a page and would not leave much of this one empty; else start it here if a row of it fits.
			need = whole <= avail && avail - used < 8 ? whole : h + lineH(rows.slice(i + 1).find((next) => lineH(next)) ?? r) + 1;
		}
		if (used > 0 && used + need > avail) {
			pages.push({ from, to: i });
			from = i;
			used = keepH(rows) + (inFrame(r) ? 1 : 0);
		}
		used += h;
	}
	pages.push({ from, to: rows.length });
	return pages;
}

/** A line with nothing on it. */
const isGap = (r: Row) => !r.block && !r.cls && r.segs.every((s) => !isButton(s) && !s.t.trim());
/**
 * The pages of a screen `high` lines tall: whole if it fits (or lies on two leaves), else with room for the
 * page-turns. A long screen whose last row is its way back and on (`ways`) turns through what stands above
 * that row, and the ways go on the page-turns: the first page's left corner goes back, the last one's right
 * corner goes on, so the two corners are always the way back and the way on.
 */
export function pagesFor(rows: Row[], high: number, top: number, foot: number, leaves: boolean): { pages: { from: number; to: number }[]; turns: boolean; ways?: { back?: Button; on?: Button } } {
	const total = rows.reduce((a, r) => a + lineH(r), 0);
		// A page written whole starts `top` lines down and, like one with page-turns, stops `foot` short of the screen's
		// end: nothing goes below the rule at the foot of a leaf, where the figures stand. (An open book has two leaves.)
		const room = high - top - foot;
		const pages = paginate(rows, room, leaves);
		if (total <= room && pages.length <= (leaves ? 2 : 1)) return { pages, turns: false };
	const avail = high - top - 3 - foot;
	const ways = rows[rows.length - 1]?.foot;
	if (ways) {
		let n = rows.length - 1;
		while (n > 0 && isGap(rows[n - 1])) n--;
		const body = paginate(rows.slice(0, n), avail, leaves);
		// (an open book with only its two leaves has no page-turns: its ways stay where they are written)
		if (!leaves || body.length > 2) return { pages: body, turns: true, ways };
	}
	return { pages: paginate(rows, avail, leaves), turns: true };
}

/** The lines kept clear at the foot of a leaf for the animals painted there (the tallest, and its ground). */
const ANIMALS = 11;

/**
 * Letter a leaf of the book's titles where it will bear them without costing a turn of the page: no more
 * pages than it had, nothing moved to a later page, and room still left at the foot of a lettered page for
 * its animals. The titles of a page are lettered together, so they match; if they will not all go, the
 * first of them alone, else the rest. Where they all go and there is still room, the spaces between them
 * are opened too (see choiceGap). A page's own heading left plain is written double size without its
 * initial if that will go, so it is never the smallest title on the leaf.
 */
export function enlarge(rows: Row[], high: number, leaves = false): Row[] {
	const titles = rows.flatMap((r, i) => (r.larger ? [i] : []));
	if (!titles.length) return rows;
	const gaps = rows.flatMap((r, i) => (r.spare ? [i] : []));
	// (a player's own card has no animals to keep room for)
	const keep = rows.some((r) => r.cls?.startsWith('illum-')) ? 0 : ANIMALS;
	// (the book's writing starts a line down and stands two clear of the foot: see drawLayer)
	const lay = (rs: Row[]) => {
		const { pages, turns } = pagesFor(rs, high, 1, 2, leaves);
		const of: number[] = [];
		pages.forEach((p, k) => { for (let i = p.from; i < p.to; i++) of[i] = k; });
		return { pages, of, room: (turns ? high - 6 : high - 3) - keep };
	};
	const base = lay(rows);
	const take = (rs: Row[], which: number[], form: 'larger' | 'spare' | 'compact' = 'larger'): Row[] => {
		const out = [...rs];
		for (const i of which) out[i] = { ...out[i], block: rows[i][form] };
		return out;
	};
	const holds = (rs: Row[], which: number[], more = 0) => {
		const t = lay(rs);
		if (t.pages.length > base.pages.length || base.of.some((k, i) => k !== undefined && t.of[i] > k)) return false;
		return which.every((i) => {
			const p = t.pages[t.of[i]];
			let used = (p.from > 0 ? keepH(rs) : 0) + (inFrame(rs[p.from]) ? 1 : 0);
			for (let j = p.from; j < p.to; j++) used += lineH(rs[j]);
			return used <= t.room + more;
		});
	};
	let out = rows;
	base.pages.forEach((_, k) => {
		const on = titles.filter((i) => base.of[i] === k);
		for (const which of [on, on.slice(0, 1), on.slice(1)]) {
			if (!which.length) continue;
			const next = take(out, which);
			if (holds(next, which)) { out = next; break; }
		}
		for (const i of on) {
			if (!rows[i].compact || out[i] !== rows[i]) continue;
			const next = take(out, [i], 'compact');
			if (holds(next, [i], keep ? 2 : 0)) out = next;
		}
		const between = gaps.filter((i) => base.of[i] === k);
		if (between.length && on.every((i) => out[i].block === rows[i].larger)) {
			const next = take(out, between, 'spare');
			// (the room kept for the animals is two lines more than the tallest stands: a space may have those)
			if (holds(next, between, keep ? 2 : 0)) out = next;
		}
	});
	return out;
}

function drawLayer(g: Grid, key: unknown, ink: (t: Tone | undefined) => number, sheet = false) {
	const L = layers.get(key)!;
	const rows = L.shown ?? L.rows;
	const barH = 3;
	// On a leaf of the book the writing starts a line down, under the gold rule round the text.
	const top = isBook() && !sheet ? 1 : 0;
	// ...and its page-turns stand clear of the rule at the foot.
	const foot = isBook() && !sheet ? 2 : 0;
	const half = sheet ? 0 : spreadOf(g, L.width);
	const { pages, ways } = pagesFor(rows, g.rows, top, foot, !!half);
	L.page = Math.max(0, Math.min(L.page, pages.length - 1));
	if (half) return drawSpread(g, key, L, rows, pages, half, top, foot, ink, ways);
	const x0 = Math.max(0, Math.floor((g.cols - L.width) / 2));
	let y = top + (sheet ? 0 : illumPad(g, rows));
	const p = pages[L.page];
	if (sheet) {
		let h = 0;
		for (let i = p.from; i < p.to; i++) h += lineH(rows[i]);
		if (p.from > 0) h += keepH(rows);
		// (a sheet with ways at its foot takes the whole screen, so they stand where the thumbs are)
		if (rows[rows.length - 1]?.foot) h = g.rows;
		g.fill({ x: Math.max(0, x0 - 1), y: 0, w: Math.min(g.cols, L.width + 2), h: Math.min(g.rows, h + 2) }, ' ', 4, 0);
		if (pages.length > 1 || ways) g.fill({ x: 0, y: g.rows - barH, w: g.cols, h: barH }, ' ', 4, 0);
	}
	if (p.from > 0 && keepH(rows)) { drawRow(g, rows[0], x0, y, L.width, keepH(rows), ink); y += keepH(rows); }
	// A panel carried over from the page before: its rule again, its title marked as continued.
	if (inFrame(rows[p.from])) {
		let k = p.from;
		while (k > 0 && rows[k].cls !== 'frame-top') k--;
		const t = rows[k].segs[0] && !isButton(rows[k].segs[0]) ? (rows[k].segs[0] as Text).t : '';
		drawRow(g, { segs: [txt(t ? t + ' (cont.)' : '')], cls: 'frame-top' }, x0, y++, L.width, 1, ink);
	}
	for (let i = p.from; i < p.to; i++) {
		const h = lineH(rows[i]);
		if (pages.length === 1 && (!sheet || rows[i].foot)) y = pinned(rows[i], y, g.rows - foot);
		drawRow(g, rows[i], x0, y, L.width, h, ink);
		y += h;
	}
	if (inFrame(rows[p.to - 1])) drawRow(g, { segs: [], cls: 'frame-bot' }, x0, y, L.width, 1, ink);
	if (pages.length > 1 || ways) {
		const by = g.rows - barH - foot;
		const w = Math.min(g.cols, Math.max(L.width, 30));
		const bx = Math.floor((g.cols - w) / 2);
		const ctx: Ctx = { g, x: bx, y: by, w, ink, hit: (r, fn) => g.hit(r, fn) };
		const first = L.page === 0, last = L.page === pages.length - 1;
		const back: Button | undefined = !first ? { label: '< Back', act: () => { L.page--; term?.draw(); }, style: 'quiet' }
			: ways ? ways.back : { label: '< Back', act: () => {}, disabled: true };
		const on: Button | undefined = !last ? { label: 'Next >', act: () => { L.page++; term?.draw(); }, style: 'primary' }
			: ways ? ways.on : { label: 'Next >', act: () => {}, disabled: true };
		drawWays(ctx, bx, by, w, back, on);
		// (the page's number between them, where they leave it room)
		const mid = `${L.page + 1}/${pages.length}`, mx = bx + Math.floor((w - mid.length) / 2);
		if (pages.length > 1 && Array.from({ length: mid.length + 2 }, (_, i) => g.get(mx - 1 + i, by + 1)).every((cl) => cl?.ch === ' ' || (cl && '.,\'`'.includes(cl.ch)))) g.text(mx, by + 1, mid, 3);
		pagesOf.set(key, pages.length);
	} else pagesOf.set(key, 1);
}
const pagesOf = new Map<unknown, number>();

/**
 * An illuminated page (a player's card) that does not fill the leaf stands in the middle of it, above the
 * roundel at its foot: the lines it is moved down by.
 */
function illumPad(g: Grid, rows: Row[]): number {
	if (!rows.some((r) => r.cls?.startsWith('illum-'))) return 0;
	const total = rows.reduce((k, r) => k + lineH(r), 0);
	return Math.max(0, Math.floor((g.rows - 1 - total - 9) / 2));
}

/**
 * The book lying open on a wide screen: a long page's pages two at a time, left leaf and right, the
 * page-turns at the foot of each; a short page on the left-hand leaf, so the writing never jumps
 * from one leaf to the other as a page grows or shrinks.
 */
function drawSpread(g: Grid, key: unknown, L: Layer, rows: Row[], pages: { from: number; to: number }[], half: number, top: number, foot: number, ink: (t: Tone | undefined) => number, ways?: { back?: Button; on?: Button }) {
	const multi = pages.length > 1;
	// Two pages are the two leaves at once: no page-turns, and each leaf's foot row stays at its foot.
	const turns = pages.length > 2;
	L.page = multi ? L.page & ~1 : 0;
	const leaves: [boolean, { from: number; to: number } | undefined][] = multi ? [[true, pages[L.page]], [false, pages[L.page + 1]]] : [[true, pages[0]]];
	for (const [left, p] of leaves) {
		if (!p) continue;
		const x0 = leafText({ x: left ? 0 : half, w: left ? half : g.cols - half, mirror: left }, L.width);
		let y = top;
		if (p.from > 0 && keepH(rows)) { drawRow(g, rows[0], x0, y, L.width, keepH(rows), ink); y += keepH(rows); }
		if (inFrame(rows[p.from])) {
			let k = p.from;
			while (k > 0 && rows[k].cls !== 'frame-top') k--;
			const t = rows[k].segs[0] && !isButton(rows[k].segs[0]) ? (rows[k].segs[0] as Text).t : '';
			drawRow(g, { segs: [txt(t ? t + ' (cont.)' : '')], cls: 'frame-top' }, x0, y++, L.width, 1, ink);
		}
		for (let i = p.from; i < p.to; i++) { const h = lineH(rows[i]); if (!turns) y = pinned(rows[i], y, g.rows - foot); drawRow(g, rows[i], x0, y, L.width, h, ink); y += h; }
		if (inFrame(rows[p.to - 1])) drawRow(g, { segs: [], cls: 'frame-bot' }, x0, y, L.width, 1, ink);
	}
	pagesOf.set(key, pages.length);
	if (!turns) return;
	const by = g.rows - 3 - foot;
	const ctx: Ctx = { g, x: 0, y: by, w: g.cols, ink, hit: (r, fn) => g.hit(r, fn) };
	const lx = leafText({ x: 0, w: half, mirror: true }, L.width), rx = leafText({ x: half, w: g.cols - half, mirror: false }, L.width);
	const first = L.page === 0, last = L.page + 2 >= pages.length;
	const back: Button | undefined = first && ways ? ways.back : { label: '< Back', act: () => { L.page -= 2; term?.draw(); }, disabled: first, style: 'quiet' };
	const on: Button | undefined = last && ways ? ways.on : { label: 'Next >', act: () => { L.page += 2; term?.draw(); }, disabled: last, style: last ? 'quiet' : 'primary' };
	if (back) drawButton(ctx, lx, by, Math.max(12, segWidth(back) + 2), back);
	if (on) drawButton(ctx, rx + L.width - Math.max(12, segWidth(on) + 2), by, Math.max(12, segWidth(on) + 2), on);
	g.text(lx + L.width - 4, by + 1, String(L.page + 1), 3);
	if (pages[L.page + 1]) g.text(rx + 2, by + 1, String(L.page + 2), 3);
}

/**
 * A list to tick, set close: a line an item, in columns, a mark before each (■ on, ○ off), the
 * whole line tapped to tick it. For long lists of choices where a button each would take pages.
 */
export function tickGrid(items: { label: string; on: boolean; tone?: Tone; pic?: string; act: () => void }[], cols = 0, width = COLS): Row[] {
	// (three columns on a desktop, two on a phone)
	cols ||= wideScreen() ? 3 : 2;
	const rows: Row[] = [];
	for (let k = 0; k < items.length; k += cols) {
		const line = items.slice(k, k + cols);
		// (a line each on a desktop; on a phone a line and a space, so a thumb finds it)
		const h = wideScreen() ? 1 : 2;
		rows.push(blockRow(h, (c) => {
			const w = Math.floor(Math.min(c.w, width) / cols);
			line.forEach((it, i) => {
				const x = c.x + i * w;
				c.g.set(x, c.y, it.on ? '■' : '○', it.on ? 8 : 3);
				c.g.text(x + 2, c.y, [...it.label].slice(0, w - 3).join(''), c.ink(it.tone));
				c.hit({ x, y: c.y, w: w - 1, h }, it.act);
			});
		}));
	}
	rows.forEach((r, i) => { r.plain = i ? { k: 'none' } : { k: 'ticks', items }; });
	return rows;
}

/**
 * The circle the table is set by: a plate for each player, clockwise from the Storyteller at six o'clock, tapped to pick them up or
 * to seat the one picked there. `centre` is written in the middle.
 */
export function seatingRow(seats: { name: string; dim?: boolean }[], picked: number, centre: string[], tap: (i: number) => void, width = INNER): Row {
	const ring = () => plateRing(seats.length, width, screenRows());
	const made = blockRow(ring().h, (c) => {
		const { tw, h, places } = ring(), left = c.x + Math.floor((c.w - width) / 2);
		centre.forEach((l, i) => c.g.text(c.x + Math.floor((c.w - [...l].length) / 2), c.y + Math.floor((h - centre.length) / 2) + i, l, c.ink('dim')));
		seats.forEach((s, i) => {
					const long = [...s.name].length, name = long > tw - 1 ? [...s.name].slice(0, tw - 2).join('') + '.' : s.name;
					drawButton(c, left + places[i].x, c.y + places[i].y, tw, btn(name, () => tap(i), { style: i === picked ? 'on' : s.dim ? 'quiet' : undefined }));
				});
				youMark(c.g, c.x + Math.floor(c.w / 2), c.y + Math.max(0, ...places.map((p) => p.y)) - 1, c.ink('gold'));
	});
	// (the height is asked for as the page is laid out: by then the screen has been fitted)
	Object.defineProperty(made.block!, 'h', { get: () => ring().h, enumerable: true });
	made.plain = { k: 'circle', middle: centre, seats: seats.map((q, id) => ({ id, name: q.name, role: q.dim ? 'away' : '', tone: 'dim' as const, notes: [], dead: false, look: id === picked ? 'on' as const : undefined })), tap };
	return made;
}

/** "you" at the foot of a circle, where the one looking sits: only where nothing else is written. */
export function youMark(g: Grid, cx: number, y: number, fg: number) {
	const word = '(you)', x = cx - 2;
	if ([...word].every((_, i) => ' .,\'`·+'.includes(g.get(x + i, y)?.ch ?? '#'))) g.text(x, y, word, fg);
}

/** A line of text on the middle of a 3-high row, with buttons at its right end. */
export function listRow(text: string, tone: Tone | undefined, buttons: Button[], width = INNER): Row {
	return as({ k: 'list', text, tone, buttons }, blockRow(3, (c) => {
		const bw = buttons.reduce((a, b) => a + segWidth(b) + 1, 0);
		c.g.text(c.x, c.y + 1, [...text].slice(0, Math.max(0, Math.min(width, c.w) - bw)).join(''), c.ink(tone));
		let x = c.x + c.w - bw + 1;
		for (const b of buttons) { drawButton(c, x, c.y, segWidth(b), b); x += segWidth(b) + 1; }
	}));
}

export interface Tab { label: string; on: boolean; act: () => void }

/**
 * A strip of book tabs standing on the page's edge, three rows tall so a
 * thumb finds them. The open tab is a rubric plate in a gold rule whose foot
 * opens into the page; the others are vellum, their first letters in red.
 */
function tabStripPainted(tabs: Tab[], width = COLS): Row {
	return blockRow(3, (c) => {
		const g = c.g;
		const w = Math.min(width, c.w);
		const x0 = c.x + Math.floor((c.w - w) / 2);
		// The spare columns are shared out, so every label sits in the middle of its tab.
		const bare = tabs.reduce((k, t) => k + [...t.label].length + 2, 0);
		const padn = Math.max(0, Math.min(4, Math.floor((w - bare) / tabs.length / 2) * 2));
		const gap = tabs.length > 1 && w - bare - padn * tabs.length >= tabs.length - 1 ? 1 : 0;
		const used = bare + padn * tabs.length + gap * (tabs.length - 1);
		let x = x0 + Math.max(0, Math.floor((w - used) / 2));
		if (isBook()) {
			// In the book the tabs are words above a gold rule, the open one a red silk ribbon, the
			// kind sewn in as a bookmark, hanging down over the rule.
			for (let xx = x0; xx < x0 + w; xx++) g.set(xx, c.y + 2, '─', 6, 0);
			for (const t of tabs) {
				const tw = [...t.label].length + padn + 2;
				const lx = x + 1 + padn / 2;
				// Each title highlighted (HL); the open one a ribbon of it hanging over the rule.
				g.fill({ x, y: c.y + 1, w: tw, h: 1 }, ' ', HL.fg, HL.bg);
				highlight(g, lx, c.y + 1, t.label);
				if (t.on) {
					g.fill({ x, y: c.y, w: tw, h: 1 }, ' ', HL.fg, HL.bg);
					// Its end cut in a swallowtail: the two edges run on, the middle stops half a line short.
					for (let i = 0; i < tw; i++) { if (i === 0 || i === tw - 1) g.set(x + i, c.y + 2, ' ', 0, HL.bg); else g.set(x + i, c.y + 2, '▀', HL.bg, 0); }
				}
				c.hit({ x, y: c.y, w: tw, h: 3 }, t.act);
				x += tw + gap;
			}
			return;
		}
		// The page's edge the tabs stand on.
		for (let xx = x0; xx < x0 + w; xx++) g.set(xx, c.y + 2, '═', 6, 0);
		for (const t of tabs) {
			const tw = [...t.label].length + padn + 2;
			const [fg, bg, edge] = t.on ? [0, 8, 6] : [5, 1, 2];
			g.fill({ x, y: c.y, w: tw, h: 2 }, ' ', fg, bg);
			g.set(x, c.y, t.on ? '╔' : '┌', edge, 0); g.set(x + tw - 1, c.y, t.on ? '╗' : '┐', edge, 0);
			for (let i = 1; i < tw - 1; i++) g.set(x + i, c.y, t.on ? '═' : '─', edge, 0);
			g.set(x, c.y + 1, t.on ? '║' : '│', edge, bg); g.set(x + tw - 1, c.y + 1, t.on ? '║' : '│', edge, bg);
			const lx = x + 1 + padn / 2;
			g.text(lx, c.y + 1, t.label, fg, bg);
			// The open tab has no foot: it runs into the page below.
			if (t.on) { g.set(x, c.y + 2, '╝', 6, 0); g.set(x + tw - 1, c.y + 2, '╚', 6, 0); for (let i = 1; i < tw - 1; i++) g.set(x + i, c.y + 2, ' ', 0, 0); }
			else { g.set(x, c.y + 2, '╧', 2, 0); g.set(x + tw - 1, c.y + 2, '╧', 2, 0); }
			c.hit({ x, y: c.y, w: tw, h: 3 }, t.act);
			x += tw + gap;
		}
	});
}

/**
 * The way back (Home, Back, Close): always the same button, the same size, at the top left of
 * the page, so a thumb finds it in one place on every screen.
 */
function navRowPainted(label: string, act: () => void, right?: Button): Row {
	const text = '‹ ' + label.replace(/^[<‹]\s*/, '');
	const lw = Math.max(10, segWidth(btn(text, act)) + 2);
	if (!right) return { ...buttonBlock([btn(text, act, { style: 'quiet', width: lw })]), cls: 'nav' };
	// A second quiet button at the right of the same line (the Credits mark on the first page).
	const rw = Math.max(10, segWidth(right) + 2);
	return blockRow(3, (c) => {
		drawButton(c, c.x, c.y, Math.min(lw, c.w), btn(text, act, { style: 'quiet' }));
		if (c.w >= lw + rw + 1) drawButton(c, c.x + c.w - rw, c.y, rw, { ...right, style: 'quiet' });
	}, 'nav');
}

/** An entry in a menu: its symbol and words, a dotted leader and a pointer; three lines tall, the whole of it tapped. */
function menuRowPainted(label: string, act: () => void): Row {
	return blockRow(3, (c) => {
		const face = faceOf({ label, act })[0];
		const text = face === label ? '  ' + label : face;
		c.g.text(c.x, c.y + 1, text, c.ink('plain'));
		for (let x = c.x + [...text].length + 1; x < c.x + c.w - 2; x += 2) c.g.set(x, c.y + 1, '·', c.ink('dim'));
		c.g.text(c.x + c.w - 1, c.y + 1, '►', c.ink('rubric'));
		c.hit({ x: c.x, y: c.y, w: c.w, h: 3 }, act);
	});
}

/**
 * An entry of a menu or a list, three lines tall and tapped anywhere: its symbol on a plate at the left,
 * its name, a line or two on what it is, and a pointer. `on` marks the one chosen; `danger` one to think
 * twice about.
 */
function entryRowPainted(icon: string | string[], label: string, sub: string, act: () => void, style?: 'on' | 'primary' | 'danger'): Row {
	// (with words under the name, a line more: both lie across the middle of the plate)
	const badge = typeof icon === 'string' ? null : icon;
	// (a badge's tile, and a line of page to part it from the next)
	const h = badge ? badge.length / 2 + 1 : sub ? 4 : 3;
	return blockRow(h, (c) => {
		const g = c.g, [fg, bg] = buttonInks(style ?? 'normal');
		const left = badge ? badge[0].length + 2 : 7;
		if (badge) stampPixels(g, c.x, c.y, emblemPixels(badge));
		else {
			for (let i = 0; i < 5; i++) {
				g.set(c.x + i, c.y, '▄', bg, g.get(c.x + i, c.y)?.bg ?? 0);
				for (let j = 1; j < h - 1; j++) g.set(c.x + i, c.y + j, ' ', fg, bg);
				g.set(c.x + i, c.y + h - 1, '▀', bg, g.get(c.x + i, c.y + h - 1)?.bg ?? 0);
			}
			g.set(c.x + 2, c.y + 1, icon as string, fg, bg);
			g.bold(c.x + 2, c.y + 1);
		}
		const room = c.w - left - 2, cut = (t: string) => [...t].slice(0, room).join('');
		const name = cut(label);
		g.text(c.x + left, c.y + 1, name, c.ink(style === 'on' ? 'gold' : style === 'danger' ? 'rubric' : 'plain'));
		for (let i = 0; i < [...name].length; i++) g.bold(c.x + left + i, c.y + 1);
		if (sub) wrap(sub, room).slice(0, 2).forEach((l, k) => g.text(c.x + left, c.y + 2 + k, cut(l), c.ink('dim')));
		g.text(c.x + c.w - 1, c.y + 1, '►', c.ink('rubric'));
		c.hit({ x: c.x, y: c.y, w: c.w, h }, act);
	});
}

/** An entry that turns something on and off where it stands, and opens nothing: as a real control it is a switch. */
export const switchRow = (r: Row, on: boolean): Row => { if (r.plain?.k === 'entry') r.plain = { ...r.plain, label: r.plain.label.replace(/: (on|off)$/, ''), style: undefined, on }; return r; };

/** A tile's pixels: its own greys in a book's palette, elsewhere the nearest inks. */
const emblemPixels = (rows: string[]): number[][] => rows.map((r) => [...r].map((ch) => (isBook() ? STONE_AT + Object.keys(STONE).indexOf(ch) : quant(STONE[ch]))));

/** A script's logo: its badge, and its name beside it in letters twice the size where they will go. */
export function scriptLogo(art: string[], name: string): Row {
	const w = art[0].length, h = art.length / 2;
	return as({ k: 'badge', art, name }, blockRow(h + 1, (c) => {
		stampPixels(c.g, c.x, c.y, emblemPixels(art));
		const x = c.x + w + 2, room = c.x + c.w - x, half = Math.floor(room / 2);
		const big = wrap(name, half);
		const fits = big.length * 2 <= h && !name.split(' ').some((word) => [...word].length > half);
		const lines = fits ? big : wrap(name, room).slice(0, h);
		const top = c.y + Math.floor((h - lines.length * (fits ? 2 : 1)) / 2);
		lines.forEach((l, k) => [...l].slice(0, fits ? half : room).forEach((ch, i) => {
			if (fits) c.g.big(x + i * 2, top + k * 2, ch, c.ink('gold'));
			else { c.g.set(x + i, top + k, ch, c.ink('gold')); c.g.bold(x + i, top + k); }
		}));
	}));
}

/** A run of buttons as one block row (wraps like buttonRows). */
function buttonBlockPainted(buttons: Button[], width = INNER, gap = 1): Row {
	const lines = buttonRows(buttons, width, gap);
	// (a run is as tall as its tallest button: a name that wraps makes its run taller)
	const hs = lines.map((r) => Math.max(3, ...r.segs.filter(isButton).map(buttonH)));
	return blockRow(hs.reduce((k, h) => k + h, 0) || 3, (c) => {
		let y = c.y;
		lines.forEach((r, i) => {
			let x = c.x;
			for (const s of r.segs) { if (isButton(s)) drawButton(c, x, y, segWidth(s), s); x += segWidth(s); }
			y += hs[i];
		});
	});
}

/** A bordered box with a few centred lines (a room code, a banner). */
function boxRowPainted(lines: string[], tone: Tone = 'gold', width = INNER): Row {
	return blockRow(lines.length + 2, (c) => {
		const w = Math.min(width, c.w), x0 = c.x + Math.floor((c.w - w) / 2);
		c.g.box({ x: x0, y: c.y, w, h: lines.length + 2 }, 2, 0, '', 2, 'double');
		lines.forEach((l, i) => c.g.text(x0 + Math.floor((w - [...l].length) / 2), c.y + 1 + i, l, c.ink(tone)));
	});
}

/** A small, steady hash of a cell, for textures that do not shimmer between frames. */
const cellHash = (x: number, y: number) => {
	let h = Math.imul(x * 374761393 + y * 668265263, 1274126177);
	h ^= h >>> 13;
	return (Math.imul(h, 1103515245) >>> 16) & 1023;
};
/** A number from a string, the same each time. */
const hashOf = (s: string) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;

/**
 * The ground under every page: soot-dark (or bone, by day) with a little grain, small
 * crosses set wide apart like nail-heads in a church door, and, low on the page where
 * nothing is written, a pentacle in its circle so faint you half see it. On a wide
 * screen the margins have a plain rule with a cross now and then.
 */
function ground(g: Grid, width: number, used = g.rows, reserve = 0, seed = '', leaves?: Leaf[]) {
	if (paletteKey() === 'cover') return; // the cover paints itself, every pixel (coverRow)
	if (paletteKey() === 'leather') return cover(g);
	if (isBook()) return folio(g, width, leaves ?? [{ x: 0, w: g.cols, mirror: false, used, reserve, seed, page: 0 }]);
	const night = !paletteKey().endsWith('-day');
	for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) {
		const h = cellHash(x, y);
		if (h < 40) g.set(x, y, h < 14 ? "'" : h < 30 ? '.' : '`', 1, 0);
		else if (y % 4 === 1 && (x + (y % 8 === 1 ? 0 : 6)) % 12 === 3) g.set(x, y, '+', 1, 0);
	}
	// The sigil: a five-pointed star drawn point by point inside its circle.
	const sig = night ? shade(9, 3) : 2;
	const cx = g.cols / 2, cy = g.rows * 0.74, ry = Math.min(g.rows * 0.2, g.cols / 4.4), rx = ry * 2;
	const dot = (x: number, y: number, ch: string) => { const c = g.get(Math.round(x), Math.round(y)); if (c) { c.ch = ch; c.fg = sig; } };
	for (let k = 0; k < 160; k++) { const a = (k / 160) * Math.PI * 2; dot(cx + rx * Math.cos(a), cy + ry * Math.sin(a), '.'); }
	const pts = Array.from({ length: 5 }, (_, k) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5; return [cx + rx * 0.95 * Math.cos(a), cy + ry * 0.95 * Math.sin(a)]; });
	for (let k = 0; k < 5; k++) {
		const [ax, ay] = pts[k], [bx, by] = pts[(k + 2) % 5];
		const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay) * 2));
		for (let t = 0; t <= n; t++) dot(ax + ((bx - ax) * t) / n, ay + ((by - ay) * t) / n, '.');
	}
	const spare = g.cols - width;
	if (spare < 8) return;
	const x0 = Math.floor(spare / 2);
	for (const mx of [x0 - 3, x0 + width + 2]) for (let y = 0; y < g.rows; y++) g.set(mx, y, y % 10 === 4 ? '+' : '|', 2, 0);
}

/**
 * The cover of a leather-bound book: the calf's grain, two blind-tooled rules round the
 * edge (pressed in, a shade darker than the leather), brass bosses at the corners, and a
 * tooled lozenge at the middle of each side.
 */
function cover(g: Grid) {
	for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) {
		const h = cellHash(x, y);
		if (h < 60) g.set(x, y, h < 25 ? '.' : h < 45 ? ',' : "'", 1, 0);
	}
	const W = g.cols, H = g.rows;
	for (const [i, ink] of [[0, 2], [2, 1]] as const) {
		g.box({ x: i, y: i, w: W - 2 * i, h: H - 2 * i }, ink, 0, '', ink, i ? 'single' : 'double');
	}
	for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) g.set(x, y, '◘', 6, 0);
	for (const [x, y] of [[Math.floor(W / 2), 0], [Math.floor(W / 2), H - 1], [0, Math.floor(H / 2)], [W - 1, Math.floor(H / 2)]]) g.set(x, y, '♦', 6, 0);
}

/** A page of the opened book: vellum, a fine grain, and nothing else behind the words. */
declare const __MARGINS__: Record<string, { w: number; h: number; px: (string | null)[][] }> | undefined;
declare const __MARGIN_THEMES__: Record<string, string[]> | undefined;

/** Up to three small beasts for the foot of a page of controls, by the page's name: the same each time it is turned to. */
export function beasts(theme: string, seed: string): Figure[] {
	const books = typeof __MARGIN_THEMES__ !== 'undefined' && __MARGIN_THEMES__ ? __MARGIN_THEMES__ : {}, luck = (n: string) => hashOf(seed + n);
	return (typeof __MARGINS__ !== 'undefined' && __MARGINS__ ? Object.entries(__MARGINS__) : [])
		.filter(([n]) => n.endsWith('-small') && (!books[n.replace(/-small$/, '')] || books[n.replace(/-small$/, '')].includes(theme)))
		.sort((a, b) => luck(a[0]) - luck(b[0])).slice(0, 3).map(([n, m]) => (luck(n + 'turn') & 1 ? mirrored(m) : m));
}

/** How light a colour (#rrggbb) is, 0-255. */
const darkness = (hex: string) => [0.299, 0.587, 0.114].reduce((k, f, i) => k + f * parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16), 0);

export type Figure = { w: number; h: number; px: (string | null)[][] };
/** A margin figure turned to face the other way: its own pixels, never another size. */
const mirrored = (m: Figure): Figure => ({ w: m.w, h: m.h, px: m.px.map((r) => [...r].reverse()) });

/** A smooth value noise, 0-1, for the vellum's mottling. */
function vnoise(x: number, y: number, seed: number): number {
	const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
	const r = (a: number, b: number) => (cellHash(a * 7 + seed * 131, b * 13 + seed) & 1023) / 1023;
	const sm = (t: number) => t * t * (3 - 2 * t);
	const top = r(xi, yi) + (r(xi + 1, yi) - r(xi, yi)) * sm(fx);
	const bot = r(xi, yi + 1) + (r(xi + 1, yi + 1) - r(xi, yi + 1)) * sm(fx);
	return top + (bot - top) * sm(fy);
}

let folioMemo: { key: string; px: Int16Array } | null = null;
/** The page shown is an illuminated one (a row of it marked illum-<side>): that side, or ''. Set by frame. */
let pageIllum = '';

/** A leaf of the book on the screen: where it stands, whether it is a left-hand one, how much of it is written on. */
interface Leaf { x: number; w: number; mirror: boolean; used: number; reserve: number; seed: string; page: number }
/** The number a leaf's own skin is drawn from: its screen's and its page's, so each page has its own. */
const skinOf = (l: Leaf) => hashOf(l.seed + '#' + l.page + (l.mirror ? '<' : ''));
/** Where the writing starts on a leaf. */
const leafText = (l: { x: number; w: number; mirror: boolean }, width: number) => l.x + (l.mirror ? Math.ceil : Math.floor)((l.w - width) / 2);
/** On a wide screen the book lies open, two leaves side by side: the width of each, or 0 for one leaf alone. */
const spreadOf = (g: Grid, width: number) => (isBook() && wideScreen() && g.cols >= 2 * (width + 12) ? Math.floor(g.cols / 2) : 0);
/** A desktop's screen, or a tablet on its side: wide enough, and wider than tall. */
const wideScreen = () => innerWidth >= 1000 && innerWidth > innerHeight * 1.25;

/**
 * A leaf of the opened book, drawn as pixels (two to a cell, top and bottom): vellum mottled and
 * foxed, darker at its edges and in the gutter where it is sewn into the binding, the edges of
 * the leaves beneath stacked at its fore-edge, an old water stain; round the text a ruled frame
 * of gold, in the margins a painted vine with leaves and flowers, and below the writing, where the
 * page is empty, a hare or two out of the margins of the old books. The words are written over all of it.
 */
function folio(g: Grid, width: number, leaves: Leaf[]) {
	const GW = g.cols, H = g.rows * 2;
	const yTop = 1, yBot = H - 3;
	const key = `${GW}x${H}:${width}:${JSON.stringify(leaves)}:${paletteKey()}:${pageIllum}`;
	// By candlelight the edges go to shadow; the gold, the vine and its flowers keep their colour. (The
	// skin's own tones are the palette's: see PAPER.)
	const C = paletteKey().endsWith('-night')
		? { stitch: [34, 24, 14], edge: [128, 108, 82], edge2: [106, 90, 70] }
		: { stitch: [70, 48, 30], edge: [180, 160, 128], edge2: [205, 190, 160] };
	if (!folioMemo || folioMemo.key !== key) {
		const px = new Int16Array(GW * H).fill(-1);
		for (const leaf of leaves) {
			const { w: W, used, reserve, seed } = leaf;
			const x0 = Math.floor((W - width) / 2), x1 = x0 + width - 1;
			// (a left-hand leaf is a right-hand one mirrored: its sewn edge on the right, by the spine)
			const paint = (x: number, y: number, ink: number) => { if (x >= 0 && y >= 0 && x < W && y < H) px[(leaf.mirror ? leaf.x + W - 1 - x : leaf.x + x) + y * GW] = ink; };
			const set = (x: number, y: number, rgb: number[]) => paint(x, y, quant(rgb));
			// This page's own skin: where its blotches fall and how broad they are, how light and how warm it is,
			// and whether a ring or a stain was left on it, and where.
			const mark = skinOf(leaf);
			const roll = (k: number) => cellHash(mark % 9973, ((mark >>> 13) % 977) + k * 61) / 1023;
			const ox = Math.floor(roll(1) * 700), oy = Math.floor(roll(2) * 700);
			const broad = 9 + roll(3) * 10, cast = (roll(4) - 0.5) * 0.4, warmAt = 0.64 + roll(5) * 0.2;
			const ringed = roll(6) < 0.45;
			const ringX = x0 + 6 + Math.floor(roll(7) * Math.max(1, width - 12)), ringY = 8 + Math.floor(roll(8) * Math.max(1, (H >> 1) - 16)), ringR = 6 + Math.floor(roll(9) * 7);
			const stained = roll(10) < 0.6;
			const stainX = W * (roll(11) < 0.7 ? 0.74 + roll(12) * 0.22 : 0.04 + roll(12) * 0.18), stainY = H * (0.08 + roll(13) * 0.84), stainR = 6 + roll(14) * 7;
			const foxed = 4 + roll(15) * 12;
			for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
				const inText = x >= x0 - 1 && x <= x1 + 1 && y > yTop && y < yBot;
				// (under the writing a tone to a whole cell, so no letter stands on two; the margins are finer)
				const j = inText ? y >> 1 : y >> 0, tall = inText ? 1 : 2;
				const blot = vnoise(x / broad + ox, j / (broad * 0.46 * tall) + oy, 11), mid = vnoise(x / 5 + ox, j / (2.5 * tall) + oy, 23);
				const fine = cellHash(x * 5 + 1 + ox, j * 9 + 2 + oy) / 1023, warm = vnoise(x / 19 + ox, j / (8 * tall) + oy, 37);
				let tint: Tint;
				if (inText) {
					const v = (blot - 0.5) * 1.2 + (mid - 0.5) * 0.6 + (fine - 0.5) * 0.35 + cast;
					const tones: Tint[] = ['shade', 'soft', 'base', 'pale', 'light'];
					let k = v < -0.46 ? 0 : v < -0.18 ? 1 : v < 0.26 ? 2 : v < 0.54 ? 3 : 4;
					const ring = Math.hypot(x - ringX, (j - ringY) * 2);
					if (ringed && Math.abs(ring - ringR) < 0.9 + (fine - 0.5)) k = Math.max(0, k - 1);
					tint = warm + (fine - 0.5) * 0.14 > warmAt && k < 4 ? (k < 2 ? 'deep' : 'warm') : tones[k];
				} else {
					// Worn and browned toward the edges and into the gutter.
					const rim = Math.min(x / 6, (W - 1 - x) / 4, y / 6, (H - 1 - y) / 6, 1);
					const gutter = x < 6 ? (6 - x) / 6 : 0;
					const worn = (1 - rim) * 0.8 + gutter * 0.8 + (blot - 0.5) * 0.8 + (mid - 0.5) * 0.4 + (fine - 0.5) * 0.4 + cast * 0.3;
					tint = worn > 1 ? 'worn' : worn > 0.55 ? 'edge' : worn > 0.2 ? 'deep' : worn > -0.15 ? 'shade' : warm > 0.55 ? 'warm' : 'soft';
					const sd = Math.hypot(x - stainX, (y - stainY) * 1.2);
					if (stained) { if (Math.abs(sd - stainR) < 0.9) tint = 'edge'; else if (sd < stainR && (tint === 'soft' || tint === 'shade')) tint = 'deep'; }
					if (cellHash(x * 3 + ox, y * 5 + oy) < foxed) tint = 'fox';
				}
				paint(x, y, paperAt(tint));
			}
			// Sewing: stitches down the gutter; the edges of the leaves beneath at the fore-edge and foot.
			for (let y = 6; y < H - 6; y += 7) set(1, y, C.stitch);
			for (let y = 0; y < H; y++) for (const d of [1, 2]) set(W - d, y, d === 1 ? C.edge : C.edge2);
			for (let x = 0; x < W; x++) set(x, H - 1, C.edge);
			// The text's frame: a ruled line of gold.
			const gold = [176, 136, 62];
			// (a column clear each side of the writing, so no line starts against the rule)
			for (let x = x0 - 2; x <= x1 + 2; x++) { set(x, yTop, gold); set(x, yBot, gold); }
			for (let y = yTop; y <= yBot; y++) { set(x0 - 2, y, gold); set(x1 + 2, y, gold); }
			// Down each side margin, the book's own ornament (its look, src/ui/theme.ts):
			//   medieval    a vine that sways, leaves on it, a flower every so often
			//   grimm       a briar: a dark stem set with thorns, haws red as blood, now and then a pale toadstool
			//   clockwork   a fine iron chain hung straight down, a brass cog on it here and there
			//   lovecraft   a tentacle, swaying, its suckers turned to the writing, an eye opening now and then
			const theme = themeOfKey(paletteKey());
			const FLOWERS = [[178, 52, 40], [104, 70, 120], [70, 96, 150]];
			const STEM: Record<string, number[]> = { medieval: [90, 110, 60], grimm: [74, 54, 42], clockwork: [64, 64, 70], lovecraft: [62, 98, 86] };
			/** The ornament running down from ya to yb at column mx; side 1 is a right-hand one (it turns its face to the left). */
			const ornament = (mx: number, side: number, ya: number, yb: number) => {
				const inward = side ? -1 : 1; // towards the writing
				for (let y = ya; y < yb; y++) {
					if (theme === 'grimm') {
						const x = mx + Math.round(Math.sin(y / 4 + side * 2) * 0.8 + Math.sin(y / 11) * 0.5);
						set(x, y, STEM.grimm);
						if (y % 4 === 1) set(x + (y % 8 === 1 ? 1 : -1), y, [116, 92, 68]);
						if (y % 19 === 9) { set(x + inward, y, [150, 28, 28]); set(x + inward, y + 1, [104, 18, 22]); set(x - inward, y - 2, [150, 28, 28]); }
						if (y % 43 === 30) { for (const dx of [-1, 0, 1]) set(x + inward * 2 + dx, y - 1, [214, 206, 190]); set(x + inward * 2, y, [182, 172, 152]); }
					} else if (theme === 'clockwork') {
						const x = mx;
						if (y % 3) set(x, y, STEM.clockwork); else { set(x - 1, y, STEM.clockwork); set(x + 1, y, STEM.clockwork); }
						if (y % 29 === 14) {
							for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2; set(x + Math.round(Math.cos(t) * 2), y + Math.round(Math.sin(t) * 2), [176, 136, 62]); }
							for (let a = 0; a < 6; a++) { const t = (a / 6) * Math.PI * 2; set(x + Math.round(Math.cos(t) * 3), y + Math.round(Math.sin(t) * 3), [140, 106, 44]); }
							set(x, y, [70, 54, 30]);
						}
					} else if (theme === 'lovecraft') {
						const x = mx + Math.round(Math.sin(y / 7 + side * 2) * 1.4);
						set(x, y, STEM.lovecraft); set(x - inward, y, [44, 72, 64]);
						if (y % 3 === 0) set(x + inward, y, [190, 146, 136]);
						if (y % 37 === 18) { for (const dx of [-1, 0, 1]) { set(x + dx, y - 1, [222, 214, 180]); set(x + dx, y + 1, [222, 214, 180]); } set(x - 1, y, [222, 214, 180]); set(x + 1, y, [222, 214, 180]); set(x, y, [30, 22, 18]); }
					} else {
						const x = mx + Math.round(Math.sin(y / 5 + side) * 0.9);
						set(x, y, STEM.medieval);
						if (y % 6 === 0) set(x + inward, y - 1, [110, 140, 70]);
						if (y % 6 === 3) set(x - inward, y - 1, [110, 140, 70]);
						if (y % 23 === 11) {
							const c = FLOWERS[(y + side) % FLOWERS.length];
							for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + dx, y + dy, dx || dy ? c : [212, 170, 70]);
						}
					}
				}
			};
			/** The look's small device, centred at (x, y): a flower, haws on a briar, a cog, an eye. */
			const device = (x: number, y: number, k = 0) => {
				if (theme === 'grimm') { for (const [dx, dy] of [[0, 0], [1, 1], [-1, 1]]) set(x + dx, y + dy, [150, 28, 28]); set(x, y - 1, [74, 54, 42]); set(x + 1, y - 1, [96, 120, 70]); }
				else if (theme === 'clockwork') { for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) set(x + dx, y + dy, [176, 136, 62]); for (const [dx, dy] of [[0, -2], [2, 0], [0, 2], [-2, 0]]) set(x + dx, y + dy, [140, 106, 44]); set(x, y, [70, 54, 30]); }
				else if (theme === 'lovecraft') { for (const dx of [-1, 0, 1]) { set(x + dx, y - 1, [222, 214, 180]); set(x + dx, y + 1, [222, 214, 180]); } set(x - 2, y, [62, 98, 86]); set(x + 2, y, [62, 98, 86]); set(x - 1, y, [222, 214, 180]); set(x + 1, y, [222, 214, 180]); set(x, y, [30, 22, 18]); }
				else { const c = FLOWERS[k % FLOWERS.length]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(x + dx, y + dy, c); set(x, y, [212, 170, 70]); }
			};
			for (const side of [0, 1]) {
				const mx = side ? x1 + 4 : 2;
				if (side ? mx > W - 3 : mx > x0 - 3) continue;
				// (an open book keeps its ornament to the outer margins: none down the spine)
				if (!side && leaves.length > 1) continue;
				ornament(mx, side, yTop + 2, yBot - 1);
			}
			// An illuminated page (a player's card): leaves along the rule at its head and foot, the look's device
			// thick on the margins' ornament.
			if (pageIllum) {
				const LEAF = theme === 'medieval' ? [110, 140, 70] : STEM[theme].map((v) => Math.min(255, v + 36));
				for (let x = x0; x <= x1; x++) {
					if (x % 3 === 0) { set(x, yTop - 1, LEAF); set(x + 1, yBot + 1, LEAF); }
				}
				// The look's device on the vine in each margin, at the frame's corners and down its sides: all of it
				// outside the gold rule, so nothing is drawn over the writing.
				for (const side of [0, 1]) {
					if (!side && leaves.length > 1) continue;
					const mx = side ? x1 + 4 : 2;
					if (side ? mx > W - 3 : mx > x0 - 3) continue;
					for (let y = yTop + 3; y <= yBot - 3; y += 14) device(mx, y, y + side);
					device(mx, yBot - 3, side);
				}
			}
			// Hares at the foot of the page, if the writing leaves room for them.
			// Which of them, and in what order, is the page's own: each page has its own, the same each time it is turned to.
			// (only the figures painted in this look's books: art/margins.json "themes")
			const books = typeof __MARGIN_THEMES__ !== 'undefined' && __MARGIN_THEMES__ ? __MARGIN_THEMES__ : {};
			const all = (typeof __MARGINS__ !== 'undefined' && __MARGINS__ ? Object.entries(__MARGINS__) : [])
				.filter(([name]) => { const b = books[name.replace(/-(small|tiny)$/, '')]; return !b || b.includes(theme); });
			const luck = (name: string) => [...(seed + name)].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;
			// A figure comes as drawn: large (hare) and, if its artist has made one, small (hare-small).
			const figures = new Map<string, { large?: Figure; small?: Figure }>();
			for (const [name, m] of all) { const small = name.endsWith('-small'), f = name.replace(/-small$/, ''); figures.set(f, { ...figures.get(f), [small ? 'small' : 'large']: m }); }
			// (the left-hand leaf of an open book takes them from the other end: its own, not the right's again)
			const M = [...figures.entries()].sort((a, b) => (luck(a[0]) - luck(b[0])) * (leaf.mirror ? -1 : 1));
			// (above the page-turns, if the page has them)
			const foot = yBot - reserve * 2;
			const free = foot - (used * 2 + 2);
			if (pageIllum) {
				// An illuminated page has no figures at its foot: the roundel drawn in the art editor
				// (art/ornaments.json), if it is on the pages, in its own colours.
				const r = ornamentArt('roundel');
				if (r && free >= r.length + 2) {
					const rx = Math.floor((x0 + x1 - r[0].length) / 2), ry = foot - 2 - r.length;
					r.forEach((row, j) => row.forEach((hex, i) => {
						if (!hex) return;
						const xx = rx + (leaf.mirror ? r[0].length - 1 - i : i), yy = ry + j;
						if (xx >= 0 && yy >= 0 && xx < W && yy < H) px[(leaf.mirror ? leaf.x + W - 1 - xx : leaf.x + xx) + yy * GW] = artInk(hex);
					}));
				}
			} else if (M.length && free >= 9) {
				// Small figures along the foot, three if three stand across the text, each turned its own way (its page's own
				// choice). Most pages use the small ones drawn in the art editor; where a page has room to spare (LOTS), the
				// large ones stand there. No figure is ever resized here: one with no small drawing, or too tall for the
				// room left, stays off the page.
				const LOTS = 60;
				const lots = free >= LOTS;
				const pick: Figure[] = [];
				let used2 = 0;
				for (const [name, { large, small }] of M) {
					if (pick.length === 3) break;
					const m = lots ? large ?? small : small;
					// (two pixels at least between each and the next)
					if (!m || m.h > free - 1 || used2 + m.w + 2 * pick.length > width) continue;
					pick.push(luck(name + 'turn') & 1 ? mirrored(m) : m);
					used2 += m.w;
				}
				const gap = Math.min(7, Math.max(2, Math.floor((width - used2) / (pick.length + 1))));
				const span = used2 + (pick.length - 1) * gap;
				let x = x0 + Math.max(0, Math.floor((width - span) / 2));
				const lit = paletteKey().endsWith('-night');
				for (const m of pick) {
					const top = foot - 2 - m.h;
					// By candlelight the faintest light lies round the figure, a pixel wide: enough to part it from the page.
					if (lit) for (let j = -1; j <= m.h; j++) for (let i = -1; i <= m.w; i++) {
						if (m.px[j]?.[i] || ![[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => m.px[j + dy]?.[i + dx])) continue;
						paint(x + (leaf.mirror ? m.w - 1 - i : i), top + j, paperAt('glow'));
					}
					// By candlelight the black ink lines would sink into the dark page: they are drawn in a lighter brown.
					// In its own colours, as the page paints them (paintedOn).
					m.px.forEach((row, j) => row.forEach((c, i) => {
						if (!c) return;
						const xx = x + (leaf.mirror ? m.w - 1 - i : i), yy = top + j;
						// (and where its outline is near black, by candlelight, that edge is drawn in a warm brown)
						const edge = lit && darkness(c) < 60 && [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => !m.px[j + dy]?.[i + dx]);
						if (xx >= 0 && yy >= 0 && xx < W && yy < H) px[(leaf.mirror ? leaf.x + W - 1 - xx : leaf.x + xx) + yy * GW] = edge ? paperAt('rim') : artInk(c);
					}));
					x += m.w + gap;
				}
				// The ground they stand on: a tendril of the margin's ornament.
				for (let xx = x0 + 2; xx < x1 - 1; xx++) set(xx, foot - 2 + (theme === 'clockwork' ? 0 : Math.round(Math.sin(xx / 3) * 0.6)), STEM[theme]);
			}
		}
		folioMemo = { key, px };
	}
	const px = folioMemo.px;
	// The grain of the skin under the writing: specks a shade off the page, thicker in soft patches.
	const GRAIN = ['.', ',', "'", '`'];
	// (each leaf's writing)
	const texts = leaves.map((l) => { const x0 = leafText(l, width); return { l, x0, x1: x0 + width - 1, own: skinOf(l) % 997 }; });
	for (let cy = 0; cy < g.rows; cy++) for (let x = 0; x < GW; x++) {
		const t = px[x + cy * 2 * GW], b = px[x + (cy * 2 + 1) * GW];
		if (t !== b) { g.set(x, cy, '▀', t, b); continue; }
		const lt = texts.find((k) => x >= k.l.x && x < k.l.x + k.l.w), own = lt?.own ?? 0;
		const h = cellHash(x * 7 + 3 + own, cy * 5 + 1);
		const grain = !!lt && t >= PAPER_AT && x >= lt.x0 && x <= lt.x1 && cy * 2 > yTop && cy * 2 < yBot && h < 12 + vnoise(x / 6 + own, cy / 3, 7) * 52;
		g.set(x, cy, grain ? GRAIN[h & 3] : ' ', paperAt('deep'), t);
	}
}

// ---- the cover --------------------------------------------------------------------------------

declare const __TITLE__: { w: number; h: number; a: number[][] } | undefined;

/**
 * Paint pixels as cells, two to a cell top and bottom (upper half block): `at(px, py)` gives a
 * pixel's ink, or null for none (the leather shows).
 */
function pixels(g: Grid, x0: number, y0: number, w: number, h: number, at: (px: number, py: number) => number | null) {
	for (let py = 0; py < h; py += 2) for (let px = 0; px < w; px++) {
		const top = at(px, py), bot = py + 1 < h ? at(px, py + 1) : null;
		if (top === null && bot === null) continue;
		const cx = x0 + px, cy = y0 + py / 2;
		if (top === bot) g.set(cx, cy, ' ', 0, top!);
		else g.set(cx, cy, top === null ? '▄' : '▀', top ?? bot!, top === null ? 0 : bot ?? 0);
	}
}

/**
 * The cover: the logo, and under it the name in black-letter, gilt and pressed into the calf
 * (a shadow below and right of each stroke), with blood on some of the letters and a few drips
 * from them, and old stains on the leather. A tap anywhere opens the book.
 */
export function coverRow(open: () => void): Row {
	return blockRow(term?.rows ?? 40, (c) => {
		const g = c.g, W = g.cols, H = g.rows;
		const L = logo();
		const T = typeof __TITLE__ !== 'undefined' && __TITLE__ ? __TITLE__ : null;
		const tw = T?.w ?? 0, th = T?.h ?? 0;
		// The logo as large as fits: S pixels to its pixel.
		// The cover carries the title alone; the logo waits for a better place.
		const S = 0;
		const logoRows = Math.ceil((L.h * S) / 2), titleRows = Math.ceil((th + 6) / 2);
		let y = Math.max(2, Math.floor((H - titleRows - 4) / 2) - 3);
		const lx = Math.floor((W - L.w * S) / 2);
		void lx; void logoRows;
		// On a desktop the book lies shut on a table, the cover the size of one of its pages (half the
		// screen, as the book open shows two, frame() setting finer cells so the title fits); on a phone
		// the cover is the screen.
		const wide = wideScreen(), CW = wide ? Math.floor(W / 2) : W, X0 = Math.floor((W - CW) / 2);
		// The leather itself, pixel by pixel: mottled calf, rubbed paler at its edges, two rules
		// blind-tooled into it, brass fittings at the corners, and old stains soaked in.
		pixels(g, 0, 0, W, H * 2, (gx, py) => {
			const HH = H * 2;
			if (gx < X0 || gx >= X0 + CW) {
				// The table: dark wood, its grain running across, a shadow under the book's edge.
				const grain = vnoise(gx / 40, py / 3, 11) * 0.7 + vnoise(gx / 9, py / 1.5, 12) * 0.3;
				const off = gx < X0 ? X0 - gx : gx - (X0 + CW - 1);
				const shade = off <= 3 ? 0.55 + off * 0.1 : 1;
				return quant([46, 32, 22].map((v) => v * (0.75 + grain * 0.4) * shade));
			}
			const px = gx - X0, W = CW;
			const m = vnoise(px / 7, py / 5, 3) * 0.6 + vnoise(px / 2, py / 2, 4) * 0.4;
			const edge = Math.min(px, W - 1 - px, py, HH - 1 - py);
			let rgb = [74, 42, 27].map((v) => v * (0.9 + m * 0.18 + (edge < 3 ? 0.25 : 0)));
			for (const ins of [5, 8]) if ((edge === ins) && !(px < 14 && py < 14) && !(px > W - 15 && py < 14) && !(px < 14 && py > HH - 15) && !(px > W - 15 && py > HH - 15)) rgb = [44, 24, 15];
			const cx = Math.min(px, W - 1 - px), cy = Math.min(py, HH - 1 - py);
			if (cx < 12 && cy < 12 && cx + cy < 16 && (cx < 3 || cy < 3 || cx + cy > 12)) rgb = (cx + cy) % 3 ? [176, 136, 62] : [120, 90, 40];
			const st = vnoise(px / 6, py / 4, 9) + vnoise(px / 2, py / 2, 10) * 0.25;
			if (py > HH * 0.6 && st > 0.95) rgb = [58, 18, 12];
			else if (st > 1.16) rgb = [64, 30, 18];
			return quant(rgb);
		});
		if (T) {
			const tx = Math.floor((W - tw) / 2);
			// Blood: on the strokes of some letters (a wash from the right), and drips from their feet.
			const bloody = (px: number, py: number) => ((cellHash(px >> 2, py >> 2) & 1023) < 230 + px * 4) && px > tw * 0.45;
			const drips = new Map<number, number>();
			for (const [f, len] of [[0.58, 5], [0.72, 3], [0.9, 6]] as const) {
				const px = Math.floor(tw * f);
				let foot = -1;
				for (let py = th - 1; py >= 0; py--) if (T.a[py][px] > 140) { foot = py; break; }
				if (foot >= 0) drips.set(px, foot + len);
			}
			const at = (px: number, py: number): number | null => {
				const a = py < th && px < tw ? T.a[py][px] : 0;
				if (a > 70) {
					if (bloody(px, py)) return a > 180 ? 8 : 9;
					return a > 200 ? 5 : a > 130 ? 6 : shade(6, 2);
				}
				// The carving: the cut's shadow below and to the right of a stroke.
				const up = py > 0 && px > 0 && py - 1 < th && px - 1 < tw ? T.a[py - 1][px - 1] : 0;
				if (up > 140) return shade(15, 0);
				const d = drips.get(px);
				if (d !== undefined && py >= th - 4 && py <= d) return py >= d - 1 ? 9 : 8;
				return null;
			};
			pixels(g, tx, y, tw, th + 8, at);
			y += titleRows + 1;
		}
		const hint = '-  tap to open the book  -';
		// (in the title's own pixels, so that it can be read at the cover's fine cells)
		const big = texturaPixels('Tap to open', 0);
		if (big && big.w < CW - 8) stampPixels(g, Math.floor((W - big.w) / 2), Math.min(H - 8, y + 3), big.at.map((r) => r.map((p) => (p ? 6 : -1))));
		else g.text(Math.floor((W - hint.length) / 2), Math.min(H - 3, y + 1), hint, 3);
		c.hit({ x: 0, y: 0, w: W, h: H }, open);
	});
}

/** "rimoire", one pixel a '#', in a plain small hand: larger than the writing, but there to be read. */
const RIMOIRE = [
	'.....#............#..........',
	'.............................',
	'#.##.#.####...##..#.#.##..##.',
	'##...#.#.#.#.#..#.#.##...#..#',
	'#....#.#.#.#.#..#.#.#....####',
	'#....#.#.#.#.#..#.#.#....#...',
	'#....#.#.#.#..##..#.#.....###'
];

/**
 * The opening of the page: the G of the title as an illuminated initial (red on a blue field
 * pricked with white, in a square of gold), the rest of the word beside it, the first words under it.
 */
export function illuminatedRow(lines: { t: string; tone?: Tone }[]): Row {
	const BOX = 21, ROWS = 11;
	return as({ k: 'book', lines: lines.map((l) => l.t) }, blockRow(ROWS + 1 + lines.length, (c) => {
		const g = c.g, T = typeof __TITLE__ !== 'undefined' && __TITLE__ ? __TITLE__ : null;
		const px: (number | null)[][] = Array.from({ length: ROWS * 2 }, () => Array(BOX).fill(null));
		for (let y = 0; y < ROWS * 2; y++) for (let x = 0; x < BOX; x++) {
			const edge = x < 2 || y < 2 || x >= BOX - 2 || y >= ROWS * 2 - 2;
			px[y][x] = quant(edge ? [190, 150, 70] : (x + y * 3) % 7 === 0 ? [220, 225, 235] : [46, 66, 128]);
		}
		if (T) {
			// The G: the first letter of the title's bitmap, from its left edge to the first empty column.
			let gw = 0;
			// The letters touch, so the G ends at the column with the least ink between its bowl and the r.
			let least = Infinity;
			for (let x = 12; x < Math.min(T.w, 26); x++) { const ink = T.a.reduce((k, r) => k + r[x], 0); if (ink < least) { least = ink; gw = x; } }
			const ox = Math.floor((BOX - gw) / 2), oy = Math.floor((ROWS * 2 - T.h) / 2);
			for (let y = 0; y < T.h; y++) for (let x = 0; x < gw; x++) {
				const a = T.a[y][x];
				if (a > 70 && px[oy + y]) px[oy + y][ox + x] = quant(a > 180 ? [168, 40, 52] : [210, 120, 110]);
			}
		}
		for (let y = 0; y < ROWS * 2; y += 2) for (let x = 0; x < BOX; x++) {
			const t = px[y][x]!, b = px[y + 1][x]!;
			g.set(c.x + x, c.y + y / 2, t === b ? ' ' : '▀', t, b);
		}
		// The rest of the word beside the initial, standing on the G's line, in gold; the words under it all.
		const ty = c.y, top = 20 - RIMOIRE.length;
		const ox = c.x + BOX + 1, h = RIMOIRE.length;
		const ink = (x: number, y: number) => (RIMOIRE[y - top]?.[x] === '#' ? 6 : null);
		for (let py = 0; py < h + top + 1; py += 2) for (let px = 0; px < Math.min(RIMOIRE[0].length + 1, c.w - BOX - 1); px++) {
			const t = ink(px, py), b = ink(px, py + 1);
			if (t === null && b === null) continue;
			const ground = g.get(ox + px, ty + py / 2)?.bg ?? 0;
			if (t === b) g.set(ox + px, ty + py / 2, ' ', 4, t!);
			else g.set(ox + px, ty + py / 2, '▀', t ?? ground, b ?? ground);
		}
		lines.forEach((l, j) => g.text(c.x, ty + ROWS + 1 + j, l.t, c.ink(l.tone)));
	}));
}

/** How far you see by day, and the steps the village fades it over past that edge (SOFT in village.ts): beyond this the map is dark. */
export const ZONE_RADIUS = SIGHT.day + 3;
let ratioMemo = 0;
/** The width of a glyph over its height at one size, measured as the terminal measures it. */
function glyphRatio(): number {
	if (ratioMemo) return ratioMemo;
	const probe = document.createElement('span');
	probe.style.cssText = `position:absolute;visibility:hidden;font:100px ${term!.pre.style.fontFamily};white-space:pre;`;
	probe.textContent = '0'.repeat(20);
	document.body.appendChild(probe);
	ratioMemo = probe.getBoundingClientRect().width / 20 / 100 || 0.6;
	probe.remove();
	return ratioMemo;
}
/**
 * How many map tiles a phone held upright shows across (each tile is two cells wide, CW in village.ts): the same
 * on every phone, so the cells shrink or grow with the screen. The user's pick, 15 Nov: 16 tiles (11 was too few).
 * The village's bars and lines share these cells, so more tiles also means smaller words.
 */
export const PHONE_MAP_TILES = 16;
const TILE_CELLS = 2;
/**
 * The size of the town's cells for a screen of w by h pixels (a glyph is `ratio` wide for each unit of height).
 * A desktop's cells are big but not so big as they were (34 px, now 28), and the village shows a few more rows.
 * A phone held upright fits PHONE_MAP_TILES tiles to its width (never under 8 px type).
 */
export function townScale(w: number, h: number, ratio: number, wide: boolean): { maxFont: number; rows: number; cols: number } {
	if (wide || w >= h) return { maxFont: 28, rows: 32, cols: COLS };
	const font = Math.max(8, Math.floor(w / (PHONE_MAP_TILES * TILE_CELLS * ratio)));
	return { maxFont: font, rows: 10, cols: Math.floor(w / (font * ratio)) };
}

function frame(g: Grid) {
	// The town is lit for the dark: over it, the pages take their night inks.
	const key = extra && extraShown() ? (paletteKey().startsWith('folio') ? 'map-' + themeOfKey(paletteKey()) : paletteKey().replace('-day', '-night')) : paletteKey();
	term!.palette = key.startsWith('folio') ? bookPalette(key) : key.startsWith('map-') && mapColours.length ? mapPalette(key) : PALETTES[key] ?? PALETTES['manuscript-night'];
	// The cover wants a margin of leather round its page: a few more columns (a touch smaller type).
	// The cover is a picture, drawn fine: many more columns (small cells, two pixels each).
	// A book on a wide screen lies open: room for two leaves.
	// The town on a desktop: bigger cells, fewer of them, so its small things read.
	// (a page or sheet over the town is written to its own width, so it takes the page's cells while it is open)
	const town = !!extra && extraShown() && townBig() && !order.some((k) => layers.get(k)?.rows.length);
	const fit = town ? townScale(innerWidth, innerHeight, glyphRatio(), wideScreen()) : null;
	// A phone held upright: the map in big cells, its bars on the finer overlay.
	split = !!fit && !wideScreen() && innerWidth < innerHeight;
	const ui = split ? ensureOverlay() : overlay;
	if (ui) {
		ui.clear(4, CLEAR);
		if (split) { ui.palette = term!.palette; ui.setCols(PHONE_UI_COLS); }
		ui.pre.style.pointerEvents = split ? 'auto' : 'none';
	}
	if (fit) term!.setScale(fit.maxFont, fit.rows);
	else term!.setScale(22, 40);
	term!.setSpare(fit && townSlides() ? 1 : 0);
	term!.setMinFont(key === 'cover' ? 4 : 8);
	term!.setCols(fit ? fit.cols : key === 'cover' ? (wideScreen() ? 184 : 100) : key.startsWith('folio') ? (wideScreen() ? 2 * (COLS + 12) : COLS + 12) : key === 'leather' ? COLS + 6 : COLS);
	document.body.style.background = term!.palette[0];
	document.documentElement.style.background = term!.palette[0];
	g.clear(4, 0);
	const top = [...order].reverse().map((k) => layers.get(k)).find((L) => L && L.rows.length);
	pageIllum = top?.rows.find((r) => r.cls?.startsWith('illum-'))?.cls?.slice(6) ?? '';
	if (top) top.shown = isBook() ? enlarge(top.rows, g.rows, !!spreadOf(g, top.width)) : top.rows;
	if (top) {
		const rows = top.shown!;
		// How much of the screen the page shown takes, and what its page-turns keep at the foot: the
		// book's margins draw their pictures only where nothing is written.
		const off = isBook() ? 1 : 0, total = rows.reduce((k, r) => k + lineH(r), 0);
		const pin = footH(rows);
		let used = Math.min(g.rows, total - pin + off + illumPad(g, rows)), reserve = pin ? pin + (isBook() ? 2 : 0) : 0;
		let at = 0;
		const whole = g.rows - off - (isBook() ? 2 : 0);
				if (total > whole || pagesFor(rows, g.rows, off, isBook() ? 2 : 0, false).turns) {
					const { pages } = pagesFor(rows, g.rows, off, isBook() ? 2 : 0, false);
			at = Math.max(0, Math.min(top.page, pages.length - 1));
			const p = pages[at];
			used = off + (inFrame(rows[p.from]) ? 1 : 0) + (p.from > 0 ? keepH(rows) : 0);
			for (let i = p.from; i < p.to; i++) used += lineH(rows[i]);
			reserve = 3 + (isBook() ? 2 : 0);
		}
		const half = spreadOf(g, top.width);
		if (half) {
			// The book open: a long page runs on from the left leaf to the right; a short one is written on
			// the left, and the right faces it with its pictures alone.
			const pages = total > whole ? pagesFor(rows, g.rows, off, 2, true).pages : null;
			const pl = pages ? Math.max(0, Math.min(top.page, pages.length - 1)) & ~1 : 0;
			const usedOf = (p?: { from: number; to: number }) => { if (!p) return 0; let u = off + (inFrame(rows[p.from]) ? 1 : 0) + (p.from > 0 ? keepH(rows) : 0); for (let i = p.from; i < p.to; i++) u += lineH(rows[i]); return u; };
			const r = pages ? 5 : 0;
			ground(g, top.width, used, reserve, top.sig, [
				{ x: 0, w: half, mirror: true, used: pages ? usedOf(pages[pl]) : used, reserve: pages ? r : reserve, seed: top.sig + '<', page: pages ? pl : 0 },
				{ x: half, w: g.cols - half, mirror: false, used: pages ? usedOf(pages[pl + 1]) : 0, reserve: r, seed: top.sig, page: pages ? pl + 1 : 1 }
			]);
		} else ground(g, top.width, used, reserve, top.sig, [{ x: 0, w: g.cols, mirror: false, used, reserve, seed: top.sig, page: at }]);
	}
	// (by day gold writing is a shade under the gold of the pictures, to be read on the light page)
	const dayBook = isBook() && !paletteKey().endsWith('-night');
	const ink = (t: Tone | undefined) => (dayBook && t === 'gold' ? shade(6, 3) : TONE[t ?? 'plain']);
	const under = !!extra?.(g, split && ui ? ui : undefined);
	ui?.flush();
	// The topmost layer with rows is shown alone, as a page of its own. Over the town it is a
	// sheet: the town fades to a ghost behind it and the sheet gets a ground of its own.
	for (let i = order.length - 1; i >= 0; i--) {
		const L = layers.get(order[i]);
		if (!L || !L.rows.length) continue;
		if (under) {
			for (const c of g.cells) { c.fg = 1; c.bg = 0; }
			g.hits.length = 0;
		}
		drawLayer(g, order[i], ink, under);
		return;
	}
}

function ensureOverlay(): Term {
	if (overlay) return overlay;
	const host = document.createElement('div');
	document.body.appendChild(host);
	overlay = new Term(host, {
		passHover: (ev) => term?.hoverAt(ev),
		cols: PHONE_UI_COLS,
		maxFont: 22,
		rows: 10,
		// Its own redraw (a size change) clears it and asks the main grid for a frame, which writes both.
		onDraw: (t) => { t.clear(4, CLEAR); term?.draw(); },
		passThrough: (ev) => term?.press(ev)
	});
	// Over the main grid; only its pre takes taps, and only while it is in use.
	host.style.pointerEvents = 'none';
	host.style.zIndex = '1';
	// Its rows are whole cells, so a sliver is left over: at the top, where the map is anyway, not under the bar.
	host.style.alignItems = 'flex-end';
	overlay.pre.style.pointerEvents = 'none';
	letter(overlay);
	return overlay;
}

function ensureTerm(): Term {
	if (term) return term;
	const host = document.getElementById('app')!;
	term = new Term(host, {
		cols: COLS,
		maxFont: 22,
		// Enough rows that a page holds a whole screen of the grimoire on a desktop too.
		rows: 40,
		onDraw: (t) => frame(t),
		onHover: (c) => hoverFn?.(c),
		onKey: (k) => {
			for (let i = order.length - 1; i >= 0; i--) {
				const L = layers.get(order[i]);
				if (!L || !L.rows.length) continue;
				if (k === 'PageDown' || k === 'ArrowRight') L.page++;
				else if (k === 'PageUp' || k === 'ArrowLeft') L.page--;
				else return;
				term!.draw();
				return;
			}
		}
	});
	// For measuring in the browser console: __term.stats has the last frame's timings.
	(globalThis as { __term?: Term }).__term = term;
	letter(term);
	wireKeys();
	wireTaps();
	return term;
}

/**
 * Show `rows` as the screen for `root` (a key: the page, or the card over it).
 * A layer with no rows is hidden. Keeps its page while the screen is the same one.
 */
export function paint(root: unknown, rows: Row[], width = COLS) {
	const t = ensureTerm();
	const first = rows.find((r) => r.segs.some((s) => !isButton(s) && s.t.trim()));
	const sig = first ? first.segs.map((s) => (isButton(s) ? '' : s.t)).join('').trim().slice(0, 30) : '';
	const old = layers.get(root);
	layers.set(root, { rows, width, page: old && old.sig === sig ? old.page : 0, sig });
	// The layer shown most recently is on top.
	if (rows.length && !old?.rows.length) { const k = order.indexOf(root); if (k >= 0) order.splice(k, 1); }
	if (!order.includes(root)) order.push(root);
	t.draw();
}

// ---- the icon designer's pieces -----------------------------------------------------------------

/** A book's sixteen inks as it is read by candlelight (the icon is drawn on a dark ground, so it takes these). */
export const bookInks = (theme: Theme): string[] => [...PALETTES[bookKey(theme, true)]].slice(0, 16);

/**
 * A row of colour chips to choose from, two cells wide and two tall in the colour, three apiece to
 * hit. The chosen one carries a star. Colours are drawn in the nearest of the page's inks.
 */
export function chipsRow(hexes: string[], on: string, pick: (hex: string) => void): Row {
	const per = Math.floor(INNER / 3), lines = Math.ceil(hexes.length / per);
	return as({ k: 'chips', items: hexes.map((hex) => ({ hex, on: hex.toLowerCase() === on.toLowerCase(), act: () => pick(hex) })) }, blockRow(lines * 3, (c) => {
		hexes.forEach((hex, i) => {
			const x = c.x + (i % per) * 3, y = c.y + Math.floor(i / per) * 3;
			const bg = quant([1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)));
			const lum = [1, 3, 5].reduce((a, k, j) => a + parseInt(hex.slice(k, k + 2), 16) * [0.3, 0.59, 0.11][j], 0);
			const chosen = hex.toLowerCase() === on.toLowerCase();
			c.g.fill({ x, y, w: 2, h: 2 }, ' ', 4, bg);
			if (chosen) c.g.set(x, y, '*', lum > 110 ? 0 : 5, bg);
			c.hit({ x, y, w: 3, h: 3 }, () => pick(hex));
		});
	}));
}

/**
 * An icon shown at several sizes, as pixels two to a cell: the first big, the others stacked beside it,
 * so the eye can judge how it reads from the home screen down to a browser tab.
 */
export function pixelsRow(render: (size: number) => { w: number; h: number; rgba: Uint8Array }, sizes: number[]): Row {
	const [big, ...small] = sizes;
	const gap = 2, smallW = Math.max(0, ...small), total = big + (small.length ? gap + smallW : 0);
	const stack = small.reduce((a, s) => a + Math.ceil(s / 2), 0) + Math.max(0, small.length - 1);
	const shown = (size: number) => ({ w: size, h: size, scale: size > 100 ? 1 : 2, label: `${size} pixels`, draw: (g: CanvasRenderingContext2D) => { const { w, h, rgba } = render(size); g.putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0); } });
	return as({ k: 'pictures', items: sizes.map(shown) }, blockRow(Math.max(Math.ceil(big / 2), stack), (c) => {
		const put = (size: number, x: number, y: number) => {
			const { w, h, rgba } = render(size);
			const px = Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => quant([rgba[(j * w + i) * 4], rgba[(j * w + i) * 4 + 1], rgba[(j * w + i) * 4 + 2]])));
			stampPixels(c.g, x, y, px);
			return Math.ceil(h / 2);
		};
		const x0 = c.x + Math.max(0, Math.floor((c.w - total) / 2));
		put(big, x0, c.y);
		let y = c.y;
		for (const s of small) y += put(s, x0 + big + gap, y) + 1;
	}));
}

// ---- what the drawn rows are, for a page of real controls (page.ts) -------------------------------

export const tabStrip = (tabs: Tab[], width = COLS): Row => as({ k: 'tabs', tabs }, tabStripPainted(tabs, width));
export const navRow = (label: string, act: () => void, right?: Button): Row => as({ k: 'nav', label: label.replace(/^[<‹]\s*/, ''), act, right }, navRowPainted(label, act, right));
export const menuRow = (label: string, act: () => void): Row => as({ k: 'entry', label, sub: '', act }, menuRowPainted(label, act));
export const entryRow = (icon: string | string[], label: string, sub: string, act: () => void, style?: 'on' | 'primary' | 'danger'): Row =>
	as({ k: 'entry', label, sub, act, style, art: typeof icon === 'string' ? undefined : icon }, entryRowPainted(icon, label, sub, act, style));
export const field = (id: string, label: string, value: string, set: (v: string) => void, max = 14, placeholder = '', live?: (v: string) => void): Row =>
	as({ k: 'field', id, label, value, set, max, placeholder, live }, fieldPainted(id, label, value, set, max, placeholder, live));
export const buttonBlock = (buttons: Button[], width = INNER, gap = 1): Row => as({ k: 'buttons', buttons }, buttonBlockPainted(buttons, width, gap));
export const boxRow = (lines: string[], tone: Tone = 'gold', width = INNER): Row => as({ k: 'para', text: lines.join('\n'), tone }, boxRowPainted(lines, tone, width));
