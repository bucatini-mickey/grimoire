import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tone } from '../src/term/ground.ts';
import { SKIES } from '../src/town/scene.ts';

test('every material has a floor of its own, the same each time, within its two colours', () => {
	for (const m of ['grass', 'soil', 'cobble', 'gravel', 'wood', 'teak', 'limestone', 'brick', 'water', 'ice', 'snow', 'wheat', 'tilled', 'carpet']) {
		const v = Array.from({ length: 2400 }, (_, i) => tone(m, i % 60 - 20, Math.floor(i / 60) - 10));
		assert.ok(v.every((k) => k > -0.7 && k <= 1), m); assert.ok(new Set(v).size >= 3, m);
		assert.equal(tone(m, 5, 9), tone(m, 5, 9));
	}
});

test('five sunsets and five sunrises, no two the same', () => {
	for (const s of [SKIES.dusk, SKIES.dawn]) { assert.equal(new Set(s.map(String)).size, 5); assert.ok(s.every((c) => c.length === 4)); }
});
