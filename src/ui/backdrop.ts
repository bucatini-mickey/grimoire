/**
 * backdrop.ts - the painted ground a portrait stands on: pale, so that its colours read (the near-black
 * ground there was swallowed the dark-clothed), muted, as a pigment is, in its side's hue, and lightest
 * behind the head.
 */

export type Side = 'good' | 'evil' | 'other';
/** A ground's three tones: behind the head, the body of it, its edges. */
export type Tones = [number[], number[], number[]];

export const GROUNDS: Record<Side, Tones> = {
	good: [[172, 184, 192], [146, 162, 176], [100, 116, 138]],
	evil: [[196, 162, 136], [176, 132, 108], [128, 82, 70]],
	other: [[172, 184, 154], [150, 164, 132], [102, 120, 96]]
};

/**
 * Which of a ground's three tones the pixel (x, y) takes, for a glow centred at (cx, cy) reaching `r`:
 * the bands meet in a checker, as a brush would blend them.
 */
export function glowTone(x: number, y: number, cx: number, cy: number, r: number): 0 | 1 | 2 {
	const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r + ((x + y) % 2 ? 0.07 : -0.07);
	return d < 0.55 ? 0 : d < 0.95 ? 1 : 2;
}
