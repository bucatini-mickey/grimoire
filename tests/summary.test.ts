/**
 * summary.test.ts - a night of recorded games added up: the tally, each person's wins, which games make up "the
 * latest night", and a game kept before outlines existed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineOf, nightOf, recentNight } from '../src/ui/summary.ts';
import type { GameMeta } from '../src/net/record.ts';
import type { Outline } from '../src/core/index.ts';

const player = (seat: number, name: string, alignment: 'good' | 'evil', alive = true, started = 'chef') => ({ seat, name, started, character: started, alignment, alive, traveller: false, fate: alive ? null : { when: 'D1', cause: 'execution' as const } });
const outline = (winner: 'good' | 'evil' | null, days: number, ps: ReturnType<typeof player>[]): Outline => ({ winner, reason: winner ? 'x' : null, nights: days, days, players: ps, rounds: [] });
const meta = (id: string, started: number, o: Outline | null, extra: object = {}): GameMeta => ({ id, started, scriptName: 'Trouble Brewing', entries: 1, summary: o ? { outline: o } : null, ...extra });

const H = 3600_000;
const g1 = meta('a', 1000 * H, outline('good', 3, [player(0, 'Ada', 'good'), player(1, 'Bram', 'evil', false, 'imp'), player(2, 'Cael', 'good', false)]));
const g2 = meta('b', 1001 * H, outline('evil', 2, [player(0, 'Ada', 'evil', true, 'imp'), player(1, 'Bram', 'good'), player(2, 'Cael', 'good', false)]));
const old = meta('c', 900 * H, outline('good', 4, [player(0, 'Zed', 'good')]));
const abandoned = meta('d', 1002 * H, outline(null, 1, [player(0, 'Ada', 'good')]));

test('SUMMARY: the tally and each person\'s wins over a night', () => {
	const n = nightOf([g1, g2], 'Wednesdays');
	assert.equal(n.games.length, 2);
	assert.deepEqual([n.good, n.evil, n.unfinished], [1, 1, 0]);
	const ada = n.people.find((p) => p.name === 'Ada')!;
	assert.deepEqual([ada.games, ada.wins, ada.evilGames, ada.died], [2, 2, 1, 0], 'Ada won on each side');
	const cael = n.people.find((p) => p.name === 'Cael')!;
	assert.deepEqual([cael.games, cael.wins, cael.died], [2, 1, 2]);
	assert.equal(n.longest?.id, 'a');
	assert.equal(n.quickest?.id, 'b');
	assert.ok(n.characters.some((c) => c.id === 'imp' && c.count === 2));
});

test('SUMMARY: the latest night is the finished games within half a day of the newest', () => {
	const ids = recentNight([g1, g2, old, abandoned]).map((m) => m.id).sort();
	assert.deepEqual(ids, ['a', 'b'], 'the old game and the unfinished one are left out');
});

test('SUMMARY: a game kept before outlines still shows who won, from its table and phase', () => {
	const kept = meta('e', 1000 * H, null, { summary: { players: [{ name: 'Ada', character: 'imp', alignment: 'evil', alive: true }, { name: 'Bram', character: 'chef', alignment: 'good', alive: false }], phase: { kind: 'over', winner: 'evil', reason: 'Good was outnumbered.' } } });
	const l = lineOf(kept)!;
	assert.equal(l.winner, 'evil');
	assert.equal(l.players, 2);
	assert.equal(l.alive, 1);
	assert.equal(l.outline, null);
	assert.equal(lineOf(meta('f', 1, null)), null, 'no table: nothing to show');
});
