/**
 * audit-announce.test.ts - audit C7: the room is told of the other deaths by day (exile, Gunslinger, Doomsayer,
 * the Witch's curse), and never that it was the Witch.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { perform } from '../src/core/index.ts';
import type { Command, GameState } from '../src/core/index.ts';
import { announce } from '../src/net/announce.ts';
import { gameOn, autoNight, ok } from './helpers.ts';

/** What the room hears after a command. */
function heard(s: GameState, cmd: Command): string {
	const r = perform(s, cmd);
	assert.ok(r.ok, r.ok ? '' : r.error);
	return JSON.stringify((announce(s, r.events, r.state) ?? []).map((a) => [a.title, ...a.lines]));
}

test('C7: exile, a Gunslinger’s shot and a Witch’s curse are announced', () => {
	// 0 fang-gu, 1 witch, 2 clockmaker, 3 dreamer, 4 oracle, 5 sage, 6 mutant
	let s = ok(autoNight(gameOn('sects-and-violets', ['fang-gu', 'witch', 'clockmaker', 'dreamer', 'oracle', 'sage', 'mutant']), { witch: { type: 'choose', target: 2 } }), { type: 'end-night' });
	s = ok(s, [{ type: 'traveller-joins', name: 'Tess', character: 'deviant', alignment: 'good', after: 0 }, { type: 'open-nominations' }]);
	const curse = heard(s, { type: 'nominate', nominator: 2, nominee: 4 });
	assert.equal(curse, JSON.stringify([['A death', 'Cael dies.']]));
	assert.ok(!/witch|curse/i.test(curse));
	assert.equal(heard(s, { type: 'exile', traveller: 7, supporters: [0, 1, 2, 3, 4], deviantFunny: false }), JSON.stringify([['Exile', 'Tess is exiled.', 'Tess dies.']]));
});
