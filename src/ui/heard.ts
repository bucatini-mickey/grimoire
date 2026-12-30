/** heard.ts - whether the made-up players are heard on this phone, as it was last chosen: the owner's page and their own seat's, in its frame, both set it. */
import type { Hear } from '../bots/speech.ts';

export interface Heard { /** Unset: heard in a village played alone, and read anywhere else. */ hear?: Hear; accents: boolean; natural?: boolean }
const KEY = 'grimoire.voices', NOW = 2;
export function heard(): Heard {
	const out: Heard = { accents: true };
	try {
		const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as (Heard & { v?: number }) | null;
		if (!v || typeof v !== 'object') return out;
		out.accents = v.accents !== false;
		if (typeof v.natural === 'boolean') out.natural = v.natural;
		// (silence was once what they began with, and was kept as if it had been asked for: it is let go of, once)
		if (v.hear === 'aloud' || v.hear === 'all' || (v.hear === 'none' && v.v === NOW)) out.hear = v.hear;
	} catch { /* nothing kept */ }
	return out;
}
export function keepHeard(h: Heard) { try { localStorage.setItem(KEY, JSON.stringify({ ...h, v: NOW })); } catch { /* private mode */ } }
export const hearsBots = (village: boolean) => (heard().hear ?? (village ? 'all' : 'none')) !== 'none';
/** Told when the other page on this phone has changed it. */
export const heardChanged = (then: () => void) => addEventListener('storage', (e) => { if (e.key === KEY) then(); });
