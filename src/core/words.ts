/**
 * words.ts - the Mezepheles's word and the Yaggababble's phrase: some ready to give, and whether one was said.
 *
 * The words are ones people (and the bots) do say, though not every day; the phrases, ones nobody would look twice at.
 */
export const SECRET_WORDS: readonly string[] = ['mistake', 'forget', 'hope', 'tomorrow', 'trouble', 'listen', 'question', 'blood', 'dark', 'walls', 'little', 'nothing', 'nobody', 'quite', 'really', 'quickly', 'sorry', 'true', 'time', 'pleasure', 'favour', 'poor', 'clean', 'wrong', 'hate'];
export const SECRET_PHRASES: readonly string[] = ['mark my words', 'time will tell', 'I slept badly', 'trust nobody', 'something is not right here', 'better safe than sorry', 'the truth will out', 'let us not be hasty', 'I have a bad feeling', 'we are running out of time', 'strange things happen at night', 'keep your eyes open'];

const plain = (t: string) => ` ${t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** How many times this was said in that: whole words, whatever the capitals and stops. */
export function saidIn(text: string, secret: string): number {
	const a = plain(text), b = plain(secret);
	if (!b.trim()) return 0;
	let n = 0;
	for (let at = a.indexOf(b); at >= 0; at = a.indexOf(b, at + b.length - 1)) n++;
	return n;
}

/** Several characters named at once (the Engineer's Minions) travel as one: `poisoner+spy`. */
export const several = (c: string | null | undefined): string[] => (c ? c.split('+') : []);
/** The set with this one tapped: a Demon alone, or up to so many Minions (one more pushes the first out). Empty: null. */
export function tapInto(now: string | null | undefined, id: string, minions: number, demon: (c: string) => boolean): string | null {
	const had = several(now), next = had.includes(id) ? had.filter((x) => x !== id) : demon(id) ? [id] : [...had.filter((x) => !demon(x)), id].slice(-minions);
	return next.length ? next.join('+') : null;
}
/** Is the choice whole: one Demon, or as many Minions as there are to be? */
export const whole = (now: string | null | undefined, minions: number, demon: (c: string) => boolean): boolean => { const l = several(now); return l.length > 0 && (demon(l[0]) || l.length === minions); };
