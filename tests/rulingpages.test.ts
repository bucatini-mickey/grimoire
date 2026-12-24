/**
 * rulingpages.test.ts - the Storyteller's side of the ruling demos (tasks grim-059 and grim-060): the rulings kept on the device
 * (src/ui/rulingnotes.ts), the pages that show the demos and take a ruling (src/ui/demopages.ts), and the
 * quiet recording that keeps a demo out of the device's records (src/ui/recording.ts).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from '../src/term/pterm.ts';
import { drawButton, isButton, segWidth } from '../src/ui/ascii.ts';
import type { Row } from '../src/ui/ascii.ts';
import { RULING_DEMOS, rulingDemo } from '../src/ui/rulingdemos.ts';
import type { RulingDemo } from '../src/ui/rulingdemos.ts';
import { NOTE_MAX, allNotesText, clearNote, hasNote, keepNote, noteText, readNotes } from '../src/ui/rulingnotes.ts';
import type { RulingNote } from '../src/ui/rulingnotes.ts';
import { briefRows, demoBarRows, demoListRows, rulingRows } from '../src/ui/demopages.ts';
import { quietRecording } from '../src/ui/recording.ts';

const memory = (start: Record<string, string> = {}) => {
	const kept = new Map(Object.entries(start));
	return { kept, getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
};
const demo = (id: string): RulingDemo => rulingDemo(id)!;

// ---- the rulings kept ---------------------------------------------------------------------------------

test('a ruling is a verdict and some words, kept apart from any game and per demo', () => {
	const store = memory();
	assert.deepEqual(readNotes(store), {});
	keepNote(store, 'goon-turns', { verdict: 'change' }, 5);
	keepNote(store, 'goon-turns', { text: '  The Goon should be told.  ' }, 6);
	keepNote(store, 'madness', { verdict: 'right' }, 7);
	const all = readNotes(store);
	assert.deepEqual(all['goon-turns'], { verdict: 'change', text: 'The Goon should be told.', at: 6 });
	assert.deepEqual(all['madness'], { verdict: 'right', text: '', at: 7 });
	assert.ok(hasNote(all, 'goon-turns') && !hasNote(all, 'spy-recluse-day'));
	assert.deepEqual([...store.kept.keys()], ['grimoire.rulings'], 'one key, and not the game’s own');
	// a verdict taken back, and words taken away, leave nothing behind
	keepNote(store, 'madness', { verdict: null });
	assert.ok(!('madness' in readNotes(store)));
	clearNote(store, 'goon-turns');
	assert.deepEqual(readNotes(store), {});
});

test('what is kept is read with care: garbage gives none, long words are cut, an unknown verdict is dropped', () => {
	for (const bad of ['', 'nonsense', '[]', 'null', '7', '{"a":1}', '{"madness":"x"}']) assert.deepEqual(readNotes(memory({ 'grimoire.rulings': bad })), {}, bad);
	const odd = readNotes(memory({ 'grimoire.rulings': JSON.stringify({ a: { verdict: 'maybe', text: 'x'.repeat(NOTE_MAX + 50) }, b: { verdict: 'right' }, c: { verdict: 'nope', text: '' } }) }));
	assert.equal(odd.a.text.length, NOTE_MAX);
	assert.equal(odd.a.verdict, null);
	assert.equal(odd.b.verdict, 'right');
	assert.ok(!('c' in odd));
	// a store that refuses (a private window) does not break anything
	const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
	assert.deepEqual(readNotes(broken), {});
	assert.doesNotThrow(() => keepNote(broken, 'madness', { text: 'x' }));
	assert.equal(keepNote(memory(), 'madness', { text: 'y'.repeat(NOTE_MAX + 10) }).madness.text.length, NOTE_MAX);
});

test('a ruling is copied as a note that says which demo, the question, and the answer', () => {
	const d = demo('exorcist-pukka');
	const mine: RulingNote = { verdict: 'change', text: 'Test words.', at: 1 };
	const text = noteText(d, mine);
	assert.match(text, /^Grimoire ruling on a demo: The Exorcist chooses a Pukka \(Bad Moon Rising, address #demo=exorcist-pukka\)\./);
	assert.ok(text.includes(`The question: ${d.question}`));
	assert.ok(text.includes('My ruling: it should be changed.') && text.includes('In my words: Test words.'));
	assert.match(noteText(d, { verdict: 'right', text: '', at: 1 }), /the app has it right/);
	assert.match(noteText(d, undefined), /No ruling written yet/);
	// an open question's note carries its ways, so that "b" says which
	const asked = demo('mayor-vortox');
	const lettered = noteText(asked, { verdict: 'change', text: 'b', at: 1 });
	assert.ok(lettered.includes(`\na) ${asked.options![0]}\nb) ${asked.options![1]}\n`) && lettered.endsWith('In my words: b'));
	assert.ok(!text.includes('\na) '), 'a demo with no listed ways has none in its note');
	// all of them: only the demos with a ruling, in the list's order
	const notes = { madness: { verdict: 'unsure' as const, text: '', at: 1 }, 'spy-recluse-day': mine };
	const all = allNotesText(RULING_DEMOS, notes);
	assert.ok(all.indexOf('Spy and Recluse by day') < all.indexOf('Madness: executing for it'));
	assert.equal(all.split('Grimoire ruling on a demo').length - 1, 2);
	assert.equal(allNotesText(RULING_DEMOS, {}), '');
});

// ---- the pages ------------------------------------------------------------------------------------------------

/** Rows drawn into a grid as the app draws them (the buttons and cards, with their taps), to read and to tap. */
function drawn(rows: Row[], width = 48) {
	const g = new Grid();
	g.resize(width + 4, 700);
	let y = 0;
	for (const r of rows) {
		const c = { g, x: 2, y, w: width, ink: () => 4, hit: (rc: { x: number; y: number; w: number; h: number }, fn: (x: number, y: number) => void) => g.hit(rc, fn) };
		if (r.block) { r.block.draw(c); y += r.block.h; continue; }
		let x = 2;
		for (const sg of r.segs) {
			if (isButton(sg)) { drawButton(c, x, y, segWidth(sg), sg); x += segWidth(sg); } else { g.text(x, y, sg.t, 4); x += segWidth(sg); }
		}
		y += r.segs.some(isButton) ? 3 : 1;
	}
	const text = () => g.toText();
	/** Tap what is drawn where `label` is; false if nothing there takes a tap (or the words are not on the page). */
	const tap = (label: string): boolean => {
		const lines = text().split('\n');
		for (let row = 0; row < lines.length; row++) {
			const at = lines[row].indexOf(label);
			if (at < 0) continue;
			const fn = g.hitAt(at + 1, row);
			if (fn) { fn(); return true; }
		}
		return false;
	};
	return { text, tap };
}

