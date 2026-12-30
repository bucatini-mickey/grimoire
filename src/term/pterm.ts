/**
 * pterm.ts - Tachyon's web pseudo-terminal.
 *
 * One monospace <pre> of cells. A cell is a glyph with a foreground and a
 * background, each an index into the palette: 16 inks, then SHADES darker
 * steps of each ink (the same table as the Rust engine's `draw::palette`), so
 * light can fall off smoothly without leaving the ink's hue. Nothing else is
 * drawn: no images, no HTML
 * buttons, no proportional text. The grid is sized to fill the viewport
 * exactly, so the page never scrolls.
 *
 * Input: a tap becomes the cell under it and fires the topmost hit region
 * covering that cell; text entry goes through one hidden <input> that the app
 * echoes into cells itself (read `term.entry`).
 *
 * Grimoire vendors a copy of this file (src/term/pterm.ts); a test keeps
 * the two identical. Edit it here.
 */

import { viewH, viewW } from '../ui/view.ts';
import { Brush } from './brush.ts';
import type { Floor } from './ground.ts';
import { TILT, type Up } from './relief.ts';

export type Palette = readonly string[];

/** Same 16 inks as `src/draw/palette.rs`. */
export const PALETTE: Palette = [
	'#0b0d12', '#262c3a', '#46566e', '#7e8492', '#cecfd4', '#fff0be', '#e8c460', '#e68c3c',
	'#e86050', '#822822', '#8cc878', '#2e6038', '#6096e6', '#243874', '#a064be', '#6e4c2c'
];

/** Darker steps per ink: how much of the ink each keeps, darkest first. Mirrors `palette::SHADES`. */
export const SHADES = [0.22, 0.4, 0.58, 0.78];

/** The index of an ink's shade step: step 0 is the darkest; SHADES.length or more is the ink itself. */
export const shade = (ink: number, step: number): number => (step >= SHADES.length ? ink : 16 + ink * SHADES.length + Math.max(0, step));

/** The 16 inks followed by their shade steps (a palette already expanded comes back as it is). */
export function expand(p: Palette): Palette {
	if (p.length !== 16) return p;
	const out = [...p];
	for (const hex of p) {
		const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
		for (const k of SHADES) out.push('#' + rgb.map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join(''));
	}
	return out;
}

/**
 * A background that paints nothing: the cell shows whatever lies under the grid. A second Term laid over
 * the first (an overlay of finer cells for bars and menus over a map of big cells) is cleared to it.
 */
export const CLEAR = -1;

/** Glyphs wider than a cell that may spill into blank neighbours: Hangul jamo, and ᗜ. */
const SPILL = /^[㄰-㆏ᗜ]$/;

export interface Cell {
	ch: string;
	fg: number;
	bg: number;
	/** The glyph is centred across this cell and the next (whose own glyph is not drawn). */
	wide?: boolean;
	/** The glyph is drawn bold (an initial, a heading's first letter); set with Grid.bold, cleared by the next set. */
	bold?: boolean;
	/** The glyph is drawn twice the size, over this cell, the next and the two below (see Grid.big). */
	big?: boolean;
	/** What stands on this square and the next column's, on a map seen aslant (relief.ts); set with Grid.lift, cleared by the next set. */
	up?: Up;
	/** The floor of this square and the next column's (ground.ts). */
	floor?: Floor;
	/** A letter over everything that stands here (a place's name on a map seen aslant): what is under it stays as it is. */
	over?: string;
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

/**
 * The font size, in whole pixels, for a figure or face glyph (a character outside ASCII drawn in two
 * columns). A little larger than the text, but never taller than its line: a glyph box taller than the
 * line was cut at the top and bottom on phones, and a fractional size blurs the strokes.
 */
export function figurePx(font: number, lineHeight: number): number {
	return Math.max(1, Math.min(Math.round(font * 1.15), Math.round(lineHeight)));
}

/** The cell buffer: all the drawing, with no DOM, so it can be tested anywhere. */
export class Grid {
	cols = 0;
	rows = 0;
	cells: Cell[] = [];
	/** Hit regions for this frame; later ones sit on top. */
	hits: { r: Rect; fn: (x: number, y: number) => void }[] = [];

