// The pages put in a player's hands are leaves of the book with real buttons: nothing in them is left to the painter,
// and every one has its way on at the foot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { btn } from '../src/ui/ascii.ts';
import type { Row } from '../src/ui/ascii.ts';
import { readable } from '../src/ui/page.ts';
import { characterRows, handBackRows, handConfirmRows, handOverRows, recallIndexRows, shownRows, wakeRows } from '../src/ui/wakepages.ts';
import type { Page, PageHandlers } from '../src/ui/wakepages.ts';
import type { Wake } from '../src/net/views.ts';

const no = () => {};
const wake = {
	id: 'w', seat: 0, role: 'fortune-teller', sections: [{ title: 'You are', lines: ['the Fortune Teller'], style: 'big' }, { title: 'Your ability', lines: ['Chooses two.'], style: 'text' }],
	pick: { prompt: 'Choose 2 players', count: 2, allowed: [0, 1, 2] }, info: [{ title: 'You learn', lines: ['Yes'], style: 'big' }], twin: [{ title: 'Your twin', lines: ['Wat'], style: 'big' }],
	grimoire: { lines: [{ name: 'Maud', character: 'Spy', evil: true, flags: ['P'], notes: ['thinks: Mayor'] }], bluffs: ['Monk'] }
} as unknown as Wake;
const h = (more: Partial<PageHandlers> = {}): PageHandlers => ({ go: no, toggle: no, confirm: no, finish: no, ending: 'hand-back', name: (id) => 'Player ' + id, deadAtDusk: () => false, trail: { back: no, made: false }, ...more });
const feet = (rows: Row[]) => rows.flatMap((r) => (r.plain?.k === 'feet' ? [r.plain] : []));

test('every page of a wake is one of real controls, with one set of ways off it', () => {
	for (const ending of ['hand-back', 'own-phone'] as const) for (const page of ['who', 'pick', 'info', 'twin', 'grimoire', 'done'] as Page[]) {
		const rows = wakeRows(wake, page, [], h({ ending })), f = feet(rows);
		assert.ok(readable(rows), page);
		assert.equal(f.length, 1, page);
		assert.ok(f[0].on.length === 1 && f[0].back.length === 1, page);
	}
	assert.equal(feet(wakeRows(wake, 'pick', [1], h()))[0].on[0].disabled, true);
	assert.equal(feet(wakeRows(wake, 'pick', [1, 2], h()))[0].on[0].disabled, false);
});

test('so are the pages that hand the phone over and ask for it back, however long the name', () => {
	for (const who of ['Al', 'Bartholomew-Fitzgerald', '\u5f20\u4f1f']) for (const rows of [
		handOverRows(who, no, { cancel: no }), handConfirmRows(who, no, no), handBackRows(no, no), handBackRows(no),
		recallIndexRows(who, 'imp', [{ label: 'Who I am', night: null, open: no }], no), characterRows(null, btn('Hide', no)),
		shownRows({ id: 'imp', name: 'Imp', ability: 'Kills.' }, 'You are', btn('Done', no))
	]) {
		assert.ok(readable(rows));
		assert.equal(feet(rows).length, 1);
		assert.equal(feet(rows)[0].on.length, 1);
	}
});
