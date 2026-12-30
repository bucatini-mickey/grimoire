import test from 'node:test';
import assert from 'node:assert/strict';
import { accented, castVoices, sexOf, spoken, whose } from '../src/bots/speech.ts';
import type { DeviceVoice } from '../src/bots/speech.ts';
import { CAST } from '../src/bots/cast.ts';
import { gather } from '../src/bots/table.ts';

const list = (s: string): DeviceVoice[] => s.split(',').map((x) => { const [name, lang] = x.trim().split('|'); return { name, lang, localService: true }; });
const APPLE = list('Samantha|en-US,Fred|en-US,Albert|en-US,Bells|en-US,Zarvox|en-US,Daniel|en-GB,Karen|en-AU,Moira|en-IE,Rishi|en-IN,Tessa|en-ZA,Eddy (English (UK))|en-GB,Flo (English (UK))|en-GB,Anna|de-DE,Thomas|fr-FR,Am\u00e9lie|fr-CA,Alice|it-IT,Milena|ru-RU,Kyoko|ja-JP,Yuna|ko-KR,Melina|el-GR,Alva|sv-SE,Zuzana|cs-CZ,Ioana|ro-RO,M\u00f3nica|es-ES,Paulina|es-MX,T\u00fcnde|hu-HU');
const WINDOWS = list('Microsoft George - English (United Kingdom)|en-GB,Microsoft Hazel - English (United Kingdom)|en-GB,Microsoft David - English (United States)|en-US,Microsoft Zira - English (United States)|en-US');
const ANDROID = list('English United Kingdom|en_GB,English United States|en_US,German Germany|de_DE,French France|fr_FR');

test('everyone who may come has a voice written for them', () => {
	const none = CAST.filter((c) => JSON.stringify(whose(c.id)) === JSON.stringify(whose('nobody'))).map((c) => c.id);
	assert.deepEqual(none.sort(), ['angel', 'austin', 'barry', 'bronson', 'dagoth', 'faisal', 'falstaff', 'gandalf', 'holmes', 'horatio', 'leto', 'omar', 'samwise', 'waj'].filter((id) => CAST.some((c) => c.id === id)));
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
	assert.deepEqual(['urbain', 'svetlana', 'elisabet', 'holmes'].map((id) => at([id], APPLE).get(id)!.accent), ['fr', 'ru', 'sv', undefined]);
});
test('figures are spoken as words', () => {
	assert.equal(spoken('On night 2 I got a 0; \u201cno\u201d.'), 'On night two I got a zero, no.');
});
test('an accent is a hint: a few words said another way, and the rest left alone', () => {
	assert.equal(accented('I think that he is the Imp.', 'fr'), 'I sink zat ee eez zuh Imp.');
	assert.equal(accented('We will see what Waj wants.', 'de'), 'vee vill see vut Waj wants.');
	assert.equal(accented('This is the Imp.', undefined), 'This is the Imp.');
	assert.equal(accented('This is the Imp.', 'en-IE'), 'This is the Imp.');
	// Everyone from elsewhere has one.
	for (const c of CAST) { const from = whose(c.id)[1]; if (!from.startsWith('en')) assert.notEqual(accented('Is this the one?', from), 'Is this the one?', from); }
});
