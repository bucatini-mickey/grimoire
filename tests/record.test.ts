import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FORMAT, Recorder, RECORD_VERSION, buildFile, fileName, memoryStore, plain, sampler } from '../src/net/record.ts';

let clock = 1_700_000_000_000;
const tick = (ms: number) => { clock += ms; };
const fresh = () => new Recorder(memoryStore(), () => clock, () => 'abc123');

test('a record writes what happens, in order, with times, and keeps it across a reload', async () => {
	const store = memoryStore();
	const r = new Recorder(store, () => clock, () => 'abc123');
	r.begin({ group: 'Swansea', scriptName: 'Trouble Brewing' });
	tick(1500);
	r.add('cmd', { cmds: [{ type: 'begin' }], ok: true });
	tick(2500);
	r.add('in', { from: { name: 'Ada' }, msg: { t: 'done' } });
	await r.flush();
	const [meta] = await r.list();
	assert.equal(meta.entries, 3);
	const entries = await r.entriesOf(meta.id);
	assert.deepEqual(entries.map((e) => [e.k, e.t]), [['sys', 0], ['cmd', 1500], ['in', 4000]]);
	assert.equal(entries[0].ev, 'start');
	// A reload: the record is taken up again, and goes on from where it was.
	const again = new Recorder(store, () => clock, () => 'zzz');
	assert.ok(await again.resume(meta.id));
	tick(1000);
	again.add('lobby', { ev: 'away', who: 'Ada' });
	await again.flush();
	const all = await again.entriesOf(meta.id);
	assert.deepEqual(all.map((e) => e.k), ['sys', 'cmd', 'in', 'sys', 'lobby']);
	assert.equal(all[3].ev, 'resume');
	assert.equal(all[4].t, 5000, 'times run on from the first beginning');
});

test('a long game is kept in many writes and read back whole, in order; one that has ended is not taken up again', async () => {
	const r = fresh();
	r.begin({});
	for (let i = 0; i < 500; i++) { tick(10); r.add('village', { who: 'Ada', ev: 'at', x: i, y: 0 }); if (i % 100 === 99) await r.flush(); }
	await r.flush();
	const [meta] = await r.list();
	assert.equal(meta.entries, 501);
	const entries = await r.entriesOf(meta.id);
	assert.equal(entries.length, 501);
	assert.ok(entries.every((e, i) => i === 0 || e.t >= entries[i - 1].t), 'in order');
	await r.end({ winner: 'good' });
	assert.ok(!r.active);
	assert.equal((await r.list())[0].ended, clock);
	assert.ok(!(await r.resume(meta.id)), 'an ended record stays ended');
});

test('two writers to one game never lose each other\'s entries, and a record in hand is never taken over by a late resume', async () => {
	const store = memoryStore();
	const a = new Recorder(store, () => clock, () => 'aaa');
	const m = a.begin({});
	await a.flush();
	// (a second recorder takes the same game up, and both write: nothing of either is overwritten)
	const b = new Recorder(store, () => clock, () => 'bbb');
	assert.ok(await b.resume(m.id));
	tick(100); a.add('in', { from: 'a' });
	tick(100); b.add('in', { from: 'b' });
	await Promise.all([a.flush(), b.flush()]);
	const kinds = (await a.entriesOf(m.id)).map((e) => e.k + ':' + (e.from ?? e.ev));
	assert.deepEqual(kinds.sort(), ['in:a', 'in:b', 'sys:resume', 'sys:start']);
	// A recorder that already has a record does not let a late resume replace it.
	const c = new Recorder(store, () => clock, () => 'ccc');
	c.begin({});
	assert.ok(!(await c.resume(m.id)));
});

test('nothing is written when there is no record, and a record can be deleted', async () => {
	const r = fresh();
	r.add('cmd', { ok: true });
	assert.deepEqual(await r.list(), []);
	const m = r.begin({});
	await r.flush();
	assert.equal((await r.list()).length, 1);
	await r.remove(m.id);
	assert.deepEqual(await r.list(), []);
	assert.deepEqual(await r.entriesOf(m.id), []);
});

test('what is written is plain data: long texts cut, functions and cycles gone', () => {
	const loop: Record<string, unknown> = {};
	loop.me = loop;
	assert.equal(plain(loop), null, 'a cycle is dropped, not thrown');
	const p = plain({ f: () => 1, text: 'x'.repeat(5000), n: 3 }) as { f?: unknown; text: string; n: number };
	assert.ok(!('f' in p));
	assert.ok(p.text.endsWith('[cut]') && p.text.length < 4100);
	assert.equal(p.n, 3);
});

test('positions are let through one in so many seconds for each player', () => {
	let t = 0;
	const ok = sampler(3000, () => t);
	assert.ok(ok('Ada'));
	t = 1000; assert.ok(!ok('Ada'));
	assert.ok(ok('Bram'), 'each has their own');
	t = 3000; assert.ok(ok('Ada'));
});

test('the file says what it holds, names itself by group, day and script, and carries the whole record', async () => {
	const r = fresh();
	const m = r.begin({ group: 'Swansea Crew', scriptName: 'Trouble Brewing', recorder: 'Jason' });
	r.add('cmd', { cmds: [{ type: 'begin' }], ok: true, events: [{ type: 'night-began' }] });
	r.update({ summary: { players: [{ name: 'Ada', character: 'imp' }] } });
	await r.flush();
	const meta = (await r.list())[0];
	const file = buildFile(meta, await r.entriesOf(m.id), { id: 'trouble-brewing' }, clock);
	assert.equal(file.grimoire_record, RECORD_VERSION);
	assert.equal(file.group, 'Swansea Crew');
	assert.equal(file.recorder, 'Jason');
	assert.equal(file.entries.length, 2);
	assert.deepEqual(file.script, { id: 'trouble-brewing' });
	assert.ok(file.format.about.length > 50 && file.format.entries.cmd.includes('events'));
	assert.match(fileName(meta), /^swansea-crew-\d{4}-\d{2}-\d{2}-\d{4}-trouble-brewing-record\.json$/);
	assert.doesNotThrow(() => JSON.parse(JSON.stringify(file)));
});

test('every kind of entry the app writes is described in the file', () => {
	const kinds = new Set<string>();
	for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((x) => /\.ts$/.test(x))) {
		const code = readFileSync('src/' + f.replace(/\\/g, '/'), 'utf8');
		for (const m of code.matchAll(/\brec\.(?:add|sparsely)\((?:'[^']*', )?'([a-z]+)'/g)) kinds.add(m[1]);
		if (/\brec\.cmd\(/.test(code)) kinds.add('cmd');
		if (/\brec\.villageEvent\(|setVillageRecorder\(/.test(code)) kinds.add('village');
	}
	// (the recorder itself writes the snapshot and the first settings)
	kinds.add('snapshot'); kinds.add('st');
	for (const k of kinds) assert.ok(k in FORMAT.entries, `entry kind "${k}" is not described in the file's format`);
	for (const k of Object.keys(FORMAT.entries)) assert.ok(kinds.has(k), `"${k}" is described but never written`);
});
