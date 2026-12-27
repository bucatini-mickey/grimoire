/**
 * codex.ts - what the book teaches: how the game is played, how abilities meet, and for each character
 * the codex's deeper hints on playing it (or against it). How it meets particular others is watch.ts; the
 * gentle first steps on the players' character sheet are starters.ts.
 */

/** Words that search for a team: they match a character's type, never the words of an ability. */
const TEAM_WORDS: Record<string, string> = { townsfolk: 'townsfolk', outsider: 'outsider', outsiders: 'outsider', minion: 'minion', minions: 'minion', demon: 'demon', demons: 'demon', traveller: 'traveller', travellers: 'traveller', fabled: 'fabled' };
/** Words that stand for a kind of ability: each with the ways the abilities say it. */
const LEARNS = ['learn', 'knows', 'knowing'], PROTECTS = ['safe', 'cannot die', 'cannot kill', 'cannot be killed', 'cannot be executed', 'does not die', 'do not die', 'kills no one'];
const KINDS: Record<string, string[]> = {
	learns: LEARNS, information: LEARNS, info: LEARNS, protects: PROTECTS, protect: PROTECTS,
	poisons: ['poison'], kills: ['kill', 'they die', 'might die', 'to die'], once: ['once']
};
/** (said of keeping someone alive: not a killing) */
const SPARES = /cannot (kill|be killed)|kills no one/g;
/**
 * The characters a search finds: every word must fit, as a team ("minion"), a kind of ability ("protects"),
 * "experimental", or part of the name or the ability.
 */
export function findCharacters<T extends { name: string; team: string; ability: string; experimental?: boolean }>(chars: T[], query: string): T[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (!words.length) return [];
	return chars.filter((c) => {
		const text = `${c.name} ${c.ability}`.toLowerCase().replace(/’/g, "'");
		return words.every((w) => {
			if (TEAM_WORDS[w]) return c.team === TEAM_WORDS[w];
			if (w === 'experimental') return !!c.experimental;
			const read = w === 'kills' ? text.replace(SPARES, '') : text;
			return (KINDS[w] ?? [w.replace(/’/g, "'")]).some((k) => read.includes(k));
		});
	});
}

/** A page of the codex: a title, and its paragraphs (a heading is a line starting "## "). */
export interface CodexPage { title: string; lines: string[] }

export const HOW_TO_PLAY: CodexPage = {
	title: 'How the game works',
	lines: [
		'## The two sides',
		'Blood on the Clocktower is a game of hidden roles. Most players are good: the Townsfolk, each with a useful ability, and a few Outsiders, whose abilities hinder their own side. A few are evil: the Minions, and one Demon.',
		'Good wins when the Demon dies. Evil wins when only two players are left alive (or by some other ability that says so).',
		'## The Storyteller',
		'One person does not play: the Storyteller runs the game, keeps the grimoire (every character, and every mark on them), wakes players at night and decides what they learn. The Storyteller wants a close, exciting game, not one side to win.',
		'## The night',
		'Everyone closes their eyes. The Storyteller wakes characters one by one, in a set order: some choose a player (the Demon chooses who dies), some learn something. On the first night the evil team learn who each other are, and the Demon is told three good characters not in play, to bluff as.',
		'## The day',
		'Everyone opens their eyes and hears who died. Then the town talks: openly, or in private corners. Good players share what they learned, but evil players lie, and may claim to be good characters. Nobody is ever forced to tell the truth, and you never show your character token.',
		'## Nominations and votes',
		'Later in the day the Storyteller opens nominations. Each living player may nominate once, and each player may be nominated once. Everyone votes by raising a hand. If the votes reach half the living players, the nominee is "on the block"; a later nomination must beat that count to replace them. At the end of the day, whoever is on the block is executed. Only one execution a day, and there may be none.',
		'## Death is not the end',
		'Dead players keep talking and keep their seat: their information still matters. They have no ability any more, and one last vote for the rest of the game, so they spend it carefully.',
		'## Drunk and poisoned',
		'A drunk or poisoned player has no ability, but the Storyteller does not tell them: they wake as usual, and what they learn may be false. So all information is a little uncertain, and good players compare notes to find what fits.',
		'## Your first game',
		'Listen more than you talk, and tell people what you learned. If you are evil, pick a believable bluff from the three you were given and stick to it. Ask the Storyteller anything about the rules: they are there to help.'
	]
};

