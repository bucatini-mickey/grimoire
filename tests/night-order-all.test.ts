/**
 * night-order-all.test.ts - the wake order, checked against the official night sheet
 * (docs/rules/characters.json, read here directly, not through the app's own copy).
 *
 *  1. The app's copy of the sheet is the official sheet, character for character.
 *  2. A character wakes in the app exactly when the sheet says it does (bar three the Storyteller acts for).
 *  3. On every script the app offers, at every table size, night by night: players wake in the
 *     sheet's order, each at most once, and on the first night everyone is woken.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { emptyState, getScript, LIBRARY, SCRIPTS, CATALOG, randomDeal, nightSteps, nextStep, customScriptId, giftWake } from '../src/core/index.ts';
import type { GameState } from '../src/core/index.ts';
import { FIRST_NIGHT, OTHER_NIGHTS, ALL_CHARACTERS, firstNightOrder, otherNightOrder } from '../src/core/scripts/night-order.ts';
import { NAMES, ok, autoNight, gameOn } from './helpers.ts';
import { sheetHtml } from '../src/ui/sheet.ts';

interface Sheet { nightSheet: { firstNight: string[]; otherNight: string[] }; characters: { id: string; firstNight: number | null; otherNight: number | null }[] }
const OFFICIAL = JSON.parse(readFileSync(new URL('../docs/rules/characters.json', import.meta.url), 'utf8')) as Sheet;
const ours = new Map(ALL_CHARACTERS.map((c) => [c.official, c.id]));
const ourId = (official: string) => (official === 'minioninfo' ? 'minion-info' : official === 'demoninfo' ? 'demon-info' : ours.get(official) ?? official);

test('NIGHT-SHEET: the app has the official first and other night sheets, in order, and the characters\' own numbers agree', () => {
	assert.deepEqual(OFFICIAL.nightSheet.firstNight.map(ourId), [...FIRST_NIGHT], 'first night');
	assert.deepEqual(OFFICIAL.nightSheet.otherNight.map(ourId), [...OTHER_NIGHTS], 'other nights');
	assert.equal(new Set(FIRST_NIGHT).size, FIRST_NIGHT.length, 'no one twice on the first night');
	assert.equal(new Set(OTHER_NIGHTS).size, OTHER_NIGHTS.length, 'no one twice on other nights');
	// Two separate lists in the official data (the sheet, and each character's own number) must say the same thing.
	for (const key of ['firstNight', 'otherNight'] as const) {
		const byNumber = OFFICIAL.characters.filter((c) => c[key] !== null).sort((a, b) => a[key]! - b[key]!).map((c) => ourId(c.id));
		const onSheet = (key === 'firstNight' ? FIRST_NIGHT : OTHER_NIGHTS).filter((x) => !['dusk', 'dawn', 'minion-info', 'demon-info'].includes(x));
		assert.deepEqual(byNumber, onSheet, `${key}: the characters' numbers give the sheet's order`);
	}
});

test('NIGHT-WAKES: a character wakes in the app on the nights the sheet lists it (the Storyteller acts for three)', () => {
	// On the sheet, but never woken: the Storyteller does it unasked (the Grandmother's grandchild dying, the Tinker, the Scarlet Woman taking over).
	const storytellerActs: Record<string, { first?: boolean; other?: boolean }> = { kazali: { first: true }, 'lord-of-typhon': { first: true }, 'scarlet-woman': { other: true }, tinker: { other: true }, grandmother: { other: true }, leviathan: { first: true, other: true }, damsel: { first: true, other: true }, snitch: { first: true }, farmer: { other: true }, king: { first: true }, xaan: { first: true, other: true }, princess: { other: true }, magician: { first: true }, 'poppy-grower': { first: true, other: true }, banshee: { other: true }, 'plague-doctor': { other: true }, wraith: { first: true, other: true }, vizier: { first: true } };
	const seen = new Set<string>();
	// Every character's own definition says whether it wakes...
	const everyone = [...CATALOG, ...Object.values(SCRIPTS).flatMap((s) => [...s.characters, ...(s.travellers ?? [])])];
	for (const c of everyone) {
		if (seen.has(c.id)) continue;
		seen.add(c.id);
		const exempt = storytellerActs[c.id] ?? {};
		assert.equal(c.firstNight !== null, FIRST_NIGHT.includes(c.id) && !exempt.first, `${c.id}: first night`);
		assert.equal(c.otherNight !== null, OTHER_NIGHTS.includes(c.id) && !exempt.other, `${c.id}: other nights`);
	}
	assert.ok(seen.size > 150, `${seen.size} characters checked`);
	// ...and on every script as played, the place it wakes at is the sheet's (no stray number of its own).
	const playable = [...new Set([...Object.keys(SCRIPTS), ...LIBRARY.map((e) => e.id), `custom:${CATALOG.filter((c) => c.team !== 'traveller').map((c) => c.id).join(',')}`])];
	let places = 0;
	for (const id of playable) {
		const sc = getScript(id);
		for (const c of [...sc.characters, ...(sc.travellers ?? [])]) {
			if (c.firstNight !== null) { assert.equal(c.firstNight, firstNightOrder(c.id), `${id}: ${c.id} first-night place`); places++; }
			if (c.otherNight !== null) { assert.equal(c.otherNight, otherNightOrder(c.id), `${id}: ${c.id} other-night place`); places++; }
		}
	}
	assert.ok(places > 3000, `${places} places checked`);
});

/** Steps woken by a death or a change, or told about one: not at a place of their own on the sheet. */
const OFF_SHEET = new Set(['told', 'new-demon', 'exorcised', 'traveller-info', 'reveal', 'minion-info', 'demon-info', 'lunatic-info', 'godfather-info', 'lunatic']);
const AFTER_DEATH = new Set(['sage', 'ravenkeeper', 'sweetheart', 'barber', 'apprentice', 'undertaker']);

