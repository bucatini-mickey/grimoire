/**
 * script.ts - looking characters up, and the standard team-size table.
 */
import type { Alignment, CharacterDef, CharacterId, Composition, Script, Team } from './types.ts';
import { troubleBrewing } from './scripts/trouble-brewing.ts';
import { badMoonRising } from './scripts/bad-moon-rising.ts';
import { sectsAndViolets } from './scripts/sects-and-violets.ts';
import { TRAVELLERS } from './scripts/travellers.ts';
import { EXPERIMENTAL } from './scripts/experimental.ts';
import { firstNightOrder, otherNightOrder } from './scripts/night-order.ts';
import { LIBRARY, type LibraryEntry } from './scripts/library.ts';

/**
 * A script's wake order comes from the official night sheet. A character's
 * own definition says only whether it wakes (null: never by itself; any
 * number: when the sheet says); the sheet says when.
 */
function officialOrder(script: Script): Script {
	return {
		...script,
		characters: script.characters.map((c) => ({
			...c,
			firstNight: c.firstNight === null ? null : firstNightOrder(c.id) ?? c.firstNight,
			otherNight: c.otherNight === null ? null : otherNightOrder(c.id) ?? c.otherNight
		})),
		travellers: (script.travellers ?? []).map((c) => ({
			...c,
			firstNight: c.firstNight === null ? null : firstNightOrder(c.id) ?? c.firstNight,
			otherNight: c.otherNight === null ? null : otherNightOrder(c.id) ?? c.otherNight
		}))
	};
}

export const SCRIPTS: Record<string, Script> = Object.fromEntries([troubleBrewing, badMoonRising, sectsAndViolets].map((s) => [s.id, officialOrder({ ...s, travellers: TRAVELLERS[s.id] ?? [] })]));

/** On the night sheet for the Storyteller's sake, though nobody wakes for it: it is told at dawn, or on the Minions' pages. */
const UNWOKEN: readonly CharacterId[] = ['leviathan', 'damsel', 'fisherman', 'snitch', 'farmer', 'xaan', 'princess', 'magician', 'poppy-grower', 'banshee', 'vizier', 'plague-doctor', 'wraith'];
/** The sheet has the Storyteller do something for them the first night (the Demon is told who the King is), and they do not wake for it. */
const UNWOKEN_AT_FIRST: readonly CharacterId[] = ['king', 'kazali', 'lord-of-typhon'];
/** What an experimental character changes at the deal. */
const oneWay = (n: number) => ({ outsider: n, townsfolk: -n });
const SETUPS: Record<CharacterId, Pick<CharacterDef, 'setup' | 'setupOptions'>> = {
	// (as many Outsiders as the Xaan's night, which the Storyteller sets)
	xaan: { setupOptions: [-2, -1, 0, 1, 2, 3, 4].map(oneWay) },
	// (the Damsel takes another Outsider's place, or a Townsfolk's)
	huntsman: { setupOptions: [oneWay(0), oneWay(1)] },
	// (no Demon until the third night: a Townsfolk in its place)
	summoner: { setup: { demon: -1, townsfolk: 1 } },
	// (as many Outsiders as the Storyteller likes; no Minions are dealt with the Kazali: see `fixedChanges`)
	// (one Outsider fewer, or not)
	hermit: { setupOptions: [0, -1].map(oneWay) },
	// (nobody is dealt Lil' Monsta: another Minion in the Demon's place, and none of the Demon)
	'lil-monsta': { setup: { demon: -1, minion: 1 } },
	kazali: { setupOptions: [0, 1, -1, 2, -2, 3, 4].map(oneWay) },
	'lord-of-typhon': { setup: { minion: 1, townsfolk: -1 }, setupOptions: [0, 1, -1, 2, -2, 3, 4].map(oneWay) }
};
/** Who brings whom: with the one in play, so is the other. */
export const BRINGS: Record<CharacterId, CharacterId> = { huntsman: 'damsel', choirboy: 'king' };
/**
 * Every character the app knows, for custom scripts. The three scripts' own
 * definitions (their abilities are modelled); the experimental ones wake when
 * the official sheet says, and the Storyteller resolves them by hand.
 */
