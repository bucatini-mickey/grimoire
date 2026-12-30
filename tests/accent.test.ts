/** accent.test.ts - an accent is in the sounds: everyone from elsewhere has one, and a character's name survives it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACCENTS, accentOf, forKokoro, forPiper, said, signs } from '../src/voice/accent.ts';
import { CAST } from '../src/bots/cast.ts';
import { bidden, natural } from '../src/bots/natural.ts';
import { OWN } from '../src/bots/voices.ts';
import { paced, toned } from '../src/voice/tone.ts';
import { whose } from '../src/bots/speech.ts';

const GB = 'ðɪs vˈɪlɪdʒ wˈɒnts ɹˈɛd fˈaɪə lˈʌv ɡˈeɪm', US = 'ðɪs vˈɪlɪdʒ wˈɑːnts ɹˈɛd fˈaɪɚ lˈʌv ɡˈeɪm';
const heard = (land: string) => said(accentOf(land).from === 'en-us' ? US : GB, land);
test('everyone who comes has an accent written, and nobody from abroad sounds English', () => {
	for (const c of CAST) {
		const land = whose(c.id)[1];
		assert.ok(ACCENTS[land], `${c.id} ${land}`);
		if (!/^en-(GB|US|RP)$/.test(land)) assert.notEqual(heard(land), accentOf(land).from === 'en-us' ? US : GB, land);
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

test('everyone has a voice of their own, the same whoever else is at the table', () => {
	const all = natural(CAST), known = ['mix', 'pitch', 'grit', 'warm', 'speed'] as const;
	for (const c of CAST) assert.ok(OWN.has(c.id), c.id);
	assert.equal(new Set(CAST.map((c) => JSON.stringify(known.map((k) => all.get(c.id)![k])))).size, CAST.length);
	for (const c of CAST) {
		assert.deepEqual(natural([c]).get(c.id), all.get(c.id));
		const [sex] = whose(c.id), v = all.get(c.id)!;
		for (const [n, k] of v.mix) { assert.match(n, /^[abefhijp][mf]_[a-z]+$/); assert.ok(k > 0 && k <= 1); }
		assert.ok(Math.abs(v.mix.reduce((t, [, k]) => t + k, 0) - 1) < 0.02, c.id);
		assert.equal(v.mix[0][0][1], sex, c.id);
	}
});
test('a voice is raised or lowered without hurrying it, and a rough one stays within bounds', () => {
	const rate = 24000, a = Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 200 * i / rate));
	const turns = (x: Float32Array) => { let n = 0; for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) n++; return n / (x.length / rate); };
	assert.equal(toned(a, rate, {}), a);
	const low = toned(a, rate, { pitch: 0.8 }), high = toned(a, rate, { pitch: 1.25 });
	assert.ok(Math.abs(turns(low) - 160) < 3 && Math.abs(turns(high) - 250) < 3);
	assert.ok(Math.abs(low.length / rate * paced(1, { pitch: 0.8 }) - 1.5625) < 0.01);
	for (const x of toned(a, rate, { grit: 1, warm: 1 })) assert.ok(Number.isFinite(x) && Math.abs(x) < 1.2);
	assert.equal(bidden('I know. Do you? Well\u2026 no.', { zeal: true }), 'I know! Do you? Well\u2026 no!');
});

test('the natural voices are never asked of a phone or a tablet', async () => {
	const { onPhone } = await import('../src/bots/natural.ts');
	assert.ok(onPhone({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 }));
	assert.ok(onPhone({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9)', maxTouchPoints: 5 }));
	assert.ok(onPhone({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }));
	assert.ok(!onPhone({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0 }));
	assert.ok(!onPhone({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', maxTouchPoints: 10 }));
});
