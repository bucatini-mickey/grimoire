/**
 * rule.ts - a made-up ability that learns something, put together from parts: when, about whom, what is asked of
 * them and how it is answered. From those the app can say it in a sentence and work out every answer, the true ones
 * marked, as a Spy or a Recluse may register. It serves the Amnesiac, whose ability the Storyteller invents, and any
 * plain question about the table (the Artist's, one of the Savant's two).
 */
import type { CharacterId, GameState, SeatId } from './types.ts';
import { charDef, getScript } from './script.ts';
import { canRegisterAsTeam, clockwiseFrom, isDroisoned, livingNeighbours, mustRegisterAsTeam, registrations } from './rules.ts';

export type RuleWhen = 'night' | 'first' | 'once' | 'day';
export type RuleWho = 'one' | 'two' | 'three' | 'neighbours' | 'living' | 'dead' | 'nominators' | 'voters';
export type RuleWhat = 'evil' | 'good' | 'demon' | 'minion' | 'outsider' | 'townsfolk' | 'sick';
export type RuleHow = 'any' | 'count' | 'which' | 'far' | 'way' | 'character';
export interface Rule { when: RuleWhen; who: RuleWho; what: RuleWhat; how: RuleHow; }

export const RULE_WHEN: Record<RuleWhen, string> = { night: 'Each night', first: 'On the first night', once: 'Once per game', day: 'Each day' };
export const RULE_WHO: Record<RuleWho, string> = { one: 'A player they choose', two: 'Two they choose', three: 'Three they choose', neighbours: 'Living neighbours', living: 'Everyone alive', dead: 'The dead', nominators: 'Who nominated', voters: 'Who voted' };
export const RULE_WHAT: Record<RuleWhat, string> = { evil: 'Evil', good: 'Good', demon: 'The Demon', minion: 'A Minion', outsider: 'An Outsider', townsfolk: 'A Townsfolk', sick: 'Drunk or poisoned' };
export const RULE_HOW: Record<RuleHow, string> = { any: 'Yes or no', count: 'How many', which: 'Who', far: 'How far off', way: 'Which way', character: 'Their character' };

/** How many players the ability has them choose. */
export const ruleChooses = (r: Rule): number => (r.how === 'far' || r.how === 'way' ? 0 : r.how === 'character' ? 1 : ({ one: 1, two: 2, three: 3 } as Partial<Record<RuleWho, number>>)[r.who] ?? 0);

const IS: Record<RuleWhat, [string, string]> = { evil: ['evil', 'evil'], good: ['good', 'good'], demon: ['the Demon', 'the Demon'], minion: ['a Minion', 'Minions'], outsider: ['an Outsider', 'Outsiders'], townsfolk: ['a Townsfolk', 'Townsfolk'], sick: ['drunk or poisoned', 'drunk or poisoned'] };
const NEAREST: Record<RuleWhat, string> = { evil: 'the nearest evil player', good: 'the nearest good player', demon: 'the Demon', minion: 'the nearest Minion', outsider: 'the nearest Outsider', townsfolk: 'the nearest Townsfolk', sick: 'the nearest player who is drunk or poisoned' };

/** The ability in a sentence, as it would be printed on a token. */
export function sayRule(r: Rule): string {
	const n = ruleChooses(r), pick = n ? `choose ${n === 1 ? 'a player' : n === 2 ? 'two players' : 'three players'}: ` : '', [is, are] = IS[r.what];
	const them: Record<RuleWho, string> = { one: 'they', two: 'them', three: 'them', neighbours: 'your living neighbours', living: 'the living players', dead: 'the dead players', nominators: 'the players who nominated', voters: 'the players who voted' };
	const learn = r.how === 'far' ? `learn how many steps away ${NEAREST[r.what]} sits`
		: r.how === 'way' ? `learn which way round the circle ${NEAREST[r.what]} is`
		: r.how === 'character' ? 'learn their character'
		: r.how === 'any' ? (n === 1 ? `learn if they are ${is}` : `learn if any of ${them[r.who]} is ${is}`)
		: r.how === 'count' ? (n === 1 ? `learn if they are ${is}` : `learn how many of ${them[r.who]} are ${are}`)
		: n === 1 ? `learn if they are ${is}` : `learn one of ${them[r.who]} who is ${is}, or that none is`;
	return `${RULE_WHEN[r.when]}, ${pick}${learn}.`;
}

