/**
 * pieces.ts - the things of a town as they stand on the map seen aslant (relief.ts). What is a box is a box: tables,
 * benches, chests, beds are a few blocks of wood in the way of the walls. What is not is one good letter: the king of
 * a game of draughts makes a barrel, a pawn a statue, the wheel of dharma a cart's. Those letters are kept here as
 * outlines (from DejaVu Sans, whose licence allows it), so that no phone draws them its own way, or as an emoji.
 */
export type Piece = 'table' | 'stool' | 'pew' | 'bed' | 'chest' | 'shelf' | 'coffin' | 'altar' | 'hay' | 'oven' | 'fire' | 'torch' | 'barrel' | 'statue' | 'cart' | 'anvil' | 'well' | 'candle' | 'wick' | 'grave';
/** How high each stands, in squares. */
export const PIECE_HIGH: Record<Piece, number> = { table: 0.24, stool: 0.16, pew: 0.16, bed: 0.16, chest: 0.24, shelf: 0.56, coffin: 0.16, altar: 0.34, hay: 0.3, oven: 0.5, fire: 0.16, torch: 0.4, barrel: 0.3, statue: 0.4, cart: 0.2, anvil: 0.2, well: 0.22, candle: 0.2, wick: 0.2, grave: 0.5 };
export const isPiece = (u: string | undefined): u is Piece => !!u && u in PIECE_HIGH;

const MARKS: Partial<Record<Piece, { w: number; h: number; d: string }>> = {
	barrel: { w: 100, h: 96, d: 'M79 19Q83 21 85 23Q87 24 87 25Q87 26 85 28Q83 29 79 31Q68 37 50 37Q32 37 21 31Q17 29 15 28Q13 26 13 25Q13 24 15 23Q17 21 21 19Q32 13 50 13Q68 13 79 19ZM85 50Q83 52 79 54Q68 60 50 60Q32 60 21 54Q17 52 15 50Q30 57 50 57Q70 57 85 50ZM85 73Q83 75 79 77Q68 83 50 83Q32 83 21 77Q17 75 15 73Q30 79 50 79Q70 79 85 73ZM18 13Q6 19 6 25Q6 31 18 37Q31 44 50 44Q69 44 82 37Q94 31 94 25Q94 19 82 13Q69 6 50 6Q31 6 18 13ZM6 38V48Q6 54 18 60Q31 66 50 66Q69 66 82 60Q94 54 94 48V38Q91 41 87 42Q71 50 50 50Q29 50 13 42Q9 40 6 38ZM6 61V71Q6 77 18 82Q31 89 50 89Q69 89 82 82Q94 77 94 71V61Q91 63 87 65Q71 73 50 73Q29 73 13 65Q9 63 6 61ZM85 7Q93 11 96 16Q100 20 100 25V48V71Q100 76 96 80Q93 84 85 88Q71 96 50 96Q30 96 15 88Q7 84 4 80Q0 76 0 71V48V25Q0 20 4 16Q7 11 15 7Q29 0 50 0Q70 0 85 7Z' },
	statue: { w: 82, h: 100, d: 'M1 100Q0 96 0 92Q0 82 6 72Q11 62 21 57Q23 55 26 54Q24 52 23 50Q20 45 20 39Q20 34 23 29Q25 24 31 21Q32 20 34 19Q33 18 32 16Q30 14 30 11Q30 8 32 5Q33 3 36 1Q38 0 41 0Q44 0 46 1Q49 3 50 5Q52 8 52 11Q52 14 50 16Q49 18 48 19Q49 20 51 21Q56 24 59 29Q62 34 62 39Q62 45 59 50Q58 52 56 54Q59 55 61 57Q71 62 76 72Q82 82 82 92Q82 96 81 100Z' },
	cart: { w: 100, h: 98, d: 'M43 56Q46 59 50 59Q54 59 57 56Q60 53 60 49Q60 45 57 42Q54 39 50 39Q46 39 43 42Q40 45 40 49Q40 53 43 56ZM2 54Q0 52 0 49Q0 47 2 44H9Q11 32 17 24L12 19Q13 13 19 12L25 17Q33 11 45 9V2Q47 0 50 0Q52 0 55 2V9Q67 10 75 17L80 12Q87 13 88 19L83 25Q89 32 91 44H98Q100 47 100 49Q100 52 98 54H91Q90 65 83 74L88 79Q87 85 80 85L75 80Q67 87 55 89V96Q52 98 50 98Q50 98 45 96V89Q33 87 25 80L19 85Q13 85 12 79L17 74Q11 66 9 54ZM41 35Q43 34 46 33L45 16Q36 17 30 22ZM54 33Q57 34 59 35L70 22Q64 17 55 16ZM33 45Q34 42 35 41L22 30Q18 36 16 44ZM65 41Q66 42 66 45L84 44Q83 36 78 30ZM35 58Q34 56 33 53L16 54Q17 63 22 68ZM66 53Q66 55 65 57L78 68Q83 62 84 54ZM59 63Q57 64 54 65L55 82Q64 80 70 75ZM46 65Q44 64 41 63L30 75Q36 80 45 82Z' }
};
/**
 * Fire is a letter, as it always was in a terminal, that will not keep still: which letter, its colour, its weight and
 * its lean are gone through in turn. The letters are outlines a hundred high, standing on nought and either side of it,
 * thin ones: `bold` is how many hundredths are drawn about their edge.
 */
