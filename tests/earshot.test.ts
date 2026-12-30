/** Voices in the village: only those near are heard, and what evil is told of its own is what is marked for them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Speaker } from '../src/bots/speech.ts';
import { toldEvil } from '../src/net/views.ts';

const g = globalThis as Record<string, unknown>;
type U = { text: string; volume: number; onend?: () => void };
function device() {
	const said: U[] = []; let now: U | null = null;
	g.SpeechSynthesisUtterance = class { text: string; volume = 1; constructor(t: string) { this.text = t; } };
	g.speechSynthesis = { getVoices: () => [], addEventListener() {}, cancel() { now = null; }, speak(u: U) { now = u; said.push(u); } };
	return { said, end: () => { const u = now; now = null; u?.onend?.(); }, quiet: () => !now };
}

test('who is out of earshot when their turn comes is not heard', () => {
	const d = device(), s = new Speaker(); let far = 1;
	s.say({ who: 'holmes', text: 'First', tell: 0, loud: () => 1 });
	s.say({ who: 'alice', text: 'Second', tell: 0, loud: () => far });
	s.say({ who: 'duke', text: 'Third', tell: 0, loud: () => 0.5 });
	far = 0; d.end();
	assert.deepEqual(d.said.map((u) => u.text), ['First', 'Third']);
	assert.equal(d.said[1].volume, 0.5);
	s.hush();
});

test('walking away from somebody leaves them behind in the middle of a word', () => {
	const d = device(), s = new Speaker(); let loud = 1;
	s.say({ who: 'holmes', text: 'A long story', tell: 0, loud: () => loud });
	s.heed(); assert.equal(d.quiet(), false);
	loud = 0; s.heed(); assert.equal(d.quiet(), true); assert.equal(s.busy, false);
	delete g.speechSynthesis; delete g.SpeechSynthesisUtterance;
});

test('the evil are known by what the wake said, and nothing else tells of them', () => {
	const wake = (title: string, who: string[]) => ({ sections: [{ title, lines: who }] });
	assert.equal(typeof toldEvil, 'function');
	assert.deepEqual(toldEvil(wake('Nothing of the kind', ['A']) as never), []);
});
