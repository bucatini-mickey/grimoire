import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tone } from '../src/term/ground.ts';
import { Grid } from '../src/term/pterm.ts';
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

test('a place\'s name lies over what stands there, and leaves it standing', () => {
	const g = new Grid(); g.resize(8, 3); g.clear(); g.setWide(2, 1, '#', 4, 0); g.lift(2, 1, 'stone');
	g.letter(2, 1, 'K'); g.letter(3, 1, 'e');
	assert.equal(g.get(2, 1)!.up, 'stone'); assert.equal(g.get(2, 1)!.over, 'K'); assert.equal(g.get(3, 1)!.over, 'e');
	g.clear(); assert.equal(g.get(2, 1)!.over, undefined);
});
