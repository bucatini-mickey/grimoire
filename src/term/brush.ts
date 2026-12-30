/**
 * brush.ts - a terminal's cells painted on a canvas, as its <pre> would letter them (pterm.ts flush). For a map that
 * is walked: writing one afresh as text has the browser lay the whole of it out again, several frames' work on a
 * phone at every step; painted, it costs only the squares that changed, and is slid about for nothing.
 */
import type { Cell } from './pterm.ts';
import { DH, DW, Ground, type GroundLook } from './ground.ts';
import { fire, tongueAt } from './pieces.ts';
import { paintFires, paintRelief, stand, type Lay } from './relief.ts';

/** How often firelight is followed on what stands, in ms: the ground flickers faster, and it is not missed. */
const EASE = 520;

/**
 * How long the last sight of the town takes to melt into the next, in ms. A step shows round a corner or shuts a door
 * on a street: changed in one frame, a whole piece of the floor jumps from dark to lit under someone who is gliding.
 */
export const MELT = 280;
/** How much of the last sight still shows, `since` ms after a step. */
export const melting = (since: number) => Math.max(0, Math.min(1, 1 - since / MELT));
/** Which square of the town the corner of a painted map is, by any floor it shows. */
export function cornerOf(cells: readonly Pick<Cell, 'floor'>[], cols: number): { x: number; y: number } | null {
	const i = cells.findIndex((c) => c.floor), f = i < 0 ? undefined : cells[i].floor;
	return f ? { x: f.wx - ((i % cols) >> 1), y: f.wy - Math.floor(i / cols) } : null;
}

/** How often fires are looked to, in ms: each changes in its own time (pieces.ts FLAMES). */
const BEAT = 80;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

/** A floor that takes longer than this to paint at each step is felt, in ms (the walls and the letters are not counted: they cost the same on any floor). */
const SLOW = 16;

export class Brush {
	readonly canvas: HTMLCanvasElement;
	/** What stands up from the ground (relief.ts), over it. */
	readonly above: HTMLCanvasElement;
	readonly ground: HTMLCanvasElement;
	readonly air: HTMLCanvasElement;
	/** The town as it looked a step ago, over it all and fading. */
	readonly last: HTMLElement;
	/** The picture of it that shows, and the one the next is made on: they take turns, so neither is ever copied. */
	private sights: HTMLCanvasElement[];
	private corner: { x: number; y: number } | null = null;
	/** Where the last sight lies, in pixels of the canvas, and what fades it. */
	private gone = { x: 0, y: 0, by: null as Animation | null };
	static look: GroundLook | null = { floor: 'letters', light: 'smooth', shadow: 1, halo: 0, lamps: [] };
	private readonly floor = new Ground();
	private g: CanvasRenderingContext2D;
	private h: CanvasRenderingContext2D;
	private stood = '';
	private lit = '';
	private raisedAt = 0;
	private later = 0;
	private burning = 0;
	/** How long the last few steps took to paint, in ms. */
	private took: number[] = [];
	private lay: Lay | null = null;
	private k = 1;
	private cw = 8;
	private lh = 16;
	private cols = 0;
	private rows = 0;
	private face = '';
	private font = 16;
	private figure = 16;
	/** What each cell was last painted as: its colours themselves, for their numbers are given out afresh as the light changes. */
	private was: string[] = [];
	/** Where a line of each font stands in its row. */
	private feet = new Map<string, number>();

	constructor(doc: Document) {
		this.canvas = doc.createElement('canvas');
		this.canvas.style.cssText = 'position:absolute;left:0;top:0;display:block;';
		this.g = this.canvas.getContext('2d', { alpha: true })!;
		this.ground = doc.createElement('canvas'); this.air = doc.createElement('canvas');
		for (const c of [this.ground, this.air]) c.style.cssText = this.canvas.style.cssText + 'image-rendering:pixelated;';
		this.above = doc.createElement('canvas');
		this.above.style.cssText = this.canvas.style.cssText;
		this.h = this.above.getContext('2d')!;
		this.last = doc.createElement('span'); this.sights = [doc.createElement('canvas'), doc.createElement('canvas')];
		this.last.style.cssText = this.canvas.style.cssText + 'opacity:0;pointer-events:none;';
		for (const c of this.sights) c.style.cssText = this.canvas.style.cssText;
		this.last.append(...this.sights);
	}

