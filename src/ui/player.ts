/**
 * player.ts - the app on a player's own phone (mode 3).
 *
 * A thin window onto the Storyteller's game: join with the room code, say
 * which seat is yours, then see your character, the circle as the room knows
 * it, the clock and the announcements. At night your phone buzzes when it is
 * your turn and shows your pages; what you choose goes back to the
 * Storyteller. Nothing is decided here, and nothing secret arrives here
 * except what views.ts says is yours.
 */
import { handKey } from './votehand.ts';
import { clockRow, navRow, portraitOf, tabStrip } from './ascii.ts';
import type { Worn } from './ascii.ts';
import { STORYTELLER, picked } from '../net/protocol.ts';
import { bluffsOf, toldEvil } from '../net/views.ts';
import type { Known } from '../net/views.ts';
import { CLOCK_PLACES } from './clock.ts';
import { reload } from './loading.ts';
import { seatAngle } from './pov.ts';
import { bookKey, themeOf } from './theme.ts';
import { as, entryRow, footButtons, tickGrid, personInk, writingRow, COLS, INNER, illuminatedRow, blank, blockRow, boxRow, btn, buttonBlock, buttonRows, center, endPanel, field, frameBottom, frameTop, listRow, paint, paneled, pad, redraw, row, rubric, setDynamic, setPalette, txt, wrap } from './ascii.ts';
import type { Button, Row, Tone } from './ascii.ts';
import { LIST_KEYS } from './keys.ts';
import { room } from './view.ts';
import { stage, stageAnnouncement, unstage } from '../town/scene.ts';
import { theTerm } from './ascii.ts';
import { joinRoom, trouble } from '../net/link.ts';
import { lineToOwner, seatInFrame } from './ownseat.ts';
import type { LinkStatus, PlayerLink } from '../net/link.ts';
import type { ClockView, HostMsg, PlayerMsg, VoteView } from '../net/protocol.ts';
import { MARKS, MARK_LABEL, MARK_SIGN, MAX_LINES, MAX_TEXT, cleanNotebook, hasNote, lineText, toggleMark, writeLine } from '../net/notebook.ts';
import type { Notebook, SeatNote } from '../net/notebook.ts';
import type { CharacterCard, LogEntry, PublicView, SheetEntry, Wake } from '../net/views.ts';
import { RULE_HOW, RULE_WHAT, RULE_WHEN, RULE_WHO, getScript, sayRule } from '../core/index.ts';
import type { Rule } from '../core/index.ts';
import { setupFacts } from '../core/share.ts';
import { factRows } from './scriptfacts.ts';
import type { SeatId } from '../core/index.ts';
import { saveSheet, sheetFileName, sheetHtml } from './sheet.ts';
import { CARD_COLS, CARD_INNER, big, cardButtons, characterRows, note, revealRows, wakeRows } from './wakepages.ts';
import { answered, arrive, canGoBack, confirmPick, here, openTrail, tickRole, tickSeat, turnBack, turnOn } from './wakeflow.ts';
import type { Trail } from './wakeflow.ts';
import { WITH_STORYTELLER, voiceHead, voiceKey } from './cardvoice.ts';
import { beside, hidePage, penDown, showPage } from './page.ts';
import * as T from './timer.ts';
import { FORMS, FOR_ALL, toTap, wants } from '../bots/tap.ts';
import type { Draft, Tap, TalkLine } from '../bots/tap.ts';
import { villageOnPhone } from '../town/village.ts';
import { roomful, figureRows } from './figure.ts';
import { loadLook } from '../town/avatar.ts';
import { tell } from './tell.ts';
import { LobbyVoice } from '../town/lobbyvoice.ts';
import { talkRowsOf } from './lobbytalk.ts';
import { audio } from '../town/voice.ts';
import { bell, inVillage, mainPhone, sound, wantsSound } from '../town/sounds.ts';
import { heard, hearsBots, keepHeard } from './heard.ts';
import { heardView, soundRows } from './soundpage.ts';
import type { Extra } from '../town/village.ts';

const CLIENT_KEY = 'grimoire.client';
const ROOM_KEY = 'grimoire.room';
const NAME_KEY = 'grimoire.name';
const savedName = () => { try { return localStorage.getItem(NAME_KEY) ?? localStorage.getItem('grimoire.villageName') ?? ''; } catch { return ''; } };

/** Played from the Storyteller bot's own phone (ownseat.ts): in a frame, and no phone of its own. */
const inFrame = seatInFrame();
function clientId(): string {
	if (inFrame) return 'own-' + inFrame.room;
	try {
		let id = localStorage.getItem(CLIENT_KEY);
		if (!id) {
			id = Math.random().toString(36).slice(2) + Date.now().toString(36);
			localStorage.setItem(CLIENT_KEY, id);
		}
		return id;
	} catch {
		return Math.random().toString(36).slice(2);
	}
}

type Menu = null | 'home' | 'talk' | 'slay' | 'damsel' | 'power' | 'nominate' | 'notebook' | 'circle' | 'chars' | 'me' | 'log' | 'note' | 'claim' | 'guess' | 'wipe' | 'sounds' | 'leave';

const P = {
	code: '',
	link: null as PlayerLink | null,
	status: 'closed' as LinkStatus,
	detail: '',
	seats: [] as { id: SeatId; name: string; taken: boolean }[],
	seat: null as SeatId | null,
	card: null as CharacterCard | null,
	showCard: false,
	view: null as PublicView | null,
	clock: null as (ClockView & { at: number }) | null,
	wake: null as Wake | null,
	/** The wake's pages as this phone has gone through them (wakeflow.ts). */
	trail: null as Trail | null,
	/** The last wake closed with Done: its sending, and the choice made in it. */
	finished: null as null | { send: string; picks: SeatId[] | null; role?: string | null },
	/** The village is up on this phone (a night wake then has Back on its pages). */
	inVillage: false,
	/** The page was opened straight from the village: its way back is the town, not the menu. */
	direct: false,
	/** On a computer: the player picked on the circle. And what must be tapped once more before it is done. */
	pick: null as SeatId | null,
	sure: null as string | null,
	/** An ability being used by day, as far as it has been filled in (none chosen: they are looking at the list). */
	power: null as null | { role: string; who: SeatId | null; guesses: { player: SeatId; character: string }[]; /** An Amnesiac's guess, so far. */ rule?: Partial<Rule> },
	/** What the town was last told, in a line. */
	latest: '',
	/** A call the Storyteller rang that is still up: until this player has heard it, or the Storyteller puts it away. */
	bell: null as number | null,
	message: '',
	/** In the village: their character, opened from the village's bar. */
	cardOpen: false,
	/** A nomination under way, and whether my hand is up for it. */
	vote: null as VoteView | null,
	handUp: false,
	/** The name I gave, and everyone in the room so far (in seating order). */
	name: savedName(),
	/** Making their figure, while they wait. */
	figure: false,
	lobby: [] as string[],
	lobbyYou: null as number | null,
	/** What each in the lobby wears, by their place in it. */
	looks: [] as (object | null)[],
	/** The code is being typed here: it did not come with a link. */
	typing: false,
	/** Which of the room's games this is. */
	game: undefined as string | undefined,
	/** A game is on that I have no seat in; and whether the Storyteller is elsewhere just now. */
	going: false,
	away: null as 'game' | 'none' | null,
	/** What has been typed in the lobby. */
	words: [] as { n: number; by: string; text: string }[],
	/** The script's characters (the sheet on the table), for the menu. */
	chars: [] as SheetEntry[],
	/** What I have been told, kept by the Storyteller's phone (null: they keep no log). */
	log: null as LogEntry[] | null,
	/** The player's menu, and which page of it is open (null: shut). */
	menu: null as Menu,
	/** The seat I am writing a note on, and the page it was opened from. */
	noteSeat: null as SeatId | null,
	noteFrom: 'circle' as 'circle' | 'notebook' | 'desk',
	/** What the notebook page last told me about asking for a chat. */
	chatNote: '',
	/** The made-up players here, what I have heard of them, and how much of it I have seen. */
	bots: [] as SeatId[],
	talk: [] as TalkLine[],
	talkSeen: 0,
	/** Whom I am talking to (null: all of them), the sentence I am making, and whose answer I wait for. */
	talkTo: null as SeatId | null,
	/** A bot tells the story: what it waits to hear from us. */
	teller: null as Extract<HostMsg, { t: 'teller' }> | null,
	draft: null as Draft | null,
	waits: null as null | { by: SeatId; after: number; until: number }
};

/**
 * The player's notebook (notebook.ts): for each other player what they claim, what this player thinks they are,
 * marks and lines of what happened. Kept on this phone, and sent to the Storyteller to keep in the log, and to
 * nobody else. The player writes every word of it. (What the night's pages told them outright, who is evil with them
 * and which characters are not in play, is kept beside it: below.)
 */
/** The room outlasts its games: each game has a notebook of its own. */
const bookOf = () => P.code + (P.game ? '.' + P.game : '');
const notesKey = () => 'grimoire.notes.' + bookOf();
/** Whom the night's pages have told me is evil with me: kept like the notes, so that a reload does not forget it. */
const knownKey = () => 'grimoire.told.' + bookOf();
let knownHeld: { key: string; list: Known[] } | null = null;
function knownEvil(): Known[] {
	if (knownHeld?.key !== knownKey()) {
		let list: Known[] = [];
		try { const x = JSON.parse(localStorage.getItem(knownKey()) ?? '[]'); if (Array.isArray(x)) list = x.filter((k) => typeof k?.name === 'string' && (k.as === 'Demon' || k.as === 'Minion')); } catch { /* none */ }
		knownHeld = { key: knownKey(), list };
	}
	return knownHeld!.list;
}
const bluffKey = () => 'grimoire.bluffs.' + bookOf();
let bluffHeld: { key: string; list: string[] } | null = null;
/** The characters I was told are not in play. */
function bluffs(): string[] {
	if (bluffHeld?.key !== bluffKey()) {
		let list: string[] = [];
		try { const x = JSON.parse(localStorage.getItem(bluffKey()) ?? '[]'); if (Array.isArray(x)) list = x.filter((k) => typeof k === 'string'); } catch { /* none */ }
		bluffHeld = { key: bluffKey(), list };
	}
	return bluffHeld!.list;
}
function learn(w: Wake) {
	const safe = bluffsOf(w)?.lines ?? w.grimoire?.bluffs ?? [];
	if (safe.length) { bluffHeld = { key: bluffKey(), list: [...safe] }; try { localStorage.setItem(bluffKey(), JSON.stringify(safe)); } catch { /* until the page closes */ } }
	const told = toldEvil(w);
	if (!told.length) return;
	const list = [...knownEvil().filter((k) => !told.some((t) => t.name === k.name)), ...told];
	knownHeld = { key: knownKey(), list };
	try { localStorage.setItem(knownKey(), JSON.stringify(list)); } catch { /* private mode: kept until the page closes */ }
}
function notes(): Notebook {
	try { return cleanNotebook(JSON.parse(localStorage.getItem(notesKey()) ?? '{}'), null, null, null); } catch { return {}; }
}
/** The player's own page: loose thoughts about nobody in particular. It stays on this phone; not even the Storyteller sees it. */
const pageKey = () => 'grimoire.page.' + bookOf();
const MAX_PAGE = 6000;
let pageHeld: { key: string; text: string } | null = null;
function ownPage(): string {
	if (pageHeld?.key === pageKey()) return pageHeld.text;
	try { return localStorage.getItem(pageKey()) ?? ''; } catch { return ''; }
}
function keepPage(text: string) {
	pageHeld = { key: pageKey(), text };
	try { if (text.trim()) localStorage.setItem(pageKey(), text); else localStorage.removeItem(pageKey()); } catch { /* private mode: kept until the page closes */ }
}
/** In the lobby still: nobody to write on yet, but there is a page. */
const inLobby = () => !P.view || P.view.phase === 'setup';
/** The notebook in one tap; whatever way out is taken leads back here. */
function openNotebook() { P.direct = true; P.menu = 'notebook'; P.chatNote = ''; render(); }
/** Tell the Storyteller's phone what the notebook says now (nothing, if nothing is written). */
function sendNotes() {
	const mine = notes();
	if (Object.keys(mine).length) P.link?.send({ t: 'notes', notes: mine });
}
/** A character of the script by the name written in the notes. */
const charNamed = (name: string | undefined) => (name ? P.chars.find((c) => c.name === name)?.id : undefined);
const teamOf = (id: string) => P.chars.find((c) => c.id === id)?.team;
/** What my notes make a player wear: the portrait of what they claim, or else of what I think they are; with both, mine small beside it. */
function wornBy(n: SeatNote | undefined, id?: SeatId): Worn {
	const known = id === undefined ? undefined : id === P.seat ? (P.card?.team === 'evil' ? 'Evil' : undefined) : knownEvil().find((k) => k.name === nameOf(id))?.as;
	if (!n) return { known };
	const claim = charNamed(n.claim), guess = charNamed(n.guess), has = n.marks ?? [];
	return {
		known, says: n.claim, pic: claim ?? guess, also: claim && guess && claim !== guess ? guess : undefined,
		trust: has.includes('suspect') ? 'suspect' : has.includes('trust') ? 'trust' : undefined,
		// (who is dead, and whose vote is spent, the circle shows by itself)
		marks: has.filter((m) => m !== 'dead' && m !== 'spent').map((m) => MARK_SIGN[m])
	};
}
const NOTES_ON = 'grimoire.notesOnTable';
/** Whether my notes are worn on the table itself, where a neighbour might see them. */
const notesOn = () => {
	let kept: string | null = null;
	try { kept = localStorage.getItem(NOTES_ON); } catch { /* as it comes */ }
	// (round a real table there are neighbours: there it is asked for first)
	return kept ? kept === 'yes' : !!village || P.inVillage || P.bots.length > 0;
};
const notesSwitch = (): Row => buttonBlock([btn(notesOn() ? 'Hide my notes on the table' : 'Show my notes on the table', () => { const to = notesOn() ? 'no' : 'yes'; try { localStorage.setItem(NOTES_ON, to); } catch { /* until it closes */ } village?.refresh(); render(); }, { style: 'quiet' })]);
/** What each seat of the village's council wears of my notes, by its place round the circle. */
const wornAt = (place: number): Worn | null => { const id = P.view?.order[place]; return id === undefined || !notesOn() ? null : wornBy(notes()[id], id); };
/** The notebook's two ways of being looked at. */
const noteTabs = (at: 'notebook' | 'circle') => tabStrip([{ label: 'List', on: at === 'notebook', act: () => { P.menu = 'notebook'; render(); } }, { label: 'Round the table', on: at === 'circle', act: () => { P.menu = 'circle'; render(); } }], CARD_COLS);
const noteNav = () => navRow(!P.direct ? 'Menu' : inLobby() ? 'Lobby' : village ? 'Town' : 'Close', () => { P.menu = P.direct ? null : 'home'; P.direct = false; P.chatNote = ''; render(); });
/** Open the notes on one player. */
function openNote(id: SeatId, from: 'circle' | 'notebook' | 'desk') {
	P.noteSeat = id; P.noteFrom = from; P.chatNote = ''; P.menu = 'note';
	render();
}
/** Words set in the card's lines, and one paragraph on a page of real controls. */
const said = (t: string, tone?: Tone, ind = ''): Row[] => wrap(t, CARD_INNER).map((l, i) => as(i ? { k: 'none' } : { k: 'para', text: t, tone }, row(txt(ind + l, tone))));
/** Now, as a line of the notebook is stamped: N2 in the second night, D1 in the first day. */
const stampNow = () => (P.view?.phase === 'night' ? 'N' + P.view.n : P.view?.phase === 'day' ? 'D' + P.view.n : '');
/** The circle, the script and these notes as a web page of the player's own, to keep (sheet.ts). */
function saveNotes() {
	const v = P.view;
	if (!v?.script) return;
	const sc = getScript(v.script), mine = notes(), seats = v.order.map(nameOf);
	const kept = JSON.stringify({
		at: Date.now(), now: Math.max(0, (v.n - 1) * 2 + (v.phase === 'day' ? 1 : 0)),
		players: v.order.map((id) => ({ n: nameOf(id), claim: mine[id]?.claim ?? '', guess: mine[id]?.guess ?? '', marks: mine[id]?.marks ?? [], words: (mine[id]?.lines ?? []).map(lineText).join('\n') })),
		// (their own page, in pieces as long as a note there may be)
		log: ownPage().split('\n').flatMap((l) => l.trim().match(/.{1,140}(?=\s|$)|.{1,140}/gu) ?? []).map((t) => ({ w: -1, k: 'note', p: [], t: t.trim() }))
	});
	saveSheet(sheetFileName(sc).replace(/-script\.html$/, '-notes.html'), sheetHtml(sc, portraitOf, { seats, kept, you: P.seat === null ? -1 : v.order.indexOf(P.seat) }));
}
function setNote(seat: SeatId, f: (n: SeatNote) => SeatNote) {
	const all = notes();
	const next = f(all[seat] ?? {});
	if (hasNote(next)) all[seat] = next;
	else delete all[seat];
	try { localStorage.setItem(notesKey(), JSON.stringify(all)); } catch { /* private mode: kept until the page closes */ }
	P.link?.send({ t: 'notes', notes: all });
	render();
}

