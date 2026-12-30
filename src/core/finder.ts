/**
 * finder.ts - the right script for a table: how many are coming, and how much they have played. The library's own levels
 * are its makers' words and sit loosely, so what a script asks of its players is worked out from who is on it.
 */
import { CATALOG, SCRIPTS, baseComposition, isModelled, libraryChars } from './script.ts';
import { LIBRARY } from './scripts/library.ts';
import type { LibraryEntry } from './scripts/library.ts';
import type { CharacterId } from './types.ts';

export type Table = 'new' | 'mixed' | 'some' | 'old';
export const TABLES: Record<Table, { name: string; about: string; /** What such a table enjoys, on the scale of `asks`. */ at: number }> = {
	new: { name: 'All new', about: 'Nobody has played before.', at: 0.6 },
	mixed: { name: 'Some new', about: 'A few have played, and will help the rest.', at: 1.7 },
	some: { name: 'Played a few', about: 'Everyone knows the shape of a game.', at: 3.2 },
	old: { name: 'Old hands', about: 'They want to be surprised.', at: 5.2 }
};
export const TABLE_ORDER: Table[] = ['new', 'mixed', 'some', 'old'];

/** How much there is to explain about a character, 0 to 3. Those not named are a plain step up from the first box: 0.8. */
const ASKS: Record<CharacterId, number> = {};
const say = (n: number, ids: string) => { for (const id of ids.split(' ')) ASKS[id] = n; };
say(0, 'washerwoman librarian investigator chef empath undertaker monk ravenkeeper virgin slayer soldier mayor butler saint baron');
say(0.3, 'fortune-teller poisoner scarlet-woman imp clockmaker grandmother noble sage steward knight');
say(0.5, 'drunk recluse spy');
say(0.6, 'sailor chambermaid oracle flowergirl town-crier seamstress professor fool pacifist tea-lady dreamer artist shugenja balloonist');
say(1.2, 'gossip courtier minstrel mathematician juggler pukka shabaloth po klutz moonchild tinker cannibal marionette assassin devils-advocate godfather golem');
say(1.6, 'savant snake-charmer lunatic mutant sweetheart barber goon zombuul no-dashii vigormortis fang-gu witch mastermind widow damsel huntsman psychopath magician poppy-grower politician ojo goblin boomdandy fisherman puzzlemaster');
say(2.2, 'philosopher evil-twin cerenovus pit-hag vortox lleech yaggababble leviathan mezepheles harpy fearmonger xaan wraith vizier organ-grinder bounty-hunter cult-leader engineer alsaahir hatter plague-doctor');
say(3, 'amnesiac atheist heretic alchemist boffin wizard hermit summoner legion lil-monsta riot al-hadikhia lord-of-typhon kazali');
const asksOf = (id: CharacterId) => ASKS[id] ?? 0.8;
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);

const charsOf = (e: LibraryEntry): CharacterId[] => (SCRIPTS[e.id] ? SCRIPTS[e.id].characters.map((c) => c.id) : libraryChars(e));
/** What a script asks of its players, 0 to 10: all its characters, its hardest few, and above all its Demons. */
export function asks(e: LibraryEntry): number {
	const ids = charsOf(e), v = ids.map(asksOf), top = [...v].sort((a, b) => b - a).slice(0, 4);
	const demons = ids.filter((id) => CATALOG.find((c) => c.id === id)?.team === 'demon').map(asksOf);
	const own = { beginner: -0.4, intermediate: 0, advanced: 0.6 }[e.level];
	return Math.max(0, Math.min(10, (0.4 * mean(v) + 0.3 * mean(top) + 0.3 * mean(demons)) / 3 * 10 + own));
}

export interface Found { entry: LibraryEntry; score: number; asks: number; /** Why it suits them, a sentence each. */ why: string[] }

