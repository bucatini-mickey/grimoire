/**
 * speech.ts - the practice table read aloud, in the voices the device already has.
 *
 * Who somebody is gives a man's or a woman's voice and an accent; how they talk (their Tongue: the sheet's Voice) gives
 * its pitch and pace; and where two at one table must share a device's voice, or one much like it, they are set apart
 * in pitch. A device says neither which of its voices are men's nor how good they are, so the names it gives are read.
 */
import { GRUNTS, GRUNT_RATE, grunt } from './grunt.ts';
import type { Tongue } from './cast.ts';
import { bidden, Natural, natural } from './natural.ts';
import { OWN } from './voices.ts';
import { level } from '../town/sounds.ts';
import type { Own } from './voices.ts';
import type { Voice } from '../voice/worker.ts';

type Sex = 'm' | 'f';
/** `null`: either will do. */
type Whose = Sex | null;
/** Voice and accent: where they are from. The voice itself is always an English one (a German voice reads English as if it were German); see `accented`. */
const WHOSE: Record<string, [Whose, string]> = {};
const set = (sex: Whose, accent: string, ids: string) => { for (const id of ids.split(' ')) WHOSE[id] = [sex, accent]; };
set('m', 'en-GB', 'falstaff holmes horatio samwise angel gandalf leto dagoth');
set('m', 'en-US', 'plainview bateman duke');
set('m', 'en-IE', 'vivec'); set('m', 'en-AU', 'indoril'); set('m', 'en-ZA', 'edric');
set('m', 'es', 'aguirre quixote sancho'); set('m', 'es-MX', 'ruminawi'); set('f', 'es-MX', 'malinche');
set('m', 'it', 'iago machiavelli brutus'); set('m', 'el', 'odysseus socrates');
set('m', 'fr', 'robespierre reynard candide talleyrand urbain'); set('m', 'ru', 'rasputin andrei peter');
set('m', 'de', 'armin herzog mephisto faust'); set('m', 'sv', 'death antonius'); set('m', 'hu', 'janos'); set('m', 'ro', 'vlad orlok');
set('m', 'ja', 'sanjuro kenichi hanshiro');
set('f', 'en-GB', 'boudica alice elizabeth galadriel jessica'); set('f', 'en-scotland', 'ladymacbeth');
set('f', 'en-US', 'grace ripley clarice laura coraline'); set('f', 'en-IE', 'almalexia'); set('f', 'en-ZA', 'alia'); set('f', 'en-AU', 'irulan');
set('f', 'fr', 'joan jeanne marianne'); set('f', 'el', 'cassandra cleopatra hypatia circe'); set('f', 'it', 'livia'); set('f', 'ru', 'babayaga');
set('f', 'nl', 'greta'); set('f', 'ja', 'mima onibaba'); set('f', 'ko', 'sookhee'); set('f', 'sv', 'elisabet'); set('f', 'cs', 'valerie viktorie popelka marketa');
set('f', 'pl', 'curie ida'); set('f', 'fr', 'katia'); set('m', 'fr', 'maurice'); set('m', 'ja', 'takeshi ryuichi'); set('f', 'ro', 'nadja');
set('m', 'en-US', 'jack sailor bobbyperu ash drevil'); set('f', 'en-US', 'lula'); set('m', 'en-GB', 'bronson austin'); set('m', 'kk', 'borat');
set('m', 'en-scotland', 'begbie'); set('m', 'de', 'viago petyr'); set('m', 'ro', 'vladislav deacon'); set('m', 'en-AU', 'stu');
set('m', 'ru', 'beria malenkov molotov zhukov'); set('f', 'ru', 'svetlana'); set('m', 'en-GB', 'omar barry waj faisal');
set('m', 'en-US', 'cooper leland bob gordon giant bugs daffy wile yosemite'); set('f', 'en-US', 'audrey');
set('f', 'fr', 'maddy'); set('m', 'en-wales', 'ruben'); set(null, 'en-GB', 'simon'); set('f', 'en-GB', 'lucy');
// (which English: Four Lions is Sheffield’s, as is the film’s Zhukov near enough; Samwise is from the west, and these Americans the south)
set('m', 'en-north', 'omar barry waj faisal zhukov'); set('m', 'en-west', 'samwise'); set('m', 'en-south', 'sailor bobbyperu yosemite'); set('f', 'en-south', 'lula clarice');
// (and which kind of each: the well-born, the East End, Glasgow, the deep South, New Zealand; the first tongue of the Iceni's kin, of the Mexica, of the Inca)
set('m', 'en-RP', 'holmes vivec indoril drevil wile'); set('f', 'en-RP', 'galadriel almalexia'); set('m', 'en-cockney', 'barry'); set('m', 'en-glasgow', 'begbie'); set('m', 'en-dixie', 'bobbyperu yosemite'); set('f', 'en-dixie', 'lula clarice');
set('m', 'en-NZ', 'stu'); set('f', 'en-cape', 'alia'); set('f', 'cy', 'boudica'); set('f', 'nah', 'malinche'); set('m', 'qu', 'ruminawi'); set('m', 'ro-old', 'orlok'); set('m', 'de-old', 'petyr'); set('m', 'de', 'giant'); set('m', 'ja-old', 'takeshi'); set('m', 'en-GB', 'simon');
/** The wider land a kind of speech belongs to. */
const KIN: Record<string, string> = { 'en-RP': 'en-GB', 'en-cockney': 'en-GB', 'en-glasgow': 'en-scotland', 'en-dixie': 'en-south', 'en-cape': 'en-ZA', cy: 'en-wales', nah: 'es', qu: 'es', 'es-MX': 'es', 'ro-old': 'ro', 'de-old': 'de', 'ja-old': 'ja' };
export const kin = (land: string) => KIN[land] ?? land;
export const whose = (id: string): [Whose, string] => WHOSE[id] ?? ['m', 'en-GB'];

