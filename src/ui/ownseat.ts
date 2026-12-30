/**
 * ownseat.ts - where the bot tells the story (teller/teller.ts), whoever holds this phone can play as well: their own
 * player's pages, the same as on any other phone, in a frame over the grimoire, joined by a line that never leaves
 * the device. Over it stands one bar, for the few things that are the owner's to do.
 */
import type { HostMsg, PlayerMsg } from '../net/protocol.ts';
import type { HostLink, LinkStatus, PlayerLink } from '../net/link.ts';

export const OWN_PEER = 'p-own-seat';
const quietPeer = (id: string) => ({ id, on() {}, off() {}, call() { return null; }, destroy() {} }) as never;
/** A room with nobody in it but those who are here already. */
export const nowhere = (room: string): HostLink => ({ room, status: 'open', peers: new Map(), peer: quietPeer('nowhere'), send: () => false, retry() {}, close() {} });

const STYLE = `#own{position:fixed;inset:0;z-index:70;display:grid;grid-template:auto minmax(0,1fr)/minmax(0,1fr);background:#1b120d;font:600 16px/1.35 var(--sans,Georgia,serif);color:#eadcbc}
#own[hidden]{display:none}#own iframe,#own .sheet{grid-area:2/1}#own iframe{border:0;width:100%;height:100%;min-height:0;background:#1b120d}
#own .strip{display:flex;align-items:center;gap:10px;padding:max(4px,env(safe-area-inset-top)) 10px 4px 14px;background:#2b1611;min-height:44px;flex:none}
#own .strip span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#own button{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;font-weight:700;background:#54392a;color:#f4e8cc;padding:0 14px;min-height:36px;line-height:36px;box-shadow:inset 0 -3px 0 rgba(0,0,0,.35)}
#own button:focus-visible{outline:3px solid #e8bf5a;outline-offset:2px}#own button.main{background:#a5342a}
#own .sheet{padding:18px;display:flex;flex-direction:column;gap:12px;overflow:auto;width:100%;max-width:560px;margin:0 auto;box-sizing:border-box}#own .sheet[hidden]{display:none}
#own .sheet button{min-height:52px;line-height:1.3;padding:14px}#own .sheet p{margin:0 0 4px}#own .sheet b{font-size:21px}`;

export interface OwnBar { said: string; open: boolean; words: { text: string; big?: boolean }[]; buttons: { label: string; act: () => void; main?: boolean }[]; menu: () => void }
export class OwnSeat {
	readonly link: HostLink;
	private box = document.createElement('div');
	private strip = document.createElement('div');
	private sheet = document.createElement('div');
	private frame: HTMLIFrameElement | null = null;
	private drawn = '';
	private hear: (e: MessageEvent) => void;
	/** `seat`: the name this phone's owner plays under, or nobody. */
	constructor(room: string, seat: string | null, on: (m: PlayerMsg) => void, touched: () => void = () => {}) {
		const peers = new Map(seat ? [[OWN_PEER, { open: true }]] : []);
		this.link = { room, status: 'open', peers: peers as never, peer: quietPeer('own'), retry() {}, close: () => this.shut(),
			send: (to, msg) => { if (to !== OWN_PEER || !this.frame?.contentWindow) return false; this.frame.contentWindow.postMessage({ grimoire: msg }, '*'); return true; } };
		if (!document.getElementById('own-style')) { const s = document.createElement('style'); s.id = 'own-style'; s.textContent = STYLE; document.head.append(s); }
		this.box.id = 'own'; this.strip.className = 'strip'; this.sheet.className = 'sheet';
		this.box.append(this.strip, this.sheet);
		if (seat) {
			this.frame = document.createElement('iframe');
			this.frame.title = 'Your own seat';
			this.frame.allow = 'autoplay';
			this.frame.src = `${location.href.split('#')[0]}#seat=${room}:${encodeURIComponent(seat)}`;
			// (a finger on their page is a finger on this one: a browser lets it speak from then on)
			const f = this.frame;
			f.addEventListener('load', () => { try { for (const k of ['pointerup', 'keydown']) f.contentWindow!.addEventListener(k, touched, true); } catch { /* a page opened as a file */ } });
			this.box.append(this.frame);
		}
		this.hear = (e) => { if (this.frame && e.source === this.frame.contentWindow && e.data?.grimoire) on(e.data.grimoire as PlayerMsg); };
		addEventListener('message', this.hear);
		document.body.append(this.box);
	}
	draw(b: OwnBar) {
		const open = b.open || !this.frame, now = JSON.stringify([b.said, open, b.words, b.buttons.map((x) => x.label)]);
		if (now === this.drawn) return;
		this.drawn = now;
		const button = (label: string, act: () => void, main?: boolean) => { const e = document.createElement('button'); e.textContent = label; if (main) e.className = 'main'; e.addEventListener('click', act); return e; };
		const said = document.createElement('span');
		said.textContent = b.said;
		this.strip.replaceChildren(said, ...(this.frame ? [button(b.open ? 'Back' : 'Game', b.menu)] : []));
		this.sheet.hidden = !open;
		// (hidden, not taken away: a page without a size cannot draw, and froze trying)
		if (this.frame) this.frame.style.visibility = open ? 'hidden' : '';
		this.sheet.replaceChildren(...b.words.map((w) => { const p = document.createElement('p'); p.append(w.big ? Object.assign(document.createElement('b'), { textContent: w.text }) : w.text); return p; }), ...b.buttons.map((x) => button(x.label, x.act, x.main)));
	}
	shut() { removeEventListener('message', this.hear); this.box.remove(); this.frame = null; }
}

/** The other end of it, in the frame. */
export function lineToOwner(on: { message: (m: HostMsg) => void; status: (s: LinkStatus) => void }): PlayerLink {
	const link: PlayerLink = { peer: quietPeer(OWN_PEER), status: 'open', send: (m) => { parent.postMessage({ grimoire: m }, '*'); return true; }, retry() {}, close() {} };
	addEventListener('message', (e) => { if (e.source === parent && e.data?.grimoire) on.message(e.data.grimoire as HostMsg); });
	setTimeout(() => on.status('open'));
	return link;
}
/** Is this page the frame? The room, and the name played under. */
export function seatInFrame(): { room: string; name: string } | null {
	const m = parent !== window ? location.hash.match(/^#seat=([A-Za-z]{4}):(.+)$/) : null;
	return m ? { room: m[1], name: decodeURIComponent(m[2]) } : null;
}
