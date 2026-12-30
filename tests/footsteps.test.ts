/** What a footstep sounds like on each ground (src/town/sounds.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUNDS, TREADS, groundOf, madeStep } from '../src/town/sounds.ts';
import { MATS } from '../src/town/look.ts';

const loud = (t: Float32Array | number[]) => Array.from(t).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** How bright it is: the more it crosses nothing, the higher it sounds. */
const bright = (t: Float32Array | number[]) => { let d = 0, e = 0; for (let i = 1; i < t.length; i++) { d += (t[i] - t[i - 1]) ** 2; e += t[i] ** 2; } return d / e; };

test('every material has its ground, and a bridge or a rug its own', () => {
	for (const m of Object.keys(MATS)) assert.ok(GROUNDS.includes(groundOf(m)), m);
	assert.equal(groundOf('grass'), 'grass'); assert.equal(groundOf('teak'), 'wood'); assert.equal(groundOf('cobble'), 'stone'); assert.equal(groundOf('snow'), 'soft');
	assert.equal(groundOf('water', ['plank bridge']), 'wood'); assert.equal(groundOf('wood', ['rug']), 'soft');
});

test('no two footfalls on a ground are the same, and none is loud', () => {
	for (const id of ['earth', 'boots']) for (const on of GROUNDS) {
		const all = Array.from({ length: TREADS }, (_, n) => madeStep(id, on, n)![0]);
		for (const t of all) { const l = loud(t); assert.ok(l > 0.02 && l < 0.35 && Array.from(t).every(Number.isFinite), `${id} ${on} ${l}`); }
		assert.equal(new Set(all.map((t) => Array.from(t).slice(0, 2000).join())).size, TREADS, on);
	}
});

test('the grounds can be told apart', () => {
	const b = Object.fromEntries(GROUNDS.map((g) => [g, bright(madeStep('earth', g, 0)![0])]));
	assert.ok(b.grass > b.earth && b.stone > b.wood && b.stone > b.soft && b.grass > b.soft, JSON.stringify(b));
	assert.equal(madeStep('none', 'grass', 0), null);
});
