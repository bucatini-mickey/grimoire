/**
 * natural.ts - the practice table in natural voices (voice/worker.ts makes them, on this device). Everyone has a voice
 * that is nobody else's: a reader from where they are from, or near it, blended with a little of another. They are heard
 * from where they stand: fainter with distance, and from their own side.
 */
import type { Tongue } from './cast.ts';
import type { FromVoice, ToVoice, Voice } from '../voice/worker.ts';
import { kin, whose } from './speech.ts';
import { OWN } from './voices.ts';
import type { Own } from './voices.ts';

/** Kokoro's readers, by who they are: British, American, and those whose own language is another. */
const READERS: Record<string, string[]> = {
	'm en-GB': ['bm_george', 'bm_fable', 'bm_lewis', 'bm_daniel'], 'f en-GB': ['bf_emma', 'bf_isabella', 'bf_alice', 'bf_lily'],
	'm en-US': ['am_michael', 'am_fenrir', 'am_puck', 'am_onyx', 'am_echo', 'am_eric', 'am_liam', 'am_adam'], 'f en-US': ['af_heart', 'af_bella', 'af_aoede', 'af_kore', 'af_sarah', 'af_nova', 'af_jessica', 'af_river'],
	'm es': ['em_alex'], 'f es': ['ef_dora'], 'm it': ['im_nicola'], 'f it': ['if_sara'], 'f fr': ['ff_siwis'], 'm ja': ['jm_kumo'], 'f ja': ['jf_alpha', 'jf_gongitsune', 'jf_nezumi', 'jf_tebukuro'],
	// (where there is no reader from there: those whose English is not the first thing they spoke)
	'm abroad': ['im_nicola', 'pm_alex', 'em_alex'], 'f abroad': ['if_sara', 'pf_dora', 'ef_dora', 'ff_siwis']
};
/** Piper's hundred readers (the VCTK corpus), by who they are. */
const VCTK: Record<string, string> = {
	'm en-GB': '4 10 12 23 57 60 64 69 76 81 82 95 104 19 9', 'f en-GB': '0 1 3 11 14 15 18 48 54 66 74 77 85 86 89 90 91 107 88',
	'm en-US': '24 29 37 75 47 50 105', 'f en-US': '21 22 27 33 34 38 39 40 43 45 52 59 65 68 72 101 108',
	'm en-IE': '67 97 106', 'f en-IE': '8 30 41 46 56 58', 'm en-scotland': '5 7 13 16 20 55 62 70 79 84 93 96 98 102', 'f en-scotland': '2 80 94 100 103',
	'm en-AU': '25 71', 'f en-AU': '42', 'm en-ZA': '32', 'f en-ZA': '31 35 51'
};
const PACE: Record<Tongue, number> = { plain: 1, grand: 0.9, sly: 0.96, blunt: 1.08, homely: 1, dark: 0.88, gentle: 0.92, curious: 1.06 };
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Said with every stop a shout, by those who say everything so. */
export const bidden = (text: string, v: { zeal?: boolean }) => (v.zeal ? text.replace(/(?<![.\u2026])\.(?=\s|$)/g, '!') : text);
/** A voice for each of them: their own (voices.ts), or for a stranger, or where all are to sound English, one no other here has. */
export function natural(folk: { id: string; tongue: Tongue }[], accents = true): Map<string, Voice & Own> {
	const out = new Map<string, Voice & Own>(), used = new Map<string, number>(), read = new Set<number>();
	for (const p of folk) {
		const mine = OWN.get(p.id);
		if (mine && (accents || kin(whose(p.id)[1]) === 'en-GB')) { out.set(p.id, { ...mine, land: whose(p.id)[1] }); read.add(mine.reader); continue; }
		const [sex, from] = whose(p.id), h = hash(p.id), s = sex ?? (h % 2 ? 'f' : 'm'), land = accents ? from : 'en-GB', near = kin(land) === 'en-south' ? 'en-US' : kin(land), far = !land.startsWith('en');
		const home = `${s} ${near === 'en-US' ? 'en-US' : 'en-GB'}`, own = READERS[`${s} ${near}`] ?? READERS[far ? `${s} abroad` : home], base = READERS[far && READERS[`${s} ${near}`] && near !== 'ja' ? `${s} abroad` : near === 'ja' && s === 'f' ? `${s} ja` : home];
		const least = (list: string[], but = '') => { const some = list.filter((x) => x !== but); return some.map((n, i) => ({ n, k: (used.get(n) ?? 0) * 100 + ((i + h) % some.length) })).sort((a, b) => a.k - b.k)[0].n; };
		const first = least(own); used.set(first, (used.get(first) ?? 0) + 1);
		const second = least(base, first), much = own === base ? 0.62 + (h % 4) * 0.07 : far ? 0.86 + (h % 3) * 0.04 : 0.6 + (h % 3) * 0.05;
		used.set(second, (used.get(second) ?? 0) + 0.4);
		const list = (VCTK[`${s} ${near}`] ?? VCTK[home]).split(' ').map(Number), free = [...list, ...VCTK[home].split(' ').map(Number)].filter((n) => !read.has(n));
		const reader = free[free.length > list.length ? h % Math.max(1, list.filter((n) => !read.has(n)).length || free.length) : h % free.length] ?? list[0];
		read.add(reader);
		out.set(p.id, { ...(mine && { pitch: mine.pitch, grit: mine.grit, warm: mine.warm, zeal: mine.zeal }), mix: [[first, much], [second, Math.round((1 - much) * 100) / 100]], reader, speed: PACE[p.tongue] * (0.98 + (h % 5) * 0.012), land });
	}
	return out;
}

