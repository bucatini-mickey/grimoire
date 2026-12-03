import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../src/core/script.ts';
import { breakable } from '../src/ui/sheet.ts';

test('every long word in a character\'s name may be broken on a narrow tile', () => {
	for (const c of CATALOG) {
		for (const piece of breakable(c.name).split(/[ \u00ad-]/)) assert.ok(piece.length <= 9, `${c.name}: ${piece}`);
		assert.equal(breakable(c.name).replaceAll('\u00ad', ''), c.name);
	}
});
