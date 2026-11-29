/**
 * codex.ts - what the book teaches a newcomer: how the game is played, how abilities meet, and for
 * each character a few first thoughts on playing it (or against it). Starting points, not strategy:
 * plain enough for someone at their first game.
 */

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

/** For each character: a few first thoughts for a new player. Advice only: the ability is written beside them. */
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
		'## Who made it',
		'Designed by Jason Summers, with a fair bit of vibe coding.'
	]
};

/** What every hint takes for granted, said wherever they are read. */
export const HINTS_SOBER = 'These take for granted that the ability is working. A drunk or poisoned player is not told: their ability fails, and what they learn may be false.';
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
	leviathan: ['Time is on your side: help the town make mistakes.', 'Join the hunt, and steer it at good players.']
};
