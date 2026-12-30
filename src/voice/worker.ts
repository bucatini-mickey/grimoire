/**
 * worker.ts - natural voices, made on the device: a small speech model run in a thread of its own, so that the game
 * never waits for it. Nothing anybody says leaves the machine; only the model itself is fetched, once, and kept.
 *
 * There are two: Kokoro (the more natural; its voices can be blended) and Piper's VCTK (a hundred British, Irish and
 * American readers, four times as quick). The first is timed on this machine, and the second used where it cannot keep up.
 */
import * as ort from 'onnxruntime-web/wasm';
import { phonemize } from 'phonemizer';
import { paced, toned } from './tone.ts';
import type { Tone } from './tone.ts';
import { accentOf, forKokoro, forPiper, said, signs } from './accent.ts';

export interface Voice extends Tone { /** Kokoro's voices and how much of each. */ mix: [string, number][]; /** Piper's reader. */ reader: number; speed: number; /** Where they are from: how they say their words (accent.ts). */ land: string }
export type ToVoice = { t: 'load'; engine?: 'kokoro' | 'piper'; wasm: string } | { t: 'say'; id: number; text: string; voice: Voice } | { t: 'drop'; id: number };
export type FromVoice = { t: 'progress'; got: number; of: number } | { t: 'ready'; engine: 'kokoro' | 'piper'; pace: number } | { t: 'part'; id: number; pcm: Float32Array; rate: number; last: boolean } | { t: 'fail'; why: string };

const HF = 'https://huggingface.co/', KOKORO = HF + 'onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/', PIPER = HF + 'rhasspy/piper-voices/resolve/b35e8d70c72a6e090b48d2886a80bce91d8a9593/en/en_GB/vctk/medium/en_GB-vctk-medium.onnx';
const KEPT = 'grimoire-voices-1';
const post = (m: FromVoice, move: Transferable[] = []) => (self as unknown as Worker).postMessage(m, move);

/** Fetched once and kept from one visit to the next. */
async function kept(url: string, told = false): Promise<ArrayBuffer> {
	const box = await caches.open(KEPT).catch(() => null), hit = await box?.match(url);
	if (hit) return hit.arrayBuffer();
	const res = await fetch(url);
	if (!res.ok || !res.body) throw new Error('could not be fetched: ' + res.status);
	const of = Number(res.headers.get('content-length')) || 92e6, parts: Uint8Array<ArrayBuffer>[] = [], from = res.body.getReader();
	let got = 0, said = 0;
	for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value as Uint8Array<ArrayBuffer>); got += value.length; if (told && got - said > 5e5) { said = got; post({ t: 'progress', got, of }); } }
	const all = new Blob(parts);
	await box?.put(url, new Response(all)).catch(() => { /* no room to keep it: fetched again next time */ });
	return all.arrayBuffer();
}

const ids = (a: number[]) => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), [1, a.length]);
const STOPS = /([.!?;:,\u2026]+)\s*/;
/** How it is said, sign by sign, its stops kept: they are what gives a sentence its tune. */
async function sounds(text: string, land: string): Promise<string> {
	const bits = text.split(STOPS), out: string[] = [];
	for (let i = 0; i < bits.length; i += 2) {
		const words = bits[i].trim();
		if (words) out.push(said((await phonemize(words, accentOf(land).from)).join(' ').replace(/r/g, '\u0279').trim(), land));
		if (bits[i + 1]) out[Math.max(0, out.length - 1)] = (out.at(-1) ?? '') + (bits[i + 1][0] === '.' && bits[i + 1].length > 1 ? '\u2026' : bits[i + 1][0]);
	}
	return out.join(' ');
}
interface Engine { name: 'kokoro' | 'piper'; rate: number; say: (text: string, v: Voice) => Promise<Float32Array> }

