/**
 * backdrop.ts - the painted ground a portrait stands on: pale, so that its colours read (the near-black
 * ground there was swallowed the dark-clothed), muted, as a pigment is, and lightest behind the head. Its
 * hue says the kind of character: blue the Townsfolk, sea-green the Outsiders, plum the Minions, clay the
 * Demons, sage the rest (travellers).
 */

export type Ground = 'good' | 'outsider' | 'minion' | 'evil' | 'other';
/** A ground's three tones: behind the head, the body of it, its edges. */
export type Tones = [number[], number[], number[]];

export const GROUNDS: Record<Ground, Tones> = {
	good: [[172, 184, 192], [146, 162, 176], [100, 116, 138]],
	outsider: [[170, 192, 184], [138, 170, 164], [90, 124, 122]],
	minion: [[190, 164, 174], [164, 128, 144], [112, 80, 98]],
	evil: [[196, 162, 136], [176, 132, 108], [128, 82, 70]],
	other: [[172, 184, 154], [150, 164, 132], [102, 120, 96]]
};

const BY_TEAM: Record<string, Ground> = { townsfolk: 'good', outsider: 'outsider', minion: 'minion', demon: 'evil' };
/** The ground of a character of this team. */
export const groundOf = (team: string | undefined): Ground => BY_TEAM[team ?? ''] ?? 'other';

/**
 * Which of a ground's three tones the pixel (x, y) takes, for a glow centred at (cx, cy) reaching `r`:
 * the bands meet in a checker, as a brush would blend them.
 */
export function glowTone(x: number, y: number, cx: number, cy: number, r: number): 0 | 1 | 2 {
	const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r + ((x + y) % 2 ? 0.07 : -0.07);
	return d < 0.55 ? 0 : d < 0.95 ? 1 : 2;
}
