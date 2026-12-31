import assert from 'node:assert/strict';
import {
	emptyState, perform, performAll, nextStep, stepAction, getScript, teamAlignment, charDef, evilLearnEachOther, pickSpec, nameable, infoCandidates
} from '../src/core/index.ts';
import type { Command, GameEvent, GameState, NightStep, SeatId } from '../src/core/index.ts';
import { suggestInfo, plagueOptions, plagueSeats } from '../src/core/index.ts';

const TB = getScript('trouble-brewing');
export const NAMES = 'Ada Bram Cael Dorn Esme Fenn Gwen Hal Isolde Jory Kit Lior Maud Ned Orla'.split(' ');

/**
 * A game at the start of night 1 with exactly these characters in seat order.
 * Bluffs are filled in automatically; team counts are not checked unless `strict`.
 */
export function game(characters: string[], opts: { drunkBelieves?: string; redHerring?: SeatId; strict?: boolean } = {}): GameState {
	const inPlay = new Set(characters);
	const bluffs = evilLearnEachOther(characters.length)
		? TB.characters.filter((c) => teamAlignment(c.team) === 'good' && !inPlay.has(c.id) && c.id !== opts.drunkBelieves).slice(0, 3).map((c) => c.id)
		: [];
	const firstGood = characters.findIndex((c) => teamAlignment(charDef(TB, c).team) === 'good');
	const needsHerring = characters.includes('fortune-teller') || opts.drunkBelieves === 'fortune-teller';
	return ok(emptyState(), [
		{ type: 'create', names: NAMES.slice(0, characters.length) },
		{
			type: 'assign', characters, bluffs,
			drunkBelieves: opts.drunkBelieves,
			redHerring: opts.redHerring ?? (needsHerring ? firstGood : null),
			allowNonstandard: !opts.strict
		},
		{ type: 'begin' }
	]);
}

/** While set, every event the helpers' commands cause is also gathered here (for a test that reads the log). */
export const trace: { into: GameEvent[] | null } = { into: null };

export function ok(state: GameState, cmds: Command | Command[]): GameState {
	const r = performAll(state, Array.isArray(cmds) ? cmds : [cmds]);
	if (!r.ok) assert.fail(`refused: ${r.error}`);
	trace.into?.push(...r.events);
	return r.state;
}

export function refused(state: GameState, cmd: Command, pattern?: RegExp): string {
	const r = perform(state, cmd);
	if (r.ok) assert.fail(`expected "${cmd.type}" to be refused`);
	if (pattern) assert.match(r.error, pattern);
	return r.error;
}

/** The next step's kind and seat, as "kind:seat" (or just "kind"). */
export function next(state: GameState): string | null {
	return nextStep(state)?.id ?? null;
}

/**
 * Resolve wake steps until the night is over, using the given command for a
 * step kind if there is one, else a harmless default: acknowledge, a true
 * suggestion, or a choice of the first other living player.
 */
export function playNight(state: GameState, by: Record<string, Command> = {}): GameState {
	let s = state;
	for (let guard = 0; guard < 50; guard++) {
		const step = nextStep(s);
		// Straight through dawn to the nominations, which is where most tests want to be.
		if (!step) return ok(s, [{ type: 'end-night' }, { type: 'open-nominations' }]);
		const given = by[step.id] ?? by[step.kind];
		let cmd: Command;
		if (given) cmd = given;
		else if (stepAction(step.kind) === 'acknowledge') cmd = { type: 'acknowledge' };
		else if (stepAction(step.kind) === 'choose') {
			const other = s.seats.find((x) => x.alive && x.id !== step.seat && s.seats[x.id].character !== 'imp')!;
			cmd = { type: 'choose', target: other.id, mayorRedirect: null };
		} else {
			const chosen = step.kind === 'fortune-teller' ? [0, 1] : ['ravenkeeper', 'village-idiot'].includes(step.kind) ? [0] : [];
			const info = suggestInfo(s, step.kind, step.seat!, chosen);
			if (!info) assert.fail(`no truthful suggestion for ${step.id}`);
			cmd = { type: 'tell', info };
		}
		s = ok(s, cmd);
		if (s.phase.kind === 'over') return s;
	}
	assert.fail('night did not finish');
}

