/**
 * brush.ts - a terminal's cells painted on a canvas, as its <pre> would letter them (pterm.ts flush). For a map that
 * is walked: writing one afresh as text has the browser lay the whole of it out again, several frames' work on a
 * phone at every step; painted, it costs only the squares that changed, and is slid about for nothing.
 */
import type { Cell } from './pterm.ts';
import { DH, DW, paintAir, paintGround, type GroundLook } from './ground.ts';
import { paintRelief, stand, type Lay } from './relief.ts';

/** How often firelight is followed on what stands, in ms: the ground flickers faster, and it is not missed. */
const EASE = 520;

export class Brush {
	readonly canvas: HTMLCanvasElement;
	/** What stands up from the ground (relief.ts), over it. */
	readonly above: HTMLCanvasElement;
	readonly ground: HTMLCanvasElement;
	readonly air: HTMLCanvasElement;
	static look: GroundLook | null = null;
	private g: CanvasRenderingContext2D;
	private h: CanvasRenderingContext2D;
	private stood = '';
	private lit = '';
	private raisedAt = 0;
	private later = 0;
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
	}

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
	forget() { this.was = []; this.stood = ''; this.feet.clear(); }

	/** Paint the cells that changed; how many did. */
	paint(cells: Cell[], colour: (i: number) => string): number {
		const { g, k, cols, rows, cw, lh, was } = this, todo: number[] = [], X = (x: number) => Math.round(x * cw * k), Y = (y: number) => Math.round(y * lh * k);
		const look = Brush.look, on = (i: number) => !!look && !!(cells[i].floor ?? (i ? cells[i - 1].floor : undefined));
		const due = new Uint8Array(cols * rows);
		for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
			const i = y * cols + x, c = cells[i], sign = (c.up || (look && c.floor?.bare && look.floor !== 'letters') ? ' ' : c.ch) + (look && c.floor ? 'F' : '') + (c.wide ? 'w' : c.bold ? 'b' : ' ') + colour(c.fg) + colour(c.bg < 0 ? 0 : c.bg), old = was[i];
			const next = c.wide ? 1 : 0;
			if (sign !== old) {
				was[i] = sign; due[i] = 1;
				// (a glyph from another font may stand a little over its edge: its neighbours go again too)
				if (c.ch.charCodeAt(0) > 126 || (old !== undefined && old.charCodeAt(0) > 126)) { if (x > 0) due[i - 1] = 1; if (x > 1) due[i - 2] = 1; if (x + 1 + next < cols) due[i + 1 + next] = 1; }
			}
			// (the second half of a wide one is only its ground)
			if (next && x + 1 < cols) { if (was[i + 1] !== '+' + sign) { was[i + 1] = '+' + sign; due[i] = 1; } x++; }
		}
		for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
			const i = y * cols + x, c = cells[i], n = c.wide && x + 1 < cols ? 2 : 1;
			if (due[i] || (n > 1 && due[i + 1])) {
				todo.push(i);
				g.fillStyle = colour(c.bg < 0 ? 0 : c.bg);
				if (on(i)) g.clearRect(X(x), Y(y), X(x + n) - X(x), Y(y + 1) - Y(y)); else g.fillRect(X(x), Y(y), X(x + n) - X(x), Y(y + 1) - Y(y));
			}
			x += n - 1;
		}
		g.textAlign = 'center'; g.textBaseline = 'alphabetic';
		let font = '', ink = -1;
		for (const i of todo) {
			const c = cells[i], x = i % cols, y = (i - x) / cols, n = c.wide && x + 1 < cols ? 2 : 1;
			if (c.fg !== ink) g.fillStyle = colour(ink = c.fg);
			if (look && c.floor?.bare && (look.floor !== 'letters' || (c.floor.wx * 7 + c.floor.wy * 13) % 5)) continue;
			if (c.ch === ' ' || c.up || (x > 0 && cells[i - 1].up && !c.wide)) continue;
			if (c.ch === '\u2580' || c.ch === '\u2584') { const mid = Y(y + 0.5), top = c.ch === '\u2580' ? Y(y) : mid; g.fillRect(X(x), top, X(x + n) - X(x), (c.ch === '\u2580' ? mid : Y(y + 1)) - top); continue; }
			const odd = c.wide && c.ch.charCodeAt(0) > 126, f = `${c.bold ? 900 : 400} ${(odd ? this.figure : this.font) * k}px ${this.face}`;
			if (f !== font) g.font = font = f;
			let foot = this.feet.get(f);
			if (foot === undefined) { const m = g.measureText('x'); this.feet.set(f, foot = (lh * k + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
			g.fillText(odd ? c.ch + '\uFE0E' : c.ch, (x + n / 2) * cw * k, Math.round(Y(y) + foot));
		}
		if (look) {
			const a = this.ground.getContext('2d')!, i1 = a.createImageData(this.ground.width, this.ground.height); paintGround(i1, cells, cols, rows, look); a.putImageData(i1, 0, 0);
			const b = this.air.getContext('2d')!, i2 = b.createImageData(this.air.width, this.air.height); if (look.mist || look.halo) paintAir(i2, cells, cols, rows, look); b.putImageData(i2, 0, 0);
		}
		this.raise(cells, colour);
		return todo.length;
	}

	/** Paint what stands, if any of it has changed: at once where it is something else, now and then where it is only the light on it. */
	private raise(cells: Cell[], colour: (i: number) => string) {
		const { cols, rows, cw, lh, k, face, font } = this;
		this.lay = { cells, cols, rows, cw, lh, k, face, font, colour };
		let what = '', lit = '';
		cells.forEach((c, i) => { if (c.up) { what += i + c.up + c.ch; lit += colour(c.fg) + colour(Math.max(0, c.bg)); } });
		if (what === this.stood && lit === this.lit) return;
		const wait = what === this.stood ? this.raisedAt + EASE - performance.now() : 0;
		if (wait > 0) { this.later ||= setTimeout(() => { this.later = 0; if (this.lay) this.raise(this.lay.cells, this.lay.colour); }, wait) as unknown as number; return; }
		Object.assign(this, { stood: what, lit, raisedAt: performance.now() });
		this.h.clearRect(0, 0, this.above.width, this.above.height);
		paintRelief(this.h, this.lay);
	}
	/** Paint one square's again on another canvas, whose origin is this one's corner. */
	hide(g: CanvasRenderingContext2D, x: number, y: number) { if (this.lay) stand(g, this.lay, x, y, true); }
}
