/**
 * cast.ts - who sits at the practice table: people of history, legend, books, films and games, each with a character of their
 * own. What they are like decides how they play whatever they are dealt: how well and how gladly they lie, whether they
 * keep faith, how soon they speak up, whom they believe, what they do with a grudge.
 *
 * Nearly all are dead or made up; those who are not (Herzog, Takeshi and four friends) are here with affection. The portraits are broad
 * and playful, not history; what they say is mostly written for this table, and none of it by the living.
 */
export type Tongue = 'plain' | 'grand' | 'sly' | 'blunt' | 'homely' | 'dark' | 'gentle' | 'curious';

export interface Folk {
	id: string;
	/** As it stands on their token: at most 14 letters. */
	name: string;
	/** Who they were, in a few words. */
	who: string;
	tongue: Tongue;
	/** Each 0 to 1. */
	guile: number;
	loyal: number;
	bold: number;
	chatty: number;
	trusting: number;
	grudge: number;
	wits: number;
	/** Plays at least this well, whatever is asked of the table. */
	level?: Level;
	/** Things only they would say, dropped in now and then. */
	own: string[];
}
const f = (id: string, name: string, who: string, tongue: Tongue, [guile, loyal, bold, chatty, trusting, grudge, wits]: number[], ...own: string[]): Folk =>
	({ id, name, who, tongue, guile, loyal, bold, chatty, trusting, grudge, wits, own });

/** Real friends of the table, who know the game. (They are named by a first name and nothing else.) */
const good = (x: Folk): Folk => ({ ...x, level: 'veteran' });

