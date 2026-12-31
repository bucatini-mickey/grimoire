/**
 * twins.test.ts - the rules audit's B5 (docs/RULES_AUDIT.md): the Evil Twin and
 * the good twin learn each other, on the first night and when a twin is made
 * mid-game, on their own wakes only; the pages are kept for "Remind me".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, nightSteps, perform, twinsOf, hasNews, customScriptId, getScript } from '../src/core/index.ts';
import type { Command, GameState, SeatId } from '../src/core/index.ts';
import { publicView, cardFor, logEntry, wakeFor } from '../src/net/views.ts';
import type { Wake } from '../src/net/views.ts';
import { record, recallIndex, reviveHistory, shownPage, wakeOf } from '../src/net/history.ts';
import type { History } from '../src/net/history.ts';
import { nextPage, wakeRows } from '../src/ui/wakepages.ts';
import type { Page } from '../src/ui/wakepages.ts';
import { openTrail, turnOn, here } from '../src/ui/wakeflow.ts';
import { sent, shownNow, turned } from '../src/net/stview.ts';
import { gameOn, autoNight, ok } from './helpers.ts';

const SCRIPT = customScriptId(['dreamer', 'clockmaker', 'oracle', 'sage', 'mutant', 'chef', 'soldier', 'monk', 'barber', 'evil-twin', 'witch', 'pit-hag', 'baron', 'no-dashii']);
// 0 Ada no-dashii, 1 Bram evil twin, 2 Cael dreamer, 3 Dorn clockmaker, 4 Esme soldier, 5 Fenn monk, 6 Gwen mutant
const CHARS = ['no-dashii', 'evil-twin', 'dreamer', 'clockmaker', 'soldier', 'monk', 'mutant'];
const dealt = (twin: SeatId = 2) => gameOn(SCRIPT, CHARS, { evilTwin: twin });

/** Every wake of this night, as the pages would be drawn, playing it through with harmless defaults. */
function wakes(start: GameState, by: Record<string, Command> = {}): { s: GameState; seen: { id: string; seat: SeatId; w: Wake }[] } {
	const seen: { id: string; seat: SeatId; w: Wake }[] = [];
	const s = autoNight(start, by, undefined, (now, step) => seen.push({ id: step.id, seat: step.seat!, w: wakeFor(now, step) }));
	return { s, seen };
}
const twinLines = (w: Wake) => w.twin?.flatMap((x) => x.lines) ?? null;
const text = (w: Wake, page: Page) => wakeRows(w, page, [], { go() {}, toggle() {}, confirm() {}, finish() {}, ending: 'hand-back', name: String, deadAtDusk: () => false })
	.map((r) => r.segs.map((x) => ('t' in x ? x.t : '')).join('')).join('\n');

test('B5: on the first night each twin is shown the other, on their own wake, and no one else is', () => {
	const { s, seen } = wakes(dealt());
	for (const { seat, w } of seen) {
		if (seat === 1) assert.deepEqual(twinLines(w), ['Cael', 'Dreamer']);
		else if (seat === 2) assert.deepEqual(twinLines(w), ['Bram', 'Evil Twin']);
		else {
			assert.equal(w.twin, undefined, `seat ${seat} has no twin page`);
			assert.ok(!/twin/i.test(JSON.stringify(w)), `seat ${seat} hears nothing of twins`);
		}
	}
	assert.ok(seen.some((x) => x.seat === 1) && seen.some((x) => x.seat === 2));
	assert.equal(seen.filter((x) => x.seat === 2).length, 1, 'the good twin is told on their own wake, not woken twice');
	assert.ok(!hasNews(s, 1) && !hasNews(s, 2));
	assert.ok(!/twin/i.test(JSON.stringify([{ ...publicView(s), script: '' }, cardFor(s, 3)])), 'nothing public, nothing on another card');
});

test('B5: the Storyteller may have the pages show names only, for both twins alike', () => {
	const s = ok(dealt(), { type: 'set-twin-info', namesOnly: true });
	const { seen } = wakes(s);
	assert.deepEqual(twinLines(seen.find((x) => x.seat === 1)!.w), ['Cael']);
	assert.deepEqual(twinLines(seen.find((x) => x.seat === 2)!.w), ['Bram']);
});

test('B5: the twin page follows the other pages, on the shared phone and a player’s own', () => {
	const s = autoNight(dealt(), {}, 'evil-twin');
	const w = wakeFor(s, nextStep(s)!);
	assert.equal(nextPage(w, 'who'), 'twin');
	assert.equal(nextPage(w, 'twin'), 'done');
	assert.match(text(w, 'twin'), /twins: you know[\s\S]*Your twin[\s\S]*Cael[\s\S]*Dreamer/);
	assert.ok(!text(w, 'who').includes('Cael'));
	assert.equal(here(turnOn(openTrail(w, 'a'))).page, 'twin');
	assert.deepEqual(logEntry(w, 1)!.lines.filter((l) => /twin/i.test(l)), ['Your twin: Cael: Dreamer']);
});

