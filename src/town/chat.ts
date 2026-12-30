/**
 * Typed words in the village, for whoever has no voice or would rather not use it. A line goes to everyone, or to
 * those near: the very people who would hear it spoken (map.ts, loudness). The Storyteller's phone decides who is
 * sent a line, so nothing reaches a phone that may not show it.
 */
import { loudness, type Phase, type Town, type Walker } from './map.ts';

export type Reach = 'all' | 'near';
export const LINE_MAX = 200;
export interface Line { from: string; name: string; text: string; to: Reach; mine: boolean; colour: string }

/** What was typed, as it may be sent: one line, no longer than it should be (nothing: not a line at all). */
export const cleanLine = (x: unknown): string => (typeof x === 'string' ? [...x.replace(/[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]+/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, LINE_MAX).join('') : '');

/** May this be sent now? By night the town sleeps: only the Storyteller speaks to everyone. */
export const maySay = (speaker: Walker, phase: Phase, to: Reach): boolean => to === 'near' || phase !== 'night' || !!speaker.st;

/** Is this line for `reader`? */
export function reads(t: Town, reader: Walker, speaker: Walker, phase: Phase, to: Reach): boolean {
	if (reader.id !== undefined && reader.id === speaker.id) return true;
	return to === 'all' ? maySay(speaker, phase, to) : loudness(t, reader, speaker, phase) > 0.05;
}

/** No more than six lines in eight seconds from one phone. */
export class Pace {
	private at = new Map<string, number[]>();
	ok(id: string, now: number): boolean {
		const recent = (this.at.get(id) ?? []).filter((x) => now - x < 8000);
		if (recent.length < 6) recent.push(now); else { this.at.set(id, recent); return false; }
		this.at.set(id, recent);
		return true;
	}
}

export const CHAT_STYLES = `
#town-ui .chat{position:absolute;right:10px;left:10px;z-index:4;display:flex;flex-direction:column;align-items:flex-end;gap:6px;pointer-events:none}
#town-ui .chat .open{pointer-events:auto;position:relative;min-width:52px;min-height:48px;padding:4px 12px 8px;display:flex;align-items:center;gap:7px;font-size:14px}
#town-ui .chat .open i{position:absolute;right:-2px;top:-2px;min-width:20px;padding:0 5px;font:700 13px/20px var(--sans);text-align:center;background:#a8392c;color:#fff7e4}
#town-ui .chat .peek{display:flex;flex-direction:column;align-items:flex-end;gap:4px;max-width:min(22rem,100%)}
#town-ui .chat p{margin:0;font-size:15px;line-height:1.35;overflow-wrap:anywhere}
#town-ui .chat .peek p{padding:5px 10px 7px;background:rgba(20,14,10,.88);color:var(--bright);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
/* (on a phone, while the council sits, its seats have the room: the last words only, beside the button) */
@media (max-width:699px){#town-ui:has(.council) .chat .peek{position:absolute;right:98px;bottom:0;width:calc(100vw - 118px)}#town-ui:has(.council) .chat .peek p:not(:last-child){display:none}#town-ui:has(.council) .chat .peek p{font-size:13.5px;line-height:1.25;-webkit-line-clamp:2;padding:3px 8px 0;border-bottom:5px solid rgba(20,14,10,.88);background-clip:padding-box}}
#town-ui .chat p b{color:var(--hue)}#town-ui .chat p small{font-size:13px;color:var(--dim)}
#town-ui .chat .box{pointer-events:auto;width:min(26rem,100%);box-sizing:border-box;padding:10px;display:flex;flex-direction:column;gap:8px;background:var(--dock) var(--paper);background-size:192px;box-shadow:inset 0 0 0 3px var(--gold)}
#town-ui .chat .lines{display:flex;flex-direction:column;gap:5px;max-height:min(30vh,13rem);overflow-y:auto;color:var(--bright)}
#town-ui .chat .to{display:flex;gap:6px}#town-ui .chat .to button{flex:1;min-height:44px;font-size:14px;padding:0 8px 4px}#town-ui .chat .to .shut{flex:none;padding:0 12px 4px}
#town-ui .chat form{display:flex;gap:6px;margin:0}
#town-ui .chat input{flex:1;min-width:0;min-height:48px;box-sizing:border-box;padding:0 10px;font:400 16px/1.3 var(--sans);color:var(--bright);background:var(--field);border:3px solid var(--edge);border-radius:0}
#town-ui .chat input:focus-visible{outline:3px solid var(--gold);outline-offset:0}
#town-ui .chat form button{flex:none;min-height:48px;padding:0 14px 4px;font-size:15px}
`;

const PEEK_MS = 8000, KEPT = 60;
const el = (tag: string, cls = '', ...kids: (Node | string | null | false)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };

/** The box itself. It is built once and kept, so that a redraw of the town never takes the words from under a thumb. */
export class ChatBox {
	private e: HTMLElement | null = null;
	private lines: Line[] = [];
	private fresh: { line: Line; until: number }[] = [];
	private unread = 0;
	private open = false;
	private to: Reach = 'near';
	private field!: HTMLInputElement;
	private night = false;
	/** Nobody here reads what is typed (all of them are made up): what is said shows and fades, and there is no box. */
	private quiet = false;
	private at = '';
	private send: (text: string, to: Reach) => boolean;
	private icon: () => Node;
	constructor(send: (text: string, to: Reach) => boolean, icon: () => Node) { this.send = send; this.icon = icon; }

	private build(host: HTMLElement) {
		this.e = el('div', 'chat');
		host.append(this.e);
		this.field = document.createElement('input');
		Object.assign(this.field, { type: 'text', maxLength: LINE_MAX, autocomplete: 'off', enterKeyHint: 'send' });
		this.field.setAttribute('aria-label', 'What to say');
		this.field.onkeydown = (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); this.shut(); } };
		// (over the keyboard of a phone, wherever it puts the page)
		visualViewport?.addEventListener('resize', () => this.lift());
		visualViewport?.addEventListener('scroll', () => this.lift());
		// (a tap on the town puts it away, unless there is something half written in it)
		addEventListener('pointerdown', (ev) => { if (this.open && !this.field.value && !this.e?.contains(ev.target as Node)) this.shut(); }, true);
		this.draw();
	}
	private low = 0;
	private lift() {
		if (!this.e) return;
		const vv = visualViewport, keys = vv && this.open ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0;
		const bottom = Math.max(this.low, keys > 80 ? keys : 0) + 10 + 'px';
		if (bottom !== this.at) { this.at = bottom; this.e.style.bottom = bottom; }
	}
	private said(l: Line): HTMLElement {
		const b = el('b', '', l.mine ? 'You' : l.name), p = el('p', '', b, el('small', '', l.to === 'all' ? ' to everyone' : ' nearby'), ': ' + l.text);
		p.style.setProperty('--hue', l.colour);
		return p;
	}
	private tap(label: string, act: () => void, on = false, cls = ''): HTMLButtonElement {
		const b = document.createElement('button');
		b.type = 'button'; b.textContent = label; b.className = cls; b.setAttribute('aria-pressed', String(on));
		b.onclick = act;
		return b;
	}
	private draw() {
		const e = this.e;
		if (!e) return;
		if (!this.open) {
			const b = document.createElement('button');
			b.type = 'button'; b.className = 'open'; b.append(this.icon(), 'Type');
			b.setAttribute('aria-label', this.unread ? `Type a message, ${this.unread} unread` : 'Type a message');
			if (this.unread) b.append(el('i', '', this.unread > 9 ? '9+' : String(this.unread)));
			b.onclick = () => this.show();
			const peek = el('div', 'peek', ...this.fresh.map((f) => this.said(f.line)));
			peek.setAttribute('role', 'status');
			e.replaceChildren(peek, ...(this.quiet ? [] : [b]));
			return;
		}
		const focused = document.activeElement === this.field, list = el('div', 'lines', ...this.lines.map((l) => this.said(l)));
		list.setAttribute('role', 'log');
		const to: Reach = this.night ? 'near' : this.to, pick = (r: Reach) => () => { this.to = r; this.draw(); this.field.focus(); };
		const x = this.tap('Close', () => this.shut(), false, 'shut');
		x.removeAttribute('aria-pressed');
		const all = this.tap('Everyone', pick('all'), to === 'all');
		all.disabled = this.night;
		this.field.placeholder = to === 'all' ? 'The whole town reads this' : 'Only those in earshot read this';
		const form = document.createElement('form'), go = document.createElement('button');
		go.type = 'submit'; go.textContent = 'Send';
		form.append(this.field, go);
		form.onsubmit = (ev) => {
			ev.preventDefault();
			const text = cleanLine(this.field.value);
			// (what could not be sent is kept, to try again)
			if (text && this.send(text, to)) this.field.value = '';
			this.field.focus();
		};
		e.replaceChildren(el('div', 'box', this.lines.length > 0 && list, el('div', 'to', this.tap('Nearby', pick('near'), to === 'near'), all, x), form));
		list.scrollTop = list.scrollHeight;
		if (focused) this.field.focus();
	}
	show() { if (!this.e) return; this.open = true; this.unread = 0; this.fresh = []; this.draw(); this.lift(); this.field.focus(); }
	shut() { this.open = false; this.field.blur(); this.draw(); this.lift(); }
	/** A line has come. `seen`: it is over its speaker's head already, on this very screen. */
	add(l: Line, seen: boolean) {
		this.lines = [...this.lines, l].slice(-KEPT);
		if (!this.open && !l.mine) {
			this.unread++;
			if (!seen) { this.fresh = [...this.fresh, { line: l, until: performance.now() + PEEK_MS }].slice(-3); setTimeout(() => this.fade(), PEEK_MS + 50); }
		}
		this.draw();
	}
	private fade() { const n = this.fresh.length; this.fresh = this.fresh.filter((f) => f.until > performance.now()); if (this.fresh.length !== n) this.draw(); }
	/** Everything lately said to everyone, or in earshot. */
	get heard() { return this.lines; }
	/** Another game, or another village: nothing said in the last one is kept. */
	clear() { this.lines = []; this.fresh = []; this.unread = 0; this.open = false; if (this.e) { this.field.value = ''; this.draw(); } }
	/** Stand over what is at the foot of the town. */
	place(host: HTMLElement, low: number, right: number, night: boolean, quiet = false) {
		if (!this.e) this.build(host);
		this.low = low;
		if (night !== this.night || quiet !== this.quiet) { this.night = night; this.quiet = quiet; if (quiet) this.open = false; this.draw(); }
		this.e!.style.right = right + 10 + 'px';
		this.lift();
	}
}