test('the list shows every demo whole, taps open one, and one paste takes every ruling', () => {
	const opened: string[] = [];
	let copied = 0, back = 0;
	const notes = { madness: { verdict: 'right' as const, text: '', at: 1 } };
	const p = drawn(demoListRows(RULING_DEMOS, { notes, open: (id) => opened.push(id), back: () => back++, copyAll: () => copied++, copied: false }));
	for (const d of RULING_DEMOS) {
		assert.ok(p.text().includes(d.title), d.title);
		// (the line under the title is not cut short either)
		for (const word of d.about.split(' ').slice(-2)) assert.ok(p.text().includes(word.replace(/[.?]$/, '')), `${d.id}: ${word}`);
	}
	assert.ok(p.tap('The Goon turns'));
	assert.ok(p.tap('Madness: executing for it'));
	assert.deepEqual(opened, ['goon-turns', 'madness']);
	assert.ok(p.tap('Copy every ruling') && copied === 1);
	assert.ok(p.tap('Codex') && back === 1);
	// with nothing written there is nothing to copy, and no button for it
	assert.ok(!drawn(demoListRows(RULING_DEMOS, { notes: {}, open() {}, back() {}, copyAll: null, copied: false })).text().includes('Copy every ruling'));
});

test('the bar names the demo and gives four ways off: the brief, the ruling, a restart and the list', () => {
	const hits: string[] = [];
	const d = demo('mastermind-day');
	const bar = (written: boolean) => drawn(demoBarRows({ demo: d, number: 6, count: 8, written, brief: () => hits.push('brief'), ruling: () => hits.push('ruling'), restart: () => hits.push('restart'), list: () => hits.push('list') }));
	const p = bar(false);
	assert.match(p.text(), /Demo 6 of 8: The Mastermind’s extra day/);
	for (const label of ['Brief', 'Ruling', 'Restart', 'Demos']) assert.ok(p.tap(label), label);
	assert.deepEqual(hits, ['brief', 'ruling', 'restart', 'list']);
	assert.ok(!/Ruling \*/.test(p.text()) && /Ruling \*/.test(bar(true).text()), 'a mark once a ruling is written');
	// (the bar fits the narrowest page: no button is cut)
	assert.ok(p.text().split('\n').every((l) => l.length <= 52));
});

