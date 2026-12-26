/**
 * forms.ts - one figure for everybody: a body and a head in a single square of the map, in one flat ink and
 * at the weight the map's own letters are drawn, so it reads as one of its characters. It takes steps.
 */
export type Form = 'letters' | 'stick' | 'tunic' | 'cloak' | 'hood' | 'pawn';
/** As they are offered; 'glyph' is each player's own picked letter (letterface.ts). */
export const FORMS: (Form | 'glyph')[] = ['stick', 'letters', 'tunic', 'cloak', 'hood', 'pawn', 'glyph'];
export const FORM_NAME: Record<Form | 'glyph', string> = { stick: 'walker', letters: 'o and \u039B', tunic: 'tunic', cloak: 'cloak', hood: 'hood', pawn: 'pawn', glyph: 'own glyphs' };
const KEY = 'grimoire.figures';
/** This phone's choice of how everyone is drawn. */
export function savedForm(): Form | 'glyph' {
	try { const f = localStorage.getItem(KEY) as Form; return FORMS.includes(f) ? f : FORMS[0]; } catch { return FORMS[0]; }
}
export function saveForm(f: Form | 'glyph') { try { localStorage.setItem(KEY, f); } catch { /* private mode: for this visit */ } }

/** One pace in four frames, as a character would be changed for another: together, apart, together, apart. */
export const frameOf = (step: number) => ((Math.round(step * 4) % 4) + 4) % 4;

export interface Stand { form: Form; /** 0 and 2 have the feet together. */ frame: number; /** 1 facing right, -1 left. */ face: number; ink: string; /** Dead: outline only, over this ground. */ hollow?: string; /** The Storyteller's staff. */ staff?: boolean; mono: string }

/** Draw it in the square `c` wide whose top left is (x, y). */
export function drawForm(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	const apart = o.frame % 2 === 1, swing = o.frame === 1 ? 1 : o.frame === 3 ? -1 : 0, lw = 0.092;
	g.save();
	g.translate(x + c / 2, y); g.scale(c * o.face, c);
	g.lineCap = 'butt'; g.lineJoin = 'round'; g.lineWidth = lw;
	g.strokeStyle = g.fillStyle = o.ink;
	const line = (...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
	const fill = (path: () => void) => { g.beginPath(); path(); if (o.hollow) { g.save(); g.clip(); g.lineWidth = lw * 1.5; g.fillStyle = o.hollow; g.fill(); g.stroke(); g.restore(); } else g.fill(); };
	const head = (hy: number, r: number) => fill(() => g.arc(0, hy, r, 0, 2 * Math.PI));
	// (a step up as the feet pass, a hair's breadth)
	const up = apart ? 0.03 : 0;
	if (o.form === 'letters') {
		// Two characters of the map's own font, one over the other.
		g.scale(o.face, 1); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
		const put = (t: string, px: number, base: number, size: number, wide = 1) => { g.save(); g.translate(px, base); g.scale(wide * size / 100, size / 100); g.font = `600 100px ${o.mono}`; g.fillText(t, 0, 0); g.restore(); };
		put('o', 0, 0.42 + up, 0.6, 0.95);
		put(['\u039B', o.face > 0 ? '\u03BB' : '\u03BB', '\u039B', '\u03BB'][o.frame], 0, 0.95, 0.68, (o.frame === 3 ? -1 : 1) * 1.05);
	} else if (o.form === 'stick') {
		g.lineWidth = 0.084; g.lineCap = 'round';
		head(0.185 + up, 0.125);
		line(0, 0.36 + up, 0, 0.62);
		// (elbows and knees bend as the pace opens)
		if (apart) { line(-0.19, 0.6, -0.11, 0.49, 0, 0.42 + up, 0.1, 0.54, 0.2, 0.55); line(-0.2, 0.9, -0.08, 0.78, 0, 0.62, 0.1, 0.77, 0.16, 0.93); }
		else { line(-0.15, 0.63, -0.11, 0.46, 0, 0.42, 0.11, 0.46, 0.15, 0.63); line(-0.09, 0.92, 0, 0.62, 0.09, 0.92); }
	} else if (o.form === 'tunic') {
		const leg = apart ? 0.19 : 0.085;
		for (const s of [-1, 1]) line(s * 0.075, 0.68, s * leg, (s === swing ? 0.9 : 0.95));
		fill(() => { g.moveTo(-0.13, 0.37 + up); g.lineTo(0.13, 0.37 + up); g.lineTo(0.2, 0.74); g.lineTo(-0.2, 0.74); g.closePath(); });
		if (apart) { line(-0.12, 0.42 + up, -0.27, 0.6); line(0.12, 0.42 + up, 0.28, 0.56); } else { line(-0.14, 0.42, -0.25, 0.64); line(0.14, 0.42, 0.25, 0.64); }
		head(0.19 + up, 0.135);
	} else if (o.form === 'cloak') {
		const l = apart ? 0.05 * swing : 0;
		if (apart) line(swing * 0.12, 0.84, swing * 0.15, 0.96);
		fill(() => { g.moveTo(0, 0.36 + up); g.quadraticCurveTo(0.17, 0.37 + up, 0.2, 0.6); g.lineTo(0.27 - l, 0.92); g.lineTo(-0.27 - l, 0.92); g.lineTo(-0.2, 0.6); g.quadraticCurveTo(-0.17, 0.37 + up, 0, 0.36 + up); });
		head(0.19 + up, 0.14);
	} else if (o.form === 'hood') {
		const l = apart ? 0.05 * swing : 0;
		g.beginPath();
		g.moveTo(-0.05, 0.04 + up); g.quadraticCurveTo(0.21, 0.1 + up, 0.18, 0.4 + up); g.lineTo(0.27 - l, 0.94); g.lineTo(-0.27 - l, 0.94); g.lineTo(-0.18, 0.4 + up); g.quadraticCurveTo(-0.22, 0.17 + up, -0.05, 0.04 + up);
		// (the face is a gap in the hood)
		g.moveTo(0.14, 0.27 + up); g.ellipse(0.045, 0.27 + up, 0.09, 0.105, 0, 0, 2 * Math.PI, true);
		if (o.hollow) { g.save(); g.clip('evenodd'); g.lineWidth = lw * 1.4; g.fillStyle = o.hollow; g.fill('evenodd'); g.stroke(); g.restore(); } else g.fill('evenodd');
	} else {
		head(0.22 + up, 0.155);
		fill(() => { g.moveTo(-0.17, 0.4 + up); g.lineTo(0.17, 0.4 + up); g.lineTo(0.17, 0.48 + up); g.lineTo(0.1, 0.48 + up); g.quadraticCurveTo(0.12, 0.72, 0.25, 0.8); g.lineTo(0.25, 0.94); g.lineTo(-0.25, 0.94); g.lineTo(-0.25, 0.8); g.quadraticCurveTo(-0.12, 0.72, -0.1, 0.48 + up); g.lineTo(-0.17, 0.48 + up); g.closePath(); });
	}
	if (o.staff) { g.lineWidth = lw * 0.8; line(0.36, 0.24, 0.36, 0.95); g.beginPath(); g.arc(0.36, 0.17, 0.075, 0, 7); g.fill(); }
	g.restore();
}
