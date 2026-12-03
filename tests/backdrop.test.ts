import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GROUNDS, depthFor, glowTone } from '../src/ui/backdrop.ts';

const art = JSON.parse(readFileSync('art/portraits.json', 'utf8')) as { ink: Record<string, string>; figures: Record<string, string[]> };
const pic = (id: string) => art.figures[id].map((r) => [...r].map((ch) => art.ink[ch] ?? null));

test('the dark-clothed stand on a pale ground, the rest on a deep one', () => {
	for (const id of ['widow', 'cannibal', 'mezepheles', 'monk', 'mayor']) assert.equal(depthFor(pic(id)), 'pale', id);
	for (const id of ['washerwoman', 'librarian', 'virgin', 'saint', 'scarlet-woman']) assert.equal(depthFor(pic(id)), 'deep', id);
});

test('a ground is lightest behind the head and a pale one is paler than a deep one, side by side', () => {
	assert.equal(glowTone(8, 8, 9, 8, 10), 0);
	assert.equal(glowTone(0, 17, 9, 8, 10), 2);
	const sum = (c: number[]) => c[0] + c[1] + c[2];
	for (const { deep, pale } of Object.values(GROUNDS)) {
		for (const tones of [deep, pale]) assert.ok(sum(tones[0]) > sum(tones[1]) && sum(tones[1]) > sum(tones[2]));
		assert.ok(sum(pale[1]) > sum(deep[0]));
	}
});
