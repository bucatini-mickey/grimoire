/**
 * audit-clockmaker.test.ts - audit C1: with a Spy or Recluse about, the Clockmaker may be told a distance some
 * player who counts as a Minion really sits at, and no number in between.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customScriptId, judgeInfo } from '../src/core/index.ts';
import { gameOn } from './helpers.ts';

test('C1: only distances that a registration can give are true', () => {
	const script = customScriptId(['clockmaker', 'chef', 'empath', 'soldier', 'washerwoman', 'mayor', 'recluse', 'spy', 'imp']);
	// Round the table of eight: the Imp, the Recluse beside it, the Spy opposite at four.
	const s = gameOn(script, ['imp', 'recluse', 'clockmaker', 'chef', 'spy', 'empath', 'soldier', 'mayor']);
	const told = (value: number) => judgeInfo(s, 2, 'clockmaker', { kind: 'number', value });
	// As the Imp: the Recluse at 1 or the Spy at 4. As the Recluse registering as the Demon: the Spy at 3.
	for (const v of [1, 3, 4]) assert.equal(told(v).wellFormed && told(v).truthful, true, `${v}`);
	assert.equal(told(2).wellFormed && told(2).truthful, false);
});
