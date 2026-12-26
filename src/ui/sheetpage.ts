/**
 * sheetpage.ts - what the script sheet (sheet.ts) does once it is open: the circle, a reader's own notes,
 * the nominations they saw, and the characters. `sheetPage` is written into the page as its own words
 * (Function.toString), so it may use NOTHING outside itself but its argument and the browser.
 *
 * Notes are one list, each stamped with the night or day it was written and naming who it is about, so the
 * same line is read under each player and in the order things happened. A claim, a death and a nomination
 * write their own line. Everything stays on the reader's device; nothing is filled in from the game.
 */

/** What the page is given. Everything in it is plain data. */
export interface SheetData {
	key: string;
	file: string;
	seats: string[];
	you: number;
	/** The script's characters in the page's order. */
	roster: { id: string; name: string; /** The name with its long words ready to break. */ show: string; team: string; evil: boolean }[];
	teams: [string, string][];
	/** Mark, its label, its sign. */
	marks: [string, string, string][];
	icons: Record<string, string>;
	/** Notes as kept in the file, if any. */
	kept: unknown;
}

export function sheetPage(D: SheetData): void {
	interface Player { id: number; n: string; claim: string; guess: string; marks: string[] }
	/** One thing written down. `k`: a note, or a line the page wrote for a claim, a death or a nomination. */
	interface Line { w: number; k: 'note' | 'claim' | 'dead' | 'nom'; p: number[]; t: string; votes?: number[] }
	interface Kept { at: number; now: number; you: number; day: boolean; players: Player[]; log: Line[] }
	type Child = Node | string | null | false | undefined;

	// (the page as it came, before anything below changes it: a saved copy is this, with the notes written in)
	const PRISTINE = '<!doctype html>\n' + document.documentElement.outerHTML;
	const MAX_PLAYERS = 20, MAX_LOG = 400, MAX_WORDS = 240;
	const INKS = [['#e8be60', '#1b1512'], ['#6f9fd0', '#1b1512'], ['#c4a2cc', '#1b1512'], ['#abbd84', '#1b1512'], ['#f08866', '#1b1512'], ['#e2dcc8', '#1b1512'], ['#3d6590', '#ffffff'], ['#a8392c', '#ffffff']];
	const framed = window.parent !== window;
	const $ = (id: string) => document.getElementById(id)!;
	const all = (q: string, from: ParentNode = document) => Array.from(from.querySelectorAll<HTMLElement>(q));

	// ---- making things ----
	function make(tag: string, cls = '', ...kids: Child[]): HTMLElement {
		const e = document.createElement(tag);
		if (cls) e.className = cls;
		for (const k of kids) if (k) e.append(k);
		return e;
	}
	function icon(name: string): HTMLElement {
		const s = make('span');
		s.style.display = 'contents';
		s.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + D.icons[name] + '</svg>';
		return s;
	}
	/** A button. `on` true or false makes it one that stays pressed; `key` finds it again after a redraw. */
	function button(label: Child | Child[], act: () => void, o: { cls?: string; aria?: string; on?: boolean; off?: boolean; key?: string } = {}): HTMLButtonElement {
		const b = make('button', o.cls ?? '', ...(Array.isArray(label) ? label : [label])) as HTMLButtonElement;
		b.type = 'button';
		if (o.aria) b.setAttribute('aria-label', o.aria);
		if (o.on !== undefined) b.setAttribute('aria-pressed', String(o.on));
		b.disabled = !!o.off;
		b.dataset.key = o.key ?? o.aria ?? b.textContent ?? '';
		b.onclick = act;
		return b;
	}
	const row = (...kids: Child[]) => make('div', 'row', ...kids);
	function field(label: string, hold: { v: string }, placeholder: string, enter: () => void, max: number, key: string): HTMLInputElement {
		const i = make('input') as HTMLInputElement;
		i.value = hold.v; i.placeholder = placeholder; i.maxLength = max; i.autocomplete = 'off'; i.dataset.key = key;
		i.setAttribute('aria-label', label); i.setAttribute('enterkeyhint', 'done');
		i.oninput = () => { hold.v = i.value; };
		i.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); enter(); } };
		return i;
	}

	// ---- what is kept ----
	const text = (x: unknown, max: number) => (typeof x === 'string' ? x : '').replace(/\s+/g, ' ').trim().slice(0, max);
	const whole = (x: unknown, low: number, high: number) => Math.min(high, Math.max(low, Math.floor(Number(x)) || 0));
	const blank = (n: string, id: number): Player => ({ id, n, claim: '', guess: '', marks: [] });
	/** Notes from the file or from this device; whatever is not of the shape is dropped. A page of the older sort (a box of words to each player) is read line by line. */
	function read(raw: unknown): Kept | null {
		const x = raw as Record<string, unknown> | null;
		if (!x || typeof x !== 'object' || !Array.isArray(x.players)) return null;
		const known = new Set(D.marks.map((m) => m[0])), used = new Set<number>(), log: Line[] = [];
		const players = (x.players as Record<string, unknown>[]).slice(0, MAX_PLAYERS).map((q, i): Player => {
			const p = q ?? {};
			let id = typeof p.id === 'number' && Number.isInteger(p.id) && p.id >= 0 && !used.has(p.id) ? p.id : i;
			while (used.has(id)) id++;
			used.add(id);
			for (const line of (typeof p.words === 'string' ? p.words : '').split('\n')) {
				const at = /^\s*([ND])(\d{1,2})\s+(.*)$/.exec(line), t = text(at ? at[3] : line, MAX_WORDS);
				if (t) log.push({ w: at ? whole((Number(at[2]) - 1) * 2 + (at[1] === 'D' ? 1 : 0), 0, 60) : -1, k: 'note', p: [id], t });
			}
			return { id, n: text(p.n, 14) || 'Player ' + (i + 1), claim: text(p.claim, 30), guess: text(p.guess, 30), marks: (Array.isArray(p.marks) ? p.marks.map(String) : []).filter((m, j, a) => known.has(m) && a.indexOf(m) === j) };
		});
		const ids = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter((n, i, a) => used.has(n) && a.indexOf(n) === i) : []);
		for (const l of (Array.isArray(x.log) ? x.log : []) as Record<string, unknown>[]) {
			if (!l || typeof l !== 'object') continue;
			const k = l.k === 'claim' || l.k === 'dead' || l.k === 'nom' ? l.k : 'note', w = Math.max(-1, Math.min(60, Math.floor(Number(l.w)) || 0));
			// (a nomination names two, who may be the same player)
			const p = k === 'nom' ? (Array.isArray(l.p) ? l.p.map(Number).slice(0, 2) : []) : ids(l.p);
			if (k === 'nom' ? p.length === 2 && p.every((n) => used.has(n)) : true) log.push({ w, k, p, t: text(l.t, MAX_WORDS), ...(k === 'nom' ? { votes: ids(l.votes) } : {}) });
		}
		return { at: Number(x.at) || 0, now: whole(x.now, 0, 60), you: typeof x.you === 'number' ? Math.floor(x.you) : D.you, day: x.day === true, players, log: log.slice(0, MAX_LOG) };
	}
	let mine: unknown = null;
	try { mine = JSON.parse(localStorage.getItem(D.key) || 'null'); } catch { /* nothing kept here */ }
	const filed = read(D.kept), here = read(mine);
	let S: Kept = (filed && here ? (here.at > filed.at ? here : filed) : filed ?? here) ?? { at: 0, now: 0, you: D.you, day: false, players: D.seats.map(blank), log: [] };
	const past: string[] = [];
	function store() {
		S.at = Date.now();
		const s = JSON.stringify(S);
		try { localStorage.setItem(D.key, s); } catch { /* this page only */ }
		if (framed) window.parent.postMessage({ grimoire: 'sheet-notes', kept: s }, '*');
	}
	/** Change what is kept, so that it can be undone. */
	function change(f: () => void) {
		past.push(JSON.stringify(S));
		if (past.length > 50) past.shift();
		f(); store(); draw();
	}
	function undo() {
		const was = past.pop();
		if (!was) return;
		S = read(JSON.parse(was))!;
		if (U.seat !== null && !byId(U.seat)) U.seat = null;
		U.edit = null; U.nom = null;
		store(); draw();
	}

	// ---- what is on show ----
	const U = {
		view: 'table', seat: null as number | null, pick: null as null | 'claim' | 'guess', seatTools: false,
		nom: null as null | { by: number | null; to: number | null; counting: boolean; votes: number[] },
		adding: false, askYou: true, open: null as Line | null, edit: null as Line | null, reading: null as HTMLElement | null, sure: '',
		note: { v: '' }, name: { v: '' }, rename: { v: '' }
	};
	const byId = (id: number) => S.players.find((p) => p.id === id);
	const nm = (id: number) => byId(id)?.n ?? '?';
	const isYou = (p: Player) => S.players[S.you] === p;
	const has = (p: Player, m: string) => p.marks.includes(m);
	const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
	const when = (w: number) => { const n = Math.floor(w / 2) + 1; return w < 0 ? 'Before the game' : (w % 2 ? 'Day ' : 'Night ') + (WORDS[n - 1] ?? n); };
	const charOf = (name: string) => D.roster.find((c) => c.name === name);
	const shown = (name: string) => charOf(name)?.show ?? name;
	const alive = () => S.players.filter((p) => !has(p, 'dead')).length;
	const namesOf = (ids: number[]) => ids.map(nm).join(', ');

	/** A player's picture: the character's portrait, or the letter of their name on a colour of their own, as in the village. */
	function face(p: Player | null, character: string): Node {
		const c = character ? charOf(character) : undefined;
		const drawn = c && document.querySelector('#who .card[data-id="' + c.id + '"] .pic');
		if (drawn) { const pic = drawn.cloneNode(true) as HTMLElement; pic.removeAttribute('width'); return pic; }
		const l = make('span', 'letter', p ? ([...p.n][0] ?? '?').toUpperCase() : '?'), ink = p ? INKS[p.id % INKS.length] : ['var(--rule)', 'var(--ink)'];
		l.style.background = ink[0]; l.style.color = ink[1]; l.setAttribute('aria-hidden', 'true');
		return l;
	}

	// ---- writing ----
	/** Names that are words too: these count as a name only with their capital. */
	const COMMON = new Set(['will', 'mark', 'may', 'art', 'grace', 'hope', 'rose', 'bill', 'pat', 'sue', 'rob', 'drew', 'faith', 'joy', 'dawn', 'ray', 'an', 'so', 'max', 'chase', 'grant', 'frank', 'jack', 'ash', 'eve', 'penny', 'sky', 'miles', 'chance']);
	/** The players a line speaks of, by their names in it. */
	function named(words: string): number[] {
		const letter = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c), low = words.toLowerCase();
		return S.players.filter((p) => {
			const strict = COMMON.has(p.n.toLowerCase()), name = strict ? p.n : p.n.toLowerCase(), hay = strict ? words : low;
			for (let i = hay.indexOf(name); i >= 0; i = hay.indexOf(name, i + 1)) if (!letter(hay[i - 1]) && !letter(hay[i + name.length])) return true;
			return false;
		}).map((p) => p.id);
	}
	function write() {
		const t = text(U.note.v, MAX_WORDS), about = U.seat;
		if (!t) return;
		const p = named(t);
		if (about !== null && !p.includes(about)) p.unshift(about);
		const line = U.edit;
		if (!line && S.log.length >= MAX_LOG) return;
		U.note.v = ''; U.edit = null; U.open = null;
		change(() => { if (line) { line.t = t; line.p = [...new Set([...p, ...line.p.filter((id) => id === about)])]; } else S.log.push({ w: S.now, k: 'note', p, t }); });
	}
	/** The line the page writes for a claim or a death: one of each to a player and a night or day, so a slip put right leaves no trace. */
	function auto(k: 'claim' | 'dead', id: number, t: string) {
		S.log = S.log.filter((l) => !(l.k === k && l.w === S.now && l.p[0] === id));
		if (t && S.log.length < MAX_LOG) S.log.push({ w: S.now, k, p: [id], t });
	}
	function setClaim(p: Player, name: string) {
		p.claim = name;
		auto('claim', p.id, name);
	}
	function mark(p: Player, m: string) {
		const on = !has(p, m), other = m === 'suspect' ? 'trust' : m === 'trust' ? 'suspect' : '';
		p.marks = p.marks.filter((x) => x !== m && !(on && x === other));
		if (on) p.marks.push(m);
		if (m === 'dead') { auto('dead', p.id, on ? 'died' : ''); if (!on) p.marks = p.marks.filter((x) => x !== 'spent'); }
	}
	/** A line in words, as read under player `id` (or in the whole list). */
	function told(l: Line): string {
		if (l.k === 'note') return l.t;
		const who = l.p[0] !== undefined && byId(l.p[0]) ? nm(l.p[0]) : 'Someone';
		if (l.k === 'claim') return who + (l.p[0] === S.players[S.you]?.id ? ' (you) told people ' : ' claims ') + l.t;
		if (l.k === 'dead') return who + ' died';
		const n = l.votes?.length ?? 0;
		return who + ' nominated ' + (l.p[0] === l.p[1] ? 'themself' : nm(l.p[1])) + '. ' + (n ? n + (n === 1 ? ' vote: ' : ' votes: ') + namesOf(l.votes!) : 'No votes');
	}
	const touches = (l: Line, id: number) => l.p.includes(id) || !!l.votes?.includes(id);

	/** The box a note is written in. */
	function composer(placeholder: string): HTMLElement {
		return row(field(U.edit ? 'Change the note' : 'Write a note', U.note, placeholder, write, MAX_WORDS, 'note'), button(U.edit ? 'Save' : 'Add', write, { cls: 'gold add' }));
	}
	/** Lines newest first under their night or day; a tap on one offers to change it or rub it out. */
	function lines(list: Line[]): HTMLElement {
		const box = make('div', 'lines');
		let last = NaN;
		// (in order of when, then of writing)
		for (const l of list.map((x, i) => [x, i] as const).sort((a, b) => b[0].w - a[0].w || b[1] - a[1]).map((x) => x[0])) {
			if (l.w !== last) box.append(make('h3', '', when(l.w)));
			last = l.w;
			const dots = make('span', 'dots', ...[...new Set([...l.p])].slice(0, 3).map((q) => { const p = byId(q); return p ? face(p, '') : null; }));
			const b = button([dots, make('span', '', told(l))], () => { U.open = U.open === l ? null : l; U.sure = ''; draw(); }, { cls: 'line ' + l.k, key: 'line' + S.log.indexOf(l) });
			b.setAttribute('aria-expanded', String(U.open === l));
			box.append(b);
			if (U.open === l) box.append(row(
				l.k === 'note' && button('Change', () => { U.edit = l; U.note.v = l.t; U.open = null; draw(); focus('note'); }),
				button('Rub out', () => { U.open = null; change(() => { S.log = S.log.filter((x) => x !== l); }); })));
		}
		return box;
	}
	function focus(key: string) { const e = all('[data-key]').find((x) => x.dataset.key === key && x.offsetParent); e?.focus({ preventScroll: false }); }

	// ---- the table ----
	function drawTable() {
		const v = $('table'), n = S.players.length, N = U.nom;
		v.textContent = '';
		const area = make('div', 'area'), ring = make('div', 'ring gc-ring');
		area.append(ring);
		v.append(area, dock());
		if (!n) { ring.append(make('p', 'small empty', 'Add everyone in seating order, clockwise. Then tap a player to write down what they claim.')); return; }
		// Evenly spaced by the length round an oval a little square at the shoulders, so seats have room at its top and foot.
		const many = n > 11, W = area.clientWidth || 360, H = Math.max(area.clientHeight - 4, Math.min(n * (many ? 42 : 52), 960), 330);
		ring.style.height = H + 'px'; ring.classList.toggle('many', many);
		const swell = (x: number) => (x < 0 ? -1 : 1) * Math.pow(Math.abs(x), 0.6);
		const rx = Math.min(W / 2 - (many ? 36 : 46), 300), top = 42, foot = many ? 58 : 74, ry = (H - top - foot) / 2, cy = top + ry, pts: number[][] = [];
		let len = 0;
		for (let i = 0; i <= 720; i++) {
			const t = (i / 720) * 2 * Math.PI, x = rx * swell(Math.sin(t)), y = -ry * swell(Math.cos(t));
			if (i) len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
			pts.push([x, y, len]);
		}
		const need = Math.ceil(alive() / 2), mid = make('div', 'middle');
		if (N?.counting) mid.append(make('b', '', String(N.votes.length)), make('span', 'small', need + ' needed'));
		else mid.append(make('b', '', alive() + ' alive'), make('span', 'small', need + (need === 1 ? ' vote' : ' votes') + ' to execute'));
		ring.append(mid);
		S.players.forEach((p, k) => {
			// the reader sits at six o'clock; with no seat said to be theirs, the first is just clockwise of there
			const from = S.you >= 0 && S.you < n ? 0.5 - S.you / n : 0.5 + 0.5 / n, at = (((from + k / n) % 1) + 1) % 1;
			let j = 0;
			while (j < 720 && pts[j][2] < len * at) j++;
			const dead = has(p, 'dead'), up = !!N?.votes.includes(p.id), chosen = N && (N.by === p.id || N.to === p.id);
			const sign = N ? (up ? '\u2191' : N.by === p.id ? '1' : N.to === p.id ? '2' : '')
				: D.marks.filter((m) => has(p, m[0]) && !['suspect', 'trust', 'dead', 'spent'].includes(m[0])).map((m) => m[2]).join('');
			const doubled = !!p.claim && S.players.some((q) => q !== p && q.claim === p.claim);
			// (your own character is never on the circle, where a neighbour might read it: only what you have told people)
			const under = p.claim ? make('span', 'under' + (charOf(p.claim)?.evil ? ' evil' : ''), shown(p.claim)) : isYou(p) ? make('span', 'under dim', 'You') : null;
			const line2 = dead ? make('span', 'under dim', has(p, 'spent') ? 'No vote left' : 'One vote left') : !isYou(p) && p.guess && p.guess !== p.claim ? make('span', 'under dim', '? ' + shown(p.guess)) : doubled ? make('span', 'under evil', 'Double claim') : null;
			const frame = make('span', 'frame', face(p, p.claim));
			const said = [p.n, isYou(p) ? 'you' : '', p.claim ? 'claims ' + p.claim : '', p.guess && !isYou(p) ? 'you think ' + p.guess : '', ...D.marks.filter((m) => has(p, m[0])).map((m) => m[1]), up ? 'hand up' : ''].filter(Boolean).join(', ');
			const seat = button([frame, sign ? make('span', 'badge' + (up || (N && N.to === p.id) ? ' red' : ''), sign) : null, make('span', 'name', p.n), under, line2], () => tapSeat(p),
				{ cls: ['seat', has(p, 'suspect') ? 'suspect' : '', has(p, 'trust') ? 'trust' : '', dead ? 'gone' : '', chosen || up || U.seat === p.id ? 'on' : ''].join(' '), aria: said, key: 'seat' + p.id });
			if (N?.counting) seat.setAttribute('aria-pressed', String(up));
			seat.style.left = W / 2 + pts[j][0] + 'px'; seat.style.top = cy + pts[j][1] + 'px';
			ring.append(seat);
		});
	}
	function tapSeat(p: Player) {
		const N = U.nom;
		if (!N) {
			if (U.askYou && S.you < 0 && !U.adding) { change(() => { S.you = S.players.indexOf(p); }); return; }
			openSeat(p.id); return;
		}
		if (N.counting) N.votes = N.votes.includes(p.id) ? N.votes.filter((x) => x !== p.id) : [...N.votes, p.id];
		else if (N.by === null) N.by = p.id;
		else { N.to = p.id; N.counting = true; }
		draw();
	}
	function dock(): HTMLElement {
		const d = make('section', 'dock'), N = U.nom, n = S.players.length;
		if (U.adding || !n) {
			const add = () => {
				const names = U.name.v.split(/[,\n]/).map((x) => text(x, 14)).filter(Boolean).slice(0, MAX_PLAYERS - S.players.length);
				if (!names.length) return;
				U.name.v = ''; U.adding = true;
				change(() => { for (const x of names) S.players.push(blank(x, Math.max(-1, ...S.players.map((p) => p.id)) + 1)); });
				focus('name');
			};
			d.append(make('p', 'small', n ? n + (n === 1 ? ' player' : ' players') + '. Commas between names are fine.' : 'Commas between names are fine.'),
				row(field('Players\u2019 names', U.name, 'Name, or several', add, 320, 'name'), button('Add', add, { cls: 'gold add', off: n >= MAX_PLAYERS })));
			if (n) d.append(button('Done', () => { U.adding = false; draw(); }, { cls: 'go' }));
		} else if (N) {
			d.append(make('p', 'big', N.by === null ? 'Who is nominating?' : N.to === null ? nm(N.by) + ' nominates\u2026' : nm(N.by) + ' nominates ' + (N.by === N.to ? 'themself' : nm(N.to))),
				make('p', 'small', N.counting ? 'Tap everyone whose hand is up' : N.by === null ? 'Tap them on the circle' : 'Tap who they nominate'));
			if (N.counting) d.append(button(N.votes.length === 1 ? 'Save, 1 vote' : 'Save, ' + N.votes.length + ' votes', () => {
				U.nom = null;
				change(() => {
					S.log.push({ w: S.now, k: 'nom', p: [N.by!, N.to!], t: '', votes: N.votes });
					// (a dead player has the one vote)
					for (const id of N.votes) { const p = byId(id)!; if (has(p, 'dead') && !has(p, 'spent')) p.marks.push('spent'); }
				});
			}, { cls: 'go', key: 'save' }));
			d.append(row(button('Back', () => { if (N.counting) { N.counting = false; N.to = null; N.votes = []; } else N.by = null; draw(); }, { off: N.by === null }), button('Cancel', () => { U.nom = null; draw(); })));
		} else if (S.you < 0 && U.askYou) {
			d.append(make('p', 'big', 'Which one is you?'), make('p', 'small', 'Tap your name to turn the circle your way.'), button('Not at this table', () => { U.askYou = false; draw(); }));
		} else {
			d.append(row(button('Write a note', () => { turn('notes'); focus('note'); }, { cls: 'go' }), button('Nomination', () => { U.nom = { by: null, to: null, counting: false, votes: [] }; draw(); }, { cls: 'tall' })));
		}
		return d;
	}

	// ---- one player ----
	function openSeat(id: number) { if (U.seat !== id) { U.note.v = ''; U.edit = null; } U.seat = id; U.pick = null; U.seatTools = false; U.open = null; U.sure = ''; draw(); $('panel').scrollTop = 0; $('panel').focus({ preventScroll: true }); }
	function shut() { const id = U.seat; U.seat = null; U.pick = null; U.note.v = ''; U.edit = null; U.open = null; draw(); if (id !== null) focus('seat' + id); }
	function drawPanel() {
		const box = $('panel'), p = U.seat === null ? undefined : byId(U.seat), top = box.scrollTop;
		box.hidden = !p; $('scrim').hidden = !p && !U.reading;
		box.textContent = '';
		if (!p) return;
		const you = isYou(p), k = S.players.indexOf(p), n = S.players.length;
		box.setAttribute('aria-label', p.n);
		if (U.pick) {
			const which = U.pick, title = which === 'claim' ? (you ? 'You have told people' : p.n + ' says') : you ? 'You really are' : 'You think ' + p.n + ' is';
			const choose = (name: string) => { U.pick = null; change(() => { if (which === 'claim') setClaim(p, name); else p.guess = name; }); box.scrollTop = 0; };
			box.append(make('div', 'head', button(icon('back'), () => { U.pick = null; draw(); }, { cls: 'square', aria: 'Back' }), make('h2', 'title', title)));
			if (p[which]) box.append(button('Clear this', () => choose('')));
			for (const [team, label] of D.teams) {
				const of = D.roster.filter((c) => c.team === team);
				box.append(make('h3', '', label), make('div', 'grid', ...of.map((c) => {
					const by = S.players.filter((q) => q !== p && q.claim === c.name).map((q) => q.n);
					return button([face(null, c.name), make('span', 'name', c.show), by.length ? make('span', 'by', by.join(', ')) : null], () => choose(c.name), { cls: 'tile', aria: c.name + (by.length ? ', claimed by ' + by.join(', ') : ''), on: p[which] === c.name, key: 'pick' + c.id });
				})));
			}
			box.scrollTop = 0;
			return;
		}
		const slot = (which: 'claim' | 'guess', label: string, none: string) => button([face(null, p[which]), make('span', 'txt', make('span', 'small', label), make('span', '', shown(p[which]) || none))], () => { U.pick = which; draw(); }, { cls: 'slot', aria: label + ': ' + (p[which] || none), key: which });
		box.append(make('div', 'head', make('h2', 'title', p.n + (you ? ', you' : '')),
			button(icon('back'), () => openSeat(S.players[(k + n - 1) % n].id), { cls: 'square', aria: 'Player before' }),
			button(icon('next'), () => openSeat(S.players[(k + 1) % n].id), { cls: 'square', aria: 'Player after' }),
			button(icon('close'), shut, { cls: 'square', aria: 'Close' })));
		box.append(row(slot('claim', you ? 'Told people' : 'Says they are', 'Nothing yet'), slot('guess', you ? 'Really' : 'You think', you ? 'Choose' : 'Not sure')));
		const tick = ([m, label]: [string, string, string]) => button(label, () => change(() => mark(p, m)), { cls: m, on: has(p, m), key: 'mark' + m });
		const which = (...ms: string[]) => ms.map((m) => tick(D.marks.find((x) => x[0] === m)!));
		if (!you) box.append(row(...which('trust', 'suspect')));
		box.append(composer(you ? 'What you learned or did' : 'What ' + p.n + ' said or did'));
		box.append(make('div', 'ticks', ...which('dead', ...(has(p, 'dead') ? ['spent'] : []), 'used', 'drunk', 'poisoned', ...(you ? [] : ['lying']))));
		const list = S.log.filter((l) => touches(l, p.id));
		if (list.length) box.append(lines(list));
		box.append(button('Change this seat', () => { U.seatTools = !U.seatTools; U.rename.v = p.n; draw(); }, { cls: 'plain', on: undefined, key: 'seattools' }));
		if (U.seatTools) {
			const rename = () => { const v = text(U.rename.v, 14); if (v && v !== p.n) change(() => { p.n = v; }); };
			const move = (d: number) => change(() => { const me = S.players[S.you], to = (k + d + n) % n; S.players[k] = S.players[to]; S.players[to] = p; if (me) S.you = S.players.indexOf(me); });
			box.append(row(field('Name', U.rename, 'Name', rename, 14, 'rename'), button('Rename', rename, { cls: 'add' })),
				row(button('Move back', () => move(-1)), button('Move on', () => move(1))),
				row(button(you ? 'This is not me' : 'This is me', () => { U.askYou = false; change(() => { S.you = you ? -1 : k; }); }), button(U.sure === 'remove' ? 'Sure? Remove' : 'Remove', () => {
					if (U.sure !== 'remove') { U.sure = 'remove'; draw(); return; }
					U.sure = ''; U.seat = null;
					change(() => {
						const me = S.players[S.you];
						S.players = S.players.filter((q) => q !== p); S.you = me && me !== p ? S.players.indexOf(me) : -1;
						// (what was written stays, save the lines only this player was in)
						S.log = S.log.filter((l) => (l.k === 'nom' ? !l.p.includes(p.id) : !(l.p.length === 1 && l.p[0] === p.id)));
						for (const l of S.log) { l.p = l.p.filter((x) => x !== p.id); if (l.votes) l.votes = l.votes.filter((x) => x !== p.id); }
					});
				}, { key: 'remove' })));
		}
		box.scrollTop = top;
	}

	// ---- all the notes ----
	function drawNotes() {
		const v = $('notes');
		v.textContent = '';
		v.append(composer('What happened?'));
		if (S.players.length) v.append(make('div', 'chips', ...S.players.map((p) => button(p.n, () => {
			const was = U.note.v.replace(/\s+$/, '');
			U.note.v = (was ? was + ' ' : '') + p.n + ' '; draw(); focus('note');
			const i = document.activeElement as HTMLInputElement; i.setSelectionRange?.(i.value.length, i.value.length);
		}, { key: 'chip' + p.id }))));
		v.append(S.log.length ? lines(S.log) : make('p', 'small', 'Name a player in a note and it is kept with them too. Claims, deaths and nominations write themselves here.'));
	}

	// ---- the characters ----
	const claims = (name: string) => S.players.filter((p) => p.claim === name);
	function drawCards() {
		for (const card of all('#who .card')) {
			const said = card.querySelector<HTMLElement>('.said')!, by = claims(card.dataset.name!);
			said.textContent = by.map((p) => p.n).join(', '); said.hidden = !by.length; card.classList.toggle('twice', by.length > 1);
		}
	}
	const inSight = () => all('#who .card').filter((c) => c.offsetParent !== null);
	function look(card: HTMLElement | null) {
		const was = U.reading;
		if (card !== was) $('reader').classList.remove('hinting');
		U.reading = card;
		$('reader').hidden = !card; $('scrim').hidden = !card && U.seat === null;
		if (card) { drawReader(); $('reader').scrollTop = 0; $('reader').focus({ preventScroll: true }); } else was?.querySelector<HTMLElement>('.head')?.focus({ preventScroll: true });
	}
	function drawReader() {
		const card = U.reading, entry = $('entry');
		if (!card) return;
		const name = card.dataset.name!, hinting = $('reader').classList.contains('hinting');
		$('reader').setAttribute('aria-label', name);
		entry.textContent = '';
		entry.append(make('div', 'head', face(null, name), make('h2', 'title', name)), card.querySelector('.body')!.cloneNode(true));
		if (S.players.length) entry.append(make('h3', '', 'Who claims this?'), make('div', 'chips', ...S.players.map((p) => button(p.n, () => change(() => setClaim(p, p.claim === name ? '' : name)), { on: p.claim === name, key: 'claimby' + p.id }))));
		const tip = $('tip') as HTMLButtonElement;
		tip.disabled = !card.querySelector('.hint'); tip.setAttribute('aria-expanded', String(hinting));
		($('before') as HTMLButtonElement).disabled = ($('after') as HTMLButtonElement).disabled = inSight().length < 2;
	}
	function step(d: number) { const seen = inSight(); look(seen[(seen.indexOf(U.reading!) + d + seen.length) % seen.length]); }

	// ---- the rest ----
	function saveCopy() {
		// (written so that nothing in the notes can close the script)
		const s = JSON.stringify(S).replace(/</g, '\\u003c').replace(/\//g, '\\u002f'), open = '/*ke' + 'pt*/', end = '/*en' + 'd*/';
		// (the last such mark is the notes' own: this script's words come before them, and in the notes every stroke is written another way)
		const a = PRISTINE.lastIndexOf(open), b = PRISTINE.indexOf(end, a);
		const url = URL.createObjectURL(new Blob([PRISTINE.slice(0, a) + open + s + PRISTINE.slice(b)], { type: 'text/html' }));
		const link = make('a');
		link.setAttribute('href', url); link.setAttribute('download', D.file);
		document.body.append(link); link.click(); link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}
	function drawMore() {
		const v = $('more-list');
		v.textContent = '';
		const to = (label: string, about: string, act: () => void) => button([make('span', 'txt', make('span', '', label), make('span', 'small', about)), icon('next')], act, { cls: 'entry', key: label });
		v.append(
			to('Night order', 'Who wakes, and when', () => turn('night')),
			to('Team counts', 'How many of each, by players', () => turn('count')),
			to('Add players', 'Someone joined, or was missed', () => { U.adding = true; turn('table'); focus('name'); }),
			to('Save a copy', 'A file with your notes inside', saveCopy),
			to(S.day ? 'Dark page' : 'Daylight page', S.day ? 'Easier at night' : 'Easier in a bright room', () => { S.day = !S.day; store(); draw(); }),
			to(U.sure === 'wipe' ? 'Sure? Clear my notes' : 'Clear my notes', 'Keeps the players', () => {
				if (U.sure !== 'wipe') { U.sure = 'wipe'; drawMore(); return; }
				U.sure = '';
				change(() => { S.players = S.players.map((p) => blank(p.n, p.id)); S.log = []; S.now = 0; });
			})
		);
		if (framed) v.append(to('Leave the sheet', 'Your notes are kept', () => window.parent.postMessage('grimoire-sheet-close', '*')));
		for (const r of all('#count tbody tr')) r.classList.toggle('on', r.firstElementChild?.textContent === String(S.players.length));
	}

	const TABS: Record<string, string> = { night: 'more', count: 'more' };
	function draw() {
		const at = document.activeElement as HTMLInputElement | null, key = at?.dataset?.key, from = at?.selectionStart ?? null;
		document.documentElement.toggleAttribute('data-day', S.day);
		$('now').textContent = when(S.now);
		($('back') as HTMLButtonElement).disabled = S.now <= 0;
		($('undo') as HTMLButtonElement).disabled = !past.length;
		for (const v of all('.view')) v.classList.toggle('on', v.id === U.view);
		for (const b of all('nav [data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === (TABS[U.view] ?? U.view)));
		$('clockbar').hidden = U.view !== 'table' && U.view !== 'notes';
		if (U.view === 'table') drawTable();
		if (U.view === 'notes') drawNotes();
		if (U.view === 'more') drawMore();
		drawCards(); drawPanel(); drawReader();
		// (what had the focus has it still, though it was drawn again)
		if (key && document.activeElement !== at) {
			const again = all('[data-key]').filter((x) => x.dataset.key === key && x.offsetParent).pop() as HTMLInputElement | undefined;
			again?.focus({ preventScroll: true });
			if (again?.localName === 'input' && from !== null) again.setSelectionRange(from, from);
		}
	}
	function turn(view: string) {
		U.view = view; U.seat = null; U.pick = null; U.nom = null; U.open = null; U.edit = null; U.sure = ''; U.note.v = '';
		if (view !== 'table') U.adding = false;
		look(null); draw(); $('pages').scrollTop = 0;
	}

	// ---- what is on the page from the start ----
	for (const b of all('[data-view]')) b.onclick = () => turn(b.dataset.view!);
	for (const b of all('.tabs button')) b.onclick = () => {
		for (const o of all('.tabs button')) o.setAttribute('aria-pressed', String(o === b));
		for (const t of all('.team')) t.classList.toggle('on', t.dataset.team === b.dataset.team);
	};
	for (const b of all('#who .card .head')) b.onclick = () => look(b.parentElement);
	const find = $('find') as HTMLInputElement;
	// (while looking for a word, every team is searched, each under its own name)
	find.oninput = () => {
		const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
		let any = false;
		$('who').classList.toggle('searching', words.length > 0);
		for (const c of all('#who .card')) { const hit = words.every((w) => c.dataset.words!.includes(w)); c.hidden = !hit; any ||= hit; }
		for (const t of all('.team')) t.hidden = !t.querySelector('.card:not([hidden])');
		$('none').hidden = any;
	};
	$('back').onclick = () => { if (S.now > 0) { S.now--; store(); draw(); } };
	$('on').onclick = () => { S.now = Math.min(60, S.now + 1); store(); draw(); };
	$('undo').onclick = undo;
	$('scrim').onclick = () => { if (U.reading) look(null); else shut(); };
	$('shut').onclick = () => look(null);
	$('before').onclick = () => step(-1);
	$('after').onclick = () => step(1);
	$('tip').onclick = () => { $('reader').classList.toggle('hinting'); drawReader(); };
	document.addEventListener('keydown', (e) => {
		if (e.key !== 'Escape') return;
		if (U.reading) look(null);
		else if (U.pick) { U.pick = null; draw(); } else if (U.seat !== null) shut();
		else if (U.nom) { U.nom = null; draw(); }
	});
	let wide = window.innerWidth;
	// (a keyboard opening changes only the height: the page is left alone then, or the box being written in would jump)
	window.addEventListener('resize', () => { if (window.innerWidth !== wide || document.activeElement?.localName !== 'input') { wide = window.innerWidth; if (U.view === 'table') draw(); } });
	turn(S.players.length ? 'table' : 'who');
}
