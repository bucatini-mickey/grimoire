/**
 * How much of what can happen between the characters has been played, and found right by the simulator's checker.
 *
 *   node tests/sim/pairs.ts run <dir> <worker> <seconds>    games dealt so that pairs not yet met sit down together
 *   node tests/sim/pairs.ts report <dir>                    the percentages, over what every worker has seen
 *
 * Three things are counted, of every character in the app (the Travellers' pairs are given apart):
 *   together   two characters in one game, from its first night to its end, with no rule broken
 *   touched    one's ability landed on the other: chose them, changed them, killed or saved them, or told of them
 *   states     a character while drunk, poisoned, killed by night, executed, brought back, made mid-game, unmade, turned, lent
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { CATALOG, baseComposition, customScriptId, getScript, isModelled, rng } from '../../src/core/index.ts';
import type { GameEvent, GameState } from '../../src/core/index.ts';
import { play, shrink } from './sim.ts';

const EVERY = [...CATALOG, ...(getScript(customScriptId(['imp', 'chef'])).travellers ?? [])].filter((c) => isModelled(c.id)), ALL = EVERY.filter((c) => c.team !== 'traveller'), TEAM = new Map(EVERY.map((c) => [c.id, c.team as string]));
export const STATES = ['drunk', 'poisoned', 'killed by night', 'executed', 'brought back', 'made mid-game', 'unmade', 'turned', 'lent'] as const;
const key = (a: string, b: string) => (a < b ? `${a}+${b}` : `${b}+${a}`);
interface Seen { games: number; bad: number; together: Record<string, number>; touched: Record<string, number>; states: Record<string, number> }
const blank = (): Seen => ({ games: 0, bad: 0, together: {}, touched: {}, states: {} });
const [, , what, dir, worker, seconds] = process.argv;
const readAll = (): Seen => {
	const all = blank();
	for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => /^seen-.*\.json$/.test(x)) : []) {
		const s = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Seen;
		all.games += s.games; all.bad += s.bad;
		for (const k of ['together', 'touched', 'states'] as const) for (const [x, n] of Object.entries(s[k])) all[k][x] = (all[k][x] ?? 0) + n;
	}
	return all;
};

/** What one game shows, kept apart until it is known that nothing in it was wrong. */
function watcher() {
	const together = new Set<string>(), touched = new Set<string>(), states = new Set<string>();
	let last = '';
	const seats = (x: unknown): number[] => (typeof x === 'object' && x ? Object.entries(x).flatMap(([k, v]) => (k === 'players' && Array.isArray(v) ? (v as number[]) : k === 'player' && typeof v === 'number' ? [v] : [])) : []);
	return {
		together, touched, states,
		watch(b: GameState, _c: unknown, events: GameEvent[], a: GameState) {
			if (a.phase.kind === 'setup' || !a.seats[0]?.character) return;
			const now = a.seats.map((s) => s.character).concat(a.monsta ? ['lil-monsta'] : []).join();
			if (now !== last) { last = now; const cs = [...new Set(now.split(','))]; cs.forEach((x, i) => cs.slice(i + 1).forEach((y) => together.add(key(x, y)))); }
			for (const x of a.seats) for (const c of [x.gained?.character, x.lent?.character, x.eaten && !x.eaten.evil ? x.eaten.character : undefined]) if (c && c !== x.character) states.add(`${c}|lent`);
			const ch = (id: number) => (b.seats[id]?.character || a.seats[id]?.character), hit = (role: string | undefined | null, ids: number[]) => { if (role && TEAM.has(role)) for (const id of ids) if (ch(id) && TEAM.has(ch(id)) && ch(id) !== role) touched.add(key(role, ch(id))); };
			const st = (id: number, x: string) => states.add(`${ch(id)}|${x}`);
			for (const e of events) switch (e.type) {
				case 'chose': hit(e.role, e.targets); if (e.character) { if (TEAM.has(e.character) && TEAM.has(e.role) && e.character !== e.role) touched.add(key(e.role, e.character)); } if (ch(e.by) !== e.role) states.add(`${e.role}|lent`); break;
				case 'info-given': hit(e.role, seats(e.info)); if (ch(e.to) !== e.role) states.add(`${e.role}|lent`); break;
				case 'effect-added': hit(e.effect.role, [e.effect.target]); if (e.effect.kind === 'drunk' || e.effect.kind === 'poisoned') st(e.effect.target, e.effect.kind); break;
				case 'died': hit(e.cause === 'demon' ? b.seats.find((s) => TEAM.get(s.character) === 'demon')?.character : e.cause, [e.seat]); if (e.cause === 'execution') st(e.seat, 'executed'); else if (b.phase.kind === 'night') st(e.seat, 'killed by night'); break;
				case 'kill-prevented': { const by = b.seats.find((s) => TEAM.get(s.character) === 'demon')?.character; hit(by, [e.target]); break; }
				case 'revived': hit(e.by, [e.seat]); st(e.seat, 'brought back'); break;
				case 'character-changed': hit(e.by, [e.seat]); st(e.seat, 'unmade'); states.add(`${e.character}|made mid-game`); break;
				case 'became-demon': states.add(`${a.seats[e.seat].character}|made mid-game`); st(e.seat, 'unmade'); break;
				case 'adjusted': if (e.alive && !b.seats[e.seat].alive) st(e.seat, 'brought back'); if (e.alignment && e.character === undefined && e.alignment !== b.seats[e.seat].alignment) st(e.seat, 'turned'); break;
				case 'alignment-changed': st(e.seat, 'turned'); break;
			}
		}
	};
}

