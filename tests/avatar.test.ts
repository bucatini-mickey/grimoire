import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onCamera, FACES, FIGURES, cleanLook, defaultLook } from '../src/town/avatar.ts';

test('a choice from a phone is always one that can be drawn', () => {
	assert.deepEqual(cleanLook({ figure: 2, face: 3 }), { figure: 2, face: 3 });
	assert.deepEqual(cleanLook({ figure: 9999, face: -1 }), { figure: 0, face: 0 });
	assert.deepEqual(cleanLook({ figure: '1', face: 1.5 }), { figure: 0, face: 0 });
	assert.deepEqual(cleanLook(null), { figure: 0, face: 0 });
});

test('there are at most 30 of each, each one glyph, none listed twice', () => {
	for (const list of [FIGURES, FACES]) {
		assert.ok(list.length > 0 && list.length <= 30);
		assert.equal(new Set(list).size, list.length);
		for (const g of list) assert.ok(g.trim().length > 0 && !/\s/.test(g), 'no gaps: ' + g);
	}
});

test('someone who has not chosen has a figure and a face of their own, however many play', () => {
	for (const k of [0, 1, 14, 100, -1]) {
		const l = defaultLook(k);
		assert.ok(l.figure >= 0 && l.figure < FIGURES.length);
		assert.ok(l.face >= 0 && l.face < FACES.length);
	}
	assert.notEqual(FIGURES[defaultLook(0).figure], FIGURES[defaultLook(1).figure]);
});

test('the hat on camera is the one on the map until it is chosen apart, and may be none', () => {
	const l = cleanLook({ figure: 1, face: 1, hat: 'crown', dye: 'red' });
	assert.deepEqual(onCamera(l), { hat: 'crown', dye: 'red' });
	assert.deepEqual(onCamera(cleanLook({ ...l, camHat: 'none' })), { hat: 'none', dye: 'red' });
	assert.deepEqual(onCamera(cleanLook({ ...l, camHat: 'brim', camDye: 'own' })), { hat: 'brim', dye: 'own' });
	assert.equal(cleanLook({ ...l, camHat: 'brim' }).hat, 'crown');
	assert.equal(cleanLook({ ...l, camHat: '<b>' as never }).camHat, undefined);
	assert.deepEqual(onCamera(undefined), { hat: 'none', dye: 'own' });
});