/**
 * The village's buttons for this player: their character; in the day,
 * Nominate (the Storyteller accepts it); during a vote, their hand.
 */
/** In the town among bots: the button that opens a word with them. */
function botWords(): Extra | null {
	const v = P.view, n = news().length;
	if (P.bots.length && v && v.phase !== 'over') {
		// (whoever wants a word, or else whoever I am standing by)
		const beside = n || P.clock && P.clock.label !== 'day' ? undefined : village?.nearest(4).map((i) => v.order[i]).find((id) => P.bots.includes(id));
		return { hot: 't', label: n ? `Talk (${n})` : beside !== undefined ? 'Talk: ' + nameOf(beside).slice(0, 9) : 'Talk', act: () => {
			if (P.direct && P.menu === 'talk') { P.direct = false; P.menu = null; return render(); }
			const by = village?.nearest().map((i) => v.order[i]).find((id) => P.bots.includes(id));
			if (!n && by !== undefined) P.talkTo = by;
			if (!n && desk() && P.pick !== null && P.pick === P.talkTo) { pickOne(null); return; }
			openTalk();
		} };
	}
	return null;
}
function villageButtons(): Extra[] {
	const out: Extra[] = [{ label: 'Notes', key: true, hot: 'n', act: () => { if (room() === 'side' && !village?.sitting()) { if (P.menu && railOn()) { P.menu = null; render(); } else showRail(!railOn()); return; } const on = P.direct && !!P.menu; P.direct = !on; P.menu = on ? null : inLobby() ? 'notebook' : 'circle'; P.chatNote = ''; render(); } }, { label: 'Script', book: true, hot: 'b', act: openScript }, { label: 'My character', act: () => { P.cardOpen = !P.cardOpen; render(); } }, { label: 'Menu', act: () => { P.direct = false; P.menu = P.menu ? null : 'home'; render(); } }];
	const v = P.view, me = P.seat;
	if (!v || me === null || v.phase !== 'day') return out;
	if (P.teller?.ask) out.push({ label: P.teller.said ? 'One moment\u2026' : P.teller.ask, primary: true, act: () => P.link?.send({ t: 'ready', yes: !P.teller!.said }) });
	if (P.teller?.slay) out.push({ label: 'I am the Slayer', act: () => { P.direct = false; P.menu = 'slay'; render(); } });
	if (P.teller?.goblin) out.push({ label: 'I am the Goblin', act: () => P.link?.send({ t: 'goblin' }) });
	if (P.teller?.damsel) out.push({ label: 'Guess the Damsel', act: () => { P.direct = false; P.menu = 'damsel'; render(); } });
	for (const b of powerButtons()) out.push({ label: b.label, act: b.act });
	const mine = v.seats.find((s) => s.id === me);
	const vote = P.vote;
	if (vote?.voting) {
		if (ballot() === 'open') out.unshift({ ...handWords(), primary: !P.handUp, down: P.handUp, act: turnHand });
	} else if (mayNominate()) {
		out.unshift({
			label: 'Nominate', primary: true,
			act: () => { P.draft = null; P.direct = true; P.menu = P.menu === 'nominate' ? null : 'nominate'; render(); }
		});
	}
	return out;
}

/** I may nominate now. */
const mayNominate = () => { const v = P.view; return !!v && v.phase === 'day' && !P.vote && (v.oncemore === P.seat || !v.stNominates && v.earlier === undefined && (v.riot && v.riot.next !== null ? v.riot.next === P.seat : !!v.seats.find((s) => s.id === P.seat && (s.alive || s.wails))) && v.executed === null && (v.riot || v.nominations.filter((n) => n.nominator === P.seat).length < (v.seats.find((s) => s.id === P.seat)!.wails ? 2 : 1))); };

/** My vote on the nomination being counted: still mine to change, taken as the hand went by, or none to give. */
function ballot(): 'open' | 'taken' | 'none' {
	const v = P.view, vote = P.vote, mine = v?.seats.find((s) => s.id === P.seat);
	if (!v || !vote?.voting || !mine || vote.spent || (v.begs?.seat === P.seat && !v.begs.tokens && !v.freeDeadVotes) || !(mine.alive || mine.ghostVote || mine.wails || v.freeDeadVotes)) return 'none';
	return vote.at === null || vote.order.indexOf(mine.id) < vote.order.indexOf(vote.at) ? 'taken' : 'open';
}
/** The dead have one vote: it is not given away by a slip of the hand. */
const lastVote = () => { const v = P.view, mine = v?.seats.find((s) => s.id === P.seat); return !!mine && !mine.alive && !v!.freeDeadVotes; };
const handWords = (): { label: string; note?: string } => (P.handUp ? { label: 'Lower hand' } : P.sure === 'hand' ? { label: 'Yes, use it', note: 'You are dead: this is your last vote of the game.' } : { label: 'Raise hand' });
const turnHand = () => {
	if (!P.handUp && lastVote() && P.sure !== 'hand') { P.sure = 'hand'; if (village) village.refresh(); else render(); return; }
	P.sure = null; P.handUp = !P.handUp; sound('hand', { rate: P.handUp ? 1.12 : 0.88 }); P.link?.send({ t: 'hand', up: P.handUp }); if (village) village.refresh(); else render(); };

/** Mode 2: the village, once the Storyteller turns it on. */
let village: ReturnType<typeof villageOnPhone> | null = null;

let root: HTMLElement;
let cardRoot: HTMLElement;

const nameOf = (id: SeatId) => id === STORYTELLER ? 'the Storyteller' : P.view?.seats.find((s) => s.id === id)?.name ?? P.seats.find((s) => s.id === id)?.name ?? '?';
const buzz = (pattern: number[]) => { try { navigator.vibrate?.(pattern); } catch { /* no buzzer */ } };
// A phone lets a page make a sound only once it has been touched: wake the sound on each tap, for the bell later.
if (inFrame) mainPhone();
for (const k of ['pointerup', 'keydown']) window.addEventListener(k, () => { if (wantsSound()) try { audio(); } catch { /* no sound here */ } }, true);

function connect(code: string) {
	P.code = code.toUpperCase().trim();
	if (!inFrame) try { localStorage.setItem(ROOM_KEY, P.code); } catch { /* fine */ }
	P.link?.close();
	P.link = (inFrame ? (_: string, on: { message: (m: HostMsg) => void; status: (s: LinkStatus, detail?: string) => void }) => lineToOwner(on) : joinRoom<HostMsg, PlayerMsg>)(P.code, {
		message: receive,
		status: (s, detail) => {
			P.status = s;
			P.detail = detail ?? '';
			if (s === 'open') P.link?.send({ t: 'hello', clientId: clientId(), name: P.name || undefined, wake: P.wake?.id, look: loadLook() ?? undefined });
			village?.line(s, P.detail, () => P.link?.retry());
			render();
		}
	});
	P.status = 'connecting';
	render();
}

function receive(msg: HostMsg) {
	switch (msg.t) {
		case 'welcome':
			// (back on the line, perhaps: say again where our night pages are)
			told = '';
			if (msg.game !== P.game) {
				// (what was written while waiting in the lobby comes along into the game)
				const waiting = P.game ? '' : ownPage();
				if (waiting) keepPage('');
				P.game = msg.game;
				if (waiting && !ownPage()) keepPage(waiting);
			}
			P.seats = msg.seats;
			P.seat = msg.you;
			// Not seated (a new game, a freed seat): nothing of the last game stays on screen.
			if (msg.you !== null) setTimeout(sendNotes, 0);
			if (msg.you === null) { P.view = null; P.card = null; closeWake(); unstage(); P.latest = ''; P.pick = null; P.cardOpen = false; P.vote = null; P.handUp = false; }
			break;
		case 'public':
			heardView(P.view, msg.view);
			P.view = msg.view;
			village?.refresh();
			P.clock = msg.clock ? { ...msg.clock, at: Date.now() } : null;
			break;
		case 'card':
			P.card = msg.card;
			break;
		case 'wake': {
			const send = msg.send ?? '';
			// In the village, pages already closed with Done are sent again when the line dropped before the Storyteller
			// heard: say again what was chosen and that we are done, and leave the pages shut.
			if (P.inVillage && !P.wake && send && P.finished?.send === send) {
				if (P.finished.picks && msg.wake.pick) P.link?.send({ t: 'answer', wakeId: msg.wake.id, picks: P.finished.picks, ...(P.finished.role ? { character: P.finished.role } : {}) });
				P.link?.send({ t: 'done', wakeId: msg.wake.id });
				return;
			}
			const same = P.wake?.id === msg.wake.id ? P.trail : null;
			if (P.inVillage) {
				// A phone that dropped keeps its place, and never chooses twice (wakeflow.ts).
				const a = arrive(same, msg.wake, send);
				P.trail = a.trail;
				if (a.resend) P.link?.send({ t: 'answer', wakeId: msg.wake.id, picks: a.resend, ...(a.trail.role ? { character: a.trail.role } : {}) });
			} else {
				// At the table a sending starts afresh, unless it is the Storyteller's answer to what we chose.
				P.trail = same && msg.wake.info ? answered(same, msg.wake, send) : openTrail(msg.wake, send);
			}
			penDown();
			P.wake = msg.wake;
			learn(msg.wake);
			unstage();
			told = '';
			// Your turn in the night comes before any announcement still showing from the day (and the menu).
			P.cardOpen = false;
			P.menu = null;
			buzz([120, 80, 120]);
			break;
		}
		case 'sleep':
			closeWake();
			break;
		case 'announce':
			penDown();
			P.latest = msg.items.flatMap((a) => (/^Day \d+ dawns$/.test(a.title) || /^\d+ votes? /.test(a.title) ? [] : [a.title]).concat(a.lines)).filter((l, i, all) => l && all.indexOf(l) === i).slice(-2).join(' ');
			stageAnnouncement(msg.items, (n) => theTerm()?.palette[n]);
			buzz([200]);
			break;
		case 'told':
			penDown();
			stageAnnouncement([{ title: 'For you alone', lines: msg.told.lines }], (n) => theTerm()?.palette[n]);
			buzz([200]);
			break;
		case 'bell':
			// One toll, if this phone's owner has not muted it, and a buzz. A phone on silent is silent: the page only asks the phone to play.
			if (msg.sound !== false) bell(msg.times ?? 1, msg.loud);
			// (a clock run out buzzes whatever the sound; a call back buzzes long)
			if (msg.buzz !== false) buzz(msg.loud ? [400, 150, 400, 150, 700] : msg.hold ? [250] : [200, 100, 200, 100, 300]);
			if (msg.hold) { unstage(); P.bell = msg.id; stage({ kind: 'word', words: 'The bell', line: msg.text, hold: Infinity, done: () => { P.bell = null; } }); }
			break;
		case 'bell-off':
			if (P.bell === msg.id) unstage();
			break;
		case 'lobby':
			P.lobby = msg.names;
			P.lobbyYou = msg.you;
			P.looks = msg.looks ?? [];
			P.going = !!msg.going; P.away = msg.away ?? null;
			lobbyVoice.setPeers(msg.peers ?? []);
			// (its last game has been put away: nothing of it stays on the screen)
			if (msg.away === 'none') {
				P.view = null; P.seat = null; P.seats = []; P.card = null; closeWake(); unstage(); P.latest = ''; P.cardOpen = false; P.vote = null; P.handUp = false; P.teller = null; P.bots = []; P.talk = [];
				if (P.inVillage) receive({ t: 'village', m: { t: 'off' } });
			}
			break;
		case 'words': {
			const last = P.words.at(-1)?.n ?? Infinity, now = msg.words.at(-1);
			P.words = msg.words;
			if (now && now.n > last && now.by !== P.lobby[P.lobbyYou ?? -1]) { buzz([40]); if (document.activeElement instanceof HTMLInputElement) tell(`${now.by}: ${now.text}`); }
			break;
		}
		case 'moved':
			// A new game in a new room: follow the Storyteller (a fresh page, the same name).
			if (inFrame) return;
			P.link?.close();
			try { localStorage.setItem(ROOM_KEY, msg.room); } catch { /* fine */ }
			location.hash = '#join=' + msg.room;
			reload();
			return;
		case 'sounds':
			if (inFrame) { P.direct = true; P.menu = 'sounds'; }
			break;
		case 'script':
			P.chars = msg.chars;
			break;
		case 'log':
			P.log = msg.entries;
			break;
		case 'talk': {
			const last = P.talk.at(-1)?.n ?? 0, first = !P.bots.length;
			P.bots = msg.bots;
			P.talk = msg.lines;
			if (P.talkTo !== null && !P.bots.includes(P.talkTo)) P.talkTo = null;
			// (on taking up a game again, what was said before is not news)
			if (first) { P.talkSeen = P.talk.at(-1)?.n ?? 0; P.talkTo ??= P.bots[0] ?? null; }
			if (P.waits && P.talk.some((l) => l.by === P.waits!.by && l.to === P.seat && l.n > P.waits!.after)) P.waits = null;
			// One of them has come to me: a small buzz.
			if (!first && P.menu !== 'talk' && P.talk.some((l) => l.n > last && l.to === P.seat)) { buzz([60]); sound('word'); }
			village?.refresh();
			break;
		}
		case 'teller':
			P.teller = msg;
			village?.refresh();
			break;
		case 'denied':
			P.message = msg.reason;
			break;
		case 'vote':
			if (!msg.vote || !msg.vote.voting || msg.vote.nominee !== P.vote?.nominee) P.handUp = false;
			// The Storyteller's phone lost my hand (it reloaded): raise it again.
			else if (P.handUp && P.seat !== null && !msg.vote.raised.includes(P.seat)) P.link?.send({ t: 'hand', up: true });
			// The count begins: with no village it is on the table's own page, whatever was open over it.
			if (msg.vote?.voting && !P.vote?.voting && !village) { P.menu = null; P.direct = false; P.cardOpen = false; if (P.bell) unstage(); }
			// (the hand is coming to you next)
			if (msg.vote?.voting && msg.vote.at === P.seat && P.vote?.at !== P.seat && ballot() !== 'none') buzz([80]);
			if (msg.vote && msg.vote.nominee !== P.vote?.nominee) sound('nominate');
			else if (msg.vote?.voting && P.vote?.voting && msg.vote.at !== P.vote.at) sound('tick', { rate: msg.vote.at === P.seat ? 1.25 : 1 });
			P.vote = msg.vote;
			if (P.sure === 'hand' && ballot() !== 'open') P.sure = null;
			village?.refresh();
			break;
		case 'note':
			if (village) village.toast(msg.text);
			else P.message = msg.text;
			break;
		case 'village':
			if (!village && P.link) {
				const link = P.link;
				village = villageOnPhone({ get peer() { return link.peer; }, send: (m) => link.send({ t: 'village', m }) }, villageButtons, leave);
				village.words(botWords); village.quiet(alone); village.worn(wornAt); village.seated((place) => { const id = P.view?.order[place]; if (id !== undefined) openNote(id, 'desk'); });
				village.greet((place) => { const id = P.view?.order[place]; return id !== undefined && P.view?.phase === 'day' && P.clock?.label === 'day' && talkTo(id); });
				const LABEL: Record<string, string> = { day: 'Talk', nom: 'Nominate', speech: 'Speak' };
				village.clock({
					get: () => {
						const c = P.clock;
						if (!c) return null;
						const left = c.running ? Math.max(0, c.remainingMs - (Date.now() - c.at)) : c.remainingMs;
						return { left, total: c.totalMs ?? Math.max(c.remainingMs, 60_000), running: c.running, label: LABEL[c.label] ?? '' };
					}
				});
			}
			{ const sat = village?.sitting(); village?.receive(msg.m); if (village?.sitting() !== sat) { if (ACROSS.includes(P.menu)) P.menu = null; setTimeout(render, 0); } }
			if (msg.m.t === 'welcome' || msg.m.t === 'off') {
				const on = msg.m.t === 'welcome';
				if (on !== P.inVillage) {
					P.inVillage = on;
					inVillage(on);
					if (on) { const k = lobbyVoice.rest(); lobbyVoice.handOver(); if (k) village?.talkOn(k); }
					else void lobbyVoice.back(village?.hush() ?? null);
					render();
				}
			}
			return;
	}
	render();
}

