/**
 * deaths.ts - the ways a death can be staged. Only the one named in LIVE is ever shown; the others are kept, whole and
 * working, to go back to: change LIVE and nothing else.
 */
import { texturaPixels } from '../ui/ascii.ts';

export interface Dying { names: string[]; t: number; /** How far it has come up, or lifted, 0 to 1. */ show: number; W: number; H: number; /** The widest a name may be, and its largest square. */ wide: number; most: number; colour?: string }
type Way = (g: CanvasRenderingContext2D, d: Dying) => void;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
const speck = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

interface Laid { text: string; x: number; y: number; w: number; h: number; u: number; /** Every filled square, or none for a name the great letters cannot spell. */ at: { i: number; j: number; cap: boolean }[]; across: number }
/** The names one under another, their middle at `mid`, each no wider than there is room for. */
function lay(g: CanvasRenderingContext2D, d: Dying, mid: number, most: number): Laid[] {
	const gap = most * 12 + Math.min(34, most * 5);
	return d.names.map((text, n) => {
		const y = mid + (n - (d.names.length - 1) / 2) * gap, px = texturaPixels(text, 0);
		if (!px) {
			const size = Math.min(44, d.wide / Math.max(4, text.length) * 1.6);
			g.font = `700 ${size}px "Grimoire Title","Grimoire Sans",Georgia,serif`;
			const w = Math.min(d.wide, g.measureText(text).width);
			return { text, x: d.W / 2 - w / 2, y: y - size / 2, w, h: size, u: 3, at: [], across: 1 };
		}
		const u = Math.max(1, Math.min(most, Math.floor(d.wide / px.w))), at: Laid['at'] = [];
		px.at.forEach((r, j) => r.forEach((p, i) => { if (p) at.push({ i, j, cap: p === 1 }); }));
		return { text, x: Math.round(d.W / 2 - px.w * u / 2), y: Math.round(y - 6 * u), w: px.w * u, h: 12 * u, u, at, across: px.w };
	});
}
/** A name the great letters cannot spell, in the title's own. */
function plain(g: CanvasRenderingContext2D, d: Dying, b: Laid, ink: string) {
	g.font = `700 ${b.h}px "Grimoire Title","Grimoire Sans",Georgia,serif`;
	g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
	g.fillText(b.text, d.W / 2, b.y + b.h / 2, d.wide);
}
const box = (g: CanvasRenderingContext2D, ink: string, x: number, y: number, w: number, h: number) => { g.fillStyle = ink; g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h)); };

/** The name is read by candlelight. The flame goes out, and smoke is all that is left. */
const candle: Way = (g, d) => {
	const { t, W, H, show } = d;
	// (the candle and its smoke stand over the names, so the names sit lower, and shrink before they leave the screen)
	const most = Math.max(1, Math.min(d.most, Math.floor(H / (20 + 17 * d.names.length)))), u = most, block = d.names.length * (most * 12 + Math.min(34, most * 5));
	const mid = Math.min(H * 0.5 + u * 3, H - block / 2 - u * 2), names = lay(g, d, mid, most);
	const s = clamp((t - 0.46) / 0.5), out = t > 0.46, lx = Math.round(W / 2), ly = Math.round(names[0].y - u * 7), beat = Math.floor(t * 28);
	const glow = out ? Math.max(0, 1 - s * 7) : 0.8 + 0.2 * speck(Math.floor(t * 34), 1), left = 0.12 * (1 - s), reach = Math.max(...names.map((b) => b.w)) * 0.75 + 40 + (names.length - 1) * most * 9;
	const lit = (x: number, y: number) => { g.globalAlpha = show * clamp(Math.max(left, glow * (1.15 - Math.hypot(x - lx, y - ly) / reach * 0.7))); };
	for (const b of names) {
		if (!b.at.length) { lit(lx, b.y); plain(g, d, b, '#f0c27a'); }
		for (const p of b.at) { const x = b.x + p.i * b.u, y = b.y + p.j * b.u; lit(x, y); box(g, p.cap ? '#ffdf9c' : '#f0c27a', x, y, b.u, b.u); }
	}
	g.globalAlpha = show;
	box(g, '#e9dcc0', lx - u, ly - u * 2, u * 3, u * 5); box(g, '#cbb994', lx + u, ly - u * 2, u, u * 5);
	box(g, '#8a6a3a', lx - u * 3, ly + u * 3, u * 7, u); box(g, '#2b211b', lx, ly - u * 3, u, u);
	if (!out) {
		const f = beat % 3, tall = f > 0 ? 1 : 0;
		box(g, '#e8792e', lx - u, ly - u * 6, u * 3, u * 3); box(g, '#ffd45e', lx, ly - u * (6 + tall), u, u * (3 + tall)); box(g, '#fff3b8', lx, ly - u * 4, u, u);
		if (f === 2) box(g, '#e8792e', lx + u, ly - u * 7, u, u);
		return;
	}
	for (let n = 0; n < 30; n++) {
		const a = clamp(s * 1.4 - n * 0.022), z = u * (a > 0.4 ? 2 : 1);
		if (a <= 0) continue;
		g.globalAlpha = show * (1 - a) * 0.75;
		box(g, '#b9b2a6', lx + Math.sin(a * 7 + n * 0.35) * u * (1 + a * 5), ly - u * 4 - a * H * 0.42, z, z);
	}
};