test('B5: "Remind me" replays the twin page for the two twins, and has it for no one else', () => {
	const h: History = {};
	for (const { seat, w } of wakes(dealt()).seen) {
		for (let page: Page = 'who'; page !== 'done'; page = nextPage(w, page)) {
			const e = shownPage(w, page, 1, { name: String, dead: () => false });
			if (e) record(h, seat, e);
		}
	}
	for (const seat of [0, 1, 2, 3, 4, 5, 6]) {
		const mine = recallIndex(reviveHistory(JSON.parse(JSON.stringify(h))), seat).filter((i) => i.label === 'My twin');
		assert.equal(mine.length, seat === 1 || seat === 2 ? 1 : 0, `seat ${seat}`);
		if (mine.length) assert.deepEqual(twinLines(wakeOf(mine[0].entry, seat)), seat === 1 ? ['Cael', 'Dreamer'] : ['Bram', 'Evil Twin']);
	}
});

// 0 no-dashii, 1 pit-hag, 2 dreamer, 3 clockmaker, 4 soldier, 5 monk, 6 mutant
const HAG = ['no-dashii', 'pit-hag', 'dreamer', 'clockmaker', 'soldier', 'monk', 'mutant'];
const nightTwo = () => ok(autoNight(gameOn(SCRIPT, HAG)), [{ type: 'end-night' }, { type: 'end-day' }]);

test('B5: a Pit-Hag’s new Evil Twin: still good, so the Storyteller names an evil player as the twin, and both are told, once each', () => {
	const s = autoNight(nightTwo(), {}, 'pit-hag');
	const cmd: Command = { type: 'choose', target: 4, character: 'evil-twin' };
	const q = perform(s, cmd);
	assert.ok(!q.ok);
	assert.equal(q.decision, 'newTwin:4');
	assert.equal(perform(s, { ...cmd, evilTwin: 6 }).ok, false, 'the twin is on the other side');
	assert.equal(perform(s, { ...cmd, evilTwin: 4 }).ok, false, 'nor can they be their own');
	const after = ok(s, { ...cmd, evilTwin: 0 });
	assert.deepEqual(twinsOf(after, 4), [0]);
	const { s: dawn, seen } = wakes(after, { monk: { type: 'choose', target: 3 }, 'no-dashii': { type: 'choose', target: 3 } });
	for (const seat of [4, 0]) {
		const mine = seen.filter((x) => x.seat === seat && x.w.twin);
		assert.equal(mine.length, 1, `seat ${seat} is told once`);
		assert.deepEqual(twinLines(mine[0].w), seat === 4 ? ['Ada', 'No Dashii'] : ['Esme', 'Evil Twin']);
	}
	assert.ok(seen.every((x) => x.seat === 4 || x.seat === 0 || !x.w.twin));
	assert.ok(!hasNews(dawn, 4) && !hasNews(dawn, 0));
});

test('B5: made by hand by day, both are told that night; the pairing ends if the Evil Twin is changed again', () => {
	let s = ok(autoNight(gameOn(SCRIPT, HAG)), { type: 'end-night' });
	const cmd: Command = { type: 'adjust', seat: 1, character: 'evil-twin' };
	assert.equal((perform(s, cmd) as { decision?: string }).decision, 'newTwin:1');
	s = ok(s, { ...cmd, evilTwin: 5 });
	const night = ok(s, { type: 'end-day' });
	const told = nightSteps(night).filter((x) => x.kind === 'told').map((x) => x.seat);
	assert.ok(told.includes(1), 'the new Evil Twin has no wake of their own tonight, so one is made');
	assert.ok(!told.includes(5) || !nightSteps(night).some((x) => x.kind === 'monk'), 'the Monk learns on their own wake');
	assert.deepEqual(twinLines(wakeFor(night, nightSteps(night).find((x) => x.seat === 5)!)), ['Bram', 'Evil Twin']);
	const gone = ok(night, { type: 'adjust', seat: 1, character: 'witch' });
	assert.deepEqual(twinsOf(gone, 5), []);
	assert.ok(!nightSteps(gone).some((x) => x.kind === 'told' && !x.done));
});

test('B5: the ability text says they know each other, and no longer speaks of opposite teams', () => {
	const a = getScript('sects-and-violets').characters.find((c) => c.id === 'evil-twin')!.ability;
	assert.match(a, /know each other/);
	assert.ok(!/opposite team|characters/.test(a));
});

test('B5: the Storyteller’s look at a player’s screen follows them to the twin page, and only on a wake that has one', () => {
	const s = autoNight(dealt(), {}, 'evil-twin');
	const w = wakeFor(s, nextStep(s)!);
	const view = sent(null, 1, w, 'a');
	const turn = { wakeId: w.id, send: 'a', page: 'twin', picks: [], made: false };
	assert.equal(shownNow(turned(view, 1, turn)).page, 'twin');
	const plain = sent(null, 1, { ...w, twin: undefined }, 'a');
	assert.equal(turned(plain, 1, turn), plain);
});