async function kokoro(): Promise<Engine> {
	const [model, words] = await Promise.all([kept(KOKORO + 'onnx/model_quantized.onnx', true), kept(KOKORO + 'tokenizer.json')]);
	const vocab: Record<string, number> = JSON.parse(new TextDecoder().decode(words)).model.vocab, run = await ort.InferenceSession.create(model);
	const styles = new Map<string, Promise<Float32Array>>(), style = (n: string) => styles.get(n) ?? styles.set(n, kept(`${KOKORO}voices/${n}.bin`).then((b) => new Float32Array(b))).get(n)!;
	return {
		name: 'kokoro', rate: 24000,
		async say(text, v) {
			const said = forKokoro(await sounds(text, v.land), v.land);
			const t = [...said].map((c) => vocab[c]).filter((x) => x !== undefined).slice(0, 508), at = Math.min(t.length, 509) * 256, mixed = new Float32Array(256);
			for (const [name, much] of v.mix) { const s = await style(name); for (let i = 0; i < 256; i++) mixed[i] += s[at + i] * much; }
			const o = await run.run({ input_ids: ids([0, ...t, 0]), style: new ort.Tensor('float32', mixed, [1, 256]), speed: new ort.Tensor('float32', [paced(v.speed, v)], [1]) });
			return Object.values(o)[0].data as Float32Array;
		}
	};
}
async function piper(): Promise<Engine> {
	const [model, about] = await Promise.all([kept(PIPER, true), kept(PIPER + '.json')]);
	const map: Record<string, number[]> = JSON.parse(new TextDecoder().decode(about)).phoneme_id_map, run = await ort.InferenceSession.create(model);
	return {
		name: 'piper', rate: 22050,
		async say(text, v) {
			const t = [1]; for (const c of signs(forPiper(await sounds(text, v.land)), map)) t.push(0, ...map[c]);
			t.push(0, 2);
			const o = await run.run({ input: ids(t), input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(t.length)]), [1]), scales: new ort.Tensor('float32', [0.333, 1.06 / paced(v.speed, v), 0.5], [3]), sid: new ort.Tensor('int64', BigInt64Array.from([BigInt(v.reader)]), [1]) });
			return Object.values(o)[0].data as Float32Array;
		}
	};
}

/** Silence off both ends, and all of it as loud as the next voice. */
function trimmed(a: Float32Array, rate: number): Float32Array {
	let i = 0, j = a.length, top = 0;
	for (const x of a) top = Math.max(top, Math.abs(x));
	while (i < j && Math.abs(a[i]) < top * 0.015) i++;
	while (j > i && Math.abs(a[j - 1]) < top * 0.015) j--;
	const out = a.slice(Math.max(0, i - rate * 0.02), Math.min(a.length, j + rate * 0.05)), k = top ? 0.82 / top : 1;
	for (let n = 0; n < out.length; n++) out[n] *= k;
	return out;
}

let engine: Engine | null = null, busy = false;
const waiting: { id: number; text: string; voice: Voice }[] = [], dropped = new Set<number>();
/** A line in pieces that can each be begun as soon as it is made: whole sentences, none very short. */
const pieces = (text: string) => { const out: string[] = []; for (const s of text.match(/[^.!?\u2026]+[.!?\u2026]*["')]*\s*/g) ?? [text]) { if (out.length && out[out.length - 1].length < 24) out[out.length - 1] += s; else out.push(s); } return out.map((s) => s.trim()).filter(Boolean); };
async function work() {
	if (busy || !engine) return;
	busy = true;
	for (let l = waiting.shift(); l; l = waiting.shift()) {
		const parts = pieces(l.text);
		for (let i = 0; i < parts.length && !dropped.has(l.id); i++) {
			let pcm = new Float32Array(0);
			try { pcm = new Float32Array(trimmed(toned(await engine.say(parts[i], l.voice), engine.rate, l.voice), engine.rate)); } catch (e) { console.warn('voice', e); }
			post({ t: 'part', id: l.id, pcm, rate: engine.rate, last: i === parts.length - 1 }, [pcm.buffer]);
		}
		dropped.delete(l.id);
	}
	busy = false;
}
const TRY: Voice = { mix: [['bf_emma', 1]], reader: 0, speed: 1, land: 'en-GB' };
/** Seconds it takes to make a second of speech, at its best (it is often timed while a game is being laid out). */
async function timed(e: Engine): Promise<number> { await e.say('Good evening.', TRY); let best = Infinity; for (let k = 0; k < 3 && best > 0.6; k++) { const t = performance.now(), a = await e.say('The night is long, and nobody in the town is sleeping.', TRY); best = Math.min(best, (performance.now() - t) / 1000 / (a.length / e.rate)); } return best; }

self.onmessage = async ({ data: m }: MessageEvent<ToVoice>) => {
	if (m.t === 'drop') { const i = waiting.findIndex((w) => w.id === m.id); if (i >= 0) waiting.splice(i, 1); else dropped.add(m.id); return; }
	if (m.t === 'say') { waiting.push(m); void work(); return; }
	try {
		ort.env.wasm.wasmPaths = m.wasm; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency >> 1 || 1) : 1; ort.env.logLevel = 'error';
		let e = m.engine === 'piper' ? await piper() : await kokoro(), pace = await timed(e);
		if (e.name === 'kokoro' && pace > 0.85) {
			// (too slow for this machine: it is not left taking up room)
			await caches.open(KEPT).then((c) => c.delete(KOKORO + 'onnx/model_quantized.onnx')).catch(() => {});
			e = await piper(); pace = await timed(e); }
		engine = e; post({ t: 'ready', engine: e.name, pace }); void work();
	} catch (e) { post({ t: 'fail', why: String((e as Error)?.message ?? e) }); }
};