	resize(cols: number, rows: number) {
		this.cols = cols;
		this.rows = rows;
		this.cells = Array.from({ length: cols * rows }, () => ({ ch: ' ', fg: 4, bg: 0 }));
		this.hits = [];
	}

	clear(fg = 4, bg = 0) {
		for (const c of this.cells) { c.ch = ' '; c.fg = fg; c.bg = bg; c.wide = false; c.bold = false; c.big = false; c.up = undefined; c.floor = undefined; c.over = undefined; }
		this.hits = [];
	}

	set(x: number, y: number, ch: string, fg: number, bg?: number) {
		if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
		const i = y * this.cols + x;
		const c = this.cells[i];
		// Writing into either half of a wide glyph splits it back into two ordinary cells.
		if (c.wide && x + 1 < this.cols) { c.wide = false; this.cells[i + 1].ch = ' '; }
		if (x > 0 && this.cells[i - 1].wide) { this.cells[i - 1].wide = false; this.cells[i - 1].big = false; }
		c.ch = ch;
		c.fg = fg;
		c.bold = false;
		c.big = false;
		c.up = undefined;
		if (bg !== undefined) c.bg = bg;
	}

	/** Draw the glyph already at (x, y) bold. */
	bold(x: number, y: number) {
		const c = this.get(x, y);
		if (c) c.bold = true;
	}

	/** A letter over whatever stands at (x, y). */
	letter(x: number, y: number, ch: string) { const c = this.get(x, y); if (c) c.over = ch; }

	/** Something stands on the square already lettered at (x, y). */
	lift(x: number, y: number, up: Up) {
		const c = this.get(x, y);
		if (c) c.up = up;
	}

	/** A glyph centred across two cells (x and x+1), so a square tile of two columns holds it in its middle. */
	setWide(x: number, y: number, ch: string, fg: number, bg?: number) {
		if (x < 0 || y < 0 || x + 1 >= this.cols || y >= this.rows) { this.set(x, y, ch, fg, bg); return; }
		this.set(x, y, ch, fg, bg);
		this.set(x + 1, y, '', fg, bg);
		this.cells[y * this.cols + x].wide = true;
	}

	/**
	 * A glyph drawn twice the size (a page's own heading), as a terminal's double-height line: it takes two
	 * cells across and two down. Where those do not fit on the grid it is drawn the usual size.
	 */
	big(x: number, y: number, ch: string, fg: number, bg?: number) {
		if (x < 0 || y < 0 || x + 1 >= this.cols || y + 1 >= this.rows) { this.set(x, y, ch, fg, bg); return; }
		for (const [i, j] of [[0, 1], [1, 1]]) this.set(x + i, y + j, ' ', fg, bg);
		this.setWide(x, y, ch, fg, bg);
		this.cells[y * this.cols + x].big = true;
	}

	get(x: number, y: number): Cell | undefined {
		return x < 0 || y < 0 || x >= this.cols || y >= this.rows ? undefined : this.cells[y * this.cols + x];
	}

	/** Draw a string; returns the x after it. */
	text(x: number, y: number, s: string, fg: number, bg?: number): number {
		for (const ch of s) this.set(x++, y, ch, fg, bg);
		return x;
	}

	fill(r: Rect, ch: string, fg: number, bg: number) {
		for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.set(x, y, ch, fg, bg);
	}

	/** Recolour a region without changing its glyphs. */
	tint(r: Rect, fg: number | null, bg: number | null) {
		for (let y = r.y; y < r.y + r.h; y++)
			for (let x = r.x; x < r.x + r.w; x++) {
				const c = this.get(x, y);
				if (!c) continue;
				if (fg !== null) c.fg = fg;
				if (bg !== null) c.bg = bg;
			}
	}

