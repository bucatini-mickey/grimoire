import test from 'node:test';
import assert from 'node:assert/strict';
import { accented, castVoices, sexOf, spoken, unarticled, whose } from '../src/bots/speech.ts';
import type { DeviceVoice } from '../src/bots/speech.ts';
import { CAST } from '../src/bots/cast.ts';
import { gather } from '../src/bots/table.ts';

const list = (s: string): DeviceVoice[] => s.split(',').map((x) => { const [name, lang] = x.trim().split('|'); return { name, lang, localService: true }; });
const APPLE = list('Samantha|en-US,Fred|en-US,Albert|en-US,Bells|en-US,Zarvox|en-US,Daniel|en-GB,Karen|en-AU,Moira|en-IE,Rishi|en-IN,Tessa|en-ZA,Eddy (English (UK))|en-GB,Flo (English (UK))|en-GB,Anna|de-DE,Thomas|fr-FR,Am\u00e9lie|fr-CA,Alice|it-IT,Milena|ru-RU,Kyoko|ja-JP,Yuna|ko-KR,Melina|el-GR,Alva|sv-SE,Zuzana|cs-CZ,Ioana|ro-RO,M\u00f3nica|es-ES,Paulina|es-MX,T\u00fcnde|hu-HU');
const WINDOWS = list('Microsoft George - English (United Kingdom)|en-GB,Microsoft Hazel - English (United Kingdom)|en-GB,Microsoft David - English (United States)|en-US,Microsoft Zira - English (United States)|en-US');
const ANDROID = list('English United Kingdom|en_GB,English United States|en_US,German Germany|de_DE,French France|fr_FR');