/**
 * A game on any script at the start of night 1, with exactly these characters
 * in seat order. Bluffs are filled in automatically; team counts are not checked.
 */
export function gameOn(scriptId: string, characters: string[], opts: { drunkBelieves?: string; lunaticBelieves?: string; redHerring?: SeatId; evilTwin?: SeatId } = {}): GameState {
	const script = getScript(scriptId);
	const inPlay = new Set(characters);
	const bluffs = evilLearnEachOther(characters.length)
		? script.characters.filter((c) => teamAlignment(c.team) === 'good' && !inPlay.has(c.id) && c.id !== opts.drunkBelieves).slice(0, 3).map((c) => c.id)
		: [];
	return ok(emptyState(), [
		{ type: 'create', names: NAMES.slice(0, characters.length), scriptId },
		{ type: 'assign', characters, bluffs, drunkBelieves: opts.drunkBelieves, lunaticBelieves: opts.lunaticBelieves, evilTwin: opts.evilTwin, redHerring: opts.redHerring ?? null, allowNonstandard: true },
		{ type: 'begin' }
	]);
}

/**
 * Play the rest of the night with harmless defaults, any script: the given
 * command for a step kind or id if there is one; else acknowledge, a true
 * suggestion, or the first players the ability may choose (no one, if it may).
 * Stops at dawn (does not end the night).
 */