export const CATALOG: CharacterDef[] = [
	...[troubleBrewing, badMoonRising, sectsAndViolets].flatMap((sc) => sc.characters),
	...EXPERIMENTAL.filter((c) => c.team !== 'traveller').map((c) => ({ ...c, ...(SETUPS[c.id] ?? {}) })).map((c) => (UNWOKEN.includes(c.id) ? c : { ...c, firstNight: UNWOKEN_AT_FIRST.includes(c.id) ? null : firstNightOrder(c.id), otherNight: otherNightOrder(c.id) }))
];
const ALL_TRAVELLERS: CharacterDef[] = [
	...Object.values(TRAVELLERS).flat(),
	...EXPERIMENTAL.filter((c) => c.team === 'traveller').map((c) => ({ ...c, firstNight: firstNightOrder(c.id), otherNight: otherNightOrder(c.id) }))
];

/** Laissez un Faire (Steven Medway): a small script for five or six. The Cult Leader may be swapped for the Amnesiac. */
const LAISSEZ_UN_FAIRE = ['balloonist', 'savant', 'amnesiac', 'fisherman', 'artist', 'cult-leader', 'mutant', 'lunatic', 'goblin', 'widow', 'leviathan'];
SCRIPTS['laissez-un-faire'] = officialOrder({
	id: 'laissez-un-faire', name: 'Laissez un Faire',
	characters: LAISSEZ_UN_FAIRE.map((id) => CATALOG.find((c) => c.id === id)!),
	travellers: ALL_TRAVELLERS
});

/** The experimental characters whose abilities the engine does run. */
const MODELLED_TOO: readonly CharacterId[] = ['noble', 'steward', 'knight', 'shugenja', 'high-priestess', 'balloonist', 'village-idiot', 'marionette', 'leviathan', 'goblin', 'damsel', 'fisherman', 'cannibal', 'general', 'farmer', 'golem', 'snitch', 'nightwatchman', 'king', 'ogre',
	'widow', 'xaan', 'lleech', 'ojo', 'preacher', 'lycanthrope', 'acrobat', 'huntsman', 'choirboy', 'princess', 'heretic',
	'magician', 'poppy-grower', 'bounty-hunter', 'pixie', 'puzzlemaster', 'cult-leader', 'politician', 'zealot', 'banshee',
	'harpy', 'fearmonger', 'psychopath', 'boomdandy', 'alsaahir', 'vizier',
	'mezepheles', 'yaggababble', 'plague-doctor', 'wraith', 'organ-grinder', 'al-hadikhia',
	'hatter', 'engineer', 'summoner', 'kazali', 'lord-of-typhon', 'alchemist', 'boffin', 'hermit', 'lil-monsta', 'legion', 'riot', 'atheist', 'amnesiac', 'wizard', 'gangster', 'gnome', 'cacklejack'];
/** A character modelled by the engine (the three scripts, their Travellers and a few more), or only known (resolved by hand). */
export const isModelled = (id: CharacterId) => MODELLED_TOO.includes(id) || [troubleBrewing, badMoonRising, sectsAndViolets].some((sc) => sc.characters.some((c) => c.id === id)) || Object.values(TRAVELLERS).flat().some((c) => c.id === id);

/**
 * A custom script's id: its characters, in order, and its name if it has one
 * (`custom:chef,imp|My%20script`). Ids without a name read as before.
 */
export const customScriptId = (ids: CharacterId[], name = '') => `custom:${ids.join(',')}${name.trim() ? '|' + encodeURIComponent(name.trim()) : ''}`;

/** The characters and name a custom script's id holds. */
export function parseCustomId(id: string): { ids: CharacterId[]; name: string } {
	const [list, name] = id.slice('custom:'.length).split('|');
	return { ids: list.split(',').filter(Boolean), name: name ? decodeURIComponent(name) : '' };
}

const customCache = new Map<string, Script>();
function customScript(id: string): Script {
	const { ids, name } = parseCustomId(id);
	const characters = ids.map((c) => CATALOG.find((x) => x.id === c) ?? (() => { throw new Error(`Unknown character "${c}"`); })());
	if (new Set(ids).size !== ids.length) throw new Error('A character is on the custom script twice.');
	return officialOrder({ id, name: name || 'Custom script', characters, travellers: ALL_TRAVELLERS });
}

export { LIBRARY };
export type { LibraryEntry };

/** A library entry's characters (not its Travellers or Fabled), as ids. */
export const libraryChars = (e: LibraryEntry): CharacterId[] => e.chars.split(' ').filter(Boolean);

/** The library's entry for a script id, if it is one of them (the editions are). */
export const libraryEntry = (id: string): LibraryEntry | undefined => LIBRARY.find((e) => e.id === id);

