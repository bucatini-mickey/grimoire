/**
 * The art files hold together: every ink is keyed by one character, and every pixel has its ink. (A key
 * written wrongly shows as holes in a picture, which nothing else would notice.)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const file of ['portraits.json', 'margins.json', 'ornaments.json']) {
	test(`art/${file}: every pixel has its ink`, () => {
		const { ink, figures } = JSON.parse(readFileSync(new URL(`../art/${file}`, import.meta.url), 'utf8')) as { ink: Record<string, string>; figures: Record<string, string[]> };
		assert.deepEqual(Object.keys(ink).filter((k) => [...k].length !== 1), []);
		for (const [name, rows] of Object.entries(figures))
			assert.deepEqual([...new Set(rows.join(''))].filter((c) => c !== '.' && !ink[c]), [], name);
	});
}
