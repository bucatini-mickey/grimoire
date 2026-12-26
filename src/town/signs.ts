/**
 * signs.ts - what each letter of a town is, in words: said when it is tapped or pointed at, and listed under
 * "Signs" in the menu. By night, shut in at home, a few things answer a touch: only ever about the thing itself
 * and never about the game, for a room must not tell anyone anything the Storyteller has not.
 */
import type { BpCell } from './blueprint.ts';

const NAMES: Record<string, string> = {
	door: 'Door', table: 'Table', chair: 'Stool', pew: 'Pew', bed: 'Bed', chest: 'Chest', bookshelf: 'Books', barrel: 'Barrel', torch: 'Torch', brazier: 'Fire',
	candle: 'Candle', altar: 'Altar', coffin: 'Coffin', statue: 'Statue', well: 'Well', anvil: 'Anvil', 'hay bale': 'Hay', sign: 'Shop sign', bell: 'Bell', oak: 'Oak tree',
	loom: 'Loom', oven: 'Oven', cart: 'Cart', 'gas lamp': 'Gas lamp', fern: 'Bush', sigil: 'A strange mark', beacon: 'Beacon', 'plank bridge': 'Plank bridge', reeds: 'Reeds',
	'bare tree': 'Bare tree', crops: 'Crops', rail: 'Rail', lifeboat: 'Lifeboat', wheel: 'Wheel', piano: 'Piano', lamp: 'Lamp', flowers: 'Flowers', rug: 'Rug', clock: 'Clock', waterfall: 'Waterfall'
};
/** What a square is called, or null where it is only ground or wall. The topmost thing on it names it. */
export function signOf(c: BpCell | null | undefined): string | null {
	if (!c) return null;
	for (let i = c.things.length - 1; i >= 0; i--) { const n = NAMES[c.things[i]]; if (n) return n; }
	if (c.tile === 'stair-up') return 'Stairs up';
	if (c.tile === 'stair-down') return 'Stairs down';
	if (c.tile === 'wall' && c.mat === 'glass') return 'Window';
	if (c.tile === 'floor' && c.mat === 'water') return 'Water';
	return null;
}

const IDLE: Record<string, string[]> = {
	Bed: ['The straw is cold. You turn it over.', 'You lie down a while and look at the beams.', 'You pull the blanket straight.'],
	Fire: ['You stir the embers. Sparks go up.', 'You hold your hands to it.', 'A log settles.'],
	Oven: ['Still warm from the bread.', 'You rake the ash.'],
	Candle: ['The flame leans, and stands again.', 'Wax runs down and sets.'],
	Lamp: ['You trim the wick.', 'The flame leans, and stands again.'],
	Torch: ['It spits, and burns on.'],
	Table: ['Crumbs, and a ring where a cup stood.', 'You drum your fingers on it.'],
	Stool: ['You sit. You stand again.', 'One leg is short.'],
	Chest: ['Linen, a good knife, a broken buckle.', 'The hinge complains.'],
	Books: ['You read the same line three times.', 'A pressed flower falls out.'],
	Barrel: ['Half full, by the sound.'],
	Rug: ['You scuff a corner flat.'],
	Loom: ['You pass the shuttle once.'],
	Clock: ['It ticks.'],
	Door: ['Barred for the night.'],
	Window: ['Your own face, and the dark behind it.', 'Nothing to see but the dark.'],
	Hay: ['It smells of August.'],
	Wheel: ['You give it a turn.']
};
let turn = 0;
/** What comes of touching it, on a night at home. */
export function idleWords(sign: string): string | null {
	const l = IDLE[sign];
	return l ? l[turn++ % l.length] : null;
}
