/**
 * accent.ts - how somebody from elsewhere says English. The natural voices (voice/worker.ts) are not given words but
 * sounds, in the phonetic alphabet, so an accent is in the sounds: the sounds an English speaker would make are changed
 * for those their own language has. Nothing here knows of a page or a model, so it can be tested as it stands.
 */
type Rules = [RegExp, string][];
/** `from`: which English is changed (British is `gmw/en`: asked for as `en-gb`, the reader stays with whoever spoke last) (one that says its r's, for those who would say them). */
export interface Accent { from: 'gmw/en' | 'en-us' | 'en-gb-scotland' | 'en-gb-x-gbclan'; rules: Rules; /** Where they lean on a word, if not where the English do. */ lean?: 'first' | 'last' }

const V = 'aeiouyæɐɑɒɔəɛɜɪʊʌœøɯɨʉ';
/** An American's r's and t's, laid out so that others can say them their own way. */
const PLAIN: Rules = [[/ɾ/g, 't'], [/ɚ/g, 'əɹ'], [/ɜː(?!ɹ)/g, 'ɛɹ'], [/ɑː(?!ɹ)/g, 'ɔ'], [/ᵻ/g, 'ɪ'], [/oːɹ/g, 'ɔɹ']];
/** The five clear vowels most of Europe makes do with. */
const FIVE: Rules = [[/eɪ/g, 'ei'], [/oʊ/g, 'o'], [/iː|ɪ/g, 'i'], [/uː|ʊ/g, 'u'], [/æ|ʌ|ɐ|ɑː/g, 'a'], [/ɔː|ɔ(?!ɪ)/g, 'o'], [/ɛ/g, 'e']];
/** Hard at the end of a word: bad is bat, his is hiss. */
const HARD: Rules = [[/b(?=\s|$)/g, 'p'], [/dʒ(?=\s|$)/g, 'tʃ'], [/d(?=\s|$)/g, 't'], [/ɡ(?=\s|$)/g, 'k'], [/z(?=\s|$)/g, 's'], [/v(?=\s|$)/g, 'f']];
const W_V: Rules = [[/w/g, 'v']], S_Z: Rules = [[/θ/g, 's'], [/ð/g, 'z']], T_D: Rules = [[/θ/g, 't'], [/ð/g, 'd']], S_D: Rules = [[/θ/g, 's'], [/ð/g, 'd']];
const TAP: Rules = [[/ɹ/g, 'ɾ']], ROLL: Rules = [[/ɹ/g, 'r']], THROAT: Rules = [[/ɹ/g, 'ʁ']], KH: Rules = [[/h/g, 'x']];
const NG: Rules = [[/ŋ(?![kɡ])/g, 'nɡ']];
const spanish = (th: Rules): Rules => [...PLAIN, ...th, [/v/g, 'b'], [/z/g, 's'], [/ʒ/g, 'ʃ'], [/(^|\s)s(?=[ptkmnl])/g, '$1es'], ...KH, ...TAP, [/ŋ(?![kɡ])/g, 'n'], ...FIVE, [/ə/g, 'e']];
const slavic = (th: Rules, h: Rules = []): Rules => [...PLAIN, ...W_V, ...th, ...HARD, ...h, ...NG, ...ROLL, [/æ/g, 'ɛ'], ...FIVE, [/ə/g, 'a']];