export const INTERACTIONS: CodexPage = {
	title: 'When abilities meet',
	lines: [
		'## Drunk or poisoned',
		'A drunk or poisoned player’s ability does nothing, and anything they learn may be false. The Poisoner poisons a different player each night; the Drunk thinks they are a Townsfolk and never learns otherwise.',
		'## Registering as something else',
		'Some characters can register falsely to other abilities. The Recluse may register as evil, or as a Minion or the Demon. The Spy may register as good, or as a Townsfolk or Outsider. The Storyteller decides each time, so a single "evil" reading on a Recluse proves little.',
		'## When the Demon dies',
		'Good normally wins at once. But if five or more players are alive and the Scarlet Woman is in play, she becomes the new Demon and the game goes on. The Imp can also kill itself at night to pass the Demon to a Minion.',
		'## Protection',
		'The Monk protects one other player from the Demon each night; the Soldier is safe from the Demon. When nobody dies at night, a protector may have done their job, or the Demon may have aimed at a protected or immune player.',
		'## Executions and their echoes',
		'The Undertaker learns the character of whoever was executed, and the Virgin, the Saint and the Mayor turn executions into evidence or into a trap: the Virgin’s first nominator dies if they are a Townsfolk; executing the Saint loses the game for good; the Mayor wins for good if three are alive and nobody is executed.',
		'## Votes',
		'The Butler may only vote if their master (chosen each night) votes too. Each dead player has one vote left for the rest of the game, so a close count often comes down to how the dead spend theirs.'
	]
};

/** The credits and disclaimer: whose game this is, and that the book is an unofficial fan tool. */
export const CREDITS: CodexPage = {
	title: 'Credits',
	lines: [
		'## Not an official product',
		'Blood on the Clocktower is a game owned by The Pandemonium Institute, and its name, characters and rules belong to them. We do not own any rights to it.',
		'This book is an unofficial fan project, made as a helper for Storytellers. It is not affiliated with, endorsed by or sponsored by The Pandemonium Institute.',
		'## The words and the pictures',
		'The ability text in this book is our own paraphrase, not the official wording. For the real thing, see the game’s own almanac and the official tools.',
		'The drawings, the book’s binding and the village are made for this app. If you enjoy the game, please buy it and support its makers.',
		'The writing is set in Fondamento, by Brian J. Bonislawsky (Astigmatic), Alegreya, by the Alegreya Project Authors, and Recursive, by the Recursive Project Authors, each under the SIL Open Font License.',
		'## Who made it',
		'Designed by Jason Summers, with a fair bit of vibe coding.'
	]
};

