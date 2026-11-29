import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStep, nightSteps } from '../src/core/index.ts';
import { publicView, cardFor, logEntry, scriptSheet, wakeFor } from '../src/net/views.ts';
import { ALL_CHARACTERS } from '../src/core/index.ts';
import { game, ok, playNight } from './helpers.ts';

// 0 Ada imp, 1 Bram poisoner, 2 Cael drunk (thinks washerwoman), 3 Dorn empath, 4 Esme monk, 5 Fenn soldier, 6 Gwen fortune-teller
const base = () => game(['imp', 'poisoner', 'drunk', 'empath', 'monk', 'soldier', 'fortune-teller'], { drunkBelieves: 'washerwoman', redHerring: 4 });
/** The Poisoner has chosen (Esme): the Demon wakes next. */
const atDemon = () => ok(base(), { type: 'choose', target: 4 });

test('the public view never names a character', () => {
	const json = JSON.stringify(publicView(base()));
	for (const c of ['imp', 'Imp', 'poisoner', 'Poisoner', 'drunk', 'Drunk', 'empath', 'Empath', 'Monk']) {
		assert.ok(!json.includes(c), `public view mentions ${c}`);
	}
});

test('a player’s card is what they were told: the Drunk sees their pretend Townsfolk', () => {
	const s = base();
	assert.deepEqual(cardFor(s, 2)?.name, 'Washerwoman');
	assert.equal(cardFor(s, 2)?.team, 'good');
	assert.equal(cardFor(s, 0)?.name, 'Imp');
	assert.equal(cardFor(s, 0)?.team, 'evil');
});

test('a death in the night is not public until dawn', () => {
	let s = ok(playNight(base()), { type: 'end-day' });
	// Night 2: Poisoner, Monk, then the Imp kills Dorn.
	s = ok(s, [{ type: 'choose', target: 5 }, { type: 'choose', target: 6 }, { type: 'choose', target: 3 }]);
	assert.equal(s.seats[3].alive, false);
	assert.equal(publicView(s).seats[3].alive, true, 'still alive as far as the room knows');
	const ft = nextStep(s)!;
	assert.equal(ft.kind, 'fortune-teller');
	const w = wakeFor(s, ft);
	assert.ok(!JSON.stringify(w).includes('†'), 'the Fortune Teller sees no death marks');
	s = ok(s, [{ type: 'tell', info: { kind: 'fortune', players: [0, 1], yes: true } }, { type: 'end-night' }]);
	assert.equal(publicView(s).seats[3].alive, false, 'and known at dawn');
});

test('a wake shows only that player’s own role and what they are owed', () => {
	const s = atDemon();
	// Seven players: the Demon wakes to learn its Minion and bluffs.
	const demon = nextStep(s)!;
	assert.equal(demon.id, 'demon-info:0');
	const w = wakeFor(s, demon);
	assert.equal(w.role, 'imp');
	const titles = w.sections.map((x) => x.title);
	assert.ok(titles.includes('Your Minions') && titles.includes('Not in play'));
	assert.ok(!JSON.stringify(w).includes('Monk'), 'no other character named except bluffs');
	// The Poisoner, woken first, learns its Demon in its own wake and may choose anyone.
	const p = base();
	const pw = wakeFor(p, nextStep(p)!);
	assert.equal(pw.role, 'poisoner');
	assert.deepEqual(pw.sections.find((x) => x.title === 'Your Demon')?.lines, ['Ada']);
	assert.equal(pw.pick?.count, 1);
	assert.equal(pw.pick?.allowed.length, 7);
});

test('the Drunk wakes as who they think they are', () => {
	let s = ok(base(), [{ type: 'choose', target: 4 }, { type: 'acknowledge' }]);
	const step = nextStep(s)!;
	assert.equal(step.kind, 'washerwoman');
	const w = wakeFor(s, step, { kind: 'pair', players: [3, 4], character: 'empath' });
	assert.equal(w.role, 'washerwoman');
	assert.ok(!JSON.stringify(w).toLowerCase().includes('drunk'));
	assert.ok(w.info?.some((x) => x.lines.includes('Empath')));
	s = s; // the Storyteller records it as usual
});

test('the script sheet names characters, never a seat or who is which', () => {
	const json = JSON.stringify(scriptSheet(base()));
	for (const n of ['Ada', 'Bram', 'Cael', 'Dorn', 'Esme', 'Fenn', 'Gwen']) assert.ok(!json.includes(n), `sheet mentions ${n}`);
	assert.ok(json.includes('Empath'));
});

test('a player’s log holds only what their own wake showed them', () => {
	const s = base();
	const names = ['Ada', 'Bram', 'Cael', 'Dorn', 'Esme', 'Fenn', 'Gwen'];
	for (const step of nightSteps(s)) {
		const w = wakeFor(s, step);
		const e = JSON.stringify(logEntry(w, 1) ?? {});
		const seen = JSON.stringify(w);
		for (const c of ALL_CHARACTERS) if (e.includes(c.name)) assert.ok(seen.includes(c.name), step.kind + ' log names ' + c.name);
		for (const n of names) if (e.includes(n)) assert.ok(seen.includes(n), step.kind + ' log names ' + n);
	}
});

test('an evil Traveller’s wake is their own character and the Demon, and does not crash the pages', () => {
	let s = playNight(base());
	s = ok(s, [{ type: 'traveller-joins', name: 'Tess', character: 'gunslinger', alignment: 'evil', after: 0 }, { type: 'end-day' }]);
	const step = nightSteps(s).find((x) => x.kind === 'traveller-info');
	assert.ok(step, 'an evil Traveller wakes to learn the Demon');
	const w = wakeFor(s, step);
	assert.equal(w.role, 'gunslinger');
	assert.deepEqual(w.sections.find((x) => x.title === 'Your Demon')?.lines, ['Ada']);
});

test('the Demon’s bluffs have a page of their own, and a named character carries its id for the portrait', async () => {
	const { nextPage } = await import('../src/ui/wakepages.ts');
	const s = atDemon();
	const w = wakeFor(s, nextStep(s)!);
	const b = w.sections.find((x) => x.title === 'Not in play')!;
	assert.equal(b.roles?.length, b.lines.length);
	assert.deepEqual(b.roles, s.bluffs);
	assert.equal(nextPage(w, 'who'), 'bluffs');
	assert.equal(nextPage(w, 'bluffs'), 'done');
	// A wake with no bluffs (the Poisoner's) has no such page.
	const p = base();
	assert.equal(nextPage(wakeFor(p, nextStep(p)!), 'pick'), 'done');
});
