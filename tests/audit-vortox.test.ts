/**
 * audit-vortox.test.ts - under a working Vortox a drunk or poisoned Townsfolk is told something false too (official
 * wiki, Vortox, read 27 November 2026); the Drunk, who only thinks they are a Townsfolk, may be told anything.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customScriptId, infoCandidates, isPoisoned } from '../src/core/index.ts';
import type { Info } from '../src/core/index.ts';
import { gameOn, autoNight, ok, refused } from './helpers.ts';

const SCRIPT = customScriptId(['chef', 'empath', 'clockmaker', 'soldier', 'washerwoman', 'drunk', 'poisoner', 'scarlet-woman', 'vortox']);
const num = (value: number): Info => ({ kind: 'number', value });

test('VORTOX: a poisoned Townsfolk is given only false information', () => {
	// 0 vortox, 1 poisoner, 2 chef, 3 empath, 4 soldier: one pair of evil neighbours is the truth.
	const s = autoNight(gameOn(SCRIPT, ['vortox', 'poisoner', 'chef', 'empath', 'soldier']), { poisoner: { type: 'choose', target: 2 } }, 'chef');
	assert.ok(isPoisoned(s, 2));
	refused(s, { type: 'tell', info: num(1) }, /must be told something false/);
	assert.ok(infoCandidates(s, 'chef', 2, []).every((c) => !c.truthful));
	ok(s, { type: 'tell', info: num(0) });
	ok(s, { type: 'tell', info: num(1), override: true });
});

test('VORTOX: the Drunk, who only thinks they are the Chef, may be told the truth', () => {
	// 0 vortox, 1 poisoner, 2 drunk (as the Chef), 3 empath, 4 soldier
	const s = autoNight(gameOn(SCRIPT, ['vortox', 'poisoner', 'drunk', 'empath', 'soldier'], { drunkBelieves: 'chef' }), { poisoner: { type: 'choose', target: 4 } }, 'chef');
	ok(s, { type: 'tell', info: num(1) });
	ok(s, { type: 'tell', info: num(0) });
});
