import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grid } from '../src/term/pterm.ts';
import { blank, btn, pagesFor, paginate } from '../src/ui/ascii.ts';
import type { Row } from '../src/ui/ascii.ts';
import { WITH_STORYTELLER, beside, voiceHead, voiceKey, voiceWords } from '../src/ui/cardvoice.ts';
import type { CardVoice } from '../src/ui/cardvoice.ts';

// Talk or Mute on the night pages, which cover the village's bar.

const voice = (over: Partial<CardVoice> = {}): CardVoice => ({ button: btn('Talk', () => {}), near: true, mine: 'off', theirs: true, ...over });

function drawn(r: Row, width = 52) {
	const g = new Grid();
	g.resize(width, r.block!.h);
	r.block!.draw({ g, x: 0, y: 0, w: width, ink: () => 4, hit: (rect, fn) => g.hit(rect, fn) });
	const text = Array.from({ length: g.rows }, (_, y) => g.cells.slice(y * g.cols, (y + 1) * g.cols).map((c) => c.ch).join('')).join('\n');
	return { text, hits: g.hits };
}

test('the words say whether the other is in earshot and what the voice is doing', () => {
	assert.deepEqual(voiceWords(voice(), WITH_STORYTELLER), ['The Storyteller is with you.', 'Your voice is off.']);
	assert.deepEqual(voiceWords(voice({ near: false, mine: 'on' }), WITH_STORYTELLER), ['The Storyteller is not with you.', 'Your voice is on.']);
	assert.deepEqual(voiceWords(voice({ mine: 'on', theirs: false }), beside('Ada')), ['You are beside Ada.', 'Their voice is off.']);
	assert.equal(voiceWords(voice({ mine: 'muted' }), beside('Ada'))[1], 'You are muted.');
	assert.equal(voiceWords(voice({ mine: 'listening' }), beside('Ada'))[1], 'You are only listening.');
	assert.notEqual(voiceKey(voice()), voiceKey(voice({ near: false })), 'drawn again when it would read differently');
});

test('the head holds the voice button (and the Storyteller’s way back), tappable at the page’s width', () => {
	let talked = 0, back = 0;
	const v = voice({ button: btn('Unmute', () => talked++), mine: 'muted' });
	const player = drawn(voiceHead(v, WITH_STORYTELLER));
	assert.match(player.text, /The Storyteller is with you\./);
	assert.match(player.text, /Unmute/);
	assert.equal(player.hits.length, 1);
	player.hits[0].fn(0, 0);
	assert.equal(talked, 1);
	const st = drawn(voiceHead(v, beside('Abcdefghijklmn'), btn('‹ Back to the village', () => back++)));
	assert.match(st.text, /Back to the village/);
	assert.match(st.text, /You are beside Abcdefghijklmn\./);
	assert.equal(st.hits.length, 2);
	const [a, b] = st.hits.map((h) => h.r);
	assert.ok(a.x + a.w <= b.x && b.x + b.w <= 52, 'side by side, neither over the other nor off the page');
	for (const h of st.hits) h.fn(0, 0);
	assert.deepEqual([talked, back], [2, 1]);
});

test('on a long page the head is kept on every leaf, and room is left for it', () => {
	const head = voiceHead(voice(), WITH_STORYTELLER);
	const rows = [head, ...Array.from({ length: 30 }, blank)];
	const pages = paginate(rows, 13);
	assert.ok(pages.length > 1);
	// (the first leaf counts the head among its rows; each later one has it drawn again above its own)
	pages.forEach((p, i) => assert.ok(p.to - p.from + (i ? head.block!.h : head.block!.h - 1) <= 13, `leaf ${i + 1} fits with its head`));
	assert.equal(pages.at(-1)!.to, rows.length);
	// A page with no kept head is split as before.
	assert.deepEqual(paginate(Array.from({ length: 30 }, blank), 13).map((p) => p.to), [13, 26, 30]);
});

test('writing never goes below the rule at the foot of a leaf: a page too long for that turns', () => {
	// (a book's leaf of 40 rows: the writing starts a line down and stops two short of the end)
	const lines = (n: number) => Array.from({ length: n }, blank);
	assert.equal(pagesFor(lines(37), 40, 1, 2, false).turns, false);
	for (const n of [38, 39]) {
		const { pages, turns } = pagesFor(lines(n), 40, 1, 2, false);
		assert.ok(turns, n + ' lines take a second page');
		assert.ok(pages.every((p) => p.to - p.from <= 40 - 6), 'each stops above its page-turns');
	}
	// elsewhere (no rule to keep clear of) a screenful is still one page
	assert.equal(pagesFor(lines(40), 40, 0, 0, false).turns, false);
});
