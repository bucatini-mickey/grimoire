/**
 * accent.ts - how somebody from elsewhere says English. The natural voices (voice/worker.ts) are not given words but
 * sounds, in the phonetic alphabet, so an accent is in the sounds: the sounds an English speaker would make are changed
 * for those their own language has (as set out in Wikipedia's "Non-native pronunciations of English" and its pages on
 * the English of Scotland, Wales, Yorkshire, the West Country and South Africa). Nothing here knows of a page or a model, so it can be tested as it stands.
 */
type Rules = [RegExp, string][];
/** `from`: which English is changed (British is `gmw/en`: asked for as `en-gb`, the reader stays with whoever spoke last) (one that says its r's, for those who would say them). */
export interface Accent { from: 'gmw/en' | 'en-us' | 'en-gb-scotland' | 'en-gb-x-gbclan'; rules: Rules; /** Where they lean on a word, if not where the English do. */ lean?: Lean }
/** (`penult`: the last beat but one) */
type Lean = 'first' | 'last' | 'penult';

const V = 'aeiouyæɐɑɒɔəɛɜɪʊʌœøɯɨʉ';
/** An American's r's and t's, laid out so that others can say them their own way. */
const PLAIN: Rules = [[/ɾ/g, 't'], [/ɚ/g, 'əɹ'], [/ɜː(?!ɹ)/g, 'ɛɹ'], [/ɑː(?!ɹ)/g, 'ɔ'], [/ᵻ/g, 'ɪ'], [/oːɹ/g, 'ɔɹ']];
/** The five clear vowels most of Europe makes do with. */
const FIVE: Rules = [[/eɪ/g, 'ei'], [/oʊ/g, 'o'], [/iː|ɪ/g, 'i'], [/uː|ʊ/g, 'u'], [/æ|ʌ|ɐ|ɑː/g, 'a'], [/ɔː|ɔ(?!ɪ)/g, 'o'], [/ɛ/g, 'e']];
/** Hard at the end of a word: bad is bat, his is hiss. */
const HARD: Rules = [[/b(?=\s|$)/g, 'p'], [/dʒ(?=\s|$)/g, 'tʃ'], [/d(?=\s|$)/g, 't'], [/ɡ(?=\s|$)/g, 'k'], [/z(?=\s|$)/g, 's'], [/v(?=\s|$)/g, 'f']];
const W_V: Rules = [[/w/g, 'v']], S_Z: Rules = [[/θ/g, 's'], [/ð/g, 'z']], T_D: Rules = [[/θ/g, 't'], [/ð/g, 'd']], S_D: Rules = [[/θ/g, 's'], [/ð/g, 'd']];
const TAP: Rules = [[/ɹ/g, 'ɾ']], ROLL: Rules = [[/ɹ/g, 'r']], THROAT: Rules = [[/ɹ/g, 'ʁ']], KH: Rules = [[/h/g, 'x']];
/** Consonants softened before an i, as Slavs do. */
const SOFT: Rules = [[/([nl])(?=[ˈˌ]?i)/g, '$1ʲ']];
const NG: Rules = [[/ŋ(?![kɡ])/g, 'nɡ']];
const spanish = (th: Rules): Rules => [...PLAIN, ...th, [/v/g, 'b'], [/z/g, 's'], [/ʒ/g, 'ʃ'], [/dʒ/g, 'ʝ'], [/(^|\s)j/g, '$1dʒ'], [/(^|\s)w/g, '$1ɡw'], [/(^|\s)s(?=[ptkmnl])/g, '$1es'], ...KH, ...TAP, [/ŋ(?![kɡ])/g, 'n'], ...FIVE, [/ə/g, 'e']];
const slavic = (th: Rules, h: Rules = [], weak = 'ə'): Rules => [...PLAIN, ...W_V, ...th, ...HARD, ...h, ...NG, ...ROLL, [/æ/g, 'ɛ'], ...FIVE, [/ə/g, weak], ...SOFT];