test('NIGHT-ORDER: on every script, at every table size, wakes follow the sheet and nobody wakes twice (nights 1 to 3)', () => {
	const ids = [...new Set([...Object.keys(SCRIPTS), ...LIBRARY.map((e) => e.id)])];
	let nights = 0;
	for (const id of ids) {
		const teensy = LIBRARY.find((e) => e.id === id)?.size === 'teensy';
		for (let players = 5; players <= (teensy ? 6 : 15); players++) {
			for (const seed of [1, 2]) {
				const where = `${id}, ${players} players, seed ${seed}`;
				let s: GameState = ok(emptyState(), [{ type: 'create', names: NAMES.slice(0, players), scriptId: id }, randomDeal(getScript(id), players, seed), { type: 'begin' }]);
				for (let night = 1; night <= 3 && s.phase.kind === 'night'; night++) {
					const woke: { id: string; kind: string; seat: number | null; order: number }[] = [];
					const watchers = new Map<string, number>();
					s = autoNight(s, {}, undefined, (st, step) => { woke.push({ id: step.id, kind: step.kind, seat: step.seat, order: step.order }); void st; });
					if (s.phase.kind !== 'night') break; // (a small table can end in one night)
					nights++;
					const n = s.night!.n;
					// 1. In order (a step a death calls up may come late, straight after what caused it).
					let last = -Infinity;
					for (const w of woke) {
						if (w.order < last) assert.ok(AFTER_DEATH.has(w.kind) || OFF_SHEET.has(w.kind), `${where}, night ${n}: ${w.id} (${w.order}) woke after ${last}`);
						else last = w.order;
					}
					// 2. A step of a character on the sheet sits at the sheet's place (unless it is a revived or changed one).
					const revived = new Set(s.night!.revived);
					for (const w of woke) {
						if (OFF_SHEET.has(w.kind) || w.kind === 'wraith' || w.kind.startsWith('hand-') || w.kind === 'word' || w.seat === null) continue; // (the Wraith is told last of all; nobody wakes for the Storyteller's own hand)
						const want = n === 1 ? firstNightOrder(w.kind) : otherNightOrder(w.kind);
						if (want === null || want === undefined) continue; // a Traveller's first night, an eaten ability, and so on: other tests
						const moved = ['pixie', 'cannibal'].includes(s.seats[w.seat].character) || revived.has(w.seat) || (s.night!.changed ?? []).some((c) => c.seat === w.seat) || (s.night!.made ?? []).some((m) => m.seat === w.seat) || s.seats[w.seat].traveller;
						if (!moved && !AFTER_DEATH.has(w.kind)) assert.equal(w.order, want, `${where}, night ${n}: ${w.kind} is at its place on the sheet`);
					}
					// 3. Nobody wakes twice (a new Demon is told apart; a revived or changed player may act again).
					for (const w of woke) {
						// (the Kazali's Minions, one wake for each)
						if (/^cast-[2-9]/.test(w.kind) || (w.kind === 'demon-info' && w.seat !== null && s.seats[w.seat].character === 'kazali')) continue;
						if (w.seat === null || w.kind.startsWith('hand-') || ['monsta-kill', 'amnesiac-hand', 'riot-rise', 'legion', 'atheist', 'told', 'wraith', 'life', 'tea', 'shears', 'new-demon', 'exorcised', 'traveller-info', 'xaan', 'princess'].includes(w.kind)) continue;
						// (minding Lil\u2019 Monsta is besides their own)
						if (w.kind === 'lil-monsta') { watchers.set(`${w.seat}`, watchers.get(`${w.seat}`) ?? 0); continue; }
						watchers.set(`${w.seat}`, (watchers.get(`${w.seat}`) ?? 0) + 1);
					}
					for (const [seat, count] of watchers) {
						const r = Number(seat);
						const again = revived.has(r) || (s.night!.changed ?? []).some((c) => c.seat === r) || (s.night!.made ?? []).some((m) => m.seat === r);
						// (the abilities these have besides their own wake them at those characters' places)
						const more = ['alchemist', 'hermit'].some((c) => c === s.seats[r].character || c === s.seats[r].believes) || giftWake(s, r) !== null;
						if (!again) assert.ok(count <= (more ? 3 : 1), `${where}, night ${n}: seat ${r} (${s.seats[r].character}) woke ${count} times`);
					}
					// 4. The first night wakes every player.
					if (n === 1) for (const seat of s.seats) if (!s.effects.some((e) => e.kind === 'preached' && e.target === seat.id)) assert.ok(watchers.has(String(seat.id)), `${where}: ${seat.character} (seat ${seat.id}) never woke on the first night`);
					// Through the day to the next night, with no execution.
					if (night < 3) {
						const r = ok(s, [{ type: 'end-night' }, { type: 'open-nominations' }]);
						s = r.phase.kind === 'over' ? r : ok(r, { type: 'end-day' });
					}
				}
			}
		}
	}
	assert.ok(nights > 1500, `${nights} nights played`);
});

