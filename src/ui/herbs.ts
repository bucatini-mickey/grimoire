/**
 * herbs.ts - what grows on the book's pages: ivy up the margins, and at the foot of a page with room to spare a few plants
 * out of a poisoner's herb garden. All of it is drawn here in single squares, the same on a page each time it is turned to.
 */
type Inks = Record<string, string>;
const INK: Inks = { d: '#2f3b20', g: '#51643a', l: '#83954f', b: '#5e4529', o: '#7d5f3a', s: '#3a2b1c', '1': '#4a4a22', '2': '#7a8038', '3': '#aeb060' };
/** By candlelight the darkest inks would be lost in the page. */
const NIGHT: Inks = { '#2f3b20': '#46572f', '#231a2e': '#57467a', '#3a2b1c': '#57422c', '#5e4529': '#75583a', '#262c5c': '#3f4888', '#5a2c50': '#7c4470', '#2a1a22': '#4a303c' };

const TAU = Math.PI * 2, PI = Math.PI;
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
	/** A leaf from its stalk, `way` round: light above, dark beneath, a rib down the middle; it droops by `bend`. */
	leaf(x: number, y: number, way: number, long: number, wide: number, bend = 0) {
		const right = Math.cos(way) >= 0, rib: [number, number][] = [], at = new Map<string, [number, number, string]>();
		let px = x, py = y, a = way;
		for (let i = 0; i <= long; i++) {
			const half = wide * Math.sin(PI * (i / long) ** 0.75);
			for (let v = -half; v <= half; v += 0.5) {
				const X = Math.round(px - Math.sin(a) * v), Y = Math.round(py + Math.cos(a) * v), up = right ? v < 0 : v > 0;
				at.set(`${X},${Y}`, [X, Y, up ? 'l' : Math.abs(v) > half - 0.8 ? 'd' : 'g']);
			}
			rib.push([px, py]);
			px += Math.cos(a); py += Math.sin(a); a += right ? bend : -bend;
		}
		for (const [X, Y, k] of at.values()) this.dot(X, Y, k);
		rib.forEach(([X, Y], i) => { if (i < long * 0.8) this.dot(X, Y, 'd'); });
	}
	/** A stem `high` tall, swaying; gives every square of it, from the ground up. */
	stem(x: number, y: number, high: number, sway: number, thick = false): [number, number][] {
		return Array.from({ length: high }, (_, i) => {
			const X = x + sway * Math.sin(i / high * 2.4);
			this.dot(X, y - i, i < high * 0.45 ? 'd' : 'g');
			if (thick && i < high * 0.6) this.dot(X + 1, y - i, 'd');
			return [X, y - i];
		});
	}
}

