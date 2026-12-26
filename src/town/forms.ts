/**
 * forms.ts - the people of the village: a body and a head in a single square of the map, in one flat ink and at the
 * weight the map's own letters are drawn, so each reads as one of its characters. Everyone picks theirs (Look.form).
 * They are drawn from the front, the back and the side, and take steps whichever way they go.
 */
/** What can be picked, as offered; the first is everybody's until they do. 'glyph' is a letter of their own (letterface.ts). */
export const FORMS = ['cloak', 'hood', 'walker', 'tunic', 'pawn', 'letters', 'glyph'] as const;
export type Form = typeof FORMS[number];
export const FORM_NAME: Record<Form, string> = { cloak: 'Cloak', hood: 'Hood', walker: 'Walker', tunic: 'Tunic', pawn: 'Pawn', letters: 'o and \u039B', glyph: 'Glyph' };

/** Two paces in four frames, as a character would be changed for another: 0 stood still, 1 one foot out, 2 passing, 3 the other out. */
export const frameOf = (step: number) => ((Math.round(step * 4) % 4) + 4) % 4;
/** The way someone faces: down the map is towards whoever is looking at it. */
export type Way = 'down' | 'up' | 'left' | 'right';

/** How someone is walking: the square they were last seen on, when they came to it, when they set off, the way they face and the way of their last step. */
export interface Gait { x: number; y: number; at: number; from: number; way: Way; last: Way }
/** One frame of a walk, and how long the feet go on after the last step (others are heard of some six times a second). */
const BEAT = 95, REST = 230;
const AGAINST: Record<Way, Way> = { up: 'down', down: 'up', left: 'right', right: 'left' };
/**
 * The frame to draw someone in now, from the squares they stand on. It goes by the clock and not by how far they
 * have slid, for they are drawn a square at a time: a step is over before any slide could show it.
 */
export function gaitOf(g: Gait | undefined, x: number, y: number, now: number): { gait: Gait; frame: number } {
	if (!g) return { gait: { x, y, at: -1e9, from: 0, way: 'down', last: 'down' }, frame: 0 };
	if (g.x !== x || g.y !== y) {
		const dx = x - g.x, dy = y - g.y, fresh = now - g.at > REST;
		const last: Way = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
		// A way that goes like stairs is walked facing one way: a corner is turned at the second step round it.
		const way = fresh || last === g.last || last === AGAINST[g.way] ? last : g.way;
		g = { x, y, at: now, from: fresh ? now : g.from, way, last };
	} else if (now - g.at > REST && g.way !== g.last) g = { ...g, way: g.last };
	return { gait: g, frame: now - g.at > REST ? 0 : [1, 2, 3, 2][Math.floor((now - g.from) / BEAT) % 4] };
}

export interface Stand { form: Exclude<Form, 'glyph'>; /** 0 and 2 have the feet together. */ frame: number; way: Way; ink: string; /** What is behind them, for eyes and gaps. */ ground: string; /** Dead: outline only. */ hollow?: boolean; /** The Storyteller's staff. */ staff?: boolean; mono: string }