const listed = (names: string[]) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
function reasons(e: LibraryEntry, players: number, table: Table): string[] {
	const ids = charsOf(e), first = new Set(SCRIPTS['trouble-brewing'].characters.map((c) => c.id)), strange = ids.filter((id) => !first.has(id));
	const name = (id: CharacterId) => CATALOG.find((c) => c.id === id)?.name ?? id, out: string[] = [];
	const few = ['no', 'one', 'two', 'three', 'four', 'five'][strange.length] ?? String(strange.length);
	if (e.size === 'teensy') out.push(`Made for five or six players, with only ${ids.length} characters to read.`);
	else if (players < 7) out.push(`A full script: it can be played with ${players}, but it is at its best with seven or more.`);
	if (e.id === 'trouble-brewing') out.push('The first box, made to learn the game on.');
	else if (e.kind === 'edition') out.push('One of the two boxes that come after Trouble Brewing.');
	else if (strange.length <= 5) out.push(`All but ${few} of its characters come from Trouble Brewing, the first box.`);
	const hard = ids.filter((id) => asksOf(id) >= (table === 'new' ? 0.5 : table === 'mixed' ? 1.2 : table === 'some' ? 1.6 : 2.2)).sort((a, b) => asksOf(b) - asksOf(a)).slice(0, 3).map(name);
	if (hard.length) out.push(table === 'old' ? `What makes it hard: the ${listed(hard)}.` : `Worth explaining first: the ${listed(hard)}.`);
	const hand = ids.filter((id) => !isModelled(id)).length;
	if (hand) out.push(`You resolve ${hand === 1 ? 'one' : hand} of its characters by hand.`);
	return out;
}

/** Every script such a table can play, the most fitting first. */
export function findScripts(players: number, table: Table): Found[] {
	const at = TABLES[table].at;
	return LIBRARY.filter((e) => e.size === 'full' || players <= 6).map((entry) => {
		const a = asks(entry), off = a - at, ids = charsOf(entry);
		// (too hard spoils an evening; too easy only makes for a quiet one)
		const score = 100 - (off > 0 ? off * (table === 'new' ? 20 : 15) : -off * 10) - (players <= 6 && entry.size === 'full' ? 22 : 0)
			+ Math.min(8, entry.favs / 25) + (entry.kind === 'edition' ? (table === 'some' ? 16 : 6) : entry.kind === 'official' ? 4 : 0) - 8 * ids.filter((id) => !isModelled(id)).length / ids.length;
		return { entry, score, asks: a, why: [] };
	}).sort((x, y) => y.score - x.score || y.entry.favs - x.entry.favs).map((f, i) => (i < 12 ? { ...f, why: reasons(f.entry, players, table) } : f));
}

/** For the next time they come: the best a step further on. */
export function nextAfter(players: number, table: Table, played: string): Found | null {
	const on = TABLE_ORDER[TABLE_ORDER.indexOf(table) + 1];
	return on ? findScripts(players, on).find((f) => f.entry.id !== played) ?? null : null;
}

/** Who will be dealt, in words: "3 Townsfolk, 1 Minion and 1 Demon". */
export function dealtTo(players: number): string {
	const c = baseComposition(players), n = (k: number, one: string) => (k ? [`${k} ${one}${k === 1 || one === 'Townsfolk' ? '' : 's'}`] : []);
	return listed([...n(c.townsfolk, 'Townsfolk'), ...n(c.outsider, 'Outsider'), ...n(c.minion, 'Minion'), ...n(c.demon, 'Demon')]);
}

/** What helps such a table, whatever they play. */
export const TIPS: Record<Table, string[]> = {
	new: [
		'Give everyone the character sheet and five minutes with it before you deal.',
		'Say it out loud: good players may lie as well, and the dead still talk and have one vote left.',
		'Allow a long first day. Nobody will know what to say until somebody does.'
	],
	mixed: ['Seat the new players beside those who have played.', 'Ask the old hands to let the others speak first.'],
	some: ['Read the new characters aloud once, even if they say they know them.'],
	old: ['Read the night order through yourself first: these scripts ask as much of you as of them.']
};