type Plant = { high: number; draw: (m: Brush, x: number, foot: number) => void };
export const PLANTS: Record<string, Plant> = {
	foxglove: { high: 92, draw(m, x, foot) {
		const p = m.stem(x, foot, 88, 4, true);
		for (const [i, a, l, w] of [[2, -0.25, 20, 4.6], [3, PI + 0.2, 19, 4.6], [9, -0.5, 16, 3.8], [12, PI + 0.5, 15, 3.6], [20, -0.6, 11, 2.8], [24, PI + 0.6, 10, 2.6]]) m.leaf(p[i][0], p[i][1], a, l, w, 0.035);
		const inks = { p: '#8a4a78', q: '#b476a0', w: '#ecd3dc', k: '#5a2c50' };
		for (let i = 34, n = 0; i < 86; i += n < 5 ? 6 : n < 9 ? 4 : 3, n++) {
			const [X, Y] = p[i], side = n % 2 ? 1 : -1;
			m.stamp(n < 4 ? ['.gpp..', 'gpqqp.', '.pqqqp', '..pwwp', '...kk.'] : n < 8 ? ['.gp..', 'gpqp.', '.pqwp', '..kk.'] : n < 12 ? ['.gp', 'gpq', '.k.'] : ['g', 'p'], X + side * (n < 8 ? 3 : 2), Y, inks, side);
		}
	} },
	nightshade: { high: 68, draw(m, x, foot) {
		const p = m.stem(x, foot, 34, 2, true);
		for (const [i, a, l] of [[33, -2.2, 26], [33, -0.95, 30], [20, -0.45, 19], [15, PI + 0.5, 17]]) {
			let [X, Y] = p[i];
			for (let j = 0; j < l; j++) {
				X += Math.cos(a + j * 0.012 * (Math.cos(a) > 0 ? 1 : -1)); Y += Math.sin(a + j * 0.012);
				m.dot(X, Y, 'g');
				if (j % 9 !== 7 && j !== l - 1) continue;
				const side = Math.floor(j / 9) % 2 ? 1 : -1, bx = X - side * 4, by = Y + 4;
				m.leaf(X, Y, a + side * 0.95, 11 - j * 0.08, 3.3, 0.03);
				m.line(X, Y, bx, by, 'd');
				m.stamp(['l.l.l', '.lgl.', '.kkk.', 'kwkkk', 'kkkkk', '.kkk.'], bx, by, { k: '#231a2e', w: '#a79fc0' });
			}
		}
		m.leaf(p[8][0], p[8][1], -0.2, 15, 4, 0.04); m.leaf(p[10][0], p[10][1], PI + 0.2, 14, 4, 0.04);
	} },
	poppy: { high: 78, draw(m, x, foot) {
		const bloom = m.stem(x, foot, 66, 5), pod = m.stem(x + 3, foot, 50, 12), bud = m.stem(x - 3, foot, 44, -11);
		[[4, -0.4], [6, PI + 0.4], [14, -0.7], [17, PI + 0.7]].forEach(([i, a], n) => {
			const long = 15 - n * 1.6, [X, Y] = bloom[i];
			m.leaf(X, Y, a, long, 1.6, 0.03);
			for (let j = 3; j < long - 1; j += 3) for (const s of [0.8, -0.8]) m.leaf(X + Math.cos(a) * j, Y + Math.sin(a) * j, a + s, 4, 1);
		});
		m.stamp(['....rrr.rrr....', '..rrnnrrrnnrr..', '.rrnnnrrnnnrrr.', 'rrrnnrrrrnnrrrr', 'rrrrrkkkkkrrrtr', 'trrrkkygykkrrtr', '.trrrkkgkkrrtt.', '.ttrrrkkkrrttt.', '..tttrrrrrttt..', '....ttttttt....'], bloom[65][0], bloom[65][1] - 8, { r: '#b5322a', n: '#d8604a', t: '#7c1d1e', k: '#2a1a22', y: '#c3a659' });
		m.stamp(['oyoyoyo', '.ooooo.', '..hlg..', '.hllgg.', '.hllgg.', '.hllgd.', '..lgd..', '...g...'], pod[49][0], pod[49][1] - 7, { y: '#b08d3c', h: '#c6cc8e', l: '#9aa561', g: '#6f7f45' });
		const [X, Y] = bud[43];
		m.line(X, Y, X - 4, Y - 2, 'g'); m.line(X - 4, Y - 2, X - 7, Y + 2, 'g'); m.stamp(['.gl.', 'ggll', 'ggll', 'dgrl', '.rr.'], X - 7, Y + 2, { r: '#b5322a' });
	} },
	/** Pulled up, with a face it would rather you had not woken. */
	mandrake: { high: 58, draw(m, x, foot) {
		const y = foot - 28;
		m.stamp(['...ooooll...', '..ooolllll..', '..okkollkk..', '..ookollok..', '..oooollll..', '...ookkol...', '...tdkkko...', '....ooll....', '..ooooolll..', 'oooooolllllo', 'todoooollltlo', 'ot.oooollt.l', 'ot.oooollt.o', 't..toooolt.o', 't..toooll..t', '...oooolll.t', '...oooolll..', '..oood.olll.', '..oot...oll.', '..ot....ool.', '.oot....tol.', '.ot......ol.', '.ot......to.'], x, y + 7, { o: '#a07a4a', l: '#c9a36c', d: '#6d4c2c', t: '#6d4c2c', k: '#2c1d12' });
		for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1; m.line(x + s * (4 + i % 3), y + 19 + i, x + s * (8 + i % 4), y + 21 + i, '#8a6539'); }
		for (const [a, l, w] of [[-0.2, 20, 3.8], [-2.95, 20, 3.8], [-0.6, 24, 4.4], [-2.55, 24, 4.4], [-1.05, 24, 4.6], [-2.1, 24, 4.6], [-PI / 2, 22, 4.4]]) m.leaf(x, y + 7, a, l, w, 0.03);
		for (const [i, j] of [[-8, -3], [7, -4], [0, 1]]) m.stamp(['.gg.', '.yy.', 'yhyy', 'yyyo', '.oo.'], x + i, y + j, { y: '#c9a23a', h: '#ecd27a', o: '#8f6c22' });
	} },
	toadstools: { high: 40, draw(m, x, foot) {
		const cap = (X: number, Y: number, w: number, h: number) => {
			for (let j = 0; j < h; j++) { const k = Math.round(w * Math.sqrt(1 - (1 - (j + 0.6) / h) ** 2)); for (let i = -k; i <= k; i++) m.dot(X + i, Y + j, i < -k * 0.3 && j < h * 0.7 ? '#cf4a38' : i > k * 0.55 || j === h - 1 ? '#7c1d1e' : '#ac2f27'); }
			for (let i = 1 - w; i < w; i++) m.dot(X + i, Y + h, i % 2 ? '#c9b48c' : '#8d7650');
			for (const [q, r] of [[-0.55, 0.55], [0.05, 0.2], [0.5, 0.6], [-0.1, 0.7]]) { const a = X + q * w, b = Y + r * h; m.dot(a, b, '#f3ead2'); m.dot(a + 1, b, '#f3ead2'); if (w > 8) { m.dot(a, b + 1, '#d8cba8'); m.dot(a + 1, b + 1, '#f3ead2'); } }
		};
		const stalk = (X: number, h: number, w: number) => {
			for (let i = 0; i < h; i++) for (let j = -w; j <= w; j++) m.dot(X + j, foot - i, j === w ? '#a8946a' : j === -w ? '#f6eed8' : '#e3d6b2');
			for (let j = -w - 1; j <= w + 1; j++) { m.dot(X + j, foot - h * 0.62, '#efe5c8'); m.dot(X + j, foot - h * 0.62 + 1, '#b8a47a'); m.dot(X + j, foot, '#c7b58c'); }
		};
		stalk(x, 26, 2); cap(x, foot - 36, 13, 10); stalk(x + 17, 14, 1); cap(x + 17, foot - 20, 7, 6); stalk(x - 15, 9, 1); cap(x - 15, foot - 14, 5, 5);
		for (const i of [-22, -9, 8, 24, -19, 11]) m.leaf(x + i, foot, -PI / 2 + (m.luck() - 0.5) * 0.9, 7 + m.luck() * 6, 0.6, 0.04);
	} },
	wolfsbane: { high: 86, draw(m, x, foot) {
		const p = m.stem(x, foot, 82, -4, true);
		for (const [i, a, l] of [[8, -0.25, 17], [13, PI + 0.25, 16], [24, -0.5, 13], [30, PI + 0.5, 12], [40, -0.6, 8]]) {
			const [X, Y] = p[i], q = l * 0.35, hx = X + Math.cos(a) * q, hy = Y + Math.sin(a) * q;
			m.line(X, Y, hx, hy, 'g');
			for (const f of [-0.95, -0.48, 0, 0.48, 0.95]) m.leaf(hx, hy, a + f, l * (1 - 0.22 * Math.abs(f)), 1.5, 0.02);
		}
		const inks = { b: '#3c4688', v: '#5f6ab4', w: '#a6aee0', d: '#262c5c' };
		for (let i = 46, n = 0; i < 81; i += n < 4 ? 6 : 4, n++) {
			const [X, Y] = p[i], side = n % 2 ? 1 : -1;
			m.line(X, Y + 1, X + side * 3, Y, 'g');
			m.stamp(n < 4 ? ['.bvv.', 'bvwvv', 'bvvvv', 'bbvdd', '.bvv.', '..d..'] : n < 7 ? ['.bv.', 'bvwv', 'bbvd', '.b..'] : ['bv', 'bd'], X + side * 4, Y - 3, inks, side);
		}
	} }
};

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

