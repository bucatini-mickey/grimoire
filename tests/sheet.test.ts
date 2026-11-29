import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import { SECTION_EMBLEMS, scriptEmblem } from '../src/ui/emblem.ts';
import { scriptOfLink, seatsOfLink, sheetFileName, sheetHtml, sheetLink } from '../src/ui/sheet.ts';
import { forTheLiving } from '../src/ui/timer.ts';

test('a script link holds the script, and gives it back', () => {
	for (const id of ['trouble-brewing', G.customScriptId(['washerwoman', 'imp', 'poisoner'], 'Our Game | #1')]) {
		const url = sheetLink('https://example.test/grimoire/', id);
		const hash = url.slice(url.indexOf('#'));
		assert.equal(scriptOfLink(hash), id);
		assert.equal(G.getScript(scriptOfLink(hash)).characters.length, G.getScript(id).characters.length);
	}
	assert.equal(scriptOfLink('#sheet=%'), '');
});

test('the sheet names every character with its ability and the night order, and asks for nothing from anywhere', () => {
	const sc = G.getScript('trouble-brewing');
	const html = sheetHtml(sc, (id) => (id === 'slayer' ? [['#ff0000', '#ff0000', null]] : null));
	for (const c of sc.characters) assert.ok(html.includes(`data-id="${c.id}"`), c.id);
	assert.match(html, /<rect x="0" y="0" width="2" height="1" fill="#ff0000"\/>/);
	assert.match(html, /First night/);
	assert.match(html, /class="hint-tap"/);
	assert.ok(!/\b(src|href)=|url\(|fetch\(|XMLHttpRequest/.test(html), 'it reaches outside itself');
	assert.equal(sheetFileName(sc), 'trouble-brewing-script.html');
});

test('a script’s name cannot write into the sheet', () => {
	const id = G.customScriptId(['washerwoman', 'imp'], '</script><img onerror=alert(1)>"');
	const html = sheetHtml(G.getScript(id), () => null);
	assert.ok(!html.includes('<img'));
	assert.equal(html.match(/<\/script>/g)!.length, 1);
});

test('a link can carry the circle’s names, in order, and gives them back', () => {
	const names = ['Ada', 'Bram, the “tall”', 'Cæl & Co', 'D#rn'];
	const url = sheetLink('https://example.test/grimoire/', 'trouble-brewing', names);
	const hash = url.slice(url.indexOf('#'));
	assert.equal(scriptOfLink(hash), 'trouble-brewing');
	assert.deepEqual(seatsOfLink(hash), ['Ada', 'Bram, the “tal', 'Cæl & Co', 'D#rn']);
	assert.deepEqual(seatsOfLink('#sheet=trouble-brewing'), []);
	assert.deepEqual(seatsOfLink('#sheet=x&seats=%'), []);
});

test('names and notes cannot write into the sheet, and its script is sound', () => {
	const bad = '</script><b>';
	const kept = JSON.stringify({ at: 1, now: 0, cards: {}, players: [{ n: bad, claim: bad, guess: '', marks: [], words: bad + ' /*end*/' }] });
	const html = sheetHtml(G.getScript('trouble-brewing'), () => null, { seats: [bad, 'Bram'], kept, you: 1 });
	assert.equal(html.match(/<\/script>/g)!.length, 1);
	assert.ok(!html.includes('<b>'));
	assert.ok(!/\b(src|href)=|url\(|fetch\(|XMLHttpRequest/.test(html), 'it reaches outside itself');
	assert.doesNotThrow(() => new Function(html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'))));
	assert.doesNotThrow(() => sheetHtml(G.getScript('trouble-brewing'), () => null, { kept: 'not notes' }));
});

test('the day’s clocks shorten as the table thins, between what was set and a minute', () => {
	assert.equal(forTheLiving(300_000, 12, 12), 300_000);
	assert.equal(forTheLiving(300_000, 6, 12), 210_000);
	assert.equal(forTheLiving(300_000, 3, 12), 165_000);
	assert.equal(forTheLiving(90_000, 2, 12), 60_000);
	assert.equal(forTheLiving(45_000, 3, 12), 45_000);
	assert.equal(forTheLiving(300_000, 5, 0), 300_000);
});

test('every script of the book has a stone tile of its own, ten pixels square', () => {
	const ids = [...new Set([...Object.keys(G.SCRIPTS), ...G.LIBRARY.map((e) => e.id)])];
	const seen = new Map<string, string>();
	for (const id of ids) {
		const art = scriptEmblem(id);
		assert.ok(art.length === 10 && art.every((r) => /^[lsgdc]{10}$/.test(r)), id + ' is not a square tile');
		// (what is cut, apart from the stone's grain)
		const key = art.join('').replace(/[^c]/g, '.');
		assert.equal(seen.get(key), undefined, `${id} wears the badge of ${seen.get(key)}`);
		seen.set(key, id);
	}
	for (const art of Object.values(SECTION_EMBLEMS)) assert.ok(art.length === 10 && art.every((r) => /^[lsgdc]{10}$/.test(r)));
	assert.deepEqual(scriptEmblem(G.customScriptId(['imp'], 'Ours')), scriptEmblem(G.customScriptId(['imp', 'chef'], 'Ours')), 'a custom script keeps its badge while its name stays');
});