test('the brief says what to rule on, what to do, and what the app does now, for each demo', () => {
	for (const d of RULING_DEMOS) {
		let closed = 0, ruled = 0;
		const p = drawn(briefRows({ demo: d, close: () => closed++, ruling: () => ruled++ }));
		const text = p.text().replace(/\s+/g, ' ');
		assert.ok(text.includes('To rule on') && text.includes('Try this') && text.includes('What the app does now'), d.id);
		d.steps.forEach((step, i) => assert.ok(text.includes(`${i + 1}. ${step.split(' ').slice(0, 4).join(' ')}`), `${d.id}: step ${i + 1}`));
		assert.equal(text.includes('Ways it could go'), !!d.options, d.id);
		d.options?.forEach((o, i) => assert.ok(text.includes(`${'abcd'[i]}) ${o.split(' ').slice(0, 3).join(' ')}`), `${d.id}: way ${i + 1}`));
		assert.ok(p.tap('Begin') && p.tap('My ruling') && p.tap('Back to the demo'));
		assert.deepEqual([closed, ruled], [2, 1], d.id);
	}
});

test('the ruling page takes a verdict and words, and copies only what is written', () => {
	const d = demo('goon-turns');
	const asked: unknown[] = [];
	let copied = 0, shared = 0, cleared = 0;
	const page = (note: RulingNote | undefined, share: boolean) => drawn(rulingRows({
		demo: d, note, close() {}, brief() {}, copied: false,
		change: (c) => asked.push(c), clear: () => cleared++, copy: () => copied++, share: share ? () => shared++ : null
	}));
	// nothing written: the three verdicts, and Copy cannot be pressed
	const empty = page(undefined, true);
	assert.ok(empty.text().includes('Right as it is') && empty.text().includes('Change it') && empty.text().includes('Not sure'));
	assert.ok(!empty.tap('Copy for Claude') && !empty.tap('Share'), 'nothing to copy yet');
	assert.ok(!empty.text().includes('Clear'));
	assert.ok(empty.tap('Change it') && empty.tap('Right as it is') && empty.tap('Not sure'));
	assert.deepEqual(asked, [{ verdict: 'change' }, { verdict: 'right' }, { verdict: 'unsure' }]);
	// written: copy, share and clear work; the same verdict again takes it back
	asked.length = 0;
	const full = page({ verdict: 'change', text: 'Tell the Goon.', at: 1 }, true);
	assert.ok(full.text().includes('Tell the Goon.'));
	assert.ok(full.tap('Copy for Claude') && full.tap('Share') && full.tap('Clear'));
	assert.deepEqual([copied, shared, cleared], [1, 1, 1]);
	assert.ok(full.tap('Change it'));
	assert.deepEqual(asked, [{ verdict: null }]);
	// a laptop has no Share
	assert.ok(!page({ verdict: 'right', text: '', at: 1 }, false).text().includes('Share'));
	// the words of a ruling are asked for in a box of their own, whatever else is on the page
	assert.ok(empty.text().includes('Say how it should go'));
	assert.ok(!empty.text().includes('Ways it could go'));
	// an open question's ruling page lists its ways, and says to write the letter
	const open = drawn(rulingRows({ demo: demo('pit-hag-zombuul'), note: undefined, close() {}, brief() {}, copied: false, change() {}, clear() {}, copy() {}, share: null })).text().replace(/\s+/g, ' ');
	assert.ok(open.includes('Ways it could go') && open.includes('d) The change makes') && open.includes('For a change, write the letter below.'));
});

// ---- a demo is not a game of the device -------------------------------------------------------------------------

test('a demo’s recording writes nothing, and touches no storage or record that is open', async () => {
	const touched: string[] = [];
	const spy = { getItem: (k: string) => { touched.push('get ' + k); return null; }, setItem: (k: string) => touched.push('set ' + k), removeItem: (k: string) => touched.push('del ' + k) };
	(globalThis as { localStorage?: unknown }).localStorage = spy;
	try {
		const q = quietRecording();
		q.add('cmd', { x: 1 });
		q.cmd([{ type: 'begin' }], { ok: true, events: [] });
		q.sparsely('k', 'notebook', {});
		q.saved();
		q.setGroup('a');
		q.setName('b');
		q.setOn(true);
		await q.start();
		await q.close();
		await q.flush();
		assert.deepEqual(touched, []);
		assert.deepEqual(await q.list(), []);
		assert.equal(await q.file('x'), null);
		assert.equal(await q.all(), null);
		assert.equal(q.active, false);
		assert.equal(q.activeId, null);
		assert.equal(q.on, false);
	} finally {
		delete (globalThis as { localStorage?: unknown }).localStorage;
	}
});
