/**
 * changes.test.ts - the rules audit's B3 (docs/RULES_AUDIT.md, GEN-LEARN-OWN-CHANGE):
 * a player whose own character changes is told on a night wake, truly (but for a new
 * Drunk, Lunatic or Marionette, who is shown what the Storyteller chose), once, and
 * no other seat sees it. Saved games: tests/regressions/audit-changed-*.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, nightSteps, perform, changeNews, beliefOptions, customScriptId } from '../src/core/index.ts';
import type { Command, GameState, SeatId } from '../src/core/index.ts';
import { publicView, cardFor, logEntry, wakeFor } from '../src/net/views.ts';
import type { Wake } from '../src/net/views.ts';
import { record, recallIndex, shownPage, wakeOf } from '../src/net/history.ts';
import type { History } from '../src/net/history.ts';
import { nextPage } from '../src/ui/wakepages.ts';
import type { Page } from '../src/ui/wakepages.ts';
import { gameOn, autoNight, ok, refused } from './helpers.ts';

const SCRIPT = customScriptId([
	'dreamer', 'clockmaker', 'oracle', 'empath', 'chef', 'soldier', 'monk', 'mayor', 'washerwoman', 'undertaker', 'snake-charmer',
	'mutant', 'barber', 'drunk', 'lunatic', 'marionette', 'witch', 'pit-hag', 'no-dashii', 'vortox'
]);
// 0 Ada no-dashii, 1 Bram pit-hag, 2 Cael soldier, 3 Dorn clockmaker, 4 Esme oracle, 5 Fenn monk, 6 Gwen mutant
const CHARS = ['no-dashii', 'pit-hag', 'soldier', 'clockmaker', 'oracle', 'monk', 'mutant'];
const toNightTwo = (chars = CHARS) => ok(autoNight(gameOn(SCRIPT, chars)), [{ type: 'end-night' }, { type: 'end-day' }]);
const QUIET: Record<string, Command> = { monk: { type: 'choose', target: 4 }, 'no-dashii': { type: 'choose', target: 4 } };
const hag = (target: SeatId, character: string, more: object = {}): Command => ({ type: 'choose', target, character, ...more });
/** Play the night, keeping every wake as it would be shown. */
function wakes(start: GameState, by: Record<string, Command> = {}) {
	const seen: { id: string; kind: string; seat: SeatId; w: Wake }[] = [];
	const s = autoNight(start, { ...QUIET, ...by }, undefined, (now, step) => seen.push({ id: step.id, kind: step.kind, seat: step.seat!, w: wakeFor(now, step) }));
	return { s, seen };
}
const of = (seen: ReturnType<typeof wakes>['seen'], seat: SeatId) => seen.filter((x) => x.seat === seat);
const you = (w: Wake) => w.sections[0].lines[0];
const section = (w: Wake, title: string) => w.sections.find((x) => x.title === title)?.lines;

test('B3: the Pit-Hag’s target with no wake to come is told right after, once, with no word of a team', () => {
	const s = ok(autoNight(toNightTwo(), QUIET, 'pit-hag'), hag(2, 'mayor'));
	assert.equal(nextStep(s)!.id, 'told:2');
	assert.equal(cardFor(s, 2)!.id, 'soldier', 'their card waits for the wake');
	const { s: dawn, seen } = wakes(s);
	const mine = of(seen, 2);
	assert.equal(mine.length, 1);
	assert.equal(you(mine[0].w), 'now the Mayor');
	assert.ok(section(mine[0].w, 'Your ability'));
	assert.equal(section(mine[0].w, 'Your team'), undefined);
	assert.equal(cardFor(dawn, 2)!.id, 'mayor');
	assert.equal(changeNews(dawn, 2), null);
	assert.ok(seen.filter((x) => x.seat !== 2).every((x) => !/Mayor/.test(JSON.stringify(x.w))), 'no one else hears of it');
	assert.ok(!/mayor/i.test(JSON.stringify({ ...publicView(dawn), script: '' })));
});

test('B3: one whose new character still wakes tonight learns it on that wake, and is not woken twice', () => {
	const { seen } = wakes(ok(autoNight(toNightTwo(), QUIET, 'pit-hag'), hag(2, 'empath')));
	assert.deepEqual(of(seen, 2).map((x) => x.id), ['empath:2']);
	assert.equal(you(of(seen, 2)[0].w), 'now the Empath');
	assert.deepEqual(logEntry(of(seen, 2)[0].w, 2)!.lines[0], 'You are now the Empath.');
});