	/** A box with an optional title in the top rule: plain ASCII, or single or double CP437 lines. */
	box(r: Rect, fg: number, bg: number, title = '', titleFg = fg, style: 'ascii' | 'single' | 'double' = 'ascii') {
		const { x, y, w, h } = r;
		if (w < 2 || h < 2) return;
		const [tl, tr, bl, br, hz, vt] = style === 'double' ? ['╔', '╗', '╚', '╝', '═', '║'] : style === 'single' ? ['┌', '┐', '└', '┘', '─', '│'] : ['+', '+', '+', '+', '-', '|'];
		this.set(x, y, tl, fg, bg);
		this.set(x + w - 1, y, tr, fg, bg);
		this.set(x, y + h - 1, bl, fg, bg);
		this.set(x + w - 1, y + h - 1, br, fg, bg);
		for (let i = 1; i < w - 1; i++) { this.set(x + i, y, hz, fg, bg); this.set(x + i, y + h - 1, hz, fg, bg); }
		for (let j = 1; j < h - 1; j++) { this.set(x, y + j, vt, fg, bg); this.set(x + w - 1, y + j, vt, fg, bg); }
		if (title && w > 4) this.text(x + 2, y, ` ${title} `.slice(0, w - 4), titleFg, bg);
	}

	hit(r: Rect, fn: (x: number, y: number) => void) {
		this.hits.push({ r, fn });
	}

	/** The action under a cell, if any (topmost first). */
	hitAt(x: number, y: number): (() => void) | null {
		for (let i = this.hits.length - 1; i >= 0; i--) {
			const { r, fn } = this.hits[i];
			if (x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) return () => fn(x, y);
		}
		return null;
	}

	/** The grid as plain text (for tests and snapshots). */
	toText(): string {
		const out: string[] = [];
		for (let y = 0; y < this.rows; y++) out.push(this.cells.slice(y * this.cols, (y + 1) * this.cols).map((c) => c.ch).join('').trimEnd());
		return out.join('\n');
	}
}

export interface TermOptions {
	palette?: Palette;
	/** The grid is at least this many columns wide; the font is chosen to fit. */
	cols?: number;
	/** Largest font in px (so desktops do not get giant letters). */
	maxFont?: number;
	/** Smallest font in px (default 8). The cover is a picture of tiny pixels and lowers it so its title fits a narrow phone. */
	minFont?: number;
	/** The grid is at least this many rows tall (default 24); on a wide, short screen the font shrinks to fit them. */
	rows?: number;
	/** Called when the app should redraw (size change, entry typed, `draw()`). */
	onDraw: (t: Term) => void;
	/** Desktop keys (PageUp, Escape...) not typed into the entry field. */
	onKey?: (key: string, ev: KeyboardEvent) => void;
	/** A tap on no hit region goes here instead of ending there (an overlay hands it to the Term under it). */
	passThrough?: (ev: PointerEvent) => void;
	/** A mouse moving over the grid: the cell under it (null when it leaves). */
	onHover?: (cell: { x: number; y: number } | null) => void;
	/** A grid laid over another gives the mouse's moves on to it. */
	passHover?: (ev: PointerEvent | null) => void;
}

/** The typing box out of sight: at the head of the screen, so that a phone has nothing to push the page up for. */
const OUT_OF_SIGHT = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;';

const esc = (c: string) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c);

export class Term extends Grid {
	private raw: Palette | null = null;
	private pal: Palette = [];
	/** Each row's last written HTML, so a flush only touches the rows that changed. */
	private rowHtml: string[] = [];
	private rowEls: HTMLElement[] = [];
	/** The last frame: ms in the app's drawing, ms writing the DOM, and rows rewritten. */
	stats = { draw: 0, flush: 0, rows: 0 };
	/** The palette in use. Set 16 inks; their shade steps are added. */
	get palette(): Palette { return this.pal; }
	set palette(p: Palette) {
		if (p === this.raw) return;
		this.raw = p;
		this.pal = expand(p);
		this.rowHtml = [];
		this.brush?.forget();
	}
	/** What paints the cells instead of the <pre>, while the grid is a map that slides. */
	private brush: Brush | null = null;
	readonly pre: HTMLPreElement;
	private input: HTMLInputElement;
	private opts: TermOptions;
	private cw = 8;
	private lh = 16;
	private queued = false;
	/** Text being typed (empty when no entry is open). */
	entry = '';
	/** Whether the input is taking text. */
	editing = false;
	/** The size of the window the grid was last fitted to. */
	private fitted = { w: 0, h: 0 };
	private entryDone: ((v: string | null) => void) | null = null;
	/** Where the last tap fell, and the field it opened for typing. */
	private tapAt: { x: number; y: number } | null = null;
	private entryAt: Rect | null = null;

