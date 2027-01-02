/**
 * state.ts - folding events into state.
 *
 * `reduce` records facts; it never decides anything. Every rule (who dies,
 * whether a vote passes, who wins) is decided in engine.ts, and its outcome
 * is written down as events. So replaying a log always rebuilds exactly the
 * same game, and undo is just "drop the last events and replay".
 */
import type { GameEvent, GameState } from './types.ts';
import { getScript, charDef, teamAlignment } from './script.ts';

/** Whose lasting effects go on when they die ("even if you die"): a drunk Village Idiot stays drunk, and so does the Puzzlemaster's. */
const OUTLIVES_SOURCE: ReadonlySet<string> = new Set(['village-idiot', 'puzzlemaster']);

export function emptyState(): GameState {
	return {
		scriptId: '',
		seats: [],
		order: [],
		phase: { kind: 'setup' },
		redHerring: null,
		bluffs: [],
		effects: [],
		spent: [],
		night: null,
		day: null,
		lastExecution: null,
		mastermind: null,
		newDemon: null
	};
}

/**
 * The day an execution now belongs to: today, or at night (a madness execution) the day just ended. Null before any day.
 */
export function executionDay(s: GameState): number | null {
	return s.day ? s.day.n : s.night && s.phase.kind === 'night' ? s.night.n - 1 : null;
}

/** A character come to anew has whatever it can do once a game still to do. (The Fang Gu's jump is once a game for the whole game.) */
/** Somebody else now: what was made for them as an Amnesiac goes. */
const unriddled = (s: GameState, id: number) => { if (s.riddles) { s.riddles = s.riddles.filter((x) => x.seat !== id); if (!s.riddles.length) delete s.riddles; } };
const fresh = (s: GameState, id: number, c: string) => {
	const x = s.seats[id];
	if (s.phase.kind === 'night' || s.phase.kind === 'day') x.since = s.phase.n;
	if (x.alive) delete x.bornDead; else x.bornDead = true; unriddled(s, id); if (c !== 'fang-gu') s.spent = s.spent.filter((x) => x !== `${id}:${c}`); };

