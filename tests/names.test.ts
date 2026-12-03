import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forgetName, keepName, keepTable, otherNames, readNames } from '../src/ui/names.ts';

const memory = (start: Record<string, string> = {}) => {
	const kept = new Map(Object.entries(start));
	return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
};

test('the last table is kept in its order, and everyone who has sat is remembered, the latest first', () => {
	const s = memory();
	keepTable(s, ['Ann', 'Ben', 'Cat']);
	keepTable(s, ['Dee', 'ann']);
	assert.deepEqual(readNames(s).table, ['Dee', 'ann']);
	assert.deepEqual(readNames(s).known, ['Dee', 'ann', 'Ben', 'Cat']);
	assert.deepEqual(otherNames(s, ['Dee', 'Ann']), ['Ben', 'Cat']);
});

test('a name is remembered once, can be forgotten, and a spoiled store reads as empty', () => {
	const s = memory();
	keepTable(s, ['Ann', 'Ben']);
	keepName(s, '  Eve  ');
	keepName(s, 'eve');
	assert.deepEqual(readNames(s).known, ['eve', 'Ann', 'Ben']);
	assert.deepEqual(readNames(s).table, ['Ann', 'Ben'], 'someone joining by phone does not change the table');
	forgetName(s, 'ANN');
	assert.deepEqual(readNames(s), { table: ['Ben'], known: ['eve', 'Ben'] });
	assert.deepEqual(readNames(memory({ 'grimoire.names': '{oh' })), { table: [], known: [] });
});
