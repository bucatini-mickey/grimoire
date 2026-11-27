import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, suggestInfo } from '../src/core/index.ts';
import type { GameState, SeatId } from '../src/core/index.ts';
import { wakeFor } from '../src/net/views.ts';
import type { Wake } from '../src/net/views.ts';
import { arrive, canGoBack, confirmPick, here, openTrail, tickSeat, turnBack, turnOn } from '../src/ui/wakeflow.ts';
import type { Trail } from '../src/ui/wakeflow.ts';
import { wakeRows } from '../src/ui/wakepages.ts';
import type { PageHandlers } from '../src/ui/wakepages.ts';
import { autoNight, game, ok } from './helpers.ts';

// Back and Next on a night wake, on the player's own phone in the village: one test for each kind of wake.

// 0 Ada imp, 1 Bram spy, 2 Cael washerwoman, 3 Dorn empath, 4 Esme monk, 5 Fenn soldier, 6 Gwen fortune-teller
const base = () => game(['imp', 'spy', 'washerwoman', 'empath', 'monk', 'soldier', 'fortune-teller'], { redHerring: 4 });
/** The game stopped at this kind of step on night 1. */
const at = (kind: string): GameState => {
	const s = autoNight(base(), {}, kind);
	assert.equal(nextStep(s)?.kind, kind);
	return s;
};
const page = (t: Trail) => here(t).page;
const pages = (t: Trail) => t.leaves.map((l) => l.page);
const dusk = (s: GameState) => ok(s, [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
/** A choosing wake on night 2 (the Monk), and the Fortune Teller's (choose, then be answered). */
const monkWake = (): Wake => {
	const s = autoNight(dusk(autoNight(base())), {}, 'monk');
	assert.equal(nextStep(s)?.kind, 'monk');
	return wakeFor(s, nextStep(s)!);
};
const fortune = () => {
	const s = at('fortune-teller');
	const step = nextStep(s)!;
	const asked = wakeFor(s, step);
	const answer = wakeFor(s, step, suggestInfo(s, step.kind, step.seat!, [0, 1])!);
	return { asked, answer };
};

/** The page as drawn for this trail: the labels of its buttons, and its words. */
function drawn(t: Trail, over: Partial<PageHandlers> = {}) {
	const { wake, page } = here(t);
	const calls: string[] = [];
	const rows = wakeRows(wake, page, t.picks, {
		go: (p) => calls.push('go ' + p), toggle: (id) => calls.push('toggle ' + id), confirm: () => calls.push('confirm'), finish: () => calls.push('finish'),
		ending: 'own-phone', name: (id) => 'P' + id, deadAtDusk: () => false,
		trail: { back: canGoBack(t) ? () => calls.push('back') : null, made: t.made }, ...over
	});
	const buttons = rows.flatMap((r) => r.segs.filter((s) => 'label' in s) as { label: string; act: () => void; disabled?: boolean; style?: string }[]);
	const text = rows.map((r) => r.segs.map((s) => ('t' in s ? s.t : '')).join('')).join('\n');
	return { buttons, labels: buttons.map((b) => b.label), text, calls };
}

test('information only: Next to what they learn, Back to who they are, Next forward again', () => {
	const s = at('empath');
	const step = nextStep(s)!;
	const w = wakeFor(s, step, suggestInfo(s, step.kind, step.seat!, [])!);
	let t = openTrail(w, 'a');
	assert.deepEqual(drawn(t).labels, ['Next'], 'no Back on the first page');
	t = turnOn(t);
	assert.equal(page(t), 'info');
	assert.deepEqual(drawn(t).labels, ['Back', 'Next']);
	t = turnOn(t);
	assert.equal(page(t), 'done');
	assert.deepEqual(drawn(t).labels, ['Back', 'Done']);
	assert.equal(turnOn(t), t, 'nothing after the last page');
	t = turnBack(turnBack(t));
	assert.equal(page(t), 'who');
	assert.equal(turnBack(t), t, 'nothing before the first');
	t = turnOn(turnOn(t));
	assert.deepEqual([page(t), pages(t)], ['done', ['who', 'info', 'done']], 'the same pages, none added twice');
});

test('a choice: ticks keep through Back, Confirm only once, and the choice is shown as it was made', () => {
	const w = monkWake();
	assert.ok(w.pick && !w.followUp);
	const [first, second] = w.pick.allowed;
	let t = turnOn(openTrail(w, 'a'));
	assert.equal(page(t), 'pick');
	assert.equal(turnOn(t), t, 'Next does not stand in for Confirm');
	assert.equal(confirmPick(t), t, 'nothing to confirm with no one ticked');
	t = tickSeat(t, first);
	t = tickSeat(t, second);
	assert.deepEqual(t.picks, [second], 'one choice: the later tick takes its place');
	assert.equal(tickSeat(t, w.seat!), t, 'the Monk cannot choose themselves');
	t = turnOn(turnBack(t));
	assert.deepEqual([page(t), t.picks], ['pick', [second]]);
	assert.deepEqual(drawn(t).labels.slice(-2), ['Back', 'Confirm']);

	const confirmed = confirmPick(t);
	assert.notEqual(confirmed, t);
	assert.deepEqual([page(confirmed), confirmed.made], ['done', true]);
	assert.equal(confirmPick(confirmed), confirmed);
	t = turnBack(confirmed);
	assert.equal(page(t), 'pick');
	const d = drawn(t);
	assert.ok(!d.labels.includes('Confirm'), 'no Confirm to press again');
	assert.deepEqual(d.labels.slice(-2), ['Back', 'Next']);
	assert.match(d.text, /Your choice/);
	assert.equal(d.buttons.find((b) => b.label === 'P' + second)?.style, 'on');
	// Tapping anyone changes nothing and sends nothing.
	for (const b of d.buttons.slice(0, -2)) b.act();
	assert.deepEqual(d.calls, []);
	assert.equal(tickSeat(t, first), t);
	assert.equal(confirmPick(t), t);
	assert.equal(page(turnOn(t)), 'done');
});

test('a choice then an answer: waiting has Back, and the answer takes the player to it from any page', () => {
	const { asked, answer } = fortune();
	assert.ok(asked.followUp && asked.pick && answer.info && !answer.pick);
	let t = turnOn(openTrail(asked, 'a'));
	t = confirmPick(tickSeat(tickSeat(t, 0), 1));
	assert.equal(page(t), 'wait');
	assert.deepEqual(drawn(t).labels, ['Back']);
	assert.equal(turnOn(t), t);
	// Back to the choice, and to who they are, while the Storyteller decides.
	t = turnBack(turnBack(t));
	assert.equal(page(t), 'who');
	assert.equal(page(turnOn(turnOn(t))), 'wait', 'and forward again');
	const a = arrive(t, answer, 'b');
	assert.equal(a.resend, null);
	assert.deepEqual([page(a.trail), pages(a.trail), a.trail.picks], ['info', ['who', 'pick', 'info'], [0, 1]]);
	assert.deepEqual(drawn(a.trail).labels, ['Back', 'Next']);
	// The choice behind it is as it was made, drawn from the sending it was made in.
	const choice = turnBack(a.trail);
	assert.equal(here(choice).wake, asked);
	assert.ok(!drawn(choice).labels.includes('Confirm'));
	assert.equal(page(turnOn(turnOn(a.trail))), 'done');
});

test('the Demon with bluffs: Back from the bluffs to their first page and from Done to the bluffs', () => {
	const s = at('demon-info');
	const w = wakeFor(s, nextStep(s)!);
	let t = turnOn(openTrail(w, 'a'));
	assert.equal(page(t), 'bluffs');
	assert.deepEqual(drawn(t).labels, ['Back', 'Next']);
	t = turnOn(t);
	assert.equal(page(t), 'done');
	assert.equal(page(turnBack(t)), 'bluffs');
	assert.deepEqual(pages(t), ['who', 'bluffs', 'done']);
});

test('the Spy: the grimoire page has Back and Next', () => {
	const s = at('spy');
	const w = wakeFor(s, nextStep(s)!);
	assert.ok(w.grimoire);
	let t = turnOn(openTrail(w, 'a'));
	assert.equal(page(t), 'grimoire');
	assert.deepEqual(drawn(t).labels, ['Back', 'Next']);
	t = turnBack(turnOn(t));
	assert.equal(page(t), 'grimoire');
	assert.equal(here(t).wake, w, 'nothing is worked out again');
});

test('the same sending again (a dropped line) keeps their place, and a confirmed choice goes again as it was', () => {
	const { asked } = fortune();
	// Not yet confirmed: the same page and ticks, nothing sent.
	let t = tickSeat(turnOn(openTrail(asked, 'a')), 2);
	let a = arrive(t, structuredClone(asked), 'a');
	assert.equal(a.trail, t);
	assert.equal(a.resend, null);
	// Confirmed but the Storyteller sends the pages again, so never heard: the same choice, and no second choosing.
	t = confirmPick(tickSeat(t, 3));
	a = arrive(t, structuredClone(asked), 'a');
	assert.equal(a.trail, t);
	assert.deepEqual(a.resend, [2, 3]);
	assert.ok(!drawn(turnBack(a.trail)).labels.includes('Confirm'));
});

test('a fresh sending (after Take it back or Undo) lets them choose afresh', () => {
	const w = monkWake();
	const t = confirmPick(tickSeat(turnOn(openTrail(w, 'a')), w.pick!.allowed[0]));
	const a = arrive(t, structuredClone(w), 'b');
	assert.equal(a.resend, null);
	assert.deepEqual([page(a.trail), a.trail.picks, a.trail.made], ['who', [] as SeatId[], false]);
	// Another wake altogether is fresh too.
	const s = at('spy');
	assert.equal(page(arrive(t, wakeFor(s, nextStep(s)!), 'c').trail), 'who');
	// And a phone that held nothing (it reloaded) starts at the first page, whatever it is sent.
	const { answer } = fortune();
	const fresh = arrive(null, answer, 'b');
	assert.equal(page(fresh.trail), 'who');
	assert.equal(page(turnOn(fresh.trail)), 'info');
});

test('an answer that comes before a choice was confirmed leaves no half-made choice behind', () => {
	const { asked, answer } = fortune();
	const t = tickSeat(turnOn(openTrail(asked, 'a')), 2);
	const a = arrive(t, answer, 'b');
	assert.deepEqual([pages(a.trail), a.trail.picks, a.trail.made], [['who', 'info'], [], false]);
});

test('without the village (a table of phones, or one phone handed round) the pages are as they were', () => {
	const s = at('demon-info');
	const w = wakeFor(s, nextStep(s)!);
	const t = turnOn(openTrail(w, 'a'));
	assert.deepEqual(drawn(t, { trail: undefined }).labels, ['Next']);
	const m = monkWake();
	assert.deepEqual(drawn(turnOn(openTrail(m, 'a')), { trail: undefined }).labels.slice(-2), ['Back', 'Confirm']);
	// And "Remind me" has its one way back.
	assert.deepEqual(drawn(t, { trail: undefined, recall: () => {} }).labels, ['Back to my pages']);
});
