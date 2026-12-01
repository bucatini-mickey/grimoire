/**
 * videocalls.ts - a player's camera as plain video, for those who chose to be seen so ("Seen as: video").
 * Like voice.ts it goes directly, phone to phone (WebRTC through PeerJS), and only to those within earshot:
 * a phone sends its camera to the people it can be heard by, and takes down a call a few quiet seconds after
 * they walk off (at once at night, when nothing may carry to one who should not have it). A call carries
 * a mark of its own (metadata kind 'video'), which voice.ts leaves alone. A call is one way: the sender's
 * camera, answered without a camera of the receiver's.
 */
import type { MediaConnection, Peer } from 'peerjs';

/** Someone this phone could be seen by or could see: how loud they are to it (0: out of earshot). */
export interface Earshot {
	id: string;
	loud: number;
	/** Close the call now rather than after a few quiet seconds. */
	cut?: boolean;
}

/** The mark that sets a video call apart from a voice call. */
export const VIDEO_KIND = 'video';
export const isVideoCall = (call: { metadata?: unknown }) => (call.metadata as { kind?: string } | undefined)?.kind === VIDEO_KIND;

interface Out { call: MediaConnection; wanted: number; stream: MediaStream; }
interface In { call: MediaConnection; el: HTMLVideoElement; wanted: number; }

export interface VideoLinks {
	/** Send `stream` (null: none) to those in earshot, take down the calls of those who are not, and keep what is heard. */
	update(stream: MediaStream | null, near: Earshot[]): void;
	/** Their live picture, if one is arriving and has frames. */
	picture(id: string): HTMLVideoElement | null;
	/** Whether a call from them is open (a picture may not have frames yet). */
	has(id: string): boolean;
	stop(): void;
}

/** `accept` says whether a call from this person may be taken now (they are someone this phone can see). */
export function startVideoLinks(peer: Peer, accept: (id: string) => boolean): VideoLinks {
	const out = new Map<string, Out>();
	const into = new Map<string, In>();
	/** Someone whose call came to nothing is not rung again at once. */
	const tried = new Map<string, number>();
	const GRACE = 4000, RETRY = 3000;

	function dropOut(id: string) {
		const o = out.get(id);
		if (!o) return;
		out.delete(id);
		try { o.call.close(); } catch { /* already closed */ }
	}
	function dropIn(id: string) {
		const i = into.get(id);
		if (!i) return;
		into.delete(id);
		try { i.call.close(); } catch { /* already closed */ }
		i.el.srcObject = null;
		i.el.remove();
	}

	const onCall = (call: MediaConnection) => {
		if (!isVideoCall(call)) return;
		if (!accept(call.peer)) { call.close(); return; }
		dropIn(call.peer);
		call.answer();
		const el = document.createElement('video');
		el.muted = true;
		el.playsInline = true;
		// On the page but out of sight: some phone browsers give no frames from a video that is not on it.
		el.setAttribute('aria-hidden', 'true');
		el.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
		document.body.appendChild(el);
		const link: In = { call, el, wanted: Date.now() };
		into.set(call.peer, link);
		call.on('stream', (stream) => { el.srcObject = stream; void el.play().catch(() => {}); });
		call.on('close', () => { if (into.get(call.peer) === link) dropIn(call.peer); });
		call.on('error', () => { if (into.get(call.peer) === link) dropIn(call.peer); });
	};
	peer.on('call', onCall);

	return {
		update(stream, near) {
			const now = Date.now();
			const ids = new Map(near.map((n) => [n.id, n]));
			// Calls out: to everyone in earshot while there is a camera to send; none when there is not (or it is a new one).
			for (const [id, o] of out) if (!stream || o.stream !== stream || !ids.has(id)) dropOut(id);
			for (const n of near) {
				const o = out.get(n.id);
				if (!stream) continue;
				if (n.loud > 0) {
					if (o) { o.wanted = now; continue; }
					if (now - (tried.get(n.id) ?? 0) < RETRY) continue;
					tried.set(n.id, now);
					const call = peer.call(n.id, stream, { metadata: { kind: VIDEO_KIND } });
					const link: Out = { call, wanted: now, stream };
					out.set(n.id, link);
					call.on('close', () => { if (out.get(n.id) === link) out.delete(n.id); });
					call.on('error', () => { if (out.get(n.id) === link) out.delete(n.id); });
				} else if (o && (n.cut || now - o.wanted > GRACE)) dropOut(n.id);
			}
			// Calls in: kept while they are in earshot, a few seconds after, and never at night out of earshot.
			for (const [id, i] of into) {
				const n = ids.get(id);
				if (n && n.loud > 0) { i.wanted = now; continue; }
				if (!n || n.cut || now - i.wanted > GRACE) dropIn(id);
			}
		},
		picture(id) {
			const el = into.get(id)?.el;
			return el && el.readyState >= 2 && el.videoWidth ? el : null;
		},
		has: (id) => into.has(id),
		stop() {
			peer.off('call', onCall);
			for (const id of [...out.keys()]) dropOut(id);
			for (const id of [...into.keys()]) dropIn(id);
		}
	};
}