export function autoNight(state: GameState, by: Record<string, Command> = {}, until?: string, each?: (s: GameState, step: NightStep) => void): GameState {
	let s = state;
	for (let guard = 0; guard < 80; guard++) {
		const step = nextStep(s);
		if (!step || s.phase.kind !== 'night' || step.kind === until) return s;
		each?.(s, step);
		const given = by[step.id] ?? by[step.kind];
		let cmd: Command;
		if (given) cmd = given;
		// (an Amnesiac with no ability yet)
		else if (step.kind === 'amnesiac-hand' && !s.riddles?.some((x) => x.seat === step.seat)) cmd = { type: 'amnesiac-set', seat: step.seat!, name: 'Good fences', text: 'Each night, learn if any of your living neighbours is evil.', rule: { when: 'night', who: 'neighbours', what: 'evil', how: 'any' } };
		else if (stepAction(step.kind) === 'acknowledge') cmd = { type: 'acknowledge', mayorRedirect: null };
		else if (stepAction(step.kind) === 'choose') {
			const spec = pickSpec(s, step.kind, step.seat);
			// Who somebody is to be (the Kazali's Minions, the Summoner's Demon): the first it can be, for the first it suits.
			const named = nameable(s, step.kind, step.seat);
			if (named && !spec.noneAllowed) {
				const who = [...s.seats].sort((a, b) => Number(b.alive) - Number(a.alive)).filter((x) => x.id !== step.seat && !x.traveller && !['minion', 'demon'].includes(charDef(getScript(s.scriptId), x.character).team));
				cmd = named.flatMap((character) => (spec.count ? who.map((x) => x.id) : [null]).map((t) => ({ type: 'choose', ...(t === null ? {} : { targets: [t] }), character, summonWho: who[0].id, typhonMinion: getScript(s.scriptId).characters.find((c) => c.team === 'minion' && !s.seats.some((x) => x.character === c.id))?.id, evilTwin: s.seats.find((x) => x.alignment === 'good' && x.id !== t)?.id }) as Command)).find((c) => performAll(s, [c]).ok) ?? { type: 'choose', none: true };
			} else if (spec.character === 'instead' && !spec.noneAllowed) {
				// The Ojo: whoever stands first and is no Demon, by their character.
				const first = s.seats.find((x) => x.alive && charDef(getScript(s.scriptId), x.character).team !== 'demon' && x.id !== step.seat)!;
				cmd = { type: 'choose', character: first.character, ojoDies: first.id };
			} else if (spec.noneAllowed || spec.character === 'instead') cmd = { type: 'choose', none: true };
			else {
				// Never the Demon or the Goon, so a default night changes as little as it can.
				const ok = (x: { id: SeatId; alive: boolean }) => spec.only || spec.onlySelf ? (spec.only?.includes(x.id) ?? x.id === step.seat) : x.id !== step.seat && (!spec.alive || x.alive) && (!spec.dead || !x.alive)
					&& charDef(getScript(s.scriptId), s.seats[x.id].character).team !== 'demon' && s.seats[x.id].character !== 'goon'
					&& !(spec.notLast && s.effects.some((e) => e.kind === 'chose-last' && e.by === step.seat && e.role === step.kind && e.target === x.id));
				const targets = s.seats.filter(ok).slice(0, spec.count).map((x) => x.id);
				// The Sailor drinks themself; the Innkeeper's first guest is the drunk one.
				cmd = { type: 'choose', targets, mayorRedirect: null, regurgitate: null, drunk: step.kind === 'sailor' ? step.seat! : targets[0],
					...(step.kind === 'widow' ? { widowTold: s.seats.find((x) => x.alignment === 'good')!.id } : {}), ...(step.kind === 'lycanthrope' ? { fauxPaw: s.seats.find((x) => x.alignment === 'good' && x.id !== step.seat)!.id, lycanGood: true } : {}),
					...(spec.character === 'required' ? { character: s.seats[targets[0]].character } : {}) };
				// Refused (the Pit-Hag needs a character not in play; too few are left at a small table): then the Demon or the Goon too, and a Townsfolk not yet in play.
				if (!performAll(s, [cmd]).ok) {
					const more = s.seats.filter((x) => x.id !== step.seat && (!spec.alive || x.alive) && (!spec.dead || !x.alive)).slice(0, spec.count).map((x) => x.id);
					const fresh = getScript(s.scriptId).characters.find((c) => c.team === 'townsfolk' && !s.seats.some((x) => x.character === c.id))?.id;
					const alt = { ...cmd, targets: more, drunk: step.kind === 'sailor' ? step.seat! : more[0], ...(spec.character === 'required' ? { character: fresh ?? s.seats[more[0]].character } : {}) } as Command;
					if (performAll(s, [alt]).ok) cmd = alt;
				}
			}
		} else {
			const chosen = step.kind === 'fortune-teller' ? [0, 1] : ['ravenkeeper', 'village-idiot'].includes(step.kind) ? [0] : [];
			let info = suggestInfo(s, step.kind, step.seat!, chosen);
			// A Vortox in play: the truth is refused, and the first answer on offer is a false one.
			// (or the receiver is drunk or poisoned, and nothing true is on offer: anything may be told.)
			if (!info || !performAll(s, [{ type: 'tell', info }]).ok) info = infoCandidates(s, step.kind, step.seat!, chosen)[0]?.info ?? info;
			if (!info) assert.fail(`no truthful suggestion for ${step.id}`);
			// Nothing false on offer to give (the Seamstress's picks are not made here): the Storyteller overrides.
			cmd = { type: 'tell', info, override: !performAll(s, [{ type: 'tell', info }]).ok };
		}
		// A Farmer lost: the first who may be the next. The Ogre's friend counts as good.
		if (step.kind === 'ogre') cmd = { ogreEvil: false, ...cmd } as Command;
		cmd = { pixieMad: true, politicianBlame: false, psychoLoses: true, ...cmd } as Command;
		const asked = perform(s, cmd);
		if (!asked.ok && asked.decision === 'newFarmer') cmd = s.seats.map((x) => ({ ...cmd, newFarmer: x.id }) as Command).find((c) => perform(s, c).ok) ?? cmd;
		// A No Dashii made by night: the first neighbour it may be.
		if (!asked.ok && asked.decision === 'poisonNeighbour') cmd = s.seats.map((x) => ({ ...cmd, poisonNeighbour: x.id }) as Command).find((c) => perform(s, c).ok) ?? cmd;
		// A Plague Doctor lost: the first ability to be had that somebody need not be named for.
		if (!asked.ok && asked.decision === 'plague') cmd = plagueOptions(s).flatMap((character) => [{ character }, ...(plagueSeats(s, character) ?? []).flatMap((to) => [{ character, to }, ...s.seats.map((x) => ({ character, to, twin: x.id }))])]).map((plague) => ({ ...cmd, plague }) as Command).find((c) => perform(s, c).ok) ?? cmd;
		s = ok(s, cmd);
	}
	assert.fail('night did not finish');
}
