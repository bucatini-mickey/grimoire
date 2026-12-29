import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ANCHORS, bestFace, EXPRESSIONS, EXPRESSIVE, faceBase, FIND, pointsOn, poseOf, READ, roiOfFace, roiOfPoints } from '../src/avatar/facerun.ts';
import type { Pt3 } from '../src/avatar/facerun.ts';

const near = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('the tables are the size the models want', () => {
	assert.equal(ANCHORS.length, 896);
	near(ANCHORS[0].x, 1 / 32); near(ANCHORS[895].y, 15 / 16);
	assert.equal(EXPRESSIVE.length, 146);
	assert.ok(EXPRESSIVE.every((v, i) => !i || v > EXPRESSIVE[i - 1]) && EXPRESSIVE.at(-1) === 477);
	assert.equal(new Set(EXPRESSIONS).size, 52);
});

test('the surest face is found where its place says, and none where nothing is sure', () => {
	const boxes = new Float32Array(896 * 16), scores = new Float32Array(896).fill(-9);
	assert.equal(bestFace(boxes, scores), null);
	scores[300] = 3; scores[10] = 1;
	boxes.set([12.8, 0, 64, 64, -12.8, 0, 12.8, 0], 300 * 16);
	const f = bestFace(boxes, scores)!;
	near(f.x + f.w / 2, ANCHORS[300].x + 0.1); near(f.w, 0.5); near(f.eyes[1].x - f.eyes[0].x, 0.2);
	assert.equal(FIND, 128);
	near(roiOfFace(f).side, 0.75); near(roiOfFace(f).turn, 0);
});

test('a point read in a leaning square goes back to its place in the picture', () => {
	const r = { cx: 300, cy: 200, side: 128, turn: Math.PI / 2 };
	const [mid, right] = pointsOn([READ / 2, READ / 2, 4, READ, READ / 2, 0], r);
	near(mid.x, 300); near(mid.y, 200); near(mid.z, 2);
	near(right.x, 300); near(right.y, 264);
});

/** A head of points (only those the pose and the square use matter), turned about its middle. */
function head(yaw: number, pitch: number, roll: number): Pt3[] {
	const p: Pt3[] = Array.from({ length: 478 }, () => ({ x: 0, y: 0, z: 0 }));
	Object.assign(p, { 33: { x: -30, y: -20, z: 0 }, 263: { x: 30, y: -20, z: 0 }, 234: { x: -50, y: 0, z: 20 }, 454: { x: 50, y: 0, z: 20 }, 10: { x: 0, y: -70, z: 0 }, 152: { x: 0, y: 70, z: 0 } });
	const R = Math.PI / 180, turn = (q: Pt3, a: 'x' | 'y' | 'z', b: 'x' | 'y' | 'z', t: number) => { const u = q[a], v = q[b]; return { ...q, [a]: u * Math.cos(t) - v * Math.sin(t), [b]: u * Math.sin(t) + v * Math.cos(t) }; };
	return p.map((q) => { q = turn(q, 'y', 'z', pitch * R); q = turn(q, 'x', 'z', yaw * R); q = turn(q, 'x', 'y', roll * R); return { x: q.x + 320, y: q.y + 240, z: q.z }; });
}
test('which way the head points is read from its points, each way by itself', () => {
	const flat = poseOf(head(0, 0, 0));
	for (const v of Object.values(flat)) near(v, 0);
	// (their left cheek, on the right of the camera's picture, going back is a turn to the drawing's left; the chin coming forward is a tip up)
	near(poseOf(head(25, 0, 0)).yaw, -25, 0.01);
	near(poseOf(head(0, -20, 0)).pitch, 20, 0.01);
	const lean = poseOf(head(0, 0, 15));
	near(lean.roll, -15, 0.01); near(lean.yaw, 0, 0.01);
	near(roiOfPoints(head(0, 0, 15)).turn, 15 * Math.PI / 180, 1e-6);
	near(roiOfPoints(head(0, 0, 15)).side, 210, 1);
});

test('the models are beside the game, whatever page it was opened from', () => {
	assert.equal(faceBase('https://x.example/grimoire/index.html?a=1'), 'https://x.example/grimoire/face/');
	assert.match(faceBase('file:///home/me/grimoire.html'), /^https:.*\/grimoire\/face\/$/);
	const there = readdirSync(new URL('../tools/face', import.meta.url));
	for (const f of ['find', 'points', 'expression', 'person']) {
		assert.ok(there.includes(f + '.tflite'));
		assert.equal(readFileSync(new URL(`../tools/face/${f}.tflite`, import.meta.url)).toString('latin1', 4, 8), 'TFL3');
	}
});