test('everyone who may come has a voice written for them', () => {
	const none = CAST.filter((c) => JSON.stringify(whose(c.id)) === JSON.stringify(whose('nobody'))).map((c) => c.id);
	assert.deepEqual(none.sort(), ['angel', 'austin', 'bronson', 'dagoth', 'falstaff', 'gandalf', 'holmes', 'horatio', 'leto'].filter((id) => CAST.some((c) => c.id === id)));
});
test('the names of voices are read for what they are', () => {
	assert.equal(sexOf({ name: 'Google UK English Female', lang: 'en-GB' }), 'f');
	assert.equal(sexOf({ name: 'Google UK English Male', lang: 'en-GB' }), 'm');
	assert.equal(sexOf({ name: 'Am\u00e9lie', lang: 'fr-CA' }), 'f');
	assert.equal(sexOf({ name: 'en-gb-x-rjs-local', lang: 'en-GB' }), 'm');
	assert.equal(sexOf({ name: 'English United Kingdom', lang: 'en_GB' }), null);
});
test('no two at a table sound the same, on any device, and none is a bell', () => {
	for (const voices of [APPLE, WINDOWS, ANDROID, []]) for (const accents of [true, false]) for (let seed = 1; seed < 40; seed++) {
		const folk = gather(12, 'regular', seed).bots.map((b) => CAST.find((c) => c.id === b.mem.folk)!), cast = castVoices(folk, voices, accents), parts = [...cast.values()];
		assert.equal(parts.length, 12);
		for (const p of parts) assert.ok(p.pitch >= 0.45 && p.pitch <= 1.95 && !/Bells|Zarvox|Albert/.test(p.voice?.name ?? ''));
		assert.equal(new Set(parts.map((p) => `${p.voice?.name}|${p.pitch}`)).size, 12, `${voices.length} voices, seed ${seed}`);
		// (always an English voice: a foreign one reads English as its own language)
		assert.ok(parts.every((p) => !p.voice || p.voice.lang.startsWith('en')));
		if (!accents) assert.ok(parts.every((p) => !p.accent));
	}
});
test('a man has a man\u2019s voice and a woman a woman\u2019s where the device has both, and an accent where it has that', () => {
	const at = (ids: string[], v: DeviceVoice[]) => castVoices(ids.map((id) => CAST.find((c) => c.id === id)!), v);
	for (const c of CAST.filter((x) => whose(x.id)[0])) assert.equal(sexOf(at([c.id], WINDOWS).get(c.id)!.voice!), whose(c.id)[0], c.id);
	assert.deepEqual(['holmes', 'alia', 'almalexia'].map((id) => at([id], APPLE).get(id)!.voice!.name), ['Daniel', 'Tessa', 'Moira']);
	assert.deepEqual(['urbain', 'rasputin', 'elisabet', 'holmes'].map((id) => at([id], APPLE).get(id)!.accent), ['fr', 'ru', 'sv', undefined]);
});
test('figures are spoken as words', () => {
	assert.equal(spoken('On night 2 I got a 0; \u201cno\u201d.'), 'On night two I got a zero, no.');
});
test('an accent is a hint: a few words said another way, and the rest left alone', () => {
	assert.equal(accented('I think that he is the Imp.', 'fr'), 'I seenk zat ee eez zuh Imp.');
	assert.equal(accented('We will see what Waj wants.', 'de'), 'vee vill see vut Waj vants.');
	assert.equal(accented('This is the Imp.', undefined), 'This is the Imp.');
	assert.equal(accented('This is the Imp.', 'en-GB'), 'This is the Imp.');
	// Everyone from elsewhere has one.
	for (const c of CAST) { const from = whose(c.id)[1]; if (!from.startsWith('en')) assert.notEqual(accented('Is this the one?', from), 'Is this the one?', from); }
});
test('names are said as their owners would say them', async () => {
	const { phonemize } = await import('phonemizer'), sound = async (s: string) => (await phonemize(spoken(s), 'gmw/en')).join(' ').replace(/[\u02c8\u02cc]/g, '');
	const right: Record<string, RegExp> = {
		'Sister Jeanne': /ʒan$/, 'J\u00e1nos': /^jɑːnɒʃ/, 'Sgt Angel': /^sɑːdʒənt eɪndʒəl$/, 'Dr Evil': /^dɒktə/, 'Wile E': /^waɪli$/, 'La Malinche': /mɑːlɪntʃeɪ$/, Ida: /^iːdə$/, Leland: /^liːlənd$/, Faust: /^faʊst$/, Leto: /^leɪtəʊ$/,
		Viago: /^viːɑːɡəʊ$/, Takeshi: /^takɛʃi$/, Ryuichi: /ɪtʃiː$/, Vivec: /^vɪvɛk$/, Clarice: /iːs$/, 'Raoul Duke': /^ɹahuːl/, 'Rumi\u00f1awi': /njɑːwiː$/, 'Sanj\u016br\u014d': /dʒɔːɹəʊ$/, Zhukov: /^ʒuːkɒf$/, Alia: /^ɑːliə$/,
		Cacklejack: /dʒak$/, Ojo: /^əʊhəʊ$/, Shugenja: /ɡɛnjə$/, 'No Dashii': /daʃiː$/, Elizabeth: /^ɪlɪzəbəθ$/
	};
	for (const [n, r] of Object.entries(right)) assert.match(await sound(n), r, `${n}: ${spoken(n)}`);
	// Nobody is read out letter by letter, nor by number.
	for (const c of CAST) { assert.doesNotMatch(c.name, / [IVX]+$/, c.name); assert.doesNotMatch(await sound(c.name), /ɛs ?dʒiː|dʌbəljuː/, c.name); }
});
test('for the ear: no shouting, no pictures, and other words left as they are', () => {
	assert.equal(spoken('WHO ARE YOU? I AM THE Ravenkeeper.'), 'who are you? I am the Ravenkeeper.');
	assert.equal(spoken('I trust Wile E. Not Ash.'), 'I trust Wily. Not Ash.');
	assert.equal(spoken('Ida\u2019s story has changed \ud83d\ude00'), 'Eeda\'s story has changed ');
});

test('everyone from somewhere is heard to be, on a device with nobody from there; names are left alone', () => {
	const line = 'I do not trust Waj. He says he is the Washerwoman, but the village would have heard of it.';
	for (const land of new Set(CAST.map((c) => whose(c.id)[1]))) {
		const said = accented(line, land);
		if (land === 'en-GB' || land === 'en-US') { assert.equal(said, line, land); continue; }
		const a = line.split(' '), changed = a.filter((w) => !said.split(' ').includes(w)).length;
		assert.ok(changed >= 3 && /\bWaj\b/.test(said) && /\bWasherwoman\b/.test(said), `${land}: ${said}`);
	}
	// A device's own Irish voice needs no such help.
	const at = (id: string, v: DeviceVoice[]) => castVoices([CAST.find((c) => c.id === id)!], v).get(id)!.accent;
	assert.equal(at('almalexia', APPLE), undefined); assert.equal(at('almalexia', WINDOWS), 'en-IE');
});
test('those whose own language has no "the" leave some out, and still make sentences', () => {
	const t = 'The Demon is one of the two. I am the Imp. A story has changed.';
	assert.equal(unarticled(t, 'fr'), t);
	const u = unarticled(t, 'ru'), n = (x: string) => (x.match(/\b(the|a)\b/gi) ?? []).length;
	assert.ok(n(u) < n(t) && n(u) > 0, u); assert.match(u, /^[A-Z]/); assert.doesNotMatch(u, /[.] [a-z]|  |\u0000/);
});
