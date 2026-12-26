/**
 * forms.ts - the people of the village: a body and a head in a single square of the map, in one flat ink and at the
 * weight the map's own letters are drawn, so each reads as one of its characters. Everyone picks theirs (Look.form).
 * They are drawn from the front, the back and the side, and take steps whichever way they go. (blocky.ts lays them out in blocks.)
 */
/** What can be picked, as offered; the first is everybody's until they do. 'glyph' is a letter of their own (letterface.ts). */
export const FORMS = ['cloak', 'hood', 'habit', 'tunic', 'halved', 'robe', 'studded', 'plates', 'surcoat', 'pawn', 'bishop', 'letters', 'glyph'] as const;
export type Form = typeof FORMS[number];
/** Figures there once were, and what those who picked them wear now. */
export const FORMERLY: Record<string, Form> = { walker: 'tunic' };
export const FORM_NAME: Record<Form, string> = { cloak: 'Cloak', hood: 'Hood', habit: 'Habit', tunic: 'Tunic', halved: 'Halved tunic', robe: 'Robe', studded: 'Studded coat', plates: 'Armour', surcoat: 'Surcoat', pawn: 'Pawn', bishop: 'Bishop', letters: 'o and \u039B', glyph: 'Glyph' };

/** The way someone faces: down the map is towards whoever is looking at it. */
export type Way = 'down' | 'up' | 'left' | 'right';

/** A square at an easy walk; under `RUN` they are running; and how long after a step the next still belongs to the same walk (others are heard of some six times a second). */
export const WALK = 165;
const RUN = 130, REST = 330;
/** How long someone who has stopped goes on facing the way they went, before they turn to whoever is looking. */
export const TURN = 420;
const AGAINST: Record<Way, Way> = { up: 'down', down: 'up', left: 'right', right: 'left' };
/** How long each square of a way `n` squares long takes: a brisk walk for a few, quicker the farther there is to go. */
export const paceFor = (n: number) => Math.max(118, WALK - Math.max(0, n - 4) * 5);
/** Someone on their way between squares: from where they were drawn when they last stepped, to where they stand. */
export interface Slide { fx: number; fy: number; x: number; y: number; at: number; ms: number }
/**
 * Where to draw someone who stands on (x, y): on their way there, at an even speed, as fast as they are walking
 * (`each`, if it is known; else as long as their last step took to come). Far off (home at night, a seat) is there at once.
 */
export function slideOf(s: Slide | undefined, x: number, y: number, now: number, each?: number): { slide: Slide; x: number; y: number } {
	if (!s) return { slide: { fx: x, fy: y, x, y, at: -1e9, ms: 1 }, x, y };
	const spot = (t: Slide) => { const k = Math.max(0, Math.min(1, (now - t.at) / t.ms)); return { x: t.fx + (t.x - t.fx) * k, y: t.fy + (t.y - t.fy) * k }; };
	if (s.x !== x || s.y !== y) {
		const from = spot(s), far = Math.max(Math.abs(x - from.x), Math.abs(y - from.y)), since = now - s.at;
		if (far > 3) return { slide: { fx: x, fy: y, x, y, at: now, ms: 1 }, x, y };
		// (a little over, so that a next step that comes late does not find them stopped)
		const ms = (each ?? (since > REST ? WALK : Math.max(80, Math.min(260, since)))) * Math.max(1.08, far * 0.9);
		s = { fx: from.x, fy: from.y, x, y, at: now, ms };
	}
	return { slide: s, ...spot(s) };
}

/** How someone is walking: the square they stand on, when they came to it and how long each takes them; the way they face, and of their last step; where they were last drawn, and when they last moved; and how far through a pace they are, and how fully. */
export interface Gait { x: number; y: number; at: number; each: number; way: Way; last: Way; sx: number; sy: number; seen: number; moved: number; phase: number; full: number }
/**
 * How to draw someone now who stands on (x, y) and is drawn at (sx, sy). Their feet go by the ground they have
 * covered, a step to a square and the other foot each time, so they neither slip nor march on the spot. `stride`
 * is how far apart the feet are (-1 to 1, by which is in front), `swing` which is in the air. Stopped, they turn to you.
 */