	constructor(host: HTMLElement, opts: TermOptions) {
		super();
		this.opts = opts;
		this.palette = opts.palette ?? PALETTE;
		const doc = host.ownerDocument;
		host.style.cssText = 'position:fixed;inset:0 var(--side,0px) var(--low,0px) 0;overflow:hidden;margin:0;padding:0;display:flex;justify-content:center;align-items:flex-start;touch-action:manipulation;';
		doc.documentElement.style.overflow = 'hidden';
		// Phones enlarge text they think is too small (font boosting); in a grid that breaks every line.
		doc.documentElement.style.setProperty('-webkit-text-size-adjust', '100%');
		doc.documentElement.style.setProperty('text-size-adjust', '100%');
		doc.body.style.cssText = 'margin:0;overflow:hidden;overscroll-behavior:none;';
		// Rows are blocks and runs fill them, so a ground colour covers the whole line with no seams.
		const css = doc.createElement('style');
		// A glyph outside ASCII sits in a box exactly one cell wide (two for a wide one), centred, so a
		// fallback font of another width can never push the rest of the line along.
		css.textContent = '.pt-row{display:block}.pt-row>span{display:inline-block;height:100%;vertical-align:top}'
			+ '.pt-row i{display:inline-block;width:var(--pt-cw);height:100%;text-align:center;font-style:normal;overflow:hidden;vertical-align:top}'
			// (a bold glyph keeps to its cell, so the row stays on the grid)
			+ '.pt-row b{display:inline-block;width:var(--pt-cw);height:100%;text-align:center;font-weight:900;vertical-align:top}'
			+ '.pt-row i.w{width:calc(2 * var(--pt-cw))}'
			// (a double-size glyph: one cell's worth scaled up from its top left corner, out over the line below)
			+ '.pt-row i.d{width:calc(2 * var(--pt-cw));overflow:visible;text-align:left}'
			+ '.pt-row i.d u{display:inline-block;width:var(--pt-cw);text-align:center;text-decoration:none;font-weight:700;transform:scale(2);transform-origin:0 0}'
			// (a few glyphs wider than a cell, the far face's Korean mouths and its laugh, spill evenly into the
			// blank cells beside them rather than being cut)
			+ '.pt-row i.s{display:inline-flex;justify-content:center;overflow:visible;white-space:nowrap}'
			// (one outside ASCII, a face, fills the square its two columns make)
			// (the figure is a whole-pixel size no taller than its line, set by fit() as --pt-fig; the box
			// never clips, so a mark above or below the letter shows on every font)
			+ '.pt-row i.f{display:inline-flex;align-items:center;justify-content:center;font-size:var(--pt-fig,1.15em);line-height:1;overflow:visible}';
		doc.head.appendChild(css);
		this.pre = doc.createElement('pre');
		this.pre.style.cssText = 'margin:0;font-family:ui-monospace,"Cascadia Mono",Consolas,Menlo,"DejaVu Sans Mono","Liberation Mono",monospace;white-space:pre;user-select:none;-webkit-user-select:none;cursor:default;font-variant-ligatures:none;';
		host.appendChild(this.pre);
		this.input = doc.createElement('input');
		this.input.style.cssText = OUT_OF_SIGHT;
		this.input.setAttribute('enterkeyhint', 'done');
		this.input.autocomplete = 'off';
		this.input.setAttribute('autocapitalize', 'off');
		this.input.setAttribute('aria-label', 'text entry');
		host.appendChild(this.input);
		this.input.addEventListener('input', () => { this.entry = this.input.value; this.draw(); });
		this.input.addEventListener('keydown', (ev) => {
			if (ev.key === 'Enter') this.endEntry(true);
			else if (ev.key === 'Escape') this.endEntry(false);
		});
		this.pre.addEventListener('pointerdown', (ev) => this.press(ev));
		this.pre.addEventListener('pointermove', (ev) => {
			if (ev.pointerType !== 'mouse') return;
			if (this.opts.passHover) this.opts.passHover(ev); else this.hoverAt(ev);
		});
		this.pre.addEventListener('pointerleave', () => { this.opts.onHover?.(null); this.opts.passHover?.(null); });
		doc.addEventListener('keydown', (ev) => {
			if (ev.target === this.input || ev.ctrlKey || ev.metaKey || ev.altKey) return;
			this.opts.onKey?.(ev.key, ev);
		});
		doc.defaultView?.addEventListener('resize', () => this.fit());
		// (a phone may slide what can be seen under its keyboard: the typing box goes with it)
		for (const k of ['resize', 'scroll']) doc.defaultView?.visualViewport?.addEventListener(k, () => { if (this.editing) this.follow(); });
		this.fit();
	}

