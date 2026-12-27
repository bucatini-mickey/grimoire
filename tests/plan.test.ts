import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';

function game() {
	const r = G.performAll(G.replay([]), [
		{ type: 'create', names: ['Ada', 'Bram', 'Cora', 'Dev', 'Ella', 'Fay', 'Gus'] },
		{ type: 'assign', characters: ['empath', 'imp', 'chef', 'fortune-teller', 'poisoner', 'monk', 'undertaker'], bluffs: ['mayor', 'saint', 'virgin'], redHerring: 0 },
		{ type: 'begin' }
	] as G.Command[]);
	assert.ok(r.ok, r.ok ? '' : r.error);
	return r.state;
}
const poison = (s: G.GameState, target: number): G.GameState => ({ ...s, effects: [...s.effects, { kind: 'poisoned', target, by: 4, role: 'poisoner', until: 'dusk' } as G.Effect] });

test('planning ahead: those with something still to be told tonight, and none who have nothing', () => {
	const due = G.toPlan(game()).map((x) => x.kind);
	assert.ok(due.includes('empath') && due.includes('chef'));
	assert.ok(!due.includes('monk') && !due.includes('poisoner'));
	assert.deepEqual(G.toPlan(G.emptyState()), []);
});

test('by day it looks to the night to come, and leaves the game as it was', () => {
	const s = game(), day = { ...s, night: null, phase: { kind: 'day', n: 1 }, day: { n: 1, stage: 'discussion', nominations: [], block: null, executed: 2, deaths: [2], gossip: [] } } as unknown as G.GameState;
	const was = JSON.stringify(day), due = G.toPlan(day).map((x) => x.kind);
	assert.ok(due.includes('empath') && !due.includes('chef'), 'the Chef learns on the first night only');
	assert.equal(JSON.stringify(day), was);
});

test('a plan is used only if it may be said when the time comes', () => {
	const s = game(), all = G.infoCandidates(G.anyhow(s, 2), 'chef', 2);
	const right = all.find((c) => c.truthful)!, wrong = all.find((c) => !c.truthful)!;
	assert.ok(right && wrong, 'both kinds can be planned');
	assert.ok(G.planHolds(s, 'chef', 2, right.info).ok);
	const no = G.planHolds(s, 'chef', 2, wrong.info);
	assert.ok(!no.ok && /sober and healthy/.test(no.why));
	const sick = G.planHolds(poison(s, 2), 'chef', 2, wrong.info);
	assert.ok(sick.ok && !sick.truthful);
});
