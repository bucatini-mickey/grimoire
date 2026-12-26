/**
 * forms.ts - the people of the village: a body and a head in a single square of the map, in one flat ink and at the
 * weight the map's own letters are drawn, so each reads as one of its characters. Everyone picks theirs (Look.form).
 * They are drawn from the front, the back and the side, and take steps whichever way they go.
 */
/** What can be picked, as offered; the first is everybody's until they do. 'glyph' is a letter of their own (letterface.ts). */
export const FORMS = ['cloak', 'hood', 'gown', 'kirtle', 'habit', 'cote', 'doublet', 'tabard', 'harness', 'pawn', 'letters', 'glyph'] as const;
export type Form = typeof FORMS[number];
/** Figures there once were, and what those who picked them wear now. */
export const FORMERLY: Record<string, Form> = { walker: 'doublet', tunic: 'cote' };
export const FORM_NAME: Record<Form, string> = { cloak: 'Cloak', hood: 'Hood', gown: 'Houppelande', kirtle: 'Kirtle', habit: 'Habit', cote: 'Cote', doublet: 'Doublet', tabard: 'Tabard', harness: 'Armour', pawn: 'Pawn', letters: 'o and \u039B', glyph: 'Glyph' };

/** Two paces in four frames, as a character would be changed for another: 0 stood still, 1 one foot out, 2 passing, 3 the other out. */
export const frameOf = (step: number) => ((Math.round(step * 4) % 4) + 4) % 4;
/** The way someone faces: down the map is towards whoever is looking at it. */
export type Way = 'down' | 'up' | 'left' | 'right';

/** How someone is walking: the square they were last seen on, when they came to it, how many they have walked, how long each takes them, the way they face and the way of their last step. */
export interface Gait { x: number; y: number; at: number; n: number; each: number; way: Way; last: Way }
/** A square at an easy walk; under `RUN` they are running; and how long after a step the next still belongs to the same walk (others are heard of some six times a second). */
export const WALK = 180;
const RUN = 130, REST = 330;
const AGAINST: Record<Way, Way> = { up: 'down', down: 'up', left: 'right', right: 'left' };
/** How long each square of a way `n` squares long takes: a stroll for a few, quicker the farther there is to go. */
export const paceFor = (n: number) => Math.max(95, WALK - Math.max(0, n - 5) * 7);
/**
 * The frame to draw someone in now, from the squares they stand on: one square is one step, with the other foot each
 * time, as fast as they are walking and no faster. (They are drawn a square at a time, so no slide could show it.)
 */
export function gaitOf(g: Gait | undefined, x: number, y: number, now: number): { gait: Gait; frame: number } {
	if (!g) return { gait: { x, y, at: -1e9, n: 0, each: WALK, way: 'down', last: 'down' }, frame: 0 };
	if (g.x !== x || g.y !== y) {
		const dx = x - g.x, dy = y - g.y, since = now - g.at, fresh = since > REST;
		const last: Way = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
		// A way that goes like stairs is walked facing one way: a corner is turned at the second step round it.
		const way = fresh || last === g.last || last === AGAINST[g.way] ? last : g.way;
		g = { x, y, at: now, n: g.n + 1, each: fresh ? WALK : Math.max(80, Math.min(260, since)), way, last };
	} else if (now - g.at > REST && g.way !== g.last) g = { ...g, way: g.last };
	const t = now - g.at;
	// (a little over, for a next step that comes late)
	if (t > g.each + 70) return { gait: g, frame: 0 };
	// Running, a square is too short for two pictures: each has one of the four.
	if (g.each < RUN) return { gait: g, frame: [2, 1, 2, 3][g.n % 4] };
	return { gait: g, frame: t < g.each * 0.6 ? (g.n % 2 ? 1 : 3) : 2 };
}

