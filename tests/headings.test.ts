import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choiceGap, choiceRows, enlarge, headingGap, navRow, paginate, paneled, row, rubric, txt } from '../src/ui/ascii.ts';
import { headingForm, mainRubric, titleForm } from '../src/ui/ascii.ts';
import { Grid } from '../src/term/pterm.ts';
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
	navRow('Play', () => {}), rubric('For the Storyteller'), headingGap(),
	...choiceRows('I. The Grimoire', 'One phone, in person.', () => {}), choiceGap(),
	...choiceRows('II. Phones at the table', 'In person.', () => {}), choiceGap(),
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

test('the spaces between choices open only once the titles are lettered and there is room still', () => {
	const screen = leaf();
	const opened = (rows: Row[]) => rows.filter((r) => r.spare && r.block === r.spare).length;
	assert.equal(opened(enlarge(screen, 120)), 3, 'a tall screen opens the space under the heading and both between the choices');
	for (let high = 24; high <= 120; high++) {
		const shown = enlarge(screen, high);
		if (opened(shown)) assert.equal(lettered(shown, screen), 4, `height ${high}`);
	}
});

test('a page’s own heading is small: a capital in the textura and the rest bold beside it, nothing double size', () => {
	const drawn = (r: Row) => {
		const g = new Grid();
		g.resize(60, 12);
		r.larger!.draw({ g, x: 0, y: 0, w: 52, ink: () => 4, hit: () => {} });
		return g;
	};
	const [main] = paneled([mainRubric('For the Storyteller'), row(txt('words'))]);
	const [other] = paneled([rubric('For the Storyteller'), row(txt('words'))]);
	const g = drawn(main);
	assert.equal(g.cells.filter((c) => c.big).length, 0);
	assert.match(g.toText().split('\n')[3], /or the Storyteller/);
	assert.ok(main.larger!.h < other.larger!.h, 'shorter than the headings under it');
	assert.equal(titleForm('A title far too long ever to be set on a single line of this leaf at all'), undefined);
});

test('a menu’s entry is named double size where the page has room', () => {
	const [entry] = choiceRows('II. Phones at the table', 'In person.', () => {});
	const g = new Grid();
	g.resize(52, entry.larger!.h);
	entry.larger!.draw({ g, x: 0, y: 0, w: 48, ink: () => 4, hit: () => {} });
	assert.equal(g.cells.filter((c) => c.big).map((c) => c.ch).join('').replace(/ /g, ''), 'honesatthetable');
});

test('a page’s own heading with no room for its capital takes a short one where that will go', () => {
	const screen = paneled([navRow('Play', () => {}), mainRubric('For the Storyteller'), headingGap(),
		...choiceRows('I. The Grimoire', 'One phone, in person.', () => {}), choiceGap(),
		...choiceRows('II. Phones at the table', 'In person.', () => {}), choiceGap(),
		...choiceRows('III. The village', 'Online.', () => {})]);
	const head = screen.findIndex((r) => r.main || r.compact);
	let compact = 0;
	for (let high = 24; high <= 120; high++) {
		const shown = enlarge(screen, high);
		if (shown[head].block === screen[head].compact) compact++;
		const before = pageOf(screen, high), after = pageOf(shown, high);
		before.forEach((page, i) => assert.ok(after[i] <= page, `height ${high}, line ${i}`));
	}
	assert.ok(compact > 0, 'some height of screen takes the short form');
});

test('the titles the book uses can all be illuminated; one that will not go is left plain', () => {
	for (const t of ['For the Storyteller', 'For the players', 'The characters', 'Players - 12', 'The Demon\u2019s bluffs 0/3', 'Exile Ada?', 'Seat 3, Bram']) assert.ok(headingForm(t, 2), t);
	assert.equal(headingForm('7 players', 2), undefined, 'no capital to paint');
	assert.equal(headingForm('A' + 'ntidisestablishmentarianism'.repeat(3), 2), undefined);
});
