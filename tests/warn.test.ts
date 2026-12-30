/** warn.test.ts - what cannot be taken back is said before it is done, and what a bot tells you can be noted in one tap. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wakeRows } from '../src/ui/wakepages.ts';
import type { Button, Row } from '../src/ui/ascii.ts';
import type { Wake } from '../src/net/views.ts';

const page = (role: string, picks: number[], dead: number[] = []) => {
	const w: Wake = { id: 'w', seat: 0, role, sections: [], pick: { prompt: 'Choose.', count: 1, allowed: [0, 1, 2] } as Wake['pick'] };
	const rows: Row[] = wakeRows(w, 'pick', picks, { go() {}, toggle() {}, confirm() {}, finish() {}, ending: 'own-phone', name: (id) => ['Ann', 'Bo', 'Cy'][id], deadAtDusk: (id) => dead.includes(id), worn: (id) => (id === 1 ? { pic: 'chef' } : {}) });
	const plain = rows.flatMap((r) => (r.plain ? [r.plain] : []));
	const buttons = plain.flatMap((p) => (p.k === 'buttons' ? p.buttons : p.k === 'feet' ? [...p.back, ...p.on] : [])) as Button[];
	return { warn: plain.flatMap((p) => (p.k === 'warn' ? [p.text] : [])), labels: buttons.map((b) => b.label), of: buttons.map((b) => b.of?.pic) };
};

test('an Imp who points at themselves is told what it means before confirming', () => {
	const self = page('imp', [0]);
	assert.match(self.warn.join(), /You will die, and a Minion becomes the Imp/);
	assert.ok(self.labels.includes('Yes, choose myself'));
	assert.deepEqual(page('imp', [1]).warn, []);
	assert.ok(page('imp', [1]).labels.includes('Confirm'));
});
test('a Demon who points at the dead is told so; nobody else is warned of anything', () => {
	assert.match(page('imp', [2], [2]).warn.join(), /Cy is already dead/);
	assert.deepEqual(page('fortune-teller', [0]).warn, []);
	assert.deepEqual(page('ravenkeeper', [2], [2]).warn, []);
});
test('whoever is chosen wears the chooser\u2019s own notes', () => assert.ok(page('imp', []).of.includes('chef')));