/** What can be worn on top, as offered: what was worn in Europe in the 1400s (the first is nothing), then fancy dress. */
export const WORN = ['none', 'chaperon', 'liripipe', 'coif', 'acorn', 'bycocket', 'feather', 'sugarloaf', 'brim', 'pilgrim', 'flowers', 'veil', 'escoffion', 'hennin', 'kettle', 'sallet', 'bascinet', 'helmet', 'crown', 'mitre', 'jester'] as const;
export const FANCY = ['pointed', 'horns', 'antlers', 'halo', 'ears', 'mushroom', 'candle'] as const;
export type Hat = typeof WORN[number] | typeof FANCY[number];
export const HATS: readonly Hat[] = [...WORN, ...FANCY];
export const HAT_NAME: Record<Hat, string> = {
	none: 'No hat', chaperon: 'Chaperon', liripipe: 'Liripipe', coif: 'Coif', acorn: 'Acorn cap', bycocket: 'Bycocket', feather: 'Feather', sugarloaf: 'Sugarloaf', brim: 'Wide brim', pilgrim: 'Pilgrim', flowers: 'Chaplet',
	veil: 'Veil', escoffion: 'Escoffion', hennin: 'Hennin', kettle: 'Kettle hat', sallet: 'Sallet', bascinet: 'Bascinet', helmet: 'Helmet', crown: 'Crown', mitre: 'Mitre', jester: 'Jester',
	pointed: 'Pointed', horns: 'Horns', antlers: 'Antlers', halo: 'Halo', ears: 'Cat ears', mushroom: 'Mushroom', candle: 'Candle'
};
/** What it can be dyed: the first is a lighter shade of their own colour. */
export const DYES = ['own', 'bone', 'gold', 'red', 'green', 'blue', 'violet'] as const;
export type Dye = typeof DYES[number];
export const DYE: Record<Dye, { name: string; ink?: string }> = { own: { name: 'Your own' }, bone: { name: 'Bone', ink: '#f3e8d0' }, gold: { name: 'Gold', ink: '#f0c04c' }, red: { name: 'Red', ink: '#e2604c' }, green: { name: 'Green', ink: '#86bf5c' }, blue: { name: 'Blue', ink: '#7fb0ea' }, violet: { name: 'Violet', ink: '#c18cf0' } };
/** A hat on a head at (x, y) of radius `r`; from the side, facing right. `gap` is what shows through it. */
export function drawHat(g: CanvasRenderingContext2D, x: number, y: number, r: number, hat: Hat, way: Way, ink: string, gap?: string) {
	const side = way === 'left' || way === 'right';
	g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = g.strokeStyle = ink; g.lineJoin = 'round'; g.lineCap = 'round';
	const shape = (path: () => void) => { g.beginPath(); path(); g.closePath(); g.fill(); };
	const ball = (bx: number, by: number, br: number) => { g.beginPath(); g.arc(bx, by, br, 0, 2 * Math.PI); g.fill(); };
	// Something worn round the face: all of it from behind, with the face left open from before.
	const framed = (path: () => void) => {
		g.save();
		if (way !== 'up') { g.beginPath(); g.rect(-5, -5, 10, 10); if (side) g.ellipse(0.62, 0.05, 0.66, 0.74, 0, 0, 2 * Math.PI); else g.ellipse(0, 0.08, 0.76, 0.74, 0, 0, 2 * Math.PI); g.clip('evenodd'); }
		shape(path); g.restore();
	};
	if (hat === 'brim') { g.fillRect(-1.75, -0.72, 3.5, 0.34); shape(() => { g.moveTo(-0.95, -0.7); g.lineTo(-0.8, -1.5); g.quadraticCurveTo(0, -1.75, 0.8, -1.5); g.lineTo(0.95, -0.7); }); }
	else if (hat === 'pointed') { const tip = side ? -0.75 : 0.35; g.fillRect(-1.6, -0.7, 3.2, 0.32); shape(() => { g.moveTo(-1, -0.68); g.quadraticCurveTo(-0.5, -1.5, tip, -2.35); g.quadraticCurveTo(0.4, -1.4, 1, -0.68); }); }
	else if (hat === 'feather') {
		shape(() => { g.moveTo(-1.15, -0.4); g.quadraticCurveTo(-1.1, -1.4, -0.1, -1.35); g.quadraticCurveTo(0.8, -1.3, side ? 1.75 : 1.15, -0.4); });
		g.lineWidth = 0.36; g.beginPath(); g.moveTo(side ? -0.4 : 0.6, -1); g.quadraticCurveTo(side ? -0.7 : 0.8, -1.9, side ? -1.4 : 1.4, -2.15); g.stroke();
	} else if (hat === 'crown') shape(() => { g.moveTo(-1, -0.45); g.lineTo(-1.15, -1.75); g.lineTo(-0.5, -1.15); g.lineTo(0, -1.95); g.lineTo(0.5, -1.15); g.lineTo(1.15, -1.75); g.lineTo(1, -0.45); });
	else if (hat === 'jester') {
		shape(() => { g.moveTo(-1.05, -0.4); g.quadraticCurveTo(-0.9, -1.7, -1.8, -1.3); g.quadraticCurveTo(-1.1, -2.4, 0, -1.25); g.quadraticCurveTo(1.1, -2.4, 1.8, -1.3); g.quadraticCurveTo(0.9, -1.7, 1.05, -0.4); });
		ball(-1.85, -1.05, 0.32); ball(1.85, -1.05, 0.32);
	} else if (hat === 'helmet') {
		shape(() => { g.moveTo(-1.15, -0.25); g.quadraticCurveTo(-1.1, -1.35, 0, -1.6); g.quadraticCurveTo(1.1, -1.35, 1.15, -0.25); });
		if (way === 'down') g.fillRect(-0.14, -0.3, 0.28, 0.85); else if (side) g.fillRect(0.92, -0.3, 0.26, 0.85);
	} else if (hat === 'horns') for (const s of side ? [1] : [-1, 1]) shape(() => {
		if (side) { g.moveTo(-0.35, -0.85); g.quadraticCurveTo(-0.2, -1.7, 0.75, -2); g.quadraticCurveTo(0.35, -1.4, 0.4, -0.8); } else { g.moveTo(s * 0.35, -0.85); g.quadraticCurveTo(s * 1.15, -1.1, s * 1.05, -2); g.quadraticCurveTo(s * 1.75, -1.1, s * 0.9, -0.4); }
	});
	else if (hat === 'chaperon') {
		// A padded roll, the cloth heaped over it to one side and its long tail hanging at the other.
		shape(() => { g.moveTo(-0.9, -0.9); g.quadraticCurveTo(-1.9, -1.1, -1.75, -1.75); g.quadraticCurveTo(-0.9, -1.75, -0.2, -1.95); g.quadraticCurveTo(0.8, -1.85, 0.85, -0.9); });
		g.lineWidth = 0.34; g.beginPath(); g.moveTo(side ? -0.9 : 1.05, -0.7); g.quadraticCurveTo(side ? -1.5 : 1.6, 0.2, side ? -1.35 : 1.5, 1.75); g.stroke();
		if (gap) { g.strokeStyle = gap; g.lineWidth = 0.98; g.beginPath(); g.moveTo(-0.95, -0.76); g.lineTo(0.95, -0.76); g.stroke(); g.strokeStyle = ink; }
		g.lineWidth = 0.68; g.beginPath(); g.moveTo(-0.95, -0.72); g.lineTo(0.95, -0.72); g.stroke();
	} else if (hat === 'liripipe') {
		framed(() => { g.moveTo(-1.55, 1.6); g.quadraticCurveTo(-1, 1, -1.15, 0); g.quadraticCurveTo(-1.1, -1.3, 0, -1.4); g.quadraticCurveTo(1.1, -1.3, 1.15, 0); g.quadraticCurveTo(1, 1, 1.55, 1.6); });
		g.lineWidth = 0.36; g.beginPath(); g.moveTo(side ? -0.5 : 0.4, -1.15); g.quadraticCurveTo(side ? -1.9 : 1.75, -1.5, side ? -1.85 : 1.8, 0.2); g.lineTo(side ? -1.75 : 1.8, 1.5); g.stroke();
	} else if (hat === 'coif') { framed(() => g.ellipse(0, 0, 1.17, 1.2, 0, 0, 2 * Math.PI)); if (way !== 'up') g.fillRect(side ? 0.05 : -0.12, 1, 0.24, 0.5); }
	else if (hat === 'acorn') { shape(() => { g.moveTo(-1.08, -0.42); g.lineTo(-1.15, -1); g.quadraticCurveTo(-0.9, -1.65, 0, -1.7); g.quadraticCurveTo(0.9, -1.65, 1.15, -1); g.lineTo(1.08, -0.42); }); g.fillRect(-0.14, -2, 0.28, 0.4); if (gap) { g.fillStyle = gap; g.fillRect(-1.2, -1.02, 2.4, 0.14); g.fillStyle = ink; } }
	else if (hat === 'bycocket') shape(() => {
		// Long before, and turned up behind.
		if (side) { g.moveTo(-1, -0.4); g.lineTo(-1.6, -1.45); g.quadraticCurveTo(-1, -1.15, -0.8, -1.35); g.quadraticCurveTo(-0.1, -2.15, 0.7, -1.05); g.lineTo(2.3, -0.3); } else { g.moveTo(-1.1, -0.4); g.lineTo(-1.5, -1.2); g.quadraticCurveTo(-0.9, -1, -0.8, -1.3); g.quadraticCurveTo(0, -2.3, 0.8, -1.3); g.quadraticCurveTo(0.9, -1, 1.5, -1.2); g.lineTo(1.1, -0.4); }
	});
	else if (hat === 'sugarloaf') { shape(() => { g.moveTo(-1, -0.6); g.quadraticCurveTo(-0.95, -2.6, 0, -2.6); g.quadraticCurveTo(0.95, -2.6, 1, -0.6); }); g.lineWidth = 0.34; g.beginPath(); g.moveTo(-1.1, -0.58); g.lineTo(1.1, -0.58); g.stroke(); }
	else if (hat === 'pilgrim') {
		// The brim pinned up in front, with Saint James's shell on it.
		g.fillRect(-1.8, -0.7, 3.6, 0.3); shape(() => { g.moveTo(-0.95, -0.7); g.quadraticCurveTo(-0.9, -1.9, 0, -1.9); g.quadraticCurveTo(0.9, -1.9, 0.95, -0.7); });
		if (gap && way !== 'up') { g.fillStyle = gap; const at = side ? 0.45 : 0; shape(() => { g.moveTo(at, -0.78); g.lineTo(at - 0.42, -1.25); g.quadraticCurveTo(at, -1.75, at + 0.42, -1.25); }); g.fillStyle = ink; }
	} else if (hat === 'veil') framed(() => { g.moveTo(-1.7, 1.9); g.quadraticCurveTo(-1.15, 0.9, -1.2, -0.2); g.quadraticCurveTo(-1.1, -1.35, 0, -1.35); g.quadraticCurveTo(1.1, -1.35, 1.2, -0.2); if (side) { g.lineTo(0.6, 1.3); g.lineTo(0.3, 1.9); } else g.quadraticCurveTo(1.15, 0.9, 1.7, 1.9); });
	else if (hat === 'escoffion') {
		if (side) shape(() => { g.moveTo(0.95, -0.45); g.quadraticCurveTo(0.5, -2.2, -0.6, -2.2); g.quadraticCurveTo(-1.6, -1.9, -1.05, -0.35); });
		else for (const s of [-1, 1]) shape(() => { g.moveTo(0, -0.45); g.lineTo(0, -1.05); g.bezierCurveTo(s * 0.4, -2.3, s * 2.3, -2.4, s * 1.75, -1.1); g.quadraticCurveTo(s * 1.4, -0.4, 0, -0.45); });
	} else if (hat === 'kettle') shape(() => { g.moveTo(-1.95, -0.25); g.quadraticCurveTo(-1.2, -0.65, -1, -0.85); g.quadraticCurveTo(-0.9, -1.85, 0, -1.95); g.quadraticCurveTo(0.9, -1.85, 1, -0.85); g.quadraticCurveTo(1.2, -0.65, 1.95, -0.25); g.quadraticCurveTo(0, -0.62, -1.95, -0.25); });
	else if (hat === 'sallet') {
		// (the slit is where the eyes are)
		if (side) shape(() => { g.moveTo(1.25, 0.3); g.quadraticCurveTo(1.35, -1.6, 0, -1.65); g.quadraticCurveTo(-1.15, -1.55, -1.25, -0.3); g.lineTo(-2.1, 0.6); g.lineTo(-0.9, 0.45); }); else shape(() => { g.moveTo(-1.25, 0.4); g.quadraticCurveTo(-1.4, -1.6, 0, -1.7); g.quadraticCurveTo(1.4, -1.6, 1.25, 0.4); g.quadraticCurveTo(0, way === 'up' ? 1 : 0.65, -1.25, 0.4); });
		if (gap && way !== 'up') { g.fillStyle = gap; g.fillRect(side ? 0.35 : -0.85, -0.2, side ? 1 : 1.7, 0.26); g.fillStyle = ink; }
	} else if (hat === 'bascinet') {
		shape(() => { g.moveTo(-1.1, 1.05); g.quadraticCurveTo(-1.35, -0.6, -0.9, -1.2); g.lineTo(side ? -0.35 : 0, -2.15); g.quadraticCurveTo(1, -1.4, 1.1, -0.45); if (side) { g.lineTo(2, 0.35); g.lineTo(0.9, 1.05); } else { g.quadraticCurveTo(1.25, 0.3, 1.1, 1.05); g.quadraticCurveTo(0, 1.4, -1.1, 1.05); } });
		if (gap && way !== 'up') { g.fillStyle = gap; if (side) g.fillRect(0.4, -0.3, 0.75, 0.24); else { g.fillRect(-0.8, -0.3, 0.62, 0.24); g.fillRect(0.18, -0.3, 0.62, 0.24); } for (const dx of side ? [0.75, 1.15] : [-0.4, 0, 0.4]) g.fillRect(dx - 0.09, 0.42, 0.18, 0.18); g.fillStyle = ink; }
	}
	else if (hat === 'mitre') { shape(() => { g.moveTo(-0.95, -0.42); g.quadraticCurveTo(-1.25, -1.5, 0, -2.4); g.quadraticCurveTo(1.25, -1.5, 0.95, -0.42); }); if (gap && !side) { g.fillStyle = gap; g.fillRect(-0.12, -1.85, 0.24, 1.1); g.fillRect(-0.4, -1.5, 0.8, 0.24); g.fillStyle = ink; } }
	else if (hat === 'hennin') {
		const tip = side ? -1.1 : 0;
		shape(() => { g.moveTo(-0.95, -0.45); g.lineTo(tip - 0.12, -2.45); g.lineTo(tip + 0.12, -2.45); g.lineTo(0.95, -0.45); });
		// (its veil)
		g.lineWidth = 0.2; g.beginPath(); g.moveTo(tip, -2.35); g.quadraticCurveTo(side ? -1.9 : 1.5, -2.1, side ? -1.75 : 1.5, -0.5); g.stroke();
	} else if (hat === 'flowers') for (const [fx, fy] of [[-1, -0.5], [-0.55, -0.95], [0, -1.12], [0.55, -0.95], [1, -0.5]]) ball(fx, fy, 0.33);
	else if (hat === 'halo') { g.lineWidth = 0.3; g.beginPath(); g.ellipse(0, -1.65, side ? 0.85 : 1.1, 0.36, 0, 0, 2 * Math.PI); g.stroke(); }
	else if (hat === 'antlers') { g.lineWidth = 0.25; for (const s of side ? [1] : [-1, 1]) { const f = side ? 0.7 : 1; g.beginPath(); g.moveTo(s * 0.35 * f, -0.85); g.lineTo(s * 0.75 * f, -1.45); g.lineTo(s * 1.5 * f, -1.6); g.lineTo(s * 1.7 * f, -2.2); g.moveTo(s * 0.75 * f, -1.45); g.lineTo(s * 0.65 * f, -2.25); g.moveTo(s * 1.15 * f, -1.53); g.lineTo(s * 1.15 * f, -2.15); g.stroke(); } }
	else if (hat === 'ears') for (const s of side ? [0.2] : [-1, 1]) shape(() => { g.moveTo(s * 0.98 - (side ? 0.5 : 0), -0.3); g.lineTo(s * 1.02, -1.65); g.lineTo(s * 0.2 + (side ? 0.45 : 0), -0.9); });
	else if (hat === 'mushroom') { shape(() => { g.moveTo(-1.8, -0.5); g.quadraticCurveTo(-1.6, -1.95, 0, -2); g.quadraticCurveTo(1.6, -1.95, 1.8, -0.5); }); if (gap) { g.fillStyle = gap; for (const [dx, dy, dr] of [[-0.85, -0.98, 0.26], [0.2, -1.42, 0.3], [0.98, -0.9, 0.22]]) { g.beginPath(); g.arc(dx, dy, dr, 0, 2 * Math.PI); g.fill(); } g.fillStyle = ink; } }
	else if (hat === 'candle') { g.fillRect(-0.85, -0.95, 1.7, 0.28); g.fillRect(-0.32, -1.75, 0.64, 0.9); g.fillStyle = '#ffc94d'; shape(() => { g.moveTo(0, -2.65); g.quadraticCurveTo(0.42, -2.1, 0, -1.8); g.quadraticCurveTo(-0.42, -2.1, 0, -2.65); }); }
	g.restore();
}

