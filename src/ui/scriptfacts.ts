/** scriptfacts.ts - how many of each to look for: the usual numbers, and who would change them. The players' pages and the Storyteller's say it alike. */
import { row, txt } from './ascii.ts';
import type { Row } from './ascii.ts';
import { countOf } from '../core/share.ts';
import type { setupFacts } from '../core/share.ts';

export function factRows(f: ReturnType<typeof setupFacts>, players: number, prose: (t: string, ink?: 'dim' | 'gold') => Row[]): Row[] {
	const c = f.counts, out: Row[] = [];
	if (c) out.push(...prose(`With ${players} players there are usually:`, 'dim'), row(txt(countOf(c.outsider, 'outsider').replace(/^no/, 'No'), 'gold', 'heading')), ...prose([countOf(c.townsfolk, 'townsfolk'), countOf(c.minion, 'minion'), countOf(c.demon, 'demon')].join(', ')));
	if (f.changes.length) out.push(...prose('If one of these is in play, that changes:', 'dim'), ...f.changes.flatMap((x) => prose(`${x.name}: ${x.text}`)));
	else if (c) out.push(...prose('Nobody on this script changes that.', 'dim'));
	return out;
}
