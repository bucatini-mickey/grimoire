/**
 * blockface.ts - a face in big squares: brows, eyes, a nose and a mouth as whole blocks of a small grid, from the
 * same few numbers (rig.ts) and choices (rigface.ts FaceStyle) as the faces in letters. letterface.ts paints it
 * three ways over a whole square (CUTS), and as the mask an outline wears.
 */
import type { Rig } from '../avatar/rig.ts';
import type { FaceStyle } from '../avatar/rigface.ts';

/** How a face fills its square: each player's own choice (Look.cut, the number; add at the end). */
export const CUTS = ['Blocks', 'Letter hood', 'Woven'] as const;
export type Cut = 0 | 1 | 2;
/** What the choices are called where they are drawn in blocks. */
export const BLOCK_NAMES: Partial<Record<keyof FaceStyle, string[]>> = { brow: ['Line', 'Thick', 'Wavy', 'Bushy', 'Short', 'None'], eye: ['Dark', 'Wide', 'Slanted', 'Lashes', 'Round'], nose: ['Block', 'V', 'L', 'Broad', 'J'] };

/** One block: where, how large, and what it is of. */
export interface Block { x: number; y: number; w: number; h: number; of: 'ink' | 'white' | 'nose' | 'tongue' | 'glint' }
const lean = (v: number) => Math.max(-7, Math.min(7, v - 8)) / 7;