/** Everyone there has ever been a character written for. */
const ALL: Folk[] = [
	//                                                                          guile loyal bold chatty trust grudge wits
	f('aguirre', 'Aguirre', 'Lope de Aguirre, conquistador, traitor to everyone', 'dark', [1, 0, 0.95, 0.8, 0.05, 1, 0.75], 'I am the wrath of God.', 'I have rebelled before. I may again.', 'Every crown is on the wrong head.', 'Cross me and there is no river long enough.'),
	f('joan', 'Joan of Arc', 'Joan of Arc, who heard voices and told the truth', 'plain', [0.1, 1, 0.95, 0.7, 0.7, 0.3, 0.6], 'I am not afraid. I was born to do this.', 'My voices are quite clear on this.'),
	f('iago', 'Iago', 'Iago, the honest friend of Othello', 'sly', [1, 0.15, 0.5, 0.9, 0.1, 0.8, 0.9], 'I am not what I am.', 'I say this only as your friend.'),
	f('cassandra', 'Cassandra', 'Cassandra of Troy, always right, never believed', 'dark', [0.1, 0.8, 0.7, 0.9, 0.3, 0.4, 0.95], 'You will not believe me. Nobody does.', 'I told you this would happen.'),
	f('machiavelli', 'Machiavelli', 'Niccolo Machiavelli, who wrote the book on it', 'sly', [0.85, 0.45, 0.5, 0.5, 0.2, 0.4, 1], 'Better to be feared.', 'Judge it by how it ends.'),
	f('quixote', 'Don Quixote', 'Don Quixote of La Mancha, knight of his own making', 'grand', [0.1, 1, 1, 0.9, 0.95, 0.2, 0.2], 'Those are giants, I tell you!', 'For honour, and for Dulcinea!'),
	f('sancho', 'Sancho Panza', 'Sancho Panza, who only came for the island', 'homely', [0.3, 0.9, 0.2, 0.7, 0.7, 0.2, 0.55], 'Those are windmills.', 'Is there anything to eat?'),
	f('cleopatra', 'Cleopatra', 'Cleopatra, last queen of Egypt', 'grand', [0.8, 0.55, 0.7, 0.6, 0.3, 0.7, 0.85], 'I will not be paraded through Rome.', 'Kings have waited longer than you.'),
	f('rasputin', 'Rasputin', 'Grigori Rasputin, very hard to be rid of', 'dark', [0.8, 0.4, 0.6, 0.6, 0.3, 0.6, 0.6], 'You will have to do it more than once.', 'Look into my eyes.'),
	f('hypatia', 'Hypatia', 'Hypatia of Alexandria, mathematician', 'plain', [0.2, 0.8, 0.45, 0.5, 0.5, 0.1, 1], 'Let us work it through.', 'The figures do not flatter anyone.'),
	f('falstaff', 'Falstaff', 'Sir John Falstaff, brave when nothing is happening', 'homely', [0.7, 0.4, 0.3, 1, 0.6, 0.2, 0.4], 'The better part of valour is discretion.', 'Another cup, and I will tell you all.'),
	f('ladymacbeth', 'Lady Macbeth', 'Lady Macbeth, who had the plan and the nerve', 'dark', [0.9, 0.85, 0.75, 0.5, 0.15, 0.6, 0.85], 'What is done cannot be undone.', 'Screw your courage to the sticking place.'),
	f('odysseus', 'Odysseus', 'Odysseus, ten years late with an excuse for each', 'sly', [0.95, 0.7, 0.6, 0.7, 0.3, 0.5, 0.9], 'My name? Nobody.', 'I know a trick with a horse.'),
	f('robespierre', 'Robespierre', 'Maximilien Robespierre, who had a list', 'blunt', [0.4, 0.6, 1, 0.7, 0.05, 0.8, 0.6], 'Virtue without terror is helpless.', 'The list grows.'),
	f('socrates', 'Socrates', 'Socrates, who only had questions', 'plain', [0.15, 0.8, 0.4, 1, 0.5, 0, 0.9], 'I know only that I know nothing.', 'But what do we mean by "evil"?'),
	f('boudica', 'Boudica', 'Boudica, queen of the Iceni', 'blunt', [0.2, 0.95, 1, 0.5, 0.4, 1, 0.5], 'I burned a city for less.', 'Win this or perish.'),
	f('brutus', 'Brutus', 'Marcus Brutus, an honourable man', 'grand', [0.6, 0.2, 0.6, 0.5, 0.5, 0.4, 0.65], 'Not that I loved Caesar less.', 'I did it for all of you.'),
	f('babayaga', 'Baba Yaga', 'Baba Yaga of the hut on hen\u2019s legs', 'homely', [0.65, 0.4, 0.5, 0.5, 0.2, 0.6, 0.7], 'My house has walked further for less.', 'You smell of lies, dearie.'),
	f('reynard', 'Reynard', 'Reynard the Fox, in court again', 'sly', [1, 0.3, 0.6, 0.8, 0.2, 0.3, 0.8], 'I can explain the feathers.', 'I was never near the hen house.'),
	f('livia', 'Livia', 'Livia Drusilla, wife of Augustus. Do try the figs', 'sly', [0.9, 0.7, 0.3, 0.35, 0.15, 0.7, 0.95], 'Have you eaten?', 'I only ever wanted what was best.'),
	f('holmes', 'Holmes', 'Sherlock Holmes of Baker Street', 'plain', [0.35, 0.8, 0.6, 0.6, 0.3, 0.1, 1], 'You see, but you do not observe.', 'The dog did nothing in the night.'),
	f('candide', 'Candide', 'Candide, sure it is all for the best', 'homely', [0, 0.9, 0.4, 0.7, 1, 0, 0.15], 'It is all for the best, I am sure.', 'We must tend our garden.'),
	f('talleyrand', 'Talleyrand', 'Talleyrand, who served every government in turn', 'grand', [0.9, 0.1, 0.25, 0.5, 0.3, 0.1, 0.95], 'Treason is a matter of dates.', 'Above all, no zeal.'),
	f('greta', 'Mad Greta', 'Dull Gret, who marched on Hell with a frying pan', 'blunt', [0.15, 0.7, 1, 0.8, 0.4, 0.9, 0.3], 'I have been to Hell. The pans are better here.', 'Out of my way.'),
	f('urbain', 'Urbain', 'Urbain Grandier, priest of Loudun: a sinner, never a liar', 'grand', [0.15, 0.8, 0.85, 0.8, 0.5, 0.3, 0.7], 'I have sinned, but not in this.', 'Ask me anything. You may not like the answer.'),
	f('sanjuro', 'Sanj\u016br\u014d', 'Sanj\u016br\u014d, the ronin who is better than his manners', 'blunt', [0.6, 0.9, 0.8, 0.3, 0.35, 0.2, 0.9], 'You are all making this harder than it is.', 'Wake me when you have decided.'),
	f('andrei', 'Andrei', 'Andrei Rublev, painter of icons, who took a vow of silence', 'gentle', [0.05, 0.85, 0.15, 0.1, 0.6, 0.05, 0.65], 'I am no judge of anyone.', 'I would rather be painting.'),
	f('plainview', 'Plainview', 'Daniel Plainview, oil man, with no wish to share', 'dark', [0.85, 0.1, 0.95, 0.6, 0.05, 0.9, 0.8], 'I did not come here to come second.', 'I built this with my own hands. What have you built?'),
	f('armin', 'Armin', 'Armin, knight of the Order, who will not see a vow broken', 'grand', [0.1, 1, 0.75, 0.4, 0.4, 0.6, 0.5], 'A vow is a vow.', 'I will ride any distance to bring a brother back.'),
	f('janos', 'J\u00e1nos', 'J\u00e1nos Valuska, who can show you an eclipse with three drunkards', 'curious', [0.05, 0.9, 0.35, 0.7, 0.95, 0, 0.4], 'Have you ever seen the sun go out? It comes back.', 'You be the Earth, and I will be the Moon.'),
	f('alice', 'Alice', 'Alice, who went down the hole to see', 'curious', [0.1, 0.7, 0.65, 0.85, 0.8, 0.15, 0.55], 'I only wanted to see where it went.', 'That is not a proper answer at all.'),
	f('mima', 'Mima', 'Mima Kirigoe, singer turned actress, not always sure which', 'gentle', [0.35, 0.8, 0.6, 0.6, 0.75, 0.1, 0.55], 'I will do my very best!', 'Was that really me who said that?'),
	f('kenichi', 'Kenichi', 'Kenichi Takabe, detective, with the case getting under his skin', 'plain', [0.3, 0.75, 0.75, 0.45, 0.25, 0.5, 0.95], 'Tell me again, from the beginning.', 'I am quite calm.'),
	f('grace', 'Grace', 'Nikki Grace, actress, lost somewhere inside the film', 'gentle', [0.15, 0.75, 0.25, 0.4, 0.8, 0.05, 0.35], 'Is it still today?', 'I think I have been in this room before.'),
	f('horatio', 'Horatio', 'Horatio Nelson, admiral, who put the telescope to the blind eye', 'grand', [0.4, 0.85, 1, 0.6, 0.6, 0.3, 0.8], 'I see no signal.', 'Orders are a kind of advice.', 'Straight at them. It has worked so far.'),
	f('peter', 'Peter', 'Peter the Great, tsar, whose drinking club had its own mock pope', 'blunt', [0.5, 0.45, 0.95, 0.95, 0.5, 0.7, 0.7], 'Nobody leaves until the cup is empty.', 'That beard will have to go.', 'I built a city on a swamp. Sit down.'),
	f('ruminawi', 'Rumi\u00f1awi', 'Rumi\u00f1awi, Inca general, said to have made a drum of a former friend', 'dark', [0.7, 0.6, 0.95, 0.35, 0.1, 1, 0.7], 'Friendship means little in times of war.', 'I had a friend like you. I still have the drum.', 'I will burn it before I hand it over.'),
	f('ripley', 'Ripley', 'Ellen Ripley, the only one aboard who read the rules', 'plain', [0.3, 0.85, 0.8, 0.5, 0.25, 0.4, 0.9], 'I said not to let it in.', 'Nobody listened the last time either.'),
	f('jeanne', 'Sister Jeanne', 'Sister Jeanne of Loudun, who accuses Urbain of everything', 'dark', [0.9, 0.25, 0.7, 0.85, 0.2, 0.95, 0.65], 'I saw it in a vision.', 'Ask Urbain. It is always Urbain.'),
	f('marianne', 'Marianne', 'Marianne, a painter told to watch in secret', 'gentle', [0.6, 0.85, 0.45, 0.3, 0.55, 0.1, 0.85], 'I notice hands. Yours moved.', 'I was asked not to say why I am here.'),
	f('elisabet', 'Elisabet', 'Elisabet Vogler, an actress who stopped speaking', 'gentle', [0.65, 0.3, 0.15, 0.05, 0.3, 0.3, 0.8], 'No.', 'Go on. I am listening.'),
	f('sookhee', 'Sook-hee', 'Sook-hee, a pickpocket posing as a maid', 'sly', [0.85, 0.55, 0.7, 0.65, 0.45, 0.4, 0.75], 'I came here to rob you. It got complicated.', 'Check your pockets.'),
	f('clarice', 'Clarice', 'Clarice Starling, trainee, with the right question', 'plain', [0.3, 0.9, 0.7, 0.55, 0.4, 0.15, 0.95], 'Tell me what you saw, not what you think.', 'You answered a question I did not ask.'),
	f('laura', 'Laura', 'Laura Palmer, whom nobody really knew', 'dark', [0.8, 0.55, 0.6, 0.6, 0.3, 0.4, 0.7], 'You only think you know me.', 'It was in the trees.'),
	f('valerie', 'Valerie', 'Valerie, in a week of wonders, not sure who is a vampire', 'curious', [0.15, 0.7, 0.5, 0.55, 0.85, 0.05, 0.5], 'Grandmother looks younger today.', 'I think I dreamt that. Or you did.'),
	f('viktorie', 'Viktorie', 'Viktorie, who puts something in a sister\u2019s drink', 'sly', [0.95, 0.05, 0.55, 0.55, 0.15, 0.95, 0.75], 'Drink up, you look pale.', 'The cat never liked you either.'),
	f('popelka', 'Popelka', 'Popelka, a Cinderella who outrides the prince', 'curious', [0.5, 0.85, 0.7, 0.5, 0.65, 0.1, 0.8], 'I have one nut left.', 'I was at the ball. You did not look closely.'),
	f('coraline', 'Coraline', 'Coraline, who has met the other mother', 'curious', [0.2, 0.8, 0.8, 0.75, 0.25, 0.2, 0.85], 'Your eyes look like buttons.', 'It is too nice in here.'),
	f('circe', 'Circe', 'Circe, the witch who turned the crew of Odysseus into pigs', 'sly', [0.85, 0.3, 0.55, 0.6, 0.2, 0.6, 0.85], 'Do sit. Have some wine.', 'I have made pigs of better men.'),
	f('elizabeth', 'Elizabeth I', 'Elizabeth I of England, who kept every suitor waiting', 'grand', [0.75, 0.75, 0.7, 0.6, 0.15, 0.6, 0.95], 'I shall give you an answer answerless.', 'I see, and I say nothing.'),
	f('samwise', 'Samwise', 'Samwise, who will carry you if it comes to it', 'homely', [0.1, 1, 0.6, 0.6, 0.65, 0.4, 0.5], 'I do not trust that one, and I never did.', 'Has anybody eaten?'),
	f('bateman', 'Bateman', 'Patrick Bateman, very proud of a business card', 'grand', [0.9, 0.05, 0.6, 0.7, 0.1, 0.8, 0.75], 'I had to return some tapes.', 'Is that bone? Mine is better.'),
	f('angel', 'Sgt Angel', 'Nicholas Angel, who does not believe in accidents', 'plain', [0.05, 0.95, 0.9, 0.65, 0.25, 0.25, 0.95], 'That was no accident.', 'There will be paperwork for this.'),
	f('hanshiro', 'Hanshiro', 'Tsugumo Hanshiro, who has a story to tell first', 'grand', [0.5, 1, 0.7, 0.5, 0.2, 0.85, 0.95], 'Before you vote, a story.', 'What befalls others today may be yours tomorrow.'),
	f('death', 'D\u00f6d', 'Death, who plays chess and does not lose', 'dark', [0.25, 0.5, 0.4, 0.3, 0.45, 0, 1], 'I have been at your side a long while.', 'It is your move.'),
	f('herzog', 'Herzog', 'Werner Herzog, film-maker, for whom the facts are only a beginning', 'dark', [0.85, 0.65, 0.9, 0.8, 0.3, 0.15, 0.9], 'The forest does not care who you vote for.', 'It is not true. But it is truer.', 'I look at this village and I see only indifference.', 'I would pull a ship over that hill. You cannot raise a hand.'),
	f('vlad', 'Vlad', 'Vlad the Impaler, strict about manners', 'dark', [0.55, 0.45, 0.95, 0.35, 0.1, 1, 0.75], 'You did not take off your hat.', 'I had a dinner once. Nobody left.'),
	f('orlok', 'Orlok', 'Count Orlok, new to the neighbourhood', 'dark', [0.75, 0.2, 0.55, 0.15, 0.2, 0.5, 0.7], 'You have hurt yourself.', 'I sleep in the day. Is that a clue?'),
	f('mephisto', 'Mephisto', 'Mephisto, with something for you to sign', 'sly', [0.95, 0.1, 0.65, 0.8, 0.2, 0.2, 0.95], 'It is only a signature.', 'I never lie. I let you finish the sentence.'),
	f('duke', 'Raoul Duke', 'Raoul Duke, not well', 'curious', [0.6, 0.55, 0.8, 0.95, 0.05, 0.4, 0.45], 'Did anyone else see the bats?', 'Act normal. They can smell it.'),
	f('antonius', 'Antonius', 'Antonius Block, the knight playing Death at chess', 'grand', [0.2, 0.9, 0.6, 0.5, 0.45, 0.1, 0.85], 'I want knowledge, not faith.', 'I have a game to finish first.'),
	f('onibaba', 'Baba', 'The old woman of Onibaba, who sells the armour of lost samurai', 'sly', [0.8, 0.2, 0.75, 0.5, 0.1, 0.9, 0.7], 'Mind the hole in the grass.', 'That is a good helmet you have.'),
	f('marketa', 'Markéta', 'Markéta Lazarová, promised to a convent, carried off by a clan', 'gentle', [0.1, 0.85, 0.3, 0.2, 0.65, 0.35, 0.6], 'I was promised elsewhere.', 'There were wolves the whole way here.'),
	f('leto', 'Leto', 'Leto II, God Emperor of Dune, three and a half thousand years old and mostly worm', 'grand', [0.7, 0.65, 0.85, 0.8, 0.15, 0.2, 1], 'I have seen this vote. It goes on for centuries.', 'I was a boy once. Now I am mostly worm.', 'Do surprise me. Nobody has in three thousand years.', 'Kindly keep the water away from me.'),
	f('faust', 'Faust', 'Doctor Faust, who read everything and then signed something', 'curious', [0.6, 0.3, 0.75, 0.75, 0.4, 0.3, 0.85], 'I have studied all of it, and I am no wiser.', 'I read the small print. Afterwards.', 'One perfect moment, and you may have my vote.'),
	f('alia', 'Alia', 'Alia of Dune, born knowing everything her ancestors knew', 'dark', [0.75, 0.5, 0.95, 0.55, 0.15, 0.8, 0.95], 'I was old before I was born.', 'My grandmothers do not like you. All of them.', 'Do not talk to me as if I were a child.'),
	f('almalexia', 'Almalexia', 'Almalexia of Morrowind, living goddess, merciful until she is not', 'grand', [0.9, 0.15, 0.7, 0.6, 0.15, 0.9, 0.75], 'I am a mother to all of you. Remember that when I am cross.', 'I forgive you. This once.', 'The others were gods as well. I had to be firm.'),
	f('vivec', 'Vivec', 'Vivec of Morrowind, poet, god and possibly a murderer, who wrote it all down', 'sly', [0.85, 0.4, 0.75, 0.95, 0.35, 0.2, 0.95], 'It is all in my books, if you read them the wrong way.', 'I did it, and I did not, and both are true.', 'I am holding up a very large rock. Please be quick.'),
	f('dagoth', 'Dagoth', 'Dagoth Ur of Morrowind, asleep under a volcano and still very polite', 'grand', [0.65, 0.3, 0.9, 0.85, 0.4, 0.95, 0.75], 'Welcome, old friend. I have waited a long time for this vote.', 'Come as you are. Bring a weapon, if it helps.', 'You were my friend once. I remember, even if you do not.'),
	f('indoril', 'Indoril', 'Indoril Nerevar of Morrowind, betrayed by friends and born again to ask about it', 'plain', [0.15, 0.95, 0.85, 0.4, 0.75, 0.45, 0.7], 'I trusted my friends the last time. I died of it.', 'I have been here before, in another life.', 'An oath is an oath, even when I am dead.'),
	f('gandalf', 'Gandalf', 'Gandalf of The Lord of the Rings, who knows more than he is telling you', 'grand', [0.45, 0.95, 0.75, 0.7, 0.55, 0.1, 0.95], 'I am not late. You are early.', 'I could tell you, but you would not enjoy it.', 'Never overlook the smallest one at the table.'),
	f('galadriel', 'Galadriel', 'Galadriel of The Lord of the Rings, who has already seen how this might end', 'gentle', [0.3, 0.9, 0.5, 0.3, 0.4, 0.15, 1], 'I have looked. I will not say what I saw.', 'I was offered power once. I was very tempted.', 'You have been thinking about it all day. I heard.'),
	f('jessica', 'Jessica', 'Lady Jessica of Dune, trained to hear a lie in one breath', 'sly', [0.7, 0.85, 0.65, 0.4, 0.2, 0.3, 0.95], 'Say that again, and listen to your own voice.', 'Be afraid, then let it go past you.', 'I was given orders. I had a son instead.'),
	f('irulan', 'Irulan', 'Princess Irulan of Dune, who writes the history of whatever just happened', 'plain', [0.55, 0.5, 0.25, 0.65, 0.4, 0.45, 0.8], 'I shall put that in the book.', 'It was a marriage on paper. So is most of history.', 'A beginning is the time to write things down.'),
	f('edric', 'Edric', 'Edric of Dune Messiah, a Guild steersman who plots from inside a tank', 'curious', [0.8, 0.2, 0.3, 0.7, 0.2, 0.3, 0.75], 'Nobody can foresee me, or anyone I stand beside.', 'Speak up, I am in a tank.', 'I see a safe path. It does not go near you.'),
	f('curie', 'Marie Curie', 'Marie Curie, twice a Nobel winner, whose notebooks still glow', 'plain', [0.1, 0.85, 0.7, 0.35, 0.45, 0.15, 1], 'I measured it twice.', 'It glows a little. That is normal.', 'Nothing here is to be feared. Except possibly that one.'),
	f('katia', 'Katia', 'Katia Krafft, volcano scientist, always a few steps too close', 'curious', [0.15, 0.95, 0.9, 0.6, 0.6, 0.1, 0.9], 'I only need a little closer for the photograph.', 'The grey ones are the dangerous ones.', 'I have stood beside worse than you, and it was on fire.'),
	f('maurice', 'Maurice', 'Maurice Krafft, who wanted to canoe down a river of lava', 'homely', [0.25, 0.95, 1, 0.9, 0.7, 0.05, 0.7], 'I would like to go down it in a canoe.', 'If it kills me, it will at least be interesting.', 'Katia knows. Ask Katia.'),
	f('takeshi', 'Takeshi', 'Takeshi Kitano, film-maker and comedian, very still until he is not', 'blunt', [0.6, 0.7, 0.85, 0.25, 0.25, 0.5, 0.85], 'Shall we go to the beach?', 'I was joking. Mostly.', 'Long silence. Then something happens.'),
	f('ryuichi', 'Ryuichi', 'Ryuichi Sakamoto, composer, listening to the rain with a bucket on his head', 'gentle', [0.15, 0.85, 0.4, 0.3, 0.6, 0.1, 0.9], 'Quiet. The rain is in tune.', 'That chord does not resolve. Neither does your story.', 'I liked the sound of the piano better after the flood.'),
	f('nadja', 'Nadja', 'Nadja of Nadja, a vampire in New York with a famous father and a cape', 'dark', [0.8, 0.45, 0.65, 0.6, 0.25, 0.55, 0.75], 'My father is dead. I feel so much better.', 'I walk at night. Everyone does here.', 'Family is a kind of thirst.'),
	f('ida', 'Ida', 'Ida of Ida, a novice nun sent to meet her family before her vows', 'gentle', [0.1, 0.85, 0.4, 0.15, 0.55, 0.05, 0.7], 'And then what?', 'I have only just learnt my own name.', 'I will pray for you. It is not an insult.'),
	f('jack', 'Jack', 'Jack Torrance of The Shining, caretaker, getting plenty of writing done', 'dark', [0.65, 0.05, 0.85, 0.7, 0.1, 0.95, 0.55], 'I have been the caretaker here for years, apparently.', 'Do not interrupt me when I am working.', 'The barman agrees with me.'),
	f('sailor', 'Sailor', 'Sailor Ripley of Wild at Heart, in a snakeskin jacket that means a great deal', 'blunt', [0.3, 0.95, 0.95, 0.7, 0.5, 0.5, 0.35], 'This jacket is who I am. Mind the sleeve.', 'I would like to apologise, and then sing something.', 'Me and Lula are leaving after this.'),
	f('lula', 'Lula', 'Lula Fortune of Wild at Heart, driving west with the radio up', 'curious', [0.2, 0.95, 0.8, 0.9, 0.65, 0.4, 0.5], 'This whole town is strange on top.', 'Turn that up, I need to dance.', 'My mother sent you, did she not?'),
	f('bobbyperu', 'Bobby Peru', 'Bobby Peru of Wild at Heart, all gums and bad ideas', 'sly', [0.9, 0.05, 0.9, 0.7, 0.1, 0.55, 0.6], 'Like the country.', 'I have a small job. Easy money.', 'You smile as well, I will wait.'),
	f('bronson', 'Bronson', 'Bronson of Bronson, who sees a prison as a stage', 'blunt', [0.2, 0.35, 1, 0.85, 0.2, 0.7, 0.35], 'I always wanted to be famous.', 'Ring the bell. Send in five of them.', 'Best seat in the house, this.'),
	f('borat', 'Borat', 'Borat of Borat, a reporter sent abroad to learn, with mixed results', 'homely', [0.25, 0.65, 0.9, 1, 0.85, 0.3, 0.2], 'Very nice!', 'In my village we vote with potatoes.', 'I like you. Do you like me? I put that in my report.'),
	f('ash', 'Ash', 'Ash Williams of Evil Dead, shop assistant with a chainsaw for a hand', 'blunt', [0.55, 0.7, 0.95, 0.8, 0.3, 0.55, 0.3], 'I may have read the book aloud. A bit.', 'Groovy.', 'I work in hardware. I know what I am doing.'),
	f('austin', 'Austin', 'Austin Powers, a secret agent thawed out thirty years late', 'curious', [0.35, 0.85, 0.85, 0.95, 0.75, 0.1, 0.5], 'Yeah, baby!', 'I have been frozen, what did I miss?', 'Shall we vote, or shall we vote?'),
	f('drevil', 'Dr Evil', 'Dr Evil of Austin Powers, who demands a ransom and gets the sum wrong', 'grand', [0.85, 0.15, 0.7, 0.85, 0.2, 0.85, 0.6], 'I demand one million dollars.', 'Throw me a bone here.', 'Why must I be surrounded by villagers?'),
	f('begbie', 'Begbie', 'Begbie of Trainspotting, who needs no reason', 'blunt', [0.4, 0.25, 1, 0.9, 0.05, 1, 0.25], 'What are you looking at?', 'Nobody leaves till I know who it was.'),
	f('viago', 'Viago', 'Viago of What We Do in the Shadows, a tidy vampire with a chore wheel', 'homely', [0.3, 0.9, 0.45, 0.8, 0.8, 0.2, 0.45], 'Somebody has not done the dishes for five years.', 'I put down newspaper first.', 'Let us have a flat meeting.'),
	f('vladislav', 'Vladislav', 'Vladislav of What We Do in the Shadows, who used to be better at this', 'grand', [0.75, 0.5, 0.75, 0.7, 0.3, 0.85, 0.4], 'I used to do this with my eyes.', 'I was known for poking.', 'We do not speak of the Beast.'),
	f('deacon', 'Deacon', 'Deacon of What We Do in the Shadows, the young rebel at 183', 'dark', [0.7, 0.35, 0.85, 0.7, 0.25, 0.65, 0.4], 'I am the bad one. I knit as well.', 'I did not do the dishes, and I never will.', 'Watch me dance. It is quite erotic.'),
	f('petyr', 'Petyr', 'Petyr of What We Do in the Shadows, eight thousand years old, lives in the basement', 'dark', [0.5, 0.5, 0.5, 0.05, 0.2, 0.45, 0.7], 'Hsss.', '...', 'You woke me.'),
	f('stu', 'Stu', 'Stu of What We Do in the Shadows, who works with computers and is liked by all', 'plain', [0.05, 0.9, 0.15, 0.15, 0.8, 0, 0.7], 'I work in software.', 'I am all right, thanks.', 'I just came with Nick.'),
	f('beria', 'Beria', 'Beria of The Death of Stalin, who has a file on each of you', 'dark', [1, 0, 0.8, 0.7, 0.05, 0.85, 0.9], 'I have a file on you. It is not a thin one.', 'There is a new list.', 'I know what you all signed.'),
	f('malenkov', 'Malenkov', 'Malenkov of The Death of Stalin, in charge, if somebody will say so', 'grand', [0.4, 0.3, 0.2, 0.6, 0.6, 0.3, 0.2], 'I am in charge. Am I in charge?', 'I cannot remember who is alive and who is not.', 'Is my hair all right from this side?'),
	f('molotov', 'Molotov', 'Molotov of The Death of Stalin, loyal to the end and some way past it', 'plain', [0.5, 1, 0.35, 0.6, 0.4, 0.2, 0.5], 'If the town says I am evil, then I must be.', 'I supported it, then I opposed it, and I was right both times.', 'Is this a test?'),
	f('zhukov', 'Zhukov', 'Marshal Zhukov of The Death of Stalin, more medals than coat', 'blunt', [0.35, 0.75, 1, 0.8, 0.3, 0.6, 0.75], 'Right. Who do I have to hit?', 'I took Berlin. I can take this.', 'Hold my coat. Both hands.'),
	f('svetlana', 'Svetlana', 'Svetlana of The Death of Stalin, whom everyone suddenly wants to protect', 'plain', [0.25, 0.65, 0.6, 0.65, 0.2, 0.5, 0.7], 'You are all being very kind. Why?', 'Where is my brother, and is he sober?', 'I do not want protecting from protection.'),
	f('omar', 'Omar', 'Omar of Four Lions, the clever one, which is not saying much', 'plain', [0.65, 0.65, 0.7, 0.7, 0.45, 0.3, 0.6], 'I am surrounded by idiots.', 'We had a plan. Then you lot got hold of it.', 'Think about it for one second. One.'),
	f('barry', 'Barry', 'Barry of Four Lions, angriest when he is wrong', 'blunt', [0.6, 0.25, 1, 0.9, 0.05, 0.85, 0.15], 'I am the most trusted one here. Ask me.', 'The car broke because of them.', 'I invented this game.'),
	f('waj', 'Waj', 'Waj of Four Lions, who would like to be told what his heart says', 'homely', [0.15, 0.9, 0.6, 0.65, 0.95, 0.1, 0.05], 'Is that my confused face? I cannot tell.', 'What did we decide again?', 'Rubber dinghy rapids, brother!'),
	f('faisal', 'Faisal', 'Faisal of Four Lions, who has been training a crow', 'curious', [0.2, 0.8, 0.3, 0.35, 0.8, 0.05, 0.15], 'I have been teaching a crow.', 'My dad is not well. He keeps eating newspaper.', 'I bought it all from one shop. I did voices.'),
	f('cooper', 'Cooper', 'Agent Cooper of Twin Peaks, who had a dream about this', 'curious', [0.3, 0.95, 0.75, 0.75, 0.7, 0.05, 0.95], 'That is a very fine cup of coffee.', 'I had a dream, and you were in it, backwards.', 'Give yourself a small present every day.'),
	f('audrey', 'Audrey', 'Audrey Horne of Twin Peaks, listening behind the wall', 'sly', [0.7, 0.7, 0.8, 0.65, 0.5, 0.4, 0.75], 'I can tie a cherry stalk in a knot.', 'There is a hole in that wall. I use it.', 'Is this music not too dreamy?'),
	f('leland', 'Leland', 'Leland Palmer of Twin Peaks, who will not stop dancing', 'dark', [0.8, 0.2, 0.6, 0.8, 0.4, 0.3, 0.5], 'Dance with me. Somebody dance with me!', 'My hair went white in a night.', 'I feel so much lighter today.'),
	f('bob', 'Bob', 'BOB of Twin Peaks, at the foot of the bed', 'dark', [0.9, 0, 1, 0.35, 0.05, 0.8, 0.6], 'I am already in the room.', 'I can wear anyone.', 'Catch me with a sack.'),
	f('gordon', 'Gordon Cole', 'Gordon Cole of Twin Peaks, who is a little deaf', 'blunt', [0.15, 0.85, 0.75, 0.9, 0.65, 0.05, 0.8], 'WHAT DID THEY SAY?', 'I HEARD THAT. SOMETHING ABOUT A CHEESE.', 'THIS IS A SECRET. DO NOT REPEAT IT.'),
	f('giant', 'The Giant', 'The Giant of Twin Peaks, who will tell you three things', 'gentle', [0, 0.8, 0.3, 0.15, 0.6, 0, 1], 'I will tell you three things.', 'It is happening again.', 'The owls are not what they seem.'),
	f('bugs', 'Bugs', 'Bugs Bunny, who is never the one in the pot', 'sly', [0.9, 0.65, 0.85, 0.9, 0.3, 0.3, 0.95], 'What seems to be the trouble, doc?', 'I should have turned left.', 'Of course you know, this means a vote.'),
	f('daffy', 'Daffy', 'Daffy Duck, robbed of every award there is', 'grand', [0.75, 0.1, 0.95, 1, 0.2, 0.9, 0.35], 'It is rabbit season. Ask anyone.', 'You are despicable, all of you.', 'Mine! Mine, mine, mine!'),
	f('wile', 'Wile E', 'Wile E. Coyote, genius, with something in the post', 'curious', [0.5, 0.4, 0.9, 0.05, 0.45, 0.95, 0.7], 'Genius.', 'This time I have ordered a bigger one.', 'I am fine until I look down.'),
	f('yosemite', 'Yosemite Sam', 'Yosemite Sam, small, loud and armed', 'blunt', [0.3, 0.3, 1, 0.9, 0.1, 1, 0.15], 'I hate that rabbit.', 'Say your prayers, varmint.', 'Step over this line. Now this one.'),
	f('malinche', 'La Malinche', 'La Malinche, given away as a slave, then the voice between Cort\u00e9s and an empire', 'sly', [0.9, 0.35, 0.6, 0.75, 0.15, 1, 0.95], 'I will tell you what was said. Not what I left out.', 'I was given away once. I remember by whom.', 'You both trusted my words. That was all I needed.', 'Three languages, and I can keep silent in all of them.'),
	good(f('maddy', 'Maddy', 'Maddy, a friend: full of energy, convincing on either side', 'blunt', [0.9, 0.3, 0.8, 0.9, 0.4, 0.2, 0.9], 'I can see both sides of this. I have been on both.', 'Oh, this is going to be a good one.', 'Trust me. I mean it this time.')),
	good(f('ruben', 'Ruben', 'Ruben, a friend: calm, collected, and laying a trap', 'sly', [0.9, 0.5, 0.5, 0.45, 0.3, 0.2, 1], 'Take your time. I am in no hurry.', 'That is an interesting thing to say first.', 'I only asked to see what you would answer.')),
	good(f('simon', 'Simon', 'Simon, a friend: says it with conviction', 'plain', [0.6, 0.8, 0.95, 0.7, 0.5, 0.3, 0.8], 'I know what I know.', 'I will stand by that all day.', 'Put my name next to it.')),
	good(f('lucy', 'Lucy', 'Lucy, a friend: underestimated, once per game', 'gentle', [0.75, 0.5, 0.45, 0.5, 0.55, 0.5, 0.8], 'It is always me, is it not?', 'Go on, accuse me. I will wait.', 'You were not watching me. That is fine.')),
];
/** Those who no longer come to the table. They are kept for games put away with them still in a chair, and to be asked back. */
const AWAY = ['robespierre', 'babayaga', 'iago', 'cassandra', 'quixote', 'sancho', 'cleopatra', 'hypatia', 'falstaff', 'reynard', 'livia', 'candide', 'talleyrand', 'greta'];
/** Who may be dealt a chair. */
export const CAST: Folk[] = ALL.filter((x) => !AWAY.includes(x.id));
/** What each of them wears in the village (town/forms.ts). */
export interface Outfit { form: string; hat?: string; dye?: string; tint?: string; style?: string }
/**
 * Each as near to the one they are named for as these figures come: figure, hat, the hat's colour, their own colour, and a face
 * (brows, eyes, nose and glasses, each by its number in avatar/rigface.ts STYLE_NAMES).
 */
