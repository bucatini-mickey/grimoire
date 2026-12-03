import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findCharacters, TIPS } from '../src/core/codex.ts';
import { STARTERS } from '../src/core/starters.ts';
import { WATCH } from '../src/core/watch.ts';
import { CATALOG } from '../src/core/index.ts';
import { TRAVELLERS } from '../src/core/scripts/travellers.ts';
import { EXPERIMENTAL } from '../src/core/scripts/experimental.ts';

const all = [...new Map([...CATALOG, ...EXPERIMENTAL, ...Object.values(TRAVELLERS).flat()].map((c) => [c.id, c])).values()];

test('every character has a gentle hint for the sheet and something to watch for, and no more besides', () => {
	for (const c of all) {
		assert.ok(STARTERS[c.id]?.length, 'starter: ' + c.id);
		assert.ok(WATCH[c.id]?.length >= 2, 'watch: ' + c.id);
	}
	for (const id of [...Object.keys(STARTERS), ...Object.keys(WATCH)]) assert.ok(all.some((c) => c.id === id), id + ' is not a character');
	// (the sheet's hints are not the codex's over again)
	for (const c of all) for (const line of STARTERS[c.id]) assert.ok(!TIPS[c.id]?.includes(line), c.id);
});

test('a search finds a type by its team alone, a kind of ability, and a name', () => {
	const found = (q: string) => findCharacters(all, q).map((c) => c.id);
	assert.deepEqual(found('minion').filter((id) => all.find((c) => c.id === id)!.team !== 'minion'), []);
	assert.ok(found('minion poisons').includes('poisoner'));
	assert.ok(!found('minion poisons').includes('sailor'));
	assert.ok(found('protects').includes('monk'));
	assert.ok(found('protects').includes('soldier'));
	assert.ok(found('learns').includes('empath'));
	assert.ok(found('kills').includes('imp'));
	assert.deepEqual(found('washer'), ['washerwoman']);
	assert.deepEqual(found(''), []);
	assert.deepEqual(found('zzzz'), []);
});
