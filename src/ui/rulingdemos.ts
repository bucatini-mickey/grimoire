/**
 * rulingdemos.ts - demos of the complicated interactions (task grim-059): each is a ready-made game, built by the
 * commands play uses and stopped just before the rule bites, for the Storyteller to step through on the real
 * grimoire and rule on. Open the app at #demos for the list, or #demo=<id> for one (src/ui/demo.ts has the
 * single-screen demos the review snapshots use; these are whole games). A demo is never saved and never recorded,
 * so it cannot touch a real game kept on the device.
 *
 * The last five (task grim-060) are questions the rules leave open. Each lists the ways it could be ruled
 * (`options`), one of them what the app does now, and argues for none.
 *
 * What each says to the Storyteller is written beside the game that makes it true, and tests/rulingdemos.test.ts
 * plays every demo through with the commands its steps name and checks what it says the app does.
 */
import * as G from '../core/index.ts';
import type { Command, GameEvent, GameState } from '../core/index.ts';

export interface DemoGame {
	events: GameEvent[];
	state: GameState;
}

export interface RulingDemo {
	/** The address: #demo=<id>. */
	id: string;
	title: string;
	/** A line on the list page. */
	about: string;
	/** The script it is played on, by name. */
	on: string;
	/** What the Storyteller is asked to rule on. */
	question: string;
	/** What to do on the Storyteller's screen, in order. */
	steps: string[];
	/** What the app does now, plainly. */
	now: string[];
	/** Where the rules are open: the ways it could be ruled, lettered on the pages in this order. */
	options?: string[];
	/** The game as it opens. */
	build(): DemoGame;
}

const NAMES = ['Ada', 'Bram', 'Cael', 'Dorn', 'Esme', 'Fenn', 'Gwen', 'Hal', 'Isolde', 'Juno'];
const TB = 'trouble-brewing', BMR = 'bad-moon-rising', SNV = 'sects-and-violets';

/** A game being played by the commands play uses: every step is checked, and a refusal is a fault in the demo. */
export class DemoTable {
	state: GameState = G.emptyState();
	events: GameEvent[] = [];
	readonly id: string;
	constructor(id: string) { this.id = id; }

	/** Run commands in turn. */
	do(...cmds: Command[]): this {
		for (const c of cmds) {
			const r = G.perform(this.state, c);
			if (!r.ok) throw new Error(`demo ${this.id}: ${c.type} refused: ${r.error}`);
			this.state = r.state;
			this.events.push(...r.events);
		}
		return this;
	}

	/** Deal a game on a script: these characters in this order round the circle, the first three good characters out of play as bluffs. */
	deal(scriptId: string, characters: string[], more: Partial<Extract<Command, { type: 'assign' }>> = {}): this {
		const script = G.getScript(scriptId);
		const inPlay = new Set(characters);
		const bluffs = G.evilLearnEachOther(characters.length)
			? script.characters.filter((c) => G.teamAlignment(c.team) === 'good' && !inPlay.has(c.id)).slice(0, 3).map((c) => c.id)
			: [];
		return this.do(
			{ type: 'create', names: NAMES.slice(0, characters.length), scriptId },
			{ type: 'assign', characters, bluffs, redHerring: null, ...more },
			{ type: 'begin' }
		);
	}

	/**
	 * Wake the night's players in order until `until` (a step id or a kind) is next, or the night is over. A step is
	 * resolved by `by` (its id, else its kind); one with nothing to choose is acknowledged, and one that tells is
	 * given a true answer. A choosing step with no command is a fault in the demo: nothing is chosen for it.
	 */
	night(until: string | null, by: Record<string, Command> = {}): this {
		for (let guard = 0; guard < 80; guard++) {
			const step = G.nextStep(this.state);
			if (!step || this.state.phase.kind !== 'night') return this;
			if (until && (step.id === until || step.kind === until)) return this;
			let cmd = by[step.id] ?? by[step.kind];
			if (!cmd) {
				const action = G.stepAction(step.kind);
				if (action === 'acknowledge') cmd = { type: 'acknowledge', mayorRedirect: null };
				else if (action === 'tell') {
					const info = G.suggestInfo(this.state, step.kind, step.seat!, step.kind === 'fortune-teller' ? [0, 1] : step.kind === 'ravenkeeper' ? [0] : []);
					if (!info) throw new Error(`demo ${this.id}: no true answer for ${step.id}`);
					cmd = { type: 'tell', info };
				} else throw new Error(`demo ${this.id}: no command for ${step.id}`);
			}
			this.do(cmd);
		}
		throw new Error(`demo ${this.id}: the night did not end`);
	}

