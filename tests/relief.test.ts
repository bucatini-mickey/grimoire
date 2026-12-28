import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from '../src/term/pterm.ts';
import { PIECE_HIGH, type Piece } from '../src/term/pieces.ts';
import { isWall, paintRelief, stand, type Lay, type Up } from '../src/term/relief.ts';

/** A canvas that only writes down what is filled on it. */
function slate() {
	const rects: number[][] = [], words: string[] = [], clips: number[][] = [];
	let last: number[] = [];
	const g = { fillStyle: '', font: '', save() {}, restore() {}, translate() {}, transform() {}, scale() {}, beginPath() {}, fill() {}, ellipse() {}, rect(...r: number[]) { last = r; }, clip() { clips.push(last); }, fillRect(...r: number[]) { rects.push(r); }, fillText(t: string) { words.push(t[0]); } };
	return { g: g as unknown as CanvasRenderingContext2D, rects, words, clips };
}
function lay(put: [number, number, Up][]): Lay {
	const g = new Grid(); g.resize(12, 6);
	for (const [x, y, up] of put) { g.setWide(x * 2, y, 'T', 4, 0); g.lift(x * 2, y, up); }
	return { cells: g.cells, cols: 12, rows: 6, cw: 12, lh: 20, k: 1, face: 'mono', font: 20, colour: (i) => (i ? '#cccccc' : '#222222') };
}
const UPS: Up[] = ['stone', 'timber', 'glass', 'rough', 'fence', 'door', 'low', 'high', 'tree', 'post', 'small', 'arch'];

test('nothing painted on the walls reaches past the row behind, or past the row before', () => {
	for (const up of UPS.filter(isWall)) for (const round of [[], [[2, 3], [4, 3], [3, 2], [3, 4], [2, 2], [4, 4]]]) {
		const s = slate(), l = lay([[3, 3, up], ...round.map(([x, y]) => [x, y, up] as [number, number, Up])]);
		stand(s.g, l, 6, 3);
		assert.ok(s.rects.length);
		for (const [x, y, w, h] of s.rects) { assert.ok(w > 0 && h > 0, `${up} ${[x, y, w, h]}`); assert.ok(y >= 40 && y + h <= 100 && x >= 72 && x + w <= 96, `${up} ${[x, y, w, h]}`); }
	}
});
test('what hides somebody is kept to the row they stand in', () => {
	for (const up of UPS) { const s = slate(); stand(s.g, lay([[3, 3, up]]), 6, 3, true); const [, y, , h] = s.clips[0]; assert.equal(y + h, 60, up); }
});
test('open ground has nothing on it, and a square written again is ground', () => {
	const s = slate(), l = lay([]); paintRelief(s.g, l); stand(s.g, l, 0, 0); assert.equal(s.rects.length + s.words.length, 0);
	const g = new Grid(); g.resize(6, 2); g.setWide(0, 0, '#', 4, 0); g.lift(0, 0, 'stone'); assert.equal(g.get(0, 0)!.up, 'stone'); g.setWide(0, 0, '.', 4, 0); assert.equal(g.get(0, 0)!.up, undefined);
});
test('trees, posts and doorways keep their letters', () => { for (const up of UPS.filter((u) => !isWall(u))) { const s = slate(); stand(s.g, lay([[1, 1, up]]), 2, 1); assert.ok(s.words.includes('T'), up); } });

test('every piece of furniture is painted within its square and the row behind, alone or in a row of the same', () => {
	for (const up of Object.keys(PIECE_HIGH) as Piece[]) for (const row of [[3], [2, 3, 4]]) {
		const s = slate(); stand(s.g, lay(row.map((x) => [x, 3, up])), 6, 3);
		assert.ok(s.rects.length, up);
		for (const [x, y, w, h] of s.rects) { assert.ok(w > 0 && h > 0, up); assert.ok(x >= 72 && x + w <= 96 && y >= 40 && y + h <= 82, `${up} ${[x, y, w, h]}`); }
	}
});
