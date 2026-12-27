import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookAt, coverPixels } from '../src/ui/cover.ts';

test('the shut book is taller than wide, and whole, on any screen', () => {
	for (const [w, h] of [[122, 264], [130, 184], [320, 200], [427, 240], [240, 320]]) {
		const b = bookAt(w, h);
		assert.ok(b.h > b.w * 1.15, `${w}x${h}: ${b.w}x${b.h}`);
		assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w + 3 <= w && b.y + b.h + 8 <= h, `${w}x${h}`);
		assert.equal(coverPixels(w, h).length, w * h * 4);
	}
});
