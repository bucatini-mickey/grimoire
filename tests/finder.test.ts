import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';

const best = (n: number, t: G.Table) => G.findScripts(n, t)[0].entry;
test('five who have never played are given a small, gentle script', () => {
	for (const n of [5, 6]) assert.equal(best(n, 'new').id, 'lib:no-greater-joy');
	for (const f of G.findScripts(5, 'new').slice(0, 3)) assert.ok(f.asks < 1.5, f.entry.name);
});
test('a fuller table of newcomers starts where everyone starts', () => {
	for (let n = 7; n <= 15; n++) assert.equal(best(n, 'new').id, 'trouble-brewing');
	assert.ok(G.findScripts(9, 'some').slice(0, 3).some((f) => ['bad-moon-rising', 'sects-and-violets'].includes(f.entry.id)), 'then the other two boxes');
});
test('nobody is offered a script too small for them, and more practice never means an easier one', () => {
	for (let n = 5; n <= 15; n++) {
		let last = -1;
		for (const t of G.TABLE_ORDER) {
			const all = G.findScripts(n, t);
			assert.ok(all.length >= 5);
			assert.ok(n <= 6 || all.every((f) => f.entry.size === 'full'));
			assert.ok(all[0].asks >= last - 0.01, `${n} ${t}`);
			assert.ok(all[0].why.length > 0, all[0].entry.name);
			last = all[0].asks;
		}
	}
});
test('the next time is a step on, and never the same script', () => {
	for (const t of ['new', 'mixed', 'some'] as const) {
		const now = best(5, t), then = G.nextAfter(5, t, now.id)!;
		assert.notEqual(then.entry.id, now.id);
	}
	assert.equal(G.nextAfter(5, 'old', 'x'), null);
	assert.equal(G.dealtTo(5), '3 Townsfolk, 1 Minion and 1 Demon');
});
