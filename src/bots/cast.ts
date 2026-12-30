/**
 * cast.ts - who sits at the practice table: people of history, legend, books, films and games, each with a character of their
 * own. What they are like decides how they play whatever they are dealt: how well and how gladly they lie, whether they
 * keep faith, how soon they speak up, whom they believe, what they do with a grudge.
 *
 * Nearly all are dead or made up; those who are not (Herzog, Takeshi and four friends) are here with affection. The portraits are broad
 * and playful, not history; how they say things is written for this table (manner.ts), and none of it by the living.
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
}
const f = (id: string, name: string, who: string, tongue: Tongue, [guile, loyal, bold, chatty, trusting, grudge, wits]: number[]): Folk =>
	({ id, name, who, tongue, guile, loyal, bold, chatty, trusting, grudge, wits });

/** Real friends of the table, who know the game. (They are named by a first name and nothing else.) */
const good = (x: Folk): Folk => ({ ...x, level: 'veteran' });

/** Everyone there has ever been a character written for. */
const ALL: Folk[] = [
	//                                                                          guile loyal bold chatty trust grudge wits
	f('aguirre', 'Aguirre', 'Lope de Aguirre, conquistador, traitor to everyone', 'dark', [1, 0, 0.95, 0.8, 0.05, 1, 0.75]),
	f('joan', 'Joan of Arc', 'Joan of Arc, who heard voices and told the truth', 'plain', [0.1, 1, 0.95, 0.7, 0.7, 0.3, 0.6]),
	f('iago', 'Iago', 'Iago, the honest friend of Othello', 'sly', [1, 0.15, 0.5, 0.9, 0.1, 0.8, 0.9]),
	f('cassandra', 'Cassandra', 'Cassandra of Troy, always right, never believed', 'dark', [0.1, 0.8, 0.7, 0.9, 0.3, 0.4, 0.95]),
	f('machiavelli', 'Machiavelli', 'Niccolo Machiavelli, who wrote the book on it', 'sly', [0.85, 0.45, 0.5, 0.5, 0.2, 0.4, 1]),
	f('quixote', 'Don Quixote', 'Don Quixote of La Mancha, knight of his own making', 'grand', [0.1, 1, 1, 0.9, 0.95, 0.2, 0.2]),
	f('sancho', 'Sancho Panza', 'Sancho Panza, who only came for the island', 'homely', [0.3, 0.9, 0.2, 0.7, 0.7, 0.2, 0.55]),
	f('cleopatra', 'Cleopatra', 'Cleopatra, last queen of Egypt', 'grand', [0.8, 0.55, 0.7, 0.6, 0.3, 0.7, 0.85]),
	f('rasputin', 'Rasputin', 'Grigori Rasputin, very hard to be rid of', 'dark', [0.8, 0.4, 0.6, 0.6, 0.3, 0.6, 0.6]),
	f('hypatia', 'Hypatia', 'Hypatia of Alexandria, mathematician', 'plain', [0.2, 0.8, 0.45, 0.5, 0.5, 0.1, 1]),
	f('falstaff', 'Falstaff', 'Sir John Falstaff, brave when nothing is happening', 'homely', [0.7, 0.4, 0.3, 1, 0.6, 0.2, 0.4]),
	f('ladymacbeth', 'Lady Macbeth', 'Lady Macbeth, who had the plan and the nerve', 'dark', [0.9, 0.85, 0.75, 0.5, 0.15, 0.6, 0.85]),
	f('odysseus', 'Odysseus', 'Odysseus, ten years late with an excuse for each', 'sly', [0.95, 0.7, 0.6, 0.7, 0.3, 0.5, 0.9]),
	f('robespierre', 'Robespierre', 'Maximilien Robespierre, who had a list', 'blunt', [0.4, 0.6, 1, 0.7, 0.05, 0.8, 0.6]),
	f('socrates', 'Socrates', 'Socrates, who only had questions', 'plain', [0.15, 0.8, 0.4, 1, 0.5, 0, 0.9]),
	f('boudica', 'Boudica', 'Boudica, queen of the Iceni', 'blunt', [0.2, 0.95, 1, 0.5, 0.4, 1, 0.5]),
	f('brutus', 'Brutus', 'Marcus Brutus, an honourable man', 'grand', [0.6, 0.2, 0.6, 0.5, 0.5, 0.4, 0.65]),
	f('babayaga', 'Baba Yaga', 'Baba Yaga of the hut on hen\u2019s legs', 'homely', [0.65, 0.4, 0.5, 0.5, 0.2, 0.6, 0.7]),
	f('reynard', 'Reynard', 'Reynard the Fox, in court again', 'sly', [1, 0.3, 0.6, 0.8, 0.2, 0.3, 0.8]),
	f('livia', 'Livia', 'Livia Drusilla, wife of Augustus. Do try the figs', 'sly', [0.9, 0.7, 0.3, 0.35, 0.15, 0.7, 0.95]),
	f('holmes', 'Holmes', 'Sherlock Holmes of Baker Street', 'plain', [0.35, 0.8, 0.6, 0.6, 0.3, 0.1, 1]),
	f('candide', 'Candide', 'Candide, sure it is all for the best', 'homely', [0, 0.9, 0.4, 0.7, 1, 0, 0.15]),
	f('talleyrand', 'Talleyrand', 'Talleyrand, who served every government in turn', 'grand', [0.9, 0.1, 0.25, 0.5, 0.3, 0.1, 0.95]),
	f('greta', 'Mad Greta', 'Dull Gret, who marched on Hell with a frying pan', 'blunt', [0.15, 0.7, 1, 0.8, 0.4, 0.9, 0.3]),
	f('urbain', 'Urbain', 'Urbain Grandier, priest of Loudun: a sinner, never a liar', 'grand', [0.15, 0.8, 0.85, 0.8, 0.5, 0.3, 0.7]),
	f('sanjuro', 'Sanj\u016br\u014d', 'Sanj\u016br\u014d, the ronin who is better than his manners', 'blunt', [0.6, 0.9, 0.8, 0.3, 0.35, 0.2, 0.9]),
	f('andrei', 'Andrei', 'Andrei Rublev, painter of icons, who took a vow of silence', 'gentle', [0.05, 0.85, 0.15, 0.1, 0.6, 0.05, 0.65]),
	f('plainview', 'Plainview', 'Daniel Plainview, oil man, with no wish to share', 'dark', [0.85, 0.1, 0.95, 0.6, 0.05, 0.9, 0.8]),
	f('armin', 'Armin', 'Armin, knight of the Order, who will not see a vow broken', 'grand', [0.1, 1, 0.75, 0.4, 0.4, 0.6, 0.5]),
	f('janos', 'J\u00e1nos', 'J\u00e1nos Valuska, who can show you an eclipse with three drunkards', 'curious', [0.05, 0.9, 0.35, 0.7, 0.95, 0, 0.4]),
	f('alice', 'Alice', 'Alice, who went down the hole to see', 'curious', [0.1, 0.7, 0.65, 0.85, 0.8, 0.15, 0.55]),
	f('mima', 'Mima', 'Mima Kirigoe, singer turned actress, not always sure which', 'gentle', [0.35, 0.8, 0.6, 0.6, 0.75, 0.1, 0.55]),
	f('kenichi', 'Kenichi', 'Kenichi Takabe, detective, with the case getting under his skin', 'plain', [0.3, 0.75, 0.75, 0.45, 0.25, 0.5, 0.95]),
	f('grace', 'Grace', 'Nikki Grace, actress, lost somewhere inside the film', 'gentle', [0.15, 0.75, 0.25, 0.4, 0.8, 0.05, 0.35]),
	f('horatio', 'Horatio', 'Horatio Nelson, admiral, who put the telescope to the blind eye', 'grand', [0.4, 0.85, 1, 0.6, 0.6, 0.3, 0.8]),
	f('peter', 'Peter', 'Peter the Great, tsar, whose drinking club had its own mock pope', 'blunt', [0.5, 0.45, 0.95, 0.95, 0.5, 0.7, 0.7]),
	f('ruminawi', 'Rumi\u00f1awi', 'Rumi\u00f1awi, Inca general, said to have made a drum of a former friend', 'dark', [0.7, 0.6, 0.95, 0.35, 0.1, 1, 0.7]),
	f('ripley', 'Ripley', 'Ellen Ripley, the only one aboard who read the rules', 'plain', [0.3, 0.85, 0.8, 0.5, 0.25, 0.4, 0.9]),
	f('jeanne', 'Sister Jeanne', 'Sister Jeanne of Loudun, who accuses Urbain of everything', 'dark', [0.9, 0.25, 0.7, 0.85, 0.2, 0.95, 0.65]),
	f('marianne', 'Marianne', 'Marianne, a painter told to watch in secret', 'gentle', [0.6, 0.85, 0.45, 0.3, 0.55, 0.1, 0.85]),
	f('elisabet', 'Elisabet', 'Elisabet Vogler, an actress who stopped speaking', 'gentle', [0.65, 0.3, 0.15, 0.05, 0.3, 0.3, 0.8]),
	f('sookhee', 'Sook-hee', 'Sook-hee, a pickpocket posing as a maid', 'sly', [0.85, 0.55, 0.7, 0.65, 0.45, 0.4, 0.75]),
	f('clarice', 'Clarice', 'Clarice Starling, trainee, with the right question', 'plain', [0.3, 0.9, 0.7, 0.55, 0.4, 0.15, 0.95]),
	f('laura', 'Laura', 'Laura Palmer, whom nobody really knew', 'dark', [0.8, 0.55, 0.6, 0.6, 0.3, 0.4, 0.7]),
	f('valerie', 'Valerie', 'Valerie, in a week of wonders, not sure who is a vampire', 'curious', [0.15, 0.7, 0.5, 0.55, 0.85, 0.05, 0.5]),
	f('viktorie', 'Viktorie', 'Viktorie, who puts something in a sister\u2019s drink', 'sly', [0.95, 0.05, 0.55, 0.55, 0.15, 0.95, 0.75]),
	f('popelka', 'Popelka', 'Popelka, a Cinderella who outrides the prince', 'curious', [0.5, 0.85, 0.7, 0.5, 0.65, 0.1, 0.8]),
	f('coraline', 'Coraline', 'Coraline, who has met the other mother', 'curious', [0.2, 0.8, 0.8, 0.75, 0.25, 0.2, 0.85]),
	f('circe', 'Circe', 'Circe, the witch who turned the crew of Odysseus into pigs', 'sly', [0.85, 0.3, 0.55, 0.6, 0.2, 0.6, 0.85]),
	f('elizabeth', 'Elizabeth', 'Elizabeth I of England, who kept every suitor waiting', 'grand', [0.75, 0.75, 0.7, 0.6, 0.15, 0.6, 0.95]),
	f('samwise', 'Samwise', 'Samwise, who will carry you if it comes to it', 'homely', [0.1, 1, 0.6, 0.6, 0.65, 0.4, 0.5]),
	f('bateman', 'Bateman', 'Patrick Bateman, very proud of a business card', 'grand', [0.9, 0.05, 0.6, 0.7, 0.1, 0.8, 0.75]),
	f('angel', 'Sgt Angel', 'Nicholas Angel, who does not believe in accidents', 'plain', [0.05, 0.95, 0.9, 0.65, 0.25, 0.25, 0.95]),
	f('hanshiro', 'Hanshiro', 'Tsugumo Hanshiro, who has a story to tell first', 'grand', [0.5, 1, 0.7, 0.5, 0.2, 0.85, 0.95]),
	f('death', 'D\u00f6d', 'Death, who plays chess and does not lose', 'dark', [0.25, 0.5, 0.4, 0.3, 0.45, 0, 1]),
	f('herzog', 'Herzog', 'Werner Herzog, film-maker, for whom the facts are only a beginning', 'dark', [0.85, 0.65, 0.9, 0.8, 0.3, 0.15, 0.9]),
	f('vlad', 'Vlad', 'Vlad the Impaler, strict about manners', 'dark', [0.55, 0.45, 0.95, 0.35, 0.1, 1, 0.75]),
	f('orlok', 'Orlok', 'Count Orlok, new to the neighbourhood', 'dark', [0.75, 0.2, 0.55, 0.15, 0.2, 0.5, 0.7]),
	f('mephisto', 'Mephisto', 'Mephisto, with something for you to sign', 'sly', [0.95, 0.1, 0.65, 0.8, 0.2, 0.2, 0.95]),
	f('duke', 'Raoul Duke', 'Raoul Duke, not well', 'curious', [0.6, 0.55, 0.8, 0.95, 0.05, 0.4, 0.45]),
	f('antonius', 'Antonius', 'Antonius Block, the knight playing Death at chess', 'grand', [0.2, 0.9, 0.6, 0.5, 0.45, 0.1, 0.85]),
	f('onibaba', 'Baba', 'The old woman of Onibaba, who sells the armour of lost samurai', 'sly', [0.8, 0.2, 0.75, 0.5, 0.1, 0.9, 0.7]),
	f('marketa', 'Markéta', 'Markéta Lazarová, promised to a convent, carried off by a clan', 'gentle', [0.1, 0.85, 0.3, 0.2, 0.65, 0.35, 0.6]),
	f('leto', 'Leto', 'Leto II, God Emperor of Dune, three and a half thousand years old and mostly worm', 'grand', [0.7, 0.65, 0.85, 0.8, 0.15, 0.2, 1]),
	f('faust', 'Faust', 'Doctor Faust, who read everything and then signed something', 'curious', [0.6, 0.3, 0.75, 0.75, 0.4, 0.3, 0.85]),
	f('alia', 'Alia', 'Alia of Dune, born knowing everything her ancestors knew', 'dark', [0.75, 0.5, 0.95, 0.55, 0.15, 0.8, 0.95]),
	f('almalexia', 'Almalexia', 'Almalexia of Morrowind, living goddess, merciful until she is not', 'grand', [0.9, 0.15, 0.7, 0.6, 0.15, 0.9, 0.75]),
	f('vivec', 'Vivec', 'Vivec of Morrowind, poet, god and possibly a murderer, who wrote it all down', 'sly', [0.85, 0.4, 0.75, 0.95, 0.35, 0.2, 0.95]),
	f('dagoth', 'Dagoth', 'Dagoth Ur of Morrowind, asleep under a volcano and still very polite', 'grand', [0.65, 0.3, 0.9, 0.85, 0.4, 0.95, 0.75]),
	f('indoril', 'Indoril', 'Indoril Nerevar of Morrowind, betrayed by friends and born again to ask about it', 'plain', [0.15, 0.95, 0.85, 0.4, 0.75, 0.45, 0.7]),
	f('gandalf', 'Gandalf', 'Gandalf of The Lord of the Rings, who knows more than he is telling you', 'grand', [0.45, 0.95, 0.75, 0.7, 0.55, 0.1, 0.95]),
	f('galadriel', 'Galadriel', 'Galadriel of The Lord of the Rings, who has already seen how this might end', 'gentle', [0.3, 0.9, 0.5, 0.3, 0.4, 0.15, 1]),
	f('jessica', 'Jessica', 'Lady Jessica of Dune, trained to hear a lie in one breath', 'sly', [0.7, 0.85, 0.65, 0.4, 0.2, 0.3, 0.95]),
	f('irulan', 'Irulan', 'Princess Irulan of Dune, who writes the history of whatever just happened', 'plain', [0.55, 0.5, 0.25, 0.65, 0.4, 0.45, 0.8]),
	f('edric', 'Edric', 'Edric of Dune Messiah, a Guild steersman who plots from inside a tank', 'curious', [0.8, 0.2, 0.3, 0.7, 0.2, 0.3, 0.75]),
	f('curie', 'Marie Curie', 'Marie Curie, twice a Nobel winner, whose notebooks still glow', 'plain', [0.1, 0.85, 0.7, 0.35, 0.45, 0.15, 1]),
	f('katia', 'Katia', 'Katia Krafft, volcano scientist, always a few steps too close', 'curious', [0.15, 0.95, 0.9, 0.6, 0.6, 0.1, 0.9]),
	f('maurice', 'Maurice', 'Maurice Krafft, who wanted to canoe down a river of lava', 'homely', [0.25, 0.95, 1, 0.9, 0.7, 0.05, 0.7]),
	f('takeshi', 'Takeshi', 'Takeshi Kitano, film-maker and comedian, very still until he is not', 'blunt', [0.6, 0.7, 0.85, 0.25, 0.25, 0.5, 0.85]),
	f('ryuichi', 'Ryuichi', 'Ryuichi Sakamoto, composer, listening to the rain with a bucket on his head', 'gentle', [0.15, 0.85, 0.4, 0.3, 0.6, 0.1, 0.9]),
	f('nadja', 'Nadja', 'Nadja of Nadja, a vampire in New York with a famous father and a cape', 'dark', [0.8, 0.45, 0.65, 0.6, 0.25, 0.55, 0.75]),
	f('ida', 'Ida', 'Ida of Ida, a novice nun sent to meet her family before her vows', 'gentle', [0.1, 0.85, 0.4, 0.15, 0.55, 0.05, 0.7]),
	f('jack', 'Jack', 'Jack Torrance of The Shining, caretaker, getting plenty of writing done', 'dark', [0.65, 0.05, 0.85, 0.7, 0.1, 0.95, 0.55]),
	f('sailor', 'Sailor', 'Sailor Ripley of Wild at Heart, in a snakeskin jacket that means a great deal', 'blunt', [0.3, 0.95, 0.95, 0.7, 0.5, 0.5, 0.35]),
	f('lula', 'Lula', 'Lula Fortune of Wild at Heart, driving west with the radio up', 'curious', [0.2, 0.95, 0.8, 0.9, 0.65, 0.4, 0.5]),
	f('bobbyperu', 'Bobby Peru', 'Bobby Peru of Wild at Heart, all gums and bad ideas', 'sly', [0.9, 0.05, 0.9, 0.7, 0.1, 0.55, 0.6]),
	f('bronson', 'Bronson', 'Bronson of Bronson, who sees a prison as a stage', 'blunt', [0.2, 0.35, 1, 0.85, 0.2, 0.7, 0.35]),
	f('borat', 'Borat', 'Borat of Borat, a reporter sent abroad to learn, with mixed results', 'homely', [0.25, 0.65, 0.9, 1, 0.85, 0.3, 0.2]),
	f('ash', 'Ash', 'Ash Williams of Evil Dead, shop assistant with a chainsaw for a hand', 'blunt', [0.55, 0.7, 0.95, 0.8, 0.3, 0.55, 0.3]),
	f('austin', 'Austin', 'Austin Powers, a secret agent thawed out thirty years late', 'curious', [0.35, 0.85, 0.85, 0.95, 0.75, 0.1, 0.5]),
	f('drevil', 'Dr Evil', 'Dr Evil of Austin Powers, who demands a ransom and gets the sum wrong', 'grand', [0.85, 0.15, 0.7, 0.85, 0.2, 0.85, 0.6]),
	f('begbie', 'Begbie', 'Begbie of Trainspotting, who needs no reason', 'blunt', [0.4, 0.25, 1, 0.9, 0.05, 1, 0.25]),
	f('viago', 'Viago', 'Viago of What We Do in the Shadows, a tidy vampire with a chore wheel', 'homely', [0.3, 0.9, 0.45, 0.8, 0.8, 0.2, 0.45]),
	f('vladislav', 'Vladislav', 'Vladislav of What We Do in the Shadows, who used to be better at this', 'grand', [0.75, 0.5, 0.75, 0.7, 0.3, 0.85, 0.4]),
	f('deacon', 'Deacon', 'Deacon of What We Do in the Shadows, the young rebel at 183', 'dark', [0.7, 0.35, 0.85, 0.7, 0.25, 0.65, 0.4]),
	f('petyr', 'Petyr', 'Petyr of What We Do in the Shadows, eight thousand years old, lives in the basement', 'dark', [0.5, 0.5, 0.5, 0.05, 0.2, 0.45, 0.7]),
	f('stu', 'Stu', 'Stu of What We Do in the Shadows, who works with computers and is liked by all', 'plain', [0.05, 0.9, 0.15, 0.15, 0.8, 0, 0.7]),
	f('beria', 'Beria', 'Beria of The Death of Stalin, who has a file on each of you', 'dark', [1, 0, 0.8, 0.7, 0.05, 0.85, 0.9]),
	f('malenkov', 'Malenkov', 'Malenkov of The Death of Stalin, in charge, if somebody will say so', 'grand', [0.4, 0.3, 0.2, 0.6, 0.6, 0.3, 0.2]),
	f('molotov', 'Molotov', 'Molotov of The Death of Stalin, loyal to the end and some way past it', 'plain', [0.5, 1, 0.35, 0.6, 0.4, 0.2, 0.5]),
	f('zhukov', 'Zhukov', 'Marshal Zhukov of The Death of Stalin, more medals than coat', 'blunt', [0.35, 0.75, 1, 0.8, 0.3, 0.6, 0.75]),
	f('svetlana', 'Svetlana', 'Svetlana of The Death of Stalin, whom everyone suddenly wants to protect', 'plain', [0.25, 0.65, 0.6, 0.65, 0.2, 0.5, 0.7]),
	f('omar', 'Omar', 'Omar of Four Lions, the clever one, which is not saying much', 'plain', [0.65, 0.65, 0.7, 0.7, 0.45, 0.3, 0.6]),
	f('barry', 'Barry', 'Barry of Four Lions, angriest when he is wrong', 'blunt', [0.6, 0.25, 1, 0.9, 0.05, 0.85, 0.15]),
	f('waj', 'Waj', 'Waj of Four Lions, who would like to be told what his heart says', 'homely', [0.15, 0.9, 0.6, 0.65, 0.95, 0.1, 0.05]),
	f('faisal', 'Faisal', 'Faisal of Four Lions, who has been training a crow', 'curious', [0.2, 0.8, 0.3, 0.35, 0.8, 0.05, 0.15]),
	f('cooper', 'Cooper', 'Agent Cooper of Twin Peaks, who had a dream about this', 'curious', [0.3, 0.95, 0.75, 0.75, 0.7, 0.05, 0.95]),
	f('audrey', 'Audrey', 'Audrey Horne of Twin Peaks, listening behind the wall', 'sly', [0.7, 0.7, 0.8, 0.65, 0.5, 0.4, 0.75]),
	f('leland', 'Leland', 'Leland Palmer of Twin Peaks, who will not stop dancing', 'dark', [0.8, 0.2, 0.6, 0.8, 0.4, 0.3, 0.5]),
	f('bob', 'Bob', 'BOB of Twin Peaks, at the foot of the bed', 'dark', [0.9, 0, 1, 0.35, 0.05, 0.8, 0.6]),
	f('gordon', 'Gordon Cole', 'Gordon Cole of Twin Peaks, who is a little deaf', 'blunt', [0.15, 0.85, 0.75, 0.9, 0.65, 0.05, 0.8]),
	f('giant', 'The Fireman', 'The Fireman of Twin Peaks, who will tell you three things', 'gentle', [0, 0.8, 0.3, 0.15, 0.6, 0, 1]),
	f('bugs', 'Bugs', 'Bugs Bunny, who is never the one in the pot', 'sly', [0.9, 0.65, 0.85, 0.9, 0.3, 0.3, 0.95]),
	f('daffy', 'Daffy', 'Daffy Duck, robbed of every award there is', 'grand', [0.75, 0.1, 0.95, 1, 0.2, 0.9, 0.35]),
	f('wile', 'Wile E', 'Wile E. Coyote, genius, with something in the post', 'curious', [0.5, 0.4, 0.9, 0.05, 0.45, 0.95, 0.7]),
	f('yosemite', 'Yosemite Sam', 'Yosemite Sam, small, loud and armed', 'blunt', [0.3, 0.3, 1, 0.9, 0.1, 1, 0.15]),
	f('malinche', 'La Malinche', 'La Malinche, given away as a slave, then the voice between Cort\u00e9s and an empire', 'sly', [0.9, 0.35, 0.6, 0.75, 0.15, 1, 0.95]),
	good(f('maddy', 'Maddy', 'Maddy, a friend: full of energy, convincing on either side', 'blunt', [0.9, 0.3, 0.8, 0.9, 0.4, 0.2, 0.9])),
	good(f('ruben', 'Ruben', 'Ruben, a friend: calm, collected, and laying a trap', 'sly', [0.9, 0.5, 0.5, 0.45, 0.3, 0.2, 1])),
	good(f('simon', 'Simon', 'Simon, a friend: says it with conviction', 'plain', [0.6, 0.8, 0.95, 0.7, 0.5, 0.3, 0.8])),
	good(f('lucy', 'Lucy', 'Lucy, a friend: underestimated, once per game', 'gentle', [0.75, 0.5, 0.45, 0.5, 0.55, 0.5, 0.8])),
];
/** Those who no longer come to the table. They are kept for games put away with them still in a chair, and to be asked back. */
const AWAY = ['robespierre', 'babayaga', 'iago', 'cassandra', 'quixote', 'sancho', 'cleopatra', 'hypatia', 'falstaff', 'reynard', 'livia', 'candide', 'talleyrand', 'greta',
	'mima', 'kenichi', 'grace', 'viktorie', 'svetlana', 'marianne', 'sookhee'];