export function reduce(prev: GameState, e: GameEvent): GameState {
	const s = structuredClone(prev);
	switch (e.type) {
		case 'game-created':
			s.scriptId = e.scriptId;
			s.seats = e.names.map((name, id) => ({
				id, name, character: '', believes: '', alignment: 'good', alive: true, ghostVote: true
			}));
			s.order = s.seats.map((x) => x.id);
			break;

		case 'characters-assigned': {
			const script = getScript(s.scriptId);
			e.seats.forEach((a, i) => {
				const seat = s.seats[i];
				seat.character = a.character;
				seat.believes = a.believes;
				seat.alignment = teamAlignment(charDef(script, a.character).team);
			});
			s.redHerring = e.redHerring;
			s.bluffs = [...e.bluffs];
			if (script.characters.some((c) => c.id === 'xaan')) s.xaan = e.seats.filter((a) => charDef(script, a.character).team === 'outsider').length;
			if (e.puppetLater) s.puppetLater = true;
			if (e.monsta) s.monsta = { seat: null };
			if (e.atheist) s.atheist = true;
			if (e.fabled?.length) s.fabled = e.fabled.map((f) => ({ ...f }));
			break;
		}

		case 'night-began':
			// News not yet given is given early tonight.
			for (const x of s.news ?? []) delete x.at;
			s.phase = { kind: 'night', n: e.n };
			s.night = {
				n: e.n, done: [], deaths: [], aliveAtDusk: s.seats.filter((x) => x.alive).map((x) => x.id), demonMadeTonight: null, revived: [],
				dayDeaths: [...(s.day?.deaths ?? [])],
				dayExecuted: s.day?.executed ?? s.day?.earlier ?? null,
				dayOutsiderDied: (s.day?.deaths ?? []).some((d) => charDef(getScript(s.scriptId), s.seats[d].character).team === 'outsider'),
				dayVoters: [...new Set((s.day?.nominations ?? []).flatMap((x) => x.voters ?? []))],
				...(s.day && s.day.executed !== null && s.day.block === s.day.executed ? { dayExecutedBy: [...s.day.nominations].reverse().find((x) => x.nominee === s.day!.executed && x.nominator >= 0)?.nominator } : {}),
				dayNominators: (s.day?.nominations ?? []).map((x) => x.nominator).filter((x) => x >= 0),
				demonKills: [],
				changed: [],
				...(s.day?.phrases?.length ? { phrases: s.day.phrases.map((x) => ({ ...x })) } : {}),
				gossip: (s.day?.gossip ?? []).filter((g) => g.true).map((g) => ({ by: g.by }))
			};
			s.day = null;
			// (the Barista's second use not taken by dusk is gone)
			for (const x of s.effects) if (x.kind === 'twice' && x.note && !s.spent.includes(`${x.target}:${x.note}`)) s.spent.push(`${x.target}:${x.note}`);
			// Dusk: whatever lasts "until dusk" wears off (the Poisoner's poison), and what lasts until this dusk.
			s.effects = s.effects.filter((x) => x.until !== 'dusk' && !(typeof x.until === 'object' && x.until.dusk <= e.n));
			break;

		case 'monsta-gone': delete s.monsta; break;
		case 'monsta-comes': s.monsta = { seat: null, ...(s.night ? { came: s.night.n } : {}) }; break;
		case 'monsta-minded': s.monsta = { seat: e.seat, ...(s.night ? { night: s.night.n } : {}), ...(e.keeps ? { keeps: true } : {}), ...(s.monsta?.came ? { came: s.monsta.came } : {}) }; break;
		case 'riot-chose':
			(s.riotChose ??= []).push(e.seat);
			if (s.night) { (s.night.stirred ??= []).push(e.seat); (s.night.demonKillers ??= {})[e.seat] = e.by; }
			break;
		case 'storyteller-executed': break;

		case 'effect-added':
			s.effects.push({ ...e.effect });
			break;

		case 'effects-ended': {
			const m = e.match as Record<string, unknown>;
			s.effects = s.effects.filter((x) => !Object.entries(m).every(([k, v]) => (x as unknown as Record<string, unknown>)[k] === v));
			break;
		}

		case 'step-done':
		case 'step-skipped':
			s.night?.done.push(e.step);
			if (s.night && e.order !== undefined) s.night.reached = Math.max(s.night.reached ?? -Infinity, e.order);
			if (e.step.startsWith('new-demon:') && s.newDemon && e.step === `new-demon:${s.newDemon.seat}`) s.newDemon = null;
			if (s.night && e.step.startsWith('told:')) (s.night.told ??= []).push({ id: e.step, order: e.order ?? 0 });
			break;

		case 'died': {
			const seat = s.seats[e.seat];
			seat.alive = false;
			seat.undead = false;
			delete seat.bornDead;
			if (e.cause === 'left') seat.gone = true;
			// (the Beggar loses all their tokens but one)
			if (seat.tokens) seat.tokens = 0;
			if (s.day?.riot && !s.seats.some((x) => x.alive && x.character === 'riot')) s.day.riot.over = true;
			if (s.night) s.night.deaths.push(e.seat);
			if (s.night && s.phase.kind === 'night' && e.cause === 'demon') (s.night.demonKills ??= []).push(e.seat);
			if (s.night && s.phase.kind === 'night' && e.type === 'died' && e.by !== undefined) (s.night.demonKillers ??= {})[e.seat] = e.by;
			if (s.day && s.phase.kind === 'day') s.day.deaths.push(e.seat);
			// By day, or at night (madness): the execution of that day, or of the day just ended.
			const exDay = executionDay(s);
			if (e.cause === 'execution' && exDay !== null) {
				s.lastExecution = { day: exDay, seat: e.seat, ...(s.lastExecution?.day === exDay && s.lastExecution.seat !== e.seat ? { also: s.lastExecution.seat } : {}) };
				// Every living Cannibal eats them: their ability, or (evil) poison until a good player is executed.
				const eaten = { character: seat.character, evil: seat.alignment === 'evil', day: exDay, ...(s.phase.kind === 'night' && s.night ? { night: s.night.n } : {}) };
				for (const c of s.seats) if (c.character === 'cannibal' && c.alive && c.id !== e.seat) {
					c.eaten = eaten;
					// (what the last meal's ability was still doing ends with it)
					s.effects = s.effects.filter((x) => !(x.endsWithSource && x.by === c.id && x.role !== 'cannibal'));
				}
			}
			// The dead have no ability: effects that live on their source end (the Poisoner's poison).
			// A dead Minion the Vigormortis kept loses the ability with the Vigormortis, and what it did ends too.
			const lost = s.effects.filter((x) => x.kind === 'keeps-ability' && x.by === e.seat && !s.seats[x.target as number].alive).map((x) => x.target);
			s.effects = s.effects.filter((x) => !(x.endsWithSource && !OUTLIVES_SOURCE.has(x.role) && (x.by === e.seat || (x.by !== null && lost.includes(x.by)))));
			break;
		}

		case 'votes-restored':
			for (const x of s.seats) if (!x.alive) x.ghostVote = true;
			break;

		case 'traveller-joined': {
			s.seats.push({ id: e.seat, name: e.name, character: e.character, believes: e.character, alignment: e.alignment, alive: true, ghostVote: true, traveller: true });
			s.order.splice(s.order.indexOf(e.after) + 1, 0, e.seat);
			// Joining at night: their ability acts tonight only if its place is still to come.
			if (s.night && s.phase.kind === 'night') (s.night.changed ??= []).push({ seat: e.seat, at: s.night.reached ?? -Infinity });
			break;
		}

		case 'judged': {
			// Pardoned: not executed today, and the votes for them do not count.
			if (e.verdict === 'pardon' && s.day) {
				const nom = [...s.day.nominations].reverse().find((n) => n.nominee === e.nominee);
				if (nom) nom.votes = 0;
				// As it was before: whoever was to be executed then is again.
				const day = s.day;
				day.block = null;
				day.highest = 0;
				for (const n of day.nominations.slice(day.from ?? 0)) {
					if (n === nom || !n.votes || n.votes < (n.needed ?? 1)) continue;
					if (n.votes > day.highest) { day.block = n.nominee; day.highest = n.votes; }
					else if (n.votes === day.highest) day.block = null;
				}
			}
			break;
		}

		case 'character-changed': {
			const seat = s.seats[e.seat];
			if (seat.character === 'spy' || seat.character === 'widow') s.peeped = true;
			seat.character = e.character;
			seat.believes = e.believes;
			delete seat.quiet;
			delete seat.gained; // (what a Plague Doctor's death gave them went with who they were)
			fresh(s, e.seat, e.character);
			// (the Kazali's Minions, made before anybody woke, are as if dealt so)
			if (e.by === 'kazali' && e.character === 'xaan') s.xaan = s.seats.filter((x) => charDef(getScript(s.scriptId), x.character).team === 'outsider').length;
			if (e.by !== 'kazali' && s.night && s.phase.kind === 'night') (s.night.changed ??= []).push({ seat: e.seat, at: e.at ?? 0 });
			// What they did as their old character, and that ends with them, ends (a Poisoner turned into something else).
			{
				const lost = s.effects.filter((x) => x.kind === 'keeps-ability' && x.by === e.seat && x.role !== e.character && !s.seats[x.target as number].alive).map((x) => x.target);
				s.effects = s.effects.filter((x) => !(x.endsWithSource && x.by === e.seat && x.role !== e.character) && !(x.endsWithSource && x.by !== null && lost.includes(x.by)));
			}
			// A dead Minion's kept ability (the Vigormortis) was that Minion's: it ends (official: staying as they are at the Hatter's death keeps it).
			s.effects = s.effects.filter((x) => !(x.kind === 'keeps-ability' && x.target === e.seat));
			break;
		}

		case 'became-demon': {
			const seat = s.seats[e.seat];
			seat.character = e.character;
			seat.believes = e.character;
			// (a Scarlet Woman takes the last Riot's place: it goes on)
			if (e.character === 'riot' && s.day?.riot) delete s.day.riot.over;
			delete seat.quiet;
			delete seat.gained;
			fresh(s, e.seat, e.character);
			if (e.undead && !seat.alive) seat.undead = true;
			// A new character changes no one's side (`keeps`), but for the Fang Gu's jump, which makes the Outsider evil.
			// (Games saved before this was recorded: evil, as they were played.)
			if (!e.keeps) seat.alignment = 'evil';
			if (e.via === 'scarlet-woman') (s.caught ??= []).push(e.seat);
			s.newDemon = { seat: e.seat, during: s.phase.kind === 'night' ? 'night' : 'day' };
			// The new Demon's own step tells them what they are now.
			if (s.news) s.news = s.news.flatMap((x) => (x.seat !== e.seat ? [x] : x.twin || x.sees || x.words ? [{ seat: x.seat, ...(x.twin ? { twin: true } : {}), ...(x.sees ? { sees: x.sees } : {}), ...(x.words ? { words: x.words } : {}), ...(x.at === undefined ? {} : { at: x.at }) }] : []));
			if (s.night && s.phase.kind === 'night') {
				s.night.demonMadeTonight = e.seat;
				(s.night.made ??= []).push({ seat: e.seat, at: e.at ?? 0, ...(e.via === 'summoner' ? { acts: true } : {}) });
			}
			// (the official jinxes: a second living Demon summoned, and tonight's deaths are the Storyteller's)
			const another = s.seats.some((x) => x.id !== e.seat && (x.alive || x.undead) && charDef(getScript(s.scriptId), x.character).team === 'demon');
			if (s.night && s.phase.kind === 'night' && (e.via === 'pit-hag' || (e.via === 'summoner' && another))) s.night.arbitrary = true;
			// A Poisoner who becomes the Demon is no longer the Poisoner.
			s.effects = s.effects.filter((x) => !(x.endsWithSource && x.by === e.seat && x.role !== e.character));
			break;
		}

		case 'day-began':
			s.phase = { kind: 'day', n: e.n };
			delete s.party;
			s.night = null;
			s.day = { n: e.n, stage: 'discussion', nominations: [], block: null, highest: 0, executed: null, deaths: [], gossip: [] };
			// (the third day, and Riot: the nominees die, one after another)
			if (e.n >= 3 && s.seats.some((x) => x.alive && x.character === 'riot')) s.day.riot = { guarded: s.effects.filter((x) => ['safe-from-demon', 'safe-tonight', 'exorcist-chose'].includes(x.kind)).map((x) => x.target) };
			// (whom the Monk, the Innkeeper or the Exorcist chose: the Leviathan had better not have them executed)
			if (s.seats.some((x) => x.character === 'leviathan')) s.day.guarded = s.effects.filter((x) => ['safe-from-demon', 'safe-tonight', 'exorcist-chose'].includes(x.kind)).map((x) => x.target);
			// Dawn: whatever lasts "tonight" wears off (the Monk's protection).
			s.effects = s.effects.filter((x) => x.until !== 'dawn');
			break;

		case 'token-given':
			s.seats[e.from].ghostVote = false;
			s.seats[e.to].tokens = (s.seats[e.to].tokens ?? 0) + 1;
			s.seats[e.to].learned = [...(s.seats[e.to].learned ?? []), { from: e.from, shows: e.shows }];
			break;

		case 'nominated':
			// (the Butcher's: the block is empty again, for a second execution)
			if (e.again && s.day) { s.day.earlier = s.day.executed!; s.day.executed = null; s.day.block = null; s.day.highest = 0; s.day.from = s.day.nominations.length; }
			s.day?.nominations.push({ nominator: e.nominator, nominee: e.nominee, votes: e.riot ? 0 : null, voters: [], ...(e.riot ? { riot: true as const } : {}) });
			break;

		case 'ability-spent':
			s.spent.push(`${e.seat}:${e.ability}`);
			break;

		case 'ability-again':
			s.spent = s.spent.filter((x) => x !== `${e.seat}:${e.ability}`);
			for (const x of s.effects) if (x.kind === 'twice' && x.target === e.seat) x.note = e.ability;
			break;

		case 'acts-again': if (s.night) (s.night.again ??= []).push({ step: e.step, order: e.order }); break;

		case 'abilities-restored':
			// (Not the Fang Gu's jump: that is once a game for the whole game, whoever the Fang Gu is; see SNV-MODEL-FANG-GU.
			// Nor a Sweetheart who died drunk or poisoned: that was judged at their death, once and for all. Nor the Minions' guess, which is the Damsel's ability and not theirs.)
			s.spent = s.spent.filter((x) => !x.startsWith(`${e.seat}:`) || x.endsWith(':fang-gu') || x.endsWith(':sweetheart-wasted') || x.endsWith(':damsel-guess'));
			for (const x of s.effects) if (x.kind === 'twice' && x.target === e.seat) delete x.note;
			break;

		case 'vote-tallied': {
			const day = s.day!;
			const nom = day.nominations[day.nominations.length - 1];
			nom.votes = e.votes;
			nom.needed = e.needed;
			nom.voters = [...e.voters];
			if (e.secret) nom.secret = true;
			for (const g of e.ghostsSpent) s.seats[g].ghostVote = false;
			for (const g of e.tokensSpent ?? []) s.seats[g].tokens = Math.max(0, (s.seats[g].tokens ?? 0) - 1);
			if (e.outcome === 'on-the-block') {
				day.block = e.nominee;
				day.highest = e.votes;
			} else if (e.outcome === 'tied') {
				day.block = null;
			}
			break;
		}

		case 'exile-decided':
			if (s.day) (s.day.exiles ??= []).push(e.seat);
			break;

		case 'goblin-claimed':
			if (s.day) s.day.goblins = [...(s.day.goblins ?? []), e.seat];
			break;

		case 'executed':
			if (s.seats[e.seat].alignment === 'good' && !s.goodExecuted?.includes(e.seat) && getScript(s.scriptId).characters.some((c) => c.id === 'leviathan')) s.goodExecuted = [...(s.goodExecuted ?? []), e.seat];
			if (s.day) s.day.executed = e.seat;
			// A madness execution at night is the execution of the day just ended.
			else if (s.night && s.phase.kind === 'night') s.night.dayExecuted = e.seat;
			break;

		case 'seats-swapped': {
			const i = s.order.indexOf(e.a);
			const j = s.order.indexOf(e.b);
			s.order[i] = e.b;
			s.order[j] = e.a;
			break;
		}

		case 'nominations-opened':
			if (s.day) s.day.stage = 'nominations';
			break;

		case 'adjusted': {
			const seat = s.seats[e.seat];
						// A new token handed out in the night, whose place on the sheet may have passed: it acts tonight only if its place is still to come (as the Pit-Hag's).
						if (s.night && s.phase.kind === 'night' && ((e.character !== undefined && e.character !== seat.character) || (e.believes !== undefined && e.believes !== seat.believes))) (s.night.changed ??= []).push({ seat: e.seat, at: s.night.reached ?? -Infinity });
						// (brought back by hand: with their dead vote to come again, when they next die)
						if (e.alive && !seat.alive) { seat.ghostVote = true; seat.undead = false; }
						if (e.alive !== undefined) seat.alive = e.alive;
						if (e.ghostVote !== undefined) seat.ghostVote = e.ghostVote;
			if (e.character !== undefined) {
				// A dead Minion's kept ability (the Vigormortis) was that Minion's: it ends, as when an ability changes them.
				if (e.character !== seat.character) s.effects = s.effects.filter((x) => !(x.kind === 'keeps-ability' && x.target === e.seat));
				// (a side they were never told of was the old character's secret: with a new one, they are told where they stand)
				if (e.character !== seat.character) { if (seat.character === 'spy' || seat.character === 'widow') s.peeped = true; delete seat.quiet; delete seat.gained; unriddled(s, e.seat); }
				seat.character = e.character;
				// (games saved before the side was recorded: the new character's usual one, as they were played)
				if (e.alignment === undefined) seat.alignment = teamAlignment(charDef(getScript(s.scriptId), e.character).team);
			}
			if (e.alignment !== undefined) seat.alignment = e.alignment;
			if (e.believes !== undefined) seat.believes = e.believes;
			if (e.alive === false) s.effects = s.effects.filter((x) => !(x.endsWithSource && x.by === e.seat && !OUTLIVES_SOURCE.has(x.role)));
			break;
		}

		case 'riddle-set':
			s.riddles = [...(s.riddles ?? []).filter((x) => x.seat !== e.seat), { seat: e.seat, name: e.name, text: e.text, ...(e.rule ? { rule: { ...e.rule } } : {}) }];
			// (another ability, and unused)
			s.spent = s.spent.filter((x) => x !== `${e.seat}:amnesiac`);
			break;
		case 'riddle-guessed': {
			(s.day!.riddled ??= []).push(e.by);
			const own = s.riddles?.find((x) => x.seat === e.by);
			if (own) (own.guesses ??= []).push({ day: s.day!.n, text: e.text, heat: e.heat });
			break;
		}
		case 'riddle-answered': (s.day!.asked ??= []).push(e.by); break;
		case 'wish-made': if (s.night && e.clue) (s.night.clues ??= []).push(e.clue); break;

		case 'secret-set':
			s.secrets = [...(s.secrets ?? []).filter((x) => x.seat !== e.seat), { seat: e.seat, text: e.text }];
			break;

		case 'secret-said': {
			// (their own phrase, once more; or the word, and whoever said it)
			if (e.by === e.whose) {
				const list = (s.day!.phrases ??= []), mine = list.find((x) => x.by === e.by);
				if (mine) mine.times++; else list.push({ by: e.by, times: 1 });
			} else (s.turning ??= []).push({ by: e.whose, seat: e.by });
			break;
		}

		case 'hadikhia-chose':
			s.night!.hadikhia = { by: e.by, seats: [...e.seats], live: [] };
			break;

		case 'life-chosen':
			s.night!.hadikhia!.live.push(e.live);
			break;

		case 'plague-gained': {
			const got = { character: e.character, night: s.phase.kind === 'night' ? s.phase.n : 0, at: e.at ?? 0 };
			if (e.how === 'acts') s.seats[e.seat].lent = got;
			else if (e.how === 'gains') s.seats[e.to!].gained = got;
			break;
		}

		case 'chose':
			if (s.night && s.phase.kind === 'night' && s.seats[e.by].alignment === 'evil' && s.seats[e.by].lent?.character !== e.role) (s.night.seen ??= []).push({ by: e.by, role: e.role, targets: [...e.targets], ...(e.character ? { character: e.character } : {}) });
			break;

		case 'wraith-guessed':
			(s.day!.guessedWraith ??= []).push(e.by);
			break;

		case 'fear-changed':
			if (s.night) s.night.fearChanged = true;
			break;

		case 'harpy-judged':
			(s.day!.harpies ??= []).push(e.by);
			break;

		case 'psychopath-struck':
			(s.day!.struck ??= []).push(e.by);
			break;

		case 'boom':
			s.boom = { seat: e.seat, survivors: [...e.survivors] };
			break;

		case 'pointed':
			delete s.boom;
			break;

		case 'evil-guessed':
			(s.day!.accused ??= []).push(e.by);
			break;

		case 'vizier-known':
			(s.viziers ??= []).push(e.seat);
			break;

		case 'vizier-forced':
			(s.day!.forced ??= []).push(s.day!.nominations.length - 1);
			break;

		case 'roshambo': // (what comes of it is said by the death, or by there being none)
			break;

		case 'pixie-gained':
			s.seats[e.seat].eaten = { character: e.character, evil: false, day: s.phase.kind === 'day' ? s.phase.n : (s.night?.n ?? 1) - 1, ...(s.phase.kind === 'night' && s.night ? { night: s.night.n } : {}) };
			break;

		case 'banshee-woken':
			(s.banshees ??= []).push(e.seat);
			break;

		case 'cult-called':
			(s.day!.cults ??= []).push({ by: e.by, joined: [] });
			break;

		case 'cult-joined':
			s.day!.cults!.find((c) => c.by === e.by)!.joined.push(e.seat);
			break;

		case 'puzzle-guessed':
			s.spent.push(`${e.by}:puzzlemaster`);
			break;

		case 'tea-party': s.party = true; break;
		case 'brewed': s.seats[e.seat].gained = { character: e.character, night: s.phase.kind === 'night' ? s.phase.n : 0, at: e.at ?? 0, ...(e.idle ? { idle: true } : {}) }; break;
		case 'gift-set': {
			s.gift = e.character;
			if (s.phase.kind === 'night') s.giftAt = { night: s.phase.n, at: e.at ?? 0 };
			// (dealt so, the Boffin's own wake tells the Demon; later, the Demon is told by itself)
			const demon = s.phase.kind === 'setup' ? undefined : s.seats.find((x) => (x.alive || x.undead) && charDef(getScript(s.scriptId), x.character).team === 'demon');
			if (demon) return reduce(s, { type: 'news', seat: demon.id, words: ['boffin'], ...(e.at === undefined ? {} : { at: e.at }) });
			break;
		}
		case 'summoner-lent': s.seats[e.seat].lent = { character: 'summoner', night: s.night?.n ?? 0, at: -1 }; break;

		case 'cannibal-gained': {
			const seat = s.seats[e.seat];
			if (seat.eaten) seat.eaten = { ...seat.eaten, character: e.character };
			break;
		}
		case 'cannibal-told': {
			const eaten = s.seats[e.seat].eaten;
			if (eaten) eaten.told = e.character;
			break;
		}

		case 'poison-set':
			// The Storyteller's hand: poison someone until dusk, or (null) cure all poison.
			s.effects = s.effects.filter((x) => x.kind !== 'poisoned' || (e.target !== null && x.role !== 'poisoner' && x.role !== 'storyteller'));
			if (e.target !== null) s.effects.push({ kind: 'poisoned', target: e.target, by: null, role: 'storyteller', until: 'dusk' });
			break;

		case 'red-herring-set':
			s.redHerring = e.seat;
			break;

		case 'news': {
			const { type: _, ...news } = e;
			const old = s.news?.find((x) => x.seat === e.seat);
			// One entry a seat: what is still owed adds up, and the latest change sets the time.
			const merged = { ...old, ...news };
			if (news.at === undefined) delete merged.at;
			// Changed twice before being told: what they know is still the first.
			if (old?.was !== undefined) merged.was = old.was;
			if (old?.sees && news.sees) merged.sees = [...old.sees, ...news.sees];
			if (old?.words && news.words) merged.words = [...old.words, ...news.words];
			for (const x of news.sees ?? []) if (x.as === 'king') s.kings = [...(s.kings ?? []), `${e.seat}:${x.seat}`];
			s.news = [...(s.news ?? []).filter((x) => x.seat !== e.seat), merged];
			break;
		}

		case 'news-told':
			s.news = (s.news ?? []).filter((x) => x.seat !== e.seat);
			break;

		case 'twin-info-set':
			s.twinNamesOnly = e.namesOnly;
			break;

		case 'alignment-changed':
			s.seats[e.seat].alignment = e.alignment;
			if (e.quiet) s.seats[e.seat].quiet = true;
			break;

		case 'revived': {
			const seat = s.seats[e.seat];
			seat.alive = true;
			seat.undead = false;
			seat.ghostVote = true;
			// (a Philosopher brought back may choose anew)
			if (seat.character === 'philosopher') delete seat.gained;
			// Back to life with every ability, even a once-per-game one already used.
			s.spent = s.spent.filter((x) => !x.startsWith(`${e.seat}:`));
			s.night?.revived.push(e.seat);
			if (s.night && e.at !== undefined) (s.night.back ??= []).push({ seat: e.seat, at: e.at });
			break;
		}

		case 'seems-dead': {
			const seat = s.seats[e.seat];
			seat.alive = false;
			seat.undead = true;
			if (s.night) s.night.deaths.push(e.seat);
			if (s.day && s.phase.kind === 'day') s.day.deaths.push(e.seat);
			break;
		}

		case 'gossiped':
			s.day?.gossip.push({ by: e.by, true: e.true });
			break;

		case 'mastermind-day':
			s.mastermind = { day: e.day, ...(e.hadikhia === undefined ? {} : { hadikhia: e.hadikhia }) };
			break;

		case 'game-over':
			s.phase = { kind: 'over', winner: e.winner, reason: e.reason };
			break;

		// Pure record-keeping: these change nothing the rules read.
		case 'role-shown':
		case 'evil-info-shown':
		case 'info-given':
		case 'grimoire-shown':
		case 'demon-told':
		case 'kill-prevented':
		case 'kill-redirected':
		case 'damsel-guessed':
		case 'slayer-shot':
		case 'survived-execution':
		case 'note':
			break;
	}
	return s;
}

export function replay(events: GameEvent[]): GameState {
	return upgradeLog(events).reduce(reduce, emptyState());
}

/**
 * Games saved before effects were events (2026-10) recorded only the choices;
 * this adds the effects those choices made, so an old game loads as it was.
 */
export function upgradeLog(events: GameEvent[]): GameEvent[] {
	if (events.some((e) => e.type === 'effect-added' || e.type === 'effects-ended')) return events;
	const out: GameEvent[] = [];
	for (const e of events) {
		out.push(e);
		if (e.type !== 'chose') continue;
		const t = e.targets[0];
		if (e.role === 'poisoner' && e.effective) out.push({ type: 'effect-added', effect: { kind: 'poisoned', target: t, by: e.by, role: 'poisoner', until: 'dusk', endsWithSource: true } });
		if (e.role === 'monk' && e.effective) out.push({ type: 'effect-added', effect: { kind: 'safe-from-demon', target: t, by: e.by, role: 'monk', until: 'dawn' } });
		if (e.role === 'butler') {
			out.push({ type: 'effects-ended', match: { kind: 'master', by: e.by } });
			out.push({ type: 'effect-added', effect: { kind: 'master', target: t, by: e.by, role: 'butler', until: 'game' } });
		}
	}
	return out;
}
