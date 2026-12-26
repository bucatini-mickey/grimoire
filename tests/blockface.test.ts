import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_NAMES, blockFace, CUTS } from '../src/town/blockface.ts';
import { cleanLook } from '../src/town/avatar.ts';
import { decodeStyle, NEUTRAL, PLAIN_STYLE, STYLE_NAMES } from '../src/avatar/rig.ts';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

test('every face stays inside its square, whatever the choices and however far the head turns', () => {
	const ends = [0, 8, 15];
	for (const W of [16, 12]) for (let brow = 0; brow < 6; brow++) for (let eye = 0; eye < 5; eye++) for (let glasses = 0; glasses < STYLE_NAMES.glasses.length; glasses++)
		for (const yaw of ends) for (const pitch of ends) for (const mouth of ends) {
			const bs = blockFace({ ...NEUTRAL, yaw, pitch, mouth, roll: yaw, browL: pitch, eyeR: mouth }, { ...PLAIN_STYLE, brow, eye, glasses }, W);
			assert.ok(bs.length >= 3);
			for (const b of bs) assert.ok(b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= W && b.y + b.h <= 16, JSON.stringify(b));
		}
});

test('a smile, a frown, a word, a blink, a raised brow and a look aside each show', () => {
	for (const W of [16, 12]) {
		const f = (o: object) => blockFace({ ...NEUTRAL, ...o }, { ...PLAIN_STYLE }, W), all = [f({}), f({ smile: 15 }), f({ smile: 0 }), f({ mouth: 12 }), f({ eyeL: 0, eyeR: 0 }), f({ browL: 14, browR: 14 }), f({ gazeX: 15 })];
		all.forEach((a, i) => all.forEach((b, j) => { if (i < j) assert.ok(!same(a, b), `${W}: ${i} and ${j}`); }));
	}
});

test('every choice on My face is drawn its own way, and named', () => {
	for (const p of ['brow', 'eye', 'nose', 'glasses'] as const) {
		const n = STYLE_NAMES[p].length, seen = new Set(Array.from({ length: n }, (_, i) => JSON.stringify(blockFace(NEUTRAL, { ...PLAIN_STYLE, [p]: i }))));
		assert.equal(seen.size, n, p);
		if (BLOCK_NAMES[p]) assert.equal(BLOCK_NAMES[p]!.length, n, p);
	}
});

test('the filling chosen is kept and sent; a made-up one is the first', () => {
	const l = { figure: 1, face: 1 };
	CUTS.forEach((_, i) => assert.equal(cleanLook({ ...l, cut: i }).cut ?? 0, i));
	for (const bad of [9, -1, 1.5, '2', null]) assert.equal(cleanLook({ ...l, cut: bad }).cut, undefined);
	assert.ok(decodeStyle(undefined));
});