export function gaitOf(g: Gait | undefined, x: number, y: number, sx: number, sy: number, now: number): { gait: Gait; stride: number; swing: number; busy: boolean } {
	if (!g) return { gait: { x, y, at: -1e9, each: WALK, way: 'down', last: 'down', sx, sy, seen: now, moved: -1e9, phase: 0, full: 0 }, stride: 0, swing: 0, busy: false };
	g = { ...g };
	if (g.x !== x || g.y !== y) {
		const dx = x - g.x, dy = y - g.y, since = now - g.at, fresh = since > REST;
		const last: Way = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
		// A way that goes like stairs is walked facing one way: a corner is turned at the second step round it.
		if (fresh || last === g.last || last === AGAINST[g.way]) g.way = last;
		Object.assign(g, { x, y, at: now, each: fresh ? WALK : since, last });
	}
	const gone = Math.hypot(sx - g.sx, sy - g.sy), dt = Math.max(0, now - g.seen);
	if (gone > 0.001 && gone < 2) {
		// (each walk sets off on the foot the last did not; running, the paces are longer)
		if (!g.full) g.phase = Math.round(g.phase / Math.PI) * Math.PI;
		g.phase += gone * Math.PI * (g.each < RUN ? 0.62 : 1);
		g.full = Math.min(1, g.full + dt / 60); g.moved = now;
	} else g.full = Math.max(0, g.full - dt / 90);
	Object.assign(g, { sx, sy, seen: now });
	const still = now - Math.max(g.at, g.moved);
	if (still > TURN) g.way = g.last = 'down';
	return { gait: g, stride: Math.sin(g.phase) * g.full, swing: Math.cos(g.phase) * g.full, busy: still <= TURN || g.full > 0 };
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
/** A hat on a head at (x, y) of radius `r`; from the side, facing right. `gap` is what shows through it; `tight` when there are only blocks to draw it in. */
export function drawHat(g: CanvasRenderingContext2D, x: number, y: number, r: number, hat: Hat, way: Way, ink: string, gap?: string, tight = false) {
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
		if (way === 'down') { const w = tight ? 0.3 : 0.14; g.fillRect(-w, -0.3, w * 2, 0.85); } else if (side) g.fillRect(0.92, -0.3, 0.26, 0.85);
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
		if (gap && way !== 'up') { g.fillStyle = gap; const at = side ? 0.45 : 0; if (tight) g.fillRect(at - 0.3, -1.3, 0.6, 0.36); else shape(() => { g.moveTo(at, -0.78); g.lineTo(at - 0.42, -1.25); g.quadraticCurveTo(at, -1.75, at + 0.42, -1.25); }); g.fillStyle = ink; }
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
	else if (hat === 'mitre') { shape(() => { g.moveTo(-0.95, -0.42); g.quadraticCurveTo(-1.25, -1.5, 0, -2.4); g.quadraticCurveTo(1.25, -1.5, 0.95, -0.42); }); if (gap && !side) { g.fillStyle = gap; if (tight) g.fillRect(-0.3, -1.7, 0.6, 0.36); else { g.fillRect(-0.12, -1.85, 0.24, 1.1); g.fillRect(-0.4, -1.5, 0.8, 0.24); } g.fillStyle = ink; } }
	else if (hat === 'hennin') {
		const tip = side ? -1.1 : 0;
		shape(() => { g.moveTo(-0.95, -0.45); g.lineTo(tip - 0.12, -2.45); g.lineTo(tip + 0.12, -2.45); g.lineTo(0.95, -0.45); });
		// (its veil)
		g.lineWidth = 0.2; g.beginPath(); g.moveTo(tip, -2.35); g.quadraticCurveTo(side ? -1.9 : 1.5, -2.1, side ? -1.75 : 1.5, -0.5); g.stroke();
	} else if (hat === 'flowers') for (const [fx, fy] of [[-1, -0.5], [-0.55, -0.95], [0, -1.12], [0.55, -0.95], [1, -0.5]]) ball(fx, fy, 0.33);
	else if (hat === 'halo') { g.lineWidth = 0.3; g.beginPath(); g.ellipse(0, -1.65, side ? 0.85 : 1.1, tight ? 0.5 : 0.36, 0, 0, 2 * Math.PI); g.stroke(); }
	else if (hat === 'antlers') { g.lineWidth = 0.25; for (const s of side ? [1] : [-1, 1]) { const f = side ? 0.7 : 1; g.beginPath(); g.moveTo(s * 0.35 * f, -0.85); g.lineTo(s * 0.75 * f, -1.45); g.lineTo(s * 1.5 * f, -1.6); g.lineTo(s * 1.7 * f, -2.2); g.moveTo(s * 0.75 * f, -1.45); g.lineTo(s * 0.65 * f, -2.25); g.moveTo(s * 1.15 * f, -1.53); g.lineTo(s * 1.15 * f, -2.15); g.stroke(); } }
	else if (hat === 'ears') for (const s of side ? [0.2] : [-1, 1]) shape(() => { g.moveTo(s * 0.98 - (side ? 0.5 : 0), -0.3); g.lineTo(s * 1.02, -1.65); g.lineTo(s * 0.2 + (side ? 0.45 : 0), -0.9); });
	else if (hat === 'mushroom') { shape(() => { g.moveTo(-1.8, -0.5); g.quadraticCurveTo(-1.6, -1.95, 0, -2); g.quadraticCurveTo(1.6, -1.95, 1.8, -0.5); }); if (gap) { g.fillStyle = gap; for (const [dx, dy, dr] of [[-0.85, -0.98, 0.26], [0.2, -1.42, 0.3], [0.98, -0.9, 0.22]]) { g.beginPath(); g.arc(dx, dy, dr, 0, 2 * Math.PI); g.fill(); } g.fillStyle = ink; } }
	else if (hat === 'candle') { g.fillRect(-0.85, -0.95, 1.7, 0.28); g.fillRect(-0.32, -1.75, 0.64, 0.9); g.fillStyle = '#ffc94d'; if (tight) g.fillRect(-0.32, -2.5, 0.64, 0.75); else shape(() => { g.moveTo(0, -2.65); g.quadraticCurveTo(0.42, -2.1, 0, -1.8); g.quadraticCurveTo(-0.42, -2.1, 0, -2.65); }); }
	g.restore();
}

export interface Stand { form: Exclude<Form, 'glyph'>; /** How far apart the feet are, by which is in front, and which is in the air (gaitOf). */ stride?: number; swing?: number; way: Way; ink: string; /** What is behind them, for eyes and gaps. */ ground: string; /** A darker tone of the ink, for the other half of a tunic. */ shade?: string; /** A softer one: a cord, rivets, a panel. */ soft?: string; /** Dead: outline only. */ hollow?: boolean; /** The Storyteller's staff. */ staff?: boolean; hat?: Hat; /** What the hat is drawn in. */ trim?: string; mono: string; /** Being laid out in blocks this many dots wide (blocky.ts): small marks and gaps take whole ones. */ block?: number }

/** Draw it in the square `c` wide whose top left is (x, y). */
export function drawForm(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	const side = o.way === 'left' || o.way === 'right', front = o.way === 'down', lw = 0.092;
	// `one`: which foot is forward (towards -1 the left of the picture, 1 the right); 0 with them together. They are
	// a little lower the farther `apart` the feet are.
	const one = o.stride ?? 0, swing = o.swing ?? 0, apart = Math.abs(one), up = -0.022 * apart;
	g.save();
	g.translate(x + c / 2, y); g.scale(c * (o.way === 'left' ? -1 : 1), c);
	// (with a hat they are a little smaller, for it to be on their square too)
	const hat = o.hat && o.hat !== 'none' ? o.hat : null, wear = (hx: number, hy: number, r: number) => { if (hat) drawHat(g, hx, hy, r, hat, o.way, o.trim ?? o.ink, o.ground, !!o.block); };
	if (hat) { g.translate(0, 0.97); g.scale(0.89, 0.89); g.translate(0, -0.97); }
	g.lineCap = 'butt'; g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = g.fillStyle = o.ink;
	const line = (...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
	const fill = (path: () => void) => { g.beginPath(); path(); if (o.hollow) { g.save(); g.clip('evenodd'); g.lineWidth = lw * 1.5; g.fillStyle = o.ground; g.fill('evenodd'); g.stroke(); g.restore(); } else g.fill('evenodd'); };
	// A small oblong round (mx, my): in blocks, as many whole ones as it is nearest to. A `gap` is one with nothing in it.
	const oblong = (mx: number, my: number, w: number, h: number, gap = false) => {
		const t = g.getTransform(), b = o.block;
		if (!b || t.b) { if (!gap) g.fillRect(mx - w / 2, my - h / 2, w, h); return; }
		const W = Math.max(1, Math.round(Math.abs(t.a) * w / b)), H = Math.max(1, Math.round(t.d * h / b)), q = [Math.round((t.a * mx + t.e) / b - W / 2) * b, Math.round((t.d * my + t.f) / b - H / 2) * b, W * b, H * b] as const;
		g.save(); g.setTransform(1, 0, 0, 1, 0, 0); if (gap) g.clearRect(...q); else g.fillRect(...q); g.restore();
	};
	const mark = (mx: number, my: number, w: number, h: number) => { g.fillStyle = o.hollow ? o.ink : o.ground; oblong(mx, my, w, h); g.fillStyle = o.ink; };
	// (in blocks the neck and the hem would close up)
	const part = (h: number) => { if (o.block && !o.hollow) oblong(0, h, 0.8, 0.03, true); };
	// A head tells which way they face: two eyes, one near the edge, or none.
	const head = (hx: number, hy: number, r: number) => {
		// (a round one in blocks has a stray one at each side)
		fill(() => o.block ? g.roundRect(hx - r * 0.93, hy - r, r * 1.86, r * 2, r * 0.62) : g.arc(hx, hy, r, 0, 2 * Math.PI));
		if (front) { mark(hx - r * 0.42, hy + 0.01, 0.052, 0.085); mark(hx + r * 0.42, hy + 0.01, 0.052, 0.085); } else if (side) mark(hx + r * (o.block ? 0.4 : 0.5), hy + 0.01, 0.052, 0.085);
		wear(hx, hy, r);
	};
	const foot = (fx: number, base: number, w = 0.17) => g.fillRect(fx - w / 2, base - 0.1, w, 0.1);
	// Feet under a hem. From the side they pass each other, the one coming forward clear of the ground, no farther apart than
	// the cloth goes; from the front or back one comes down towards you as the other lifts under the cloth.
	const feet = () => {
		if (side) for (const s of [-1, 1]) g.fillRect(0.015 + s * one * 0.12 - 0.0775, 0.87, 0.155, 0.1 - 0.03 * Math.max(0, s * swing));
		else for (const s of [-1, 1]) { const f = s * one; foot(s * 0.105, 0.97 + (f > 0 ? 0.02 : 0.025) * f, 0.15 + 0.03 * Math.min(0, f)); }
	};
	// (the weight goes over the foot that is down)
	const sway = side ? 0 : one * 0.022, fore = side ? 0.03 * apart : 0, trail = side ? 0.035 * apart : 0, hem = 0.83;
	if (o.form === 'cloak' || o.form === 'hood') {
		feet();
		const hood = o.form === 'hood', t = (hood ? 0.06 : 0.355) - up, w = side ? 0.165 : hood ? 0.18 : 0.2, wide = side ? 0.2 : 0.25, m = fore + sway;
		// The hem: the cloth blows out behind, or lifts over the foot that comes forward.
		const L = hem - (side ? 0 : apart * (one < 0 ? 0.02 : 0.03)), R = hem - (side ? 0 : apart * (one > 0 ? 0.02 : 0.03)), tip = hood && side ? -0.07 : 0;
		fill(() => {
			g.moveTo(m + tip, t); g.quadraticCurveTo(w * 0.95 + m, t + 0.02, w + m, hood ? t + 0.33 : 0.58); g.lineTo(wide + fore, R); g.lineTo(-wide - trail, L);
			g.quadraticCurveTo(-w - 0.02, 0.72, -w + m, hood ? t + 0.33 : 0.58); g.quadraticCurveTo(-w * 0.95 + m, t + 0.02, m + tip, t);
			// (a hood's face is a gap in it; its back has none)
			if (hood && o.way !== 'up') g.ellipse((side ? o.block ? 0.05 : 0.075 : 0) + m, t + 0.22, side ? 0.075 : o.block ? 0.125 : 0.105, 0.105, 0, 0, 2 * Math.PI);
		});
		if (hood && front && !o.hollow) for (const s of [-1, 1]) oblong(m + s * (o.block ? 0.0625 : 0.0395), t + 0.225, 0.045, 0.06);
		// A cloak opens down the front.
		if (front && !o.hollow) { g.fillStyle = o.ground; g.beginPath(); g.moveTo(m, hood ? 0.5 : 0.47); g.lineTo(0.035 + sway * 2, hem + 0.01); g.lineTo(-0.035 + sway * 2, hem + 0.01); g.fill(); g.fillStyle = o.ink; }
		if (!hood) part(0.354 - up);
		if (hood) wear(m + (side ? -0.01 : 0), t + 0.165, 0.17); else head(m + fore * 0.6, 0.195 - up, 0.145);
	} else if (o.form !== 'pawn' && o.form !== 'bishop' && o.form !== 'letters') {
		// The rest are one shape of cloth over the feet, told apart by its outline and at most one mark on it.
		const f = o.form, m = fore * 0.6 + sway * 0.7, k = side ? 0.74 : 1, soft = o.hollow ? o.ink : o.soft ?? o.ink;
		const at = (h: number) => m * Math.max(0, 1 - h), rise = (h: number) => h - up * Math.max(0, Math.min(1, (0.845 - h) / 0.3));
		const cloth = (path: () => void) => { fill(path); part(0.854); feet(); };
		// Half an outline, from the neck to the hem, and its mirror. A third number makes a corner of a point.
		const cut = (half: number[][], bottom = false) => {
			const right = half.flatMap(([w, h, corner]) => { const q = [w * k + at(h), rise(h), -w * k + at(h)]; return corner ? [q, q] : [q]; }), end = right[right.length - 1][1];
			const hemmed = (q: number[]) => bottom && q[1] === end;
			const all = [...right.map((q) => [q[0] + (hemmed(q) ? fore * 0.6 : 0), q[1]]), ...right.slice().reverse().map((q) => [q[2] - (hemmed(q) ? trail : 0), q[1]])], n = all.length;
			g.moveTo((all[n - 1][0] + all[0][0]) / 2, (all[n - 1][1] + all[0][1]) / 2);
			all.forEach(([px, py], i) => { const q = all[(i + 1) % n]; g.quadraticCurveTo(px, py, (px + q[0]) / 2, (py + q[1]) / 2); });
		};
		const tint = (ink: string, draw: () => void) => { g.fillStyle = ink; draw(); g.fillStyle = o.ink; };
		const bar = oblong;
		// A shape clear of what is under it, by a line of the ground.
		const over = (path: () => void) => { if (!o.hollow) { g.strokeStyle = o.ground; g.lineWidth = o.block ? 0.084 : 0.05; g.beginPath(); path(); g.stroke(); g.strokeStyle = o.ink; } fill(path); };
		const coat = [[0, 0.36], [0.16, 0.36], [0.17, 0.55], [0.215, 0.845, 1]];
		const hx = m + (side ? 0.012 : 0), hy = 0.195 - up;
		if (f === 'habit') {
			// A monk's: the cowl down round the neck, a cord with its end hanging.
			cloth(() => cut([[0, 0.36], [0.14, 0.36], [0.16, 0.5], [0.17, 0.68], [0.2, 0.845, 1]], true));
			tint(soft, () => { bar(at(0.6), 0.6, side ? 0.25 : 0.335, 0.03); if (o.way !== 'up') bar(at(0.6) + (side ? 0.06 : 0.05), 0.68, 0.028, 0.14); });
			over(() => { const w = side ? 0.15 : 0.195; if (o.block) g.roundRect(m - w * 0.88, 0.37 - up, w * 1.76, 0.09, 0.03); else g.ellipse(m, 0.365 - up, w, 0.09, 0, 0, 2 * Math.PI); });
			if (!o.hollow) tint(o.ground, () => { g.beginPath(); g.arc(hx, hy, 0.155, 0, 2 * Math.PI); g.fill(); });
		} else if (f === 'tunic' || f === 'halved') {
			const shape = () => cut([[0, 0.35], [0.16, 0.35], [0.15, 0.44], [0.135, 0.58], [0.18, 0.7], [0.225, 0.845, 1]], true);
			cloth(shape);
			// (two colours, as a lord's men wore: one down each side)
			if (f === 'halved') { if (o.hollow) mark(at(0.6), 0.6, 0.03, 0.44); else { g.save(); g.beginPath(); shape(); g.clip(); tint(o.shade ?? o.ink, () => g.fillRect(side ? -0.4 : at(0.6), 0.3, 0.4, 0.6)); g.restore(); } }
			if (o.block && !o.hollow) part(0.585); else mark(at(0.585), 0.585, 0.4, 0.028);
		} else if (f === 'robe') {
			cloth(() => cut([[0, 0.345], [0.17, 0.345], [0.17, 0.5], [0.2, 0.7], [0.245, 0.845, 1]], true));
			if (front) tint(o.hollow ? o.ink : o.ground, () => { g.beginPath(); g.moveTo(m - 0.075, 0.33 - up); g.lineTo(m + 0.075, 0.33 - up); g.lineTo(m * 0.5, 0.55 - up); g.fill(); });
		} else if (f === 'surcoat') {
			cloth(() => cut([[0, 0.36], [0.19, 0.36, 1], [0.2, 0.6], [0.225, 0.845, 1]], true));
			tint(soft, () => bar(side ? 0.075 + fore * 0.5 : at(0.6), 0.61, side ? 0.06 : 0.13, 0.47));
			// The helm: flat on top, or round for a hat to sit on; a slit to see by.
			fill(() => cut(hat ? [[0, 0.055], [0.12, 0.065], [0.14, 0.17], [0.14, 0.322, 1]] : [[0, 0.05], [0.135, 0.05, 1], [0.14, 0.322, 1]]));
			if (o.way !== 'up') mark(m + (side ? 0.055 : 0), 0.195 - up, side ? 0.1 : 0.2, 0.042);
			wear(hx, hy, 0.14);
		} else {
			cloth(() => cut(coat, true));
			if (f === 'studded') tint(soft, () => { for (const h of [0.47, 0.6, 0.73]) for (const w of side ? [-0.055, 0.055] : [-0.1, 0, 0.1]) { if (o.block) oblong(w + at(h), h, 0.04, 0.04); else { g.beginPath(); g.arc(w + at(h), h - up * 0.5, 0.022, 0, 2 * Math.PI); g.fill(); } } });
			// Plates that cap the shoulders: square above, drawn in below.
			else for (const s of side ? [0] : [-1, 1]) over(() => {
				const n = 0.355 - up;
				if (side) { g.moveTo(m - 0.075, n); g.lineTo(m + 0.075, n); g.quadraticCurveTo(m + 0.105, n, m + 0.1, n + 0.05); g.lineTo(m + 0.065, n + 0.165); g.lineTo(m - 0.065, n + 0.165); g.lineTo(m - 0.1, n + 0.05); g.quadraticCurveTo(m - 0.105, n, m - 0.075, n); }
				else { g.moveTo(m + s * 0.095, n); g.lineTo(m + s * 0.2, n); g.quadraticCurveTo(m + s * 0.255, n, m + s * 0.255, n + 0.055); g.lineTo(m + s * 0.235, n + 0.165); g.lineTo(m + s * 0.125, n + 0.145); g.closePath(); }
			});
		}
		if (f !== 'surcoat') part(0.354 - up);
		if (f !== 'surcoat') head(hx, hy, 0.137);
	} else if (o.form === 'pawn' || o.form === 'bishop') {
		// They have no feet: they rock from edge to edge, or lean into their way.
		g.translate(0, 0.95); g.rotate(side ? apart * 0.11 : one * 0.085); g.translate(0, -0.95 - apart * (o.form === 'bishop' && !hat ? 0 : 0.03));
		if (o.form === 'pawn') fill(() => { g.moveTo(-0.16, 0.39); g.lineTo(0.16, 0.39); g.lineTo(0.16, 0.47); g.lineTo(0.1, 0.47); g.quadraticCurveTo(0.12, 0.72, 0.24, 0.8); g.lineTo(0.24, 0.95); g.lineTo(-0.24, 0.95); g.lineTo(-0.24, 0.8); g.quadraticCurveTo(-0.12, 0.72, -0.1, 0.47); g.lineTo(-0.16, 0.47); g.closePath(); });
		else {
			fill(() => { g.moveTo(-0.16, 0.395); g.lineTo(0.16, 0.395); g.lineTo(0.16, 0.45); g.lineTo(0.098, 0.45); g.quadraticCurveTo(0.1, 0.68, 0.165, 0.8); g.quadraticCurveTo(0.25, 0.82, 0.25, 0.95); g.lineTo(-0.25, 0.95); g.quadraticCurveTo(-0.25, 0.82, -0.165, 0.8); g.quadraticCurveTo(-0.1, 0.68, -0.098, 0.45); g.lineTo(-0.16, 0.45); g.closePath(); });
			// (its mitre comes off for a hat)
			if (!hat) {
				fill(() => { g.moveTo(0, 0.05); g.bezierCurveTo(0.09, 0.1, 0.15, 0.19, 0.148, 0.265); g.quadraticCurveTo(0.14, 0.38, 0, 0.38); g.quadraticCurveTo(-0.14, 0.38, -0.148, 0.265); g.bezierCurveTo(-0.15, 0.19, -0.09, 0.1, 0, 0.05); });
				g.beginPath(); g.arc(0, 0.05, 0.04, 0, 2 * Math.PI); g.fill();
				g.save(); g.translate(0.075, 0.13); g.rotate(0.6); mark(0, 0, 0.028, 0.13); g.restore();
				for (const e of front ? [-0.062, 0.062] : side ? [0.078] : []) mark(e, 0.27, 0.052, 0.085);
			}
		}
		if (o.form === 'pawn' || hat) head(0, 0.215, 0.155);
	} else {
		// Two characters of the map's own font, one over the other. Seen from behind, the o is filled.
		g.textAlign = 'center'; g.textBaseline = 'alphabetic';
		const put = (t: string, px: number, base: number, size: number, wide: number) => { g.save(); g.translate(px, base); g.scale(wide * size / 100, size / 100); g.font = `600 100px ${o.mono}`; g.fillText(t, 0, 0); g.restore(); };
		const m = side ? fore : sway * 1.5;
		put('o', m, 0.42 - up, 0.6, side ? 0.8 : 0.95);
		if (o.way === 'up' && !o.hollow) { g.beginPath(); g.ellipse(m, 0.27 - up, 0.125, 0.15, 0, 0, 2 * Math.PI); g.fill(); }
		wear(m, 0.27 - up, 0.14);
		// (from the side the legs open wide and shut; from the front each in turn is the short one)
		if (side) put(one > 0.5 ? '\u03BB' : '\u039B', 0, 0.95, 0.68, 0.7 + 0.5 * apart);
		else put(apart > 0.4 ? '\u03BB' : '\u039B', 0, 0.95, 0.68, one > 0 ? -1 : 1);
	}
	if (o.staff) { const s = side ? 0.34 : 0.37, base = 0.96 - apart * 0.05; g.fillRect(s - lw * 0.4, base - 0.76, lw * 0.8, 0.76); g.beginPath(); g.arc(s, base - 0.79, 0.075, 0, 7); g.fill(); }
	g.restore();
}