/** Who may be dealt a chair. */
export const CAST: Folk[] = ALL.filter((x) => !AWAY.includes(x.id));
/** What each of them wears in the village (town/forms.ts). */
export interface Outfit { form: string; hat?: string; dye?: string; tint?: string; /** The second colour of their clothes. */ tint2?: string; style?: string }
/**
 * Each as near to the one they are named for as these figures come: figure, hat, the hat's colour, their own colour, the second colour of their clothes, and a face
 * (brows, eyes, nose and glasses, each by its number in avatar/rigface.ts STYLE_NAMES).
 */
const DRESSED = `aguirre plates kettle own grey brown 1220
joan plates none own grey blue 0110
machiavelli cloak none own black red 4240
rasputin habit none own black brown 3120
ladymacbeth robe crown gold green red 0210
odysseus cloak acorn bone brown red 3020
socrates robe none own white tan 3430
boudica cloak none own orange green 1210
brutus robe flowers green white red 1020
holmes cloak bycocket own brown tan 1240
urbain habit brim own black white 1020
sanjuro robe none own grey black 1230
andrei habit coif own black brown 0010
plainview cloak brim own brown black 3230
armin surcoat bascinet own white blue 0220
janos cloak acorn own blue black 0110
alice tunic flowers bone blue white 0310
mima robe flowers red pink white 0310
kenichi cloak none own tan grey 1020
grace robe none own yellow white 4310
horatio halved bycocket gold blue black 0040
peter surcoat bycocket own green red 1110
ruminawi plates feather red brown yellow 1230
ripley studded none own green tan 0010
jeanne habit veil own white black 0210
marianne robe none own red green 0010
elisabet tunic none own black white 4110
sookhee robe none own blue white 0110
clarice cloak none own blue grey 0110
laura robe crown gold yellow black 0310
valerie robe flowers bone white pink 4110
viktorie robe feather own violet black 4210
popelka tunic feather green teal brown 0110
coraline hood none own yellow blue 0110
circe robe flowers gold violet pink 0310
elizabeth robe crown gold red yellow 5140
samwise cloak none own green brown 1430
bateman halved none own grey white 0210
angel studded helmet own blue black 0020
hanshiro robe none own black red 1230
begbie halved none own red blue 1220
death hood none own black white 5000
herzog cloak none own brown grey 1030
vlad cloak feather gold red black 0140
orlok cloak ears bone grey black 3440
mephisto cloak horns own red black 2240
duke tunic brim bone orange white 0013
antonius surcoat coif own white red 0020
onibaba robe horns bone white grey 3140
marketa cloak veil bone tan white 4010
leto robe liripipe own tan green 5400
faust habit acorn own brown orange 3030
alia hood none own blue orange 0210
almalexia plates crown gold yellow blue 0210
vivec halved halo gold blue yellow 4220
dagoth robe horns own yellow red 5400
indoril plates helmet own yellow violet 0020
gandalf cloak pointed own grey white 3020
galadriel robe flowers gold white yellow 4110
jessica habit veil own violet black 0210
irulan robe crown gold yellow white 4310
edric cloak mushroom own orange grey 5430
curie robe none own black grey 4010
katia studded acorn red grey blue 0110
maurice studded acorn red blue orange 3430
takeshi halved none own blue white 0033
ryuichi cloak none own black white 0021
nadja hood none own black red 0310
ida habit veil bone grey white 4110
jack tunic none own red black 2210
sailor studded none own yellow black 1220
lula tunic none own pink black 4310
bobbyperu cloak none own black tan 4210
bronson tunic none own tan black 5030
borat halved none own grey brown 3430
ash tunic none own blue yellow 1220
austin halved none own blue red 1102
drevil robe none own grey white 4410
viago halved none own violet white 4140
vladislav cloak none own red black 1220
deacon cloak none own black red 1240
petyr hood ears own white black 5440
stu tunic none own teal grey 0130
beria cloak brim own black grey 4034
malenkov halved none own white yellow 0130
molotov cloak brim own grey black 0014
zhukov surcoat kettle own green red 1220
svetlana robe none own red white 0310
omar studded none own green white 1020
barry hood acorn bone brown black 3230
waj tunic acorn bone yellow green 0430
faisal cloak acorn own teal white 3130
cooper halved none own black white 0010
audrey tunic none own red black 2310
leland halved none own white black 1120
bob studded none own blue grey 3130
gordon halved none own grey blue 4120
giant halved none own white red 0020
bugs tunic ears own grey white 4100
daffy cloak feather own black orange 2100
wile tunic ears own brown tan 1140
yosemite studded brim gold red blue 3230
malinche robe flowers red tan teal 0210
maddy halved feather gold yellow red 0000
ruben cloak bycocket own violet teal 0000
simon surcoat none own blue orange 0000
lucy hood flowers gold green yellow 0000
`;
export const WEAR: Record<string, Outfit> = {
	iago: { form: 'halved', hat: 'feather', dye: 'red' }, cassandra: { form: 'robe', hat: 'veil', dye: 'violet' }, quixote: { form: 'plates', hat: 'brim', dye: 'gold' }, sancho: { form: 'tunic', hat: 'acorn' }, cleopatra: { form: 'robe', hat: 'crown', dye: 'gold' }, hypatia: { form: 'robe', hat: 'flowers', dye: 'green' }, falstaff: { form: 'tunic', hat: 'chaperon', dye: 'red' }, robespierre: { form: 'halved', hat: 'sugarloaf', dye: 'blue' }, babayaga: { form: 'hood', hat: 'mushroom', dye: 'red' }, reynard: { form: 'tunic', hat: 'ears', dye: 'red' }, livia: { form: 'robe', hat: 'hennin', dye: 'violet' }, candide: { form: 'tunic', hat: 'pointed', dye: 'green' }, talleyrand: { form: 'halved', hat: 'mitre', dye: 'violet' }, greta: { form: 'studded', hat: 'kettle' },
	...Object.fromEntries(DRESSED.trim().split('\n').map((l) => { const [id, form, hat, dye, tint, tint2, [b, e, n, g]] = l.split(' '); return [id, { form, ...(hat === 'none' ? {} : { hat }), dye, tint, tint2, style: `${b}${e}${n}00${g}` }]; }))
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