export const ACCENTS: Record<string, Accent> = {
	'en-GB': { from: 'gmw/en', rules: [] },
	'en-US': { from: 'en-us', rules: [] },
	'en-scotland': { from: 'en-gb-scotland', rules: [[/(^|\s)we(?=\s|$)/g, '$1wʌɹ'], [/ɜ(?!ː)/g, 'əɹ'], [/ʍ/g, 'w'], [/ʉː?/g, 'u'], [/eɪ/g, 'eː'], [/r/g, 'ɾ'], [/ɹ/g, 'ɾ'], [/aɪ/g, 'ʌi'], [/aʊ/g, 'uː'], [/ɪŋ(?=\s|$)/g, 'ɪn']] },
	// (a light one: the long clear vowels, and an r tapped between two of them)
	'en-wales': { from: 'gmw/en', rules: [[/eɪ/g, 'eː'], [/əʊ/g, 'oː'], [/ʌ/g, 'ə'], [/ɪə/g, 'iːə'], [new RegExp(`(?<=[${V}ː])ɹ(?=[ˈˌ]?[${V}])`, 'g'), 'ɾ'], [/(?<=[a-zɹɡʃ])i(?=\s|$)/g, 'iː']] },
	'en-IE': { from: 'en-us', rules: [[/ɾ/g, 't'], [/ɚ/g, 'əɹ'], [/ɜː/g, 'ʌɹ'], [/ɑː(?!ɹ)/g, 'a'], [/ɑːɹ/g, 'aːɹ'], [/θ/g, 't'], [/ð/g, 'd'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː'], [/ʌ(?!ɹ)/g, 'ʊ'], [/aɪ/g, 'ɑɪ']] },
	'en-AU': { from: 'gmw/en', rules: [[/iː/g, 'əi'], [/aɪ/g, 'ɑɪ'], [/eɪ/g, 'æɪ'], [/əʊ/g, 'ʌʊ'], [/a(?![ɪʊː])/g, 'ɛ'], [/ə(?=\s|$)/g, 'ɐ']] },
	'en-ZA': { from: 'gmw/en', rules: [[/ɛ/g, 'e'], [/a(?![ɪʊː])/g, 'ɛ'], [/aɪ/g, 'ɑː'], [/ɑː(?=[ktdps])/g, 'ɒː'], [/ɹ/g, 'ɾ'], [/(?<=[lsnwɾ])ɪ/g, 'ə'], [/ɜː/g, 'øː']] },
	'en-north': { from: 'en-gb-x-gbclan', rules: [[/eɪ/g, 'eː'], [/ʌ/g, 'ʊ'], [/ɑː(?=[sfθ])/g, 'a'], [/əʊ/g, 'oː'], [/(^|\s)([ˈˌ]?)h/g, '$1$2'], [/(^|\s)ðə(?=\s)/g, '$1ðʔ'], [/aɪ/g, 'ɑː']] },
	'en-west': { from: 'en-us', rules: [[/ɾ/g, 't'], [/ɚ/g, 'əɹ'], [/ɑː(?!ɹ)/g, 'ɒ'], [/aɪ/g, 'ɒɪ'], [/oʊ/g, 'oː'], [/æ/g, 'a'], [/ɪŋ(?=\s|$)/g, 'ɪn'], [/(^|\s)([ˈˌ]?)h/g, '$1$2']] },
	'en-south': { from: 'en-us', rules: [[/aɪ/g, 'aː'], [/ɛ(?=n)/g, 'ɪ'], [/ɪŋ(?=\s|$)/g, 'ɪn'], [/æ/g, 'æə'], [/aʊ/g, 'æʊ'], [/ɛ(?=[dt])/g, 'ɛə']] },
	// (the well-born of long ago: a thin a, an r tapped between two vowels, and "very" that ends short)
	'en-RP': { from: 'gmw/en', rules: [[/a(?![ɪʊː])/g, 'æ'], [new RegExp(`(?<=[${V}ː])ɹ(?=[ˈˌ]?[${V}])`, 'g'), 'ɾ'], [/(?<=[a-zɹɡʃ])i(?=\s|$)/g, 'ɪ'], [/ɔː/g, 'oː'], [/ʍ|w(?=ˈɪtʃ|ˈɒt|ˈɛn)/g, 'hw']] },
	'en-cockney': { from: 'gmw/en', rules: [[/(^|\s)([ˈˌ]?)h/g, '$1$2'], [/(^|\s)([ˈˌ]?)ð/g, '$1$2d'], [/ð/g, 'v'], [/θ/g, 'f'], [/aʊ/g, 'æː'], [/aɪ/g, 'ɒɪ'], [/eɪ/g, 'aɪ'], [/əʊ/g, 'ɐʊ'], [/iː/g, 'əi'], [/ɪŋ(?=\s|$)/g, 'ɪn'], [new RegExp(`(?<=[${V}ː])l(?=\\s|$|[^${V}ˈˌ\\s])`, 'g'), 'ʊ'], [new RegExp(`(?<=[${V}ː])t(?=\\s|$|[${V}])`, 'g'), 'ʔ']] },
	'en-NZ': { from: 'gmw/en', rules: [[/(?<!a|e|ɔ)ɪ(?!ə)/g, 'ə'], [/ɛ/g, 'ɪ'], [/a(?![ɪʊː])/g, 'ɛ'], [/iː/g, 'əi'], [/aɪ/g, 'ɑɪ'], [/eɪ/g, 'æɪ'], [/əʊ/g, 'ʌʊ'], [/eə/g, 'ɪə'], [/ɑː/g, 'aː']] },
	// (the South African, lightly)
	'en-cape': { from: 'gmw/en', rules: [[/ɛ/g, 'e'], [/ɜː/g, 'øː'], [/(?<=[lsnwɹ])ɪ/g, 'ə']] },
	// (one whose first tongue is Welsh, as near as is left to what the Iceni spoke)
	cy: { from: 'gmw/en', lean: 'penult', rules: [[/eɪ/g, 'eː'], [/əʊ/g, 'oː'], [/ʌ/g, 'ə'], [/ɪə/g, 'iːə'], [/z/g, 's'], [/ɹ/g, 'r'], [/aɪ/g, 'əi'], [/ɑː/g, 'aː'], [/(?<=[a-zɹɡʃ])i(?=\s|$)/g, 'iː']] },
	// (Nahuatl: no b, d, g, v, f or r of its own, no u apart from o, the last beat but one leant on, and a word that ends open is caught in the throat)
	nah: { from: 'en-us', lean: 'penult', rules: [...PLAIN, ...T_D, [/v/g, 'w'], [/f/g, 'ɸ'], [/z/g, 's'], [/ʒ/g, 'ʃ'], [/dʒ/g, 'tʃ'], ...HARD, ...TAP, ...FIVE, [/u/g, 'o'], [/ə/g, 'e'], [/(?<=\S\S[aeio])(?=\s|$)/g, 'ʔ']] },
	// (Quechua: three vowels, i and u where others have e and o, no v, f or z, a k from far back, the last beat but one leant on)
	qu: { from: 'en-us', lean: 'penult', rules: [...PLAIN, ...T_D, [/v/g, 'w'], [/f/g, 'ɸ'], [/z/g, 's'], [/ʒ/g, 'ʃ'], ...HARD, ...TAP, ...FIVE, [/ə/g, 'a'], [/e(?!i)/g, 'ɪ'], [/o/g, 'ʊ'], [/k(?=[ˈˌ]?[aʊ])/g, 'q']] },
	fr: { from: 'en-us', lean: 'last', rules: [...PLAIN, ...S_Z, [/h/g, ''], ...THROAT, [/tʃ/g, 'ʃ'], [/dʒ/g, 'ʒ'], [/eɪ/g, 'e'], [/oʊ/g, 'o'], [/iː|ɪ/g, 'i'], [/uː|ʊ/g, 'u'], [/ʌ|ə/g, 'œ'], [/æ|ɐ/g, 'a'], [/ŋ(?![kɡ])/g, 'ŋɡ'], [/ɔː/g, 'ɔ']] },
	de: { from: 'en-us', rules: [...PLAIN, ...W_V, ...S_Z, ...HARD, [/æ/g, 'ɛ'], [/ʌ/g, 'a'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː'], [new RegExp(`(?<=[${V}ː])ɹ(?![ˈˌ]?[${V}])`, 'g'), 'ɐ'], [/əɐ/g, 'ɐ']] },
	nl: { from: 'en-us', rules: [...PLAIN, ...W_V, ...S_D, ...HARD, ...ROLL, [/tʃ/g, 'tɕ'], [/dʒ/g, 'dj'], [/ʃ|ʒ/g, 'ɕ'], [/uː|(?<![ao])ʊ/g, 'u'], [/ʌ/g, 'œ'], [/æ/g, 'ɛ'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː']] },
	sv: { from: 'en-us', rules: [...PLAIN, ...W_V, ...T_D, [/z|ʒ/g, 's'], [/dʒ/g, 'j'], [/tʃ|ʃ/g, 'ɕ'], [/ɪ/g, 'i'], [/æ/g, 'ɛ'], [/oʊ/g, 'uː'], [/eɪ/g, 'eː'], [/ʌ/g, 'ɔ'], ...ROLL] },
	es: { from: 'en-us', rules: spanish([[/ð/g, 'd']]) }, 'es-MX': { from: 'en-us', rules: spanish(T_D) },
	it: { from: 'en-us', rules: [...PLAIN, ...T_D, [/h/g, ''], [/ŋ(?![kɡ])/g, 'ŋɡ'], [/(^|\s)s(?=[mnl])/g, '$1z'], ...ROLL, ...FIVE, [/([ptkbdɡ])$/g, '$1ə'], [/ə(?=[a-zɹɾ])/g, 'e']] },
	el: { from: 'en-us', rules: [...PLAIN, ...KH, [/tʃ/g, 'ts'], [/dʒ/g, 'dz'], [/ʃ/g, 's'], [/ʒ/g, 'z'], ...TAP, ...FIVE, [/ə/g, 'e']] },
	ru: { from: 'en-us', rules: slavic(S_Z, KH) }, kk: { from: 'en-us', rules: slavic(T_D, KH) }, pl: { from: 'en-us', rules: slavic(T_D) },
	cs: { from: 'en-us', lean: 'first', rules: slavic(S_D, [], 'e') }, hu: { from: 'en-us', lean: 'first', rules: [...PLAIN, ...W_V, ...S_D, ...ROLL, [/ɔː?(?!ɪ)|oʊ/g, 'oː'], [/æ|ʌ/g, 'ɛ'], [/eɪ/g, 'eː'], [/ɪ/g, 'i']] },
	ro: { from: 'en-us', rules: [...PLAIN, ...W_V, ...T_D, ...ROLL, ...NG, ...FIVE] },
	// (a word does not like to end on a hard sound: a breath of a vowel follows some; after every one, nobody could follow)
	ja: { from: 'gmw/en', rules: [[/θ/g, 's'], [/ð/g, 'z'], [/(^|\s)v/g, '$1b'], [/l|ɹ/g, 'ɾ'], [/s(?=[ˈˌ]?(ɪ|iː|i))/g, 'ɕ'], [/ʃ/g, 'ɕ'], [/f(?=[ˈˌ]?[uʊ])/g, 'ɸ'], [/əʊ/g, 'oː'], [/eɪ/g, 'eː'], [/ɜː/g, 'aː'], [/ɔː/g, 'oː'], [/ɒ/g, 'o'], [/ɛ/g, 'e'], [/ʌ|ɐ|ə|ɑ/g, 'a'], [/ɪ/g, 'i'], [/uː/g, 'ɯː'], [/ʊ/g, 'ɯ'], [/([kɡpbz])(?=\s|$)/g, '$1ɯ']] },
	ko: { from: 'en-us', rules: [...PLAIN, [/θ/g, 's'], [/ð/g, 'd'], [/v/g, 'b'], [/f/g, 'p'], [/z/g, 'dʒ'], [/ɹ/g, 'ɾ'], [/eɪ/g, 'eː'], [/oʊ/g, 'oː'], [/æ/g, 'ɛ'], [/ɪ/g, 'i']] }
};
const also = (land: string, more: Rules): Accent => ({ ...ACCENTS[land], rules: [...ACCENTS[land].rules, ...more] });
Object.assign(ACCENTS, {
	'en-glasgow': also('en-scotland', [[/ɪ(?!ə)/g, 'ə'], [new RegExp(`(?<=[${V}ː])t(?=\\s|$|[${V}])`, 'g'), 'ʔ'], [/ɾ/g, 'r']]),
	'en-dixie': also('en-south', [[/(?<=ˈ[^\s]{0,3})ɪ(?=[nmltdkɡ])/g, 'iə'], [/eɪ/g, 'ɛɪ'], [/oʊ/g, 'əʊ'], [/ɔː(?!ɹ)/g, 'ɔʊ'], [/ɑː(?!ɹ)/g, 'ɔ']]),
	'ro-old': also('ro', [...HARD, ...KH, [/ə/g, 'e']]), 'de-old': also('de', ROLL), 'ja-old': also('ja', [[/([td])(?=\s|$)/g, '$1o'], [/([sʃɕ])(?=\s|$)/g, '$1ɯ']])
});
export const accentOf = (land: string): Accent => ACCENTS[land] ?? ACCENTS[land.split('-')[0]] ?? ACCENTS['en-GB'];

const GROUP = new RegExp(`[${V}][${V}ː]*`, 'g');
/** The weight of a word moved to its first beat or its last. */
function leant(word: string, on: Lean): string {
	const bare = word.replace(/[ˈˌ]/g, ''), beats = [...bare.matchAll(GROUP)].filter((m) => m[0] !== 'ə');
	if (!word.includes('ˈ') || beats.length < 2) return word;
	const at = beats.at(on === 'first' ? 0 : on === 'last' ? -1 : -2)!.index;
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
