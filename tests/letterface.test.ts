import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGURES } from '../src/town/figures.ts';
import { COLS, ROWS, figure, headRest, parts } from '../src/town/letterface.ts';
import { seatPlaces } from '../src/ui/page.ts';
import { NEUTRAL } from '../src/avatar/rig.ts';

const who = { look: { figure: 0, face: 0, hair: 1, shirt: 1 }, colour: '#d05040', letter: 'W' };
const at = (f: ReturnType<typeof figure>, part: string) => f.face.filter((x) => x.part === part);

test('a face of letters always fills its grid, whatever hair and shirt it has', () => {
	for (let hair = 0; hair < 11; hair++) for (let shirt = 0; shirt < 10; shirt++) {
		const f = figure({ who: { ...who, look: { ...who.look, hair, shirt } }, rig: NEUTRAL });
		assert.equal(f.cells.length, ROWS);
		assert.ok(f.cells.every((r) => r.length === COLS && r.every((c) => [...c.ch].length === 1)));
		assert.ok(at(f, 'eye').length >= 2 && at(f, 'mouth').length >= 1);
	}
});

test('the features move with the head, and stay inside it', () => {
	const mid = (yaw: number) => { const e = at(figure({ who, rig: { ...NEUTRAL, yaw } }), 'eye'); return e.reduce((n, x) => n + x.x, 0) / e.length; };
	assert.ok(Math.abs(mid(1) - mid(15)) > 1);
	for (const y of [1, 8, 15]) assert.ok(mid(y) > 1 && mid(y) < COLS - 2);
});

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
