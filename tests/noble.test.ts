import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customScriptId, emptyState, infoCandidates, isModelled, judgeInfo, nextStep, nightSteps, suggestInfo, trio } from '../src/core/index.ts';
import type { GameState } from '../src/core/index.ts';
import { wakeFor } from '../src/net/views.ts';
import { NAMES, ok, refused } from './helpers.ts';

const SCRIPT = customScriptId(['noble', 'chef', 'empath', 'monk', 'soldier', 'slayer', 'virgin', 'mayor', 'drunk', 'recluse', 'spy', 'poisoner', 'baron', 'imp']);

/** A game at its first night with exactly these characters round the table. */
function table(characters: string[], drunkBelieves?: string): GameState {
	const bluffs = characters.length >= 7 ? ['chef', 'empath', 'virgin'] : [];
	return ok(emptyState(), [
		{ type: 'create', names: NAMES.slice(0, characters.length), scriptId: SCRIPT },
		{ type: 'assign', characters, bluffs, drunkBelieves, redHerring: null, allowNonstandard: true },
		{ type: 'begin' }
	]);
}
// 0 Ada noble, 1 Bram imp, 2 Cael poisoner, 3 Dorn slayer, 4 Esme monk, 5 Fenn soldier, 6 Gwen mayor
const base = () => table(['noble', 'imp', 'poisoner', 'slayer', 'monk', 'soldier', 'mayor']);
/** The Poisoner has chosen (Esme) and the Demon has woken: the Noble is next. */
const atNoble = () => ok(base(), [{ type: 'choose', target: 4 }, { type: 'acknowledge' }]);

test('the book runs the Noble: they wake to be told three players', () => {
	assert.ok(isModelled('noble'));
	assert.equal(nightSteps(base())[0].kind, 'poisoner');
	assert.equal(nextStep(atNoble())!.kind, 'noble');
	refused(atNoble(), { type: 'acknowledge' }, /needs "tell"/);
});

test('three players, exactly one of them evil', () => {
	const s = atNoble();
	assert.equal(judgeInfo(s, 0, 'noble', trio(1, 3, 4)).truthful, true);
	assert.equal(judgeInfo(s, 0, 'noble', trio(1, 2, 3)).truthful, false, 'two evil');
	assert.equal(judgeInfo(s, 0, 'noble', trio(3, 4, 5)).truthful, false, 'none evil');
	assert.equal(judgeInfo(s, 0, 'noble', trio(0, 1, 3)).wellFormed, false, 'not themselves');
	assert.equal(judgeInfo(s, 0, 'noble', trio(1, 3, 3)).wellFormed, false, 'three different players');
	refused(s, { type: 'tell', info: trio(3, 4, 5) }, /neither drunk nor poisoned/);
	ok(s, { type: 'tell', info: trio(1, 3, 4) });
});

test('the page they are shown names all three', () => {
	const s = atNoble();
	const w = wakeFor(s, nextStep(s)!, trio(5, 1, 3));
	assert.deepEqual(w.info, [{ title: 'One of these is evil', lines: ['Bram', 'Dorn', 'Fenn'], style: 'big' }]);
});

test('the answers offered to a healthy Noble are all true; a poisoned one is offered false ones too', () => {
	const healthy = infoCandidates(atNoble(), 'noble', 0);
	assert.ok(healthy.length >= 2 && healthy.every((c) => c.truthful && c.info.kind === 'trio'));
	assert.equal(judgeInfo(atNoble(), 0, 'noble', suggestInfo(atNoble(), 'noble', 0)!).truthful, true);
	const poisoned = ok(base(), [{ type: 'choose', target: 0 }, { type: 'acknowledge' }]);
	assert.ok(infoCandidates(poisoned, 'noble', 0).some((c) => !c.truthful));
	ok(poisoned, { type: 'tell', info: trio(3, 4, 5) });
});

test('the Drunk who thinks they are the Noble may be told anything', () => {
	const s = ok(table(['drunk', 'imp', 'poisoner', 'slayer', 'monk', 'soldier', 'mayor'], 'noble'), [{ type: 'choose', target: 4 }, { type: 'acknowledge' }]);
	assert.equal(nextStep(s)!.kind, 'noble');
	ok(s, { type: 'tell', info: trio(3, 4, 5) });
});

test('the Spy may count as good and the Recluse as evil', () => {
	// 0 Ada noble, 1 Bram imp, 2 Cael spy, 3 Dorn recluse, 4 Esme monk, 5 Fenn soldier, 6 Gwen mayor
	const s = ok(table(['noble', 'imp', 'spy', 'recluse', 'monk', 'soldier', 'mayor']), { type: 'acknowledge' });
	assert.equal(judgeInfo(s, 0, 'noble', trio(1, 2, 4)).truthful, true, 'the Imp, and the Spy passing as good');
	assert.equal(judgeInfo(s, 0, 'noble', trio(3, 4, 5)).truthful, true, 'the Recluse as the evil one');
	assert.equal(judgeInfo(s, 0, 'noble', trio(1, 3, 4)).truthful, true, 'the Recluse registering as himself');
	for (const c of infoCandidates(s, 'noble', 0)) assert.ok(c.truthful, c.why);
});