/** The last place in the night pages told to the Storyteller. */
let told = '';
/** The Storyteller can see our night pages: tell their phone where we are, when that changes. */
function tellTurn() {
	if (!P.wake || !P.trail) return;
	const { wake, page, send } = here(P.trail);
	const turn = { t: 'turn' as const, wakeId: wake.id, send, page, picks: [...P.trail.picks], made: P.trail.made };
	const now = JSON.stringify(turn);
	if (now !== told && P.link?.send(turn)) told = now;
}

/** The wake's pages put away (done, taken back, or this phone is no longer seated). */
function closeWake() {
	P.wake = null;
	P.trail = null;
	P.finished = null;
}

// ---- screens ------------------------------------------------------------------------

/** The head of a player's page: the book's illuminated G and its name, as on the Storyteller's first leaf. */
function header(): Row[] {
	return [illuminatedRow([{ t: 'a leaf for a player' }, { t: 'at the Storyteller’s table,' }, { t: 'for Blood on the Clocktower.', tone: 'dim' }]), blank()];
}

const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

/** Leave the room for good: home, and this phone forgets it. */
function leave() {
	P.link?.send({ t: 'bye' });
	const line = P.link;
	if (line) setTimeout(() => line.close(), 150);
	try { localStorage.removeItem(ROOM_KEY); } catch { /* fine */ }
	setTimeout(() => { location.hash = ''; reload(); }, line ? 200 : 0);
}

/** A page's head: back home (or out of the room), and its name. */
function head(title: string, back: [string, () => void]): Row[] {
	return [navRow(back[0], back[1]), rubric(title)];
}

function joinScreen(): Row[] {
	const tryJoin = () => {
		const v = P.code;
		const n = P.name.trim();
		if (v.trim().length !== 4) { P.message = 'The code is four letters.'; render(); return; }
		if (!n) { P.message = 'Your name, so the others know who you are.'; render(); return; }
		P.name = n.slice(0, 14);
		try { localStorage.setItem(NAME_KEY, P.name); } catch { /* fine */ }
		P.message = '';
		connect(v);
	};
	const known = P.code.length === 4 && !P.typing;
	// Only a code from the link is filled in: never an old room from before.
	return [
		...head('Join a lobby', ['< Home', () => { location.hash = ''; reload(); }]),
		// (sent a link, there is only their name to give)
		...(known ? [as({ k: 'code', text: P.code }, boxRow([P.code.split('').join(' ')], 'gold', 20))] : [field('code', 'Room code', P.code, (v) => { P.typing = true; P.code = v.trim().toUpperCase(); render(); }, 4, 'four letters')]),
		field('pname', 'Your name', P.name, (v) => { P.name = v.trim(); render(); }, 14, 'tap to type'),
		...(P.message ? [row(txt(P.message, 'rubric'))] : []),
		buttonBlock([btn('Join', tryJoin, { style: 'primary', width: INNER })]),
		...(known ? [buttonBlock([btn('Another code', () => { P.typing = true; P.code = ''; P.message = ''; render(); }, { style: 'quiet' })])] : [])
	];
}

/** Waiting in the room: the code, everyone so far (you marked), and what happens next. */
function lobbyScreen(): Row[] {
	// (alone with the bots there is nobody to meet here: the owner's page keeps the clock turning until the deal)
	if (P.code === 'SOLO') return [];
	const dealing = P.seats.length > 0;
	if (P.figure) return [...head('Your face and figure', ['Done', () => { P.figure = false; render(); }]), ...figureRows(P.lobbyYou === null ? '' : P.lobby[P.lobbyYou], P.lobbyYou, (look) => { P.link?.send({ t: 'look', look }); render(); })];
	const others = P.lobby.length - (P.lobbyYou === null ? 0 : 1), dress = () => { P.figure = true; render(); };
	const mine = [btn('My look', dress), btn('My notes', openNotebook), btn('My name', () => { lobbyVoice.stop(); P.link?.close(); P.lobby = []; P.status = 'closed'; render(); })];
	const how: [string, Tone] = P.status !== 'open' ? ['The Storyteller\u2019s phone is away. You are still here: it joins again by itself.', 'gold']
		: P.going ? ['A game is being played. You are in the next one.', 'dim']
		: P.away === 'game' ? ['The Storyteller has stepped out for a moment. The game waits for them.', 'dim']
		: P.away ? ['No game just now. The next one begins here by itself.', 'dim']
		: dealing ? ['The Storyteller is dealing the characters\u2026', 'gold'] : ['Waiting for the Storyteller to begin.', 'dim'];
	return [
		...head('Lobby', ['Leave', leave]),
		// (a seat to be claimed is the one thing that waits for you: it comes first)
		...(P.status === 'open' && P.seats.some((s) => !s.taken) ? seatScreen() : []),
		rubric(P.lobby.length ? `Here now - ${P.lobby.length}` : 'Here now'),
		...(P.lobby.length ? [as(roomful(P.lobby, P.looks, P.lobbyYou, dress), row(txt(P.lobby.join(', '))))] : []),
		...said(others || P.going || P.status !== 'open' ? how[0] : `${how[0]} You are the first here.`, how[1]),
		as({ k: 'buttons', three: true, buttons: mine }, buttonBlock(mine)),
		endPanel(),
		...lobbyTalk(),
		rubric('Bring a friend'),
		as({ k: 'code', text: P.code }, boxRow([P.code.split('').join(' ')], 'gold', 20)),
		...said('They choose Join on the first page and type this.', 'dim'),
		endPanel()
	];
}

/** Talking with everyone in the lobby, aloud or typed. */
const lobbyTalk = (): Row[] => talkRowsOf({ words: P.words, voice: lobbyVoice, me: P.lobby[P.lobbyYou ?? -1] ?? '', say: P.status === 'open' ? (text) => P.link?.send({ t: 'words', text }) : null });
/** Playing just now: the lobby is quiet for us until it is over. */
const playing = () => P.seat !== null && !!P.view && P.view.phase !== 'setup' && P.view.phase !== 'over';
/** Talking in the lobby until the game begins (then the village's voice takes over). */
const lobbyVoice = new LobbyVoice(() => P.link?.peer ?? null, () => render());

function seatScreen(): Row[] {
	return [
		rubric('Which one are you?'),
		...said('Tap your name. The Storyteller can free a seat if you pick the wrong one.', 'dim'),
		...buttonRows(P.seats.map((s) => btn(s.name, () => { P.link?.send({ t: 'claim', seat: s.id }); }, { width: 13, disabled: s.taken })), INNER, 0),
		endPanel()
	];
}

/**
 * The circle as the room knows it: names, who is dead. Your own token shows your character. With `noting`,
 * each other seat shows your own guess and marks on it, and a tap opens your note on them.
 */
function ring(noting = false): Row[] {
	const shown = noting || notesOn(), mine0 = shown ? notes() : {};
	const v = P.view!;
	const n = v.order.length;
	const alive = v.seats.filter((s) => s.alive).length;
	const caption: string[] = [];
	if (v.phase === 'night') caption.push('Night ' + v.n, alive + ' alive', 'Eyes closed');
	else if (v.phase === 'day') {
		caption.push('Day ' + v.n + (v.leviathan ? ' of 5' : ''), alive + ' alive', (v.freeDeadVotes ? 1 : Math.ceil(alive / 2)) + ' to execute',
			v.executed !== null ? nameOf(v.executed) + ' executed' : v.block ? 'Block: ' + nameOf(v.block.seat) + ' (' + v.block.votes + ')' : '');
		if (P.clock) caption.push('@clock');
	} else if (v.phase === 'over') caption.push(v.winner === 'good' ? 'Good wins' : 'Evil wins');
	else caption.push('Waiting', 'for the Storyteller');
	// While a vote is counted the middle is the count's.
	const vote = !noting && P.vote?.voting ? P.vote : null;
	if (vote) caption.splice(0, caption.length, vote.at === null ? 'Counted' : vote.at === P.seat ? 'You' : nameOf(vote.at), ...(vote.hush ? ['For ' + nameOf(vote.nominee), 'in secret'] : [vote.counted.length + ' for ' + nameOf(vote.nominee), Math.ceil(alive / 2) + ' needed']));
	const rx = 16, ry = Math.max(6, Math.min(10, 3 + n / 2));
	const h = Math.ceil(2 * ry) + 4;
	const tw = Math.max(5, Math.min(9, Math.floor(2 * rx * Math.sin(Math.PI / Math.max(n, 2)) - 0.5)));
	const circle: Row['plain'] = {
		k: 'circle', hand: vote ? { at: vote.at, key: handKey(vote), ms: vote.legMs ?? null, up: vote.counted, need: v.freeDeadVotes ? 1 : Math.ceil(alive / 2) } : !noting && v.phase === 'day' && (P.vote || (P.clock && P.clock.label !== 'day')) ? { idle: true, at: null, key: 'idle', ms: null, up: [], need: 0 } : null, me: P.seat === null ? -1 : v.order.indexOf(P.seat), middle: caption.filter((l) => l && l !== '@clock'), timer: caption.includes('@clock') ? 'clock' : undefined,
		seats: v.order.map((id) => {
			const s = v.seats.find((x) => x.id === id), m = mine0[id];
			return {
				id, picked: desk() && id === P.pick, wants: !vote && P.view?.phase === 'day' && news().some((l) => l.by === id), name: id === P.seat ? 'You' : nameOf(id), ...(shown ? wornBy(m, id) : {}), role: vote || !m?.guess || m.claim ? '' : m.guess + '?', says: vote ? undefined : m?.claim, tone: 'dim' as const,
				notes: [...(s && !s.alive && !s.ghostVote ? ['no vote'] : []), ],
				dead: !(s?.alive ?? true), ...(vote?.counted.includes(id) || (vote && vote.at !== null && vote.raised.includes(id) && vote.order.indexOf(id) >= vote.order.indexOf(vote.at)) ? { mark: '\u2191' } : {}), look: vote ? (id === vote.at ? 'now' as const : vote.counted.includes(id) ? 'on' as const : undefined) : id === P.seat ? 'now' as const : m?.marks?.includes('suspect') ? 'on' as const : undefined
			};
		}),
		tap: (id) => { if (desk() && !noting) pickOne(id === P.pick ? null : id); else openNote(id, 'circle'); }
	};
	return [...frameTop('The town').map((r) => as({ k: 'none' }, { ...r, title: undefined })), { plain: circle, ...blockRow(h, (c) => {
		const cx = c.x + Math.floor(c.w / 2), cy = c.y + Math.floor(h / 2);
		caption.forEach((line, i) => {
			const text = line === '@clock' ? clockText() : line;
			c.g.text(cx - Math.floor(text.length / 2), cy - Math.floor(caption.length / 2) + i, text, i === 0 ? 8 : 3);
		});
		// (your own seat at six o'clock, the others clockwise from you, as they sit round you)
				const at = P.seat === null ? -1 : v.order.indexOf(P.seat);
				v.order.forEach((id, i) => {
					const s = v.seats.find((x) => x.id === id)!;
					const a = seatAngle(i, n, at);
			const x = Math.round(cx + rx * Math.sin(a) - tw / 2), y = Math.round(cy - ry * Math.cos(a) - 1);
			const mine = id === P.seat;
			const reveal = mine && P.card && P.showCard;
			const role = reveal ? P.card!.name : '';
			const fg = s.alive ? 4 : 3, bg = mine ? 1 : 0;
			const cut = (t: string) => [...t].slice(0, tw).join('');
			c.g.fill({ x, y, w: tw, h: 3 }, ' ', fg, bg);
			// Each player's name in their own colour (the same as their letter in the village).
			const [pf, pb] = personInk(i);
			c.g.text(x, y, cut((s.alive ? '☺' : '†') + s.name), !s.alive ? fg : pf, !s.alive ? bg : pb || bg);
			c.g.text(x, y + 1, cut(role), reveal ? (P.card!.team === 'evil' ? 8 : 12) : fg, bg);
			if (!s.alive && !s.ghostVote) c.g.text(x, y + 2, cut('no vote'), 3, bg);
			if (noting && !mine) {
				// What they claim (or what is thought of them), then the marks' signs, a dot for what is written.
				const n = mine0[id];
				if (n?.claim) c.g.text(x, y + 1, cut(n.claim), 12, bg);
				else if (n?.guess) c.g.text(x, y + 1, cut('?' + n.guess), 6, bg);
				const signs = (n?.marks ?? []).map((m) => MARK_SIGN[m]).join('') + (n?.lines?.length ? '\u00b7' : '');
				if (signs) {
					c.g.fill({ x, y: y + 2, w: tw, h: 1 }, ' ', fg, bg);
					c.g.text(x, y + 2, cut(signs), n?.marks?.includes('trust') ? 12 : 8, bg);
				}
				c.hit({ x, y, w: tw, h: 3 }, () => openNote(id, 'circle'));
			}
		});
	}), cls: 'frame-mid' }, frameBottom()];
}

