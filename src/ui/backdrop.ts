/**
 * backdrop.ts - the painted ground a portrait stands on. One near-black ground swallowed the dark-clothed
 * (the Widow), so each side has its colour at two depths, and a portrait takes whichever its own outline
 * shows against: deep for most, pale for the dark ones. Muted, as a pigment is, and lightest behind the head.
 */

export type Side = 'good' | 'evil' | 'other';
export type Depth = 'deep' | 'pale';
/** A ground's three tones: behind the head, the body of it, its edges. */
export type Tones = [number[], number[], number[]];

export const GROUNDS: Record<Side, Record<Depth, Tones>> = {
	good: { deep: [[62, 82, 118], [38, 52, 82], [20, 28, 48]], pale: [[172, 184, 192], [146, 162, 176], [100, 116, 138]] },
	evil: { deep: [[112, 50, 40], [78, 30, 28], [42, 16, 16]], pale: [[196, 162, 136], [176, 132, 108], [128, 82, 70]] },
	other: { deep: [[60, 90, 62], [38, 62, 44], [20, 36, 26]], pale: [[172, 184, 154], [150, 164, 132], [102, 120, 96]] }
};

const lum = (hex: string) => {
	const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
	return 0.299 * r + 0.587 * g + 0.114 * b;
};

/** The depth a portrait (its colours by pixel, null where the ground shows) is seen best against. */
export function depthFor(pic: (string | null)[][]): Depth {
	let dark = 0, edge = 0;
	pic.forEach((r, y) => r.forEach((hex, x) => {
		// (its outline is what has to be told from the ground; the foot stands on the frame, not the ground)
		if (!hex || (pic[y]?.[x - 1] && pic[y]?.[x + 1] && pic[y - 1]?.[x] && (pic[y + 1]?.[x] || y === pic.length - 1))) return;
		edge++;
		if (lum(hex) < 45) dark++;
	}));
	return edge && dark / edge >= 0.27 ? 'pale' : 'deep';
}

/**
 * Which of a ground's three tones the pixel (x, y) takes, for a glow centred at (cx, cy) reaching `r`:
 * the bands meet in a checker, as a brush would blend them.
 */
export function glowTone(x: number, y: number, cx: number, cy: number, r: number): 0 | 1 | 2 {
	const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r + ((x + y) % 2 ? 0.07 : -0.07);
	return d < 0.55 ? 0 : d < 0.95 ? 1 : 2;
}
