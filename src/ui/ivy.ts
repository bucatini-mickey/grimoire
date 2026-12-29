/** ivy.ts - the ivy up the margins of the book's pages, drawn here in single squares, the same each time a page is turned to. */
type Inks = Record<string, string>;
const INK: Inks = { d: '#2f3b20', g: '#51643a', l: '#83954f', b: '#5e4529', o: '#7d5f3a', s: '#3a2b1c', '1': '#4a4a22', '2': '#7a8038', '3': '#aeb060' };
/** By candlelight the darkest inks would be lost in the page. */
const NIGHT: Inks = { '#2f3b20': '#46572f', '#231a2e': '#57467a', '#3a2b1c': '#57422c', '#5e4529': '#75583a', '#262c5c': '#3f4888', '#5a2c50': '#7c4470', '#2a1a22': '#4a303c' };

class Brush {
	private s: number;
	private readonly g: CanvasRenderingContext2D;
	private readonly night: boolean;
	constructor(g: CanvasRenderingContext2D, seed: number, night: boolean) { this.g = g; this.night = night; this.s = seed * 7919 + 13; }
	/** The next piece of chance, 0 to 1. */
	luck(): number { this.s = (Math.imul(this.s ^ this.s >>> 15, 2246822519) + 0x9e3779b9) | 0; const h = Math.imul(this.s ^ this.s >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
	dot(x: number, y: number, ink: string) { const k = INK[ink] ?? ink; this.g.fillStyle = (this.night && NIGHT[k]) || k; this.g.fillRect(Math.round(x), Math.round(y), 1, 1); }
	line(x0: number, y0: number, x1: number, y1: number, ink: string) { const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) this.dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, ink); }
	/** A small picture in letters, its top middle at (x, y); `side` -1 turns it round. */
	stamp(rows: string[], x: number, y: number, inks: Inks = {}, side = 1) { rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') this.dot(x + (i - (r.length >> 1)) * side, y + j, inks[c] ?? c); })); }
}

const LEAVES = [['..l..', '.lgl.', 'lgglg', 'gldgg', '.gdg.', '..d..'], ['.l..', 'lgl.', 'ggdg', '.dg.'], ['.l.', 'ldg', '.d.']];
/** Ivy from the foot of the page at `x` up to `top`, thinning to its tip. */
function climb(m: Brush, x0: number, foot: number, top: number, sway: number) {
	const shoots: [number, number, number, number, number][] = [];
	for (let y = foot; y > top; y--) {
		const up = (foot - y) / (foot - top), x = x0 + 2.4 * sway * Math.sin(y / 14 + x0) + 1.2 * Math.sin(y / 5.1);
		m.dot(x, y, 'b');
		if (up < 0.55) m.dot(x + 1, y, 's');
		if (up < 0.2) m.dot(x - 1, y, 'o');
		if ((foot - y) % 7 === 4) shoots.push([x, y, Math.floor((foot - y) / 7) % 2 ? 1 : -1, up < 0.6 ? 0 : up < 0.88 ? 1 : 2, 2 + m.luck() * 2]);
	}
	for (const [x, y, side, size, long] of shoots) {
		m.line(x, y, x + side * long, y - 2, 'b');
		m.stamp(LEAVES[m.luck() < 0.25 ? Math.min(2, size + 1) : size], x + side * (long + (size ? 1 : 2)), y - (size ? 4 : 6), m.luck() < 0.3 ? { d: '1', g: '2', l: '3' } : {});
		if (m.luck() < 0.18) m.stamp(['.kk', 'kwk', 'kk.'], x - side * 3, y, { k: '#231a2e', w: '#a79fc0' });
	}
}

/** The last few drawn, by what they are of: a page is built again at every touch, and its ivy is the same. */
const drawnAlready = new Map<string, HTMLCanvasElement>();
function plot(key: string, w: number, h: number, px: number, cls: string, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
	let c = drawnAlready.get(key);
	if (!c) {
		c = document.createElement('canvas');
		c.width = w; c.height = h; c.className = cls;
		c.setAttribute('aria-hidden', 'true');
		c.style.width = `${w * px}px`; c.style.height = `${h * px}px`;
		paint(c.getContext('2d')!);
		if (drawnAlready.size > 7) drawnAlready.delete(drawnAlready.keys().next().value!);
	} else drawnAlready.delete(key);
	drawnAlready.set(key, c);
	return c;
}
/** The ivy up both margins of a page `W` by `H`. */
export function ivy(W: number, H: number, wide: boolean, night: boolean): HTMLCanvasElement {
	const px = wide ? 3 : 2, w = Math.floor(W / px), h = Math.floor(H / px);
	return plot(`ivy ${w} ${h} ${px} ${night}`, w, h, px, 'ivy', (g) => {
		const m = new Brush(g, 3, night);
		climb(m, wide ? 9 : 6, h, h * (wide ? 0.12 : 0.3), wide ? 1.3 : 1); climb(m, w - (wide ? 14 : 9), h, h * (wide ? 0.45 : 0.6), wide ? 1.3 : 1);
	});
}