	/** The night's last wake is done: it is day. */
	dawn(): this {
		return this.do({ type: 'end-night' });
	}

	/** The day ends with no one on the block: night falls. */
	dusk(): this {
		return this.do({ type: 'end-day', executionSurvives: false });
	}

	result(): DemoGame {
		return { events: this.events, state: this.state };
	}
}

/** Who sits where, for the words of a demo: the names are the ones the game is dealt with, so the words cannot drift from it. */
class Cast {
	readonly script: string;
	readonly characters: string[];
	constructor(script: string, characters: string[]) { this.script = script; this.characters = characters; }
	/** A seat's name. */
	name(seat: number): string { return NAMES[seat]; }
	/** "the Exorcist" */
	the(seat: number): string { return 'the ' + G.charDef(G.getScript(this.script), this.characters[seat]).name; }
	/** "Esme (the Exorcist)" */
	at(seat: number): string { return `${NAMES[seat]} (${this.the(seat)})`; }
}

// ---- the demos ----------------------------------------------------------------------------------------

const SPY_NIGHT = new Cast(TB, ['imp', 'spy', 'recluse', 'empath', 'washerwoman', 'investigator', 'chef', 'fortune-teller']);
const SPY_DAY = new Cast(TB, ['imp', 'spy', 'recluse', 'virgin', 'slayer', 'soldier', 'mayor', 'chef']);
const HAG = new Cast(SNV, ['no-dashii', 'pit-hag', 'savant', 'artist', 'sage', 'clockmaker', 'juggler']);
const PUKKA = new Cast(BMR, ['pukka', 'mastermind', 'chambermaid', 'gossip', 'exorcist', 'minstrel', 'pacifist']);
const SHABALOTH = new Cast(BMR, ['shabaloth', 'mastermind', 'chambermaid', 'gossip', 'exorcist', 'minstrel', 'pacifist']);
const MASTER = new Cast(BMR, ['po', 'mastermind', 'chambermaid', 'minstrel', 'pacifist', 'fool', 'grandmother']);
const GOON = new Cast(BMR, ['pukka', 'devils-advocate', 'chambermaid', 'goon', 'sailor', 'minstrel', 'pacifist', 'fool']);
const MAD = new Cast(SNV, ['fang-gu', 'cerenovus', 'mutant', 'dreamer', 'oracle', 'sage', 'clockmaker']);

/** A cast on a mixed script, for characters no one edition holds together: those in play, then enough besides for bluffs and changes. */
const mixed = (name: string, characters: string[], others: string[] = []): Cast => new Cast(G.customScriptId([...characters, ...others], name), characters);
const MAYOR = mixed('Mayor and Vortox', ['vortox', 'scarlet-woman', 'mayor', 'slayer', 'virgin']);
const JUMP = mixed('Fang Gu and Innkeeper', ['fang-gu', 'mastermind', 'klutz', 'innkeeper', 'soldier', 'slayer', 'virgin'], ['mayor', 'monk', 'sage']);
const COURT = new Cast(BMR, ['pukka', 'mastermind', 'courtier', 'chambermaid', 'minstrel', 'pacifist', 'fool']);
const BACK = mixed('Shabaloth and Scarlet Woman', ['shabaloth', 'scarlet-woman', 'slayer', 'virgin', 'pacifist', 'artist', 'savant', 'saint'], ['mayor', 'soldier', 'fool']);
const SEEMS = mixed('Zombuul and Pit-Hag', ['zombuul', 'pit-hag', 'mastermind', 'slayer', 'virgin', 'pacifist', 'artist', 'savant', 'minstrel', 'mayor'], ['soldier', 'imp', 'fool', 'sailor', 'monk']);