	/** Keep what is seen now, before the next step is painted: it lies where it lay on the ground, and fades. */
	private melt(cells: Cell[]) {
		const was = this.corner, now = this.corner = cornerOf(cells, this.cols), { k, cw, lh, last } = this;
		if (!was || !now) { this.clear(); return; }
		const dx = was.x - now.x, dy = was.y - now.y;
		if (!dx && !dy) return;
		// (carried off somewhere else, asked for less movement, or a phone with nothing to spare: it is simply there)
		if (Math.abs(dx) > 2 || Math.abs(dy) > 2 || calm?.matches || Brush.look?.easy || !last.animate) { this.clear(); return; }
		// (by the fade's own clock: a hair off what is on the screen, it would show at every step)
		const left = melting(Number(this.gone.by?.currentTime ?? MELT)), w = this.canvas.width, h = this.canvas.height, X = Math.round(dx * 2 * cw * k), Y = Math.round(dy * lh * k);
		const [had, past] = this.sights; this.sights = [past, had];
		if (past.width !== w || past.height !== h) { past.width = w; past.height = h; past.style.width = this.canvas.style.width; past.style.height = this.canvas.style.height; }
		const g = past.getContext('2d')!;
		g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.clearRect(0, 0, w, h);
		g.drawImage(this.canvas, 0, 0); g.drawImage(this.above, 0, 0);
		if (this.air.style.display !== 'none') g.drawImage(this.air, 0, 0, w, h);
		// (a step before the last one had quite faded: what is left of that is part of what is seen)
		if (left > 0) { g.globalAlpha = left; g.drawImage(had, this.gone.x, this.gone.y); }
		past.style.display = 'block'; had.style.display = 'none';
		last.style.transform = `translate(${X / k}px,${Y / k}px)`;
		this.gone.by?.cancel();
		this.gone = { x: X, y: Y, by: last.animate([{ opacity: 1 }, { opacity: 0 }], MELT) };
	}
	private clear() { this.gone.by?.cancel(); this.gone = { x: 0, y: 0, by: null }; }

	/** Fit it to a grid: its cells' size, the type and that of a figure (which fills a square). */
	fit(cols: number, rows: number, cw: number, lh: number, face: string, font: number, figure: number, k: number) {
		Object.assign(this, { cols, rows, cw, lh, face, font, figure, k });
		// (a repaint still waiting was for the grid as it was)
		clearTimeout(this.later); this.later = 0; this.lay = null;
		const w = Math.round(cols * cw * k), h = Math.round(rows * lh * k);
		for (const c of [this.canvas, this.above]) {
			if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
			// (a pixel of it is a pixel of the screen, so nothing is blurred)
			c.style.width = `${w / k}px`; c.style.height = `${h / k}px`;
		}
		for (const c of [this.ground, this.air]) { c.width = (cols >> 1) * DW; c.height = rows * DH; c.style.width = `${w / k}px`; c.style.height = `${h / k}px`; }
		this.forget();
	}

	/** Paint every cell again next time (the colours or the letters have changed). */
	forget() { this.clear(); this.corner = null; this.was = []; this.stood = ''; this.floor.forget(); this.feet.clear(); }