	/** The mouse is over this grid, as far as anyone asking is concerned. */
	hoverAt(ev: PointerEvent | null) {
		if (!this.opts.onHover) return;
		if (!ev) { this.opts.onHover(null); return; }
		const b = this.pre.getBoundingClientRect();
		this.opts.onHover({ x: Math.floor((ev.clientX - b.left) / this.cw), y: Math.floor((ev.clientY - b.top) / this.lh) });
	}

	/** A tap at a point on the screen: the cell under it fires its topmost hit region (an overlay passes taps it has no use for here). */
	press(ev: PointerEvent) {
		const doc = this.pre.ownerDocument;
		const b = this.pre.getBoundingClientRect();
		const x = Math.floor((ev.clientX - b.left) / this.cw), y = Math.floor((ev.clientY - b.top) / this.lh);
		const fn = this.hitAt(x, y);
		if (!fn && !this.editing && this.opts.passThrough) { this.opts.passThrough(ev); return; }
		ev.preventDefault();
		// A tap on the field being typed in keeps typing; a tap anywhere else ends it (keeping what was
		// typed) and lets the keyboard go. Left open, every later tap would bring the keyboard back up.
		if (this.editing) {
			const r = this.entryAt;
			if (r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) { this.input.focus(); return; }
			this.endEntry(true);
		} else if (doc.activeElement === this.input) this.input.blur();
		this.tapAt = { x, y };
		if (fn) fn();
	}

	/** Open text entry (call from a tap so phones raise the keyboard). `done(null)` means cancelled. */
	startEntry(initial: string, maxLen: number, done: (v: string | null) => void, label = '') {
		this.entry = initial;
		this.input.value = initial;
		this.input.maxLength = maxLen;
		this.typingBox(label);
		this.editing = true;
		this.entryDone = done;
		const t = this.tapAt;
		this.entryAt = t ? this.hits.slice().reverse().find(({ r }) => t.x >= r.x && t.x < r.x + r.w && t.y >= r.y && t.y < r.y + r.h)?.r ?? null : null;
		this.input.focus();
		this.draw();
	}

	endEntry(ok: boolean) {
		if (!this.editing) return;
		const done = this.entryDone;
		this.editing = false;
		this.entryDone = null;
		this.input.blur();
		this.typingBox(null);
		done?.(ok ? this.entry : null);
		// (back where it was, and the right size again if the keyboard changed it)
		const win = this.pre.ownerDocument.defaultView!;
		win.scrollTo?.(0, 0);
		if (viewW() !== this.fitted.w || viewH() !== this.fitted.h) this.fit();
		this.draw();
	}

	/**
	 * The box being typed in: while a field is open it lies along the top of what can be seen, large, with the
	 * field's name in it while empty, so the words are read as they are typed with the keyboard up; else (null)
	 * out of sight.
	 */
	private typingBox(label: string | null) {
		if (label === null) { this.input.style.cssText = OUT_OF_SIGHT; this.input.placeholder = ''; return; }
		const p = this.palette;
		this.input.placeholder = label;
		this.input.style.cssText = 'position:fixed;left:0;top:0;width:100%;box-sizing:border-box;z-index:2000;margin:0;padding:14px 16px;font:18px ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace;border-radius:0;outline:none;'
			+ `color:${p[4]};background:${p[0]};caret-color:${p[4]};border:0;border-bottom:4px solid ${p[6]};box-shadow:0 6px 18px rgba(0,0,0,.35);`;
		this.follow();
	}

	private follow() {
		this.input.style.transform = `translateY(${this.pre.ownerDocument.defaultView?.visualViewport?.offsetTop ?? 0}px)`;
	}

	/** Ask for at least this many columns (a screen that wants a margin round its page); refits when it changes. */
	setCols(cols: number) {
		if ((this.opts.cols ?? 44) === cols) return;
		this.opts.cols = cols;
		this.fit();
	}