export interface Stand { form: Exclude<Form, 'glyph'>; /** 0 and 2 have the feet together. */ frame: number; way: Way; ink: string; /** What is behind them, for eyes and gaps. */ ground: string; /** A darker tone of the ink: belts, hose, a cape. */ shade?: string; /** Dead: outline only. */ hollow?: boolean; /** The Storyteller's staff. */ staff?: boolean; hat?: Hat; /** What the hat is drawn in. */ trim?: string; mono: string }

/** Draw it in the square `c` wide whose top left is (x, y). */
export function drawForm(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	const side = o.way === 'left' || o.way === 'right', front = o.way === 'down', lw = 0.092;
	// `one`: which foot is forward (-1 the left of the picture, 1 the right); 0 with them together.
	const one = o.frame === 1 ? -1 : o.frame === 3 ? 1 : 0, apart = one !== 0, up = o.frame === 2 ? 0.035 : 0;
	g.save();
	g.translate(x + c / 2, y); g.scale(c * (o.way === 'left' ? -1 : 1), c);
	// (with a hat they are a little smaller, for it to be on their square too)
	const hat = o.hat && o.hat !== 'none' ? o.hat : null, wear = (hx: number, hy: number, r: number) => { if (hat) drawHat(g, hx, hy, r, hat, o.way, o.trim ?? o.ink, o.ground); };
	if (hat) { g.translate(0, 0.97); g.scale(0.89, 0.89); g.translate(0, -0.97); }
	g.lineCap = 'butt'; g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = g.fillStyle = o.ink;
	const line = (...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
	const fill = (path: () => void) => { g.beginPath(); path(); if (o.hollow) { g.save(); g.clip('evenodd'); g.lineWidth = lw * 1.5; g.fillStyle = o.ground; g.fill('evenodd'); g.stroke(); g.restore(); } else g.fill('evenodd'); };
	const mark = (mx: number, my: number, w: number, h: number) => { g.fillStyle = o.hollow ? o.ink : o.ground; g.fillRect(mx - w / 2, my - h / 2, w, h); g.fillStyle = o.ink; };
	// A head tells which way they face: two eyes, one near the edge, or none.
	const head = (hx: number, hy: number, r: number) => {
		fill(() => g.arc(hx, hy, r, 0, 2 * Math.PI));
		if (front) { mark(hx - r * 0.42, hy + 0.01, 0.052, 0.085); mark(hx + r * 0.42, hy + 0.01, 0.052, 0.085); } else if (side) mark(hx + r * 0.5, hy + 0.01, 0.052, 0.085);
		wear(hx, hy, r);
	};
	const foot = (fx: number, base: number, w = 0.17) => g.fillRect(fx - w / 2, base - 0.1, w, 0.1);
	// Feet under a hem. From the side they part, no farther than the cloth does; from the front or back one comes down
	// towards you as the other lifts under the cloth.
	const feet = () => {
		if (side) {
			if (apart) { foot(one < 0 ? 0.15 : 0.12, 0.97); foot(one < 0 ? -0.1 : -0.12, one < 0 ? 0.97 : 0.945, 0.14); } else if (o.frame) foot(0.02, 0.97); else { foot(-0.06, 0.97); foot(0.08, 0.97); }
		} else for (const s of [-1, 1]) foot(s * 0.105, !apart ? 0.97 : s === one ? 0.99 : 0.945, s === -one ? 0.12 : 0.15);
	};
	// (the weight goes over the foot that is down)
	const sway = side ? 0 : one * 0.022, fore = side && apart ? 0.03 : 0, trail = side && apart ? 0.035 : 0, hem = 0.83;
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
		if (hood) wear(m + (side ? -0.01 : 0), t + 0.165, 0.17); else head(m + fore * 0.6, 0.195 - up, 0.145);
	} else if (o.form !== 'pawn' && o.form !== 'letters') {
		// Dress of the 1400s, cut as the cloak is: one shape of cloth, with a second tone for what is worn over or under it.
		const f = o.form, dark = o.hollow ? o.ink : o.shade ?? o.ink, m = sway * 0.7 + fore * 0.5, n = 0.34 - up, k = side ? 0.7 : 1;
		const tone = (ink: string, draw: () => void) => { g.fillStyle = g.strokeStyle = ink; draw(); g.fillStyle = g.strokeStyle = o.ink; };
		// A shape clear of what is under it, by a line of the ground.
		const over = (path: () => void) => { if (!o.hollow) { g.strokeStyle = o.ground; g.lineWidth = 0.034; g.beginPath(); path(); g.stroke(); g.strokeStyle = o.ink; } fill(path); };
		// An arm over the body: marked off down its sides and at the wrist, and one with the shoulder it hangs from.
		const limb = (...p: number[]) => { if (o.hollow) return; g.strokeStyle = o.ground; g.lineWidth = 0.034; line(...p); g.strokeStyle = o.ink; g.beginPath(); g.moveTo(p[0], p[1] - 0.05); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.lineTo(p[p.length - 2], p[p.length - 1] - 0.05); g.fill(); };
		// Shoulders, waist, hem: half widths and how far down.
		const cloth = (sh: number, w: number, wy: number, h: number, hy: number, put = fill) => {
			const lift = side ? 0 : 0.022, L = hy - (one < 0 ? lift : 0), R = hy - (one > 0 ? lift : 0);
			put(() => {
				g.moveTo(m - 0.05, n); g.lineTo(m + 0.05, n); g.quadraticCurveTo(m + sh * k, n + 0.005, m + sh * k, n + 0.085); g.quadraticCurveTo(m + w * k, wy - 0.08, m * 0.6 + w * k, wy);
				g.quadraticCurveTo(w * k + 0.02, wy + (hy - wy) * 0.5, h * k + fore, R); g.quadraticCurveTo(0, hy + 0.018, -h * k - trail, L);
				g.quadraticCurveTo(-w * k - 0.02, wy + (hy - wy) * 0.5, m * 0.6 - w * k, wy); g.quadraticCurveTo(m - w * k, wy - 0.08, m - sh * k, n + 0.085); g.quadraticCurveTo(m - sh * k, n + 0.005, m - 0.05, n);
			});
		};
		const band = (w: number, y: number, h = 0.04) => { if (!o.hollow) tone(dark, () => g.fillRect(m * 0.6 - w * k, y - h / 2, 2 * w * k, h)); };
		// Hose and shoes, for what ends at the knee or above: the far leg, or the odd one, in the second tone.
		const hose = (y: number, w: number, a = dark, b = dark) => {
			g.lineWidth = w;
			const shoe = (x: number, base: number) => g.fillRect(side ? x - 0.05 : x - 0.055, base - 0.055, side ? 0.16 : 0.11, 0.055);
			if (side) {
				if (apart) { tone(b, () => { line(-0.01, y, -0.055, 0.8, -0.115, one < 0 ? 0.94 : 0.91); shoe(-0.115, one < 0 ? 0.97 : 0.945); }); tone(a, () => { line(0.015, y, 0.075, 0.8, 0.1, 0.94); shoe(0.1, 0.97); }); }
				else { if (o.frame) tone(b, () => line(0, y, 0.035, 0.8, -0.03, 0.88)); tone(a, () => { line(0, y, 0, 0.94); shoe(0, 0.97); }); }
			} else for (const s of [-1, 1]) tone(s < 0 ? a : b, () => { const base = !apart ? 0.97 : s === one ? 0.985 : 0.925; line(s * 0.058, y, s * 0.068, base - 0.03); shoe(s * 0.078, base); });
		};
		// Sleeves: close, or `wide` at the wrist. From the side there is one, over the body.
		const hand = (s: number) => (!apart ? 0 : s === one ? -0.02 : -0.06);
		const sleeves = (sh: number, out: number, to: number, w: number, wide = 0) => {
			if (side) {
				const x = !apart ? 0.02 : one < 0 ? 0.095 : -0.055, y = to - (apart ? 0.03 : 0);
				limb(m - w * 0.5, n + 0.13, m + x - w * 0.5 - wide * 0.6, y + wide * 0.25, m + x + w * 0.5 + wide * 0.4, y, m + w * 0.5, n + 0.13);
			} else for (const s of [-1, 1]) {
				const y = to + hand(s) - up;
				fill(() => { g.moveTo(m + s * (sh - w), n + 0.03); g.quadraticCurveTo(m + s * sh, n + 0.01, m + s * (sh + 0.02), n + 0.09); g.lineTo(m + s * (out + wide), y); g.lineTo(m + s * (out - w), y + wide * 0.2); g.closePath(); });
			}
		};
		const toes = () => { if (side) { if (apart) { foot(0.12, 0.97, 0.13); foot(-0.1, one < 0 ? 0.97 : 0.95, 0.12); } else foot(0.02, 0.97, 0.15); } else for (const s of [-1, 1]) foot(s * 0.075, !apart ? 0.97 : s === one ? 0.985 : 0.94, 0.11); };
		if (f === 'gown') {
			// A great pleated gown, belted, its collar high and its sleeves hanging open.
			toes(); if (!side) sleeves(0.15, 0.2, 0.68, 0.09, 0.085);
			cloth(0.145, 0.105, 0.53, 0.2, 0.885, over);
			if (!o.hollow) tone(dark, () => { g.lineWidth = 0.022; for (const x of side ? [-0.04, 0.05] : [-0.08, 0, 0.08]) line(x * 0.7, 0.57, x * 1.5, 0.86); });
			band(0.105, 0.53, 0.045); if (side) sleeves(0, 0, 0.66, 0.1, 0.11);
			g.fillRect(m - 0.065, n - 0.035, 0.13, 0.06);
		} else if (f === 'kirtle') {
			// Laced close to the waist and full to the ground.
			if (apart && !side) foot(one * 0.08, 0.985, 0.1);
			if (!side) sleeves(0.12, 0.165, 0.63, 0.055);
			cloth(0.115, 0.072, 0.52, 0.245, 0.94, over);
			if (front && !o.hollow) { g.fillStyle = o.ground; g.beginPath(); g.moveTo(m - 0.055, n - 0.005); g.lineTo(m + 0.055, n - 0.005); g.lineTo(m, n + 0.065); g.fill(); g.fillStyle = o.ink; }
			band(0.085, 0.535, 0.035); if (front && !o.hollow) tone(dark, () => g.fillRect(-0.013, 0.55, 0.026, 0.2));
			if (side) sleeves(0, 0, 0.62, 0.06);
		} else if (f === 'habit') {
			// A monk's: the cowl down on the shoulders, hands in the sleeves, a cord with its end hanging.
			toes(); cloth(0.165, 0.14, 0.56, 0.19, 0.885);
			band(0.145, 0.61, 0.03); if (!o.hollow) tone(dark, () => g.fillRect(side ? 0.03 : 0.045, 0.61, 0.028, 0.19));
			if (front) over(() => { g.moveTo(m - 0.17, n + 0.1); g.lineTo(m - 0.125, 0.49 - up); g.lineTo(m + 0.125, 0.49 - up); g.lineTo(m + 0.17, n + 0.1); g.lineTo(m + 0.19, 0.55 - up); g.quadraticCurveTo(m, 0.6 - up, m - 0.19, 0.55 - up); });
			else if (side) over(() => { g.moveTo(m - 0.05, n + 0.08); g.lineTo(m + 0.05, n + 0.08); g.lineTo(m + 0.17, 0.48 - up); g.lineTo(m + 0.17, 0.57 - up); g.lineTo(m - 0.03, 0.55 - up); });
			tone(dark, () => { g.beginPath(); g.ellipse(m - (side ? 0.03 : 0), n + 0.03, side ? 0.12 : 0.15, 0.058, 0, 0, 2 * Math.PI); g.fill(); if (o.way === 'up') { g.beginPath(); g.moveTo(m - 0.1, n + 0.05); g.lineTo(m + 0.1, n + 0.05); g.lineTo(m, n + 0.2); g.fill(); } });
		} else if (f === 'cote') {
			// A labourer's: to the knee and belted, a short cape on the shoulders.
			hose(0.72, 0.085); if (!side) sleeves(0.135, 0.185, 0.63, 0.062);
			cloth(0.13, 0.108, 0.56, 0.175, 0.775, over); band(0.115, 0.575);
			if (side) sleeves(0, 0, 0.62, 0.068);
			tone(dark, () => { g.beginPath(); g.moveTo(m - 0.05, n - 0.01); g.lineTo(m + 0.05, n - 0.01); g.quadraticCurveTo(m + 0.16 * k, n + 0.02, m + 0.165 * k, n + 0.12); g.quadraticCurveTo(m, n + 0.16, m - 0.165 * k, n + 0.12); g.quadraticCurveTo(m - 0.16 * k, n + 0.02, m - 0.05, n - 0.01); g.fill(); });
		} else if (f === 'doublet') {
			// Padded at the shoulder, nipped at the waist and short; the two legs of the hose are of two colours.
			hose(0.62, 0.098, o.ink, dark); if (!side) sleeves(0.165, 0.18, 0.62, 0.07);
			cloth(0.145, 0.088, 0.555, 0.14, 0.685, over); band(0.095, 0.56, 0.035);
			if (front && !o.hollow) tone(dark, () => g.fillRect(m - 0.011, n + 0.03, 0.022, 0.16));
			if (side) sleeves(0, 0, 0.6, 0.08);
		} else if (f === 'tabard') {
			// A herald's: flat before and behind, open at the sides, quartered.
			hose(0.74, 0.085);
			if (!side) for (const s of [-1, 1]) fill(() => { g.moveTo(m + s * 0.05, n + 0.01); g.lineTo(m + s * 0.17, n + 0.05); g.lineTo(m + s * 0.255, 0.59 + hand(s) - up); g.lineTo(m + s * 0.13, 0.61 + hand(s) - up); g.closePath(); });
			const w = side ? 0.095 : 0.135, h = side ? 0.115 : 0.155, wave = side ? trail : 0;
			over(() => { g.moveTo(m - w * 0.8, n); g.lineTo(m + w * 0.8, n); g.lineTo(h + fore, 0.79); g.lineTo(-h - wave, 0.79); g.closePath(); });
			if (!o.hollow && !side) tone(dark, () => { g.beginPath(); g.moveTo(m, n + 0.02); g.lineTo(m + w * 0.8, n + 0.02); g.lineTo(h - 0.012, 0.565); g.lineTo(m * 0.5, 0.565); g.fill(); g.beginPath(); g.moveTo(m * 0.5, 0.565); g.lineTo(-h + 0.01, 0.565); g.lineTo(-h, 0.79); g.lineTo(0, 0.79); g.fill(); });
			if (side) { const x = apart ? -0.04 * one : 0; limb(m - 0.05, n + 0.1, m - 0.075 + x, 0.6 - up, m + 0.085 + x, 0.58 - up, m + 0.055, n + 0.1); }
		} else {
			// White armour: a round breast, a skirt of hoops, plates at shoulder, elbow and knee.
			hose(0.66, 0.1, o.ink, side ? dark : o.ink);
			if (!side) sleeves(0.17, 0.195, 0.62, 0.075);
			cloth(0.15, 0.1, 0.55, 0.16, 0.72, over);
			if (!o.hollow) { g.fillStyle = o.ground; for (const y of [0.56, 0.635]) g.fillRect(-0.17 * k + m * 0.5, y, 0.34 * k, 0.018); if (!apart || !side) for (const s of side ? [0] : [-1, 1]) g.fillRect(s * 0.063 - 0.06, 0.81, 0.12, 0.022); g.fillStyle = o.ink; }
			if (side) sleeves(0, 0, 0.6, 0.085);
			for (const s of side ? [0] : [-1, 1]) over(() => { const x = m + s * 0.15, w = side ? 0.065 : 0.07; g.moveTo(x - w, n + 0.105); g.quadraticCurveTo(x - w, n + 0.005, x, n + 0.005); g.quadraticCurveTo(x + w, n + 0.005, x + w, n + 0.105); });
		}
		head(m * 1.2 + (side ? 0.012 : 0), 0.195 - up, 0.13);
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
		wear(m, 0.27 - up, 0.14);
		// (from the side the legs open wide and shut; from the front each in turn is the short one)
		if (side) put(apart ? (one < 0 ? '\u039B' : '\u03BB') : '\u039B', 0, 0.95 - up, 0.68, apart ? 1.2 : o.frame ? 0.55 : 0.75);
		else put(apart ? '\u03BB' : '\u039B', 0, 0.95 - up, 0.68, one > 0 ? -1 : 1);
	}
	if (o.staff) { const s = side ? 0.34 : 0.37, base = 0.96 - (apart ? 0.05 : 0); g.fillRect(s - lw * 0.4, base - 0.76, lw * 0.8, 0.76); g.beginPath(); g.arc(s, base - 0.79, 0.075, 0, 7); g.fill(); }
	g.restore();
}
