import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import { fisherAdvice, savantPairs, savantStatements } from '../src/ui/helpers.ts';

function game() {
	const r = G.performAll(G.replay([]), [
		{ type: 'create', names: ['Ada', 'Bram', 'Cora', 'Dev', 'Ella'], scriptId: 'laissez-un-faire' },
		{ type: 'assign', characters: ['savant', 'balloonist', 'widow', 'leviathan', 'mutant'], bluffs: ['fisherman', 'artist', 'cult-leader'], allowNonstandard: true }
	] as G.Command[]);
	assert.ok(r.ok, r.ok ? '' : r.error);
	return r.state;
}

test('Laissez un Faire, with the Amnesiac: six Townsfolk, two Outsiders, two Minions, the Leviathan', () => {
	const s = G.getScript('laissez-un-faire');
	const n = (t: string) => s.characters.filter((c) => c.team === t).length;
	assert.deepEqual([n('townsfolk'), n('outsider'), n('minion'), n('demon')], [6, 2, 2, 1]);
});

test('the Savant: one true and one false, both false under the Vortox, anything when sick; never the same thing twice', () => {
	const st = game();
	let offered = 0;
	for (let seed = 1; seed < 40; seed++) {
		const all = savantStatements(st, 0, seed);
		assert.equal(all.find((x) => x.true && x.text.includes('Outsider'))?.text, 'There is 1 Outsider in play.');
		assert.ok(all.some((x) => x.true && x.text === 'The Demon sits 2 seats from you.'));
		assert.ok(!all.some((x) => /sits (0|3) seats/.test(x.text)), 'no distance nobody could sit at');
		for (const must of ['truth', 'lie', 'any'] as const) {
			const by = savantPairs(st, 0, seed, must), pairs = G.LEANS.flatMap((l) => by[l]);
			assert.ok(pairs.length);
			offered += must === 'truth' ? G.LEANS.filter((l) => by[l].length).length : 0;
			for (const p of pairs) {
				assert.notEqual(p.says[0].text, p.says[1].text);
				if (must === 'truth') assert.deepEqual(p.says.map((x) => x.true).sort(), [false, true]);
				if (must === 'lie') assert.ok(p.says.every((x) => !x.true));
			}
		}
	}
	assert.ok(offered / 39 > 2.5, 'most days there is something of each kind');
});

test('the Fisherman: honest advice to the healthy, misleading only when it may be', () => {
	const st = game();
	for (let seed = 1; seed < 20; seed++) {
		const honest = fisherAdvice(st, 0, seed, 'truth');
		assert.ok(G.LEANS.every((l) => honest[l].length));
		assert.ok(!G.LEANS.flatMap((l) => honest[l]).some((a) => /Misleading/.test(a.why)));
		assert.ok(fisherAdvice(st, 0, seed, 'any').evil.some((a) => /Misleading/.test(a.why)));
		assert.ok(G.LEANS.flatMap((l) => fisherAdvice(st, 0, seed, 'lie')[l]).length > 1);
	}
});

test('a made-up ability: every answer worked out, the true ones marked, as the Recluse and the Spy may register', () => {
	const r = G.performAll(G.replay([]), [
		{ type: 'create', names: ['Ada', 'Bram', 'Cora', 'Dev', 'Ella', 'Fay', 'Gus'] },
		{ type: 'assign', characters: ['washerwoman', 'imp', 'recluse', 'chef', 'spy', 'monk', 'empath'], bluffs: ['mayor', 'saint', 'virgin'], allowNonstandard: true }
	] as G.Command[]);
	assert.ok(r.ok, r.ok ? '' : r.error);
	const s = r.state, truths = (rule: Partial<G.Rule>, chosen: number[] = [], to = 0) => G.outcomes(s, { when: 'night', who: 'two', what: 'evil', how: 'any', ...rule }, to, chosen).filter((o) => o.truthful).map((o) => o.text).sort();
	assert.deepEqual(truths({}, [1, 3]), ['Yes']);
	assert.deepEqual(truths({}, [3, 5]), ['No']);
	assert.deepEqual(truths({}, [2, 3]), ['No', 'Yes']);
	assert.deepEqual(truths({ how: 'count' }, [1, 2]), ['1', '2']);
	assert.deepEqual(truths({ who: 'neighbours', how: 'count' }), ['1']);
	assert.deepEqual(truths({ how: 'far', what: 'demon' }), ['1']);
	assert.deepEqual(truths({ how: 'far', what: 'demon' }, [], 5), ['3'], 'the Imp is 3 off; the Recluse, 3 as well');
	assert.deepEqual(truths({ how: 'way', what: 'demon' }), ['Clockwise']);
	assert.deepEqual(truths({ who: 'dead', how: 'which' }), ['None of them']);
	assert.deepEqual(truths({ who: 'one', how: 'character' }, [3]), ['Dev is the Chef']);
	assert.deepEqual(G.outcomes(s, { when: 'night', who: 'two', what: 'evil', how: 'any' }, 0, [1]), [], 'waits for both');
});

test('every rule that can be built says itself plainly and comes to an answer', () => {
	const st = game(), said = new Set<string>();
	for (const when of Object.keys(G.RULE_WHEN)) for (const who of Object.keys(G.RULE_WHO)) for (const what of Object.keys(G.RULE_WHAT)) for (const how of Object.keys(G.RULE_HOW)) {
		const rule = { when, who, what, how } as G.Rule, text = G.sayRule(rule);
		assert.match(text, /^[A-Z].*\.$/); assert.doesNotMatch(text, /undefined/); said.add(text);
		const out = G.outcomes(st, rule, 0, [1, 2, 3].slice(0, G.ruleChooses(rule)));
		assert.ok(out.some((o) => o.truthful), text);
	}
	assert.ok(said.size > 300);
	assert.ok(G.READY_RULES.length >= 15 && G.READY_RULES.every((x) => x.rule || x.text));
});
