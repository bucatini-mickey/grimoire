/** accent.test.ts - an accent is in the sounds: everyone from elsewhere has one, and a character's name survives it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCENTS, accentOf, forKokoro, forPiper, said, signs } from '../src/voice/accent.ts';
import { CAST } from '../src/bots/cast.ts';
import { natural } from '../src/bots/natural.ts';
import { whose } from '../src/bots/speech.ts';

const GB = 'ðɪs vˈɪlɪdʒ wˈɒnts ɹˈɛd fˈaɪə lˈʌv ɡˈeɪm', US = 'ðɪs vˈɪlɪdʒ wˈɑːnts ɹˈɛd fˈaɪɚ lˈʌv ɡˈeɪm';
const heard = (land: string) => said(accentOf(land).from === 'en-us' ? US : GB, land);
test('everyone who comes has an accent written, and nobody from abroad sounds English', () => {
	for (const c of CAST) {
		const land = whose(c.id)[1];
		assert.ok(ACCENTS[land], `${c.id} ${land}`);
		if (land !== 'en-GB' && land !== 'en-US') assert.notEqual(heard(land), accentOf(land).from === 'en-us' ? US : GB, land);
	}
	assert.match(heard('fr'), /ʁ/); assert.match(heard('de'), /^zɪs vˈɪlɪtʃ vˈ/); assert.match(heard('ja'), /ɾ/); assert.match(heard('es'), /^dis bˈ/);
});
test('the Empath is the Empath, whoever says it', () => {
	for (const land of Object.keys(ACCENTS)) for (const s of ['ˈɛmpaθ', 'ˈɛmpæθ', 'ˈɛmpɑːθ', 'ˈɛmpa:θ']) assert.match(said(s, land), /mp.*θ$/, land);
});
test('British is never asked for by the name that keeps the last speaker\u2019s English', () => { for (const a of Object.values(ACCENTS)) assert.notEqual(a.from, 'en-gb'); });
test('a gliding vowel is one sign to both readers', () => {
	const known = Object.fromEntries(['a', 'ɪ', 'aɪ', 'm', 'ʊ', 'oʊ', 'o', 'n'].map((k) => [k, 1]));
	assert.deepEqual(signs(forPiper('aɪm nəʊ'), known), ['aɪ', 'm', 'n', 'oʊ']);
	assert.equal(forKokoro('aɪm nəʊ', 'en-GB'), 'Im nQ');
	assert.doesNotMatch(forPiper(heard('ru') + heard('fr') + heard('ja')), /[rɾʁxɯɕ]/);
});
test('friends sound as they should', () => {
	assert.deepEqual(['maddy', 'ruben', 'lucy', 'onibaba'].map(whose), [['f', 'fr'], ['m', 'en-wales'], ['f', 'en-GB'], ['f', 'ja']]);
	const v = natural(CAST.filter((c) => ['maddy', 'ruben', 'lucy', 'onibaba', 'joan', 'katia'].includes(c.id)));
	assert.equal(new Set([...v.values()].map((x) => JSON.stringify(x.mix))).size, 6);
	assert.match(v.get('onibaba')!.mix[0][0], /^jf_/); assert.equal(v.get('maddy')!.mix[0][0], 'ff_siwis');
});
