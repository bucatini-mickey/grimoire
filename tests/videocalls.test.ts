import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIDEO_KIND, isVideoCall, startVideoLinks } from '../src/town/videocalls.ts';

/** A stand-in for a PeerJS call: what it was made with, whether it was closed, and the handlers put on it. */
function fakeCall(peer: string, metadata?: unknown) {
	const handlers: Record<string, () => void> = {};
	return { peer, metadata, closed: false, close() { this.closed = true; handlers.close?.(); }, on(ev: string, fn: () => void) { handlers[ev] = fn; }, answer() {} };
}
function fakePeer() {
	const made: ReturnType<typeof fakeCall>[] = [];
	return {
		made,
		call(id: string, _stream: unknown, opts?: { metadata?: unknown }) { const c = fakeCall(id, opts?.metadata); made.push(c); return c; },
		on() {}, off() {}
	};
}
const stream = { id: 'camera' } as unknown as MediaStream;

test('a video call is marked as one, so a voice call is never taken for it', () => {
	assert.ok(isVideoCall({ metadata: { kind: VIDEO_KIND } }));
	assert.ok(!isVideoCall({ metadata: undefined }));
	assert.ok(!isVideoCall({ metadata: { kind: 'voice' } }));
});

test('a camera is sent only to those in earshot, and taken down when they are not, or the camera goes', (t) => {
	t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
	const peer = fakePeer();
	const links = startVideoLinks(peer as never, () => true);
	links.update(stream, [{ id: 'near', loud: 0.8 }, { id: 'far', loud: 0 }]);
	assert.deepEqual(peer.made.map((c) => c.peer), ['near'], 'only the one in earshot is rung');
	assert.deepEqual(peer.made[0].metadata, { kind: VIDEO_KIND });
	// (still near a moment later: not rung again)
	t.mock.timers.tick(1000);
	links.update(stream, [{ id: 'near', loud: 0.8 }]);
	assert.equal(peer.made.length, 1);
	// Out of earshot: kept a few seconds, then taken down.
	t.mock.timers.tick(1000);
	links.update(stream, [{ id: 'near', loud: 0 }]);
	assert.ok(!peer.made[0].closed, 'a step away does not hang up');
	t.mock.timers.tick(5000);
	links.update(stream, [{ id: 'near', loud: 0 }]);
	assert.ok(peer.made[0].closed, 'a few quiet seconds later it does');
});

test('at night, out of earshot, the call goes at once; and no camera, no calls', (t) => {
	t.mock.timers.enable({ apis: ['Date'], now: 2_000_000 });
	const peer = fakePeer();
	const links = startVideoLinks(peer as never, () => true);
	links.update(stream, [{ id: 'a', loud: 1 }, { id: 'b', loud: 1 }]);
	assert.equal(peer.made.length, 2);
	links.update(stream, [{ id: 'a', loud: 1 }, { id: 'b', loud: 0, cut: true }]);
	assert.ok(!peer.made[0].closed && peer.made[1].closed, 'only the one cut is hung up on');
	links.update(null, [{ id: 'a', loud: 1 }]);
	assert.ok(peer.made[0].closed, 'the camera off hangs up on everyone');
	// (one whose call came to nothing is not rung again at once)
	links.update(stream, [{ id: 'b', loud: 1 }]);
	assert.equal(peer.made.length, 2);
	t.mock.timers.tick(4000);
	links.update(stream, [{ id: 'b', loud: 1 }]);
	assert.equal(peer.made.length, 3, 'but is, a few seconds on');
});
