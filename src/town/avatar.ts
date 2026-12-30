/**
 * avatar.ts - a player's two glyphs, chosen while they wait: the figure who walks round the village,
 * and the face at the voting table. Picked by hand from many alphabets (tools/figure-picker.html). A
 * phone without one draws something plainer (ui/glyphs.ts). The colour is not chosen: it comes with
 * the seat, and is how the others know you. Pure, so it can be tested.
 */
import { FACES, FIGURES } from './figures.ts';
import { HAIR, SHIRTS } from './wear.ts';
import { DYES, FORMERLY, FORMS, HATS, TINT, TINTS } from './forms.ts';
import type { Dye, Form, Hat, Tint } from './forms.ts';
export { FACES, FIGURES };

export interface Look {
	figure: number;
	/** The face once picked for the voting table: kept so old saves load, no longer drawn (16 Nov). */
	face: number;
	/** The webcam avatar's style (src/avatar/rigface.ts FaceStyle): six hex digits (or the first version's four); none is the plain one. */
	style?: string;
	/** The letters figure's hair and shirt (wear.ts); none is the first of each. */
	hair?: number;
	shirt?: number;
	/** Their figure on the map (forms.ts); none is the first. */
	form?: Form;
	/** What they wear on their head there; none is nothing. */
	hat?: Hat;
	/** Its colour; none is a lighter shade of their own. */
	dye?: Dye;
	/** Their own colour; none is the one that comes with their seat. */
	tint?: Tint;
	/** The second colour of what they wear; none is all one colour. */
	tint2?: Tint;
	/** What they wear on their head on camera, and its colour; none is the same as on the map. */
	camHat?: Hat;
	camDye?: Dye;
}
/** What colour they are drawn in: the one they chose, or else their seat's. */
export const colourIn = (l: Look | undefined, seat: string) => (l?.tint && TINT[l.tint].ink) || seat;
/** The second colour of their clothes, if they have one. */
export const secondOf = (l: Look | undefined): string | undefined => (l?.tint2 ? TINT[l.tint2].ink : undefined);
/** What they wear on camera. */
export const onCamera = (l?: Look): { hat: Hat; dye: Dye } => ({ hat: l?.camHat ?? l?.hat ?? HATS[0], dye: l?.camDye ?? l?.dye ?? DYES[0] });

/** What a phone that cannot draw someone's figure or face draws instead. */
export const PLAIN_FIGURE = 'o\u0307', PLAIN_FACE = '\u00F6';
/** A glyph as it is put in its square: this marks it to fill the square, whatever its alphabet (pterm). */
export const filling = (glyph: string) => glyph + '\uFE0E';

const inRange = (n: unknown, len: number) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < len ? (n as number) : 0);
/** A look from anywhere (a phone, storage): always one that can be drawn. */
export const cleanLook = (raw: unknown): Look => {
	const r = (raw ?? {}) as Partial<Look>;
	const out: Look = { figure: inRange(r.figure, FIGURES.length), face: inRange(r.face, FACES.length) };
	if (typeof r.style === 'string' && (/^[0-9a-f]{6}$/.test(r.style) || /^[0-3]{4}$/.test(r.style))) out.style = r.style;
	const hair = inRange(r.hair, HAIR.length), shirt = inRange(r.shirt, SHIRTS.length);
	if (hair) out.hair = hair;
	if (shirt) out.shirt = shirt;
	const form = Object.hasOwn(FORMERLY, String(r.form)) ? FORMERLY[String(r.form)] : r.form;
	if (form !== FORMS[0] && FORMS.includes(form as Form)) out.form = form;
	if (r.hat !== HATS[0] && HATS.includes(r.hat as Hat)) out.hat = r.hat;
	if (r.dye !== DYES[0] && DYES.includes(r.dye as Dye)) out.dye = r.dye;
	if (r.tint !== TINTS[0] && TINTS.includes(r.tint as Tint)) out.tint = r.tint;
	if (r.tint2 !== TINTS[0] && TINTS.includes(r.tint2 as Tint)) out.tint2 = r.tint2;
	if (HATS.includes(r.camHat as Hat)) out.camHat = r.camHat;
	if (DYES.includes(r.camDye as Dye)) out.camDye = r.camDye;
	return out;
};

const mod = (k: number, n: number) => ((k % n) + n) % n;
/** Someone who has not chosen: a figure and a face of their own, by their number. */
export const defaultLook = (k: number): Look => ({ figure: mod(k, FIGURES.length), face: mod(k, FACES.length) });

const KEY = 'grimoire.figure';
/** This phone's choice, kept between games; null if never chosen. */
export function loadLook(): Look | null {
	try {
		const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		return s && typeof s.figure === 'number' ? cleanLook(s) : null;
	} catch { return null; }
}
export function saveLook(l: Look) {
	try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* private mode */ }
}
