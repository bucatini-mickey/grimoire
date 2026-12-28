import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIL, boxIn, guessPerson, isFaceAt, packShape, shapeOf, soundMask, testShape, unpackShape, viewOf } from '../src/town/silhouette.ts';

const face = { cx: 10, cy: 7, w: 5, h: 6 }, n = SIL * SIL;
/** A picture of a red shirt and brown hair before a grey wall. */
const scene = () => { const rgb: number[] = []; for (let y = 0; y < SIL; y++) for (let x = 0; x < SIL; x++) { const head = Math.hypot((x + 0.5 - 10) / 3.6, (y + 0.5 - 6.4) / 4.8) < 1, body = y > 11 && Math.abs(x + 0.5 - 10) < 6.5; rgb.push(...(head ? [180, 130, 100] : body ? [190, 40, 40] : [120, 130, 140])); } return rgb; };

test('a shape is packed for sending and comes back the same; anything else is turned away', () => {
	for (let k = 0; k < 8; k++) { const s = testShape(k, k * 700), p = packShape(s.f); assert.equal(unpackShape(p), s.f); assert.ok(p.length < n * 0.75, String(p.length)); assert.ok(isFaceAt(s.at)); }
	assert.equal(unpackShape(packShape('0'.repeat(n))), '0'.repeat(n));
	for (const bad of [null, 5, '', 'f'.repeat(144), 'f'.repeat(n + 1), '<b>', 'z'.repeat(400), 'z'.repeat(19)]) assert.equal(unpackShape(bad), null);
	for (const bad of [null, [1, 2], [1, 2, 99], [1.5, 2, 3], ['1', 2, 3]]) assert.equal(isFaceAt(bad), false);
});

test('the real face is never in what is sent, nor the room', () => {
	const lum = Array.from({ length: n }, (_, i) => (i * 37) % 256), all = shapeOf(lum, new Float32Array(n).fill(1), face), none = shapeOf(lum, new Float32Array(n), face);
	for (let y = 0; y < SIL; y++) for (let x = 0; x < SIL; x++) if (Math.abs(x + 0.5 - face.cx) < face.w * 0.4 && Math.abs(y + 0.5 - face.cy) < face.h * 0.4) assert.equal(all.f[x + y * SIL], '1');
	assert.ok(/^[01]+$/.test(none.f));
});

test('with no person finder, a head and shoulders are guessed and the wall is left out', () => {
	const m = guessPerson(scene(), face), at = (x: number, y: number) => m[x + y * SIL] > 0.5;
	assert.ok(at(10, 7) && at(10, 16) && at(6, 17) && at(13, 17));
	for (const [x, y] of [[1, 1], [18, 1], [1, 9], [18, 9], [3, 5], [16, 5]]) assert.ok(!at(x, y), `${x},${y}`);
	// A room of one colour with you in it: still only a head and shoulders.
	const flat = guessPerson(new Array(n * 3).fill(128), face); let k = 0; for (const v of flat) if (v > 0.5) k++;
	assert.ok(k > n * 0.2 && k < n * 0.6, String(k));
	assert.ok(soundMask(m, face));
});

test('noise from a broken graphics chip is not taken for a person', () => {
	let s = 7; const noise = Float32Array.from({ length: n }, () => (s = (s * 16807) % 2147483647) / 2147483647);
	assert.ok(!soundMask(noise, face)); assert.ok(!soundMask(new Float32Array(n), face));
});

test('the view keeps the face in it, and mirrors it', () => {
	const box = { x: 0.1, y: 0.2, w: 0.2, h: 0.3 };
	for (const [w, h] of [[320, 240], [240, 320], [640, 480]]) { const v = viewOf(w, h, box), f = boxIn(v, w, h, box); assert.ok(v.sy >= 0 && v.sy + v.side <= h); assert.ok(f.cy > 0 && f.cy < SIL); assert.ok(f.cx > SIL / 2, 'left of the picture is right of the mirror'); }
});

test('a face that only wavers keeps its size', () => {
	const lum = new Array(n).fill(100), m = new Float32Array(n).fill(1), w = (v: number, last: number) => shapeOf(lum, m, { ...face, w: v }, last).at[2];
	assert.equal(w(6.6, 6), 6); assert.equal(w(6.4, 7), 7); assert.equal(w(8.2, 6), 8); assert.equal(w(6.6, 0), 7);
});

test('the drawn face and the outline hold still while a face only trembles, and follow when it moves', () => {
	const n = SIL * SIL, f = { cx: 9.5, cy: 8.5, w: 6, h: 7 }, lum = new Array(n).fill(100), m = new Float32Array(n).fill(1);
	let at = shapeOf(lum, m, f).at;
	const first = at.join();
	for (let i = 0; i < 40; i++) { at = shapeOf(lum, m, { ...f, cx: 9.5 + 0.18 * Math.sin(i * 2.1), cy: 8.5 + 0.18 * Math.cos(i * 1.7) }, at[2], at).at; assert.equal(at.join(), first); }
	assert.equal(shapeOf(lum, m, { ...f, cx: 13 }, at[2], at).at[0], 13);
	const v = viewOf(480, 900, { y: 0.3, h: 0.3 });
	assert.equal(viewOf(480, 900, { y: 0.31, h: 0.3 }, v.sy).sy, v.sy);
	assert.ok(viewOf(480, 900, { y: 0.45, h: 0.3 }, v.sy).sy > v.sy + 40);
});