export const RULING_DEMOS: RulingDemo[] = [
	{
		id: 'spy-recluse-night',
		title: 'The Spy and Recluse at night',
		about: 'What each night’s answer may be, with a Spy and a Recluse in play.',
		on: 'Trouble Brewing',
		question: 'The Spy may register as good, or as any Townsfolk or Outsider; the Recluse as evil, or as any Minion or Demon. Does the app offer the right answers, and would you have told these players these things?',
		steps: [
			`Night 1 opens at ${SPY_NIGHT.at(4)}. Tap Choose what they learn and read the answers on offer. One names ${SPY_NIGHT.name(1)} (${SPY_NIGHT.the(1)}) as a Townsfolk they are not.`,
			`Pick an answer and tap Done unshown. Do the same for ${SPY_NIGHT.at(5)}, who may be shown ${SPY_NIGHT.at(2)} as a Minion, then ${SPY_NIGHT.at(6)} and ${SPY_NIGHT.at(3)}.`,
			`${SPY_NIGHT.at(7)}: tap ${SPY_NIGHT.name(2)} and ${SPY_NIGHT.name(5)}, then Choose what they learn. Yes and No are both true.`,
			'Undo takes an answer back, so you can try another.'
		],
		now: [
			'The Spy counts as good, or as any Townsfolk or Outsider; the Recluse as evil, or as any Minion or Demon, even one not in play.',
			`Each answer is judged on its own, so ${SPY_NIGHT.name(1)} may read evil to the Chef for one pair and good to the Empath. Here the Chef may be told 0, 1 or 2, and the Empath 0 or 1.`,
			'The app lists every answer that could be true, with who it helps and why. You choose; a drunk or poisoned player may be told anything.',
			'A drunk or poisoned Spy or Recluse counts only as themself.'
		],
		build() {
			// Night 1 up to the Washerwoman (the evil team already know each other).
			return new DemoTable('spy-recluse-night').deal(TB, SPY_NIGHT.characters, { redHerring: 6 }).night('washerwoman').result();
		}
	},
	{
		id: 'spy-recluse-day',
		title: 'The Spy and Recluse by day',
		about: 'The Virgin is nominated and the Slayer shoots.',
		on: 'Trouble Brewing',
		question: 'When the Spy nominates the Virgin, or the Slayer shoots the Recluse, may they count as a Townsfolk or as the Demon? The app asks you each time. Is that the right moment to ask, and what would you answer?',
		steps: [
			`Day 1, nominations open. Tap Nominate, then ${SPY_DAY.at(1)}, then ${SPY_DAY.at(3)}, then Confirm. The app asks: does the Spy register as a Townsfolk?`,
			'Answer (tap Done if a card comes up) and look at the circle. Then Undo to try the other answer.',
			`Tap Slayer shot, then ${SPY_DAY.at(4)}, then ${SPY_DAY.at(2)}, then Confirm. The app asks: does the Recluse register as the Demon?`
		],
		now: [
			'The Virgin’s ability is spent either way. If the Spy counts as a Townsfolk, the Spy is executed at once and the day’s nominations end; if not, nothing happens.',
			'The Slayer’s shot is spent either way. If the Recluse counts as the Demon, the Recluse dies and the game goes on; if not, nothing happens.',
			'A drunk or poisoned Spy or Recluse is simply themself, and the app does not ask.'
		],
		build() {
			return new DemoTable('spy-recluse-day').deal(TB, SPY_DAY.characters).night(null).dawn().do({ type: 'open-nominations' }).result();
		}
	},
	{
		id: 'pit-hag-evil-twin',
		title: 'The Pit-Hag makes an Evil Twin',
		about: 'Who is the twin, and who is told what?',
		on: 'Sects & Violets',
		question: 'A Pit-Hag changes a character, not a side, so the new Evil Twin is still good. The app lets any other good player be their twin. Is that right, and are both twins told as they should be?',
		steps: [
			`Night 2 opens at ${HAG.at(1)}. Tap ${HAG.name(4)}, pick the Evil Twin from the characters, and tap Confirm.`,
			`The app asks which good player is ${HAG.name(4)}’s twin. Choose ${HAG.name(5)}.`,
			`${HAG.name(4)} and ${HAG.name(5)} are each woken once and shown their twin. Tap Name only on either wake to show names alone.`,
			`When the night’s wakes are done, tap ${HAG.name(4)} on the circle to see their side.`,
			'Undo to make someone else the Evil Twin, or to choose another twin.'
		],
		now: [
			'The new Evil Twin keeps their side, which is good. Any other good player may be named as their twin; an evil player may not.',
			'Each twin is told the other, once, on their own wake: the name and the character, or the name only (the same for both). No one else is told.',
			'Good cannot win while both twins live. If the good twin is executed, evil wins.'
		],
		build() {
			return new DemoTable('pit-hag-evil-twin').deal(SNV, HAG.characters).night(null).dawn().dusk().night('pit-hag').result();
		}
	},
	{
		id: 'exorcist-pukka',
		title: 'The Exorcist chooses a Pukka',
		about: 'The Pukka does not wake: does its victim die?',
		on: 'Bad Moon Rising',
		question: 'A Demon the Exorcist chooses does not wake to act. Does the Pukka’s earlier victim still die tonight, or stay poisoned until the Pukka next acts? The wording does not say.',
		steps: [
			`Night 2 opens at ${PUKKA.at(4)}. Tap ${PUKKA.at(0)} on the circle and tap Confirm.`,
			`${PUKKA.name(0)} is told who the Exorcist is: tap Done without the phone. The app asks for your ruling.`,
			`Try Stays poisoned, no death, and look at ${PUKKA.name(2)} on the circle (poisoned on night 1). Then Undo and try The earlier victim dies.`
		],
		now: [
			'The Pukka does not wake, so it chooses and poisons no one new tonight.',
			`Your ruling of 24 Nov is the first button: the earlier victim stays poisoned and alive, and dies on the Pukka’s next turn as usual. The other button kills ${PUKKA.name(2)} now and ends the poison.`,
			'No question is asked if the Pukka has no earlier victim, or is drunk or poisoned.'
		],
		build() {
			const t = new DemoTable('exorcist-pukka').deal(BMR, PUKKA.characters);
			t.night(null, { pukka: { type: 'choose', target: 2 } }).dawn().dusk();
			return t.night('exorcist').result();
		}
	},
	{
		id: 'exorcist-shabaloth',
		title: 'The Exorcist chooses a Shabaloth',
		about: 'The Shabaloth does not wake: may one come back?',
		on: 'Bad Moon Rising',
		question: 'A Demon the Exorcist chooses does not wake to act. May a player the Shabaloth killed last night still be brought back tonight, or does no one come back? The wording does not say.',
		steps: [
			`Night 3 opens at ${SHABALOTH.at(4)}. ${SHABALOTH.name(2)} and ${SHABALOTH.name(6)} died last night. Tap ${SHABALOTH.at(0)} on the circle and tap Confirm.`,
			`${SHABALOTH.name(0)} is told who the Exorcist is: tap Done without the phone. The app asks for your ruling.`,
			`Try No one comes back. Then Undo, try Someone may come back, and say who: ${SHABALOTH.name(2)}, ${SHABALOTH.name(6)}, or no one.`
		],
		now: [
			'The Shabaloth does not wake, so it kills no one tonight.',
			'Your ruling of 24 Nov is the first button: no one comes back, and the Shabaloth forgets whom it chose last night. The other button asks whom, from the dead it chose last night.',
			'No question is asked if none of the players it chose last night is dead, or if it is drunk or poisoned.'
		],
		build() {
			const t = new DemoTable('exorcist-shabaloth').deal(BMR, SHABALOTH.characters);
			t.night(null).dawn().dusk();
			t.night('shabaloth', { exorcist: { type: 'choose', target: 5 } });
			t.do({ type: 'choose', targets: [2, 6], regurgitate: null });
			t.night(null).dawn().dusk();
			return t.night('exorcist').result();
		}
	},
	{
		id: 'mastermind-day',
		title: 'The Mastermind’s extra day',
		about: 'The Demon is executed; the game goes on a day.',
		on: 'Bad Moon Rising',
		question: 'When the Demon is executed with the Mastermind alive, play goes on one more day, and whoever is executed then, their team loses. Is it right as it runs? The screen does not mark that day: should it?',
		steps: [
			`Day 1: ${MASTER.at(0)} is on the block with four votes. Tap End the day.`,
			`${MASTER.name(0)} is executed and dies, yet the game is not over. Night 2: ${MASTER.name(2)} wakes; tap Skip, then Start the day.`,
			`Day 2 is the Mastermind’s day. Open nominations, nominate ${MASTER.name(4)} (a good player), count three votes, then End the day: evil wins. Undo and try ${MASTER.at(1)}, or no one: good wins.`
		],
		now: [
			'The Demon’s death by execution does not end the game while the Mastermind is alive, sober and healthy. The room is told of the execution as usual, and nothing more.',
			'On the extra day, whoever is executed, their team loses, even one who survives the execution (the Pacifist, the Fool). If no one is executed, good wins.',
			'Nothing on screen says it is the Mastermind’s day: Day 2 looks like any other.'
		],
		build() {
			const t = new DemoTable('mastermind-day').deal(BMR, MASTER.characters);
			t.night(null).dawn().do({ type: 'open-nominations' });
			return t.do({ type: 'nominate', nominator: 2, nominee: 0 }, { type: 'vote', voters: [2, 3, 4, 5] }).result();
		}
	},
	{
		id: 'goon-turns',
		title: 'The Goon turns',
		about: 'Who is caught when several choose the Goon?',
		on: 'Bad Moon Rising',
		question: 'The first player each night to choose the Goon with their ability is drunk until dusk, and the Goon takes their side. Is that the right order of things? Nothing on the screen says the Goon has turned: is that enough?',
		steps: [
			`Night 2 opens at ${GOON.at(4)}. Try three ways to run it, with Undo between.`,
			`(a) ${GOON.name(4)}, ${GOON.name(1)} and ${GOON.name(0)} all choose ${GOON.name(3)} (the Goon).`,
			`(b) ${GOON.name(4)} chooses ${GOON.name(5)}, and ${GOON.name(1)} chooses ${GOON.name(3)}.`,
			`(c) ${GOON.name(4)} and ${GOON.name(1)} choose others, and only ${GOON.name(0)} chooses ${GOON.name(3)}.`,
			`After each, finish the night and tap ${GOON.name(3)} on the circle (Good or Evil). See who is drunk, and whether ${GOON.name(6)}, the Pukka’s earlier victim, dies.`
		],
		now: [
			'Only the first to choose the Goon each night is caught: drunk until dusk, so their ability does nothing, and the Goon takes their side, even if they were already drunk or poisoned.',
			`(a) The Sailor is first: drunk, and ${GOON.name(3)} stays good. The Devil’s Advocate and the Pukka choose ${GOON.name(3)} too, and are not caught.`,
			`(b) The Devil’s Advocate is drunk and ${GOON.name(3)} turns evil.`,
			`(c) The Pukka is drunk and ${GOON.name(3)} turns evil. It poisons no one, so its earlier victim lives.`,
			`${GOON.name(3)} is not told. Neither the circle nor the Chronicle mentions the turn.`
		],
		build() {
			const t = new DemoTable('goon-turns').deal(BMR, GOON.characters);
			t.night(null, { sailor: { type: 'choose', target: 5, drunk: 4 }, pukka: { type: 'choose', target: 6 }, 'devils-advocate': { type: 'choose', target: 7 } }).dawn().dusk();
			return t.result();
		}
	},
	{
		id: 'madness',
		title: 'Madness: executing for it',
		about: 'By day or at night, as the day’s one execution.',
		on: 'Sects & Violets',
		question: 'A player who breaks madness may be executed by the Storyteller, by day or at night. Is that how you would run it, and is it right that it always uses up the day’s one execution?',
		steps: [
			`Day 1. ${MAD.at(1)} made ${MAD.name(3)} mad as the Sage, and ${MAD.at(2)} has told the town what they are.`,
			`Under Madness tap ${MAD.name(2)}: executed, the day’s one execution. The Madness list goes, for the day has had its execution.`,
			`Undo. Open nominations and End the day with no execution. At night (from night 2) tap ${MAD.name(2)} under Madness: it counts as day 1’s execution.`
		],
		now: [
			'By day or at night, a madness execution is an ordinary execution and the day’s one: a second the same day is not offered, and the engine refuses it. A Demon executed this way ends the game as it does by day.',
			'At night it counts for the day just ended, and the room is told at dawn. It is refused on night 1, when no day has passed, and for a day that already had its execution.',
			'The Madness list says who must be mad today, and as what.'
		],
		build() {
			return new DemoTable('madness').deal(SNV, MAD.characters).night(null, { cerenovus: { type: 'choose', target: 3, character: 'sage' } }).dawn().result();
		}
	},
	{
		id: 'mayor-vortox',
		title: 'The Mayor and the Vortox',
		about: 'Three alive and no execution: the Mayor and the Vortox disagree.',
		on: 'A mixed script',
		question: 'Three players live and the day ends with no execution, with a Mayor and a Vortox both working. The Mayor says good wins, the Vortox says evil wins. Who wins?',
		steps: [
			`Day 2, three alive: ${MAYOR.at(0)}, ${MAYOR.at(2)} and ${MAYOR.at(3)}. Tap End the day with no one on the block, and read who wins.`,
			`For the Vortox’s rule on its own: tap Done, then Undo. Tap ${MAYOR.name(2)} on the circle, Poison, Close, then End the day again.`
		],
		now: [
			'Good wins. The app checks the Mayor’s three-player win first, so the game is over before the Vortox’s rule is looked at.',
			'A drunk or poisoned Mayor does not win, so the Vortox does. A drunk or poisoned Vortox has no such rule, so the Mayor does.',
			'Both wiki pages say the game ends at dusk, and neither speaks of the other. There is no official jinx for the pair.'
		],
		options: [
			'Good wins: the Mayor comes first (what the app does).',
			'Evil wins: the Vortox comes first.',
			'The Storyteller decides each time: the app asks at that dusk.'
		],
		build() {
			const t = new DemoTable('mayor-vortox').deal(MAYOR.script, MAYOR.characters);
			// Day 1 executes the Minion (a day with no execution would lose to the Vortox); the night's kill leaves three.
			t.night(null).dawn().do({ type: 'open-nominations' }, { type: 'nominate', nominator: 2, nominee: 1 }, { type: 'vote', voters: [2, 3, 4] }, { type: 'end-day' });
			return t.night(null, { vortox: { type: 'choose', target: 4 } }).dawn().do({ type: 'open-nominations' }).result();
		}
	},
	{
		id: 'fang-gu-innkeeper',
		title: 'The Fang Gu jumps and the Innkeeper',
		about: 'The Innkeeper keeps the Fang Gu safe, and it chooses an Outsider.',
		on: 'A mixed script',
		question: 'The Innkeeper is keeping the Fang Gu safe tonight, and the Fang Gu chooses an Outsider. Does the jump happen, and does the old Fang Gu die?',
		steps: [
			`Night 2 opens at ${JUMP.at(3)}. Tap ${JUMP.at(0)} and ${JUMP.name(4)} on the circle, tap Confirm, then tap ${JUMP.name(4)} is drunk.`,
			`At the Fang Gu, tap ${JUMP.at(2)} and Confirm. Look at the circle.`,
			`To compare: Undo back to the Innkeeper, keep ${JUMP.name(2)} safe in place of the Fang Gu (${JUMP.name(4)} still drunk), then choose ${JUMP.name(2)} again.`
		],
		now: [
			`The jump happens: the Fang Gu dies although it was being kept safe, and ${JUMP.name(2)} becomes an evil Fang Gu.`,
			'A safe Outsider is settled by the wiki: it does not die, so it does not turn, the Fang Gu lives, and the jump is still to come.',
			'A Fang Gu the Innkeeper makes drunk does nothing at all. Neither wiki page speaks of one that is itself kept safe.',
			'For comparison, the app does let the Innkeeper stop an Imp that chooses itself: it lives, and no one takes over.'
		],
		options: [
			'The jump happens and the old Fang Gu dies (what the app does).',
			'The jump happens and the old Fang Gu lives: two Fang Gu.',
			'No jump: no one dies, and it may jump another night.',
			'No jump: the Outsider simply dies.'
		],
		build() {
			return new DemoTable('fang-gu-innkeeper').deal(JUMP.script, JUMP.characters).night(null).dawn().dusk().night('innkeeper').result();
		}
	},
	{
		id: 'courtier-mastermind',
		title: 'The Courtier and the Mastermind',
		about: 'Executing the Demon ends its poison on the Courtier. Extra day or not?',
		on: 'Bad Moon Rising',
		question: 'The Courtier made the Mastermind drunk, then the Pukka poisoned the Courtier, so the Mastermind is sober. Executing the Pukka ends that poison, making the Mastermind drunk again. Is there an extra day?',
		steps: [
			`Day 1: ${COURT.at(0)} is on the block. ${COURT.at(2)} chose the Mastermind on night 1 and was then poisoned: tap ${COURT.name(2)} on the circle to see.`,
			'Close that panel, tap End the day, and see who wins.',
			`For the other outcome: tap Done, then Undo. Tap ${COURT.name(2)}, Kill, Close, then End the day. The drunkenness is gone for good, so play goes on.`
		],
		now: [
			'Good wins at once. The poison ends as the Pukka dies, so the Courtier is well again, and the Mastermind drunk again, when the app asks whether the game goes on.',
			'The wiki says a poisoned Courtier’s victim is sober, a dead player’s effects end at once, and a drunk Mastermind gives no extra day. It does not say which comes first here.',
			'Your ruling would also cover a poisoned Minstrel when the Poisoner is executed: the app now lets that Minstrel’s ability work.'
		],
		options: [
			'No extra day: judge after the death (what the app does).',
			'An extra day: judge as things stood when the Demon was executed.',
			'The Storyteller decides each time: the app asks.'
		],
		build() {
			const t = new DemoTable('courtier-mastermind').deal(BMR, COURT.characters);
			t.night(null, { courtier: { type: 'choose', character: 'mastermind' }, pukka: { type: 'choose', target: 2 } }).dawn().do({ type: 'open-nominations' });
			return t.do({ type: 'nominate', nominator: 3, nominee: 0 }, { type: 'vote', voters: [2, 3, 4, 5] }).result();
		}
	},
	{
		id: 'shabaloth-demon',
		title: 'The Shabaloth brings back a Demon',
		about: 'The new Shabaloth chose the old, dead one last night. May it return?',
		on: 'A mixed script',
		question: 'The first Shabaloth was executed and the Scarlet Woman took over. Last night the new one chose the dead one. May it come back, making two Demons? If so, does it act that same night?',
		steps: [
			`Night 3 opens at ${BACK.name(1)} (the Shabaloth). Tap ${BACK.name(3)} and ${BACK.name(4)} on the circle, then Confirm.`,
			`The app asks who comes back: tap ${BACK.name(0)} comes back (the first Shabaloth).`,
			`${BACK.name(0)} is alive again and woken this same night: choose two players for them, or tap Skip.`,
			`Undo back to try ${BACK.name(2)}, or no one, instead.`
		],
		now: [
			'Any player it chose last night who is dead may come back, even one already dead when chosen, and so the first Shabaloth too.',
			'It returns as an evil Shabaloth and is woken that same night, so four can die in one night. Good must then kill both to win.',
			'The ability names a dead player it chose last night. The wiki’s advice to good players says a regurgitated player is not the Shabaloth, which assumes there was only ever one.'
		],
		options: [
			'Yes, and it acts that same night (what the app does).',
			'Yes, but it first acts the next night.',
			'No: a dead Demon never comes back.',
			'No: only a player it killed comes back, never one already dead.'
		],
		build() {
			const t = new DemoTable('shabaloth-demon').deal(BACK.script, BACK.characters);
			// Day 1 executes the Shabaloth and the Scarlet Woman takes over; that night she chooses the dead one and the Slayer.
			t.night(null).dawn().do({ type: 'open-nominations' }, { type: 'nominate', nominator: 3, nominee: 0 }, { type: 'vote', voters: [2, 3, 4, 5] }, { type: 'end-day' });
			t.night(null, { shabaloth: { type: 'choose', targets: [0, 2] } }).dawn().dusk();
			return t.night('shabaloth').result();
		}
	},
	{
		id: 'pit-hag-zombuul',
		title: 'The Soldier who only seems dead',
		about: 'A Pit-Hag turns a Zombuul that only seems dead into the Soldier.',
		on: 'A mixed script',
		question: 'A Zombuul that only seems dead is turned into the Soldier by a Pit-Hag, and another Demon then attacks them. Does the Soldier’s safety work?',
		steps: [
			`Night 3 opens at ${SEEMS.at(1)}, who made ${SEEMS.name(2)} an Imp last night. Tap ${SEEMS.name(0)} on the circle (the Zombuul, who only seems dead), pick the Soldier and Confirm.`,
			`${SEEMS.name(0)} is told of the change: tap Done without the phone. At ${SEEMS.name(2)} (the Imp), tap ${SEEMS.name(0)} and Confirm. Does ${SEEMS.name(0)} die?`,
			`To compare: Undo back to the Pit-Hag and make ${SEEMS.at(3)} the Soldier instead. The Imp does them no harm.`
		],
		now: [
			`${SEEMS.name(0)} dies: the app does not give the Soldier’s safety to a player who seems dead.`,
			`Yet until then it counts ${SEEMS.name(0)} among the living when it looks for two left, though the town thinks ${SEEMS.name(0)} dead.`,
			'It is not of one mind: a player who seems dead and becomes the Sailor or the Fool would be saved.',
			'The wiki says a seemingly dead Zombuul counts as dead in almost every way, and nothing of one whose character changes.'
		],
		options: [
			'Not safe: the Demon kills them (what the app does).',
			'Safe: they are really alive, so the Soldier works.',
			'The change ends the pretence: they are openly alive, and safe.',
			'The change makes the death real: they are simply dead.'
		],
		build() {
			const t = new DemoTable('pit-hag-zombuul').deal(SEEMS.script, SEEMS.characters);
			// Day 1 the Zombuul is executed and seems dead; that night the Pit-Hag makes the Mastermind an Imp; a day passes.
			t.night(null).dawn().do({ type: 'open-nominations' }, { type: 'nominate', nominator: 3, nominee: 0 }, { type: 'vote', voters: [2, 3, 4, 5, 6] }, { type: 'end-day' });
			t.night(null, { 'pit-hag': { type: 'choose', target: 2, character: 'imp' } }).dawn().dusk();
			return t.night('pit-hag').result();
		}
	}
];

export const rulingDemo = (id: string): RulingDemo | undefined => RULING_DEMOS.find((d) => d.id === id);
export const isRulingDemo = (id: string): boolean => RULING_DEMOS.some((d) => d.id === id);
