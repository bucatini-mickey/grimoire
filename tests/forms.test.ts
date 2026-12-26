import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLook } from '../src/town/avatar.ts';
import { DYE, DYES, FORMS, FORM_NAME, frameOf, gaitOf, HATS, HAT_NAME, paceFor } from '../src/town/forms.ts';

test('a square walked is one pace of four frames, ending with the feet together', () => {
	assert.deepEqual([0, 0.25, 0.5, 0.75, 1].map(frameOf), [0, 1, 2, 3, 0]);
	for (const at of [3, 7, -2, 40]) assert.equal(frameOf(at), 0);
	for (const at of [-0.25, -3.6, 12.3]) assert.ok(frameOf(at) >= 0 && frameOf(at) < 4);
});

test('every figure has a name, and the one picked is kept and sent; a made-up one is the first', () => {
	const l = { figure: 1, face: 1 };
	for (const f of FORMS) { assert.ok(FORM_NAME[f]); assert.equal(cleanLook({ ...l, form: f }).form ?? FORMS[0], f); }
	assert.equal(cleanLook({ ...l, form: 'walker' }).form, 'doublet');
	for (const form of ['dragon', 'toString', 3, null, undefined]) assert.equal(cleanLook({ ...l, form }).form, undefined);
});

test('they face the way they go, on the stairs too, and end facing the way of their last step', () => {
	const walk = (steps: [number, number][]) => { let x = 0, y = 0, t = 1000, g = gaitOf(undefined, 0, 0, 0).gait; const ways = steps.map(([dx, dy]) => { x += dx; y += dy; t += 80; g = gaitOf(g, x, y, t).gait; return g.way; }); return [...ways, gaitOf(g, x, y, t + 1000).gait.way]; };
	assert.deepEqual(walk([[0, -1]]), ['up', 'up']);
	assert.deepEqual(walk([[0, 1], [0, 1]]), ['down', 'down', 'down']);
	assert.deepEqual(walk([[1, 0], [-1, 0]]), ['right', 'left', 'left']);
	assert.deepEqual(walk([[1, 0], [0, 1], [1, 0], [0, 1]]), ['right', 'right', 'right', 'right', 'down']);
	assert.deepEqual(walk([[1, 0], [0, -1], [0, -1]]), ['right', 'right', 'up', 'up']);
});

test('someone drawn a whole square at a time still takes steps, and stands when they stop', () => {
	// (as your own figure is: 80 ms a square, never seen between two)
	let g = gaitOf(undefined, 5, 5, 0).gait;
	const frames: number[] = [];
	for (let t = 1000, x = 5; t < 1800; t += 40) { if ((t - 1000) % 80 === 0) x++; const r = gaitOf(g, x, 5, t); g = r.gait; frames.push(r.frame); }
	assert.ok(frames.includes(1) && frames.includes(3), 'one foot, then the other: ' + frames.join(''));
	assert.ok(frames.every((f) => f > 0));
	assert.equal(gaitOf(g, g.x, 5, 2200).frame, 0);
	assert.equal(gaitOf(g, g.x - 1, 5, 2300).gait.way, 'left');
});
test('others, heard of a few times a second, do not stop between one word and the next', () => {
	let g = gaitOf(undefined, 0, 0, 0).gait;
	for (let t = 1000; t < 2500; t += 50) { const r = gaitOf(g, Math.floor((t - 850) / 150), 0, t); g = r.gait; assert.ok(r.frame > 0, String(t)); }
});

test('one square is one step: a foot out, then together, then still; the next is the other foot', () => {
	let g = gaitOf(undefined, 0, 0, 0).gait;
	const seen = (x: number, t0: number) => { const out: number[] = []; for (let t = t0; t < t0 + 600; t += 20) { const r = gaitOf(g, x, 0, t); g = r.gait; if (out.at(-1) !== r.frame) out.push(r.frame); } return out; };
	assert.deepEqual(seen(1, 1000), [1, 2, 0]);
	assert.deepEqual(seen(2, 2000), [3, 2, 0]);
});

test('a short way is strolled and a long one hurried', () => {
	assert.equal(paceFor(1), paceFor(5));
	assert.ok(paceFor(5) >= 170 && paceFor(12) < paceFor(5) && paceFor(40) < paceFor(12) && paceFor(400) >= 90);
});

test('every hat has a name and is kept and sent; a made-up one is none', () => {
	const l = { figure: 1, face: 1 };
	for (const h of HATS) { assert.ok(HAT_NAME[h]); assert.equal(cleanLook({ ...l, hat: h }).hat ?? 'none', h); }
	for (const d of DYES) { assert.ok(DYE[d].name); assert.equal(cleanLook({ ...l, dye: d }).dye ?? 'own', d); }
	assert.equal(cleanLook({ ...l, dye: 'puce' }).dye, undefined);
	for (const hat of ['fez', 2, null]) assert.equal(cleanLook({ ...l, hat }).hat, undefined);
});