/** A script from the library, played like a custom one: its own Travellers, or any if it names none. */
function libraryScript(id: string): Script {
	const e = libraryEntry(id);
	if (!e) throw new Error(`Unknown script "${id}"`);
	const find = (pool: CharacterDef[], c: string) => pool.find((x) => x.id === c) ?? (() => { throw new Error(`${e.name}: unknown character "${c}"`); })();
	const travellers = e.travellers ? e.travellers.split(' ').map((c) => find(ALL_TRAVELLERS, c)) : ALL_TRAVELLERS;
	return officialOrder({ id, name: e.name, characters: libraryChars(e).map((c) => find(CATALOG, c)), travellers });
}

export function getScript(id: string): Script {
	if (id.startsWith('custom:') || id.startsWith('lib:')) {
		let c = customCache.get(id);
		if (!c) { c = id.startsWith('lib:') ? libraryScript(id) : customScript(id); customCache.set(id, c); }
		return c;
	}
	const s = SCRIPTS[id];
	if (!s) throw new Error(`Unknown script "${id}"`);
	return s;
}

export function charDef(script: Script, id: CharacterId): CharacterDef {
	const c = script.characters.find((x) => x.id === id) ?? script.travellers?.find((x) => x.id === id);
	if (!c) throw new Error(`"${id}" is not on ${script.name}`);
	return c;
}

export function teamAlignment(team: Team): Alignment {
	return team === 'minion' || team === 'demon' ? 'evil' : 'good';
}

export function charactersOfTeam(script: Script, team: Team): CharacterDef[] {
	return script.characters.filter((c) => c.team === team);
}

/**
 * How many a script is made for: five or six for a Teensyville one; else from five to as many as its Townsfolk fill.
 * (A Teensyville one may hold a few more at a pinch, with little left to bluff.)
 */
export function playerRange(script: Script): [number, number] {
	const folk = charactersOfTeam(script, 'townsfolk').length;
	if (libraryEntry(script.id)?.size === 'teensy' || folk <= 6) return [MIN_PLAYERS, 6];
	let most = MIN_PLAYERS;
	for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) if (TABLE[n].townsfolk <= folk) most = n;
	return [MIN_PLAYERS, most];
}

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 15;

const TABLE: Record<number, Composition> = {
	5: { townsfolk: 3, outsider: 0, minion: 1, demon: 1 },
	6: { townsfolk: 3, outsider: 1, minion: 1, demon: 1 },
	7: { townsfolk: 5, outsider: 0, minion: 1, demon: 1 },
	8: { townsfolk: 5, outsider: 1, minion: 1, demon: 1 },
	9: { townsfolk: 5, outsider: 2, minion: 1, demon: 1 },
	10: { townsfolk: 7, outsider: 0, minion: 2, demon: 1 },
	11: { townsfolk: 7, outsider: 1, minion: 2, demon: 1 },
	12: { townsfolk: 7, outsider: 2, minion: 2, demon: 1 },
	13: { townsfolk: 9, outsider: 0, minion: 3, demon: 1 },
	14: { townsfolk: 9, outsider: 1, minion: 3, demon: 1 },
	15: { townsfolk: 9, outsider: 2, minion: 3, demon: 1 }
};

/** Team counts for a player count, before setup characters (Baron) adjust them. */
export function baseComposition(players: number): Composition {
	const c = TABLE[players];
	if (!c) throw new Error(`Trouble Brewing needs ${MIN_PLAYERS}-${MAX_PLAYERS} players, not ${players}`);
	return { ...c };
}

/** Fewer than no Outsiders is none, and the Townsfolk stay as they were without that change. */
const noFewerThanNone = (c: Composition): Composition => (c.outsider < 0 ? { ...c, townsfolk: c.townsfolk + c.outsider, outsider: 0 } : c);

/** No more Outsiders or Minions than the script has to give: the places left over are Townsfolk. */
export const withinRoom = (c: Composition, outsiders: number, minions: number): Composition => {
	const outsider = Math.min(c.outsider, outsiders), minion = Math.min(c.minion, minions);
	return outsider === c.outsider && minion === c.minion ? c
		: { ...c, townsfolk: c.townsfolk + (c.outsider - outsider) + (c.minion - minion), outsider, minion };
};

/** Team counts once the chosen characters' fixed setup changes are applied. */
export function expectedComposition(script: Script, players: number, chosen: CharacterId[]): Composition {
	// One fewer Outsider when there are none (the Vigormortis at 5 players): nothing changes.
	return noFewerThanNone(fixedChanges(script, players, chosen));
}