	/** Paint the cells that changed; how many did. */
	paint(cells: Cell[], colour: (i: number) => string): number {
		const { g, k, cols, rows, cw, lh, was } = this, todo: number[] = [], X = (x: number) => Math.round(x * cw * k), Y = (y: number) => Math.round(y * lh * k);
		this.melt(cells);
		const began = performance.now(), look = Brush.look, on = (i: number) => !!look && !!(cells[i].floor ?? (i ? cells[i - 1].floor : undefined));
		// (bare floor whose letter is left out: nothing of it is painted here, whatever its colours)
		const under = (i: number) => { const f = cells[i].floor; return !!look && !!f?.bare && (look.floor !== 'letters' || (f.wx * 7 + f.wy * 13) % 5 !== 0); };
		// (the floor first, off to the side: where it has changed all goes again, else only the squares whose letters did)
		const some = look ? this.floor.paint(this.ground, cells, cols, rows, look) > 0 : false, laid = some && this.floor.slid;
		const floored = performance.now() - began;
		// (a mark on the floor is lettered again only for a change of colour that is seen)
		const hue = (q: string) => q[1] + q[3] + q[5];
		const due = new Uint8Array(cols * rows);
		if (some && !laid) this.floor.done.forEach((q, i) => { if (q) { const c = Math.floor(i / (cols >> 1)) * cols + 2 * (i % (cols >> 1)); due[c] = due[c + 1] = 1; } });
		for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
			const i = y * cols + x, c = cells[i], sign = under(i) ? 'F' + (c.wide ? 'w' : c.bold ? 'b' : ' ') : (c.up ? ' ' : c.ch) + (on(i) ? 'F' : '') + (c.wide ? 'w' : c.bold ? 'b' : ' ') + (c.floor?.bare ? hue(colour(c.fg)) : colour(c.fg)) + (on(i) ? '' : colour(c.bg < 0 ? 0 : c.bg)), old = was[i];
			const next = c.wide ? 1 : 0;
			if (sign !== old) {
				was[i] = sign; due[i] = 1;
				// (a glyph from another font may stand a little over its edge: its neighbours go again too)
				if (c.ch.charCodeAt(0) > 126 || (old !== undefined && old.charCodeAt(0) > 126)) { if (x > 0) due[i - 1] = 1; if (x > 1) due[i - 2] = 1; if (x + 1 + next < cols) due[i + 1 + next] = 1; }
			}
			// (the second half of a wide one is only its ground)
			if (next && x + 1 < cols) { if (was[i + 1] !== '+' + sign) { was[i + 1] = '+' + sign; due[i] = 1; } x++; }
		}
		if (laid) { g.imageSmoothingEnabled = false; g.drawImage(this.ground, 0, 0, X(cols), Y(rows)); }
		for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
			const i = y * cols + x, c = cells[i], n = c.wide && x + 1 < cols ? 2 : 1, floor = on(i);
			if (laid || due[i] || (n > 1 && due[i + 1])) {
				if (!floor || !under(i)) todo.push(i);
				if (!floor) { g.fillStyle = colour(c.bg < 0 ? 0 : c.bg); g.fillRect(X(x), Y(y), X(x + n) - X(x), Y(y + 1) - Y(y)); }
				else if (!laid) g.drawImage(this.ground, x * DW / 2, y * DH, n * DW / 2, DH, X(x), Y(y), X(x + n) - X(x), Y(y + 1) - Y(y));
			}
			x += n - 1;
		}
		g.textAlign = 'center'; g.textBaseline = 'alphabetic';
		let font = '', ink = -1;
		for (const i of todo) {
			const c = cells[i], x = i % cols, y = (i - x) / cols, n = c.wide && x + 1 < cols ? 2 : 1;
			if (c.fg !== ink) g.fillStyle = colour(ink = c.fg);
			if (under(i)) continue;
			if (c.ch === ' ' || c.up || (x > 0 && cells[i - 1].up && !c.wide)) continue;
			if (c.ch === '\u2580' || c.ch === '\u2584') { const mid = Y(y + 0.5), top = c.ch === '\u2580' ? Y(y) : mid; g.fillRect(X(x), top, X(x + n) - X(x), (c.ch === '\u2580' ? mid : Y(y + 1)) - top); continue; }
			const odd = c.wide && c.ch.charCodeAt(0) > 126, f = `${c.bold ? 900 : 400} ${(odd ? this.figure : this.font) * k}px ${this.face}`;
			if (f !== font) g.font = font = f;
			let foot = this.feet.get(f);
			if (foot === undefined) { const m = g.measureText('x'); this.feet.set(f, foot = (lh * k + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
			g.fillText(odd ? c.ch + '\uFE0E' : c.ch, (x + n / 2) * cw * k, Math.round(Y(y) + foot));
		}
		if (look) {
			this.floor.air(this.air, cells, cols, rows, look);
		}
		this.raise(cells, colour);
		if (laid) this.pace(floored);
		return todo.length;
	}

	/** A phone that cannot keep up keeps the worked floor, lit a square at a time and its flicker let go while walking: never the plain one, which looks like another game. */
	private pace(ms: number) {
		this.took.push(ms); if (this.took.length < 6) return;
		const mid = [...this.took].sort((a, b) => a - b)[3]; this.took.shift();
		if (mid > SLOW && Brush.look && !Brush.look.easy) { Brush.look = { ...Brush.look, light: 'square', easy: true }; this.forget(); }
	}

	/** Paint what stands, if any of it has changed: at once where it is something else, now and then where it is only the light on it. */
	private raise(cells: Cell[], colour: (i: number) => string) {
		const { cols, rows, cw, lh, k, face, font } = this;
		this.lay = { cells, cols, rows, cw, lh, k, face, font, colour };
		let what = '', lit = '';
		cells.forEach((c, i) => { if (c.up) { what += i + c.up + c.ch; lit += colour(c.fg) + colour(Math.max(0, c.bg)); } if (c.over) what += `${i}'${c.over}`; });
		if (what === this.stood && lit === this.lit) return;
		const wait = what === this.stood ? this.raisedAt + EASE - performance.now() : 0;
		if (wait > 0) { this.later ||= setTimeout(() => { this.later = 0; if (this.lay) this.raise(this.lay.cells, this.lay.colour); }, wait) as unknown as number; return; }
		Object.assign(this, { stood: what, lit, raisedAt: performance.now() });
		this.h.clearRect(0, 0, this.above.width, this.above.height);
		paintRelief(this.h, this.lay);
		this.names(this.h, cells, colour);
		this.burn();
	}
	/** Keep its fires going for as long as it is looked at. */
	private burn() {
		if (this.burning || calm?.matches) return;
		this.burning = setTimeout(() => {
			this.burning = 0;
			// (taken off the page, it stops: the next painting starts it again)
			if (!this.lay || !this.above.isConnected) return;
			if (!document.hidden) {
				const l = this.lay, was = fire.now; fire.now = performance.now();
				if (!paintFires(this.h, l, (up, turn) => tongueAt(up, turn, was) !== tongueAt(up, turn), (g, y) => this.names(g, l.cells, l.colour, y))) return;
			}
			this.burn();
		}, BEAT) as unknown as number;
	}
	/** The places' names, over the walls and roofs: pale letters with a dark edge, read on anything. */
	private names(h: CanvasRenderingContext2D, cells: Cell[], colour: (i: number) => string, near = -1) {
		const { k, cols, cw, lh, face, font } = this;
		h.save(); h.font = `700 ${font * k}px ${face}`; h.textAlign = 'center'; h.textBaseline = 'middle'; h.lineJoin = 'round'; h.lineWidth = Math.max(2, font * k * 0.26);
		for (const edge of [true, false]) {
			if (edge) h.strokeStyle = 'rgba(18,14,12,.86)'; else h.fillStyle = colour(4);
			cells.forEach((c, i) => { if (!c.over || c.over === ' ' || (near >= 0 && Math.abs(Math.floor(i / cols) - near) > 2)) return; const x = ((i % cols) + 0.5) * cw * k, y = (Math.floor(i / cols) + 0.5) * lh * k; if (edge) h.strokeText(c.over, x, y); else h.fillText(c.over, x, y); });
		}
		h.restore();
	}
	/** Paint one square's again on another canvas, whose origin is this one's corner. */
	hide(g: CanvasRenderingContext2D, x: number, y: number) { if (this.lay) stand(g, this.lay, x, y, true); }
}
