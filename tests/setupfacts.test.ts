/** How many of each to look for, as the script's page tells every player: from the script and the head count alone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { baseComposition, getScript, setupFacts } from '../src/core/index.ts';
import * as G from '../src/core/index.ts';
import * as V from '../src/net/views.ts';

const ids = (s: string) => getScript(s).characters.map((c) => c.id);
test('the usual numbers, and what the Baron would make of them', () => {
	const f = setupFacts(ids('trouble-brewing'), 9);
	assert.deepEqual(f.counts, baseComposition(9));
	assert.deepEqual(f.changes, [{ name: 'Baron', text: '4 Outsiders' }]);
	assert.equal(setupFacts(ids('trouble-brewing'), 7).changes[0].text, '2 Outsiders');
});
test('one more or one fewer, never fewer than none', () => {
	const at = (n: number) => Object.fromEntries(setupFacts(['godfather', 'fang-gu', 'vigormortis', 'mutant', 'sweetheart', 'barber', 'klutz'], n).changes.map((c) => [c.name, c.text]));
	assert.deepEqual(at(8), { Godfather: '0 or 2 Outsiders'.replace('0', 'no'), 'Fang Gu': '2 Outsiders', Vigormortis: 'no Outsiders' });
	assert.equal(at(7)['Vigormortis'], 'no Outsiders');
	assert.equal(at(9)['Godfather'], '1 or 3 Outsiders');
});
test('a script short of Outsiders has no more than it has; an odd number of players has no numbers', () => {
	assert.equal(setupFacts(['baron', 'saint', 'butler', 'imp'], 9).changes[0].text, '2 Outsiders');
	const none = setupFacts(ids('trouble-brewing'), 3);
	assert.equal(none.counts, null); assert.match(none.changes[0].text, /\+2 Outsiders/);
});
test('it is the same whoever is in play', () => {
	const deal = (characters: string[]) => { const r = G.performAll(G.emptyState(), [{ type: 'create', names: ['A', 'B', 'C', 'D', 'E', 'F', 'H'], scriptId: 'trouble-brewing' }, { type: 'assign', characters, bluffs: ['soldier', 'slayer', 'mayor'], redHerring: 0, allowNonstandard: true } as never]); assert.ok(r.ok, r.ok ? '' : r.error); return r.state; };
	const a = V.publicView(deal(['washerwoman', 'empath', 'monk', 'chef', 'virgin', 'poisoner', 'imp'])), b = V.publicView(deal(['washerwoman', 'empath', 'monk', 'saint', 'butler', 'baron', 'imp']));
	assert.deepEqual(a, b);
});
