/**
 * figure.ts - the page where a player chooses their figure and their face while they wait: the lobby,
 * or the village. The figure walks the map, chosen from tiles of the real glyphs; only those this device
 * can draw are offered. The face is their webcam avatar's (src/avatar/rigface.ts): brows, eyes, nose and
 * mouth, each one of four, shown live as the others will see it, their letter as its nose and their name
 * under it. For the letters camera they choose hair and a shirt (src/town/wear.ts). (The faces once picked for the voting table are gone, 16 Nov: the avatar is the face now.)
 */
import { FIGURES, cleanLook, colourIn, defaultLook, filling, loadLook, onCamera, saveLook } from '../town/avatar.ts';
import { decodeStyle, drawRig, encodeStyle, NEUTRAL, PLAIN_STYLE, SHOWN_PARTS, STYLE_NAMES } from '../avatar/rig.ts';
import { PART_LABEL } from '../avatar/rigface.ts';
import type { FaceStyle } from '../avatar/rig.ts';
import type { Look } from '../town/avatar.ts';
import { canDraw } from './glyphs.ts';
import { letterFigure } from '../town/faces.ts';
import { BLOCK_NAMES } from '../town/blockface.ts';
import { DYE, DYES, TINT, TINTS, FANCY, FORMS, FORM_NAME, HATS, HAT_NAME, WALK, WORN } from '../town/forms.ts';
import type { Dye, Form, Hat, Way } from '../town/forms.ts';
import { testShape } from '../town/silhouette.ts';
import { HAIR, SHIRTS } from '../town/wear.ts';
import { drawFace, drawPerson, drawWalker } from '../town/letterface.ts';
import { figureOf } from '../town/faceicon.ts';
import { as, theTerm, blank, blockRow, btn, buttonBlock, endPanel, personInk, rubric, shade, wrap } from './ascii.ts';
import type { Plain, Row } from './ascii.ts';

/** A tile and the gap after it, across and down. */
const TILE_W = 6, TILE_H = 3, WIDTH = 48;

/** A block of tiles, as many to a line as fit: each shows a glyph, and a tap picks it. */
function tiles(list: string[], at: number, ink: number, pick: (i: number) => void): Row {
	const items = list.map((glyph, i) => ({ glyph, i })).filter((t) => canDraw(t.glyph));
	const across = Math.floor(WIDTH / TILE_W), lines = Math.ceil(items.length / across);
	return blockRow(lines * TILE_H, (c) => {
		items.forEach(({ glyph, i }, n) => {
			const x = c.x + (n % across) * TILE_W, y = c.y + Math.floor(n / across) * TILE_H;
			const on = i === at, ground = shade(ink, on ? 2 : 0);
			c.g.fill({ x, y, w: TILE_W - 2, h: TILE_H - 1 }, ' ', ink, ground);
			c.g.setWide(x + 1, y, filling(glyph), on ? 5 : ink, ground);
			c.hit({ x, y, w: TILE_W, h: TILE_H }, () => pick(i));
		});
	});
}

/**
 * A face tile as the camera window draws it: the avatar's middle face at rest (a small smile) on the letter
 * tile's faint ground, the letter on its plate as the nose (unless a nose is chosen), the name under it.
 */
export function faceTile(g: { set(x: number, y: number, ch: string, fg: number, bg: number): void; text(x: number, y: number, s: string, fg: number, bg?: number): void }, x: number, y: number, style: FaceStyle, letter: string, name: string, fg: number, bg: number) {
	const cells = drawRig({ ...NEUTRAL, smile: 12 }, 10, 5, style);
	const feature = bg ? 5 : fg;
	for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 10; xx++) {
		const c = cells[yy][xx];
		if (c.ch === ' ') g.set(x + xx, y + yy, (xx + 2 * yy) % 4 ? ' ' : '.', shade(3, 1), 0);
		else if (c.ink === 3) g.set(x + xx, y + yy, letter, fg, bg);
		else g.set(x + xx, y + yy, c.ch, c.ink === 2 ? feature : 3, 0);
	}
	const label = name.slice(0, 10);
	g.text(x + Math.floor((10 - label.length) / 2), y + 5, label, bg ? 0 : fg, bg);
}

/** The letters figure at rest, as the camera window draws it (faces.ts letterFigure), its cloth faint. */
function lettersTile(g: { set(x: number, y: number, ch: string, fg: number, bg: number): void }, x: number, y: number, style: FaceStyle, look: Look, hue: number) {
	const fig = letterFigure(6, 12, 6, 8, 8, look)!;
	fig.cells.forEach((line, yy) => line.forEach((f, xx) => {
		g.set(x + xx, y + yy, f.part === 'line' ? f.ch : f.part === 'cloth' ? '.' : ' ', f.part === 'line' ? hue : shade(hue, 0), 0);
	}));
	drawRig({ ...NEUTRAL, smile: 12 }, 5, 2, style).forEach((line, yy) => line.forEach((cell, xx) => {
		if (cell.ch !== ' ') g.set(x + fig.face.x + xx, y + fig.face.y + yy, cell.ch, hue, 0);
	}));
}