/** Where the device has nobody from there: the nearest to it. */
const NEAR: Record<string, string[]> = { 'en-scotland': ['en-GB'], 'en-IE': ['en-GB'], 'en-ZA': ['en-AU', 'en-GB'], 'en-NZ': ['en-AU', 'en-GB'], 'es-MX': ['en-US'], 'en-wales': ['en-GB'], 'en-north': ['en-GB'], 'en-west': ['en-GB'], 'en-south': ['en-US'] };
/** Pitch and pace. */
const MANNER: Record<Tongue, [number, number]> = {
	plain: [1, 1], grand: [0.93, 0.9], sly: [1.04, 0.95], blunt: [0.95, 1.1], homely: [1.06, 1], dark: [0.84, 0.86], gentle: [1.08, 0.88], curious: [1.13, 1.08]
};

// The names makers give their voices, by who they sound like.
const words = (s: string) => new Set(s.split(' '));
const MEN = words('male man alex daniel oliver arthur gordon aaron fred tom evan nathan rishi reed eddy rocko grandpa jamie lee malcolm david mark george james richard ravi sean guy ryan thomas william connor davis tony jason eric roger steffan christopher brian andrew conrad killian stefan markus yannick viktor martin nicolas henri paul claude jacques luca cosimo diego giuseppe jorge juan pablo raul alvaro yuri pavel dmitry otoya hattori ichiro keita minsu injoon nikos stefanos nestoras oskar bengt mattias xander frank maarten jakub antonin szabolcs tamas andrei emil krzysztof adam marek filip jon finn magnus jeppe prabhat luke mitchell duncan');
const WOMEN = words('female woman samantha karen moira tessa fiona kate serena martha catherine nicky victoria allison ava susan zoe joelle noelle veena isha sandy shelley flo grandma matilda stephanie zira hazel linda heera aria jenny sonia libby maisie natasha emily michelle ana emma jane nancy leah neerja anna petra helena hedda katja amala seraphina amelie audrey aurelie marie hortense julie caroline denise eloise vivienne charline alice federica paola emma elsa isabella monica paulina marisol laura sabina elvira dalia angelica milena katya irina svetlana kyoko ren ayumi haruka sayaka nanami yuna heami sunhi melina athina alva klara sofie hedvig ellen claire colette fenna zuzana iveta vlasta tunde mariska noemi ioana alina zosia ewa agnieszka nora sara satu heidi helle christel pernille');
/** Android's voices go by letters: en-gb-x-rjs. */
const CODES: Record<string, Sex> = { gba: 'f', gbb: 'm', gbc: 'f', gbd: 'm', gbg: 'f', rjs: 'm', fis: 'f', sfg: 'f', iob: 'f', iog: 'f', iol: 'm', iom: 'm', tpc: 'f', tpd: 'm', tpf: 'f', aua: 'f', aub: 'm', auc: 'f', aud: 'm', ena: 'f', enc: 'f', end: 'm', ene: 'm' };
/** Bells, bubbles and robots. */
const TOYS = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|kathy|princess|bruce|agnes|pipe organ)\b/i;

