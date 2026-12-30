import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanLine, LINE_MAX, maySay, Pace, reads } from '../src/town/chat.ts';
import { readFileSync } from 'node:fs';
import { parseBlueprint } from '../src/town/blueprint.ts';
import { makeTown, type Walker } from '../src/town/map.ts';

const town = makeTown(parseBlueprint(readFileSync(new URL('../town/village.tbp', import.meta.url), 'utf8'))), who = (id: string, x: number, more: Partial<Walker> = {}): Walker => ({ id, x, y: 42, ...more });

test('a line to those near is read by whoever would hear it, and by nobody else', () => {
	const a = who('a', 25), b = who('b', 26), far = who('c', 45);
	assert.ok(reads(town, b, a, 'day', 'near'));
	assert.ok(!reads(town, far, a, 'day', 'near'));
	assert.ok(reads(town, a, a, 'day', 'near'), 'your own is always yours');
	const meeting = { ...a, with: 's' }, st = who('s', 45, { st: true, with: 'a' });
	assert.ok(reads(town, b, meeting, 'day', 'near'), 'whoever is beside you reads it, whomever it is meant for');
	assert.ok(!reads(town, st, meeting, 'day', 'near'), 'and the Storyteller only from near by');
});
test('a line to everyone goes to everyone, but not from a player at night', () => {
	const a = who('a', 25), far = who('c', 45), st = who('s', 45, { st: true });
	for (const phase of ['day', 'dusk', 'circle'] as const) assert.ok(reads(town, far, a, phase, 'all'));
	assert.ok(!reads(town, far, a, 'night', 'all') && !maySay(a, 'night', 'all'));
	assert.ok(reads(town, far, st, 'night', 'all'));
});
test('at night neighbours read nothing of each other', () => {
	assert.ok(!reads(town, who('b', 26), who('a', 25), 'night', 'near'));
});
test('what is typed is one line of a fair length, and not too often', () => {
	assert.equal(cleanLine('  a\n b\u202e\tc '), 'a b c');
	assert.equal(cleanLine('x'.repeat(900)).length, LINE_MAX);
	assert.equal(cleanLine({ a: 1 }), '');
	const p = new Pace();
	for (let i = 0; i < 6; i++) assert.ok(p.ok('a', i));
	assert.ok(!p.ok('a', 10) && p.ok('b', 10) && p.ok('a', 9000));
});