/** The face on a grid `W` wide (16, or 12 for a mask) and 16 high. Nothing falls outside it. */
export function blockFace(r: Rig, s: FaceStyle, W = 16): Block[] {
	const H = 16, out: Block[] = [], X = Math.round(lean(r.yaw) * 1.3), Y = -Math.round(lean(r.pitch) * 1.2), small = W < 16;
	const put = (x: number, y: number, w: number, h: number, of: Block['of'] = 'ink') => {
		const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
		x = Math.max(0, x); y = Math.max(0, y);
		if (x1 > x && y1 > y) out.push({ x, y, w: x1 - x, h: y1 - y, of });
	};
	// Behind glasses every eye is a dark pupil on a pale lens, or the frame and the eye would be one black lump.
	const lens = s.glasses > 0 && s.glasses !== 3, whites = lens || s.eye === 1 || s.eye === 4, ew = whites ? (small ? 3 : 4) : s.eye === 2 ? 3 : 2, ex = whites ? (small ? 1 : 2) : s.eye === 2 && small ? 1 : small ? 2 : 3;
	// A tilt of the head sets one side a square lower.
	const tilt = lean(r.roll) > 0.45 ? 1 : lean(r.roll) < -0.45 ? -1 : 0, gx = lean(r.gazeX), gy = -lean(r.gazeY);
	for (const side of [0, 1]) {
		const open = side ? r.eyeR : r.eyeL, up = lean(side ? r.browR : r.browL), wide = open >= 14 ? 1 : 0, low = Y + (tilt > 0 === !!side && tilt ? 1 : 0);
		const x = (side ? W - ex - ew : ex) + X, y = 5 + low, out1 = side ? x + ew - 1 : x, away = side ? 1 : -1;
		if (s.glasses === 3) { put(x - 1, y - (small ? 0 : 1), ew + 2, small ? 3 : 4); put(x, y, 1, 1, 'glint'); }
		else if (open <= 3) put(x - (whites ? 0 : side ? 0 : 1), y + 2, ew + (whites ? 0 : 1), 1);
		else {
			const half = open <= 7 ? 1 : 0;
			if (whites) {
				const h = lens ? 3 : 3 + wide - half, t = lens ? y : y - wide + half;
				if (s.eye === 4 && h > 2 && !lens) { put(x + 1, t, ew - 2, 1, 'white'); put(x, t + 1, ew, h - 2, 'white'); put(x + 1, t + h - 1, ew - 2, 1, 'white'); } else put(x, t, ew, h, 'white');
				const pw = small ? 1 : 2, room = ew - pw, px = Math.round(room / 2 + gx * room * 0.75);
				put(x + Math.max(0, Math.min(room, px)), t + (h > 2 ? (gy > 0.4 ? 1 : gy < -0.4 ? 0 : lens ? 1 - wide : wide) : 0), pw, Math.min(2, h));
			} else {
				const g = Math.abs(gx) > 0.45 ? Math.sign(gx) : 0;
				if (s.eye === 2) { put(x + g + (side ? 0 : 1), y + 1 - wide + half, 2, 2 + wide - half); put(x + g + (side ? 2 : 0), y - wide, 1, 2); }
				else { put(x + g, y - wide + half, 2, 3 + wide - half); if (s.eye === 3) { put(out1 + away + g, y - wide, 1, 1); } }
			}
		}
		if (s.glasses && s.glasses !== 3) {
			// Frames: round ones lose their corners, wire ones are only the lower half.
			const L = x - 1, w = ew + 2, t = y - 1, h = 5, c = s.glasses === 1 ? 1 : 0;
			if (s.glasses !== 4) put(L + c, t, w - 2 * c, 1);
			put(L + c, t + h - 1, w - 2 * c, 1);
			const from = s.glasses === 4 ? t + 2 : t + 1;
			put(L, from, 1, t + h - 1 - from); put(L + w - 1, from, 1, t + h - 1 - from);
		}
		// Brows, a square up when raised; lowered, the inner end drops.
		const worn = s.glasses > 0, thick = !worn && (s.brow === 1 || s.brow === 3) ? 2 : 1, short = s.brow === 4 ? 1 : 0, by = (worn ? 2 : 3) + low - (up > 0.3 ? 1 : 0) - (thick - 1);
		if (s.brow === 5 && Math.abs(up) <= 0.3) continue;
		const bx = x - (whites ? 0 : 1) + (short && !side ? 1 : 0), bw = ew + (whites ? 0 : 2) - short;
		if (up < -0.3 && !worn) { put(side ? bx + 1 : bx, by, bw - 1, thick); put(side ? bx : bx + bw - 1, by + 1, 1, thick); }
		else if (s.brow === 2 && !worn) for (let i = 0; i < bw; i++) put(bx + i, by - ((i + side) % 2), 1, 1);
		else { put(bx, by, bw, thick); if (s.brow === 3 && !worn) for (let i = side; i < bw; i += 2) put(bx + i, by - 1, 1, 1); }
	}
	if (s.glasses) { const a = ex + ew + 1 + X, b = W - ex - ew - 1 + X; put(a, 5 + Y, b - a, 1); }
	const n = W / 2 - 1 + X, ny = (small ? 8 : 8) + Y;
	if (s.nose === 0) { if (!small) put(n, ny, 2, 2, 'nose'); }
	else if (s.nose === 1) { put(n - (small ? 0 : 1), ny, small ? 2 : 4, 1, 'nose'); put(n, ny + 1, small ? 1 : 2, 1, 'nose'); }
	else if (s.nose === 2) { put(n, ny - 1, 1, 3, 'nose'); put(n, ny + 1, 2, 1, 'nose'); }
	else if (s.nose === 3) { put(n, ny, 2, 1, 'nose'); put(n - 1, ny + 1, 4, 1, 'nose'); }
	else { put(n + 1, ny - 1, 1, 3, 'nose'); put(n, ny + 1, 2, 1, 'nose'); }
	const mw = small ? 5 : 6, mx = Math.round((W - mw) / 2) + X, my = 11 + Y, sm = lean(r.smile), curve = sm > 0.3 ? -1 : sm < -0.3 ? 1 : 0;
	if (r.mouth > 3) {
		// Open: taller the louder, but always clear of the chin.
		const h = Math.min(H - 1 - my + 1, 2 + Math.round((r.mouth / 15) * 2.4)), w = mw - (curve < 0 ? 0 : 2);
		put(mx + (mw - w) / 2, my - 1, w, h);
		if (h > 3) put(mx + (mw - w) / 2 + 1, my + h - 3, w - 2, 1, 'tongue');
	} else { put(mx, my, mw, 1); if (curve) { put(mx - 1, my + curve, 1, 1); put(mx + mw, my + curve, 1, 1); } }
	return out;
}
