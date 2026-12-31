/**
 * announce.ts - what the whole room is told after a command.
 *
 * Deaths at dawn and by day, each vote's result, executions, the Virgin and the
 * Slayer, and the end of the game. Only public facts: a Monk's save, a starpass, a
 * Scarlet Woman taking over, who is drunk or poisoned and which ability
 * stopped a death are never announced. Pure, so the simulator can check it
 * (tests/sim) as well as the Storyteller's screen and the players' phones.
 */
import type { GameEvent, GameState, SeatId } from '../core/index.ts';
import { STORYTELLER, charDef, getScript } from '../core/index.ts';
import type { Announcement } from './protocol.ts';

/** The Leviathan is known to everyone: what it means the first day, and after that how long is left. */
function leviathanWord(s: GameState, day: number): string[] {
	if (!s.seats.some((x) => x.character === 'leviathan' && x.alive)) return [];
	return day === 1 ? ['A Leviathan is in play. It does not kill.', 'Evil wins if two good players are executed, or when day 5 ends.'] : [day >= 5 ? 'The Leviathan’s last day: find it now, or evil wins.' : `The Leviathan: day ${day} of 5.`];
}

/** `inkOf`: a seat's colour by its place in the circle, for a death written large (the screens pass theirs). */
export function announce(prev: GameState, events: GameEvent[], next: GameState, inkOf: (place: number) => number = () => 6): Announcement[] | null {
	const out: Announcement[] = [];
	const nm = (id: SeatId) => (id === STORYTELLER ? 'The Storyteller' : next.seats[id]?.name ?? '?');
	// A death is written large in the dead player's own colour; the winners in their team's ink.
	const named = (id: SeatId) => ({ text: nm(id), ink: inkOf(Math.max(0, next.order.indexOf(id))) });
	for (const e of events) {
		switch (e.type) {
			case 'day-began': {
				// Who the room saw alive at dusk and sees dead now: not someone killed and brought back in the night (the Professor), nor someone already dead at dusk whom the night brought back and killed again.
				// (one the night kept safe may die as it ends: the Lleech, its host gone)
				const alive = new Set(prev.night?.aliveAtDusk ?? []);
				const dead = [...new Set([...(prev.night?.deaths ?? []), ...events.flatMap((x) => (x.type === 'died' ? [x.seat] : []))])].filter((d) => alive.has(d) && !next.seats[d].alive);
				const wails = dead.filter((d) => next.banshees?.includes(d));
				out.push({ title: `Day ${e.n} dawns`, lines: [...(dead.length ? dead.map((d) => `${nm(d)} died in the night.`) : ['Nobody died in the night.']), ...leviathanWord(next, e.n)], big: dead.map(named) });
				const h = prev.night?.hadikhia;
				if (h) {
					const back = h.seats.filter((x) => !alive.has(x) && next.seats[x].alive);
					out.push({ title: 'The Al-Hadikhia', lines: [`The Al-Hadikhia chose ${h.seats.map(nm).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`, 'Each of them chose to live or to die.', ...back.map((x) => `${nm(x)} is alive again.`)] });
				}
				if (prev.night?.clues?.length) out.push({ title: 'A sign', lines: [...prev.night.clues] });
				if (prev.night?.fearChanged) out.push({ title: 'A Fearmonger', lines: ['The Fearmonger has chosen somebody new.', 'If the Fearmonger nominates that player and they are executed, that player\u2019s team loses.'] });
				for (const x of events) if (x.type === 'vizier-known') out.push({ title: 'The Vizier', lines: [`${nm(x.seat)} is the Vizier.`, 'They cannot die by day. After any vote in which a good player raised a hand, they may have the nominee executed at once.'], big: [named(x.seat)] });
				for (const w of wails) out.push({ title: 'The Banshee', lines: [`${nm(w)} was the Banshee, and the Demon killed them.`, 'From now on they may nominate twice a day, and their vote counts twice.'], big: [named(w)] });
				break;
			}
			case 'effect-added':
				if (e.effect.kind === 'amigo') out.push({ title: 'The Gnome\u2019s friend', lines: [`${nm(e.effect.target)} is on the same side as ${nm(e.effect.by!)}, the Gnome.`, `Whoever nominates ${nm(e.effect.target)} may be killed for it by the Gnome.`], big: [named(e.effect.target)] });
				break;
			case 'traveller-joined':
				if (e.character === 'matron') out.push({ title: 'The Matron', lines: [`${nm(e.seat)} is the Matron, and may have players change seats.`, 'While they live, nobody leaves their seat to talk in private.'] });
				if (e.character === 'bishop') out.push({ title: 'The Bishop', lines: [`${nm(e.seat)} is the Bishop.`, 'While they live, only the Storyteller nominates.'] });
				break;
			case 'seats-swapped':
				if (e.by !== undefined) out.push({ title: 'The Matron', lines: [`${nm(e.a)} and ${nm(e.b)} change seats.`] });
				break;
			case 'token-given':
				out.push({ title: 'The Beggar', lines: [`${nm(e.from)} gives ${nm(e.to)} their vote.`] });
				break;
			case 'scapegoat':
				if (prev.phase.kind === 'day') out.push({ title: 'The Scapegoat', lines: [`${nm(e.seat)}, the Scapegoat, is executed instead of ${nm(e.instead)}.`] });
				break;
			case 'nominated': {
				// A riot: no vote, and they die where they stand (or are still there: why is never said).
				if (!e.riot) break;
				const gone = !next.seats[e.nominee].alive;
				out.push({ title: 'A riot', lines: [`${nm(e.nominator)} nominates ${nm(e.nominee)}.`, gone ? `${nm(e.nominee)} dies. There is no vote.` : `${nm(e.nominee)} lives on. There is no vote.`, ...(next.phase.kind === 'over' || next.day?.riot?.over ? [] : [`${nm(e.nominee)} nominates somebody alive, now.`])], ...(gone ? { big: [named(e.nominee)] } : {}) });
				break;
			}
			case 'storyteller-executed':
				out.push({ title: 'Execution', lines: ['The Storyteller is executed.'], big: [{ text: 'The Storyteller', ink: 8 }] });
				break;
			case 'vote-tallied': {
				if (e.secret) { out.push({ title: `The vote on ${nm(e.nominee)} is over`, lines: ['Everyone\u2019s eyes were closed. Nobody is told how it went.'] }); break; }
				const block = next.day?.block ?? null;
				const lines = [e.outcome === 'on-the-block' ? `${nm(e.nominee)} is on the block.`
					: e.outcome === 'tied' ? 'A tie: nobody is on the block.' : `Not enough. ${e.needed} were needed.`];
				if (e.outcome === 'not-enough' && block !== null) lines.push(`${nm(block)} is still on the block.`);
				out.push({ title: `${e.votes} vote${e.votes === 1 ? '' : 's'} for ${nm(e.nominee)}`, lines });
				break;
			}
			case 'executed': {
				// A madness execution at night is not announced: the room learns of the death at dawn.
				if (prev.phase.kind === 'night') break;
				const virgin = events.some((x) => x.type === 'ability-spent' && x.ability === 'virgin');
				// What the room sees: the player dies (a Zombuul's first death looks like one), or is still there.
				// Why they are still there (the Fool, the Tea Lady...) is never said.
				const dies = events.some((x) => (x.type === 'died' || x.type === 'seems-dead') && x.seat === e.seat);
				const survives = events.some((x) => x.type === 'survived-execution' && x.seat === e.seat);
				// A Zombuul who already seems dead and is saved looks, to the room, like a dead player executed: nothing is said that a dead player would not get.
				const looksDead = !prev.seats[e.seat].alive;
				const wasDead = !prev.seats[e.seat].alive && !prev.seats[e.seat].undead;
				// Neither dies nor survives, and was alive: the game ended with the execution (the Mastermind's day, the Evil Twin), and the winner says the rest.
				const fate = dies ? `${nm(e.seat)} dies.` : survives && looksDead ? `${nm(e.seat)} was already dead.` : survives ? `${nm(e.seat)} does not die.` : wasDead ? `${nm(e.seat)} was already dead.` : null;
				const played = events.find((x) => x.type === 'roshambo' && x.seat === e.seat);
				if (played?.type === 'roshambo') { out.push({ title: 'The Psychopath', lines: [`${nm(e.seat)} is executed.`, `They play rock-paper-scissors for their life, and ${played.lost ? 'lose' : 'win'}.`, ...(fate ? [fate] : [])], big: dies ? [named(e.seat)] : [] }); break; }
				out.push(virgin
					? { title: 'The Virgin!', lines: [`${nm(e.seat)} nominated the Virgin.`, `${nm(e.seat)} is executed.`, ...(fate ? [fate] : [])] }
					: { title: 'Execution', lines: [`${nm(e.seat)} is executed.`, ...(fate ? [fate] : [])], big: dies ? [named(e.seat)] : [] });
				break;
			}
			case 'died':
			case 'seems-dead': {
				// The other deaths the room sees happen by day. A Witch's curse is never named: the room sees only a death.
				if (prev.phase.kind !== 'day') break;
				const title = e.cause === 'exile' ? 'Exile' : e.cause === 'gunslinger' ? 'The Gunslinger' : e.cause === 'gangster' ? 'The Gangster' : e.cause === 'gnome' ? 'The Gnome' : e.cause === 'doomsayer' ? 'The Doomsayer' : e.cause === 'witch' || e.cause === 'golem' || e.cause === 'harpy' ? 'A death' : null;
				if (!title) break;
				out.push({ title, lines: [...(e.cause === 'exile' ? [`${nm(e.seat)} is exiled.`] : []), `${nm(e.seat)} dies.`], big: [named(e.seat)] });
				break;
			}
			case 'goblin-claimed':
				out.push({ title: 'The Goblin?', lines: [`${nm(e.seat)} claims to be the Goblin.`, 'If it is true and they are executed today, their team wins.'] });
				break;
			case 'psychopath-struck': {
				const dies = events.some((x) => (x.type === 'died' || x.type === 'seems-dead') && x.seat === e.target);
				out.push({ title: 'The Psychopath', lines: [`${nm(e.by)} says they are the Psychopath, and strikes at ${nm(e.target)}.`, dies ? `${nm(e.target)} dies.` : 'Nothing happens.'], big: dies ? [named(e.target)] : [] });
				break;
			}
			case 'evil-guessed': {
				const list = (xs: number[]) => xs.map(nm).join(' and ');
				out.push({ title: 'The Alsaahir', lines: [`${nm(e.by)} names the whole evil team.`, ...(e.minions.length ? [`Minion${e.minions.length > 1 ? 's' : ''}: ${list(e.minions)}.`] : []), ...(e.demons.length ? [`Demon: ${list(e.demons)}.`] : []), e.right ? 'They are right.' : 'Nothing happens.'] });
				break;
			}
			case 'vizier-forced':
				out.push({ title: 'The Vizier', lines: [`${nm(e.by)} asks for ${nm(e.nominee)} to be executed at once.`, e.done ? 'It is done.' : 'Nothing happens.'] });
				break;
			case 'boom':
				out.push({ title: 'The Boomdandy', lines: [`${nm(e.seat)} was the Boomdandy.`, ...(events.some((x) => x.type === 'died' && x.cause === 'boomdandy') ? ['All the rest die, but for these:'] : ['These are left:']), 'Everyone, point at a player, the dead too. Whoever the most of you point at dies.'], big: e.survivors.map(named) });
				break;
			case 'pointed':
				out.push(e.seat === null ? { title: 'The Boomdandy', lines: ['Nobody dies.'] } : { title: 'The Boomdandy', lines: [`Most of you point at ${nm(e.seat)}.`, events.some((x) => (x.type === 'died' || x.type === 'seems-dead') && x.seat === e.seat) ? `${nm(e.seat)} dies.` : `${nm(e.seat)} does not die.`], big: [named(e.seat)] });
				break;
			case 'wraith-guessed':
				out.push({ title: `A guess at the ${e.as ? charDef(getScript(next.scriptId), e.as).name : 'Wraith'}`, lines: [`${nm(e.by)} says ${nm(e.target)} is the ${e.as ? charDef(getScript(next.scriptId), e.as).name : 'Wraith'}.`, 'Nobody is told if it is so.'] });
				break;
			case 'cult-called':
				out.push({ title: 'A cult', lines: [`${nm(e.by)} claims to be the Cult Leader, and asks everyone to join.`, 'If every good player joins, and it is true, the Cult Leader\u2019s team wins.'] });
				break;
			case 'damsel-guessed':
				out.push({ title: 'A guess at the Damsel', lines: [`${nm(e.by)} says ${nm(e.target)} is the Damsel.`, e.right ? 'They are.' : 'Nothing happens.'] });
				break;
			case 'slayer-shot':
				// A hit that something stopped (the Tea Lady's neighbour...) looks like a miss.
				const dies = events.some((x) => (x.type === 'died' || x.type === 'seems-dead') && x.seat === e.target);
				out.push({ title: 'The Slayer', lines: [`${nm(e.by)} shoots ${nm(e.target)}.`, dies ? `${nm(e.target)} dies.` : 'Nothing happens.'], big: dies ? [named(e.target)] : [] });
				break;
			case 'game-over':
				out.push({ title: e.winner === 'good' ? 'Good wins' : 'Evil wins', lines: [e.reason], big: [{ text: e.winner === 'good' ? 'Good' : 'Evil', ink: e.winner === 'good' ? 12 : 8 }, { text: 'wins', ink: e.winner === 'good' ? 12 : 8 }] });
				break;
		}
	}
	const dusk = events.some((e) => e.type === 'night-began') && prev.phase.kind === 'day';
	if (dusk && !events.some((e) => e.type === 'executed') && prev.day?.executed === null) {
		out.push({ title: 'Dusk', lines: ['Nobody is executed today.'] });
	}
	return out.length ? out : null;
}