const clockText = () => {
	if (!P.clock) return '';
	const left = P.clock.running ? Math.max(0, P.clock.remainingMs - (Date.now() - P.clock.at)) : P.clock.remainingMs;
	return T.clock(left);
};

/** What is always in reach on the player's page: the notebook, and all the rest. */
const news = () => P.talk.filter((l) => l.n > P.talkSeen && l.to === P.seat && l.by !== P.seat);
const openTalk = () => {
	const n = news().at(-1);
	if (n) P.talkTo = n.by;
	if (desk()) { const to = P.talkTo ?? P.bots[0]; if (to !== undefined) pickOne(to); return; }
 P.direct = true; P.menu = 'talk'; P.draft = null; render(); };
/** Straight to a talk with this one, if they are one of the made-up players. */
function talkTo(id: SeatId): boolean {
	if (!P.bots.includes(id)) return false;
	if (desk()) { pickOne(id); return true; }
	P.talkTo = id; P.direct = true; P.menu = 'talk'; P.draft = null; render();
	return true;
}
/** Who of the made-up players has come to talk, if any; the way to them is in the dock. */
function talkDoor(): Row[] {
	const n = news();
	if (!n.length || P.view?.phase === 'over') return [];
	return [buttonBlock([btn(`${nameOf(n.at(-1)!.by)} wants a word`, openTalk, { style: 'on', width: INNER })])];
}
/** Where a bot tells the story: telling it to go on, which it does when everyone has. */
function tellerRows(): Row[] {
	const t = P.teller;
	if (!t || (!t.ask && !t.slay && !t.goblin && !t.damsel && !t.powers?.length && !t.heard?.length && !mayNominate()) || P.view?.phase !== 'day') return [];
	return [buttonBlock([...(!village && mayNominate() ? [btn('Nominate', () => { P.direct = true; P.draft = null; P.menu = P.menu === 'nominate' ? null : 'nominate'; render(); }, { style: 'primary' as const, key: 'space' })] : []), ...(t.ask ? [btn(t.said ? (t.of > 1 ? `Waiting for the others (${t.ready} of ${t.of})` : 'One moment\u2026') : t.ask + (t.of > 1 && t.ready ? ` (${t.ready} of ${t.of})` : ''), () => P.link?.send({ t: 'ready', yes: !t.said }), { style: t.said ? 'on' as const : undefined })] : []),
		...(t.slay ? [btn('I am the Slayer', () => { P.direct = false; P.menu = 'slay'; render(); }, { style: 'quiet' as const })] : []),
		...(t.goblin ? [btn('I am the Goblin', () => P.link?.send({ t: 'goblin' }))] : []),
		...(t.damsel ? [btn('Guess the Damsel', () => { P.direct = false; P.menu = 'damsel'; render(); }, { style: 'quiet' as const })] : []),
		...powerButtons().map((b) => btn(b.label, b.act, b.mine ? {} : { style: 'quiet' as const }))]), ...(t.heard ?? []).slice(-3).flatMap((l) => said(l, 'dim'))];
}
/** Abilities used by day: mine by name, and one door to those I might pretend to. */
const POWER_WORDS: Record<string, string> = { amnesiac: 'Guess at my ability', 'amnesiac-ask': 'Use my ability', alchemist: 'Guess at my Minion', klutz: 'I am the Klutz', moonchild: 'I am the Moonchild', juggler: 'I am the Juggler', gossip: 'Gossip aloud', savant: 'Ask for my two statements', artist: 'Ask my question', fisherman: 'Ask for my advice', 'cult-leader': 'Ask them to join my cult', puzzlemaster: 'Guess who is drunk', psychopath: 'Strike as the Psychopath', alsaahir: 'Name the whole evil team', vizier: 'Have them executed now', boomdandy: 'Point at a player', magician: 'Guess at the Wraith', yaggababble: 'Say your phrase', mezepheles: 'Somebody said my word', mayor: 'Stop the riot' };
function powerButtons(): { label: string; act: () => void; mine: boolean }[] {
	const all = P.teller?.powers ?? [], mine = all.filter((p) => p.mine), tries = all.filter((p) => p.tries), open = (role: string | null) => () => { P.direct = false; P.power = role === null ? null : { role, who: null, guesses: [] }; P.menu = 'power'; render(); };
	return [...mine.filter((p) => p.joins !== undefined).map((p) => ({ label: `Join ${nameOf(p.joins!)}\u2019s cult`, mine: true, act: () => P.link?.send({ t: 'power', use: { role: p.role, who: p.joins } }) })), ...mine.filter((p) => p.joins === undefined).map((p) => ({ label: POWER_WORDS[p.role] ?? p.role, mine: true, act: p.role === 'savant' ? () => P.link?.send({ t: 'power', use: { role: p.role } }) : open(p.role) })),
		...(tries.length ? [{ label: 'Try an ability', act: () => { P.direct = false; P.power = { role: '', who: null, guesses: [] }; P.menu = 'power'; render(); }, mine: true }] : []),
		...(all.length > mine.length + tries.length ? [{ label: 'Pretend an ability', act: open(null), mine: false }] : [])];
}
const KIND_SAY: [string, string][] = [['evil', 'Evil'], ['good', 'Good'], ['demon', 'The Demon'], ['minion', 'A Minion'], ['outsider', 'An Outsider'], ['townsfolk', 'A Townsfolk']];
/** Filling in an ability used by day: whom, what of them, and then it is said. */
function powerRows(shut: () => void): Row[] {
	const w = P.power, all = P.teller?.powers ?? [], never = choices([btn('Never mind', () => { P.power = null; shut(); }, { style: 'quiet', key: 'escape' })]);
	const set = (x: typeof P.power) => () => { P.power = x; render(); }, send = (use: object) => () => { P.link?.send({ t: 'power', use: { role: w!.role, ...use } }); P.power = null; shut(); };
	if (!w) return [...said('Everyone will hear it, as if it were yours.', 'gold'), choices(all.filter((p) => !p.mine && !p.tries).map((p) => btn(POWER_WORDS[p.role] ?? p.role, set({ role: p.role, who: null, guesses: [] }), { pic: p.role }))), never];
	if (!w.role) return [...said('You ate somebody. If you try the ability they had, it works; if not, nothing comes of it. Nobody else sees.', 'gold'), choices(all.filter((p) => p.tries).map((p) => btn(POWER_WORDS[p.role] ?? p.role, p.role === 'savant' ? () => { P.link?.send({ t: 'power', use: { role: p.role } }); P.power = null; shut(); } : set({ role: p.role, who: null, guesses: [] }), { pic: p.role }))), never];
	if (!all.some((p) => p.role === w.role)) return [...said('Not just now.', 'dim'), never];
	const v = P.view!, name = (c: string) => P.chars.find((x) => x.id === c)?.name ?? c, people = (ids: SeatId[], tap: (id: SeatId) => () => void) => choices(ids.map((id) => btn(id === P.seat ? 'Me' : nameOf(id), tap(id), { of: dress(id), style: w.who === id ? 'on' : undefined })));
	const live = v.order.filter((id) => v.seats.find((s) => s.id === id)?.alive !== false), grid = (tap: (c: string) => () => void) => choices(['townsfolk', 'outsider', 'minion', 'demon'].flatMap((t) => P.chars.filter((c) => c.team === t)).map((c) => btn(c.name, tap(c.id), { pic: c.id })));
	const sure = (text: string, label: string, use: object) => [as({ k: 'warn', text, button: btn(label, send(use), { style: 'danger', key: 'enter' }) }, blank())];
	if (w.role === 'boomdandy') return [...said('The Boomdandy went off. Whoever the most of you point at dies. Whom do you point at?', 'gold'), people(live, (id) => send({ who: id }))];
	if (w.role === 'yaggababble') return [...said('Everybody hears you say it. Say it aloud as well, if you are talking. For each time today, somebody might die tonight.', 'gold'), choices([btn('Say it', send({}), { style: 'primary', key: 'enter' })]), never];
	if (w.role === 'mezepheles') return [...said('Who said it, where the Storyteller could not hear? Nobody else sees this. Only the first good player to say it counts.', 'gold'), people(v.order.filter((id) => id !== P.seat), (id) => send({ who: id })), never];
	if (w.role === 'alchemist') return [...said('Who is the Minion whose ability you have? Once a day. If you are right and somebody is executed today, the Demon has to choose them tonight.', 'gold'), people(live.filter((id) => id !== P.seat), (id) => set({ ...w, who: id })),
		...(w.who === null ? [] : sure('Everyone hears it.', `Say it is ${nameOf(w.who)}`, { who: w.who })), never];
	if (w.role === 'magician') return [...said('Who is the Wraith? Once a day. If you are right and somebody is executed today, the Demon has to choose them tonight.', 'gold'), people(live.filter((id) => id !== P.seat), (id) => set({ ...w, who: id })),
		...(w.who === null ? [] : sure('Everyone hears it.', `Say it is ${nameOf(w.who)}`, { who: w.who })), never];
	if (w.role === 'psychopath') return [...said('Kill a player, in front of everybody. Once a day, before the nominations.', 'gold'), people(live.filter((id) => id !== P.seat), (id) => set({ ...w, who: id })),
		...(w.who === null ? [] : sure('Everyone hears it.', `Strike at ${nameOf(w.who)}`, { who: w.who })), never];
	if (w.role === 'vizier') { const n = v.nominations.at(-1); return [...said(n ? `${nameOf(n.nominee)} is executed at once, if any good player voted for it.` : 'Nobody has been voted on.', 'gold'), ...(n ? sure('Everyone hears it.', `Execute ${nameOf(n.nominee)}`, {}) : []), never]; }
	if (w.role === 'alsaahir') {
		const as_ = (id: SeatId) => w.guesses.find((g) => g.player === id)?.character, next = (id: SeatId) => set({ ...w, guesses: [...w.guesses.filter((g) => g.player !== id), ...(as_(id) === undefined ? [{ player: id, character: 'minion' }] : as_(id) === 'minion' ? [{ player: id, character: 'demon' }] : [])] }), of = (t: string) => w.guesses.filter((g) => g.character === t).map((g) => g.player);
		return [...said('Once a day: name every Minion and every Demon, dead or alive. If all of it is right, good wins. Tap a name once for a Minion, twice for the Demon.', 'gold'),
			choices(v.order.filter((id) => id !== P.seat).map((id) => btn(nameOf(id) + (as_(id) ? as_(id) === 'demon' ? ': Demon' : ': Minion' : ''), next(id), { of: dress(id), style: as_(id) === 'demon' ? 'danger' : as_(id) ? 'on' : undefined }))),
			...(of('demon').length ? sure('Everyone hears it.', 'Name them', { minions: of('minion'), demons: of('demon') }) : []), never];
	}
	if (w.role === 'mayor') return [...said('You may stop the riot. If only one Riot is left alive, good wins; if there are more, evil does.', 'gold'), ...sure('It ends the game, one way or the other.', 'Stop the riot', {}), never];
	if (w.role === 'cult-leader') return [...said('Everyone is asked, aloud, to join your cult. If every good player does, your team wins.', 'gold'), choices([btn('Ask them', send({}), { style: 'primary', key: 'enter' })]), never];
	if (w.role === 'puzzlemaster') return [...said('One guess, once a game: who is the one who is drunk? If you are right you learn who the Demon is, and if not you are told wrong.', 'gold'), people(v.order.filter((id) => id !== P.seat), (id) => set({ ...w, who: id })),
		...(w.who === null ? [] : sure('You guess once.', `Guess ${nameOf(w.who)}`, { who: w.who })), never];
	if (w.role === 'amnesiac') {
		const g = w.rule ?? {}, part = <K extends string>(title: string, key: 'when' | 'who' | 'what' | 'how', of: Record<K, string>) => [rubric(title), choices((Object.keys(of) as K[]).map((k) => btn(of[k], set({ ...w, rule: { ...g, [key]: k } }), { style: g[key] === k ? 'on' : undefined })))];
		const all_ = g.when && g.who && g.what && g.how ? (g as Rule) : null;
		return [...said('Once a day: put together what you think your ability is, and learn how near you are. Cold, warm, hot, or bingo.', 'gold'),
			...part('When', 'when', RULE_WHEN), ...part('About whom', 'who', RULE_WHO), ...part('What it asks', 'what', RULE_WHAT), ...part('How it answers', 'how', RULE_HOW),
			...(all_ ? [...said(sayRule(all_), 'gold'), choices([btn('Guess this', send({ guess: all_ }), { style: 'primary', key: 'enter' })])] : said('One of each.', 'dim')), never];
	}
	if (w.role === 'amnesiac-ask') {
		const n = all.find((p) => p.role === w.role)?.takes ?? 0, got = w.guesses.map((x) => x.player), flip = (id: SeatId) => set({ ...w, guesses: (got.includes(id) ? w.guesses.filter((x) => x.player !== id) : [...w.guesses, { player: id, character: '' }]).slice(-n) });
		return [...said(n ? `Your ability is used by day, once each day. Choose ${n === 1 ? 'a player' : n === 2 ? 'two players' : 'three players'}: you are told an answer, and not what was asked.` : 'Your ability is used by day, once each day. You are told an answer, and not what was asked.', 'gold'),
			...(n ? [choices(v.order.map((id) => btn(id === P.seat ? 'Me' : nameOf(id), flip(id), { of: dress(id), style: got.includes(id) ? 'on' : undefined })))] : []), choices([btn('Ask', send({ whom: got }), { style: 'primary', key: 'enter', disabled: got.length !== n })]), never];
	}
	if (w.role === 'fisherman') return [...said('Advice from the Storyteller, once a game.', 'gold'), choices([btn('Ask for it now', send({}), { style: 'primary', key: 'enter' })]), never];
	if (w.role === 'klutz' || w.role === 'moonchild') return [...said(w.role === 'klutz' ? 'Choose a living player. If they are evil, your team loses.' : 'Choose a living player. If they are good, they die tonight.', 'gold'), people(live, (id) => set({ ...w, who: id })),
		...(w.who === null ? [] : sure('Everyone hears it. You choose once.', `Choose ${nameOf(w.who)}`, { who: w.who })), never];
	if (w.role === 'juggler') {
		const n = w.guesses.length, done = n ? [...w.guesses.flatMap((g) => said(`${g.player === P.seat ? 'I am' : `${nameOf(g.player)} is`} the ${name(g.character)}.`)), choices([btn(n < 5 ? `Say ${n === 1 ? 'this one' : `these ${n}`}` : 'Say these five', send({ guesses: w.guesses }), { style: 'primary', key: 'enter' })])] : [];
		if (w.who !== null) return [...said(`${nameOf(w.who)} is the\u2026`, 'gold'), grid((c) => set({ ...w, who: null, guesses: [...w.guesses, { player: w.who!, character: c }] })), choices([btn('Someone else', set({ ...w, who: null }), { style: 'quiet', key: 'escape' })])];
		return [...said(n ? 'Another guess? Five at most.' : 'Guess up to five characters. Tonight you learn how many were right.', 'gold'), ...done, ...(n < 5 ? [people(v.order.filter((id) => !w.guesses.some((g) => g.player === id)), (id) => set({ ...w, who: id }))] : []), never];
	}
	const ask = w.role === 'artist';
	if (w.who === null) return [...said(ask ? 'One question, once a game, answered yes or no. About whom?' : 'Say something of a player. If yours is the ability and it is true, somebody dies tonight.', 'gold'), people(v.order, (id) => set({ ...w, who: id })), never];
	const them = w.who;
	return [...said(ask ? `Is ${nameOf(them)}\u2026` : `${nameOf(them)} is\u2026`, 'gold'), choices(KIND_SAY.map(([is, label]) => btn(label, send({ who: them, is })))), grid((c) => send({ who: them, is: c })), choices([btn('Someone else', set({ ...w, who: null }), { style: 'quiet', key: 'escape' })])];
}
const mainDock = (): Row => {
	const n = news().length, talk = !desk() && P.bots.length && P.view?.phase !== 'over' ? [btn(n ? `Talk (${n})` : 'Talk', openTalk, { style: n ? 'on' : undefined })] : [];
	const buttons = [...(desk() ? [] : [btn(talk.length ? 'Notes' : 'My notes', openNotebook, { style: 'primary' })]), ...talk, ...(P.chars.length && !desk() ? [btn('Script', openScript)] : []), btn('Menu', openMenu)];
	return as({ k: 'buttons', both: true, line: true, buttons }, buttonBlock(buttons));
};
/** During a count: my hand, held where a thumb is, until the clock has gone by. */
function handDock(): Row[] {
	const how = ballot(), vote = P.vote!;
	const said_ = how === 'none' ? 'You have no vote to give.' : how === 'taken' ? `Your vote is in: hand ${P.seat !== null && vote.counted.includes(P.seat) ? 'up' : 'down'}.` : P.handUp ? 'Your hand is up.' : handWords().note ?? 'Your hand is down.';
	return [...said(said_, how === 'open' ? 'gold' : 'dim'), ...(how === 'open' ? [buttonBlock([btn(P.handUp ? 'Lower my hand' : P.sure === 'hand' ? 'Yes, use my last vote' : 'Raise my hand', turnHand, { style: P.handUp ? 'on' : 'primary', key: 'space', width: INNER })])] : [mainDock()])];
}
/** The script: everyone who might be in play, and how many of each to look for. Pressed again, it is put away. */
function openScript() { const on = P.menu === 'chars'; P.direct = !on; P.menu = on ? null : 'chars'; render(); }
const openMenu = () => { P.direct = false; P.menu = 'home'; render(); };

