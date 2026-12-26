import { test } from 'node:test';
import assert from 'node:assert/strict';
import { btn, buttonBlock, buttonRows, entryRow, field, listRow, navRow, row, tabStrip, tickGrid } from '../src/ui/ascii.ts';
import { paragraph, readable } from '../src/ui/page.ts';

const act = () => {};
(globalThis as { innerWidth?: number }).innerWidth ??= 390;

test('every kind of row says what it is, so a page of real controls leaves nothing to the painter', () => {
	const rows = [listRow('Night 1', 'rubric', [btn('Undo', act)]), tabStrip([{ label: 'Log', on: true, act }]), navRow('Back', act), entryRow('x', 'A', 'b', act),
		field('f', 'Name', '', act), buttonBlock([btn('One', act)]), ...tickGrid([{ label: 'a', on: true, act }], 1), ...buttonRows([btn('One', act)]), row('words')];
	assert.ok(readable(rows));
	assert.deepEqual(rows.map((r) => r.plain?.k), ['list', 'tabs', 'nav', 'entry', 'field', 'buttons', 'ticks', 'buttons', undefined]);
});

test('a run of buttons over several lines, and words over several, are each given once', () => {
	const many = Array.from({ length: 12 }, (_, i) => btn('Button ' + i, act));
	const rows = buttonRows(many);
	assert.ok(rows.length > 1);
	assert.equal(rows[0].plain?.k === 'buttons' && rows[0].plain.buttons.length, 12);
	assert.ok(rows.slice(1).every((r) => r.plain?.k === 'none'));
	const said = paragraph([row('one'), row('two')], 'one two');
	assert.deepEqual(said.map((r) => r.plain?.k), ['para', 'none']);
});
