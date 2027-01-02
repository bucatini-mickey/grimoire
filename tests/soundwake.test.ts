/** A phone whose sound is held (the microphone being asked for) must not save up presses and burst them out. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const started: number[] = [];
let wake: (() => void)[] = [];
class Fake {
	state = 'suspended'; currentTime = 0; destination = {};
	resume() { return new Promise<void>((ok) => { if (this.state === 'running') ok(); else wake.push(() => { this.state = 'running'; ok(); }); }); }
	createBuffer(_: number, n: number) { const d = [new Float32Array(n), new Float32Array(n)]; return { getChannelData: (i: number) => d[i] }; }
	createGain() { return { gain: { value: 0, setTargetAtTime() {} }, connect(x: unknown) { return x; } }; }
	createBufferSource() { return { playbackRate: { value: 1 }, connect(x: unknown) { return x; }, start: (t: number) => { started.push(t); }, stop() {} }; }
}
Object.assign(globalThis, { AudioContext: Fake });
Object.defineProperty(globalThis, 'navigator', { value: { userActivation: { hasBeenActive: true } }, configurable: true });
const { sound } = await import('../src/town/sounds.ts');
const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
const waken = async () => { for (const w of wake.splice(0)) w(); await rest(5); };

test('presses while the sound is held are not saved up', async () => {
	for (let i = 0; i < 4; i++) { sound('page'); await rest(90); }
	await rest(160);
	await waken();
	assert.equal(started.length, 0, 'long past: nothing bursts out');
	sound('page');
	assert.equal(started.length, 1, 'awake again, a press sounds once');
});