export interface Tongue { is: string; hue: string; bold?: number; size?: number; lean?: number; flip?: boolean }
/** One kind of flame: how high it stands in squares, how long each of its letters is held in ms, whether it glides from one to the next (of the same letter), and they. */
export interface Flame { high: number; ms: number; smooth?: boolean; is: Tongue[] }
type Burning = 'fire' | 'oven' | 'torch' | 'candle';
const LETTERS: Record<string, string> = {
	'\u10d0': 'M-0.2 0Q-11.8 0 -20.7 -4.5Q-29.5 -9 -34.4 -17.1Q-39.3 -25.1 -39.3 -36.2Q-39.3 -40.6 -38.5 -44.2Q-37.6 -47.8 -37.1 -49.6H-26.9Q-27.5 -47.8 -28 -44.3Q-28.6 -40.8 -28.6 -36.2Q-28.6 -28 -25.2 -22Q-21.8 -15.9 -15.4 -12.5Q-9 -9 -0.2 -9Q9.4 -9 15.7 -12.6Q22 -16.2 25.2 -22.8Q28.4 -29.3 28.4 -38Q28.4 -48.2 23.9 -54.7Q19.4 -61.3 13.5 -67Q8.9 -71.4 4.5 -76Q0.2 -80.6 -2.8 -86.4Q-5.7 -92.3 -5.7 -100H4.8Q4.8 -92.1 9.7 -85.9Q14.6 -79.7 20.7 -73.8Q25.3 -69.4 29.5 -64.3Q33.8 -59.2 36.5 -52.9Q39.3 -46.5 39.3 -38Q39.3 -27.3 34.7 -18.6Q30.1 -10 21.2 -5Q12.4 0 -0.2 0Z',
	'\u10f0': 'M-0 0Q-10 0 -16 -4Q-22 -7 -25 -12Q-28 -18 -28 -24Q-28 -25 -28 -26Q-28 -28 -27 -29H-23Q-23 -28 -23 -27Q-23 -25 -23 -24Q-23 -19 -21 -15Q-18 -10 -13 -7Q-8 -5 -0 -5Q8 -5 13 -7Q18 -9 21 -13Q23 -17 23 -22Q23 -30 17 -34Q11 -38 0 -38H-5V-42H3Q11 -42 16 -45Q22 -47 22 -54Q22 -60 16 -63Q11 -66 3 -66H-5V-70H3Q11 -70 15 -72Q19 -75 19 -79Q19 -83 16 -85Q13 -87 9 -89Q6 -90 2 -91Q-1 -93 -3 -95Q-5 -97 -5 -100H0Q0 -98 4 -96Q7 -94 12 -92Q15 -91 18 -89Q20 -87 22 -85Q24 -83 24 -79Q24 -75 21 -72Q17 -69 11 -68V-68Q15 -67 19 -66Q22 -64 25 -61Q27 -58 27 -54Q27 -49 25 -46Q23 -43 19 -42Q15 -40 11 -40V-39Q16 -39 19 -37Q23 -35 26 -31Q28 -27 28 -21Q28 -16 25 -11Q22 -6 16 -3Q9 0 -0 0Z',
	'\u2660': 'M0 -100Q6 -89 21 -70Q37 -52 37 -48Q40 -42 40 -37V-34Q40 -23 29 -16Q25 -15 21 -15Q11 -15 4 -30H2V-29Q2 -10 7 0H-7V-0Q-2 -11 -2 -30L-2 -30H-4L-7 -24Q-13 -15 -22 -15Q-34 -15 -39 -29L-40 -34V-37Q-40 -49 -27 -63Q-6 -89 -0 -100L-0 -100Z'
};
const flicker = (is: string, bold = 0): Tongue[] => [['#f08a2c', 0], ['#ffd76a', 0.14], ['#f7a83c', -0.1], ['#e8661f', 0.08], ['#ffc04a', -0.16]].map(([hue, lean]) => ({ is, bold, hue: hue as string, lean: lean as number }));
export const FLAMES: Record<Burning, Flame> = {
	// (the Georgian an, which curls as a tongue of flame does, turning about)
	fire: { high: 0.94, ms: 240, is: [
		{ is: '\u10d0', hue: '#f08a2c', bold: 6, lean: 0.05 }, { is: '\u10d0', hue: '#ffc04a', bold: 8, lean: -0.24, flip: true, size: 1.04 },
		{ is: '\u10d0', hue: '#e8661f', bold: 5, lean: 0.28, size: 0.95 }, { is: '\u10d0', hue: '#ffd76a', bold: 7, lean: -0.06, flip: true },
		{ is: '\u10d0', hue: '#f7a83c', bold: 9, lean: 0.16, size: 1.05 }, { is: '\u10d0', hue: '#ea5f22', bold: 6, lean: -0.32, flip: true, size: 0.96 }
	] },
	oven: { high: 0.3, ms: 260, is: flicker('\u2660') },
	// (the same curl, smaller, and now and then the Georgian hae, which is a flame with more to it)
	torch: { high: 0.6, ms: 260, is: [
		{ is: '\u10d0', hue: '#f08a2c', bold: 8, lean: 0.06 }, { is: '\u10d0', hue: '#ffd76a', bold: 9, lean: -0.18, flip: true }, { is: '\u10d0', hue: '#e8661f', bold: 7, lean: 0.2 },
		{ is: '\u10d0', hue: '#ffc04a', bold: 9, lean: -0.06, flip: true }, { is: '\u10f0', hue: '#f7a83c', bold: 7, size: 1.12 },
		{ is: '\u10d0', hue: '#ffd76a', bold: 8, lean: -0.22, flip: true }, { is: '\u10d0', hue: '#f08a2c', bold: 9, lean: 0.14 }, { is: '\u10d0', hue: '#ea5f22', bold: 7, lean: -0.1, flip: true }
	] },
	candle: { high: 0.28, ms: 320, is: flicker('\u2660') }
};
export const burns = (u: string | undefined): u is Burning => !!u && u in FLAMES;
/** The time all fire keeps, in ms, moved on by whoever paints it (brush.ts). */
export const fire = { now: 0 };
/** How far through its letters a flame is: no two side by side keep step. */
const through = (up: Burning, turn: number, now: number) => now / FLAMES[up].ms + turn * 2.37;
/** The step a flame is at: painted again when it moves on. One that glides has eight to a letter, half of them at rest. */
export const tongueAt = (up: Burning, turn: number, now = fire.now) => { const q = through(up, turn, now); return FLAMES[up].smooth ? Math.floor(q) * 5 + Math.max(0, Math.floor((q % 1) * 8) - 3) : Math.floor(q); };