	/** Set the smallest font (the cover lowers it so its title fits a narrow phone); refits when it changes. */
	setMinFont(px: number) {
		if ((this.opts.minFont ?? 8) === px) return;
		this.opts.minFont = px;
		this.fit();
	}

	/** How far in from the <pre>'s edge the painted map lies, in pixels. */
	inset = 0;
	/** Squares (two columns by a row) drawn off every edge of the screen, for a map that slides by as much. */
	spare = 0;
	setSpare(n: number) {
		if (this.spare === n) return;
		this.spare = n;
		this.fit();
	}

	/** Change the largest font and the fewest rows (a screen that wants bigger cells); refits when they change. */
	setScale(maxFont: number, rows: number) {
		if ((this.opts.maxFont ?? 24) === maxFont && (this.opts.rows ?? 24) === rows) return;
		this.opts.maxFont = maxFont;
		this.opts.rows = rows;
		this.fit();
	}

	/** How wide a letter is for its height, as last measured. */
	private ratio = 0.6;
	/** Measure a glyph, pick the font so `cols` columns fit the width, then count rows to fill the height. */
	fit() {
		const doc = this.pre.ownerDocument;
		const win = doc.defaultView!;
		const W = viewW(), H = viewH();
		// (a keyboard that shortens the page while a field is open must not shrink the writing with it)
		if (this.editing && W === this.fitted.w && H < this.fitted.h) return;
		this.fitted = { w: W, h: H };
		const want = this.opts.cols ?? 44;
		const probe = doc.createElement('span');
		probe.style.cssText = `position:absolute;visibility:hidden;font:100px ${this.pre.style.fontFamily};white-space:pre;`;
		probe.textContent = '0'.repeat(20);
		doc.body.appendChild(probe);
		// (put out of sight, a page has no size to measure: a letter without width would make a map without end)
		const ratio = this.ratio = probe.getBoundingClientRect().width / 20 / 100 || this.ratio;
		probe.remove();
		let font = Math.min(this.opts.maxFont ?? 24, Math.floor(W / (want * ratio)));
		// On a wide, short screen the height matters too: keep at least `rows` rows.
		font = Math.max(this.opts.minFont ?? 8, Math.min(font, Math.floor(H / ((this.opts.rows ?? 24) * 1.2))));
		this.cw = font * ratio;
		// (a map that slides is seen a little aslant: its rows are nearer together)
		this.lh = Math.round(font * 1.2 * (this.spare ? TILT : 1));
		const k = Math.min(3, win.devicePixelRatio || 1);
		// A square of a painted map is a whole number of the screen's dots each way: else its ground is drawn a little
		// differently on every column, and seems to shift underfoot as the map slides by.
		if (this.spare) { this.cw = Math.round(this.cw * 2 * k) / (2 * k); this.lh = Math.round(this.lh * k) / k; }
		const cols = Math.max(20, Math.floor(W / this.cw)) + 4 * this.spare;
		// (with some to spare, the sliver under the last whole row is covered too)
		const rows = this.spare ? Math.max(10, Math.ceil(H / this.lh)) + 2 * this.spare : Math.max(10, Math.floor(H / this.lh));
		this.pre.style.flex = 'none';
		this.pre.style.marginTop = `${-this.spare * this.lh}px`;
		this.pre.style.fontSize = `${font}px`;
		this.pre.style.lineHeight = `${this.lh}px`;
		this.rowEls = [];
		this.pre.style.width = `${cols * this.cw}px`;
		this.pre.style.setProperty('--pt-cw', `${this.cw}px`);
		this.pre.style.setProperty('--pt-fig', `${figurePx(font, this.lh)}px`);
		this.pre.style.height = `${rows * this.lh}px`;
		this.resize(cols, rows);
		if (this.spare) {
			if (!this.brush) {
				this.brush = new Brush(doc);
				this.pre.style.position = 'relative';
				// (a face that comes late is lettered in when it does)
				doc.fonts?.addEventListener?.('loadingdone', () => { if (this.brush) { this.brush.forget(); this.draw(); } });
			}
			this.brush.fit(cols, rows, this.cw, this.lh, this.pre.style.fontFamily, font, figurePx(font, this.lh), k);
			this.pre.replaceChildren(this.brush.canvas, this.brush.above, this.brush.air, this.brush.last);
			// On whole pixels of the screen, wherever the middle falls.
			const left = (W - cols * this.cw) / 2;
			this.inset = Math.round(left * k) / k - left;
			this.brush.canvas.style.left = this.brush.air.style.left = this.brush.above.style.left = this.brush.last.style.left = `${this.inset}px`;
		} else if (this.brush) { this.brush = null; this.pre.textContent = ''; }
		this.draw();
	}