/** What every hint takes for granted, said wherever they are read. */
export const HINTS_SOBER = 'These take for granted that the ability is working. A drunk or poisoned player is not told: their ability fails, and what they learn may be false.';
/** For each character: the codex's deeper hints. Advice only: the ability is written beside them. */
export const TIPS: Record<string, string[]> = {
	// ---- Trouble Brewing ----
	washerwoman: ['Share what you learn early: it pins down two people at once.', 'If one of your two turns out to be evil, the other is very likely the Townsfolk you were shown.'],
	librarian: ['Learning there are no Outsiders is information too: anyone then claiming to be one is likely lying.', 'Your pair can bring to light a Drunk who believes they are a Townsfolk.'],
	investigator: ['Watch both closely, and do not shout it out too soon: a Minion starts lying the moment they know.', 'The Recluse can show up as a Minion, so a pair with a Recluse in it may be a false alarm.'],
	chef: ['Even a 0 is worth sharing: it rules out many theories about where evil sits.', 'Combine it with other seating information to place the evil team around the circle.'],
	empath: ['As neighbours die, the players you are reading change: keep track of who they are.', 'A steady 0 makes your neighbours trustworthy; a sudden change can mean a death beside you.'],
	'fortune-teller': ['Check people who seem trustworthy as well as suspects: a "no" clears both at once.', 'A lone "yes" may be your red herring: try that player again beside someone else.'],
	undertaker: ['Use it to back up or expose claims.', 'If an executed player claimed a Townsfolk but you saw a Minion, the town knows who lied, and who backed them.'],
	monk: ['Protect the players the evil team most wants dead: those with strong information.', 'A night without deaths might be your doing: say who you protected, carefully.'],
	ravenkeeper: ['Your death is your moment: you may want the Demon to attack you.', 'Pick someone whose claim the town is arguing about, so your answer settles something.'],
	virgin: ['It can clear two people at a stroke. The town loses a good player but gains two it can trust.', 'If nothing happens, someone may be lying: if one of you can be cleared, suspicion falls on the other.'],
	slayer: ['Wait until the town has a good suspect.', 'A miss still teaches something: that player is not the Demon.'],
	soldier: ['Evil may want you executed instead, so be believable.', 'Claiming Soldier can draw an attack away from others, and a night with no death may be a kill wasted on you.'],
	mayor: ['Late in the game, if you are trusted, steer the town away from an execution when three are left.', 'Keeping quiet early stops the evil team planning around you.'],
	butler: ['A trusted master keeps your vote useful.', 'Say what you are if anyone wonders why your hand waits for another.'],
	drunk: ['If your information keeps clashing with everyone else’s, consider that you might be the Drunk.', 'For the town: when two claims clash, a Drunk may explain it without anyone being evil.'],
	recluse: ['Tell the town early, so that odd readings on you are understood.', 'Remind them that a reading on you proves little.'],
	saint: ['Make sure the town believes you before any vote on you.', 'Evil may try to get you executed: claim early enough to be safe, late enough not to be a target.'],
	poisoner: ['Go for the players whose information would hurt you most.', 'Let the town argue about whose information is wrong.'],
	spy: ['You know exactly what to bluff and whom to discredit.', 'Feed your Demon what you know, carefully.'],
	'scarlet-woman': ['Keep a low profile and keep yourself alive: the town may think they have won.', 'Bluff something nobody will want to execute.'],
	baron: ['Good players will count more Outsiders than they expect: say little about the numbers.', 'An Outsider is an easy bluff: there are plenty around.'],
	imp: ['Use your three bluffs.', 'Choosing yourself late on can pass the Demon to a trusted Minion and throw the town off.'],
	// ---- Bad Moon Rising ----
	grandmother: ['Your grandchild is someone you can trust: work with them, and keep them hidden.', 'Do not name them while the Demon can still reach them.'],
	sailor: ['Choosing an evil player may blunt them for the day.', 'Choose someone whose ability the town can spare until dusk.'],
	chambermaid: ['Check claims with it: some characters should wake at night and others should not.', 'Change one of the pair at a time to narrow down who is telling the truth.'],
	exorcist: ['Pick a suspected Demon: a night with no deaths after your choice is a strong hint.', 'Write your choices down, so you can follow the pattern.'],
	innkeeper: ['Shield the players the Demon wants dead.', 'Mention the drunkenness when their information looks strange.'],
	gambler: ['Guess characters you are confident about.', 'Share the guesses you survive: they back up a claim.'],
	gossip: ['Say things you suspect but cannot prove: an extra death suggests you were right.', 'Keep each statement plain, so nobody doubts what was said.'],
	courtier: ['Naming the Demon’s character can stop its kills for a while.', 'Naming a Minion blunts that instead.'],
	professor: ['Bring back a trusted character with information to give.', 'It tests a claim too: if they stay dead, they may not have been a Townsfolk.'],
	minstrel: ['It drunks your own side too: warn the town that information from that night may be wrong.', 'A night when abilities go quiet after an execution suggests a Minion fell.'],
	'tea-lady': ['Sit near players you trust.', 'A neighbour surviving an execution or an attack is itself information.'],
	pacifist: ['A good player who survives execution earns some trust.', 'There are other ways to survive, so do not take it as proof alone.'],
	fool: ['You can take a risk others cannot: offer yourself for execution to test the town.', 'Remember it only works once.'],
	goon: ['Your side can change: keep your own team posted.', 'Whoever chose you first may have been blunted: weigh what they learned.'],
	lunatic: ['If your kills never seem to land, consider that you might be the Lunatic.', 'Once you suspect it, tell someone good.'],
	tinker: ['Your sudden death is not evidence of anything: say so early.', 'Do not sit on what you know: you may not get another chance.'],
	moonchild: ['Choose someone you believe is evil: then nobody comes to harm.', 'Have your answer ready before you die.'],
	godfather: ['Getting Outsiders executed earns you extra kills.', 'Use what you start knowing to shape your bluff.'],
	'devils-advocate': ['Shield your Demon from execution, and watch how the town reacts.', 'Surviving can make a player look trusted or suspect: decide which you want.'],
	assassin: ['Save it for a player who cannot otherwise be killed, or who knows too much.', 'A well-timed extra death confuses the town about which Demon is in play.'],
	mastermind: ['Push for a good execution on the day after the Demon falls.', 'Until then, stay quiet and trusted.'],
	zombuul: ['Seeming dead is your greatest disguise.', 'Once thought dead, talk like a worried ghost.'],
	pukka: ['Your kills come a night late: confuse the town about who did what.', 'Let your victim’s false information spread while they live.'],
	shabaloth: ['Two deaths a night is fast: press while the town is confused.', 'A player who comes back can be made to look suspect.'],
	po: ['Holding back, then taking three, can swing the game late.', 'A quiet night sets the town guessing at protection: use that.'],
	// ---- Sects & Violets ----
	clockmaker: ['A low number is powerful: look closely at neighbouring pairs.', 'Combine it with other seating information to narrow down both.'],
	dreamer: ['Check the players whose claims matter.', 'If neither character fits their claim, they may be lying.'],
	'snake-charmer': ['Spend your choices on suspects.', 'Be ready to change sides: you will be told if you do.'],
	mathematician: ['A high number means drunkenness, poisoning or meddling is at work.', 'Compare it with whose information looks wrong.'],
	flowergirl: ['Keep a list of who votes each day.', 'The suspects narrow quickly when the answer is yes.'],
	'town-crier': ['Keep a list of who nominates each day.', 'A yes points at one of them.'],
	oracle: ['It shows whether executions are hitting evil.', 'Note the number after each death, to see which one changed it.'],
	savant: ['Over several days, the true statements line up with what others learn.', 'Write both down each time, even the odd ones.'],
	seamstress: ['Pair a trusted player with a suspect to learn the suspect’s side.', 'Wait until you have someone to trust.'],
	philosopher: ['Take the ability that would help most right now.', 'Taking one already in play spoils its owner’s: that may explain strange information.'],
	artist: ['Ask something that splits the possibilities, such as "Is the Demon sitting to my left?"', 'Save it until the answer will decide a vote.'],
	juggler: ['Guess the claims you would like to test.', 'A low number means people are not what they say.'],
	sage: ['Your death points at the Demon: make it count.', 'You may want to look like a tempting target.'],
	mutant: ['Bluff a Townsfolk and keep to your story.', 'Do not even hint at what you are.'],
	sweetheart: ['Say what you were when you die, so the town weighs information with care.', 'Dying late does the least harm.'],
	barber: ['Expect claims to change after your death.', 'Ask players to say if their character changed.'],
	klutz: ['Choose someone you are very sure is good.', 'Settle on who that is before you die.'],
	'evil-twin': ['Make the town doubt your twin.', 'Act as hurt and sincere as a real good twin would.'],
	witch: ['Curse the players likely to nominate your friends.', 'One sudden death can frighten others out of nominating.'],
	cerenovus: ['Make good players claim things that confuse the town.', 'A character that clashes with another claim stirs the most trouble.'],
	'pit-hag': ['Make changes that sow doubt.', 'Making a new Demon is risky: be sure whom it helps.'],
	'fang-gu': ['Jumping to a new body renews your disguise.', 'Work out who is really an Outsider before you try.'],
	vigormortis: ['Killing your own Minions can be a strength.', 'Let the poisoned neighbour mislead the town.'],
	'no-dashii': ['Let your neighbours’ false information lead the town astray.', 'Stay friendly with them, and quote them.'],
	vortox: ['Talk the town out of executing whenever you can.', 'Hide the signs that information is wrong: a town that works it out can turn it round.'],
	// ---- Laissez un Faire ----
	balloonist: ['Over several nights, line the players you are shown up against their claims.', 'Two who claim the same type deserve a second look.'],
	amnesiac: ['Make bold, precise guesses: the answers lead you in.', 'Your ability may be powerful once found.'],
	fisherman: ['Save it for when the town is stuck.', 'Do not leave it so late that you die with it unused.'],
	'cult-leader': ['Keep an eye on your neighbours: your side moves with theirs.', 'Calling for the cult is a gamble: do it only when the town trusts you.'],
	goblin: ['Time your claim for a nomination likely to pass.', 'Sound as if you are bluffing, so that they vote anyway.'],
	widow: ['Use what you saw to guide your team.', 'Go for the most dangerous player.'],
	leviathan: ['Time is on your side: help the town make mistakes.', 'Join the hunt, and steer it at good players.'],
	// ---- the Carousel and the rest ----
	// (written in our own words, with the official wiki's tips as a guide)
	steward: ['Find your good player early and pool what you each know.', 'Think before naming them: whoever the town trusts, the Demon wants gone.'],
	knight: ['Neither of your two is the Demon: if both reach the last three, you have your answer.', 'Telling it early builds trust; holding it back keeps your two alive. Choose which the game needs.'],
	noble: ['Exactly one of your three is evil, so clearing two of them catches the third.', 'It says little alone: lay it beside what others learned.'],
	shugenja: ['The neighbours on the side away from your answer are the better ones to confide in.', 'If it will not fit, consider that the two nearest were equally far, or that you were misled.'],
	pixie: ['Play the Townsfolk you were shown with conviction, from the first day.', 'Talk quietly to its real owner if you can: you will want their ability when they die.'],
	'bounty-hunter': ['Watch whom your evil player talks to before you accuse them.', 'Executing them brings you another name, but one Townsfolk is evil: it may be a player you trust.'],
	'high-priestess': ['Seek out the player you are shown, and ask yourself why they matter today.', 'It is a pointer, not a verdict: they may need your help, or need watching.'],
	general: ['Note each night’s answer: a change tells you what yesterday did.', 'It is the Storyteller’s judgement, so ask what they could be weighing.'],
	preacher: ['Choose quiet or slippery players, and see whether their manner changes next day.', 'Stay hidden: your silenced Minions return if you die.'],
	'village-idiot': ['Find any fellow Idiots and compare: a disagreement points to the drunk one.', 'Look at one player together to test each other, then spread out to cover more.'],
	king: ['The Demon already knows you, so you can often afford to speak openly.', 'Stay alive: your answers grow useful as the graveyard fills.'],
	acrobat: ['Aim at players whose information looks wrong: your death would confirm it.', 'Say whom you choose each night, so a death can be read.'],
	lycanthrope: ['Choose players whose death would cost the town least.', 'Someone who survives your choice is worth a hard look, though one good player can register as evil.'],
	alsaahir: ['Guess every day you can: each miss still rules something out.', 'Hold your first guess a while if evil would rush to silence you.'],
	engineer: ['Use it early to take away the threat your town handles worst.', 'Tell the town what is now in play, so it can plan around it.'],
	nightwatchman: ['An early use is a safe use: you gain a friend who knows you are real.', 'Late in the game, choose the player whose trust would decide the vote.'],
	huntsman: ['Look among the quiet and the cagey: the Damsel is hiding.', 'In a small game, an early guess may beat a perfect one that never comes.'],
	princess: ['On your first day, agree with others on someone to execute, and nominate them yourself.', 'A quiet night afterwards is evidence for you: point it out.'],
	alchemist: ['Work out what your Minion ability can do for good before using it.', 'Your power can look like an evil one at work: explain it before the town hunts a Minion that is not there.'],
	cannibal: ['Talk to the condemned before they die: you may inherit their ability.', 'If things stop adding up after an execution, you may have eaten someone evil.'],
	farmer: ['If you are woken as a new Farmer, find a trusted player and say so.', 'You can afford to tempt the Demon: your death at night makes another.'],
	choirboy: ['Keep yourself and the King alive: the threat of you is worth as much as the answer.', 'Do not flock to the King too openly.'],
	banshee: ['You may want the Demon to kill you: tempt it.', 'Once announced you are trusted, and your two votes weigh heavily: spend them with care.'],
	magician: ['A little suspicion suits you: evil may take you for one of their own.', 'Watch who is shy of voting for you, and keep your true role close.'],
	'poppy-grower': ['Stay hidden and alive: evil cannot find each other while you do.', 'Look for players claiming the same character: bluffs go uncoordinated without a Demon to share them.'],
	atheist: ['Claim early and steadily: there is no evil to hide from.', 'Gather every claim and gather trust, then have the town execute the Storyteller.'],
	hermit: ['You carry every Outsider ability: work out how they act on each other.', 'Tell the town which odd things are likely your doing.'],
	ogre: ['Choose someone you want to win with, then stand by them.', 'Tell them you chose them: you share their side without knowing which it is.'],
	golem: ['Save your one nomination for someone you truly suspect.', 'A nominee who lives is the Demon: be ready to persuade the town of it.'],
	'plague-doctor': ['Stay alive if you can, and look like a poor target.', 'When you die, say so at once and watch for the new Minion ability.'],
	hatter: ['The earlier you die, the less evil has learned about what to become.', 'After your death, ask everyone to doubt old information and check for changes.'],
	politician: ['A steady, convincing falsehood can win it for you if your side is losing.', 'For the town: weigh whose words have done the most harm.'],
	zealot: ['Say early why your hand is always up.', 'You can still steer the day by what you argue for, if not by how you vote.'],
	damsel: ['Do not hint at what you are; bluff a Townsfolk.', 'Confide only in someone you are nearly certain of.'],
	snitch: ['Evil has plenty of bluffs: two players claiming one character may include an honest one.', 'Ask for claims early, before the stories settle.'],
	heretic: ['The sides are turned about: think hard about who you want to see executed.', 'Reveal late and to few: a Demon who believes you has a short road to winning.'],
	puzzlemaster: ['Look for the information that cannot be explained otherwise: there is your drunk.', 'Take counsel before your one guess, and do not die holding it.'],
	mezepheles: ['Offer the word to someone likely to enjoy changing sides.', 'Or slip it into talk so a good player says it unawares, and be sure you have it exactly.'],
	harpy: ['Keeping the same pair at odds can wear both of them down.', 'Or change pairs often, so no accusation can be trusted.'],
	fearmonger: ['Choose someone already likely to be nominated, and be first to nominate them.', 'Changing your target is announced: a change can itself set the town worrying.'],
	psychopath: ['Strike early and often if the numbers favour you.', 'Or wait hidden, to remove a dangerous player at the moment it counts.'],
	wizard: ['Wish for something that muddles or protects rather than wins outright.', 'The bigger the wish, the heavier the price: think of one before you need it.'],
	xaan: ['Live until your night comes: the poison needs you.', 'Afterwards, discredit Outsider claims: their number tells the town which night to doubt.'],
	marionette: ['If your information keeps failing, look to your neighbours: one may be your Demon.', 'If you are told you are the Marionette, weigh it: you may be on the other side.'],
	wraith: ['Look when others wake, and tell your team what you saw.', 'Close your eyes before you are noticed: being caught gives you away.'],
	summoner: ['Pick a Demon who can hold a bluff and keep their nerve.', 'Protect them and yourself until the third night: there is no Demon before it.'],
	boomdandy: ['Get yourself executed while the town still knows little.', 'Bluff so badly, or so boldly, that they feel sure of you.'],
	vizier: ['Everyone knows you, so lead openly and argue your choices.', 'Whom you spare tells the town as much as whom you execute.'],
	'organ-grinder': ['Vote freely: nobody can see your hand.', 'Be careful what you claim about votes, so the results do not catch you out.'],
	boffin: ['Learn early which ability your Demon has, and build bluffs around it.', 'Stay alive: the gift goes when you do.'],
	yaggababble: ['Work your phrase into ordinary talk, where the Storyteller can hear it.', 'Do not repeat it so often that the town learns it.'],
	'lil-monsta': ['Agree among yourselves who minds it, and move it when suspicion gathers.', 'Whoever is not holding it can afford to be bold.'],
	ojo: ['Name the characters you fear most while their claims are fresh.', 'Think which Demon your deaths look like, and bluff to match.'],
	kazali: ['Choose Minions who suit their parts and work well together.', 'An unlikely choice of Minion hides that a Kazali chose at all.'],
	legion: ['Do not all lean on the same bluffs.', 'Watch the votes: a vote with only evil hands up gives you away and executes nobody.'],
	'lord-of-typhon': ['The evil players sit in a line: do not vote or argue like one.', 'Hide well: one of you found may unravel all of you.'],
	lleech: ['Keep your host alive and unsuspected: you cannot die while they live.', 'Tell your Minions who it is, so that they guard them.'],
	'al-hadikhia': ['Mix your choices, so that who lives and dies is hard to read.', 'Offer an evil player now and then, to dress them as trusted.'],
	riot: ['Keep in mind who can be nominated, and have your next name ready.', 'Before day three, build the trust that will turn the nominations your way.'],
	cacklejack: ['Choose players whose ability the town can best afford to change.', 'Say publicly or privately whom you chose, as suits what you want them to believe.'],
	gangster: ['Learn your neighbours before you act.', 'You need one of them to agree: make your case against the other.'],
	gnome: ['Remember your friend is of your own side: encourage nominations that test them.', 'A threat held back can be as useful as one carried out.'],
	// ---- the Travellers ----
	scapegoat: ['Make your side plain: a friend you save is worth saving.', 'Think who is shielded by you before backing an execution.'],
	gunslinger: ['Watch who votes first: that is your field of fire.', 'A shot kills even your own: be as sure as you can.'],
	beggar: ['Ask the dead for tokens: what they learn of you can win their trust.', 'Keep a token for the vote that decides the game.'],
	bureaucrat: ['Give the weight to a player whose judgement you trust.', 'Choose before the day’s talk can tell evil whom to sway.'],
	thief: ['Turn a suspect’s hand against their own cause.', 'Say or hide your choice, as helps your side most.'],
	apprentice: ['Find out what you gained from what happens at night.', 'A new ability is a reason to be heard: claim it when it can be checked.'],
	matron: ['Move seats to test readings that depend on neighbours.', 'Break up pairs who seem to be plotting.'],
	judge: ['Save your ruling for a vote that really matters.', 'Passing a failed vote can be as strong as sparing someone.'],
	bishop: ['Each nomination names the other side: use that to test a theory.', 'Argue for who should be nominated, not only for how to vote.'],
	voudon: ['Court the dead: theirs are the votes that count.', 'Consider what happens when you leave: the living vote again.'],
	barista: ['See whose ability works twice, or whose confused news clears up.', 'Ask the chosen player what changed for them.'],
	harlot: ['Offer where a refusal would itself be telling.', 'Weigh the risk: a visit may cost you both your lives.'],
	butcher: ['A second nomination lets the town correct the first.', 'Hold back until the first execution has told you something.'],
	'bone-collector': ['Wake the dead player whose ability tells the most now.', 'Agree with them beforehand, so no night is wasted.'],
	deviant: ['Be funny: it is your armour.', 'A good laugh also buys a hearing for your suspicions.']
};