/** What each is coloured in full daylight (look.ts): by how far its ink is from this, its other colours are lit too. */
const DAYLIT: Partial<Record<Piece, number[]>> = { shelf: [204, 144, 80], bed: [100, 100, 100], altar: [202, 198, 188], chest: [198, 152, 64], well: [202, 198, 188] };
const parts = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const paths = new Map<string, Path2D>();
/** An outline filled at (x, y), `size` of its hundredths to the canvas's pixels. */
function mark(g: CanvasRenderingContext2D, d: string, x: number, y: number, size: number, s: string) {
	if (typeof Path2D === 'undefined') return;
	let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d));
	g.save(); g.translate(x, y); g.scale(size, size); g.fillStyle = s; g.fill(p); g.restore();
}

/** Where a piece goes: its square's corner, width and depth, a pixel of its art, its two colours, and which neighbours are the same thing. */
export interface Spot { X: number; Y: number; W: number; D: number; u: number; ink: string; ground: string; left: boolean; right: boolean; turn: number }
type Mix = (a: string, b: string, k: number) => string;

export function paintPiece(g: CanvasRenderingContext2D, up: Piece, s: Spot, mix: Mix) {
	const { X, Y, W, D, u, ink, ground, left, right } = s, H = Math.round(PIECE_HIGH[up] * W), dark = (c: string, k: number) => mix(c, c, -k);
	const R = (x: number, y: number, w: number, h: number, c: string) => { if (w > 0 && h > 0) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); } };
	// (its wood, or whatever it is of, in four lights: the top's edge, the top, its front, and the lines on it)
	const wood = mix(ground, ink, 0.62), lip = mix(ground, ink, 0.86), front = mix(dark(ground, 0.3), ink, 0.36), line = mix(dark(ground, 0.4), ink, 0.2);
	const seen = parts(ink), day = DAYLIT[up], cold = Math.max(...seen) - Math.min(...seen) < 16;
	/** A colour of its own in the light it stands in: books are not bright in a dark room. */
	// (a blanket may be of any dye: a bed goes by how light it is alone)
	const light = (c: number[]) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
	if (up === 'bed') seen.fill(Math.min(1.15, light(seen) / 134) * 100);
	const hue = (c: string) => (day ? '#' + parts(c).map((v, i) => Math.min(255, Math.round((v * seen[i]) / day[i])).toString(16).padStart(2, '0')).join('') : c);
	/** A flame lights itself; one only remembered is as grey as the rest of what is. */
	const glow = (c: string) => (cold ? mix(ground, ink, 0.75) : c);
	/** Its flame, standing on `y`. */
	const flame = (y: number) => {
		if (!burns(up) || typeof Path2D === 'undefined') return;
		const f = FLAMES[up], step = tongueAt(up, s.turn), at = f.smooth ? Math.floor(step / 5) : step, t = f.is[at % f.is.length], next = f.is[(at + 1) % f.is.length];
		// (part of the way to the next, slow to leave and to arrive)
		const q = f.smooth ? (step % 5) / 5 : 0, e = q * q * (3 - 2 * q), to = (a: number, b: number) => a + (b - a) * e;
		const bold = to(t.bold ?? 0, next.bold ?? 0), k = (W * f.high * to(t.size ?? 1, next.size ?? 1)) / 100, face = to(t.flip ? -1 : 1, next.flip ? -1 : 1), d = LETTERS[t.is];
		let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d));
		g.save(); g.translate(mid, y); g.transform(1, 0, to(t.lean ?? 0, next.lean ?? 0), 1, 0, 0); g.scale(k * face, k); g.fillStyle = g.strokeStyle = glow(e ? mix(t.hue, next.hue, e) : t.hue); g.fill(p);
		if (bold) { g.lineWidth = bold; g.lineJoin = 'round'; g.stroke(p); }
		g.restore();
	};
	/** A box from `x`, `w` wide, whose top is `d` deep and whose foot is at `foot`, `h` high. */
	const box = (x: number, w: number, foot: number, d: number, h: number, top = wood, face = front, edge = lip) => {
		const t = Math.round(foot - h - d);
		R(x, t, w, d, top); R(x, t, w, u, edge); R(x, foot - h, w, h, face); R(x, foot - h, w, u, edge); R(x, foot - u, w, u, dark(face, 0.4));
	};
	const shade = (x: number, w: number, foot: number) => { g.fillStyle = 'rgba(8,6,5,.32)'; g.fillRect(Math.round(x), Math.round(foot), Math.round(w), Math.round(D * 0.12)); };
	const mid = X + W / 2, foot = Math.round(Y + D * 0.86);
	const glyph = (size: number, at: number, c: string, back?: string) => { const m = MARKS[up]!, k = (W * size) / 100, x = mid - (m.w * k) / 2, y = at - m.h * k; if (back) mark(g, m.d, x, y + u, k, back); mark(g, m.d, x, y, k, c); };
	switch (up) {
		case 'table': case 'pew': case 'stool': {
			// (tables, and benches, set side by side are one long one)
			const slim = up === 'stool' ? W * 0.27 : up === 'pew' ? u : 2 * u, a = X + (left ? 0 : slim), b = X + W - (right ? 0 : slim), w = b - a, d = D * (up === 'table' ? 0.62 : up === 'pew' ? 0.34 : 0.4), slab = Math.max(2 * u, Math.round(H * 0.42)), t = foot - H - d;
			shade(a, w, foot - u);
			R(a, foot - H, w, H - u, 'rgba(8,6,5,.42)');
			for (const x of [left ? NaN : a + u, right ? NaN : b - 4 * u]) if (x === x) R(x, foot - H, 3 * u, H, front);
			R(a, t, w, d, wood); R(a, t, w, u, lip); R(a, foot - H, w, slab, front); R(a, foot - H, w, u, lip);
			// (its boards)
			if (up === 'table') for (const k of [0.36, 0.68]) R(a, t + d * k, w, Math.max(1, u * 0.7), mix(wood, line, 0.55));
			break;
		}
		case 'bed': {
			const a = X + 2 * u, w = W - 4 * u, d = D * 0.72, t = foot - H - d, oak = hue('#8a6238'), linen = hue('#d8cdb4');
			shade(a, w, foot - u); box(a, w, foot, d, H, oak, dark(oak, 0.35), mix(oak, '#ffffff', 0.15));
			R(a + u, t + u, w * 0.3, d - 2 * u, linen); R(a + u + w * 0.3, t + u, w * 0.7 - 2 * u, d - u, mix(ground, ink, 0.66)); R(a + u + w * 0.3, t + u, 2 * u, d - u, mix(ground, ink, 0.88));
			break;
		}
		case 'chest': {
			const a = X + 4 * u, w = W - 8 * u; shade(a, w, foot - u); box(a, w, foot, D * 0.42, H);
			R(a, foot - H * 0.62, w, u, line); R(mid - 1.5 * u, foot - H * 0.72, 3 * u, 3 * u, hue('#ffe08a'));
			break;
		}
		case 'coffin': { const a = X + 2 * u, w = W - 4 * u; shade(a, w, foot - u); box(a, w, foot, D * 0.46, H); R(a + 4 * u, foot - H - D * 0.24, w - 8 * u, u, lip); R(a + 7 * u, foot - H - D * 0.38, u, D * 0.3, lip); break; }
		case 'altar': { const a = X + (left ? 0 : 2 * u), w = W - (left ? 0 : 2 * u) - (right ? 0 : 2 * u), cloth = hue('#d8ccb0'); shade(a, w, foot - u); box(a, w, foot, D * 0.5, H); R(mid - W * 0.2, foot - H - D * 0.5, W * 0.4, D * 0.5 + H * 0.55, cloth); R(mid - W * 0.2, foot - H * 0.55, W * 0.4, u, hue('#b84a34')); break; }
		case 'hay': { const a = X + 3 * u, w = W - 6 * u; shade(a, w, foot - u); box(a, w, foot, D * 0.44, H); for (let i = 0; i < 6; i++) R(a + 2 * u + ((i * 7 + s.turn * 3) % 16) * u, foot - H + (1 + (i * 5) % 6) * u, 2 * u, u, i & 1 ? line : lip); for (const k of [0.28, 0.68]) R(a + w * k, foot - H - D * 0.44, u, D * 0.44 + H, line); break; }
		case 'shelf': {
			const a = X + (left ? 0 : u), w = W - (left ? 0 : u) - (right ? 0 : u), hues = ['#9c3f32', '#4c6a8e', '#b08a3c', '#5f7a48', '#83607e'];
			shade(a, w, foot - u); box(a, w, foot, D * 0.24, H, wood, dark(front, 0.35));
			// (its books, no two shelves alike)
			const deep = (H - 2 * u) / 2;
			for (let r = 0; r < 2; r++) { const base = foot - u - (1 - r) * deep; for (let i = 0, x = a + 2 * u; x < a + w - 3 * u; i++) { const n = (i * 7 + r * 5 + s.turn * 3) % 5, bw = (2 + (n & 1)) * u; if (n !== 4 || i % 3) R(x, base - deep + (2 + (n % 3) * 0.6) * u, bw - Math.max(1, u * 0.5), deep - (2 + (n % 3) * 0.6) * u, hue(hues[n])); x += bw; } R(a, base, w, u, lip); }
			break;
		}
		case 'oven': {
			const a = X + u, w = W - 2 * u, stone = mix(ground, '#a89c8c', 0.36); shade(a, w, foot - u); box(a, w, foot, D * 0.4, H, mix(stone, '#ffffff', 0.08), dark(stone, 0.3), mix(stone, '#ffffff', 0.25));
			const m = W * 0.27; R(mid - m, foot - H * 0.72, 2 * m, H * 0.72 - u, '#1a0f0a'); R(mid - m + u, foot - H * 0.72 - u, 2 * m - 2 * u, u, '#1a0f0a');
			flame(foot - 1.5 * u);
			break;
		}
		case 'fire': {
			// Logs laid across each other, and the flame off them.
			if (!cold) { g.fillStyle = 'rgba(255,140,50,.16)'; g.beginPath(); g.ellipse(mid, foot - 2 * u, W * 0.5, D * 0.3, 0, 0, 2 * Math.PI); g.fill(); }
			for (const [x, w, y] of [[-9, 18, 0], [-6, 12, -3]]) { R(mid + x * u, foot + (y - 3) * u, w * u, 3 * u, cold ? front : '#5a3a22'); R(mid + x * u, foot + (y - 3) * u, w * u, u, cold ? wood : '#8a5c34'); }
			flame(foot - 3 * u);
			break;
		}
		case 'torch': {
			R(mid - u, foot - W * 0.5, 2 * u, W * 0.5, mix(ground, '#8a5c34', 0.8)); R(mid - 2 * u, foot - W * 0.5, 4 * u, 2 * u, mix(ground, '#b9b0a0', 0.6));
			flame(foot - W * 0.46);
			break;
		}
		case 'candle': case 'wick': {
			// (a wick is a candle out of sight: nobody sees it burn, and only the stick is remembered)
			const lit = up === 'candle', c = (h: string, k: number) => (lit ? mix(ground, h, k) : mix(ground, ink, k * 0.45));
			R(mid - 3 * u, foot - 2 * u, 6 * u, 2 * u, c('#a8883f', 0.75)); R(mid - 1.5 * u, foot - W * 0.32, 3 * u, W * 0.32 - 2 * u, c('#efe4cc', 0.9));
			flame(foot - W * 0.29);
			break;
		}
		case 'well': {
			const a = X + 2 * u, w = W - 4 * u, d = D * 0.62; shade(a, w, foot - u); box(a + 2 * u, w - 4 * u, foot, d, H); R(a, foot - H - d + 2 * u, w, d - 4 * u, wood); R(a, foot - H - 2 * u, w, H - 2 * u, front);
			R(a + 4 * u, foot - H - d + 3 * u, w - 8 * u, d - 6 * u, hue('#1c3040')); R(a + 6 * u, foot - H - d + 5 * u, 5 * u, u, hue('#6f93a8'));
			for (let i = 0; i < 4; i++) R(a + 3 * u + i * 5 * u, foot - H + 2 * u, u, H - 4 * u, line);
			break;
		}
		case 'barrel': {
			// (its staves behind the letter, so that it is a thing and not a sketch of one)
			const w = W * 0.7, h = w * 0.96; shade(mid - w / 2, w, foot - u); R(mid - w / 2 + u, foot - h * 0.82, w - 2 * u, h * 0.7, wood); R(mid - w * 0.36, foot - h * 0.14, w * 0.72, h * 0.12, front); R(mid - w * 0.36, foot - h * 0.95, w * 0.72, h * 0.16, wood);
			R(mid - w / 2 + u, foot - h * 0.6, w * 0.16, h * 0.46, front); R(mid + w / 2 - u - w * 0.16, foot - h * 0.6, w * 0.16, h * 0.46, front); glyph(0.74, foot, line);
			break;
		}
		case 'grave': { const w = W * 0.46, a = mid - w / 2; shade(a - u, w + 2 * u, foot - u); R(a, foot - H, w, H, wood); R(a + 2 * u, foot - H - 2 * u, w - 4 * u, 2 * u, wood); R(a + 2 * u, foot - H - 2 * u, w - 4 * u, u, lip); R(a, foot - H, u, H, lip); R(a + w - 2 * u, foot - H, 2 * u, H, front); R(mid - u, foot - H + 2 * u, 2 * u, H * 0.55, line); R(mid - 3 * u, foot - H + 4 * u, 6 * u, 2 * u, line); break; }
		case 'statue': R(mid - 7 * u, foot - 3 * u, 14 * u, 3 * u, front); R(mid - 7 * u, foot - 3 * u, 14 * u, u, lip); glyph(0.86, foot - 3 * u, lip, line); break;
		case 'cart': box(X + 2 * u, W - 4 * u, foot - 4 * u, D * 0.4, H); { const m = MARKS.cart!, k = (W * 0.42) / 100; for (const x of [X + 2 * u, X + W - 2 * u - m.w * k]) mark(g, m.d, x, foot - m.h * k, k, lip); } break;
		case 'anvil': {
			// (on its block: a face, a waist, and the horn off one end)
			shade(mid - 6 * u, 12 * u, foot - u); R(mid - 5 * u, foot - 4 * u, 10 * u, 4 * u, mix(ground, '#7a5230', 0.45)); R(mid - 3 * u, foot - 7 * u, 6 * u, 3 * u, front);
			R(mid - 6 * u, foot - 13 * u, 12 * u, 3 * u, wood); R(mid - 6 * u, foot - 13 * u, 12 * u, u, lip); R(mid - 6 * u, foot - 10 * u, 12 * u, 3 * u, front); R(mid + 6 * u, foot - 12 * u, 4 * u, 2 * u, wood); R(mid + 6 * u, foot - 12 * u, 4 * u, u, lip);
			break;
		}
	}
}
