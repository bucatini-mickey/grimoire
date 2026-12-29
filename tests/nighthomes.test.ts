/** Enough rooms: at night nobody shares while there is a room with a door to spare, in every town of the book. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { lodgings, makeWorld } from '../src/town/map.ts';
import { parseBlueprint } from '../src/town/blueprint.ts';

const dir = new URL('../town/', import.meta.url);
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.tbp'))) test(`${f}: a room each`, () => {
	const t = makeWorld(parseBlueprint(fs.readFileSync(new URL(f, dir), 'utf8')));
	for (let n = 5; n <= 10; n++) { const rooms = lodgings(t, n); assert.ok(new Set(rooms).size === rooms.length && rooms.length >= n, `${n} players, ${rooms.length} rooms`); }
	assert.ok(!t.council || !lodgings(t, 15).includes(t.council.room), 'nobody sleeps at the council table');
});