/** The last few drawn, by what they are of: a page is built again at every touch, and its plants are the same. */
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
export const seedOf = (page: string) => { let h = 7; for (const c of page) h = (Math.imul(h, 31) + c.codePointAt(0)!) | 0; return (h >>> 0) % 9973; };

/** The ivy up both margins of a page `W` by `H`. */
export function ivy(W: number, H: number, wide: boolean, night: boolean): HTMLCanvasElement {
	const px = wide ? 3 : 2, w = Math.floor(W / px), h = Math.floor(H / px);
	return plot(`ivy ${w} ${h} ${px} ${night}`, w, h, px, 'ivy', (g) => {
		const m = new Brush(g, 3, night);
		climb(m, wide ? 9 : 6, h, h * (wide ? 0.12 : 0.3), wide ? 1.3 : 1); climb(m, w - (wide ? 14 : 9), h, h * (wide ? 0.45 : 0.6), wide ? 1.3 : 1);
	});
}

/** A strip of ground to plant: where it runs, and how much room is over it, in pixels of the screen. */
export interface Bed { x: number; w: number; room: number }
/** What grows in these beds, or null if none has the room. The picture is as wide as `W`; its foot is the foot of the page. */
export function garden(beds: Bed[], W: number, wide: boolean, night: boolean, seed: number): HTMLCanvasElement | null {
	const px = wide ? 3 : 2, w = Math.floor(W / px), names = Object.keys(PLANTS), turn = seed % names.length, order = [...names.slice(turn), ...names.slice(0, turn)];
	const tall = Math.max(...names.map((n) => PLANTS[n].high)) + 4;
	// (each plant once: to the bed with the most empty places, the tall ones first as fewer beds have room for them)
	const all = beds.map((b) => ({ x: b.x / px, long: b.w / px, room: b.room / px, fits: Math.floor(b.w / px / 58), picks: [] as string[] }));
	for (const n of order.sort((p, q) => Number(PLANTS[q].high > 60) - Number(PLANTS[p].high > 60))) {
		const bed = all.filter((b) => b.picks.length < b.fits && PLANTS[n].high + 5 < b.room).sort((p, q) => p.picks.length - q.picks.length)[0];
		bed?.picks.push(n);
	}
	const sown = all.map((b, k) => ({ ...b, room: 0, k })).filter((b) => b.picks.length);
	if (!sown.length) return null;
	return plot(`herbs ${w} ${px} ${night} ${seed} ${JSON.stringify(sown)}`, w, tall, px, 'herbs', (g) => {
		const m = new Brush(g, seed + 1, night), foot = tall - 4;
		sown.forEach(({ x, long, fits, picks, k }) => {
			// (a few in a wide bed stand together towards its outer side)
			const step = long / Math.max(fits, 1), from = picks.length === fits ? 0 : k ? fits - picks.length : 0;
			picks.forEach((n, i) => PLANTS[n].draw(m, Math.round(x + step * (from + i + 0.5) + (m.luck() - 0.5) * 6), foot));
			for (let i = Math.round(x); i < x + long; i++) { if (m.luck() < 0.86) m.dot(i, foot + 1, 'b'); if (m.luck() < 0.3) m.dot(i, foot + 2, 'o'); if (m.luck() < 0.07) m.leaf(i, foot, -TAU / 4 + (m.luck() - 0.5), 3 + m.luck() * 4, 0.5); }
		});
	});
}