	/** Paint again whatever stands on a square of the map, where it hides the row behind: `g`'s origin is the map's corner. */
	hide(g: CanvasRenderingContext2D, x: number, y: number) { this.brush?.hide(g, x, y); }

	/** Ask for a redraw on the next frame (coalesced). */
	draw() {
		if (this.queued) return;
		this.queued = true;
		const win = this.pre.ownerDocument.defaultView!;
		win.requestAnimationFrame(() => {
			this.queued = false;
			const t0 = performance.now();
			this.opts.onDraw(this);
			const t1 = performance.now();
			this.flush();
			this.stats.draw = t1 - t0;
			this.stats.flush = performance.now() - t1;
		});
	}

	/** Write the cells to the <pre> as runs of one colour pair, rewriting only the rows that changed. */
	flush() {
		const p = this.palette;
		if (this.brush) { this.stats.rows = this.brush.paint(this.cells, (i) => p[i] ?? p[4]); return; }
		if (this.rowEls.length !== this.rows) {
			const doc = this.pre.ownerDocument;
			this.pre.textContent = '';
			this.rowEls = [];
			this.rowHtml = [];
			for (let y = 0; y < this.rows; y++) {
				const el = doc.createElement('span');
				el.className = 'pt-row';
				el.style.height = `${this.lh}px`;
				this.rowEls.push(el);
				this.pre.append(el);
			}
		}
		let n = 0;
		const out: string[] = [];
		for (let y = 0; y < this.rows; y++) {
			out.length = 0;
			let cur = -1;
			for (let x = 0; x < this.cols; x++) {
				const c = this.cells[y * this.cols + x];
				const key = c.fg * 256 + c.bg;
				if (key !== cur) {
					if (cur >= 0) out.push('</span>');
					out.push(`<span style="color:${p[c.fg] ?? p[4]};background:${c.bg === CLEAR ? 'transparent' : p[c.bg] ?? p[0]}">`);
					cur = key;
				}
				if (c.big) { out.push(`<i class="d"><u>${esc(c.ch)}</u></i>`); x++; }
				else if (c.wide) { out.push(/[^\x00-\x7e]/.test(c.ch) ? `<i class="w f">${esc(c.ch)}\uFE0E</i>` : `<i class="w">${esc(c.ch)}</i>`); x++; }
				// Half blocks are painted as two exact halves of colour, so pixel pictures have no seams.
				else if (c.ch === '▀' || c.ch === '▄') {
					const bgc = c.bg === CLEAR ? 'transparent' : p[c.bg] ?? p[0];
					const [hi, lo] = c.ch === '▀' ? [p[c.fg] ?? p[4], bgc] : [bgc, p[c.fg] ?? p[4]];
					// (a run of the same halves is one box, so no hairline shows between its cells)
					let n = 1;
					for (let d = this.cells[y * this.cols + x + n]; x + n < this.cols && d.ch === c.ch && d.fg === c.fg && d.bg === c.bg && !d.wide; d = this.cells[y * this.cols + x + n]) n++;
					out.push(`<i style="width:calc(${n} * var(--pt-cw));background:linear-gradient(${hi} 50%,${lo} 50%)"> </i>`);
					x += n - 1;
				}
				else if (c.bold) out.push(`<b>${esc(c.ch)}</b>`);
				else if (c.ch.charCodeAt(0) > 126) out.push(SPILL.test(c.ch) ? `<i class="s">${c.ch}</i>` : `<i>${c.ch}</i>`);
				else out.push(esc(c.ch));
			}
			out.push('</span>');
			const html = out.join('');
			if (html !== this.rowHtml[y]) {
				this.rowHtml[y] = html;
				this.rowEls[y].innerHTML = html;
				n++;
			}
		}
		this.stats.rows = n;
	}
}
