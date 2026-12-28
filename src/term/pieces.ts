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
/** One kind of flame: how high it stands in squares, how long each of its letters is held in ms, and they. */
export interface Flame { high: number; ms: number; is: Tongue[] }
type Burning = 'fire' | 'oven' | 'torch' | 'candle';
const LETTERS: Record<string, string> = {
	'\u120d': 'M-39 0Q-38 -19 -35 -33Q-32 -47 -28 -56Q-23 -65 -17 -71Q-11 -76 -2 -79L-11 -100H-2L39 0H31L0 -72Q-6 -70 -12 -66Q-17 -61 -21 -53Q-24 -45 -26 -34H-13Q-4 -34 1 -30Q5 -25 5 -18Q5 -10 -0 -5Q-6 0 -16 0ZM-31 -6H-18Q-10 -6 -6 -9Q-3 -12 -3 -18Q-3 -23 -6 -25Q-9 -28 -15 -28H-28Q-28 -25 -29 -21Q-29 -17 -30 -13Q-30 -10 -31 -6Z',
	'\u05e9': 'M-2 0Q-16 0 -26 -7Q-37 -13 -42 -26Q-47 -39 -47 -57V-100H-39V-57Q-39 -41 -35 -29Q-30 -18 -22 -12Q-14 -6 -2 -6H1Q13 -6 22 -12Q30 -18 35 -29Q39 -41 39 -57V-100H47V-57Q47 -39 41 -26Q36 -13 26 -7Q16 0 1 0ZM-41 -39 -41 -44Q-30 -44 -22 -48Q-13 -52 -9 -60Q-4 -68 -4 -79V-100H4V-80Q4 -70 1 -62Q-2 -54 -8 -49Q-14 -44 -22 -41Q-30 -38 -41 -39Z',
	'\u10d0': 'M-0 0Q-12 0 -21 -5Q-30 -9 -34 -17Q-39 -25 -39 -36Q-39 -41 -38 -44Q-38 -48 -37 -50H-27Q-27 -48 -28 -44Q-29 -41 -29 -36Q-29 -28 -25 -22Q-22 -16 -15 -12Q-9 -9 -0 -9Q9 -9 16 -13Q22 -16 25 -23Q28 -29 28 -38Q28 -48 24 -55Q19 -61 13 -67Q9 -71 5 -76Q0 -81 -3 -86Q-6 -92 -6 -100H5Q5 -92 10 -86Q15 -80 21 -74Q25 -69 30 -64Q34 -59 37 -53Q39 -46 39 -38Q39 -27 35 -19Q30 -10 21 -5Q12 0 -0 0Z',
	'\u706b': 'M-33 -79 -25 -77Q-26 -71 -28 -64Q-29 -58 -32 -53Q-35 -47 -40 -43L-48 -48Q-43 -51 -40 -56Q-37 -61 -36 -67Q-34 -73 -33 -79ZM36 -79 45 -76Q42 -71 39 -65Q36 -59 33 -54Q30 -49 27 -45L20 -48Q23 -52 26 -58Q29 -63 32 -69Q34 -75 36 -79ZM-1 -100H4V-64Q4 -61 5 -57Q5 -52 7 -47Q9 -42 12 -36Q16 -31 21 -25Q26 -20 33 -16Q40 -11 50 -8Q49 -7 48 -5Q47 -4 46 -3Q45 -1 44 0Q35 -4 28 -9Q20 -14 15 -19Q10 -25 7 -30Q4 -36 2 -40Q0 -45 -1 -48Q-1 -45 -3 -40Q-5 -36 -8 -30Q-11 -25 -16 -19Q-21 -14 -28 -9Q-35 -4 -44 0Q-45 -1 -46 -2Q-47 -3 -48 -5Q-49 -6 -50 -7Q-39 -11 -31 -17Q-23 -23 -18 -29Q-13 -36 -10 -43Q-7 -49 -6 -55Q-5 -60 -5 -64V-100Z',
	'\u2660': 'M0 -100Q6 -89 21 -70Q37 -52 37 -48Q40 -42 40 -37V-34Q40 -23 29 -16Q25 -15 21 -15Q11 -15 4 -30H2V-29Q2 -10 7 0H-7V-0Q-2 -11 -2 -30L-2 -30H-4L-7 -24Q-13 -15 -22 -15Q-34 -15 -39 -29L-40 -34V-37Q-40 -49 -27 -63Q-6 -89 -0 -100L-0 -100Z'
};
const flicker = (is: string, bold = 0): Tongue[] => [['#f08a2c', 0], ['#ffd76a', 0.14], ['#f7a83c', -0.1], ['#e8661f', 0.08], ['#ffc04a', -0.16]].map(([hue, lean]) => ({ is, bold, hue: hue as string, lean: lean as number }));
export const FLAMES: Record<Burning, Flame> = {
	fire: { high: 0.94, ms: 260, is: [{ is: '\u120d', hue: '#f08a2c' }, { is: '\u05e9', hue: '#ffd76a' }, { is: '\u10d0', hue: '#f7a83c' }, { is: '\u706b', hue: '#e8661f' }] },
	oven: { high: 0.3, ms: 260, is: flicker('\u2660') },
	torch: { high: 0.7, ms: 260, is: flicker('\u10d0', 7).map((t, i) => ({ ...t, flip: i % 2 > 0 })) },
	candle: { high: 0.28, ms: 320, is: flicker('\u2660') }
};
export const burns = (u: string | undefined): u is Burning => !!u && u in FLAMES;
/** The time all fire keeps, in ms, moved on by whoever paints it (brush.ts). */
export const fire = { now: 0 };
/** Which of its letters a flame is at: no two side by side keep step. */
export const tongueAt = (up: Burning, turn: number, now = fire.now) => Math.floor(now / FLAMES[up].ms + turn * 2.37);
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
		const f = FLAMES[up], t = f.is[tongueAt(up, s.turn) % f.is.length], d = LETTERS[t.is], k = (W * f.high * (t.size ?? 1)) / 100;
		let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d));
		g.save(); g.translate(mid, y); g.transform(1, 0, t.lean ?? 0, 1, 0, 0); g.scale(t.flip ? -k : k, k); g.fillStyle = g.strokeStyle = glow(t.hue); g.fill(p);
		if (t.bold) { g.lineWidth = t.bold; g.lineJoin = 'round'; g.stroke(p); }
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
