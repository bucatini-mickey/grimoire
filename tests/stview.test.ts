import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextStep, suggestInfo } from '../src/core/index.ts';
import type { GameState, SeatId } from '../src/core/index.ts';
import { cardFor, publicView, scriptSheet, wakeFor } from '../src/net/views.ts';
import type { Wake } from '../src/net/views.ts';
import { ofNight, sent, shownNow, turned } from '../src/net/stview.ts';
import type { StView } from '../src/net/stview.ts';
import { arrive, canGoBack, confirmPick, here, openTrail, tickSeat, turnBack, turnOn } from '../src/ui/wakeflow.ts';
import type { Trail } from '../src/ui/wakeflow.ts';
import { wakeRows } from '../src/ui/wakepages.ts';
import { stScreenRows } from '../src/ui/stscreen.ts';
import type { Row } from '../src/ui/ascii.ts';
import { Grid } from '../src/term/pterm.ts';
import { autoNight, game } from './helpers.ts';

// The Storyteller's look at a woken player's screen (the village at night).

// 0 Ada imp, 1 Bram spy, 2 Cael drunk (thinks fortune-teller), 3 Dorn empath, 4 Esme poisoner, 5 Fenn soldier, 6 Gwen chef
const base = () => game(['imp', 'spy', 'drunk', 'empath', 'poisoner', 'soldier', 'chef'], { drunkBelieves: 'fortune-teller', redHerring: 3 });
const at = (kind: string): GameState => {
	const s = autoNight(base(), {}, kind);
	assert.equal(nextStep(s)?.kind, kind);
	return s;
};
const wake = (kind: string) => { const s = at(kind); return wakeFor(s, nextStep(s)!); };
/** The Drunk who thinks they are the Fortune Teller: asked, then told a falsehood. */
const drunk = () => {
	const s = at('fortune-teller');
	const step = nextStep(s)!;
	const truth = suggestInfo(s, step.kind, step.seat!, [0, 1])!;
	assert.equal(truth.kind, 'fortune');
	const lie = { ...truth, yes: false } as typeof truth;
	return { asked: wakeFor(s, step), answer: wakeFor(s, step, lie) };
};

/** What the player's phone says (player.ts tellTurn). */
const says = (t: Trail) => ({ t: 'turn' as const, wakeId: here(t).wake.id, send: here(t).send, page: here(t).page, picks: [...t.picks], made: t.made });

const names = (id: SeatId) => 'P' + id;
/** A row that draws itself, drawn on a grid as wide as a night page: its words and its taps. */
function drawn(r: Row) {
	const g = new Grid();
	g.resize(52, r.block!.h);
	r.block!.draw({ g, x: 0, y: 0, w: 52, ink: () => 4, hit: (rect, fn) => g.hit(rect, fn) });
	const text = Array.from({ length: g.rows }, (_, y) => g.cells.slice(y * g.cols, (y + 1) * g.cols).map((c) => c.ch).join('')).join('\n');
	return { text, hits: g.hits.map((h) => () => h.fn(0, 0)) };
}
const words = (rows: Row[]) => rows.flatMap((r) => r.segs.map((s) => ('t' in s ? s.t : `[${s.label}|${s.style ?? ''}|${s.disabled ? 'off' : 'on'}]`)));
/** The player's own page, as their phone draws it. */
const theirs = (t: Trail) => words(wakeRows(here(t).wake, here(t).page, t.picks, {
	go() {}, toggle() {}, confirm() {}, finish() {}, ending: 'own-phone', name: names, deadAtDusk: (id) => id === 5,
	trail: { back: canGoBack(t) ? () => {} : null, made: t.made }
}));
const look = (v: StView, close = () => {}, away = false) => stScreenRows(v, { name: names, deadAtDusk: (id) => id === 5, close, away, voice: null });
/** The look, less its own heading and way out: what is left is the player's page. */
const lookPage = (v: StView) => {
	const rows = look(v);
	const from = rows.findIndex((r) => r.segs.some((s) => 't' in s && s.t.includes('Look only')));
	// (rows[0] is the head with the way out; rows[1] marks their page as illuminated)
	return words([rows[1], ...rows.slice(from + 1)]);
};