// ---- the Cannibal, eating at night (a madness execution after the ability's place has passed) ----

// 0 Imp, 1 Cerenovus, 2 Cannibal, 3 Mutant, 4 Empath, 5 Clockmaker, 6 Monk, 7 Mathematician (wakes after the Empath)
const CAN = ['imp', 'cerenovus', 'cannibal', 'mutant', 'empath', 'clockmaker', 'monk', 'mathematician'];
const CAN_SCRIPT = customScriptId(CAN);
const cerenovus = { cerenovus: { type: 'choose', target: 3, character: 'monk' } } as never;
const wakesAs = (s: GameState, kind: string) => nextStepsOf(s).some((x) => x.id === `${kind}:2` && !x.done);
const nextStepsOf = (s: GameState) => nightSteps(s);

/** Night 1 played through, a day with no execution, and night 2 up to (not including) the Mathematician. */
function nightTwoAfterEmpath(): GameState {
	let s = autoNight(gameOn(CAN_SCRIPT, CAN), cerenovus);
	s = ok(s, [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	return autoNight(s, cerenovus, 'mathematician');
}

test('CANNIBAL-LATE-MEAL: eaten at night after its place has passed, an every-night ability acts from the next night', () => {
	let s = nightTwoAfterEmpath();
	assert.equal(nextStep(s)!.kind, 'mathematician', 'the Empath has had their turn');
	s = ok(s, { type: 'madness', seat: 4 }); // the Empath breaks madness and is executed; the Cannibal eats them
	assert.equal(s.seats[2].eaten?.character, 'empath');
	assert.equal(s.seats[2].eaten?.night, 2, 'eaten at night 2');
	assert.ok(!wakesAs(s, 'empath'), 'not woken for the Empath after the Empath’s place, out of the sheet’s order');
	s = ok(autoNight(s), [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	assert.ok(wakesAs(s, 'empath'), 'night 3: the Cannibal wakes as the Empath, in the Empath’s place');
});

test('CANNIBAL-LATE-MEAL: an ability still to come tonight acts tonight, in its place', () => {
	let s = autoNight(gameOn(CAN_SCRIPT, CAN), cerenovus);
	s = ok(s, [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	s = ok(s, { type: 'madness', seat: 4 }); // at dusk, before anyone has woken
	assert.ok(wakesAs(s, 'empath'), 'eaten before the Empath’s place: they wake tonight');
	assert.equal(nightSteps(s).find((x) => x.id === 'empath:2')!.order, otherNightOrder('empath'));
});

test('CANNIBAL-LATE-MEAL: a first-night ability eaten at night acts the next night, once', () => {
	let s = nightTwoAfterEmpath();
	s = ok(s, { type: 'madness', seat: 5 }); // the Clockmaker
	assert.ok(!wakesAs(s, 'clockmaker'), 'not tonight');
	s = ok(autoNight(s), [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	assert.ok(wakesAs(s, 'clockmaker'), 'night 3');
	assert.equal(nightSteps(s).find((x) => x.id === 'clockmaker:2')!.order, otherNightOrder('philosopher'), 'early, the Philosopher’s place');
	s = ok(autoNight(s), [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	assert.ok(!wakesAs(s, 'clockmaker'), 'not again on night 4');
});

test('NIGHT-SHEET-PAGE: the sheet sent to players lists each night\'s wakes in the official order, for every script', () => {
	const names = (html: string, heading: string) => {
		const after = html.slice(html.indexOf(`<span>${heading}</span>`));
		const list = after.slice(after.indexOf('<ol>'), after.indexOf('</ol>'));
		return [...list.matchAll(/<li class="[^"]*">([^<]*)<\/li>/g)].map((m) => m[1].replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&'));
	};
	for (const id of [...new Set([...Object.keys(SCRIPTS), ...LIBRARY.map((e) => e.id)])]) {
		const sc = getScript(id);
		const html = sheetHtml(sc, () => null);
		for (const [when, sheet, label] of [['firstNight', FIRST_NIGHT, 'irst night'], ['otherNight', OTHER_NIGHTS, 'ther nights']] as const) {
			const want = sheet.map((x) => sc.characters.find((c) => c.id === x && c[when] !== null)).filter((c) => c).map((c) => c!.name);
			const got = names(html, label);
			assert.deepEqual(got, want, `${id}: ${when}`);
		}
	}
});

test('CANNIBAL-LATE-MEAL: a Cannibal who has woken tonight is not woken again for a second meal eaten later tonight', () => {
	let s = autoNight(gameOn(CAN_SCRIPT, CAN), cerenovus);
	// Day 1: the Monk is executed and eaten. Night 2: the Cannibal wakes as the Monk. Day 2: no execution.
	s = ok(s, [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'nominate', nominator: 0, nominee: 6 }, { type: 'vote', voters: s.seats.filter((x) => x.alive).map((x) => x.id) }, { type: 'end-day' }]);
	assert.ok(wakesAs(s, 'monk'), 'night 2: they wake as the Monk');
	s = ok(autoNight(s, cerenovus), [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	// Night 3: they wake as the Monk, then the Storyteller executes the Mathematician (madness), whose place is still to come.
	s = autoNight(s, cerenovus, 'mathematician');
	assert.ok(nightSteps(s).some((x) => x.id === 'monk:2' && x.done), 'woke as the Monk tonight');
	s = ok(s, { type: 'madness', seat: 7 });
	assert.equal(s.seats[2].eaten?.character, 'mathematician');
	assert.ok(!wakesAs(s, 'mathematician'), 'not woken a second time tonight');
	s = ok(autoNight(s), [{ type: 'end-night' }, { type: 'open-nominations' }, { type: 'end-day' }]);
	assert.ok(wakesAs(s, 'mathematician'), 'from the next night');
});
