/**
 * outline.test.ts - a game in short, read off its event log: rounds, deaths, the execution, the winner, and what
 * each player started as.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outlineOf } from '../src/core/index.ts';
import type { GameEvent } from '../src/core/index.ts';
import { game, ok, playNight, trace } from './helpers.ts';

// 0 Ada imp, 1 Bram poisoner, 2 Cael virgin, 3 Dorn slayer, 4 Esme saint, 5 Fenn mayor, 6 Gwen butler, 7 Hal chef
const chars = ['imp', 'poisoner', 'virgin', 'slayer', 'saint', 'mayor', 'butler', 'chef'];

function played() {
	const events: GameEvent[] = [];
	trace.into = events;
	try {
		let s = playNight(game(chars), { butler: { type: 'choose', target: 7 }, poisoner: { type: 'choose', target: 1 } });
		s = ok(s, [{ type: 'nominate', nominator: 7, nominee: 3 }, { type: 'vote', voters: [0, 1, 2, 4] }, { type: 'end-day' }]);
		s = playNight(s, { imp: { type: 'choose', target: 2 } });
		return { s, events };
	} finally { trace.into = null; }
}

test('OUTLINE: rounds in order, the execution, the night kill, and who started as what', () => {
	const { s, events } = played();
	const o = outlineOf(s, events);
	assert.equal(o.winner, null, 'not over yet');
	assert.deepEqual(o.rounds.map((r) => `${r.kind[0]}${r.n}`), ['n1', 'd1', 'n2', 'd2']);
	const d1 = o.rounds[1];
	assert.equal(d1.executed, 3, 'Dorn the Slayer was executed');
	assert.equal(d1.nominations, 1);
	assert.deepEqual(d1.died, [{ seat: 3, cause: 'execution' }]);
	assert.equal(o.nights, 2);
	assert.equal(o.days, 2);
	const dorn = o.players.find((p) => p.seat === 3)!;
	assert.equal(dorn.alive, false);
	assert.deepEqual(dorn.fate, { when: 'D1', cause: 'execution' });
	assert.equal(o.players[0].started, 'imp');
	assert.equal(o.players[0].alive, true);
});

test('OUTLINE: the winner and the reason when the game ends', () => {
	const events: GameEvent[] = [];
	trace.into = events;
	try {
		let s = playNight(game(chars), { butler: { type: 'choose', target: 7 }, poisoner: { type: 'choose', target: 1 } });
		s = ok(s, [{ type: 'nominate', nominator: 7, nominee: 4 }, { type: 'vote', voters: [0, 1, 2, 3] }, { type: 'end-day' }]);
		assert.equal(s.phase.kind, 'over', 'the Saint was executed');
		const o = outlineOf(s, events);
		assert.equal(o.winner, 'evil');
		assert.match(o.reason ?? '', /Saint/);
	} finally { trace.into = null; }
});
