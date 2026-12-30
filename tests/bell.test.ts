/** bell.test.ts - the sounds: each is made, dies away by its end, is never clipped, and none marks a waking. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asFirst, atNight, CAST, heardFromSeat, heardHere, mainPhone, pickSound, setVolume, choicesOf, made, MOMENTS, NONE, ORDER, picked, RATE, volume, inVillage } from '../src/town/sounds.ts';

test('SOUNDS: every one is made, heard at once, unclipped, and silent by its end', () => {
	for (const m of ORDER) for (const { id } of choicesOf(m)) {
		if (id === NONE) { assert.equal(made(m, id), null); continue; }
		const ears = made(m, id)!, what = `${m} ${id}`;
		for (const e of ears) {
			let top = 0, early = 0, late = 0;
			e.forEach((v, i) => { assert.ok(Number.isFinite(v), what); const a = Math.abs(v); if (a > top) top = a; if (i < RATE * 0.35 && a > early) early = a; if (i > e.length - RATE * 0.01 && a > late) late = a; });
			assert.ok(top > 0.05 && top <= 0.95, `${what} peaks at ${top}`);
			assert.ok(early > top * 0.1, `${what} begins at once`);
			assert.ok(late < 0.02, `${what} ends in silence (${late})`);
		}
	}
});
test('BELL: many partials, the hum outlasting the clang; a stroke rings on for seconds', () => {
	assert.ok(CAST.length >= 10);
	assert.ok(CAST[0][2] >= CAST.at(-1)![2] * 10, 'the lowest rings longest');
	const e = made('bell', 'church')![0], loud = (at: number) => { let s = 0; for (let i = 0; i < RATE / 5; i++) s += e[Math.floor(at * RATE) + i] ** 2; return Math.sqrt(s / (RATE / 5)); };
	assert.ok(loud(2) > loud(0) * 0.08, 'still ringing after two seconds');
	assert.ok(loud(0) > loud(1) && loud(1) > loud(3), 'and dying away');
});
test('SOUNDS: each moment begins with one of its own; quiet everywhere; nothing for a waking', () => {
	for (const m of ORDER) assert.ok(choicesOf(m).some((c) => c.id === picked(m)), m);
	assert.equal(volume(), 1);
	assert.ok(!ORDER.some((m) => /wake|woken|your turn/i.test(m + MOMENTS[m].label + MOMENTS[m].about.replace('When the town wakes.', ''))));
});
test('SOUNDS: what they begin as', () => {
	assert.deepEqual(Object.fromEntries(ORDER.map((m) => [m, picked(m)])), { bell: 'great', night: 'dusk', dawn: 'matins', death: 'drum', nominate: 'gavel', tick: 'wood', hand: 'tap', end: 'horns', word: 'knock', door: 'bolt', steps: 'earth', page: 'quill' });
	pickSound('bell', 'knell'); setVolume(2); asFirst(); assert.equal(picked('bell'), 'great'); assert.equal(volume(), 1);
});
test('SOUNDS: round a table only the main phone sounds for everyone; at night no button or step gives anyone away', () => {
	assert.ok(!heardHere('death') && heardHere('hand') && heardHere('page'));
	inVillage(true); assert.ok(heardHere('death')); inVillage(false);
	atNight(true); assert.ok(!heardHere('page') && !heardHere('steps')); atNight(false);
	mainPhone(); assert.ok(heardHere('death'));
	heardFromSeat(true); assert.ok(!heardHere('steps') && !heardHere('death') && heardHere('page')); heardFromSeat(false);
});

test('each kind of sound has a volume of its own, full until it is turned down, and kept', async () => {
	const s = await import('../src/town/sounds.ts');
	s.asFirst();
	for (const k of Object.keys(s.KINDS) as (keyof typeof s.KINDS)[]) assert.equal(s.level(k), 1);
	assert.ok(s.isFirst());
	s.setLevel('bells', 1); s.setLevel('town', 0);
	assert.ok(s.level('bells') > 0 && s.level('bells') < 0.5); assert.equal(s.level('town'), 0); assert.equal(s.level('bots'), 1);
	assert.ok(!s.isFirst());
	s.asFirst(); assert.equal(s.level('town'), 1);
});