export interface Outcome { text: string; truthful: boolean; }

/** Whom the ability asks about, as things stand. */
function about(state: GameState, r: Rule, to: SeatId, chosen: SeatId[]): SeatId[] {
	const day = state.day, night = state.night;
	switch (r.who) {
		case 'one': case 'two': case 'three': return chosen;
		case 'neighbours': return livingNeighbours(state, to);
		case 'living': return clockwiseFrom(state, to).filter((id) => state.seats[id].alive);
		case 'dead': return state.order.filter((id) => !state.seats[id].alive);
		case 'nominators': return [...new Set(day ? day.nominations.map((n) => n.nominator).filter((x) => x >= 0) : night?.dayNominators ?? [])];
		case 'voters': return [...new Set(day ? day.nominations.flatMap((n) => n.voters) : night?.dayVoters ?? [])];
	}
}

/** Whether a player is `what`: surely, perhaps (as a Spy or a Recluse may register), or not. */
function counts(state: GameState, id: SeatId, what: RuleWhat): 'yes' | 'may' | 'no' {
	const say = (may: boolean, must: boolean) => (must ? 'yes' : may ? 'may' : 'no');
	if (what === 'sick') return isDroisoned(state, id) ? 'yes' : 'no';
	if (what === 'evil' || what === 'good') { const a = registrations(state, id).alignments; return say(a.includes(what), a.every((x) => x === what)); }
	return say(canRegisterAsTeam(state, id, what), mustRegisterAsTeam(state, id, what));
}

/**
 * Every answer the ability could give, the true ones first and marked. More than one is true only where a player may
 * register in more than one way. Nothing, if players are still to be chosen.
 */
export function outcomes(state: GameState, r: Rule, to: SeatId, chosen: SeatId[] = []): Outcome[] {
	if (chosen.length < ruleChooses(r)) return [];
	const name = (id: SeatId) => state.seats[id].name;
	if (r.how === 'character') {
		const [id] = chosen, may = registrations(state, id).characters, script = getScript(state.scriptId), called = (c: CharacterId) => `${name(id)} is the ${charDef(script, c).name}`;
		const all = [...new Set([...may, ...script.characters.map((c) => c.id)])];
		return all.map((c) => ({ text: called(c), truthful: may.includes(c) }));
	}
	const round = r.how === 'far' || r.how === 'way', who = round ? clockwiseFrom(state, to) : about(state, r, to, chosen), n = state.order.length;
	const one = ruleChooses(r) === 1 && !round, how: RuleHow = one ? 'any' : r.how;
	const sure = who.filter((id) => counts(state, id, r.what) === 'yes'), perhaps = who.filter((id) => counts(state, id, r.what) === 'may').slice(0, 6);
	const step = (id: SeatId) => who.indexOf(id) + 1, near = (id: SeatId) => Math.min(step(id), n - step(id));
	const NONE = round ? 'There is none' : 'None of them', WAYS = ['Clockwise', 'Anticlockwise', 'The same both ways'];
	/** The answer if these and no others count. */
	const answer = (ids: SeatId[]): string[] => {
		if (how === 'any') return [ids.length ? 'Yes' : 'No'];
		if (how === 'count') return [String(ids.length)];
		if (!ids.length) return [NONE];
		if (how === 'which') return ids.map(name);
		if (how === 'far') return [String(Math.min(...ids.map(near)))];
		const right = Math.min(...ids.map(step)), left = Math.min(...ids.map((id) => n - step(id)));
		return [WAYS[right < left ? 0 : left < right ? 1 : 2]];
	};
	const truths = new Set<string>();
	for (let m = 0; m < 1 << perhaps.length; m++) for (const a of answer([...sure, ...perhaps.filter((_, i) => m >> i & 1)])) truths.add(a);
	const every = how === 'any' ? ['Yes', 'No'] : how === 'count' ? Array.from({ length: Math.max(1, Math.min(who.length, 8)) + 1 }, (_, i) => String(i)) : how === 'which' ? [...(who.length ? who : state.order).map(name), NONE] : how === 'far' ? Array.from({ length: Math.floor(n / 2) }, (_, i) => String(i + 1)) : WAYS;
	return [...truths, ...every.filter((x) => !truths.has(x))].map((text) => ({ text, truthful: truths.has(text) }));
}