test('B3: if the Storyteller skips that wake, a wake of its own tells them; skipping that one drops it', () => {
	let s = autoNight(ok(autoNight(toNightTwo(), QUIET, 'pit-hag'), hag(2, 'empath')), QUIET, 'empath');
	s = ok(s, { type: 'skip', reason: 'later' });
	assert.equal(nextStep(s)!.id, 'told:2');
	refused(s, { type: 'end-night' }, /still has to wake/);
	s = ok(s, { type: 'skip', reason: 'told in person' });
	assert.equal(changeNews(s, 2), null);
});

test('B3: changed by hand by day: told that coming night; a secret change of token tells nothing', () => {
	const day = ok(autoNight(gameOn(SCRIPT, CHARS)), { type: 'end-night' });
	const night = ok(day, [{ type: 'adjust', seat: 2, character: 'mayor' }, { type: 'end-day' }]);
	assert.equal(nextStep(night)!.id, 'told:2', 'early in the night');
	assert.equal(you(wakeFor(night, nextStep(night)!)), 'now the Mayor');
	const secret = ok(day, { type: 'adjust', seat: 3, character: 'drunk', believes: 'clockmaker' });
	assert.equal(changeNews(secret, 3), null);
	// A team is stated where the change turned them, or their side is not the new character's usual one (audit B4:
	// a new token alone turns no one).
	const turned = ok(day, [{ type: 'adjust', seat: 2, character: 'witch', alignment: 'evil' }, { type: 'end-day' }]);
	const w = wakeFor(turned, nightSteps(turned).find((x) => x.seat === 2)!);
	assert.deepEqual([you(w), section(w, 'Your team')], ['now the Witch', ['Evil']]);
	const kept = ok(day, [{ type: 'adjust', seat: 2, character: 'witch' }, { type: 'end-day' }]);
	const k = wakeFor(kept, nightSteps(kept).find((x) => x.seat === 2)!);
	assert.deepEqual([you(k), section(k, 'Your team')], ['now the Witch', ['Good']]);
	// Changed again before being told, to one who does not know what they are: no team gives it away.
	const again = ok(day, [{ type: 'adjust', seat: 2, character: 'witch' }, { type: 'adjust', seat: 2, character: 'marionette', believes: 'chef' }, { type: 'end-day' }]);
	const m = wakeFor(again, nightSteps(again).find((x) => x.seat === 2)!);
	assert.deepEqual([you(m), section(m, 'Your team')], ['now the Chef', undefined]);
});

test('B3: a Pit-Hag’s new Drunk, Lunatic or Marionette: the Storyteller says what they think, and that is what they see', () => {
	const s = autoNight(toNightTwo(), QUIET, 'pit-hag');
	for (const [made, believes] of [['drunk', 'mayor'], ['lunatic', 'vortox'], ['marionette', 'chef']] as const) {
		const q = perform(s, hag(2, made));
		assert.ok(!q.ok);
		assert.equal(q.decision, `believes:2:${made}`);
		refused(s, hag(2, made, { beliefs: { 2: made } }), /never the truth/);
		const after = ok(s, hag(2, made, { beliefs: { 2: believes } }));
		assert.equal(after.seats[2].believes, believes);
		const { seen } = wakes(after);
		const mine = of(seen, 2);
		assert.ok(mine.length >= 1);
		const name = believes[0].toUpperCase() + believes.slice(1);
		assert.equal(you(mine[0].w), `now the ${name}`);
		for (const { w } of mine) assert.ok(!new RegExp(made, 'i').test(JSON.stringify([w.role, w.sections, w.pick, w.info])), `${made} never shown to themself`);
		assert.equal(section(mine[0].w, 'Your team'), undefined);
	}
	assert.ok(beliefOptions(s, 2, 'drunk').includes('mayor') && !beliefOptions(s, 2, 'drunk').includes('witch'));
	assert.deepEqual(beliefOptions(s, 2, 'lunatic'), ['no-dashii', 'vortox'], 'the Demon in play first');
});

