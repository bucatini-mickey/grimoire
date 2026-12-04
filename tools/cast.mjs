/** cast.mjs - every character once, as {id, name, team}, in the order the scripts give them. */
import { SCRIPTS, FABLED } from '../src/core/index.ts';
import { EXPERIMENTAL } from '../src/core/scripts/experimental.ts';

const all = new Map();
for (const c of [...Object.values(SCRIPTS).flatMap((s) => [...s.characters, ...(s.travellers ?? [])]), ...EXPERIMENTAL, ...FABLED])
	if (!all.has(c.id)) all.set(c.id, { id: c.id, name: c.name, team: c.team ?? 'fabled' });

export const CAST = [...all.values()];
