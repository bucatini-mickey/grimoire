// A reload of the Storyteller's page part-way through a night step: what is kept, and what comes back.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toKeep, toRestore, type NightScreen, type SentPages } from '../src/net/nightheld.ts';

const screen = (over: Partial<NightScreen> = {}): NightScreen => ({ remote: null, held: null, picks: [], info: null, override: false, asking: false, ...over });
const sent: SentPages = { wakeId: '2:gambler:6', seat: 6, answered: false, send: 'abc', wake: { id: '2:gambler:6', seat: 6, role: 'gambler', sections: [] } };
const reload = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));

test('a choice not yet answered comes back after a reload', () => {
	const kept = reload(toKeep('2:gambler:6', screen({ held: { wakeId: '2:gambler:6', picks: [4] }, picks: [4] })));
	assert.deepEqual(toRestore('2:gambler:6', kept).held?.picks, [4]);
});

test('pages still out on a phone come back, so the answer from it is still taken', () => {
	const kept = reload(toKeep('2:gambler:6', screen({ remote: sent })));
	assert.deepEqual(toRestore('2:gambler:6', kept).sent, sent);
});

test('nothing is kept or brought back for another step, or with no step in hand', () => {
	const s = screen({ remote: sent, held: { wakeId: '2:gambler:6', picks: [4] }, picks: [4] });
	assert.equal(toKeep('2:imp:3', s), undefined);
	assert.equal(toKeep(null, s), undefined);
	const kept = toKeep('2:gambler:6', s);
	assert.deepEqual(toRestore('2:imp:3', kept), {});
	assert.deepEqual(toRestore(null, kept), {});
	assert.deepEqual(toRestore('2:gambler:6', undefined), {});
});

test('a question on the screen, or a cancelled one, does not wipe the choice', () => {
	const held = { wakeId: '2:imp:3', picks: [0] };
	assert.deepEqual(toKeep('2:imp:3', screen({ held, asking: true }))?.held?.picks, [0]);
	assert.deepEqual(toKeep('2:imp:3', screen({ held }))?.held?.picks, [0]);
});

test('the Storyteller changing who was pointed at, and the answer settled on, are kept', () => {
	const held = { wakeId: '1:fortune-teller:2', picks: [0, 1] };
	const info = { kind: 'yesno', yes: true } as never;
	const kept = toKeep('1:fortune-teller:2', screen({ held, picks: [0, 3], info, override: true }));
	assert.deepEqual(kept?.held, { wakeId: '1:fortune-teller:2', picks: [0, 3], info, override: true });
});