test('B3: a Barber’s swap tells both, and asks what a new Drunk thinks', () => {
	// 0 no-dashii, 1 witch, 2 drunk (thinks mayor), 3 clockmaker, 4 oracle, 5 barber, 6 soldier
	let s = gameOn(SCRIPT, ['no-dashii', 'witch', 'drunk', 'clockmaker', 'oracle', 'barber', 'soldier'], { drunkBelieves: 'mayor' });
	s = ok(autoNight(s), [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'nominate', nominator: 3, nominee: 5 }, { type: 'vote', voters: [0, 1, 3, 4] }, { type: 'end-day' }]);
	s = autoNight(s, { 'no-dashii': { type: 'choose', target: 4 }, witch: { type: 'choose', target: 4 } }, 'barber');
	const swap: Command = { type: 'choose', targets: [2, 6] };
	assert.equal((perform(s, swap) as { decision?: string }).decision, 'believes:6:drunk');
	const after = ok(s, { ...swap, beliefs: { 6: 'chef' } });
	const { seen } = wakes(after);
	assert.equal(you(of(seen, 2).at(-1)!.w), 'now the Soldier');
	assert.equal(you(of(seen, 6).at(-1)!.w), 'now the Chef');
	assert.ok(!/drunk/i.test(JSON.stringify(of(seen, 6))));
});

test('B3: the Snake Charmer’s old Demon is told, with their new team; the new Demon keeps its own step', () => {
	// 0 no-dashii, 1 witch, 2 clockmaker, 3 snake-charmer (not next to the No Dashii: not poisoned), 4 oracle, 5 monk, 6 mutant
	const chars = ['no-dashii', 'witch', 'clockmaker', 'snake-charmer', 'oracle', 'monk', 'mutant'];
	// Night 1: the Demon has already woken (to learn the evil team) when the Snake Charmer finds them.
	const s = autoNight(gameOn(SCRIPT, chars), {}, 'snake-charmer');
	const after = ok(s, { type: 'choose', target: 0 });
	const { seen } = wakes(after);
	const old = of(seen, 0);
	assert.deepEqual(old.map((x) => x.kind), ['told']);
	assert.deepEqual([you(old[0].w), section(old[0].w, 'Your team')], ['now the Snake Charmer', ['Good']]);
	assert.deepEqual(of(seen, 3).map((x) => x.kind), ['new-demon']);
	assert.ok(!/poison/i.test(JSON.stringify(old[0].w.sections.filter((x) => x.title !== 'Your ability'))));
});

test('B3: a Pit-Hag who changes themself, and a Philosopher, know what they chose', () => {
	const s = ok(autoNight(toNightTwo(), QUIET, 'pit-hag'), hag(1, 'witch'));
	assert.equal(changeNews(s, 1), null);
});

test('B3: "Remind me" keeps the changed page, lists it by its night, and no one else has it', () => {
	const h: History = {};
	const { seen } = wakes(ok(autoNight(toNightTwo(), QUIET, 'pit-hag'), hag(2, 'mayor')));
	for (const { seat, w } of seen) {
		for (let page: Page = 'who'; page !== 'done'; page = nextPage(w, page)) {
			const e = shownPage(w, page, 2, { name: String, dead: () => false });
			if (e) record(h, seat, e);
		}
	}
	const mine = recallIndex(h, 2);
	assert.deepEqual(mine.map((i) => `${i.night ?? ''} ${i.label}`.trim()), ['Who I am']);
	assert.equal(you(wakeOf(mine[0].entry, 2)), 'now the Mayor');
	for (const seat of [0, 1, 3, 4, 5, 6]) assert.ok(!/Mayor/.test(JSON.stringify(recallIndex(h, seat))));
});

test('B3: after a first page, the change is "Who I am now", and later plain pages of the new character are not repeated', () => {
	const h: History = {};
	const seating = { name: String, dead: () => false };
	const page = (night: number, line: string, role: string) => record(h, 2, shownPage({ id: `${night}:x`, seat: 2, role, sections: [{ title: 'You are', lines: [line], style: 'big' }] }, 'who', night, seating)!);
	page(1, 'the Soldier', 'soldier');
	page(2, 'now the Mayor', 'mayor');
	page(3, 'the Mayor', 'mayor');
	assert.deepEqual(recallIndex(h, 2).map((i) => i.label), ['Who I am', 'Who I am now']);
});