function mainScreen(): Row[] {
	const rows: Row[] = P.view && desk() ? [...deskRows(), ...acrossRows(), endPanel(), ...(ACROSS.includes(P.menu) ? [] : tellerRows())] : P.view ? [...talkDoor(), ...ring(), ...bluffRow(), ...(!P.vote?.voting && P.view?.phase !== 'setup' ? [notesSwitch()] : []), ...tellerRows()] : [];
	const me = P.seat === null ? '' : nameOf(P.seat), evil = P.card?.team === 'evil';
	rows.push(rubric(`You are ${me}`));
	if (!P.card) rows.push(...said('Your character will appear here once the Storyteller deals.', 'dim'));
	else if (!P.showCard) rows.push(buttonBlock([btn('Show my character', () => { P.showCard = true; render(); })]), ...said('Hidden, in case someone is looking over your shoulder.', 'dim'));
	else rows.push(as({ k: 'portrait', id: P.card.id, ground: evil ? 'evil' : 'good' }, blank()), row(txt(P.card.name, evil ? 'evil' : 'good', 'heading')), ...said(P.card.ability), ...said('You are ' + (evil ? 'evil.' : 'good.'), 'dim'), buttonBlock([btn('Hide it', () => { P.showCard = false; render(); })]));
	rows.push(endPanel());
	if (P.away === 'game' && !inFrame) rows.push(...said('The Storyteller has stepped out for a moment. The game waits for them, and your seat is kept.', 'gold'), endPanel());
	if (P.view?.phase === 'over' && !inFrame) rows.push(...said('The lobby stays open: the next game begins on this same page.', 'dim'), endPanel(), ...lobbyTalk());
	if (P.view?.phase === 'day' && P.view.nominations.length) {
		rows.push(rubric('Today'));
		for (const n of P.view.nominations) rows.push(...said(`${nameOf(n.nominator)} nominated ${nameOf(n.nominee)}: ${n.riot ? 'a riot, no vote' : n.votes === null ? 'voting now' : n.secret ? 'a secret vote' : n.votes + (n.votes === 1 ? ' vote' : ' votes')}`));
		rows.push(endPanel());
	}
	if (!inFrame) rows.push(buttonBlock([btn('Not me: change seat', () => { P.link?.send({ t: 'leave-seat' }); P.seat = null; P.card = null; render(); }, { style: 'quiet' })]));
	return rows;
}

/** The script's teams as the player's pages head them. */
const TEAM: Record<string, string> = { townsfolk: 'Townsfolk', outsider: 'Outsiders', minion: 'Minions', demon: 'Demons', traveller: 'Travellers', fabled: 'Fabled' };

/** Ask the Storyteller for a word (perhaps about one player). They decide what, if anything, to tell you. */
function askForChat(about?: SeatId) {
	P.link?.send({ t: 'chat', about });
	P.chatNote = 'Asked. Nothing is told to you until the Storyteller speaks with you' + (village ? ' (or open People and ask them to meet you)' : '') + '.';
	render();
}

/**
 * The notebook: a row for every other player, in the circle's order, showing only what this player has
 * written: their mark, guess and words. Nothing comes from the game, not even who has died.
 */
function notebookRows(): Row[] {
	const v = P.view, mine = notes();
	const rows: Row[] = [noteNav(), rubric('Your notebook', CARD_COLS)];
	const page = () => rows.push(writingRow('page', 'Your own page: only you can read it', ownPage(), keepPage, MAX_PAGE, 'Suspicions, plans, who said what...'), blank());
	if (inLobby()) return page(), [...rows, ...said('Kept on this phone as you write. Once the game begins there is a note for each player too.', 'dim')];
	rows.push(noteTabs('notebook'), ...said('Tap a player to write on them. The Storyteller can read these; only what the night told you is filled in.', 'dim'), ...bluffRow());
	// (first my own line: who I am telling them I am)
	const own = P.seat === null ? undefined : mine[P.seat];
	if (P.seat !== null && v?.order.includes(P.seat)) rows.push(as({ k: 'entry', label: 'You', sub: own?.claim ? 'telling them: ' + own.claim + (own.lines?.length ? ', ' + lineText(own.lines.at(-1)!) : '') : 'Who you tell them you are', of: wornBy(own, P.seat), act: () => openNote(P.seat!, 'notebook') }, buttonBlock([btn('You tell them: ' + (own?.claim ?? 'nothing yet'), () => openNote(P.seat!, 'notebook'))], CARD_INNER)));
	for (const id of v?.order ?? []) {
		if (id === P.seat) continue;
		const n = mine[id] ?? {};
		const [pf, pb] = personInk(v!.order.indexOf(id));
		const team = wornBy(undefined, id).known;
		const words = [team ? 'told: your ' + (team === 'Demon' ? 'Demon' : 'fellow evil, a Minion') : '', (n.marks ?? []).map((m) => MARK_LABEL[m].toLowerCase()).join(', '), n.claim ? 'claims ' + n.claim : '', n.guess ? 'maybe ' + n.guess : '', n.lines?.length ? lineText(n.lines.at(-1)!) : ''].filter(Boolean).join(' \u00b7 ');
		rows.push(as({ k: 'entry', label: nameOf(id), sub: words || 'Tap to write', of: wornBy(n, id), act: () => openNote(id, 'notebook') }, blockRow(3, (c) => {
			const w = Math.min(c.w, CARD_INNER);
			c.g.fill({ x: c.x, y: c.y, w, h: 3 }, ' ', 4, 0);
			const name = [...nameOf(id)].slice(0, 14).join('');
			c.g.text(c.x, c.y, name, pf, pb || 0);
			const marks = (n.marks ?? []).map((m) => MARK_LABEL[m]).join(', ');
			const room = w - [...name].length - 2, shown = [...marks].length > room ? (n.marks ?? []).map((m) => MARK_SIGN[m]).join(' ') : marks;
			c.g.text(c.x + w - [...shown].length, c.y, shown, n.marks?.includes('trust') ? 12 : 8, 0);
			const said = [n.claim ? 'claims ' + n.claim : '', n.guess ? 'maybe ' + n.guess : ''].filter(Boolean).join(', ');
			c.g.text(c.x + 1, c.y + 1, [...(said || (hasNote(n) ? '' : 'tap to write'))].slice(0, w - 2).join(''), said ? 6 : 3, 0);
			const last = n.lines?.at(-1);
			if (last) c.g.text(c.x + 1, c.y + 2, [...lineText(last)].slice(0, w - 2).join(''), 4, 0);
			c.hit({ x: c.x, y: c.y, w, h: 3 }, () => openNote(id, 'notebook'));
		})));
	}
	rows.push(blank(), notesSwitch(), endPanel());
	page();
	if (!P.teller) rows.push(blank(), rubric('A word with the Storyteller', CARD_COLS), ...buttonRows([btn('Ask for a chat', () => askForChat(), { style: 'primary' })]));
	if (P.chatNote) rows.push(...said(P.chatNote, 'dim'));
	return rows;
}