/** A phone or a tablet (one of which says it is a Mac): the model would take more room than its browser allows a page, which is then shut. */
export const onPhone = (n: { userAgent?: string; maxTouchPoints?: number } = globalThis.navigator ?? {}) => /Android|iPhone|iPad|iPod|Mobile/.test(n.userAgent ?? '') || (/Macintosh/.test(n.userAgent ?? '') && (n.maxTouchPoints ?? 0) > 1);

export type State = 'off' | 'loading' | 'ready' | 'failed';
const ENGINE = 'grimoire.voiceEngine2';
type Out = { parts: { pcm: Float32Array; rate: number }[]; whole: boolean; wake: (() => void) | null };

export class Natural {
	state: State = 'off';
	/** How much of the model has come, 0 to 1. */
	got = 0;
	engine = '';
	private worker: Worker | null = null;
	private lines = new Map<number, Out>();
	private n = 0;
	private audio: AudioContext | null = null;
	private changed: () => void;
	constructor(changed: () => void) { this.changed = changed; }
	/** Whether this page can have them: not from a file, and not on a phone, whose thread is too slow and whose data is dear. */
	static get able() { return !onPhone() && typeof Worker !== 'undefined' && typeof AudioContext !== 'undefined' && /^https?:$/.test(location.protocol) && typeof caches !== 'undefined'; }
	load() {
		if (this.state === 'loading' || this.state === 'ready') return;
		this.state = 'loading'; this.got = 0; this.changed();
		const w = this.worker = new Worker(new URL('voice/worker.js', document.baseURI), { type: 'module' });
		w.onerror = () => this.fail();
		w.onmessage = ({ data: m }: MessageEvent<FromVoice>) => {
			if (m.t === 'progress') { const now = Math.min(1, m.got / m.of); if (now - this.got > 0.02 || now < this.got) { this.got = now; this.changed(); } }
			else if (m.t === 'ready') { this.state = 'ready'; this.engine = m.engine; try { localStorage.setItem(ENGINE, m.engine); } catch { /* timed again next time */ } this.changed(); }
			else if (m.t === 'fail') this.fail();
			else { const l = this.lines.get(m.id); if (!l) return; if (m.pcm.length) l.parts.push(m); l.whole = m.last; l.wake?.(); }
		};
		let engine: 'kokoro' | 'piper' | undefined;
		try { engine = localStorage.getItem(ENGINE) === 'piper' ? 'piper' : undefined; } catch { /* timed */ }
		this.tell({ t: 'load', engine, wasm: new URL('voice/', document.baseURI).href });
	}
	stop() { this.worker?.terminate(); this.worker = null; this.lines.clear(); this.state = 'off'; this.changed(); }
	private fail() { this.worker?.terminate(); this.worker = null; for (const l of this.lines.values()) { l.whole = true; l.wake?.(); } this.lines.clear(); this.state = 'failed'; this.changed(); }
	private tell(m: ToVoice) { this.worker?.postMessage(m); }
	/** Under a finger: a browser is silent until it has been touched. */
	prime() { try { this.audio ??= new AudioContext(); void this.audio.resume(); } catch { /* no sound here */ } }
	/** Begin making a line, to be heard in its turn. */
	make(text: string, voice: Voice): number { const id = ++this.n; this.lines.set(id, { parts: [], whole: false, wake: null }); this.tell({ t: 'say', id, text, voice }); return id; }
	/** A sound already made, to be heard in its turn like any line. */
	ready(pcm: Float32Array, rate: number): number { const id = ++this.n; this.lines.set(id, { parts: [{ pcm, rate }], whole: true, wake: null }); return id; }
	drop(id: number) { if (this.lines.delete(id)) this.tell({ t: 'drop', id }); }
	/** Hear it, from where they are, until it ends or is cut off. `over(false)`: it could not be made. */
	play(id: number, loud: () => number, side: () => number, over: (heard: boolean) => void): () => void {
		this.prime();
		const a = this.audio, l = this.lines.get(id);
		if (!a || !l) { over(false); return () => {}; }
		const gain = a.createGain(), pan = a.createStereoPanner();
		gain.connect(pan).connect(a.destination);
		const set = (k: number) => { gain.gain.setTargetAtTime(Math.min(1, Math.max(0, loud())), a.currentTime, k); pan.pan.setTargetAtTime(Math.max(-0.7, Math.min(0.7, side())), a.currentTime, k); };
		gain.gain.value = Math.min(1, loud()); pan.pan.value = Math.max(-0.7, Math.min(0.7, side()));
		let at = 0, done = false, heard = false, now: AudioBufferSourceNode | null = null, asked = performance.now();
		const watch = setInterval(() => { set(0.12); if (!now && performance.now() - asked > 9000) end(); }, 120);
		const end = () => { if (done) return; done = true; clearInterval(watch); l.wake = null; this.drop(id); gain.gain.setTargetAtTime(0, a.currentTime, 0.04); setTimeout(() => { try { now?.stop(); } catch { /* it had ended */ } pan.disconnect(); }, 180); over(heard); };
		const next = () => {
			if (done || now) return;
			const p = l.parts[at];
			if (!p) { if (l.whole) end(); return; }
			at++; heard = true;
			const b = a.createBuffer(1, p.pcm.length, p.rate); b.copyToChannel(p.pcm as Float32Array<ArrayBuffer>, 0);
			now = a.createBufferSource(); now.buffer = b; now.connect(gain);
			now.onended = () => { now = null; asked = performance.now(); setTimeout(next, 90); };
			now.start();
		};
		l.wake = next; next();
		return () => { heard = true; end(); };
	}
}