export const ACCENTS: Record<string, Accent> = {
	'en-GB': { from: 'gmw/en', rules: [] },
	'en-US': { from: 'en-us', rules: [] },
	'en-scotland': { from: 'en-gb-scotland', rules: [[/(^|\s)we(?=\s|$)/g, '$1wʌɹ'], [/ɜ(?!ː)/g, 'əɹ'], [/ʍ/g, 'w'], [/ʉː?/g, 'u'], [/eɪ/g, 'eː'], [/r/g, 'ɾ'], [/ɹ/g, 'ɾ'], [/aɪ/g, 'ʌi']] },
	// (a light one: the long clear vowels, and an r tapped between two of them)
	'en-wales': { from: 'gmw/en', rules: [[/eɪ/g, 'eː'], [/əʊ/g, 'oː'], [/ʌ/g, 'ə'], [/ɪə/g, 'iːə'], [new RegExp(`(?<=[${V}ː])ɹ(?=[ˈˌ]?[${V}])`, 'g'), 'ɾ'], [/(?<=[a-zɹɡʃ])i(?=\s|$)/g, 'iː']] },
	'en-IE': { from: 'en-us', rules: [[/ɾ/g, 't'], [/ɚ/g, 'əɹ'], [/ɜː/g, 'ʌɹ'], [/ɑː(?!ɹ)/g, 'a'], [/ɑːɹ/g, 'aːɹ'], [/θ/g, 't'], [/ð/g, 'd'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː'], [/ʌ(?!ɹ)/g, 'ʊ'], [/aɪ/g, 'ɑɪ']] },
	'en-AU': { from: 'gmw/en', rules: [[/aɪ/g, 'ɑɪ'], [/eɪ/g, 'æɪ'], [/əʊ/g, 'ʌʊ'], [/a(?![ɪʊː])/g, 'ɛ'], [/ə(?=\s|$)/g, 'ɐ']] },
	'en-ZA': { from: 'gmw/en', rules: [[/ɛ/g, 'e'], [/a(?![ɪʊː])/g, 'ɛ'], [/aɪ/g, 'ɑː'], [/ɑː(?=[ktdps])/g, 'ɒː'], [/ɹ/g, 'ɾ'], [/(?<=[lsnwɾ])ɪ/g, 'ə']] },
	'en-north': { from: 'en-gb-x-gbclan', rules: [[/eɪ/g, 'eː'], [/ʌ/g, 'ʊ'], [/ɑː(?=[sfθ])/g, 'a'], [/əʊ/g, 'oː']] },
	'en-west': { from: 'en-us', rules: [[/ɾ/g, 't'], [/ɚ/g, 'əɹ'], [/ɑː(?!ɹ)/g, 'ɒ'], [/aɪ/g, 'ɔɪ'], [/oʊ/g, 'oː'], [/æ/g, 'a']] },
	'en-south': { from: 'en-us', rules: [[/aɪ/g, 'aː'], [/ɛ(?=n)/g, 'ɪ'], [/ɪŋ(?=\s|$)/g, 'ɪn'], [/æ/g, 'æə']] },
	fr: { from: 'en-us', lean: 'last', rules: [...PLAIN, ...S_Z, [/h/g, ''], ...THROAT, [/tʃ/g, 'ʃ'], [/dʒ/g, 'ʒ'], [/eɪ/g, 'e'], [/oʊ/g, 'o'], [/iː|ɪ/g, 'i'], [/uː|ʊ/g, 'u'], [/ʌ/g, 'œ'], [/æ|ɐ/g, 'a'], [/ŋ(?![kɡ])/g, 'ŋɡ'], [/ɔː/g, 'ɔ']] },
	de: { from: 'en-us', rules: [...PLAIN, ...W_V, ...S_Z, ...HARD, [new RegExp(`(^|\\s)s(?=[ˈˌ]?[${V}])`, 'g'), '$1z'], [/æ/g, 'ɛ'], [/ʌ/g, 'a'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː'], [/əɹ(?=\s|$)/g, 'ɐ'], ...THROAT] },
	nl: { from: 'en-us', rules: [...PLAIN, ...W_V, ...S_D, ...HARD, ...ROLL, [/æ/g, 'ɛ'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː']] },
	sv: { from: 'en-us', rules: [...PLAIN, ...W_V, ...T_D, [/z|ʒ/g, 's'], [/dʒ/g, 'j'], [/æ/g, 'ɛ'], [/oʊ/g, 'uː'], [/eɪ/g, 'eː'], [/ʌ/g, 'ɔ'], ...ROLL] },
	es: { from: 'en-us', rules: spanish([[/ð/g, 'd']]) }, 'es-MX': { from: 'en-us', rules: spanish(T_D) },
	it: { from: 'en-us', rules: [...PLAIN, ...T_D, [/h/g, ''], ...ROLL, ...FIVE, [/([ptkbdɡ])(?=\s|$)/g, '$1ə'], [/ə(?=[a-zɹɾ])/g, 'e']] },
	el: { from: 'en-us', rules: [...PLAIN, ...KH, [/tʃ/g, 'ts'], [/dʒ/g, 'dz'], [/ʃ/g, 's'], [/ʒ/g, 'z'], ...TAP, ...FIVE, [/ə/g, 'e']] },
	ru: { from: 'en-us', rules: slavic(S_Z, KH) }, kk: { from: 'en-us', rules: slavic(T_D, KH) }, pl: { from: 'en-us', rules: slavic(T_D, KH) },
	cs: { from: 'en-us', lean: 'first', rules: slavic(T_D) }, hu: { from: 'en-us', lean: 'first', rules: slavic(S_D) },
	ro: { from: 'en-us', rules: [...PLAIN, ...W_V, ...T_D, ...ROLL, ...NG, ...FIVE] },
	// (a word does not like to end on a hard sound: a breath of a vowel follows some; after every one, nobody could follow)
	ja: { from: 'gmw/en', rules: [[/θ/g, 's'], [/ð/g, 'z'], [/(^|\s)v/g, '$1b'], [/l|ɹ/g, 'ɾ'], [/s(?=[ˈˌ]?(ɪ|iː|i))/g, 'ɕ'], [/ʃ/g, 'ɕ'], [/f(?=[ˈˌ]?[uʊ])/g, 'ɸ'], [/əʊ/g, 'oː'], [/eɪ/g, 'eː'], [/ɜː/g, 'aː'], [/ɔː/g, 'oː'], [/ɒ/g, 'o'], [/ɛ/g, 'e'], [/ʌ|ɐ|ə|ɑ/g, 'a'], [/ɪ/g, 'i'], [/uː/g, 'ɯː'], [/ʊ/g, 'ɯ'], [/([kɡpbz])(?=\s|$)/g, '$1ɯ']] },
	ko: { from: 'en-us', rules: [...PLAIN, [/θ/g, 's'], [/ð/g, 'd'], [/v/g, 'b'], [/f/g, 'p'], [/z/g, 'dʒ'], [/ɹ/g, 'ɾ'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː'], [/æ/g, 'ɛ'], [/ɪ/g, 'i']] }
};
export const accentOf = (land: string): Accent => ACCENTS[land] ?? ACCENTS[land.split('-')[0]] ?? ACCENTS['en-GB'];

const GROUP = new RegExp(`[${V}][${V}ː]*`, 'g');
/** The weight of a word moved to its first beat or its last. */
function leant(word: string, on: 'first' | 'last'): string {
	const bare = word.replace(/[ˈˌ]/g, ''), beats = [...bare.matchAll(GROUP)].filter((m) => m[0] !== 'ə');
	if (!word.includes('ˈ') || beats.length < 2) return word;
	const at = beats.at(on === 'first' ? 0 : -1)!.index;
	return bare.slice(0, at) + 'ˈ' + bare.slice(at);
}
/** The sounds of a sentence, as somebody from there makes them. */
export function said(sounds: string, land: string): string {
	const a = accentOf(land);
	let s = sounds;
	for (const [what, to] of WORDS) s = s.replace(what, to);
	for (const [what, to] of a.rules) s = s.replace(what, to);
	return (a.lean ? s.replace(/\S+/g, (w) => leant(w, a.lean!)) : s).replace(/Θ/g, 'θ');
}

/**
 * Words the reader of English gets wrong, or swallows: who somebody is must be heard
 * whatever the accent, so the end of a character's name is kept (Θ) as it is.
 */
const WORDS: Rules = [[/:/g, 'ː'], [/ˈɛmp(ɑː|aː|a|æ|ə)θ/g, 'ˈɛmpˌaΘ'], [/(?<=ʃ.*l.{1,3})θ/g, 'Θ'], [/dˈ(a|æ)ʃ[iɪ]ˌaɪ/g, 'dˈaʃiː']];
const each = (s: string, rules: Rules) => rules.reduce((t, [a, b]) => t.replace(a, b), s);
const GLIDES: Rules = [[/tʃ/g, 'ʧ'], [/dʒ/g, 'ʤ'], [/eɪ/g, 'A'], [/aɪ/g, 'I'], [/aʊ/g, 'W'], [/ɔɪ/g, 'Y'], [/oʊ/g, 'O'], [/əʊ/g, 'Q'], [/ɬ/g, 'l']];
/** As Kokoro writes them: a sign of its own for each gliding vowel, and an American's vowels never long. */
export const forKokoro = (s: string, land: string): string => each(s, [...(land === 'en-US' || land === 'en-south' ? [[/ɚ/g, 'əɹ'], [/ɜː(?!ɹ)/g, 'ɜɹ'], [/oːɹ/g, 'ɔɹ'], [/ɾ/g, 'T'], [/ː/g, '']] as Rules : []), ...GLIDES]);
/** Piper's readers were only ever heard speaking English: a sound they never made is given them as the nearest they did. */
export const forPiper = (s: string): string => each(s, [[/[rɾʁ]/g, 'ɹ'], [/x/g, 'h'], [/ɕ/g, 'ʃ'], [/ɸ/g, 'f'], [/əʊ/g, 'oʊ'], [/ei/g, 'eɪ'], [/[aɑ]i(?!ː)/g, 'aɪ'], [/ɑɪ/g, 'aɪ'], [/au(?!ː)/g, 'aʊ'], [/eː/g, 'eɪ'], [/e(?!ɪ)/g, 'ɛ'], [/oː?(?!ʊ)/g, 'ɔː'], [/ɯ|u(?!ː)/g, 'uː'], [/i(?!ː)/g, 'iː'], [/œ/g, 'ɜː'], [/æ/g, 'a'], [/ɚ/g, 'ə'], [/ɔ(?![ːɪ])/g, 'ɒ']]);
/** Laid out as the signs a reader was taught: its gliding vowels are each one sign, not two. */
export function signs(s: string, known: Record<string, unknown>): string[] {
	const out: string[] = [], c = [...s.normalize('NFD')];
	for (let i = 0; i < c.length; i++) { const two = c[i] + (c[i + 1] ?? ''); if (Object.hasOwn(known, two)) { out.push(two); i++; } else if (Object.hasOwn(known, c[i])) out.push(c[i]); }
	return out;
}