if (what === 'run') {
	mkdirSync(dir, { recursive: true });
	const before = readAll(), mine = blank(), end = Date.now() + Number(seconds) * 1000, round = Date.now() % 1e6, r = rng(round * 4 + Number(worker)), names = (t: string) => ALL.filter((c) => c.team === t).map((c) => c.id);
	const met = (k: string) => (before.together[k] ?? 0) + (mine.together[k] ?? 0) + 2 * Math.min(3, (before.touched[k] ?? 0) + (mine.touched[k] ?? 0));
	for (let g = 0; Date.now() < end; g++) {
		// Seats filled one by one with whoever has met the others least.
		const n = 7 + Math.floor(r() * 9), comp = baseComposition(n), cast: string[] = [];
		const add = (team: string, k: number) => { for (; k > 0; k--) { const from = names(team).filter((c) => !cast.includes(c)).map((c) => [cast.reduce((v, x) => v + 1 / (1 + met(key(c, x))), 0) + r() * 0.3, c] as const).sort((x, y) => y[0] - x[0]); if (from.length) cast.push(from[0][1]); } };
		// (now and then those who make the rarer things happen: they change, turn, bring back and borrow)
		const helpers = [['pit-hag', 'engineer'], ['barber', 'hatter'], ['summoner'], ['professor', 'shabaloth'], ['al-hadikhia', 'professor'], ['goon', 'bounty-hunter', 'cult-leader'], ['mezepheles', 'politician', 'ogre'], ['philosopher', 'cannibal', 'pixie'], ['alchemist', 'plague-doctor', 'boffin'], ['snake-charmer', 'fang-gu'], ['pit-hag', 'atheist'], ['pit-hag', 'legion'], ['riot', 'pit-hag'], ['shabaloth', 'pit-hag', 'goon'], ['al-hadikhia', 'pit-hag', 'cult-leader'], ['ogre', 'goon', 'shabaloth']];
		if (r() < 0.6) cast.push(...helpers[Math.floor(r() * helpers.length)]);
		add('demon', 1); if (r() < 0.35) { add('demon', 5); if (!cast.includes('pit-hag')) cast.push('pit-hag'); }
		add('minion', comp.minion + 1); add('outsider', comp.outsider + 1); add('townsfolk', comp.townsfolk + 3);
		const seed = Math.floor(r() * 1e9), w = watcher(), id = customScriptId(cast);
		let game;
		try { game = play(seed, id, n, w.watch); } catch (e) { mine.bad++; console.log(`CRASH ${seed} ${n} ${id}: ${(e as Error).stack?.split('\n').slice(0, 4).join(' ')}`); continue; }
		mine.games++;
		if (game.violations.length) {
			mine.bad++;
			const v = game.violations[0], file = `${dir}/bad-${v.rule}-${seed}.json`;
			console.log(`BROKEN ${v.rule} (${seed}, ${n} players): ${v.detail}`);
			if (readdirSync(dir).filter((f) => f.startsWith(`bad-${v.rule}-`)).length < 4) writeFileSync(file, JSON.stringify({ rule: v.rule, detail: v.detail, seed, commands: shrink(game.commands, v.rule) }, null, 1));
			continue;
		}
		for (const k of ['together', 'touched', 'states'] as const) for (const x of w[k]) mine[k][x] = (mine[k][x] ?? 0) + 1;
	}
	writeFileSync(`${dir}/seen-${round}-${worker}.json`, JSON.stringify(mine));
	console.log(`worker ${worker}: ${mine.games} games, ${mine.bad} with something wrong`);
} else {
	const s = readAll(), ids = ALL.map((c) => c.id), pairs = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => key(a, b))), pc = (n: number, of: number) => `${(100 * n / of).toFixed(1)}% (${n} of ${of})`;
	console.log(`${s.games} games, ${s.bad} with something wrong; ${ids.length} characters`);
	for (const k of ['together', 'touched'] as const) { console.log(`${k}: ${pc(pairs.filter((p) => s[k][p]).length, pairs.length)}; three times or more: ${pc(pairs.filter((p) => s[k][p] >= 3).length, pairs.length)}`); }
	const guests = EVERY.filter((c) => c.team === 'traveller').map((c) => c.id), theirs = guests.flatMap((a, i) => [...ids, ...guests.slice(i + 1)].map((b) => key(a, b)));
	for (const k of ['together', 'touched'] as const) console.log(`with one of the ${guests.length} Travellers, ${k}: ${pc(theirs.filter((p) => s[k][p]).length, theirs.length)}`);
	const left = pairs.filter((p) => !s.together[p]), kinds: Record<string, number> = {};
	for (const p of left) { const k = p.split('+').map((x) => TEAM.get(x)).sort().join('+'); kinds[k] = (kinds[k] ?? 0) + 1; }
	console.log('not yet together:', JSON.stringify(kinds), left.filter((p) => !p.split('+').every((x) => TEAM.get(x) === 'demon')).slice(0, 40).join(' '));
	// (nobody is ever lent a Demon's ability)
	const can = (c: string, x: string) => x !== 'lent' || TEAM.get(c) !== 'demon', all = ids.flatMap((c) => STATES.filter((x) => can(c, x)).map((x) => `${c}|${x}`));
	console.log(`states: ${pc(all.filter((x) => s.states[x]).length, all.length)}`);
	for (const x of STATES) { const those = ids.filter((c) => can(c, x)), no = those.filter((c) => !s.states[`${c}|${x}`]); console.log(`  ${x}: ${pc(those.length - no.length, those.length)}${no.length && no.length < 40 ? ` not: ${no.join(' ')}` : ''}`); }
}
