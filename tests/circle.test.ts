import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INNER as COLS, bigRing } from '../src/ui/ascii.ts';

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

test('the circle runs clockwise from the top', () => {
	const { places, tw } = bigRing(8, COLS, 67);
	const mid = (p: { x: number }) => p.x + tw / 2;
	assert.ok(places[0].y < places[2].y && mid(places[2]) > mid(places[0]), 'the third seat is to the right and lower');
	assert.ok(places[4].y > places[2].y, 'the fifth is at the foot');
	assert.ok(mid(places[6]) < mid(places[0]), 'the seventh is to the left');
});