function same(v: StView, t: Trail, why: string) {
	const got = turned(v, v.seat, says(t));
	assert.notEqual(got, v, 'taken: ' + why);
	assert.deepEqual(lookPage(got), theirs(t), why);
	return got;
}

test('the look follows the player page by page and tick by tick, and shows the false answer they were given', () => {
	const { asked, answer } = drunk();
	let t = openTrail(asked, 'a');
	let v = sent(null, asked.seat!, asked, 'a');
	assert.deepEqual(lookPage(v), theirs(t), 'before their phone says anything: the first page');
	const steps: [string, (t: Trail) => Trail][] = [
		['to the choice', turnOn], ['one ticked', (t) => tickSeat(t, 5)], ['two ticked', (t) => tickSeat(t, 6)], ['unticked', (t) => tickSeat(t, 5)],
		['two again', (t) => tickSeat(t, 0)], ['back', turnBack], ['forward', turnOn], ['confirmed: waiting', confirmPick], ['the choice as made', turnBack], ['waiting again', turnOn]
	];
	for (const [why, f] of steps) { t = f(t); v = same(v, t, why); }
	// The answer: the look moves to it at once, as their phone will, and the pages behind it stay theirs.
	t = arrive(t, answer, 'b').trail;
	v = sent(v, answer.seat!, answer, 'b');
	assert.deepEqual(lookPage(v), theirs(t), 'the answer, before their phone says so');
	assert.ok(words(look(v)).some((w) => w.trim() === 'No'), 'the answer as the Drunk was given it');
	for (const [why, f] of [['the answer', (t: Trail) => t], ['back to the choice', turnBack], ['to the answer', turnOn], ['last page', turnOn]] as [string, (t: Trail) => Trail][]) { t = f(t); v = same(v, t, why); }
});

test('the look is the wake that was sent: a written note, the bluffs, the grimoire', () => {
	const noted: Wake = { ...wake('empath'), info: [{ title: 'You learn', lines: ['Meet at the well'], style: 'big' }] };
	let t = turnOn(openTrail(noted, 'a'));
	let v = same(sent(null, noted.seat!, noted, 'a'), t, 'the note');
	assert.ok(words(look(v)).some((w) => w.includes('Meet at the well')));
	for (const kind of ['demon-info', 'spy']) {
		const w = wake(kind);
		t = openTrail(w, 'a');
		v = sent(v, w.seat!, w, 'a');
		for (let i = 0; i < 3; i++) { v = same(v, t, kind); t = turnOn(t); }
	}
});

test('the look is headed with whose it is, says when their phone is away, and only its way out does anything', () => {
	const w = wake('poisoner');
	let closed = 0;
	let t = tickSeat(turnOn(openTrail(w, 'a')), 2);
	const v = turned(sent(null, w.seat!, w, 'a'), w.seat, says(t));
	const rows = look(v, () => closed++);
	const text = words(rows).join('\n');
	assert.match(text, new RegExp(`P${w.seat}’s screen: choosing`));
	assert.doesNotMatch(text, /away/);
	assert.match(words(look(v, undefined, true)).join(' '), /phone is away/);
	const before = JSON.stringify(v);
	const buttons = rows.flatMap((r) => r.segs.flatMap((s) => ('label' in s ? [s] : [])));
	for (const b of buttons) b.act();
	assert.equal(closed, 0);
	assert.equal(JSON.stringify(v), before, 'nothing on their page changes the look');
	const head = drawn(rows[0]);
	assert.match(head.text, /Back to the village/);
	assert.equal(head.hits.length, 1, 'with no village there is only the way out');
	head.hits[0]();
	assert.equal(closed, 1);
});