/** Is this one near enough to hear me, and who else is? */
function reach(id: SeatId): { near: boolean; others: number[] } { const at = P.view?.order.indexOf(id) ?? -1, all = village?.earshot() ?? []; return { near: all.includes(at), others: all.filter((i) => i !== at) }; }
/** On my way to a word with them: it opens when we are face to face. */
let heading: { id: SeatId; until: number } | null = null;
function headFor(id: SeatId) { heading = { id, until: Date.now() + 60000 }; if (!desk()) { P.menu = null; P.direct = false; } render(); }
let heardWas = '';
setInterval(() => {
	if (!village || P.view?.phase !== 'day') { heading = null; return; }
	if (heading && Date.now() > heading.until) heading = null;
	if (heading && reach(heading.id).near) { const { id } = heading; heading = null; if (!desk()) talkTo(id); else render(); return; }
	// (who can hear changes as people come and go)
	const to = desk() ? P.pick : P.menu === 'talk' ? P.talkTo : null;
	if (to === null || !P.bots.includes(to)) return;
	const r = reach(to), now = `${to} ${r.near} ${r.others} ${village.meeting(P.view.order.indexOf(to))}`;
	if (now !== heardWas) { heardWas = now; render(); }
}, 400);
/** What may be said next, or what the sentence begun still wants: each with its key. */
function talkChoices(to: SeatId | null): Row[] {
	const all = to === null, d = P.draft, v = P.view;
	const set = (n: Partial<Draft>) => () => {
		const next: Draft = { ...(P.draft ?? { k: 'ask', players: [], characters: [] }), ...n };
		if (wants(next)) P.draft = next;
		else {
			P.draft = null;
			P.link?.send({ t: 'tap', to, say: toTap(next) });
			// (who I last said I am is kept in my own note)
			const me = P.seat, as_ = next.k === 'claim' ? P.chars.find((c) => c.id === next.role)?.name : undefined;
			if (me !== null && as_ && notes()[me]?.claim !== as_) setNote(me, (x) => ({ ...x, claim: as_ }));
			if (to !== null) {
				const w = P.waits = { by: to, after: P.talk.at(-1)?.n ?? 0, until: Date.now() + 6000 };
				setTimeout(() => { if (P.waits === w) { P.waits = null; render(); } }, 6100);
			}
		}
		render();
	};
	if (v?.phase !== 'day') return said(v?.phase === 'night' ? 'The town is asleep. You can talk to them by day.' : 'You can talk to them once the day begins.', 'dim');
	const far = to === null || !village ? null : reach(to);
	if (far && to !== null && !far.near) {
		return [...said(`${nameOf(to)} is too far off to hear you. A word in private is had face to face: go to them, or ask them to come to you.`, 'dim'), choices([
			btn('Go to ' + nameOf(to), () => { headFor(to); village?.goTo(v.order.indexOf(to)); }, { style: 'primary', key: 'g' }),
			village!.meeting(v.order.indexOf(to)) ? btn('They are on their way', () => {}, { disabled: true }) : btn('Ask them to come', () => { headFor(to); village?.askOver(v.order.indexOf(to)); })])];
	}
	if (!d) {
		const start = (k: Tap['k'], label: string) => btn(label, set({ k, players: [], characters: [], role: undefined, value: undefined, yes: undefined, none: undefined }));
		const ask: [Tap['k'], string][] = [['ask', 'Who are you?'], ['learnt', 'Any clues?'], ['whom', 'Any suspects?'], ['of', 'What of\u2026']];
		const tell: [Tap['k'], string][] = [['claim', 'I am\u2026'], ['clue', 'I learnt\u2026'], ['suspect', 'I suspect\u2026'], ['trust', 'I trust\u2026'], ['plan', 'Vote against\u2026'], ['rumour', 'Somebody said\u2026']];
		const rows = [choices([...(all ? [] : ask), ...tell.filter(([k]) => !all || FOR_ALL.includes(k))].map(([k, l]) => start(k, l)))];
		if (!far || to === null) return rows;
		const at = v.order.indexOf(to), hear = far.others.map((i) => (i < 0 ? 'the Storyteller' : nameOf(v.order[i]))), many = hear.length > 3 ? `${hear.slice(0, 2).join(', ')} and ${hear.length - 2} more` : hear.join(' and ');
		if (village!.sitting()) return [...said('Everyone at the table can hear this.', 'evil'), ...rows];
		return [...said(hear.length ? `${many} can hear you both. For a private word, go into a room together and lock the door.` : `Only ${nameOf(to)} can hear you.`, hear.length ? 'evil' : 'good'), ...rows,
			choices([village!.meeting(at) ? btn('That is all, thank you', () => { village?.partWays(); render(); }, { style: 'quiet', key: 'y' }) : btn('Come with me', () => { village?.askOver(at); setTimeout(render, 1200); }, { style: hear.length ? 'on' : 'quiet', key: 'y' })])];
	}
	const w = wants(d)!, out: Row[] = said(w.label, 'gold'), of: Button[] = [];
	if (w.k === 'player') of.push(...(v.order ?? []).filter((id) => !d.players.includes(id) && (d.k === 'clue' || id !== P.seat) && (id !== to || d.k === 'clue' || d.k === 'trust' || d.k === 'suspect')).map((id) => btn(id === P.seat ? 'Me' : nameOf(id), set({ players: [...d.players, id] }), { of: dress(id) })));
	else if (w.k === 'number') of.push(...Array.from({ length: w.upTo - w.from + 1 }, (_, i) => btn(w.words?.[i] ?? String(w.from + i), set({ value: w.from + i }), w.words ? {} : { key: String(w.from + i) })));
	else if (w.k === 'yes') of.push(btn(w.words[0], set({ yes: true })), btn(w.words[1], set({ yes: false })));
	else {
		// (what I am, or may safely say I am, comes first)
		const first = d.k === 'claim' ? [P.card?.team === 'good' ? P.card.id : undefined, ...bluffs().map(charNamed)] : [];
		const list = ['townsfolk', 'outsider', 'minion', 'demon'].flatMap((team) => P.chars.filter((c) => c.team === team && (w.of[0] === 'form' ? Object.hasOwn(FORMS, c.id) : w.of.includes(team)) && !d.characters.includes(c.id)));
		of.push(...list.sort((a, b) => Number(first.includes(b.id)) - Number(first.includes(a.id))).map((c) => btn(c.name, d.k === 'clue' && d.role ? set({ characters: [...d.characters, c.id] }) : set({ role: c.id }), { pic: c.id, style: first.includes(c.id) ? 'on' : undefined })));
	}
	const none = d.k === 'clue' && d.role && !d.players.length ? FORMS[d.role]?.none : undefined;
	if (none) of.push(btn(none, set({ none: true })));
	return [...out, choices(of), choices([btn('Never mind', () => { P.draft = null; render(); }, { style: 'quiet', key: 'escape' })])];
}
/** The last thing between us, and what they claim put in my notes with one tap. */
function speechRow(to: SeatId | null, side: Button[]): Row {
	const all = to === null;
	P.talkSeen = Math.max(P.talkSeen, P.talk.at(-1)?.n ?? 0);
	const lines = P.talk.filter((l) => (all ? l.to === null : l.to !== null && (l.by === to || l.to === to))), last = lines.at(-1), thinks = !!P.waits && P.waits.by === to;
	const theirs = last && last.by !== P.seat ? last : undefined, mine = theirs ? lines.at(-2) : last;
	const by = theirs?.by ?? to;
	return as({
		k: 'speech', who: by === null ? 'Everyone' : nameOf(by), of: by === null ? {} : dress(by),
		text: thinks ? 'is thinking\u2026' : theirs ? theirs.text : all ? 'What you say here, all the bots hear.' : last ? '\u2026' : 'What will you say?', dim: thinks || !theirs,
		mine: mine?.by === P.seat ? `You: ${mine.text}` : undefined,
		side: [...(theirs && !thinks ? jot(theirs) : []), ...side]
	}, blank());
}
/** What was just said, into my notes. */
function jot(l: TalkLine): Button[] {
	const n = notes()[l.by] ?? {}, name = l.is && P.chars.find((c) => c.id === l.is)?.name;
	if (name) return n.claim === name ? [] : [btn(`Note: says ${name}`, () => setNote(l.by, (x) => ({ ...x, claim: name })), { style: 'on', key: 'enter' })];
	if (!l.tells) return [];
	const few = l.among?.map((id) => P.chars.find((c) => c.id === id)?.name).filter(Boolean).join(', '), text = (few ? 'one of ' + few : l.text).slice(0, MAX_TEXT);
	if ((n.lines?.length ?? 0) >= MAX_LINES || n.lines?.some((x) => x.text === text.trim())) return [];
	return [btn('Note it', () => setNote(l.by, (x) => writeLine(x, null, text, stampNow())), { key: 'enter' })];
}
/** Everyone else at this table is made up. */
const alone = () => P.bots.length > 0 && !!P.view && P.view.order.every((id) => id === P.seat || P.bots.includes(id));
/** What was lately said aloud, by anyone in earshot: it stands with the talk, and needs no box of its own. */
function heardRows(most: number, brief = false): Row[] {
	const lines = (village?.heard() ?? []).filter((l) => !l.mine).slice(-most).reverse();
	// (across the foot of the town there is room for a line each; the last is in the speech above)
	if (brief) return lines.filter((l) => l.text !== P.talk.at(-1)?.text).slice(0, most - 1).flatMap((l) => said(`${l.name}: ${l.text}`, 'dim'));
	return lines.length ? [...said('Lately overheard', 'dim'), as({ k: 'said', lines: lines.map((l) => ({ who: l.name, to: '', text: l.text, open: false, lie: false, evil: false, day: P.view?.n ?? 1, tap: () => {} })) }, blank())] : [];
}
/** Talking to the made-up players, on a page of its own: whom to, the last words, and a sentence begun with one tap. */
function talkRows(): Row[] {
	const close = () => { P.menu = null; P.direct = false; P.draft = null; render(); };
	const to = P.talkTo, all = to === null, d = P.draft;
	const rows: Row[] = [navRow('Close', close), rubric(all ? 'To all the bots' : `To ${nameOf(to)}`, CARD_COLS)];
	const pick = (id: SeatId | null) => () => { P.talkTo = id; P.draft = null; render(); };
	if (P.bots.length > 1 && !d) rows.push(buttonBlock([...P.bots.map((id) => btn(nameOf(id), pick(id), { style: to === id ? 'on' as const : 'quiet' as const })), btn('All', pick(null), { style: all ? 'on' : 'quiet' })], CARD_INNER));
	rows.push(speechRow(to, []), ...talkChoices(to), endPanel());
	const lines = P.talk.filter((l) => (all ? l.to === null : l.to !== null && (l.by === to || l.to === to))).slice(-24, -1).reverse();
	if (!d && lines.length) rows.push(...said('Before that', 'dim'), as({ k: 'said', lines: lines.map((l) => ({ who: l.by === P.seat ? 'You' : nameOf(l.by), to: '', text: l.text, open: l.by === P.seat, lie: false, evil: false, day: l.day, tap: () => {} })) }, blank()));
	if (!d && all) rows.push(...heardRows(20));
	return rows;
}

// ---- a computer: everything in reach ---------------------------------------------------------------
//
// The circle stands beside the town all day, whoever is picked on it under it with their notes, and what is being
// said or chosen across the foot of the town, a key to each. With no village the same stands on the open book.

