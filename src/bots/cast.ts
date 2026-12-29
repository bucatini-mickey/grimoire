/**
 * cast.ts - who sits at the practice table: people of history, legend and old books, each with a character of their
 * own. What they are like decides how they play whatever they are dealt: how well and how gladly they lie, whether they
 * keep faith, how soon they speak up, whom they believe, what they do with a grudge.
 *
 * Everyone here is long dead or out of an old book. The portraits are broad and playful, not history.
 */
export type Tongue = 'plain' | 'grand' | 'sly' | 'blunt' | 'homely' | 'dark';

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
	/** Things only they would say, dropped in now and then. */
	own: string[];
}
const f = (id: string, name: string, who: string, tongue: Tongue, [guile, loyal, bold, chatty, trusting, grudge, wits]: number[], ...own: string[]): Folk =>
	({ id, name, who, tongue, guile, loyal, bold, chatty, trusting, grudge, wits, own });

export const CAST: Folk[] = [
	//                                                                          guile loyal bold chatty trust grudge wits
	f('aguirre', 'Aguirre', 'Lope de Aguirre, conquistador, traitor to everyone', 'dark', [1, 0, 0.95, 0.8, 0.05, 1, 0.75], 'I am the wrath of God.', 'I have rebelled before. I may again.', 'Every crown is on the wrong head.'),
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
	f('greta', 'Mad Greta', 'Dull Gret, who marched on Hell with a frying pan', 'blunt', [0.15, 0.7, 1, 0.8, 0.4, 0.9, 0.3], 'I have been to Hell. The pans are better here.', 'Out of my way.')
];
/** What each of them wears in the village (town/forms.ts). */
export const WEAR: Record<string, { form: string; hat?: string; dye?: string }> = {
	aguirre: { form: 'plates', hat: 'kettle', dye: 'gold' }, joan: { form: 'plates', hat: 'sallet', dye: 'bone' }, iago: { form: 'halved', hat: 'feather', dye: 'red' }, cassandra: { form: 'robe', hat: 'veil', dye: 'violet' },
	machiavelli: { form: 'cloak', hat: 'coif', dye: 'red' }, quixote: { form: 'plates', hat: 'brim', dye: 'gold' }, sancho: { form: 'tunic', hat: 'acorn' }, cleopatra: { form: 'robe', hat: 'crown', dye: 'gold' },
	rasputin: { form: 'habit' }, hypatia: { form: 'robe', hat: 'flowers', dye: 'green' }, falstaff: { form: 'tunic', hat: 'chaperon', dye: 'red' }, ladymacbeth: { form: 'robe', hat: 'escoffion', dye: 'red' },
	odysseus: { form: 'cloak', hat: 'pilgrim' }, robespierre: { form: 'halved', hat: 'sugarloaf', dye: 'blue' }, socrates: { form: 'robe' }, boudica: { form: 'surcoat', hat: 'horns', dye: 'gold' },
	brutus: { form: 'studded', hat: 'flowers', dye: 'gold' }, babayaga: { form: 'hood', hat: 'mushroom', dye: 'red' }, reynard: { form: 'tunic', hat: 'ears', dye: 'red' }, livia: { form: 'robe', hat: 'hennin', dye: 'violet' },
	holmes: { form: 'cloak', hat: 'bycocket' }, candide: { form: 'tunic', hat: 'pointed', dye: 'green' }, talleyrand: { form: 'halved', hat: 'mitre', dye: 'violet' }, greta: { form: 'studded', hat: 'kettle' }
};
export const folkOf = (id: string) => CAST.find((x) => x.id === id);

export type Level = 'novice' | 'regular' | 'veteran';
export const LEVELS: Record<Level, { name: string; about: string; logic: number; noise: number; recall: number; craft: number }> = {
	novice: { name: 'Novices', about: 'They forget things, vote on a whim, and lie badly.', logic: 0.35, noise: 0.28, recall: 0.6, craft: 0.25 },
	regular: { name: 'Regulars', about: 'They compare notes, catch double claims, and bluff with a story.', logic: 0.46, noise: 0.14, recall: 0.88, craft: 0.7 },
	veteran: { name: 'Veterans', about: 'They remember everything, lay traps, and lie so that it all fits.', logic: 0.62, noise: 0.05, recall: 1, craft: 1 }
};