function fixedChanges(script: Script, players: number, chosen: CharacterId[]): Composition {
	const c = baseComposition(players);
	for (const id of chosen) {
		const mod = charDef(script, id).setup;
		if (!mod) continue;
		c.townsfolk += mod.townsfolk ?? 0;
		c.outsider += mod.outsider ?? 0;
		c.minion += mod.minion ?? 0;
		c.demon += mod.demon ?? 0;
	}
	// The Kazali chooses who the Minions are on the first night: until then they are good.
	if (chosen.includes('kazali')) { c.townsfolk += c.minion; c.minion = 0; }
	// No evil characters with the Atheist.
	if (chosen.includes('atheist')) { c.townsfolk += c.minion + c.demon; c.minion = c.demon = 0; }
	return c;
}

/** Which Demon somebody thinks they are, with none in play: one who wakes and chooses. */
export const pretendDemon = (script: Script): CharacterId => { const all = charactersOfTeam(script, 'demon'); return (all.find((c) => !['legion', 'lil-monsta', 'riot'].includes(c.id)) ?? all[0]).id; };

/** How many Legion a table may have: more than half. */
export const legionCounts = (players: number): number[] => Array.from({ length: Math.max(1, players - 1 - Math.floor(players / 2)) }, (_, i) => Math.floor(players / 2) + 1 + i);

/**
 * Every team count the setup allows. Most characters change it one fixed way
 * (the Baron); some let the Storyteller choose (the Godfather: one more or one
 * fewer Outsider), so there may be several right answers.
 */
export function allowedCompositions(script: Script, players: number, chosen: CharacterId[], fabled: string[] = []): Composition[] {
	// Most players are Legion: the others are Townsfolk and Outsiders, as the Storyteller likes.
	if (chosen.includes('legion')) {
		const most = charactersOfTeam(script, 'outsider').length, folk = charactersOfTeam(script, 'townsfolk').length, usual = [Math.floor(players / 2) + 1 + Math.floor((players - 5) / 4)];
		return [...usual, ...legionCounts(players).filter((x) => !usual.includes(x))].flatMap((demon) => Array.from({ length: Math.min(most, players - demon) + 1 }, (_, outsider) => ({ townsfolk: players - demon - outsider, outsider, minion: 0, demon }))).filter((c) => c.townsfolk <= folk);
	}
	// The changes may be taken in turn (the fixed ones first, stopping at no Outsiders, then the
	// Storyteller's) or all together (the Godfather's one more cancelling the Vigormortis's one
	// fewer at a table with no Outsiders): both are answers.
	const inTurn = withChoices(script, expectedComposition(script, players, chosen), chosen, fabled);
	const together = withChoices(script, fixedChanges(script, players, chosen), chosen, fabled, true);
	// A script with fewer Outsiders or Minions than the setup asks for (the Baron on a script with two
	// Outsiders; a script with one Minion at a table of twelve) puts all it has in play, and Townsfolk in
	// the other places.
	const room = charactersOfTeam(script, 'outsider').length, evil = charactersOfTeam(script, 'minion').length;
	const seen = new Set<string>();
	return [...inTurn, ...together].map((c) => withinRoom(c, room, evil)).filter((c) => {
		const key = `${c.townsfolk}/${c.outsider}/${c.minion}/${c.demon}`;
		return !seen.has(key) && !!seen.add(key);
	});
}

/** The Sentinel's and the Storyteller's choices on top of the fixed changes. `late`: no fewer than no Outsiders is asked only of the end result. */
function withChoices(script: Script, start: Composition, chosen: CharacterId[], fabled: string[], late = false): Composition[] {
	let out = [start];
	// The Sentinel: one more or one fewer Outsider is allowed too.
	if (fabled.includes('sentinel')) {
		out = out.flatMap((c) => [c, { ...c, outsider: c.outsider + 1, townsfolk: c.townsfolk - 1 }, { ...c, outsider: c.outsider - 1, townsfolk: c.townsfolk + 1 }])
			.filter((c) => c.townsfolk >= 0 && (late || c.outsider >= 0));
	}
	for (const id of chosen) {
		const opts = charDef(script, id).setupOptions;
		if (!opts) continue;
		out = out.flatMap((c) => opts.map((o) => ({
			townsfolk: c.townsfolk + (o.townsfolk ?? 0),
			outsider: c.outsider + (o.outsider ?? 0),
			minion: c.minion + (o.minion ?? 0),
			demon: c.demon + (o.demon ?? 0)
		}))).filter((c) => c.townsfolk >= 0 && (late || c.outsider >= 0));
	}
	return out.filter((c) => c.outsider >= 0);
}

/** Minions and the Demon learn each other on the first night only with 7 or more players. */
export function evilLearnEachOther(players: number): boolean {
	return players >= 7;
}