export interface DeviceVoice { name: string; lang: string; localService?: boolean; voiceURI?: string }
const tag = (s: string) => s.toLowerCase().replace(/_/g, '-');
export function sexOf(v: DeviceVoice): Sex | null {
	const code = /-x-([a-z]{3})/.exec(tag(`${v.name} ${v.voiceURI ?? ''}`))?.[1];
	if (code && CODES[code]) return CODES[code];
	const said = v.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/);
	return said.some((w) => WOMEN.has(w)) ? 'f' : said.some((w) => MEN.has(w)) ? 'm' : null;
}
/** How well a voice answers an accent, 0 to 4. */
function speaks(v: DeviceVoice, accent: string): number {
	const l = tag(v.lang);
	if (!/^en\b/.test(l)) return -9;
	const is = (a: string) => l === tag(a) || l.startsWith(tag(a) + '-') || (a === 'en-scotland' && /fiona|scot/i.test(v.name + l));
	if (is(accent)) return 4;
	if ((NEAR[accent] ?? []).some(is)) return 3;
	return l.startsWith('en-gb') ? 2 : 1.6;
}

export interface Part { voice: DeviceVoice | null; pitch: number; rate: number; /** How they say things (`accented`), if they are from elsewhere. */ accent?: string }
/** Voices for a whole table, no two alike, all of them English ones. */
export function castVoices(folk: { id: string; tongue: Tongue }[], voices: DeviceVoice[], accents = true): Map<string, Part> {
	const have = voices.filter((v) => !TOYS.test(v.name)), used = new Map<DeviceVoice, number>(), pitches = new Map<DeviceVoice | null, number[]>(), out = new Map<string, Part>();
	const good = (v: DeviceVoice) => (/natural|premium|neural/i.test(v.name) ? 0.8 : /enhanced|siri/i.test(v.name) ? 0.6 : /eloquence/i.test(v.voiceURI ?? '') || /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i.test(v.name) || /espeak/i.test(v.name + v.voiceURI) ? -0.9 : 0) + (v.localService === false ? -0.5 : 0);
	for (const p of folk) {
		const [sex, from] = whose(p.id), home = kin(from), accent = accents || home.startsWith('en') ? home : 'en-GB';
		let voice: DeviceVoice | null = null, best = -Infinity;
		for (const v of have) {
			const s = sexOf(v), n = used.get(v) ?? 0, fit = speaks(v, accent);
			if (fit < 0) continue;
			const score = fit * 1.1 + (s === sex || !sex ? 4 : s === null ? 1.5 : 0) - n * 1.3 + good(v);
			if (score > best) { best = score; voice = v; }
		}
		if (voice) used.set(voice, (used.get(voice) ?? 0) + 1);
		const s = voice && sexOf(voice), [pitch, rate] = MANNER[p.tongue];
		// A voice of the wrong kind is bent towards the right one; one that does not say is only leant on.
		const base = pitch * (OWN.get(p.id)?.pitch ?? 1) * (s === sex || !sex ? 1 : sex === 'm' ? (s ? 0.62 : 0.78) : s ? 1.5 : 1.22);
		const taken = pitches.get(voice) ?? [];
		let at = base;
		// (the nearest pitch to their own that nobody with this voice has)
		find: for (const apart of [0.09, 0.06, 0.03]) for (let k = 0; k < 64; k++) { const x = base + 0.05 * Math.ceil(k / 2) * (k % 2 ? 1 : -1); if (x >= 0.45 && x <= 1.9 && taken.every((q) => Math.abs(q - x) > apart)) { at = x; break find; } }
		pitches.set(voice, [...taken, at]);
		out.set(p.id, { voice, pitch: Math.round(at * 100) / 100, rate, ...(accents && (from === 'en-cockney' || (home !== 'en-GB' && home !== 'en-US' && !(voice && speaks(voice, home) >= 4))) ? { accent: from } : {}) });
	}
	return out;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
/**
 * Names a reader of English gets wrong, spelled so that they come out right (tests/speech.test.ts has the sounds).
 * For the ear only: never shown. By the plain letters of the name.
 */
export const RESPELT: Record<string, string> = {
	jeanne: 'Zhann', janos: 'Yahnosh', sanjuro: 'Sanjooroh', urbain: 'Oorban', popelka: 'Poppelka', herzog: 'Hairtsog', faust: 'Fowst', alia: 'Ahlia', leto: 'Laytoe', raoul: 'Rahool',
	irulan: 'Irroolan', vivec: 'Vivveck', almalexia: 'Alma-lexia', katia: 'Kahtya', takeshi: 'Takkeshi', ryuichi: 'Ryuichee', ida: 'Eeda', viago: 'Veeahgo', nadja: 'Nadya', malenkov: 'Mallenkoff',
	zhukov: 'Zhoo-koff', leland: 'Leeland', malinche: 'Mahlinchay', clarice: 'Clareese', ruminawi: 'Rumin-yahwee', dod: 'Durd', sgt: 'Sergeant', dr: 'Doctor',
	cacklejack: 'Cackle-jack', ojo: 'Oho', shugenja: 'Shoo-ghenja', alsaahir: 'Al-saheer', voudon: 'Voodon', vigormortis: 'Viggermortis', dashii: 'Dashee', lleech: 'Leech', xaan: 'Zahn'
};
const bare = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** For the ear: figures in words, names as they are said, nothing shouted letter by letter, and no marks a voice might read out. */
export const spoken = (text: string) => text.normalize('NFC').replace(/\d+/g, (d) => (d === '0' ? 'zero' : NUMBERS[Number(d)] ?? d)).replace(/[\u2018\u2019]/g, '\'').replace(/["\u201c\u201d]/g, '').replace(/\u2026/g, ', ').replace(/\s*;\s*/g, ', ')
	.replace(/[\p{Extended_Pictographic}\ufe0f\u200d]+/gu, '').replace(/\bWile E\b\.?/g, (m) => (m.endsWith('.') ? 'Wily.' : 'Wily'))
	.replace(/\p{L}+/gu, (w) => { const k = bare(w); return Object.hasOwn(RESPELT, k) && w[0] !== w[0].toLowerCase() ? RESPELT[k] : w; })
	.replace(/\b[A-Z][A-Z]+\b/g, (w) => w.toLowerCase());

/**
 * Where somebody is from, in an English voice: common words as they would say them, spelled so that the voice does, and
 * a few habits for all the rest. A word with a capital inside a sentence is a name, and is left alone: who is meant must
 * always be understood. For the ear only: never shown.
 */
const TH_Z = { the: 'zuh', this: 'zis', that: 'zat', "that's": 'zats', these: 'zeez', those: 'zohz', they: 'zay', them: 'zem', then: 'zen', there: 'zair', their: 'zair', than: 'zan', other: 'uzzer', others: 'uzzers', another: 'anuzzer', together: 'togezzer', rather: 'razzer', either: 'eezer', neither: 'neezer', without: 'wizout', themselves: 'zemselves' };
const TH_D = { the: 'duh', this: 'dis', that: 'dat', "that's": 'dats', these: 'deez', those: 'dohz', they: 'day', them: 'dem', then: 'den', there: 'dair', their: 'dair', than: 'dan', other: 'udder', others: 'udders', another: 'anudder', together: 'togedder', rather: 'radder', either: 'eeder', neither: 'needer', without: 'widout', themselves: 'demselves' };
const TH_S = { think: 'sink', thing: 'sing', things: 'sings', nothing: 'nussing', something: 'somesing', anything: 'anysing', everything: 'everysing', three: 'sree', truth: 'troos', both: 'bohss', thought: 'sawt', thank: 'sank', with: 'wiss' };
const TH_T = { think: 'tink', thing: 'ting', things: 'tings', nothing: 'nutting', something: 'someting', anything: 'anyting', everything: 'everyting', three: 'tree', with: 'wit', truth: 'troot', both: 'boat', thought: 'tawt', thank: 'tank' };
const W_V = { we: 'vee', was: 'vuz', what: 'vut', will: 'vill', want: 'vont', when: 'ven', why: 'vye', well: 'vell', were: 'vur', would: 'vood', one: 'vun', with: 'vit', wait: 'vate', word: 'vurd', watch: 'votch', wrong: 'rong', work: 'vurk', worked: 'vurked', walk: 'vawk', walls: 'vawlz', away: 'avay', always: 'alvays', someone: 'somevun', everyone: 'everyvun', anyone: 'anyvun', once: 'vunce', quite: 'kvite', quiet: 'kviet', question: 'kvestion', between: 'betveen', two: 'two', who: 'who', whom: 'whom', whole: 'whole' };
const HARD = { good: 'goot', dead: 'dett', said: 'sett', and: 'unt', had: 'het', have: 'haff', of: 'off', is: 'iss', his: 'hiss', has: 'hass', killed: 'killt', believe: 'beleef', find: 'fint', hand: 'hent', leave: 'leef', would: 'voot', could: 'coot', should: 'shoult', did: 'ditt', told: 'tolt', because: 'becawss', evil: 'eefil' };
const NO_H = { he: 'ee', his: 'eez', him: 'eem', have: 'av', has: 'az', had: 'ad', her: 'err', how: 'ow', here: 'ear', hear: 'ear', heard: 'erd', hand: 'and', with: 'weez', who: 'oo', whom: 'oom', hope: 'ope', hold: 'old', help: 'elp', house: 'ouse', hide: 'ide', happens: 'appens', hard: 'ard', hate: 'ate' };
const EE = { is: 'eez', it: 'eet', "it's": 'eets', "isn't": 'eezent', if: 'eef', in: 'een', him: 'heem', his: 'heez', did: 'deed', will: 'weel', this: 'dees', which: 'weech', still: 'steel', kill: 'keel', killed: 'keeled', think: 'teenk', little: 'leetle', listen: 'leesen', live: 'leev', sit: 'seet', sits: 'seets' };
const FRENCH = { this: 'zees', think: 'seenk', will: 'weel', did: 'deed', kill: 'keel', killed: 'keeled', still: 'steel', which: 'weesh', much: 'mush', just: 'zhust', one: 'wun' };
const SLAV = { ...EE, will: 'veel', which: 'veech', with: 'vith', never: 'nyever', next: 'nyext', of: 'off', good: 'goot', have: 'hev', and: 'end', had: 'hed', that: 'det' };
const SPANISH = { very: 'berry', vote: 'boat', voted: 'boated', never: 'neber', evil: 'eebil', have: 'hab', of: 'ob', you: 'joo', your: 'jor', yes: 'jess', yet: 'jet', speak: 'espeak', story: 'estory', still: 'esteel', stay: 'estay', stop: 'estop', step: 'estep', spoke: 'espoke', small: 'esmall', we: 'gwee', was: 'gwoz', what: 'gwat', would: 'gwood', will: 'gweel', one: 'gwun', want: 'gwont', is: 'eess', his: 'heess' };
const ITALIAN = { and: 'anda', not: 'notta', but: 'boot', good: 'gooda', that: 'datta', he: 'ee', his: 'eez', him: 'eem', have: 'av', has: 'az', had: 'adda', how: 'ow', here: 'ear', who: 'oo', hand: 'and', trust: 'troost', must: 'moost', first: 'furst' };
const GREEK = { she: 'see', should: 'sood', shall: 'sall', much: 'muts', which: 'wits', change: 'tsanz', changed: 'tsanzd', just: 'dzust', the: 'thuh' };
const NORSE = { just: 'yust', is: 'iss', his: 'hiss', was: 'vass', has: 'hass', because: 'becoss', those: 'dohss', these: 'deess', go: 'goo', so: 'soo', know: 'noo', no: 'noo', nobody: 'noobody' };
const FAR_EAST = { very: 'berry', vote: 'bote', voted: 'boted', never: 'nebber', evil: 'eebil', have: 'hab', of: 'ob', is: 'eess', was: 'wass', his: 'heess', it: 'eet', if: 'eef', in: 'een', think: 'sink' };
const SAYS: Record<string, Record<string, string>> = {
	fr: { ...TH_Z, ...TH_S, ...EE, ...NO_H, ...FRENCH }, de: { ...TH_Z, ...TH_S, ...W_V, ...HARD, with: 'vit' }, nl: { ...TH_D, ...TH_T, ...W_V, ...HARD, with: 'vit' }, sv: { ...TH_D, ...TH_T, ...W_V, ...NORSE },
	ru: { ...TH_Z, ...TH_S, ...W_V, ...SLAV, this: 'zees', that: 'zet', think: 'seenk' }, kk: { ...TH_D, ...TH_T, ...W_V, ...SLAV }, cs: { ...TH_D, ...TH_T, ...W_V, ...SLAV }, pl: { ...TH_D, ...TH_T, ...W_V, ...SLAV },
	hu: { ...TH_D, ...TH_S, ...W_V, and: 'end', that: 'det', had: 'hed', have: 'hev', with: 'vit' }, ro: { ...TH_D, ...TH_T, ...W_V, ...EE, will: 'veel', with: 'veet', which: 'veech' },
	it: { ...TH_D, ...TH_T, ...EE, will: 'weel', ...ITALIAN }, es: { ...TH_D, ...TH_T, ...EE, ...SPANISH }, el: { ...EE, this: 'thees', think: 'theenk', ...GREEK }, ja: { ...TH_Z, ...TH_S, ...FAR_EAST },
	ko: { ...TH_D, ...TH_S, ...FAR_EAST, that: 'dat', find: 'pind', for: 'por', first: 'purst', from: 'prom', feel: 'peel', friend: 'prend' },
	// (nearer home, for a device with nobody from there)
	'en-scotland': { you: 'yoo', to: 'tay', my: 'mah', about: 'aboot', out: 'oot', now: 'noo', down: 'doon', how: 'hoo', town: 'toon', house: 'hoose', our: 'oor', cannot: 'cannay', good: 'gid', of: 'ay', with: 'wee', was: 'wiz', would: 'wid', I: 'Ah', trust: 'trust', and: 'an' },
	'en-north': { the: 'thu', my: 'mee', nothing: 'nowt', something: 'summat', anything: 'owt', but: 'boot', up: 'oop', us: 'uz', trust: 'troost', must: 'moost', one: 'won', love: 'loov', come: 'coom', some: 'soom', he: 'ee', his: 'iz', him: 'im', have: 'av', has: 'az', had: 'ad', how: 'ow', here: 'ear', who: 'oo', and: 'an', make: 'mek', take: 'tek' },
	'en-west': { I: 'Oi', my: 'moi', why: 'whoy', mind: 'moind', night: 'noight', tonight: 'tonoight', right: 'roight', might: 'moight', like: 'loike', side: 'zoide', see: 'zee', say: 'zay', said: 'zed', so: 'zo', he: 'ee', his: 'iz', him: 'im', have: 'av', has: 'az', had: 'ad', and: 'an', are: 'arr', you: 'yew', of: 'o' },
	'en-south': { I: 'Ah', my: 'mah', why: 'wah', mind: 'mahnd', night: 'naht', tonight: 'tonaht', right: 'raht', might: 'maht', like: 'lahk', side: 'sahd', lie: 'lah', lied: 'lahd', lying: 'lahn', die: 'dah', died: 'dahd', get: 'git', can: 'kin', for: 'fer', and: 'an', your: 'yer', going: 'goin', nothing: 'nuthin', something: 'sumthin', anything: 'anythin', talking: 'talkin', well: 'wayull', them: 'thim', then: 'thin', of: 'uv', have: 'hev', was: 'wuz', not: 'nawt', just: 'jist', you: 'yuh', here: 'hyur' },
	'en-cockney': { the: 'thuh', nothing: 'nuffin', something: 'sumfin', anything: 'anyfink', everything: 'evryfink', think: 'fink', thing: 'fing', things: 'fings', three: 'free', truth: 'troof', with: 'wiv', other: 'uvver', another: 'anuvver', together: 'togevver', he: 'ee', his: 'iz', him: 'im', have: 'av', has: 'az', had: 'ad', how: 'ow', here: 'ear', who: 'oo', I: 'Oi', my: 'moi', night: 'noight', right: 'roight', like: 'loike', and: 'an', day: 'die', today: 'todie', them: 'em', of: 'ov', your: 'yer', you: 'ya' },
	'en-cape': {},
	'en-NZ': { it: 'ut', is: 'uz', his: 'huz', him: 'hum', this: 'thus', will: 'wull', think: 'thunk', in: 'un', have: 'hev', that: 'thet', and: 'end', yes: 'yiss', them: 'thim', then: 'thin', I: 'Oi', night: 'noight', right: 'roight', like: 'loike' },
	nah: { ...TH_D, ...TH_T, ...EE, very: 'weri', vote: 'wote', voted: 'woted', never: 'newer', have: 'haw', evil: 'eewil', you: 'yo', who: 'ho', two: 'to' }, qu: { ...TH_D, ...TH_T, ...EE, vote: 'wut', very: 'wiri', no: 'nu', not: 'nut', so: 'su', go: 'gu', told: 'tuld', evil: 'iwil', they: 'dey' },
	'en-IE': { the: 'duh', this: 'dis', that: 'dat', they: 'day', them: 'dem', then: 'den', there: 'dare', think: 'tink', thing: 'ting', nothing: 'nuttin', something: 'someting', three: 'tree', with: 'wit', my: 'me', I: 'Oi', night: 'noight', right: 'roight', like: 'loike', mind: 'moind', trust: 'troost', but: 'boot', and: 'an' },
	'en-wales': { you: 'yew', to: 'tew', do: 'dew', who: 'hew', here: 'yur', hear: 'yur', year: 'yur', I: 'Oi', is: 'izz', dead: 'ded', say: 'seh', day: 'deh', they: 'theh', name: 'nehm', make: 'mehk', take: 'tehk' },
	'en-AU': { day: 'die', today: 'todie', say: 'sigh', name: 'nime', take: 'tike', way: 'why', I: 'Oi', like: 'loike', mind: 'moind', night: 'noight', right: 'roight', said: 'sed', no: 'naoh', know: 'naoh', and: 'end', that: 'thet', have: 'hev', do: 'dew', says: 'siz', you: 'yew' },
	'en-ZA': { I: 'Ah', and: 'end', that: 'thet', have: 'hev', had: 'hed', yes: 'yis', night: 'naht', like: 'lahk', mind: 'mahnd', right: 'raht', is: 'uz', it: 'ut', him: 'hum', his: 'huz', will: 'wull', not: 'nawt', they: 'they' }
};
const SCOTS_NOT: Record<string, string> = { do: 'dinnay', does: 'dizznay', did: 'didnay', is: 'izznay', was: 'wizznay', would: 'widnay', could: 'coodnay', has: 'haznay', have: 'havnay' };
/** The habits, for words nobody wrote down above. */
const HABITS: Record<string, [RegExp, string][]> = {
	w: [[/^wh?(?=[aeiou])/, 'v'], [/^qu/, 'kv']], h: [[/^h(?=[aeiou])/, '']], v: [[/v/g, 'b']], f: [[/^f(?=[aeiou])/, 'p']],
	z: [[/^th/, 'z'], [/th$/, 'ss'], [/th/g, 'zz']], d: [[/^th/, 'd'], [/th$/, 't'], [/th/g, 'd']],
	i: [[/^([^aeiou]*)i(?=[^aeiourgh]{1,2}$)(?!n[dg]|ld|gn)/, '$1ee'], [/ing$/, 'eeng']], es: [[/^s(?=[ptkcmnlq])/, 'es']], hard: [[/([^aeiou]|ee|oo|ai|ea)d$/, '$1t'], [/ve$/, 'f']],
	sh: [[/^ch/, 'sh'], [/ch$/, 'sh'], [/^j/, 'zh']], y: [[/^j/, 'y']], in: [[/ing$/, 'in']]
};
const HAS: Record<string, string> = {
	fr: 'z i h sh', de: 'w z hard', nl: 'w d hard', sv: 'w d y', ru: 'w z i hard', kk: 'w d i hard', pl: 'w d i hard', cs: 'w d i', hu: 'w d', ro: 'w d i', it: 'd i h', es: 'd i v es', el: 'i', ja: 'z v', ko: 'd v f',
	'en-scotland': 'in', 'en-north': 'h in', 'en-cockney': 'h in', nah: 'd i', qu: 'd i', 'en-west': 'h in', 'en-south': 'in', 'en-IE': 'd in'
};
const habitsOf = (from: string) => (HAS[from] ?? '').split(' ').flatMap((h) => HABITS[h] ?? []);
export function accented(text: string, from?: string): string {
	const land = !from ? '' : SAYS[from] ? from : SAYS[kin(from)] ? kin(from) : from.split('-')[0], says = SAYS[land];
	if (!says) return text;
	const habits = habitsOf(land);
	if (land === 'en-scotland') text = text.replace(/\b(do|does|did|is|was|would|could|has|have) not\b/gi, (_, v: string) => SCOTS_NOT[v.toLowerCase()]);
	return text.replace(/[\p{L}]+(?:'[a-z]+)?/gu, (w, at: number) => {
		if (Object.hasOwn(says, w)) return says[w];
		const low = w.toLowerCase(), name = w !== low, opens = /(^|[.!?:]\s*)$/.test(text.slice(0, at));
		if (name && !opens) return w;
		if (w !== 'I' && Object.hasOwn(says, low)) return says[low];
		return name || low.length < 4 ? w : habits.reduce((t, [a, b]) => t.replace(a, b), w);
	});
}
/** Those whose own language has no "the" or "a" leave some of them out. */
const NO_THE = new Set(['ru', 'pl', 'cs', 'kk', 'ja', 'ko']);
export const unarticled = (text: string, from?: string): string => {
	if (!from || !NO_THE.has(kin(from))) return text;
	let n = text.length;
	return text.replace(/(^|\s)(the|a|an) (?=\p{L})/giu, (all, gap: string, the: string) => (n++ % 3 === 0 ? all : gap + (the[0] === the[0].toUpperCase() ? '\u0000' : ''))).replace(/\u0000(\p{L})/gu, (_, c: string) => c.toUpperCase());
};

export type Hear = 'none' | 'aloud' | 'all';
/** `loud`: how loud they are to whoever listens, asked again when their turn comes and while they speak. */
interface Line { who: string; text: string; tell: number; loud: () => number; /** Which side of the listener they are on, -1 to 1. */ side?: () => number; /** Being made, in a natural voice. */ made?: number; /** Said by the device after all. */ plain?: boolean }
/** Fainter than this is out of earshot. */
const FAINT = 0.05;

/** Reads lines out one after another. */
export class Speaker {
	private parts = new Map<string, Part>();
	private folk: { id: string; tongue: Tongue }[] = [];
	private queue: Line[] = [];
	private now: Line | null = null;
	private watch: ReturnType<typeof setTimeout> | null = null;
	private accents = true;
	private own = new Map<string, Voice & Own>();
	private cut: (() => void) | null = null;
	/** Natural voices, once they are asked for and have come. */
	readonly natural = new Natural(() => { if (this.natural.state === 'ready') for (const l of this.queue) this.voiced(l); this.changed(); });
	/** Told when the natural voices have come nearer, or are there. */
	changed: () => void = () => {};
	/** How fast the table's time runs: they keep up with it as far as anyone can follow. */
	pace = 1;
	private get synth(): SpeechSynthesis | null { return typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined' ? null : speechSynthesis; }
	/** Whether the device can speak at all. */
	get able() { return !!this.synth || Natural.able; }
	get busy() { return !!this.now || this.queue.length > 0; }
	constructor() {
		// (many browsers only find their voices a moment after they are asked)
		this.synth?.getVoices();
		this.synth?.addEventListener?.('voiceschanged', () => this.recast());
	}
	private recast() { this.parts = castVoices(this.folk, this.synth?.getVoices() ?? [], this.accents); }
	company(folk: { id: string; tongue: Tongue }[], accents: boolean) { this.folk = folk.map(({ id, tongue }) => ({ id, tongue })); this.accents = accents; this.own = natural(folk, accents); this.recast(); }
	/** A browser speaks only once it has been touched: called under a finger, with nothing to say. */
	prime() { this.natural.prime(); const s = this.synth; if (s && !this.now) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; s.speak(u); } }
	/** Begun in a natural voice, if there is one to be had: it is ready by the time its turn comes. */
	private voiced(l: Line) {
		// (a grunt needs no voice, natural or not, wherever the page can make a sound at all)
		if (GRUNTS.has(l.who) && !l.plain) { if (l.made === undefined && typeof AudioContext !== 'undefined') l.made = this.natural.ready(grunt(l.text), GRUNT_RATE); return; }
		const v = this.own.get(l.who); if (this.natural.state === 'ready' && v && l.made === undefined) l.made = this.natural.make(bidden(spoken(unarticled(l.text, v.land)), v), v); }
	say(l: Line) { this.voiced(l); this.queue.push(l); this.next(); }
	hush() { for (const l of this.queue) this.forget(l); this.queue = []; this.now = null; const cut = this.cut; this.cut = null; cut?.(); if (this.watch) clearTimeout(this.watch); this.synth?.cancel(); }
	/** Whoever is speaking has been left behind: they are heard no more, and the next is. */
	heed() { const l = this.now; if (!l || l.loud() > FAINT) return; if (this.watch) clearTimeout(this.watch); this.now = null; const cut = this.cut; this.cut = null; if (cut) cut(); else this.synth?.cancel(); this.next(); }
	private forget(l: Line) { if (l.made !== undefined) this.natural.drop(l.made); }
	private next() {
		const s = this.synth;
		// (they may have walked off, or I have, before their turn came)
		if (!this.now) while (this.queue.length && this.queue[0].loud() <= FAINT) this.forget(this.queue.shift()!);
		if (this.now || !this.queue.length) return;
		const first = this.now = this.queue.shift()!;
		if (first.made !== undefined) {
			this.cut = this.natural.play(first.made, () => first.loud() * level('bots'), first.side ?? (() => 0), (heard) => {
				if (this.now !== first) return;
				this.cut = null; this.now = null;
				// (it could not be made: said by the device after all)
				if (!heard) { first.made = undefined; first.plain = true; this.queue.unshift(first); }
				this.next();
			});
			return;
		}
		if (!s) { this.now = null; this.queue = []; return; }
		const l = first, p: Part = this.parts.get(l.who) ?? { voice: null, pitch: 1, rate: 1 }, u = new SpeechSynthesisUtterance(accented(spoken(unarticled(l.text, p.accent)), p.accent));
		if (p.voice) { u.voice = p.voice as SpeechSynthesisVoice; u.lang = p.voice.lang; } else u.lang = 'en-GB';
		// (an uneasy speaker goes a little high and quick: it is what the others hear too)
		u.pitch = Math.min(2, p.pitch * (1 + 0.1 * l.tell)); u.rate = Math.min(2, p.rate * (1 + 0.1 * l.tell) * (this.pace > 1 ? 1.3 : 1)); u.volume = Math.max(0.15, Math.min(1, l.loud())) * level('bots');
		const over = () => { if (this.now !== l) return; if (this.watch) clearTimeout(this.watch); this.now = null; this.next(); };
		u.onend = over; u.onerror = over;
		// (some never say that they have finished)
		this.watch = setTimeout(() => { if (this.now === l) { s.cancel(); over(); } }, 3500 + l.text.length * 130);
		s.speak(u);
	}
}