/** Struck through, as in a ledger; what is struck comes away as dust. */
const ledger: Way = (g, d) => {
	const { t, show } = d, ink = d.colour ?? '#f3e8d0', ash = clamp((t - 0.5) / 0.5);
	lay(g, d, d.H * 0.42, d.most).forEach((b, n) => {
		const cut = ease((t - 0.3 - n * 0.05) / 0.16), u = b.u;
		g.globalAlpha = show * (1 - 0.55 * ash);
		if (!b.at.length) plain(g, d, b, ink);
		for (const p of b.at) box(g, p.cap ? '#fff7e5' : ink, b.x + p.i * u, b.y + p.j * u, u, u);
		g.globalAlpha = show;
		if (cut > 0) for (let k = 0; k < (b.w + 8 * u) * cut; k += u) box(g, '#c8402f', b.x - 4 * u + k, b.y + b.h * 0.56 + (speck(k, n) > 0.7 ? u * 0.6 : 0), u, u * (1.2 + speck(k, 9) * 0.8));
		if (ash > 0) for (let k = 0; k < 44; k++) { const a = clamp(ash * 1.3 - speck(k, 3) * 0.4); g.globalAlpha = a > 0 ? show * (1 - a) * 0.8 : 0; box(g, d.colour ?? '#d3c5ab', b.x + speck(k, 1) * b.w + a * 30 * (speck(k, 5) - 0.3), b.y + speck(k, 2) * b.h + a * a * 110, u, u); }
	});
};

/** The name breaks into crows, which scatter upward. */
const crows: Way = (g, d) => {
	const { t, show, W, H } = d, ink = d.colour ?? '#f3e8d0';
	for (const b of lay(g, d, H * 0.46, d.most)) {
		const u = b.u;
		if (!b.at.length) { g.globalAlpha = show * (1 - clamp((t - 0.3) / 0.4)); plain(g, d, b, ink); }
		for (const { i, j, cap } of b.at) {
			const x0 = b.x + i * u, y0 = b.y + j * u, a = clamp((t - 0.26 - i / b.across * 0.22 - speck(i, j) * 0.06) / 0.45);
			g.globalAlpha = show;
			if (a <= 0) { box(g, cap ? '#fff7e5' : ink, x0, y0, u, u); continue; }
			if (speck(i, j + 3) > 0.34) { g.globalAlpha = show * clamp(1 - a * 3); box(g, ink, x0, y0 + a * u * 8, u, u); continue; }
			const way = -Math.PI / 2 + (speck(i, j) - 0.5) * 2.5, far = a * a * (W * 0.5 + H * 0.3) + a * u * 3, z = u * (0.6 + speck(j, i) * 0.45), wing = Math.floor(t * 30 + i * 3) % 2 ? -z : z * 0.6;
			const x = x0 + Math.cos(way) * far + Math.sin(a * 9 + i) * u * 2, y = y0 + Math.sin(way) * far * 0.8, coat = speck(i, 9) > 0.5 ? '#cfc6b4' : '#8f8798';
			box(g, coat, x - z / 2, y, z * 1.5, z); box(g, coat, x - z * 2, y + wing, z * 1.6, z * 0.8); box(g, coat, x + z, y + wing, z * 1.6, z * 0.8); box(g, '#d8a84a', x + z * 0.2, y + z, z * 0.4, z * 0.4);
		}
	}
};

export const WAYS: Record<'candle' | 'ledger' | 'crows', { draw: Way; long: number }> = { candle: { draw: candle, long: 2700 }, ledger: { draw: ledger, long: 2300 }, crows: { draw: crows, long: 2600 } };
/** The one the game shows. */
export const LIVE: keyof typeof WAYS = 'candle';
