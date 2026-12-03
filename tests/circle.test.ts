import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INNER as COLS, bigRing, plateRing } from '../src/ui/ascii.ts';
import { seatAngle } from '../src/ui/pov.ts';

test('no two tokens of the grimoire’s circle meet, and none leaves the page, from five players to fifteen', () => {
	for (const rows of [48, 56, 67, 90]) {
		for (let n = 5; n <= 15; n++) {
			const { tw, th, h, places } = bigRing(n, COLS, rows);
			places.forEach((a, i) => {
				assert.ok(a.x >= 0 && a.x + tw <= COLS && a.y >= 0 && a.y + th <= h, `${n} players, ${rows} rows: token ${i} leaves the page`);
				places.slice(i + 1).forEach((b, j) => {
					const meet = a.x < b.x + tw && b.x < a.x + tw && a.y < b.y + th && b.y < a.y + th;
					assert.ok(!meet, `${n} players, ${rows} rows: tokens ${i} and ${i + 1 + j} meet (${JSON.stringify([a, b])})`);
				});
			});
		}
	}
});

test('on a small phone the circle leaves room under it, and shrinks its tokens for a full table', () => {
	for (let n = 5; n <= 15; n++) {
		const ring = bigRing(n, COLS, 55);
		assert.ok(ring.h <= 32, `${n} players: ${ring.h} rows`);
	}
	assert.ok(bigRing(15, COLS, 55).tw < 13, 'a full table takes smaller tokens');
	assert.equal(bigRing(8, COLS, 67).tw, 13, 'a tall phone keeps the big tokens');
});

test('the plates the table is set by never touch side by side, and leave the page room under them', () => {
	for (const rows of [55, 58, 67, 90]) {
		for (let n = 1; n <= 15; n++) {
			const { tw, th, h, places } = plateRing(n, COLS, rows);
			assert.ok(h <= rows - 24, `${n} players, ${rows} rows: ${h} rows tall`);
			places.forEach((a, i) => {
				assert.ok(a.x >= 0 && a.x + tw <= COLS && a.y >= 0 && a.y + th <= h, `${n} players, ${rows} rows: plate ${i} leaves the page`);
				for (const b of places.slice(i + 1)) assert.ok(!(a.x < b.x + tw + 1 && b.x < a.x + tw + 1 && a.y < b.y + th && b.y < a.y + th), `${n} players, ${rows} rows: ${JSON.stringify([a, b])} touch`);
			});
		}
	}
});

test('the Storyteller sits at six o’clock: the first seat on their left, the rest clockwise, the last on their right', () => {
	const { places, tw } = bigRing(8, COLS, 67);
	const mid = (p: { x: number }) => p.x + tw / 2;
	assert.ok(mid(places[0]) < COLS / 2 && places[0].y > places[2].y, 'the first is low on the left');
	assert.ok(mid(places[7]) > COLS / 2 && places[7].y === places[0].y, 'the last is low on the right');
	assert.ok(mid(places[1]) < mid(places[0]), 'the second is further round to the left');
	assert.ok(places[3].y < places[1].y && mid(places[3]) < COLS / 2 && mid(places[4]) > COLS / 2, 'across the top, left then right');
});

test('a player sits at six o’clock in their own circle, those after them to the left', () => {
	for (const n of [5, 8, 15]) {
		for (let me = 0; me < n; me++) {
			const x = (i: number) => Math.sin(seatAngle(i, n, me)), y = (i: number) => -Math.cos(seatAngle(i, n, me));
			assert.ok(Math.abs(x(me)) < 1e-9 && Math.abs(y(me) - 1) < 1e-9, 'their own seat is at the foot');
			assert.ok(x((me + 1) % n) < 0, 'the next clockwise is on their left');
			assert.ok(x((me + n - 1) % n) > 0, 'the one before is on their right');
		}
		assert.ok(Math.sin(seatAngle(0, n)) < 0 && Math.sin(seatAngle(n - 1, n)) > 0, 'with no seat of their own, the gap is at the foot');
		assert.ok(Math.abs(seatAngle(0, n) - (Math.PI + Math.PI / n)) < 1e-9);
	}
});
