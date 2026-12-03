import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUNDS, glowTone, groundOf } from '../src/ui/backdrop.ts';

test('a ground is pale, and lightest behind the head', () => {
	assert.equal(glowTone(8, 8, 9, 8, 10), 0);
	assert.equal(glowTone(0, 17, 9, 8, 10), 2);
	const lum = ([r, g, b]: number[]) => 0.299 * r + 0.587 * g + 0.114 * b;
	for (const tones of Object.values(GROUNDS)) {
		assert.ok(lum(tones[0]) > lum(tones[1]) && lum(tones[1]) > lum(tones[2]));
		// (well clear of black, so that dark clothes are seen against it)
		assert.ok(lum(tones[1]) > 120);
	}
});

test('each team has its own ground', () => {
	const teams = ['townsfolk', 'outsider', 'minion', 'demon', 'traveller'];
	assert.equal(new Set(teams.map((t) => GROUNDS[groundOf(t)].join())).size, teams.length);
	assert.equal(groundOf(undefined), 'other');
});