/** Draw it in the square `c` wide whose top left is (x, y). */
export function drawForm(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	const side = o.way === 'left' || o.way === 'right', front = o.way === 'down', lw = 0.092;
	// `one`: which foot is forward (-1 the left of the picture, 1 the right); 0 with them together.
	const one = o.frame === 1 ? -1 : o.frame === 3 ? 1 : 0, apart = one !== 0, up = o.frame === 2 ? 0.035 : 0;
	g.save();
	g.translate(x + c / 2, y); g.scale(c * (o.way === 'left' ? -1 : 1), c);
	g.lineCap = 'butt'; g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = g.fillStyle = o.ink;
	const line = (...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
	const fill = (path: () => void) => { g.beginPath(); path(); if (o.hollow) { g.save(); g.clip('evenodd'); g.lineWidth = lw * 1.5; g.fillStyle = o.ground; g.fill('evenodd'); g.stroke(); g.restore(); } else g.fill('evenodd'); };
	const mark = (mx: number, my: number, w: number, h: number) => { g.fillStyle = o.hollow ? o.ink : o.ground; g.fillRect(mx - w / 2, my - h / 2, w, h); g.fillStyle = o.ink; };
	// A head tells which way they face: two eyes, one near the edge, or none.
	const head = (hx: number, hy: number, r: number) => {
		fill(() => g.arc(hx, hy, r, 0, 2 * Math.PI));
		if (front) { mark(hx - r * 0.42, hy + 0.01, 0.052, 0.085); mark(hx + r * 0.42, hy + 0.01, 0.052, 0.085); } else if (side) mark(hx + r * 0.5, hy + 0.01, 0.052, 0.085);
	};
	const foot = (fx: number, base: number, w = 0.17) => g.fillRect(fx - w / 2, base - 0.1, w, 0.1);
	// Feet under a hem. From the side one goes out before and one behind; from the front or back one comes down
	// towards you as the other lifts under the cloth.
	const feet = () => {
		if (side) {
			if (apart) { foot(one < 0 ? 0.24 : 0.17, 0.97); foot(one < 0 ? -0.2 : -0.24, one < 0 ? 0.97 : 0.91); } else if (o.frame) foot(0.02, 0.97); else { foot(-0.06, 0.97); foot(0.08, 0.97); }
		} else for (const s of [-1, 1]) foot(s * 0.105, !apart ? 0.97 : s === one ? 0.99 : 0.945, s === -one ? 0.12 : 0.15);
	};
	// (the weight goes over the foot that is down)
	const sway = side ? 0 : one * 0.022, fore = side && apart ? 0.03 : 0, trail = side && apart ? 0.08 : 0, hem = 0.83;
	if (o.form === 'cloak' || o.form === 'hood') {
		feet();
		const hood = o.form === 'hood', t = (hood ? 0.06 : 0.355) - up, w = side ? 0.165 : hood ? 0.18 : 0.2, wide = side ? 0.2 : 0.25, m = fore + sway;
		// The hem: the cloth blows out behind, or lifts over the foot that comes forward.
		const L = hem - (one < 0 && !side ? 0.02 : one && !side ? 0.03 : 0), R = hem - (one > 0 && !side ? 0.02 : one && !side ? 0.03 : 0), tip = hood && side ? -0.07 : 0;
		fill(() => {
			g.moveTo(m + tip, t); g.quadraticCurveTo(w * 0.95 + m, t + 0.02, w + m, hood ? t + 0.33 : 0.58); g.lineTo(wide + fore, R); g.lineTo(-wide - trail, L);
			g.quadraticCurveTo(-w - 0.02, 0.72, -w + m, hood ? t + 0.33 : 0.58); g.quadraticCurveTo(-w * 0.95 + m, t + 0.02, m + tip, t);
			// (a hood's face is a gap in it; its back has none)
			if (hood && o.way !== 'up') g.ellipse(side ? 0.075 + m : m, t + 0.22, side ? 0.075 : 0.105, 0.105, 0, 0, 2 * Math.PI);
		});
		if (hood && front && !o.hollow) { g.fillRect(m - 0.062, t + 0.195, 0.045, 0.06); g.fillRect(m + 0.017, t + 0.195, 0.045, 0.06); }
		// A cloak opens down the front.
		if (front && !o.hollow) { g.fillStyle = o.ground; g.beginPath(); g.moveTo(m, hood ? 0.5 : 0.47); g.lineTo(0.035 + sway * 2, hem + 0.01); g.lineTo(-0.035 + sway * 2, hem + 0.01); g.fill(); g.fillStyle = o.ink; }
		if (!hood) head(m + fore * 0.6, 0.195 - up, 0.145);
	} else if (o.form === 'walker') {
		g.lineWidth = 0.084; g.lineCap = 'round';
		const n = 0.35 - up, m = sway + fore * 0.6;
		if (side) {
			line(m, n, 0, 0.62);
			if (apart) { const k = one < 0 ? 1 : 0.8; line(-0.19 * k, 0.58, -0.12 * k, 0.5, m, 0.42, 0.1 * k, 0.53, 0.2 * k, 0.5); line(-0.21 * k, one < 0 ? 0.92 : 0.86, -0.07, 0.78, 0, 0.62, 0.11 * k, 0.76, 0.18 * k, 0.94); }
			else { line(0, 0.42 - up, o.frame ? -0.03 : -0.05, 0.62); line(-0.03, 0.94, 0, 0.62, o.frame ? 0.08 : 0.04, o.frame ? 0.78 : 0.94, o.frame ? 0.02 : 0.04, o.frame ? 0.88 : 0.94); }
		} else {
			line(m, n, 0, 0.62);
			// The arm on one side comes forward with the leg on the other.
			for (const s of [-1, 1]) { line(m, 0.42 - up, s * 0.12 + m, 0.46 - up, s * 0.16 + m, !apart ? 0.63 - up : s === one ? 0.6 : 0.54); line(0, 0.62, s * 0.085, !apart ? 0.94 : s === one ? 0.955 : 0.84); }
		}
		head(m * 1.4, 0.185 - up, 0.13);
	} else if (o.form === 'tunic') {
		const n = 0.36 - up, m = sway + fore * 0.6, w = side ? 0.095 : 0.135, b = side ? 0.15 : 0.2;
		if (side) { if (apart) { line(0.02, 0.7, 0.18, 0.95); line(-0.02, 0.7, -0.18, one < 0 ? 0.95 : 0.89); } else line(0, 0.7, 0, 0.95); } else for (const s of [-1, 1]) line(s * 0.09, 0.7, s * 0.09, !apart ? 0.95 : s === one ? 0.98 : 0.87);
		if (!side) for (const s of [-1, 1]) line(s * 0.13 + m, n + 0.06, s * 0.25 + m, !apart ? 0.63 - up : s === one ? 0.64 : 0.54);
		else if (apart) { line(m, n + 0.08, 0.24, one < 0 ? 0.56 : 0.6); line(m, n + 0.08, -0.22, 0.6); }
		fill(() => { g.moveTo(m - w, n); g.lineTo(m + w, n); g.lineTo(b, 0.76); g.lineTo(-b, 0.76); g.closePath(); });
		if (!o.hollow) mark(0, 0.615, b * 1.75, 0.035);
		head(m * 1.4, 0.19 - up, 0.14);
	} else if (o.form === 'pawn') {
		// It has no feet: it rocks from edge to edge, or leans into its way.
		g.translate(0, 0.95); g.rotate(side ? (apart ? 0.11 : o.frame ? 0.03 : 0) : one * 0.085); g.translate(0, -0.95 - (o.frame === 2 ? 0.05 : 0));
		fill(() => { g.moveTo(-0.16, 0.39); g.lineTo(0.16, 0.39); g.lineTo(0.16, 0.47); g.lineTo(0.1, 0.47); g.quadraticCurveTo(0.12, 0.72, 0.24, 0.8); g.lineTo(0.24, 0.95); g.lineTo(-0.24, 0.95); g.lineTo(-0.24, 0.8); g.quadraticCurveTo(-0.12, 0.72, -0.1, 0.47); g.lineTo(-0.16, 0.47); g.closePath(); });
		head(0, 0.215, 0.155);
	} else {
		// Two characters of the map's own font, one over the other. Seen from behind, the o is filled.
		g.textAlign = 'center'; g.textBaseline = 'alphabetic';
		const put = (t: string, px: number, base: number, size: number, wide: number) => { g.save(); g.translate(px, base); g.scale(wide * size / 100, size / 100); g.font = `600 100px ${o.mono}`; g.fillText(t, 0, 0); g.restore(); };
		const m = side ? fore : sway * 1.5;
		put('o', m, 0.42 - up, 0.6, side ? 0.8 : 0.95);
		if (o.way === 'up' && !o.hollow) { g.beginPath(); g.ellipse(m, 0.27 - up, 0.125, 0.15, 0, 0, 2 * Math.PI); g.fill(); }
		// (from the side the legs open wide and shut; from the front each in turn is the short one)
		if (side) put(apart ? (one < 0 ? '\u039B' : '\u03BB') : '\u039B', 0, 0.95 - up, 0.68, apart ? 1.2 : o.frame ? 0.55 : 0.75);
		else put(apart ? '\u03BB' : '\u039B', 0, 0.95 - up, 0.68, one > 0 ? -1 : 1);
	}
	if (o.staff) { const s = side ? 0.34 : 0.37, base = 0.96 - (apart ? 0.05 : 0); g.fillRect(s - lw * 0.4, base - 0.76, lw * 0.8, 0.76); g.beginPath(); g.arc(s, base - 0.79, 0.075, 0, 7); g.fill(); }
	g.restore();
}
