import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGURES } from '../src/town/figures.ts';
import { headRest, maskFor, MASKS, parts } from '../src/town/letterface.ts';
import { seatPlaces } from '../src/ui/page.ts';

test('no two seats of the circle stand on each other, from 5 to 15 players on a phone', () => {
	for (let n = 5; n <= 15; n++) {
		const many = n > 11, { at } = seatPlaces(n, 390, Math.max(420, n * 46), many);
		const p = Array.from({ length: n }, (_, i) => at(i));
		for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) assert.ok(Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) > 48, `${n}: ${i}/${j}`);
	}
});

test('every figure picked is a body and a head, and the body keeps its letter', () => {
	for (const f of FIGURES) { const p = parts(f); assert.ok(p.head, f); assert.equal([...p.body].length, 1, f); assert.ok(!p.body.normalize('NFD').includes('\u0307')); }
	assert.equal(new Set(FIGURES.map((f) => parts(f).body)).size, FIGURES.length);
});

test('a head stands on a closed top and settles between raised arms', () => {
	const flat = headRest((_x, y) => y >= 0, 100, 15, 5, 40), arms = headRest((x, y) => Math.abs(x - 50) > 24 || y > 60, 100, 15, 5, 40);
	assert.ok(flat <= -19 && flat >= -22, String(flat));
	assert.ok(arms > 30, String(arms));
});

test('the drawn face is as large as the head: larger for someone close, never past the picture', () => {
	const w = Array.from({ length: 19 }, (_, i) => maskFor(i + 2));
	for (let i = 1; i < w.length; i++) assert.ok(w[i] >= w[i - 1]);
	assert.equal(w[0], MASKS[0]); assert.equal(w[18], MASKS[MASKS.length - 1]);
	assert.ok(new Set(w).size >= 5 && Math.max(...w) * (16 / 12) <= 20);
});
