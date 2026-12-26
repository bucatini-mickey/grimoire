import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/index.ts';
import { controlStyles } from '../src/ui/controls.ts';
import { SECTION_EMBLEMS, scriptEmblem } from '../src/ui/emblem.ts';
import { scriptOfLink, seatsOfLink, sheetFileName, sheetHtml, sheetLink } from '../src/ui/sheet.ts';
import { extend, forTheLiving, justRanOut, newTimer, pause, restart, runKey, start, stepLength } from '../src/ui/timer.ts';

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
	// (hints are asked for one character at a time, and marks are made round the circle only)
	assert.ok(!/Show hints|data-mark="|class="mark"/.test(html));
	for (const team of ['townsfolk', 'outsider', 'minion', 'demon']) assert.ok(html.includes(`<button type="button" class="${team}" data-team="${team}"`), team);
	assert.ok(!html.includes('data-team="traveller"'), 'no tab for a team the script has none of');
	// (headed with a painted initial; dark, with the book's vellum for daylight, whatever the phone prefers)
	assert.match(html, /<h1 class="lined" aria-label="Trouble Brewing"><svg [^>]*class='initial'/);
	assert.match(html, /<span>rouble Brewing<\/span>/);
	assert.ok(!html.includes('prefers-color-scheme') && html.includes('url("data:image/svg+xml,'));
	assert.ok(!/\b(src|href)=|url\((?!"data:)|fetch\(|XMLHttpRequest/.test(html), 'it reaches outside itself');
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
	assert.ok(!/\b(src|href)=|url\((?!"data:)|fetch\(|XMLHttpRequest/.test(html), 'it reaches outside itself');
	assert.doesNotThrow(() => new Function(html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'))));
	assert.doesNotThrow(() => sheetHtml(G.getScript('trouble-brewing'), () => null, { kept: 'not notes' }));
});

test('the day’s clocks, if asked, shorten as the table thins, between what was set and a minute', () => {
	assert.equal(forTheLiving(300_000, 12, 12), 300_000);
	assert.equal(forTheLiving(300_000, 6, 12), 210_000);
	assert.equal(forTheLiving(300_000, 3, 12), 165_000);
	assert.equal(forTheLiving(90_000, 2, 12), 60_000);
	assert.equal(forTheLiving(45_000, 3, 12), 45_000);
	assert.equal(forTheLiving(5_000, 3, 12), 5_000);
	assert.equal(forTheLiving(300_000, 5, 0), 300_000);
});

test('a clock is found to have just run out once, and again if given more time or started again', () => {
	const t = start(newTimer(5_000), 1_000);
	assert.ok(!justRanOut(t, 5_999));
	assert.ok(justRanOut(t, 6_000) && justRanOut(t, 12_000));
	assert.ok(!justRanOut(t, 60_000), 'long over: nothing to ring for');
	assert.ok(!justRanOut(pause(t, 6_500), 6_600), 'a stopped clock says nothing');
	assert.equal(runKey(t), runKey(start(t, 7_000)));
	assert.notEqual(runKey(t), runKey(extend(t, 30_000, 7_000)));
	assert.notEqual(runKey(t), runKey(restart(t, 7_000)));
});

test('a length steps down to five seconds and back up the same way', () => {
	const down: number[] = [180_000];
	while (down.at(-1)! > 5_000) down.push(stepLength(down.at(-1)!, -1, 60_000));
	assert.deepEqual(down.map((v) => v / 1000), [180, 120, 60, 45, 30, 15, 10, 5]);
	assert.equal(stepLength(5_000, -1, 60_000), 5_000);
	const up = [5_000];
	while (up.at(-1)! < 180_000) up.push(stepLength(up.at(-1)!, 1, 60_000));
	assert.deepEqual(up, [...down].reverse());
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

test('what the sheet does is written into it whole, and uses nothing outside itself', () => {
	const html = sheetHtml(G.getScript('trouble-brewing'), () => null, { seats: ['Ada', 'Bram'] });
	const code = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'));
	// (a saved copy writes the notes over the last such mark: the page's own code must not hold one after it)
	assert.ok(code.lastIndexOf('/*kept*/') > code.indexOf('"roster"'));
	assert.equal(code.indexOf('/*end*/', code.lastIndexOf('/*kept*/')), code.lastIndexOf('/*end*/'));
	// Notes in the older shape (a box of words to each player) are handed in as they were: the page reads them line by line.
	const old = JSON.stringify({ at: 1, now: 3, players: [{ n: 'Ada', words: 'N1 saw a pair\nD2 lied' }] });
	assert.ok(sheetHtml(G.getScript('trouble-brewing'), () => null, { kept: old }).includes('N1 saw a pair\\nD2 lied'));
	// Everything it looks for by name is on the page.
	for (const m of code.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${m[1]}"`), m[1]);
	for (const v of ['table', 'notes', 'who', 'more']) assert.ok(html.includes(`data-view="${v}"`), v);
});

test('the controls’ buttons are big enough to press', () => {
	const css = controlStyles();
	assert.match(css, /\.gc button\{[^}]*min-height:50px;min-width:44px/);
	for (const m of css.matchAll(/button[^{]*\{[^}]*min-height:(\d+)px/g)) assert.ok(Number(m[1]) >= 44, m[0]);
});
