/**
 * botlooks.ts - dressing the made-up players by hand: the page a player dresses themselves on (figure.ts), for any of them.
 * What is chosen is kept on this phone, and is what every phone at the table sees, since this phone sends them their looks.
 */
import { WEAR, folkOf, restyled, wearOf } from '../bots/cast.ts';
import type { Outfit } from '../bots/cast.ts';
import { cleanLook } from '../town/avatar.ts';
import type { Look } from '../town/avatar.ts';
import { INNER, btn, buttonBlock, navRow, rubric } from './ascii.ts';
import type { Row } from './ascii.ts';
import { figureRows } from './figure.ts';

const KEY = 'grimoire.botLooks';
try { for (const [id, l] of Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}'))) if (folkOf(id)) restyled.set(id, dress(cleanLook((l as Look).tint2 === undefined ? { ...(l as Look), tint2: WEAR[id]?.tint2 } : l))); } catch { /* none kept */ }
/** (every part said, so that what is left plain is not taken from their old look) */
function dress(l: Look): Outfit { return { ...l, form: l.form ?? 'tunic', tint2: l.tint2 ?? 'none' }; }
function keep() { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(restyled))); } catch { /* nowhere to keep it */ } }

export const lookOf = (id: string): Look => cleanLook({ figure: 0, face: 0, ...wearOf(id) });
/** All the looks given by hand, in words that can be sent and read back. */
export const looksText = () => 'Bot looks: ' + JSON.stringify(Object.fromEntries(restyled));

export function botLookPage(o: { id: string; done: () => void; render: () => void; copy: () => void; prose: (t: string, tone?: 'dim') => Row[] }): Row[] {
	const f = folkOf(o.id)!, own = restyled.has(o.id);
	return [navRow('Back', o.done), rubric(f.name), ...figureRows(f.name, null, () => o.render(), { look: lookOf(o.id), save: (l) => { restyled.set(o.id, dress(l)); keep(); } }),
		...(own && WEAR[o.id] ? [buttonBlock([btn(`${f.name}\u2019s first look`, () => { restyled.delete(o.id); keep(); o.render(); }, { style: 'quiet' })])] : []),
		...(restyled.size ? [...o.prose(`${restyled.size === 1 ? 'One look' : `${restyled.size} looks`} changed, kept on this phone. Copy them to send them on, and they can be made the looks everyone starts with.`, 'dim'), buttonBlock([btn('Copy all my looks', () => o.copy(), { style: 'quiet' })])] : []),
		buttonBlock([btn('Done', o.done, { style: 'primary', width: INNER })])];
}