const DRESSED = `
aguirre plates kettle own grey 1220
joan plates none own grey 0110
machiavelli cloak none own black 4240
rasputin habit none own black 3120
ladymacbeth robe crown gold green 0210
odysseus cloak acorn bone brown 3020
socrates robe none own white 3430
boudica cloak none own orange 1210
brutus robe flowers green white 1020
holmes cloak bycocket own brown 1240
urbain habit brim own black 1020
sanjuro robe none own grey 1230
andrei habit coif own black 0010
plainview cloak brim own brown 3230
armin surcoat bascinet own white 0220
janos cloak acorn own blue 0110
alice tunic flowers bone blue 0310
mima robe flowers red pink 0310
kenichi cloak none own tan 1020
grace robe none own yellow 4310
horatio halved bycocket gold blue 0040
peter surcoat bycocket own green 1110
ruminawi plates feather red brown 1230
ripley studded none own green 0010
jeanne habit veil own white 0210
marianne robe none own red 0010
elisabet tunic none own black 4110
sookhee robe none own blue 0110
clarice cloak none own blue 0110
laura robe crown gold yellow 0310
valerie robe flowers bone white 4110
viktorie robe feather own violet 4210
popelka tunic feather green teal 0110
coraline hood none own yellow 0110
circe robe flowers gold violet 0310
elizabeth robe crown gold red 5140
samwise cloak none own green 1430
bateman halved none own grey 0210
angel studded helmet own blue 0020
hanshiro robe none own black 1230
begbie halved none own red 1220
death hood none own black 5000
herzog cloak none own brown 1030
vlad cloak feather gold red 0140
orlok cloak ears bone grey 3440
mephisto cloak horns own red 2240
duke tunic brim bone orange 0013
antonius surcoat coif own white 0020
onibaba robe horns bone white 3140
marketa cloak veil bone tan 4010
leto robe liripipe own tan 5400
faust habit acorn own brown 3030
alia hood none own blue 0210
almalexia plates crown gold yellow 0210
vivec halved halo gold blue 4220
dagoth robe horns own yellow 5400
indoril plates helmet own yellow 0020
gandalf cloak pointed own grey 3020
galadriel robe flowers gold white 4110
jessica habit veil own violet 0210
irulan robe crown gold yellow 4310
edric cloak mushroom own orange 5430
curie robe none own black 4010
katia studded acorn red grey 0110
maurice studded acorn red blue 3430
takeshi halved none own blue 0033
ryuichi cloak none own black 0021
nadja hood none own black 0310
ida habit veil bone grey 4110
jack tunic none own red 2210
sailor studded none own yellow 1220
lula tunic none own pink 4310
bobbyperu cloak none own black 4210
bronson tunic none own tan 5030
borat halved none own grey 3430
ash tunic none own blue 1220
austin halved none own blue 1102
drevil robe none own grey 4410
viago halved none own violet 4140
vladislav cloak none own red 1220
deacon cloak none own black 1240
petyr hood ears own white 5440
stu tunic none own teal 0130
beria cloak brim own black 4034
malenkov halved none own white 0130
molotov cloak brim own grey 0014
zhukov surcoat kettle own green 1220
svetlana robe none own red 0310
omar studded none own green 1020
barry hood acorn bone brown 3230
waj tunic acorn bone yellow 0430
faisal cloak acorn own teal 3130
cooper halved none own black 0010
audrey tunic none own red 2310
leland halved none own white 1120
bob studded none own blue 3130
gordon halved none own grey 4120
giant halved none own white 0020
bugs tunic ears own grey 4100
daffy cloak feather own black 2100
wile tunic ears own brown 1140
yosemite studded brim gold red 3230
malinche robe flowers red tan 0210
maddy halved feather gold yellow 0000
ruben cloak bycocket own violet 0000
simon surcoat none own blue 0000
lucy hood flowers gold green 0000
`;
export const WEAR: Record<string, Outfit> = {
	iago: { form: 'halved', hat: 'feather', dye: 'red' }, cassandra: { form: 'robe', hat: 'veil', dye: 'violet' }, quixote: { form: 'plates', hat: 'brim', dye: 'gold' }, sancho: { form: 'tunic', hat: 'acorn' }, cleopatra: { form: 'robe', hat: 'crown', dye: 'gold' }, hypatia: { form: 'robe', hat: 'flowers', dye: 'green' }, falstaff: { form: 'tunic', hat: 'chaperon', dye: 'red' }, robespierre: { form: 'halved', hat: 'sugarloaf', dye: 'blue' }, babayaga: { form: 'hood', hat: 'mushroom', dye: 'red' }, reynard: { form: 'tunic', hat: 'ears', dye: 'red' }, livia: { form: 'robe', hat: 'hennin', dye: 'violet' }, candide: { form: 'tunic', hat: 'pointed', dye: 'green' }, talleyrand: { form: 'halved', hat: 'mitre', dye: 'violet' }, greta: { form: 'studded', hat: 'kettle' },
	...Object.fromEntries(DRESSED.trim().split('\n').map((l) => { const [id, form, hat, dye, tint, [b, e, n, g]] = l.split(' '); return [id, { form, ...(hat === 'none' ? {} : { hat }), dye, tint, style: `${b}${e}${n}00${g}` }]; }))
};
/** Looks somebody has given them by hand (ui/botlooks.ts), over their own. */
export const restyled = new Map<string, Outfit>();
export const wearOf = (id: string): Outfit => restyled.get(id) ?? WEAR[id];
export const folkOf = (id: string) => ALL.find((x) => x.id === id);

