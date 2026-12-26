/**
 * forms.ts - one figure for everybody: a cloaked body and a head in a single square of the map, in one flat ink and
 * at the weight the map's own letters are drawn, so it reads as one of its characters. It takes steps.
 */
export type Form = 'cloak' | 'hood';
/** As they are offered; 'glyph' is each player's own picked letter (letterface.ts). */
export const FORMS: (Form | 'glyph')[] = ['cloak', 'hood', 'glyph'];
export const FORM_NAME: Record<Form | 'glyph', string> = { cloak: 'cloak', hood: 'hood', glyph: 'own glyphs' };
const KEY = 'grimoire.figures';
/** This phone's choice of how everyone is drawn. */
export function savedForm(): Form | 'glyph' {
	try { const f = localStorage.getItem(KEY) as Form; return FORMS.includes(f) ? f : FORMS[0]; } catch { return FORMS[0]; }
}
export function saveForm(f: Form | 'glyph') { try { localStorage.setItem(KEY, f); } catch { /* private mode: for this visit */ } }

/** One pace in four frames, as a character would be changed for another: together, apart, together, apart. */
export const frameOf = (step: number) => ((Math.round(step * 4) % 4) + 4) % 4;

export interface Stand { form: Form; /** 0 and 2 have the feet together. */ frame: number; /** 1 facing right, -1 left. */ face: number; ink: string; /** Dead: outline only, over this ground. */ hollow?: string; /** The Storyteller's staff. */ staff?: boolean }

/** Draw it in the square `c` wide whose top left is (x, y). */
export function drawForm(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	const apart = o.frame % 2 === 1, lw = 0.092;
	g.save();
	g.translate(x + c / 2, y); g.scale(c * o.face, c);
	g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = o.ink;
	const fill = (path: () => void) => { g.beginPath(); path(); if (o.hollow) { g.save(); g.clip('evenodd'); g.lineWidth = lw * 1.5; g.fillStyle = o.hollow; g.fill('evenodd'); g.stroke(); g.restore(); } else g.fill('evenodd'); };
	const foot = (fx: number, fy: number) => g.fillRect(fx - 0.065, fy - 0.075, 0.15, 0.075);
	// Feet under the hem: together, or one put forward and the other coming off the ground behind. The cloth
	// trails, and they rise a hair as the feet pass. (The two paces differ by which foot leads: the longer first.)
	const up = apart ? 0 : 0.03, lead = o.frame === 1 ? 0.2 : 0.15, trail = apart ? (o.frame === 1 ? 0.1 : 0.06) : 0, fore = apart ? 0.03 : 0, hem = 0.865;
	if (apart) { foot(lead, 0.96); foot(-lead - 0.02, 0.93); } else { foot(-0.095, 0.96); foot(0.085, 0.96); }
	if (o.form === 'cloak') {
		const t = 0.365 - up;
		fill(() => { g.moveTo(fore, t); g.quadraticCurveTo(0.17 + fore, t + 0.01, 0.19 + fore, 0.58); g.lineTo(0.235 + fore, hem); g.lineTo(-0.235 - trail, hem); g.quadraticCurveTo(-0.2, 0.74, -0.19 + fore, 0.58); g.quadraticCurveTo(-0.17 + fore, t + 0.01, fore, t); });
		fill(() => g.arc(fore * 1.6, 0.2 - up, 0.14, 0, 2 * Math.PI));
	} else {
		const t = 0.06 - up;
		fill(() => {
			g.moveTo(-0.05 + fore, t); g.quadraticCurveTo(0.21 + fore, t + 0.06, 0.18 + fore, t + 0.36); g.lineTo(0.235 + fore, hem); g.lineTo(-0.235 - trail, hem);
			g.quadraticCurveTo(-0.2, 0.7, -0.18 + fore, t + 0.36); g.quadraticCurveTo(-0.22 + fore, t + 0.13, -0.05 + fore, t);
			// (the face is a gap in the hood)
			g.moveTo(0.135 + fore, t + 0.23); g.ellipse(0.045 + fore, t + 0.23, 0.09, 0.105, 0, 0, 2 * Math.PI);
		});
	}
	if (o.staff) { g.fillRect(0.36 - lw * 0.4, 0.2, lw * 0.8, 0.76); g.beginPath(); g.arc(0.36, 0.17, 0.075, 0, 7); g.fill(); }
	g.restore();
}