/** The figure taking a walk: a few paces each way round, for as long as its picture is on the page. */
const strolls = new WeakMap<HTMLCanvasElement, object>();
const stroll = (who: Parameters<typeof drawPerson>[2], glyph: string) => (g: CanvasRenderingContext2D) => {
	const cv = g.canvas, me = {}, ways: Way[] = ['down', 'right', 'up', 'left'];
	strolls.set(cv, me);
	// (by the clock, so that a page drawn afresh does not start it again)
	const draw = () => { const t = performance.now(), a = (t / WALK) * Math.PI; g.clearRect(0, 0, 96, 96); drawWalker(g, 48, 88, 72, who, glyph, { still: true, way: ways[Math.floor(t / (WALK * 8)) % 4], stride: Math.sin(a), swing: Math.cos(a) }); };
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) { drawPerson(g, 96, who, glyph); return; }
	draw();
	const next = () => { if (!cv.isConnected || strolls.get(cv) !== me) return; draw(); requestAnimationFrame(next); };
	requestAnimationFrame(next);
};

/** You as the others will see you: your face, and your figure taking a walk. For a page of real controls. */
export function youPictures(name: string, k: number | null): Plain {
	const n = k ?? 0, look = loadLook() ?? defaultLook(n), [fg, bg] = personInk(n);
	const who = { look, colour: colourIn(look, theTerm()?.palette[bg || fg] ?? '#c8a040'), plated: bg > 0, letter: (name || 'You')[0].toUpperCase() };
	return { k: 'pictures', items: [
		{ w: 320, h: 320, scale: 0.35, label: 'Your face', draw: (g) => drawFace(g, 320, { who, rig: { ...NEUTRAL, smile: 12 } }) },
		{ w: 96, h: 96, scale: 1, label: 'You, walking', draw: stroll(who, figureOf({ look }, n)) }
	] };
}

/** Colours to be told apart by on the dark, whichever page this is (the book's own inks are for parchment). */
const COMPANY = ['#e8705c', '#6fa8dc', '#8fbf6a', '#b48ad6', '#e0b050', '#5cc0b0', '#e6dcc4', '#e08ab0', '#c98a50', '#7f8fe0', '#b8c850', '#a0a8b0', '#d05050', '#4f9a6a', '#d8a890'];
/** Everyone in the room, standing about in what they wear, each over their name: you first, walking on the spot; a tap on you is `dress`. */
export function roomful(names: readonly string[], looks: readonly (object | null)[] | undefined, you: number | null, dress: () => void): Plain {
	const order = names.map((_, i) => i).sort((a, b) => Number(b === you) - Number(a === you));
	return { k: 'pictures', room: true, items: order.map((i) => {
		const mine = i === you, look = (mine ? loadLook() : looks?.[i] ? cleanLook(looks[i]) : null) ?? defaultLook(i);
		const who = { look, colour: colourIn(look, COMPANY[i % COMPANY.length]), plated: false, letter: (names[i] || '?')[0].toUpperCase() }, glyph = figureOf({ look }, i);
		return { w: 96, h: 96, scale: 0.75, label: mine ? `${names[i]}, you: change your look` : names[i], cap: names[i], draw: mine ? stroll(who, glyph) : (g: CanvasRenderingContext2D) => drawPerson(g, 96, who, glyph), ...(mine ? { on: true, act: dress } : {}) };
	}) };
}

/** Which hat is being chosen: the one worn on the map, or the one worn on camera. */
let dressing: 'map' | 'camera' = 'map';
export function dressFor(d: typeof dressing) { dressing = d; }