const RAIL = 'grimoire.rail';
const railOn = () => { try { return localStorage.getItem(RAIL) !== 'off'; } catch { return true; } };
const showRail = (on: boolean) => { try { localStorage.setItem(RAIL, on ? 'on' : 'off'); } catch { /* until it closes */ } render(); };
/** There is room for the circle and all that goes with it at once. */
const desk = () => room() === 'side' && P.seat !== null && !!P.view && P.view.phase !== 'setup' && P.status !== 'closed' && (!village || (railOn() && !village.sitting()));
/** What is chosen across the foot, the circle still in sight. */
const ACROSS: Menu[] = ['talk', 'claim', 'guess', 'nominate', 'slay', 'damsel', 'power'];
/** Things to tap, each with a key of its own on a computer. */
const choices = (list: Button[]): Row => {
	const keys = LIST_KEYS.filter((k) => !list.some((b) => b.key === k));
	return as({ k: 'buttons', choices: true, buttons: list.map((b) => (b.key || b.disabled ? b : { ...b, key: keys.shift() })) }, buttonBlock(list, CARD_INNER));
};
const dress = (id: SeatId) => wornBy(notes()[id], id);
/** Pick a player on the circle: their notes, and a word with them. */
function pickOne(id: SeatId | null) {
	P.pick = id; P.draft = null; P.menu = null; P.direct = false;
	if (id !== null) {
		if (P.bots.includes(id)) P.talkTo = id;
		else if (!notes()[id]?.claim && P.view?.phase === 'day') { P.noteSeat = id; P.noteFrom = 'desk'; P.menu = 'claim'; }
	}
	render();
}
/** Who they say they are, or who I think they are: one tap. */
function whoGrid(id: SeatId, key: 'claim' | 'guess', then: Menu): Button[] {
	const mine = notes(), now = mine[id]?.[key], others = Object.entries(mine).filter(([s]) => Number(s) !== id);
	// (for myself, what is safe to say comes first)
	const safe = id === P.seat ? bluffs() : [], first = (name: string) => Number(safe.includes(name));
	return ['townsfolk', 'outsider', 'traveller', 'minion', 'demon'].flatMap((team) => P.chars.filter((c) => c.team === team)).sort((a, b) => first(b.name) - first(a.name)).map((c) => {
		// (two of one character is worth seeing)
		const by = others.filter(([, o]) => o.claim === c.name).map(([s]) => nameOf(Number(s))).join(', ');
		return btn(c.name + (by ? ` (${by})` : ''), () => { P.menu = then; setNote(id, (x) => { const { [key]: was, ...rest } = x; return was === c.name ? rest : { ...rest, [key]: c.name }; }); }, { pic: c.id, style: now === c.name ? 'on' : undefined });
	});
}
/** Whom to nominate, or to shoot, with what I have noted of each. */
function whomRows(what: 'nominate' | 'slay' | 'damsel', shut: () => void): Row[] {
	const v = P.view!, sure = P.sure?.startsWith(what + ' ') ? Number(P.sure.slice(what.length + 1)) : null, shot = what === 'slay';
	const never = choices([btn('Never mind', () => { P.sure = null; shut(); }, { style: 'quiet', key: 'escape' })]);
	if (what === 'nominate') return [...said(v.riot ? 'It is for you to nominate, at once: whoever you name dies.' : 'Whom do you nominate?', 'gold'), choices([...v.order.filter((id) => (v.riot ? v.seats.find((s) => s.id === id)?.alive : v.oncemore === P.seat || !v.nominations.some((n) => n.nominee === id))), ...(P.chars.some((c) => c.id === 'atheist') && (v.riot || !v.nominations.some((n) => n.nominee === STORYTELLER)) ? [STORYTELLER] : [])].map((id) => btn(id === STORYTELLER ? 'The Storyteller' : id === P.seat ? 'Me' : nameOf(id), () => { P.link?.send({ t: 'nominate', nominee: id }); shut(); }, { of: dress(id) }))), never];
	return [...said(shot ? 'Whom do you shoot? If they are the Demon, they die.' : 'Who is the Damsel? If a Minion guesses right, evil wins.', 'gold'),
		choices(v.order.filter((id) => id !== P.seat && v.seats.find((s) => s.id === id)?.alive !== false).map((id) => btn(nameOf(id), () => { P.sure = what + ' ' + id; render(); }, { of: dress(id), style: sure === id ? 'on' : undefined }))),
		...(sure === null ? [] : [as({ k: 'warn', text: shot ? 'One shot a game, and everyone hears it.' : 'Everyone hears it, and only the first guess by a Minion counts.', button: btn(shot ? `Shoot ${nameOf(sure)}` : `Say it is ${nameOf(sure)}`, () => { P.sure = null; P.link?.send({ t: what, target: sure }); shut(); }, { style: 'danger', key: 'enter' }) }, blank())]), never];
}
/** What stands across the foot just now, if anything. */
function acrossRows(): Row[] {
	const m = P.menu, shut = () => { P.menu = null; render(); };
	if ((m === 'claim' || m === 'guess') && P.noteSeat !== null) {
		const id = P.noteSeat, then = P.noteFrom === 'desk' ? null : 'note' as const;
		return [...said(id === P.seat ? 'You tell them you are the\u2026' : m === 'claim' ? `${nameOf(id)} says they are the\u2026` : `You think ${nameOf(id)} is the\u2026`, 'gold'), choices(whoGrid(id, m, then)), choices([btn('Not now', () => { P.menu = then; render(); }, { style: 'quiet', key: 'escape' })])];
	}
	if (m === 'nominate' || m === 'slay' || m === 'damsel') return whomRows(m, shut);
	if (m === 'power') return powerRows(shut);
	const to = m === 'talk' && P.talkTo === null ? null : P.pick;
	if (P.view?.phase !== 'day' || (to === null ? m !== 'talk' : !P.bots.includes(to))) return [];
	return [speechRow(to, [...(P.draft || P.bots.length < 2 ? [] : [to === null ? btn('Only one', () => { P.menu = null; P.talkTo = P.pick; render(); }) : btn('Tell everyone', () => { P.talkTo = null; P.menu = 'talk'; render(); })]), ...(P.draft ? [] : [btn('Close', () => pickOne(null), { style: 'quiet', key: 'escape' })])]), ...talkChoices(to), ...(to === null && !P.draft ? heardRows(4, true) : [])];
}
/** Me, picked: who I am telling the others I am, so that I keep to it. */
function selfRows(id: SeatId): Row[] {
	const n = notes()[id] ?? {};
	return [as({
		k: 'person', name: 'You', sub: P.card && P.showCard ? 'the ' + P.card.name : '', of: wornBy(n, id),
		slots: [{ label: 'You tell them', name: n.claim ?? '?', pic: charNamed(n.claim), act: () => { P.noteSeat = id; P.noteFrom = 'desk'; P.draft = null; P.menu = P.menu === 'claim' ? null : 'claim'; render(); }, key: 'r' }],
		buttons: [btn('More', () => openNote(id, 'desk'))], side: []
	}, row(txt('You'))),
	...(n.lines ?? []).slice(-2).flatMap((l) => said(lineText(l), 'dim')),
	...((n.lines?.length ?? 0) < MAX_LINES ? [field('line-' + id + '-new', 'Note', '', (val) => setNote(id, (x) => writeLine(x, null, val, stampNow())), MAX_TEXT, 'What you have told them\u2026')] : [])];
}
/** Whoever is picked: who they say they are, who I think they are, and the rest of what is noted, a tap each. */
function personRows(id: SeatId): Row[] {
	if (id === P.seat) return selfRows(id);
	const v = P.view!, n = notes()[id] ?? {}, s = v.seats.find((x) => x.id === id), w = wornBy(n, id), others = v.order.filter((x) => x !== P.seat), at = others.indexOf(id);
	const open = (m: 'claim' | 'guess') => () => { P.noteSeat = id; P.noteFrom = 'desk'; P.draft = null; P.menu = P.menu === m ? null : m; render(); };
	const has = (m: 'trust' | 'suspect') => !!n.marks?.includes(m), step = (d: number) => () => pickOne(others[(at + d + others.length) % others.length]);
	const sub = [w.known === 'Demon' ? 'your Demon' : w.known === 'Minion' ? 'evil with you' : '', s && !s.alive ? (s.ghostVote ? 'dead, with a vote left' : 'dead, vote used') : ''].filter(Boolean).join(', ');
	return [as({
		k: 'person', name: nameOf(id), sub, of: w,
		slots: [{ label: 'They say', name: n.claim ?? '?', pic: charNamed(n.claim), act: open('claim'), key: 'r' }, { label: 'You think', name: n.guess ?? '?', pic: charNamed(n.guess), act: open('guess'), key: 'f' }],
		buttons: [btn('Trust', () => setNote(id, (x) => toggleMark(x, 'trust')), { key: 'z', style: has('trust') ? 'on' : undefined }), btn('Suspect', () => setNote(id, (x) => toggleMark(x, 'suspect')), { key: 'x', style: has('suspect') ? 'on' : undefined }),
			...(village ? [btn('Go to', () => village?.goTo(v.order.indexOf(id)), { key: 'g' })] : []), btn('More', () => openNote(id, 'desk'))],
		side: [btn('Back', step(-1), { key: 'q', style: 'quiet', aria: 'The player before' }), btn('Next', step(1), { key: 'e', style: 'quiet', aria: 'The next player' })]
	}, row(txt(nameOf(id)))),
	...(n.lines ?? []).slice(-2).flatMap((l) => said(lineText(l), 'dim')),
	...((n.lines?.length ?? 0) < MAX_LINES ? [field('line-' + id + '-new', 'Note', '', (val) => setNote(id, (x) => writeLine(x, null, val, stampNow())), MAX_TEXT, 'Write a note\u2026')] : [])];
}
/** The Demon's bluffs, always in sight of whoever was told them. */
function bluffRow(): Row[] {
	const list = bluffs();
	return list.length && P.view?.phase !== 'over' ? [as({ k: 'few', label: 'Safe to claim', items: list.map((name) => ({ name, pic: charNamed(name) ?? '' })) }, row(txt('Safe to claim: ' + list.join(', '), 'dim')))] : [];
}
function deskRows(): Row[] {
	const id = P.pick !== null && P.view!.order.includes(P.pick) ? P.pick : null, go = (m: Menu) => () => { P.direct = true; P.menu = m; render(); };
	return [...ring(), ...bluffRow(), ...(id !== null ? personRows(id) : [
		...(P.latest ? said(P.latest) : []), ...said('Pick a player to note who they say they are' + (P.bots.length && P.view?.phase === 'day' ? ', or to talk.' : '.'), 'dim'),
		...(village ? [as({ k: 'buttons', choices: true, buttons: [btn('All my notes', go('notebook')), btn('Script', openScript), btn('My character', go('me')), ...(P.log ? [btn('What I was told', go('log'))] : [])] }, blank())]
			: ACROSS.includes(P.menu) ? [] : [as({ k: 'buttons', choices: true, buttons: [...(P.bots.length && P.view?.phase !== 'over' ? [btn(news().length ? `${nameOf(news().at(-1)!.by)} wants a word` : 'Talk', openTalk, { key: 't', style: news().length ? 'on' as const : undefined }), btn('Tell everyone', () => { P.talkTo = null; P.menu = 'talk'; render(); })] : []), btn('All my notes', go('notebook'), { key: 'n' }), btn('Script', openScript, { key: 'b' })] }, blank())])
	])];
}

/**
 * The player's menu (like the Storyteller's, without anyone's character): the circle with their own notes,
 * the script's characters, their own character, and what they have been told (if the Storyteller keeps it).
 */
function menuRows(): Row[] {
	const go = (m: Menu) => () => { P.menu = m; render(); };
	const back = (label: string, m: Menu) => (P.direct && m === 'home' ? navRow(village ? 'Town' : 'Close', () => { P.direct = false; P.menu = null; render(); }) : navRow(label, go(m)));
	const v = P.view;
	const dim = (s: string) => said(s, 'dim');
	switch (P.menu) {
		case 'circle':
			if (!v) break;
			return [noteNav(), rubric('Your notebook', CARD_COLS), noteTabs('circle'), ...ring(true), ...bluffRow(), notesSwitch(), ...dim('Tap a player to note what they claim, what you think, and what happens. You write all of it; the Storyteller can read it.'),
				// (the signs, two to a line)
				...MARKS.flatMap((m, i) => (i % 2 ? [] : [as({ k: 'none' }, row(txt(pad(MARK_SIGN[m] + ' ' + MARK_LABEL[m].toLowerCase(), 20) + MARK_SIGN[MARKS[i + 1]] + ' ' + MARK_LABEL[MARKS[i + 1]].toLowerCase(), 'dim')))]))];
		case 'notebook':
			return notebookRows();
		case 'talk':
			return talkRows();
		case 'power': {
			const shut = () => { P.menu = null; P.direct = false; render(); };
			return [navRow('Close', shut), rubric(P.power ? POWER_WORDS[P.power.role] ?? 'Try an ability' : 'Pretend an ability', CARD_COLS), ...powerRows(shut)];
		}
		case 'nominate':
		case 'slay':
		case 'damsel': {
			const shut = () => { P.menu = null; P.direct = false; P.sure = null; render(); };
			return [navRow('Close', shut), rubric(P.menu === 'slay' ? 'I am the Slayer' : P.menu === 'damsel' ? 'Guess the Damsel' : 'Nominate', CARD_COLS), ...whomRows(P.menu, shut)];
		}
		case 'note': {
			const id = P.noteSeat;
			if (id === null || !v) break;
			const n = notes()[id] ?? {};
			if (id === P.seat) return [P.noteFrom === 'desk' ? navRow('Back', () => { P.menu = null; render(); }) : back(P.noteFrom === 'circle' ? 'The circle' : 'The notebook', P.noteFrom), rubric('You', CARD_COLS),
				...said('Who you are telling the others you are, to keep your story straight. Only you see this.', 'dim'), ...bluffRow(),
				as({ k: 'slots', items: [{ label: 'You tell them', name: n.claim ?? 'nothing yet', pic: charNamed(n.claim), act: go('claim') }] }, buttonBlock([btn('You tell them: ' + (n.claim ?? 'nothing yet'), go('claim'))], CARD_INNER)), blank(),
				...(!n.claim && P.chars.length ? [choices(whoGrid(id, 'claim', 'note'))] : []),
				row(txt('What you have told them (empty a line to remove it)', 'dim')),
				...(n.lines ?? []).map((l, i) => field('line-' + id + '-' + i, l.when || 'Note', l.text, (val) => setNote(id, (x) => writeLine(x, i, val)), MAX_TEXT, 'tap to write')),
				...((n.lines?.length ?? 0) < MAX_LINES ? [field('line-' + id + '-new', 'Add', '', (val) => setNote(id, (x) => writeLine(x, null, val, stampNow())), MAX_TEXT, 'told Agnes 1 as the Empath...')] : [])];
			const rows: Row[] = [P.noteFrom === 'desk' ? navRow('Back', () => { P.menu = null; render(); }) : back(P.noteFrom === 'circle' ? 'The circle' : 'The notebook', P.noteFrom), rubric(nameOf(id), CARD_COLS)];
			rows.push(as({ k: 'slots', items: [
				{ label: 'They claim', name: n.claim ?? 'nothing yet', pic: charNamed(n.claim), act: go('claim') }, { label: 'You think', name: n.guess ?? 'not sure', pic: charNamed(n.guess), act: go('guess') }
			] }, buttonBlock([btn('Claims: ' + (n.claim ?? 'nothing yet'), go('claim')), btn('You think: ' + (n.guess ?? 'not sure'), go('guess'))], CARD_INNER)), blank());
			if (P.bots.includes(id) && v.phase !== 'over') rows.push(...buttonRows([btn('Talk to ' + nameOf(id), () => talkTo(id))]));
			// (with nothing noted yet, who they say they are is one tap from here)
			if (!n.claim && P.chars.length) rows.push(...said('They say they are the\u2026', 'gold'), choices(whoGrid(id, 'claim', 'note')));
			rows.push(...tickGrid(MARKS.map((m) => ({ label: MARK_LABEL[m], on: !!n.marks?.includes(m), tone: m === 'suspect' || m === 'lying' ? ('evil' as const) : undefined, act: () => setNote(id, (x) => toggleMark(x, m)) })), 2, CARD_INNER));
			rows.push(row(txt('What happened (empty a line to remove it)', 'dim')));
			(n.lines ?? []).forEach((l, i) => rows.push(field('line-' + id + '-' + i, l.when || 'Note', l.text, (val) => setNote(id, (x) => writeLine(x, i, val)), MAX_TEXT, 'tap to write')));
			const when = stampNow();
			if ((n.lines?.length ?? 0) < MAX_LINES) rows.push(field('line-' + id + '-new', when ? 'Add, ' + when : 'Add', '', (val) => setNote(id, (x) => writeLine(x, null, val, when)), MAX_TEXT, 'a claim, a lie, an ability used...'));
			if (!P.teller) rows.push(blank(), ...buttonRows([btn('Ask for a chat about ' + nameOf(id).slice(0, 10), () => askForChat(id), { style: 'quiet' })]));
			if (P.chatNote) rows.push(...dim(P.chatNote));
			// Round the circle, one neighbour at a time.
			const others = v.order.filter((s) => s !== P.seat), at = others.indexOf(id);
			const step = (d: number) => { const to = others[(at + d + others.length) % others.length]; return btn((d < 0 ? '< Back to ' : 'On to ') + nameOf(to).slice(0, 10) + (d > 0 ? ' \u203a' : ''), () => openNote(to, P.noteFrom), { style: 'quiet' }); };
			if (others.length > 1) rows.push(footButtons(step(-1), step(1)));
			return rows;
		}
		case 'claim':
		case 'guess': {
			const id = P.noteSeat, key = P.menu;
			if (id === null) break;
			const n = notes()[id] ?? {};
			const rows: Row[] = [P.noteFrom === 'desk' ? navRow('Back', () => { P.menu = null; render(); }) : back(id === P.seat ? 'You' : nameOf(id), 'note'), rubric(id === P.seat ? 'You tell them' : nameOf(id), CARD_COLS),
				...(id === P.seat ? [] : [tabStrip([{ label: 'They claim', on: key === 'claim', act: go('claim') }, { label: 'You think', on: key === 'guess', act: go('guess') }], CARD_COLS)])];
			// (who else has said they are this: two of one character is worth seeing)
			const others = Object.entries(notes()).filter(([s]) => Number(s) !== id), claimed = (name: string) => others.filter(([, o]) => o.claim === name).map(([s]) => nameOf(Number(s))).join(', ');
			for (const [team, label] of Object.entries(TEAM)) {
				const cs = P.chars.filter((c) => c.team === team && team !== 'fabled');
				if (!cs.length) continue;
				rows.push(row(txt(label, 'rubric')), ...tickGrid(cs.map((c) => ({
					label: c.name, pic: c.id, sub: claimed(c.name) && 'claimed: ' + claimed(c.name), on: n[key] === c.name, tone: team === 'minion' || team === 'demon' ? ('evil' as const) : undefined,
					act: () => { P.menu = P.noteFrom === 'desk' ? null : 'note'; setNote(id, (x) => { const { [key]: was, ...rest } = x; return was === c.name ? rest : { ...rest, [key]: c.name }; }); }
				})), 2, CARD_INNER));
			}
			if (!P.chars.length) rows.push(...dim('The script comes once the Storyteller has chosen it.'));
			return rows;
		}
		case 'wipe':
			return [back('Menu', 'home'), rubric('Clear your notes?', CARD_COLS), ...dim('Everything you have written in room ' + P.code + ' is rubbed out: your own page and the notes on every player.'), endPanel(),
				footButtons(btn('\u2039 Keep', go('home'), { style: 'quiet' }), btn('Clear', () => {
					try { localStorage.removeItem(notesKey()); } catch { /* fine */ }
					village?.refresh();
					keepPage('');
					P.link?.send({ t: 'notes', notes: {} });
					P.menu = 'home'; render();
				}, { style: 'danger' }))];
		case 'chars': {
			const facts = setupFacts(P.chars.map((c) => c.id), v ? v.order.length - (v.travellers ?? 0) : 0, v?.sentinel), rows: Row[] = [back('Menu', 'home'), rubric('The script', CARD_COLS), ...factRows(facts, v ? v.order.length - (v.travellers ?? 0) : 0, said)];
			const mine = Object.entries(notes());
			const who = (key: 'claim' | 'guess', name: string) => mine.filter(([, n]) => n[key] === name).map(([s]) => nameOf(Number(s))).join(', ');
			for (const team of Object.keys(TEAM)) {
				const cs = P.chars.filter((c) => c.team === team);
				if (!cs.length) continue;
				rows.push(rubric(TEAM[team], CARD_COLS));
				const usual = facts.counts?.[team as 'outsider'];
				if (usual !== undefined) rows.push(...said(`${usual || 'None'} of these ${cs.length} ${usual === 1 ? 'is' : 'are'} usually in play.`, 'dim'));
				for (const c of cs) {
					const heard = [who('claim', c.name) && 'Claimed: ' + who('claim', c.name), who('guess', c.name) && 'You think: ' + who('guess', c.name)].filter(Boolean);
					rows.push(as({ k: 'cast', id: c.id, name: c.name, text: c.ability, ground: team === 'minion' || team === 'demon' ? 'evil' : 'good', notes: heard as string[] }, row(txt(c.name, team === 'minion' || team === 'demon' ? 'evil' : 'good', 'heading'))));
				}
			}
			if (!P.chars.length) rows.push(...dim('The script comes once the Storyteller has chosen it.'));
			return rows;
		}
		case 'leave':
			return [back('Menu', 'home'), rubric('Leave the game?', CARD_COLS), ...dim('You leave it on this phone. To come back, join again with the code ' + P.code + ' and the same name; your notes stay here.'), endPanel(),
				footButtons(btn('\u2039 Stay', go('home'), { style: 'quiet' }), btn('Leave', leave, { style: 'danger' }))];
		case 'me':
			return characterRows(P.card, btn('Back', go('home'), { style: 'primary' }));
		case 'sounds':
			return [back('Menu', 'home'), rubric('Sounds', CARD_COLS), ...soundRows((t, ink) => said(t, ink), render, CARD_INNER, inFrame && P.bots.length ? (village ? 'near' : 'table') : null), footButtons(btn('\u2039 Menu', go('home'), { style: 'quiet' }))];
		case 'log': {
			const rows: Row[] = [back('Menu', 'home'), rubric('What you have been told', CARD_COLS)];
			if (!P.log?.length) rows.push(row(txt('Nothing yet.', 'dim')));
			for (const e of P.log ?? []) rows.push(row(txt(e.title, 'rubric')), ...e.lines.flatMap((l) => said(l, undefined, '  ')));
			return rows;
		}
	}
	const close = () => { P.menu = null; render(); };
	const rows: Row[] = [navRow('Close', close), rubric('Menu', CARD_COLS)];
	const entry = (glyph: string, label: string, sub: string, m: Menu) => rows.push(entryRow(glyph, label, sub, go(m)));
	if (v) entry('\u25cb', 'The circle', 'Your notes, round the table', 'circle');
	entry('\u263a', 'The notebook', 'Your own page, and a note for each player', 'notebook');
	entry('\u2663', 'The script', 'Who might be in play, what they do, and how many of each', 'chars');
	entry('\u2666', 'My character', 'Its picture and your ability', 'me');
	if (P.log) entry('\u00a7', 'What I have been told', 'What the Storyteller showed you at night', 'log');
	entry('♪', 'Sounds', inFrame && P.bots.length ? 'How loud each is: the bots\u2019 voices, bells, votes, footsteps, buttons' : 'How loud each is, and which: bells, votes, footsteps, buttons', 'sounds');
	if (v?.script) rows.push(entryRow('\u25a0', 'Save my notes', 'The circle and script as a web page', saveNotes));
	if (Object.keys(notes()).length || ownPage()) entry('x', 'Clear my notes', 'Start a clean notebook', 'wipe');
	rows.push(endPanel(), ...(inFrame ? [] : [blank(), entryRow('\u25c4', 'Leave the game', 'Go back to the title page', go('leave'), 'danger')]),
		footButtons(btn('\u2039 Close', close, { style: 'quiet' })));
	return rows;
}