test('a phone is believed only about the wake it holds: wrong seat, stale wake, bad page or seat ids', () => {
	const w = wake('poisoner');
	const v = sent(null, w.seat!, w, 'a');
	const good = { t: 'turn', wakeId: w.id, send: 'a', page: 'pick', picks: [2], made: false };
	assert.notEqual(turned(v, w.seat, good), v);
	const bad: [string, SeatId | null, unknown][] = [
		['another seat', (w.seat! + 1) % 7, good],
		['a phone with no seat', null, good],
		['a stale wake id', w.seat, { ...good, wakeId: '1:demon-info:0' }],
		['an earlier night', w.seat, { ...good, wakeId: '0:' + w.id.slice(2) }],
		['a sending they never had', w.seat, { ...good, send: 'zzz' }],
		['no such page', w.seat, { ...good, page: 'secrets' }],
		['a page this wake has not got', w.seat, { ...good, page: 'grimoire' }],
		['a waiting page with nothing to wait for', w.seat, { ...good, page: 'wait' }],
		['an answer not yet given', w.seat, { ...good, page: 'info' }],
		['a seat that is not there', w.seat, { ...good, picks: [99] }],
		['more than may be chosen', w.seat, { ...good, picks: [2, 3] }],
		['the same twice', w.seat, { ...good, picks: [2, 2] }],
		['not a seat', w.seat, { ...good, picks: ['2'] }],
		['not a list', w.seat, { ...good, picks: 2 }],
		['no word on confirming', w.seat, { ...good, made: 'yes' }],
		['nothing', w.seat, null],
		['not a message', w.seat, 'turn']
	];
	for (const [why, from, msg] of bad) assert.equal(turned(v, from, msg), v, why);
	// A wake with nothing to choose takes no ticks at all.
	const d = wake('demon-info');
	const dv = sent(null, d.seat!, d, 'a');
	assert.equal(turned(dv, d.seat, { wakeId: d.id, send: 'a', page: 'bluffs', picks: [1], made: false }), dv);
});

test('a new wake or a fresh sending starts the look again; it does not outlast its night', () => {
	const w = wake('poisoner');
	const v = turned(sent(null, w.seat!, w, 'a'), w.seat, { wakeId: w.id, send: 'a', page: 'pick', picks: [2], made: false });
	const again = sent(v, w.seat!, w, 'b');
	assert.deepEqual([again.sends.length, shownNow(again).page, shownNow(again).picks], [1, 'who', []]);
	assert.equal(turned(again, w.seat, { wakeId: w.id, send: 'a', page: 'pick', picks: [2], made: false }), again, 'the old sending is stale');
	const other = wake('demon-info');
	assert.equal(sent(v, other.seat!, other, 'c').seat, other.seat);
	assert.ok(ofNight(v, 1));
	assert.ok(!ofNight(v, 2) && !ofNight(v, null));
});

test('nothing about the look goes to another phone, into the save, the log or Undo', () => {
	const s = at('poisoner');
	const w = wakeFor(s, nextStep(s)!);
	const others = () => JSON.stringify([publicView(s), scriptSheet(s), s.order.filter((id) => id !== w.seat).map((id) => cardFor(s, id))]);
	const game = JSON.stringify(s), before = others();
	turned(sent(null, w.seat!, w, 'a'), w.seat, { wakeId: w.id, send: 'a', page: 'pick', picks: [2], made: false });
	assert.equal(JSON.stringify(s), game, 'the game is untouched');
	assert.equal(others(), before, 'what every other phone is sent is untouched');
	// The module only answers with a look: it knows no way to send or keep anything.
	const module = readFileSync(new URL('../src/net/stview.ts', import.meta.url), 'utf8');
	assert.doesNotMatch(module, /sendTo|\.send\(|localStorage|save\(|link\.ts/);
	// And the page keeps it out of what it sends and keeps: no line with the look sends, saves or logs,
	// and taking a phone's word for its page does none of those either.
	const main = readFileSync(new URL('../src/ui/main.ts', import.meta.url), 'utf8').replace(/\r/g, '');
	main.split('\n').forEach((line, i) => {
		if (/ui\.(shown|watching)|watchRows\(|stScreenRows\(/.test(line)) assert.doesNotMatch(line, /sendTo|toPlayers|broadcast|save\(|keepLog|localStorage|saved\.(events|log|history)/, `main.ts line ${i + 1}: ${line.trim()}`);
	});
	const turn = main.slice(main.indexOf("case 'turn':"), main.indexOf("case 'done':", main.indexOf("case 'turn':")));
	assert.ok(turn.includes('SV.turned'));
	assert.doesNotMatch(turn, /sendTo|toPlayers|save\(|act\(|keepLog|saved\.(events|log|history)/);
});
