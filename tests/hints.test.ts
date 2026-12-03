import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIPS } from '../src/core/codex.ts';
import { CATALOG } from '../src/core/index.ts';
import { TRAVELLERS } from '../src/core/scripts/travellers.ts';
import { EXPERIMENTAL } from '../src/core/scripts/experimental.ts';

test('every character a player can be has hints, and every hint belongs to a character', () => {
	const all = [...CATALOG, ...EXPERIMENTAL, ...Object.values(TRAVELLERS).flat()];
	for (const c of all) assert.ok(TIPS[c.id]?.length >= 2, c.id);
	for (const id of Object.keys(TIPS)) assert.ok(all.some((c) => c.id === id), id + ' is not a character');
});