/** `other`: somebody else is being dressed (a made-up player), and theirs is kept elsewhere. `k`: their colour's number (a seat), or null if they have no seat yet. `changed` hears each new look. */
export function figureRows(name: string, k: number | null, changed: (l: Look) => void, other?: { look: Look; save: (l: Look) => void }): Row[] {
	const n = k ?? 0;
	const look = other?.look ?? loadLook() ?? defaultLook(n);
	const [fg, bg] = personInk(n);
	const ink = bg || fg;
	const set = (l: Look) => { (other?.save ?? saveLook)(l); changed(l); };
	const anyOf = (list: string[]) => { const ok = list.map((g, i) => ({ g, i })).filter((t) => canDraw(t.g)); return ok[Math.floor(Math.random() * ok.length)]?.i ?? 0; };
	const style = decodeStyle(look.style);
	const letter = (name || 'You')[0].toUpperCase();
	const setStyle = (st: FaceStyle) => set({ ...look, style: encodeStyle(st) });
	const rows: Row[] = other ? [] : [rubric('You')];
	// The face as the camera window shows it; beside it, you as the
	// letters camera shows you (the same face, on an outline); then your figure.
	const colour = theTerm()?.palette[ink] ?? '#c8a040', who = (l: Look) => ({ look: l, colour: colourIn(l, colour), plated: bg > 0, letter: (name || 'You')[0].toUpperCase() });
	const token = (l: Look) => (g: CanvasRenderingContext2D) => drawPerson(g, 96, who(l), figureOf({ look: l }, n));
	rows.push(as({ k: 'pictures', items: [
		{ w: 320, h: 320, scale: 0.5, label: other ? 'Their face' : 'Your face', draw: (g) => drawFace(g, 320, { who: who(look), rig: { ...NEUTRAL, smile: 12 } }) },
		{ w: 320, h: 320, scale: 0.3, label: other ? 'On camera' : 'You in letters', draw: (g) => { const t = testShape(3, 0); drawFace(g, 320, { who: who(look), rig: { ...NEUTRAL, smile: 12 }, frame: t.f, at: t.at }); } },
		{ w: 96, h: 96, scale: 2 / 3, label: other ? 'Walking' : 'You, walking', draw: stroll(who(look), figureOf({ look }, n)) }
	] }, blockRow(6, (c) => {
		faceTile(c.g, c.x + 1, c.y, style, letter, name || 'You', fg, bg);
		lettersTile(c.g, c.x + 14, c.y, style, look, bg || fg);
		const tx = c.x + 28, room = c.x + c.w - tx;
		if (room < 12) return;
		c.g.text(tx, c.y, 'Walking as', 3);
		c.g.setWide(tx + 11, c.y, filling(FIGURES[look.figure]), ink, shade(ink, 0));
		wrap(k === null ? 'Your colour comes with your seat.' : 'Your name keeps your seat\u2019s colour.', room).forEach((l, i) => c.g.text(tx, c.y + 2 + i, l, 3));
	})));
	// Each part on one line, two to a line: tap the left of a choice for the one before, the right for the next.
	for (let i = 0; i < SHOWN_PARTS.length; i += 2) { const two = SHOWN_PARTS.slice(i, i + 2); rows.push(as({ k: 'choose', items: two.map((p) => ({ label: PART_LABEL[p], value: (BLOCK_NAMES[p] || STYLE_NAMES[p])[style[p]], step: (d) => setStyle({ ...style, [p]: (style[p] + d + STYLE_NAMES[p].length) % STYLE_NAMES[p].length }) })) }, chooserRow(two, style, setStyle))); }
	const tint = TINTS.indexOf(look.tint ?? TINTS[0]), two = TINTS.indexOf(look.tint2 ?? TINTS[0]);
	rows.push(as({ k: 'choose', items: [{ label: other ? 'Colour' : 'Your colour', value: TINT[TINTS[tint]].name, step: (d) => set({ ...look, tint: TINTS[(tint + d + TINTS.length) % TINTS.length] }) },
		// (a glyph is one stroke of one colour, and the letters figure too)
		...(['glyph', 'letters'].includes(look.form ?? FORMS[0]) ? [] : [{ label: 'Second colour', value: two ? TINT[TINTS[two]].name : 'None', step: (d: number) => set({ ...look, tint2: ((n) => (n ? TINTS[n] : undefined))((two + d + TINTS.length) % TINTS.length) }) }])] }, blockRow(1, () => {})));
	const anyStyle = () => { const st = { ...PLAIN_STYLE }; for (const p of SHOWN_PARTS) st[p] = Math.floor(Math.random() * STYLE_NAMES[p].length); return st; };
	// (not a glyph: a surprise should be a figure that walks)
	const anyForm = (): Form => FORMS[Math.floor(Math.random() * (FORMS.length - 1))];
	const anyHat = (): Hat => HATS[Math.floor(Math.random() * HATS.length)];
	const any = (n: number) => Math.floor(Math.random() * n);
	rows.push(buttonBlock([
		btn('Surprise me', () => set({ ...look, figure: anyOf(FIGURES), style: encodeStyle(anyStyle()), hair: any(HAIR.length), shirt: any(SHIRTS.length), form: anyForm(), hat: anyHat(), dye: DYES[any(DYES.length)], tint: TINTS[any(TINTS.length)], tint2: TINTS[1 + any(TINTS.length - 1)], camHat: anyHat(), camDye: DYES[any(DYES.length)] })),
		btn('Plain face', () => setStyle({ ...PLAIN_STYLE }), { style: 'quiet' })
	]));
	// The figure on the map: a picture of each; the glyphs, only once Glyph is the one picked.
	const mine = look.form ?? FORMS[0];
	rows.push(endPanel(), rubric('Figure'), as({ k: 'pictures', items: FORMS.map((form) => ({ w: 96, h: 96, scale: 2 / 3, label: FORM_NAME[form], cap: FORM_NAME[form], on: form === mine, act: () => set({ ...look, form }), draw: token({ ...look, form }) })) }, blockRow(1, () => {})));
	// The hat: one for the map and one for the camera, as what suits a small figure may not suit a face. The camera's follows the map's until it is changed.
	const onCam = dressing === 'camera', now = onCam ? onCamera(look) : { hat: look.hat ?? HATS[0], dye: look.dye ?? DYES[0] };
	const wear = (hat: Hat, dye: Dye): Look => (onCam ? { ...look, camHat: hat, camDye: dye } : { ...look, hat, dye });
	const swap = (d: typeof dressing) => () => { dressing = d; changed(look); };
	const faced = (l: Look) => (g: CanvasRenderingContext2D) => { const t = testShape(3, 0); drawFace(g, 216, { who: who(l), rig: { ...NEUTRAL, smile: 12 }, frame: t.f, at: t.at }); };
	const hats = (list: readonly Hat[]) => as({ k: 'pictures', items: list.map((hat) => ({ ...(onCam ? { w: 216, h: 216, scale: 0.36, draw: faced(wear(hat, now.dye)) } : { w: 96, h: 96, scale: 2 / 3, draw: token(wear(hat, now.dye)) }), label: HAT_NAME[hat], cap: HAT_NAME[hat], on: hat === now.hat, act: () => set(wear(hat, now.dye)) })) }, blockRow(1, () => {}));
	const dye = DYES.indexOf(now.dye), apart = look.camHat !== undefined || look.camDye !== undefined;
	rows.push(endPanel(), rubric('Hat'), buttonBlock([btn('In the village', swap('map'), { style: onCam ? undefined : 'on' }), btn('On camera', swap('camera'), { style: onCam ? 'on' : undefined })]));
	if (now.hat !== 'none') rows.push(as({ k: 'choose', items: [{ label: 'Hat colour', value: DYE[DYES[dye]].name, step: (d) => set(wear(now.hat, DYES[(dye + d + DYES.length) % DYES.length])) }] }, blockRow(1, () => {})));
	if (onCam && apart) rows.push(buttonBlock([btn('Same as in the village', () => { const { camHat: _h, camDye: _d, ...l } = look; set(l); }, { style: 'quiet' })]));
	rows.push(hats(WORN), endPanel(), rubric('Fancy dress'), hats(FANCY));
	if (mine !== 'glyph') { rows.push(endPanel()); return rows; }
	rows.push(endPanel(), rubric('Glyph'), as({ k: 'pictures', items: FIGURES.map((glyph, figure) => ({ glyph, figure })).filter((t) => canDraw(t.glyph)).map(({ figure }) => ({ w: 96, h: 96, scale: 0.5, label: `Figure ${figure + 1}`, on: figure === look.figure, act: () => set({ ...look, figure }), draw: token({ ...look, figure }) })) }, tiles(FIGURES, look.figure, ink, (figure) => set({ ...look, figure }))), endPanel());
	return rows;
}

