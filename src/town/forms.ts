/**
 * forms.ts - the people of the village: a body and a head in a single square of the map, in one flat ink and at the
 * weight the map's own letters are drawn, so each reads as one of its characters. Everyone picks theirs (Look.form).
 * They are drawn from the front, the back and the side, and take steps whichever way they go. (drawn.ts has them, blocky.ts puts them on the map.)
 */
/** What can be picked, as offered; the first is everybody's until they do. 'glyph' is a letter of their own (letterface.ts). */
export const FORMS = ['tunic', 'cloak', 'hood', 'habit', 'halved', 'robe', 'studded', 'plates', 'surcoat', 'pawn', 'bishop', 'letters', 'glyph'] as const;
export type Form = typeof FORMS[number];
/** Figures there once were, and what those who picked them wear now. */
export const FORMERLY: Record<string, Form> = { walker: 'tunic' };
export const FORM_NAME: Record<Form, string> = { cloak: 'Cloak', hood: 'Hood', habit: 'Habit', tunic: 'Tunic', halved: 'Halved tunic', robe: 'Robe', studded: 'Studded coat', plates: 'Armour', surcoat: 'Surcoat', pawn: 'Pawn', bishop: 'Bishop', letters: 'o and \u039B', glyph: 'Glyph' };

/** The way someone faces: down the map is towards whoever is looking at it. */
export type Way = 'down' | 'up' | 'left' | 'right';

/** A square at an easy walk; under `RUN` they are running; and how long after a step the next still belongs to the same walk (others are heard of some six times a second). */
export const WALK = 150;
const RUN = 108, REST = 330;
/** How long someone who has stopped goes on facing the way they went, before they turn to whoever is looking. */
export const TURN = 420;
const AGAINST: Record<Way, Way> = { up: 'down', down: 'up', left: 'right', right: 'left' };
/** How long each square of a way `n` squares long takes: a brisk walk for a few, quicker the farther there is to go. */
export const paceFor = (n: number) => Math.max(112, WALK - Math.max(0, n - 4) * 3.5);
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
		// (whoever has fallen behind their own walk makes it all up in this one step: left behind, they would lurch at every step after)
		const ms = each !== undefined ? each * 1.08 : (since > REST ? WALK : Math.max(80, Math.min(260, since))) * Math.max(1.08, far * 0.9);
		s = { fx: from.x, fy: from.y, x, y, at: now, ms };
	}
	return { slide: s, ...spot(s) };
}

/** How much of a pace a square is, walking: the paces are long, so the feet stay unhurried. */
const PACE = 0.83;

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
		g.phase += gone * Math.PI * (g.each < RUN ? 0.62 : PACE);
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
/** What colour they are themselves, face and clothes: the first is the one that comes with their seat. */
export const TINTS = ['seat', 'white', 'grey', 'black', 'brown', 'tan', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink'] as const;
export type Tint = typeof TINTS[number];
export const TINT: Record<Tint, { name: string; ink?: string }> = {
	seat: { name: 'Your seat\u2019s' }, white: { name: 'White', ink: '#ece4d2' }, grey: { name: 'Grey', ink: '#a3a6aa' }, black: { name: 'Black', ink: '#6c6673' }, brown: { name: 'Brown', ink: '#a8744a' }, tan: { name: 'Tan', ink: '#dcae80' },
	red: { name: 'Red', ink: '#d4563f' }, orange: { name: 'Orange', ink: '#e28e40' }, yellow: { name: 'Yellow', ink: '#e8c650' }, green: { name: 'Green', ink: '#82b05a' }, teal: { name: 'Teal', ink: '#52aaa2' }, blue: { name: 'Blue', ink: '#6f9ede' }, violet: { name: 'Violet', ink: '#aa86da' }, pink: { name: 'Pink', ink: '#e696b6' }
};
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

export interface Stand { form: Exclude<Form, 'glyph'>; /** How far apart the feet are, by which is in front, and which is in the air (gaitOf). */ stride?: number; swing?: number; way: Way; ink: string; /** What is behind them, for eyes and gaps. */ ground: string; /** A second colour of clothes, its darker tone and its lighter; none is all in one. */ two?: [string, string, string]; /** A darker tone of the ink. */ shade: string; /** A softer one: a cord, studs, half a tunic. */ soft: string; /** An edge round all of them, to stand clear of what is behind. */ rim?: string; /** Dead: outline only. */ hollow?: boolean; /** The Storyteller's staff. */ staff?: boolean; hat?: Hat; /** What the hat is drawn in. */ trim?: string; mono: string }

/** The figure made of letters, in the square `c` wide whose top left is (x, y). The others are drawn.ts, put on the map by blocky.ts. */
export function drawLetters(g: CanvasRenderingContext2D, x: number, y: number, c: number, o: Stand) {
	const side = o.way === 'left' || o.way === 'right', lw = 0.092;
	// `one`: which foot is forward (towards -1 the left of the picture, 1 the right); 0 with them together. They are
	// a little lower the farther `apart` the feet are.
	const one = o.stride ?? 0, apart = Math.abs(one), up = -0.022 * apart, sway = side ? 0 : one * 0.022, fore = side ? 0.03 * apart : 0;
	g.save();
	g.translate(x + c / 2, y); g.scale(c * (o.way === 'left' ? -1 : 1), c);
	// (with a hat they are a little smaller, for it to be on their square too)
	const hat = o.hat && o.hat !== 'none' ? o.hat : null;
	if (hat) { g.translate(0, 0.97); g.scale(0.89, 0.89); g.translate(0, -0.97); }
	g.fillStyle = o.ink;
	// Two characters of the map's own font, one over the other. Seen from behind, the o is filled.
	g.textAlign = 'center'; g.textBaseline = 'alphabetic';
	const put = (t: string, px: number, base: number, size: number, wide: number) => { g.save(); g.translate(px, base); g.scale(wide * size / 100, size / 100); g.font = `600 100px ${o.mono}`; g.fillText(t, 0, 0); g.restore(); };
	const m = side ? fore : sway * 1.5;
	put('o', m, 0.42 - up, 0.6, side ? 0.8 : 0.95);
	if (o.way === 'up' && !o.hollow) { g.beginPath(); g.ellipse(m, 0.27 - up, 0.125, 0.15, 0, 0, 2 * Math.PI); g.fill(); }
	if (hat) drawHat(g, m, 0.27 - up, 0.14, hat, o.way, o.trim ?? o.ink, o.ground);
	// (from the side the legs open wide and shut; from the front each in turn is the short one)
	if (side) put(one > 0.5 ? '\u03BB' : '\u039B', 0, 0.95, 0.68, 0.7 + 0.5 * apart);
	else put(apart > 0.4 ? '\u03BB' : '\u039B', 0, 0.95, 0.68, one > 0 ? -1 : 1);
	if (o.staff) { const s = side ? 0.34 : 0.37, base = 0.96 - apart * 0.05; g.fillRect(s - lw * 0.4, base - 0.76, lw * 0.8, 0.76); g.beginPath(); g.arc(s, base - 0.79, 0.075, 0, 7); g.fill(); }
	g.restore();
}