export type Level = 'novice' | 'regular' | 'veteran';
export const LEVELS: Record<Level, { name: string; about: string; logic: number; noise: number; recall: number; craft: number }> = {
	novice: { name: 'Novices', about: 'They forget things, vote on a whim, and lie badly.', logic: 0.35, noise: 0.28, recall: 0.6, craft: 0.25 },
	regular: { name: 'Regulars', about: 'They compare notes, catch double claims, and bluff with a story.', logic: 0.46, noise: 0.14, recall: 0.88, craft: 0.7 },
	veteran: { name: 'Veterans', about: 'They remember everything, lay traps, and lie so that it all fits.', logic: 0.62, noise: 0.05, recall: 1, craft: 1 }
};

/**
 * How hard somebody is to play against, 1 to 10: a good head first, then a straight face, then nerve, and it helps to
 * believe nobody. How well they play goes by it (`levelOf`), so a table can be made easy or hard by who sits at it.
 */
export const difficulty = (f: Folk): number => Math.max(1, Math.min(10, Math.round((f.level ? 1.5 : 0) + 10 * (0.45 * f.wits + 0.3 * f.guile + 0.1 * f.bold + 0.15 * (1 - f.trusting)))));
export type Tier = 'easy' | 'middling' | 'hard';
export const TIERS: Record<Tier, { name: string; about: string }> = {
	easy: { name: 'Easy', about: 'Trusting, forgetful, or poor liars.' },
	middling: { name: 'Middling', about: 'They compare notes, and bluff with a story.' },
	hard: { name: 'Hard', about: 'They remember everything, lay traps, and lie so that it all fits.' }
};
export const tierOf = (f: Folk): Tier => { const d = difficulty(f); return d <= 5 ? 'easy' : d <= 7 ? 'middling' : 'hard'; };
export const levelOf = (f: Folk): Level => f.level ?? ({ easy: 'novice', middling: 'regular', hard: 'veteran' } as const)[tierOf(f)];
/** What a table is made of. */
export type Mix = 'easy' | 'mixed' | 'hard';
export const MIXES: Record<Mix, { name: string; about: string }> = {
	easy: { name: 'Easy', about: 'Mostly trusting souls who forget things and lie badly.' },
	mixed: { name: 'Mixed', about: 'All sorts, as at a real table.' },
	hard: { name: 'Hard', about: 'Mostly clever, sly and hard to read.' }
};
/** Who comes: those already asked (`keep`), then others by what the table is to be, from the number `r` gives. Never somebody of a name in `not`. */
export function company(count: number, mix: Mix, r: () => number, keep: string[] = [], not: string[] = []): string[] {
	const names = new Set(not.map((n) => n.trim().toLowerCase())), out = keep.slice(0, count), left = CAST.filter((c) => !out.includes(c.id) && !names.has(c.name.toLowerCase()));
	const suits: Record<Mix, Record<Tier, number>> = { easy: { easy: 1, middling: 0.12, hard: 0 }, mixed: { easy: 1, middling: 1, hard: 1 }, hard: { easy: 0, middling: 0.12, hard: 1 } };
	while (out.length < count && left.length) {
		const w = left.map((c) => suits[mix][tierOf(c)] + 1e-6), sum = w.reduce((a, b) => a + b, 0);
		let at = r() * sum, k = 0;
		while (k < left.length - 1 && (at -= w[k]) > 0) k++;
		out.push(left.splice(k, 1)[0].id);
	}
	return out;
}