/** A choice between < and >: its part's name at (x, y), the arrows from `bx`, `bw` wide. */
function chooser(c: Parameters<Parameters<typeof blockRow>[1]>[0], x: number, y: number, part: string, bx: number, bw: number, name: string, step: (d: number) => void) {
	c.g.text(x, y, part, 3);
	c.g.text(bx, y, '<', 6);
	const label = name.slice(0, bw - 4);
	c.g.text(bx + 2 + Math.floor((bw - 4 - label.length) / 2), y, label, 5);
	c.g.text(bx + bw - 1, y, '>', 6);
	c.hit({ x: bx, y, w: Math.floor(bw / 2), h: 2 }, () => step(-1));
	c.hit({ x: bx + Math.floor(bw / 2), y, w: bw - Math.floor(bw / 2), h: 2 }, () => step(1));
}

/** Up to two parts of the face on one line: the part's name, then its choice between < and >. */
function chooserRow(parts: (keyof FaceStyle)[], style: FaceStyle, set: (st: FaceStyle) => void): Row {
	return blockRow(2, (c) => {
		const half = Math.floor(c.w / 2);
		parts.forEach((part, i) => {
			const x = c.x + i * half, names = STYLE_NAMES[part], at = style[part];
			chooser(c, x, c.y, PART_LABEL[part], x + 10, Math.max(12, half - 11), names[at], (d) => set({ ...style, [part]: (at + d + names.length) % names.length }));
		});
	});
}
