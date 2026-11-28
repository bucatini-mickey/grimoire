import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, choiceRows, enlarge, navRow, paginate, paneled, row, rubric, titleLines, txt } from '../src/ui/ascii.ts';
import type { Row } from '../src/ui/ascii.ts';

const height = (r: Row) => (r.block ? r.block.h : r.segs.some((s) => 'act' in s) ? 3 : 1);
/** Which page each line falls on, as the book lays a screen `high` lines tall (see pagesFor). */
function pageOf(rows: Row[], high: number): number[] {
	const total = rows.reduce((k, r) => k + height(r), 0);
	const pages = paginate(rows, total <= high - 1 ? high - 1 : high - 6);
	const of: number[] = [];
	pages.forEach((p, k) => { for (let i = p.from; i < p.to; i++) of[i] = k; });
	return of;
}
const leaf = () => paneled([
	navRow('Play', () => {}), rubric('For the Storyteller'),
	...choiceRows('I. The Grimoire', 'One phone, in person.', () => {}), blank(),
	...choiceRows('II. Phones at the table', 'In person.', () => {}), blank(),
	...choiceRows('III. The village', 'Online.', () => {})
]);
const long = () => paneled([navRow('Back', () => {}), ...['Fabled', 'The red herring', 'Nominations', 'Today'].flatMap((t) => [rubric(t), ...Array.from({ length: 14 }, () => row(txt('words')))])]);
const lettered = (rows: Row[], from: Row[]) => rows.filter((r, i) => r.larger && r.block !== from[i].block).length;

test('lettering a title never adds a page or moves a line to a later one, on any height of screen', () => {
	for (const screen of [leaf(), long()]) {
		for (let high = 24; high <= 120; high++) {
			const shown = enlarge(screen, high);
			assert.equal(shown.length, screen.length);
			const before = pageOf(screen, high), after = pageOf(shown, high);
			before.forEach((page, i) => assert.ok(after[i] <= page, `height ${high}, line ${i}: page ${page} became ${after[i]}`));
		}
	}
});

test('titles are lettered where there is room and left as they were where there is none', () => {
	const screen = leaf();
	assert.equal(lettered(enlarge(screen, 120), screen), 4, 'a tall screen letters the heading and all three choices');
	assert.equal(lettered(enlarge(screen, 22), screen), 0);
	const some = lettered(enlarge(screen, 40), screen);
	assert.ok(some >= 1 && some < 4, `a short screen letters only some (${some})`);
});

test('the textura letters the titles the book uses, within the width of the page', () => {
	for (const t of ['For the Storyteller', 'For the players', 'Phones at the table', 'Players - 12', 'The Demon’s bluffs 0/3', 'Exile Ada?', 'Seat 3, Bram']) {
		const lines = titleLines(t, 46);
		assert.ok(lines, t);
		assert.ok(lines.every((l) => l.w <= 46), t);
	}
	assert.equal(titleLines('Antidisestablishmentarianism', 46), null);
});