/** Abilities ready to be given to an Amnesiac. Those with a rule are worked out by the app; the rest are the Storyteller's to run. */
export const READY_RULES: { name: string; rule?: Rule; text?: string }[] = [
	{ name: 'Two under the lamp', rule: { when: 'night', who: 'two', what: 'minion', how: 'any' } },
	{ name: 'Good fences', rule: { when: 'night', who: 'neighbours', what: 'townsfolk', how: 'count' } },
	{ name: 'The far bell', rule: { when: 'night', who: 'living', what: 'demon', how: 'far' } },
	{ name: 'Weathercock', rule: { when: 'night', who: 'living', what: 'minion', how: 'way' } },
	{ name: 'Gravedigger\u2019s tally', rule: { when: 'night', who: 'dead', what: 'evil', how: 'count' } },
	{ name: 'Counting hands', rule: { when: 'night', who: 'voters', what: 'evil', how: 'count' } },
	{ name: 'Pointing fingers', rule: { when: 'night', who: 'nominators', what: 'evil', how: 'any' } },
	{ name: 'Odd one out', rule: { when: 'night', who: 'three', what: 'outsider', how: 'which' } },
	{ name: 'Sick bed', rule: { when: 'night', who: 'one', what: 'sick', how: 'any' } },
	{ name: 'One true look', rule: { when: 'once', who: 'one', what: 'evil', how: 'character' } },
	{ name: 'Honest company', rule: { when: 'day', who: 'three', what: 'good', how: 'count' } },
	{ name: 'Ward', text: 'Each night, choose a player: if the Demon attacks them tonight, nobody dies.' },
	{ name: 'Witness', text: 'If you die at night, you learn one Minion.' },
	{ name: 'Lantern', text: 'The first time you nominate an evil player, you learn that they are evil.' },
	{ name: 'Clean water', text: 'Each night, choose a player: they cannot be drunk or poisoned tonight.' },
	{ name: 'Loud voice', text: 'While you are alive, your vote counts twice.' },
	{ name: 'Penitent', text: 'Once per game, by day, publicly choose a player: if they are the Demon, they are drunk until dusk.' },
	{ name: 'Second wind', text: 'The first time you would die, you do not.' },
	{ name: 'Gatekeeper', text: 'Each night, choose a player: they may not nominate tomorrow.' }
];

/** How near a guess at one's own ability comes, by the parts of it. */
export type Heat = 'Cold' | 'Warm' | 'Hot' | 'Bingo';
export const HEATS: readonly Heat[] = ['Cold', 'Warm', 'Hot', 'Bingo'];
const SIDES: readonly RuleWhat[] = ['evil', 'demon', 'minion'];
/** (what makes no difference to the ability is no part of a guess at it: whose character it is, how one player is answered for) */
const bare = (r: Rule): Rule => (r.how === 'character' ? { ...r, who: 'one', what: 'evil' } : r.how === 'far' || r.how === 'way' ? { ...r, who: 'living' } : r.who === 'one' ? { ...r, how: 'any' } : r);
export function heatOf(rule: Rule, guessed: Rule): Heat {
	const is = bare(rule), guess = bare(guessed);
	if (is.how !== guess.how && (is.how === 'character' || guess.how === 'character')) return is.when === guess.when && is.who === guess.who ? 'Warm' : 'Cold';
	const what = is.what === guess.what ? 3 : SIDES.includes(is.what) && SIDES.includes(guess.what) ? 1.5 : 0, n = what + (is.how === guess.how ? 2 : 0) + (is.who === guess.who ? 1 : 0) + (is.when === guess.when ? 1 : 0);
	return n === 7 ? 'Bingo' : n >= 5 ? 'Hot' : n >= 3 ? 'Warm' : 'Cold';
}

/** Every ability that can be put together from the parts, and says something. */
export const ALL_RULES: readonly Rule[] = (Object.keys(RULE_WHEN) as RuleWhen[]).flatMap((when) => (Object.keys(RULE_WHO) as RuleWho[]).flatMap((who) => (Object.keys(RULE_WHAT) as RuleWhat[]).flatMap((what) => (Object.keys(RULE_HOW) as RuleHow[]).map((how): Rule => ({ when, who, what, how })))))
	.filter((r) => (Object.keys(r) as (keyof Rule)[]).every((k) => r[k] === bare(r)[k]));