// For looking at the player's pages from the browser's console (as __grim for the Storyteller's).
(globalThis as { __player?: unknown }).__player = { P, render: () => render() };

/** Looking for the Storyteller's phone, with nothing of the game yet to show. */
const linking = () => !!P.code && P.status !== 'closed' && P.status !== 'open' && !P.view && !P.lobby.length;
/** Where the waiting clock's long hand stands now: a place on at each of the page's ticks. */
const clockStep = () => Math.floor(Date.now() / 250) % CLOCK_PLACES;
let stepDrawn = -1;

function screen(): Row[] {
	const making = P.figure && P.view?.phase !== 'night' && P.view?.phase !== 'day', waiting = P.code && P.status !== 'closed' && !linking() && inLobby();
	// (whoever is in already knows whose book it is: the room itself comes first)
	const rows = (making && P.code) || waiting ? [] : header();
	if (!P.code || P.status === 'closed') return [...rows, ...joinScreen()];
	// (they have seen what is said here, and come to look at themselves)
	if (P.message && !making) rows.push(...said(P.message, 'evil'), blank());
	if (linking()) {
		return [...rows, rubric('Linking'), clockRow(clockStep()), blank(), ...wrap(P.status === 'error' ? trouble(P.detail) : 'Finding the Storyteller’s phone...', INNER).map((l) => row(txt(l, 'dim'))),
			...buttonRows([...(P.status === 'error' ? [btn('Try again', () => P.link?.retry(), { style: 'primary' })] : []), btn('Different code', leave, { style: 'quiet' })]), endPanel()];
	}
	// Before the first night: the lobby (seated or not); a seat to pick only if the deal missed you.
	if (P.seat === null && P.seats.length && P.view && P.view.phase !== 'setup') return [...rows, ...seatScreen()];
	if (P.seat === null || !P.view || P.view.phase === 'setup') return [...rows, ...lobbyScreen()];
	return [...rows, ...mainScreen()];
}

function overlay(): Row[] {
	if (P.menu && !P.wake) return menuRows();
	if (P.cardOpen && !P.wake) return characterRows(P.card, btn('Hide', () => { P.cardOpen = false; render(); }, { style: 'primary' }));
	if (!P.wake || !P.trail) return [];
	// In the village the page covers the bar: Talk or Mute goes at its head.
	const voice = nightVoice();
	voiceDrawn = voiceKey(voice);
	return [...(voice ? [voiceHead(voice, WITH_STORYTELLER)] : []), ...wakePagesRows(P.trail)];
}

/** The village's voice towards the Storyteller, for the night pages. */
/* (the bot Storyteller has no ears) */
const nightVoice = () => P.teller ? null : (P.inVillage ? village?.voice() ?? null : null);
/** How the voice line read when last drawn: the pages are drawn again when that changes. */
let voiceDrawn = '';

/** The page of the night's wake the player is on. */
function wakePagesRows(t: Trail): Row[] {
	const { wake: w, page } = here(t);
	const settle = () => {
		const was = P.trail;
		if (!was) return;
		P.trail = confirmPick(was);
		// (sent once: a confirmed choice cannot be confirmed again)
		if (P.trail !== was) P.link?.send({ t: 'answer', wakeId: w.id, picks: picked([...P.trail.picks]), ...(P.trail.role ? { character: P.trail.role } : {}) });
		render();
	};
	const shut = (none = false) => {
		const was = P.trail;
		P.link?.send({ t: 'done', wakeId: w.id });
		closeWake();
		if (was) P.finished = { send: was.send, picks: was.made && !none ? picked(was.picks) : null, role: was.role };
		render();
	};
	const turn = (f: (t: Trail) => Trail) => { if (P.trail) P.trail = f(P.trail); render(); };
	return wakeRows(w, page, t.picks, {
		// (the only way "back to who" is asked for is the pick page's Back)
		go: (to) => turn(to === 'who' ? turnBack : turnOn),
		toggle: (id) => turn((was) => tickSeat(was, id)),
		role: t.role,
		choose: (id) => turn((was) => tickRole(was, id)),
		// (choosing nobody is closing the pages with nobody chosen)
		pass: () => { if (!w.pick?.characters) return shut(true); turn((was) => ({ ...was, role: null, ...(w.pick?.wishes ? { picks: [] } : {}) })); settle(); },
		confirm: settle,
		finish: () => shut(),
		ending: 'own-phone',

		name: nameOf,
		// (my own notes on each, while I choose)
		worn: dress,
		deadAtDusk: (id) => !(P.view?.seats.find((s) => s.id === id)?.alive ?? true),
		// (the same on every phone and in every mode: Back to the page they came from, a confirmed choice shown as made)
		trail: { back: canGoBack(t) ? () => turn(turnBack) : null, made: t.made }
	});
}

/**
 * In the village's clean look, what is told to the town and the player's menu are real controls too. Their
 * character and the night's pages keep their painted leaf, whose pictures are the point of them.
 */
function cleanCards(): boolean {
	const menu = P.menu && P.menu !== 'me' && !P.wake;
	// (before the game: joining, the lobby and one's face, as leaves of the book)
	if (menu && inLobby()) {
		return showPage(menuRows(), { place: 'menu ' + P.menu, day: true, team: teamOf, clock: () => null, shut: () => { P.menu = null; render(); }, leaf: { theme: themeOf(undefined), seed: 'notes' } });
	}
	if (!P.view && !P.wake && !P.menu) {
		const rows = screen(), at = rows.find((r) => r.title !== undefined)?.title ?? '';
		showPage(rows, { place: at, day: true, team: teamOf, clock: () => null, shut: () => {}, leaf: { theme: themeOf(undefined), seed: at }, turn: at === 'Lobby' ? 'Talk' : undefined });
		return false;
	}
	// (on a computer the circle stands beside the town, and what it opens opens there)
	const across = ACROSS.includes(P.menu);
	if (village && !P.wake && P.menu !== 'me' && !P.cardOpen && P.view && desk()) {
		const own = !P.menu || across;
		return showPage(own ? deskRows() : menuRows(), { place: own ? 'rail' : 'menu ' + P.menu + ' ' + (P.noteSeat ?? ''), day: P.view.phase !== 'night', team: teamOf, clock: () => clockText(), shut: () => {}, dock: 'side', rail: true }, own ? acrossRows() : []);
	}
	// (the game on a phone of one's own, with no village: the table, who you are, what was said today)
	if (P.view && P.view.phase !== 'setup' && !linking() && !village && !P.wake && (!P.menu || (across && desk())) && !P.cardOpen) {
		const seated = P.seat !== null && P.status !== 'closed', rows = screen().filter((r) => r.plain?.k !== 'book');
		const foot = seated && !beside();
		// (a seat wrongly taken is put right last of all)
		const dock = seated && P.vote?.voting ? handDock() : [mainDock()];
		if (seated && !foot) { if (P.vote?.voting) rows.unshift(...dock, endPanel()); else rows.splice(-1, 0, ...dock); }
		showPage(rows, { place: seated ? 'table' : 'seat', snug: seated, day: P.view.phase !== 'night', team: teamOf, clock: () => clockText(), shut: () => {}, leaf: seated ? undefined : { theme: themeOf(P.view.script), seed: 'seat' } }, foot ? dock : []);
		return false;
	}
	if (!P.view || P.view.phase === 'setup' || !menu) { hidePage(); return false; }
	const shut = () => { P.menu = null; render(); };
	return showPage(menuRows(), {
		place: 'menu ' + P.menu + ' ' + (P.noteSeat ?? ''), day: village ? false : P.view.phase !== 'night', team: teamOf, clock: () => clockText(), shut,
		sheet: !!village
	});
}

function render() {
	// The game has begun: the village's own voice takes over.
	if (playing()) lobbyVoice.rest(); else if (!P.inVillage && P.link) void lobbyVoice.back();
	const theme = themeOf(P.view?.script);
	document.documentElement.dataset.phase = P.view?.phase === 'night' ? 'night' : 'day';
	document.documentElement.dataset.theme = theme;
	setPalette(() => bookKey(theme, P.view?.phase === 'night' || !P.view));
	// In the village the town is the screen; the player's pages come up over it as cards (My character, a wake).
	// The way back is always the first thing on the page, above even the book's name.
	const rows = screen();
	const nav = rows.findIndex((r) => r.cls === 'nav');
	if (nav > 0) rows.unshift(...rows.splice(nav, 1));
	paint(root, village && P.view && P.view.phase !== 'setup' ? [] : paneled(rows));
	// Their character and the night's pages, as leaves of the book. (Drawn again they are not put away first: what is
	// being read stays where it was, and a button being pressed stays under the finger.)
	const card = (P.wake ? !!P.trail : P.menu ? P.menu === 'me' : P.cardOpen);
	const pages = !card && cleanCards() ? [] : overlay();
	if (card) showPage(pages, { place: P.wake ? `wake ${P.wake.id} ${here(P.trail!).page}` : 'card', card: true, day: P.view?.phase !== 'night', team: teamOf, clock: () => null, shut: () => {} });
	paint(cardRoot, pages.length ? paneled(pages, CARD_COLS) : [], CARD_COLS);
	tellTurn();
	tick();
}

const faces = T.faceWatch();
function tick() {
	// (the clock's face changes once a second: redraw only then)
	if (P.clock && faces.changed('clock', clockText())) redraw();
	// (while the line is sought the clock turns, so the wait is seen to be one)
	if (linking() && clockStep() !== stepDrawn) { stepDrawn = clockStep(); render(); }
	// (the night pages' Talk or Mute and its line follow the village's voice)
	if (P.wake && voiceKey(nightVoice()) !== voiceDrawn) render();
}

export function startPlayer(appRoot: HTMLElement, overlayRoot: HTMLElement, code: string) {
	root = appRoot;
	cardRoot = overlayRoot;
	setInterval(tick, 250);
	setDynamic(() => null);
	if (inFrame) P.name = inFrame.name;
	if (code && P.name) connect(code);
	else { P.code = code; render(); }
}
