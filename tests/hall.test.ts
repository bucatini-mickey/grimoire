import test from 'node:test';
import assert from 'node:assert/strict';
import { came, gone, lately, loadHall, said, saveHall, WORDS_KEPT, WORD_MAX } from '../src/net/hall.ts';

const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const HOUR = 3600_000;

test('the lobby keeps its code, its people and its words when the app is closed', () => {
	const s = box(), h = loadHall(s, () => 'ABCD');
	came(h, 'a', 'Ann', 1); said(h, 'Ann', 'hello'); saveHall(s, h);
	assert.deepEqual(loadHall(s, () => 'WXYZ'), h);
	s.setItem('grimoire.lobby', '{broken'); assert.equal(loadHall(s, () => 'WXYZ').code, 'WXYZ');
});
test('a name is one friend\'s, until they come back on another phone', () => {
	const h = loadHall(null, () => 'ABCD');
	came(h, 'a', 'Ann', 0);
	assert.equal(came(h, 'b', 'ann', HOUR), null);
	assert.equal(came(h, 'a', 'Anna', HOUR)?.name, 'Anna');
	assert.equal(came(h, 'b', 'Anna', 20 * HOUR)?.client, 'b');
	assert.equal(h.people.length, 1);
	assert.equal(came(h, 'c', '  ', 0), null);
});
test('only those here lately are brought into a new game', () => {
	const h = loadHall(null, () => 'ABCD');
	came(h, 'a', 'Ann', 0); came(h, 'b', 'Bo', 13 * HOUR);
	assert.deepEqual(lately(h, 14 * HOUR).map((p) => p.name), ['Bo']);
	gone(h, 'b'); assert.equal(h.people.length, 1);
});
test('words are cleaned, cut short, counted on and only the last are kept', () => {
	const h = loadHall(null, () => 'ABCD');
	assert.equal(said(h, 'Ann', ' \n\u202e '), null); assert.equal(said(h, 'Ann', { a: 1 }), null);
	assert.equal(said(h, 'Ann', 'a\n b')?.text, 'a b');
	assert.equal([...said(h, 'Ann', '😀'.repeat(500))!.text].length, WORD_MAX);
	for (let i = 0; i < 60; i++) said(h, 'Ann', 'x' + i);
	assert.equal(h.words.length, WORDS_KEPT); assert.equal(h.words.at(-1)!.n, 62);
});
