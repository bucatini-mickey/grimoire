/**
 * village.ts - mode 2: a top-down village everyone walks round on their own
 * phone, talking to whoever is near (voice.ts). The Storyteller's phone hosts
 * (as in mode 3) and sets the phase:
 *
 *   day     wander, talk, ask anyone for a private word, lock yourselves in
 *   dusk    the bell: gather on the seats round the clocktower
 *   circle  the town drops away; everyone on one circle, all hear all
 *   night   everyone at home, doors locked; the Storyteller visits
 *
 *   #village          open a village (the host, who is the Storyteller)
 *   #village=CODE     join one
 *
 * Or inside a real game (mode 3, players' phones): the grimoire's room
 * carries the village too (villageForGame / villageOnPhone below). The game
 * sets the phase (night, the day, nominations in the circle), the seats are
 * the game's seats, the dead walk as faded letters, and when the
 * Storyteller sends someone their night pages, the Storyteller visits them.
 *
 * The town is a Tachyon blueprint (town/village.tbp, or one the host loads),
 * sent to every phone when it joins. The host holds where everyone is, who
 * is talking privately and which doors are locked; each phone moves its own
 * walker and asks the host for the rest.
 */
import type { Worn } from '../ui/ascii.ts';
import { glazed, handKey } from '../ui/votehand.ts';
import { taken, viewH, viewW } from '../ui/view.ts';
import { deskbound, showKeys } from '../ui/keys.ts';
import { tell } from '../ui/tell.ts';
import { setAddress } from '../ui/back.ts';
import { PLAIN_FIGURE, colourIn, defaultLook, cleanLook, filling, loadLook, onCamera } from './avatar.ts';
import { HatCam, hatOn } from './hatcam.ts';
import { seatAngle } from '../ui/pov.ts';
import { canDraw } from '../ui/glyphs.ts';
import type { Look } from './avatar.ts';
import { dressFor, figureRows } from '../ui/figure.ts';
import { ChatBox, cleanLine, maySay, Pace, reads, type Reach } from './chat.ts';
import { hideHud, hudIcon, hudShown, paintFaces, paintFolk, paintSaid, paintSign, showHud, table } from './hud.ts';
import { drawFace, MANNER, drawPerson, mix as mixInk } from './letterface.ts';
import { stage, staging } from './scene.ts';
import { idleWords, signOf } from './signs.ts';
import { DYE, paceFor, slideOf, WALK } from './forms.ts';
import type { Slide } from './forms.ts';
import type { Marker, Seat, Tile, Walker } from './hud.ts';
import { hidePage, paragraph, showPage } from '../ui/page.ts';
import { groundOf, inVillage, sound, step as tread } from './sounds.ts';
import { faceOf, figureOf, bannerStrength, bannerStep } from './faceicon.ts';
import { as, pageUp, setTownBig, setTownSlides, personInk, letterPlate, seatInk as seatInkOf, texturaPixels, setHover, INNER, onMap, btn, buttonBlock, buttonRows, drawButton, endPanel, field, isButton, listRow, paint, quant, redraw, shade, theTerm, theOverlay, setMapColours, MAP_AT, MAP_ROOM, paneled, setPalette, navRow, rubric, row, segWidth, setExtra, txt, wrap, center, entryRow, switchRow, footButtons, blank } from '../ui/ascii.ts';
import type { Button, Row } from '../ui/ascii.ts';
import type { CardVoice } from '../ui/cardvoice.ts';
import type { Grid } from '../term/pterm.ts';
import type { Up as Stands } from '../term/relief.ts';
import { mix } from '../term/relief.ts';
import { isPiece, paintPiece, type Piece } from '../term/pieces.ts';
import { hostRoom, joinRoom, newRoomCode } from '../net/link.ts';
import type { LinkStatus } from '../net/link.ts';
import type { Peer } from 'peerjs';
import { parseBlueprint } from './blueprint.ts';
import { at, atSpeakingPlace, canWorkDoor, DOOR_REACH, doorLeaves, doorStepIn, doorsOf, inMeeting, isAir, lodgings, loudness, TALKING, makeWorld, path, perceives, roomsAt, sameRoom, stairGoes, visitedBy, canSee, visibleCells, walkable } from './map.ts';
import type { P, Phase, Town } from './map.ts';
import { Brush } from '../term/brush.ts';
import { ahead as layAhead } from '../term/ground.ts';
import { MATS, cloudShade, css, fires, fogAt, LANTERN, MIST, lerp, lightAt, lightMap, lookAt, luma, mul, noise, sky, source, sources, townColours } from './look.ts';
import { GRADES, Inks, fitPalette, hex, kelvin, lit, litInFog, memoryOf, thin } from './grade.ts';
import type { Grade } from './grade.ts';
import type { Rgb } from './look.ts';
import { audio, startVoice } from './voice.ts';
import { startVideoLinks } from './videocalls.ts';
import type { VideoLinks } from './videocalls.ts';
import { SIL, boxIn, guessPerson, isFaceAt, packShape, shapeOf, soundMask, testShape, unpackShape, viewOf } from './silhouette.ts';
import type { FaceAt } from './silhouette.ts';
import { FACE_H, FACE_SAMPLES, FACE_W, FaceCam, cellOf, faceOver, hideFace, hideHead, overAt, resample, testFace, toFrame } from './faces.ts';

/**
 * Faces in the village (faces.ts) are parked: twelve columns do not make a face anyone would know.
 * The code stays, off; tools/ascii-face.html is the tuner for trying it again.
 */
const FACES = false;
/**
 * The camera window (camwin.ts), an experiment: tiles of the people close to you in a small window over
 * the map. Unlike the parked faces above it sends nothing: your own camera (off until you turn it on)
 * shows on your phone only (and, if you are seen as video, to those who can hear you).
 */
const CAMS = true;
import { AVATAR_TILE, LETTERS_TILE, barHeight, camLayout, stripFor, CamOverlay, drawCamWindow, nextPlace, paintCamera, paintVideo, pickTiles, PLACE_SHORT, PLACES, resolvePlace, sideWidth } from './camwin.ts';
import type { Corner, PictureTile, Place, TileView } from './camwin.ts';
/**
 * The webcam avatar (src/avatar): your camera, on your phone only, read by a face tracker into nine hex
 * digits (a rig); only the rig goes to the Storyteller's phone, which passes it on to whoever may see it,
 * the nearest in most detail and most often (rig.ts planRigs). Every phone draws the avatar from the digits.
 */
import { decodeRig, decodeStyle, DETAIL_SIZE, detailThatFits, drawRig, encodeRig, FAR_GLYPHS, idleRig, NEUTRAL, planRigs, setFarAscii, withVoice } from '../avatar/rig.ts';
import type { AvatarPlaces, Detail, RigFrom, RigSent } from '../avatar/rig.ts';
import { GAINS, makeTracker, NO_FLIPS, PersonFinder, NO_NEUTRAL, Resync, RigSmoother, rigOf, TRACKER_LABEL, webgl2 } from '../avatar/trackers.ts';
import type { Neutral, Track, Tracker, TrackerName } from '../avatar/trackers.ts';
/** The village's trackers: BlazeFace was tried and dropped (Lavender, 14 Nov: "terrible"). */
const TRACKER_NAMES: TrackerName[] = ['builtin', 'pixel'];
import type { Voice, VoiceMode } from './voice.ts';
import TALMBERG from '../../town/talmberg.tbp';
import SALTGRAVE from '../../town/victorian.tbp';
import WOLFSGRUND from '../../town/grimm.tbp';
import WHITECHAPEL from '../../town/whitechapel.tbp';
import ASHCOMBE from '../../town/hamlet.tbp';
import ABBEY from '../../town/abbey.tbp';
import CARCOSA from '../../town/liner.tbp';
import { animated, beamAt, fall, firefly, flash, GLOWS, grazer, sparks, weatherOf } from './weather.ts';
import type { Weather } from './weather.ts';
import { bookKey, THEMES, TOWN_LIST, themeOf } from '../ui/theme.ts';
import type { Theme } from '../ui/theme.ts';
import { reload } from '../ui/loading.ts';

/** Each town's blueprint, by its key in TOWN_LIST (src/ui/theme.ts). */
const TOWN_TEXT: Record<string, string> = { talmberg: TALMBERG, hamlet: ASHCOMBE, abbey: ABBEY, grimm: WOLFSGRUND, whitechapel: WHITECHAPEL, victorian: SALTGRAVE, liner: CARCOSA };
/** The town a theme is played in: the one the Storyteller picked for it, else its first. */
const themeTown = (th: Theme) => {
	const picked = store.get('grimoire.townOf.' + th);
	const k = TOWN_LIST.find((t) => t.key === picked && t.theme === th) ?? TOWN_LIST.find((t) => t.theme === th)!;
	return TOWN_TEXT[k.key];
};
/** The town a script is played in. A town the Storyteller loaded themselves wins. */
const townFor = (script: string | undefined) => store.get('grimoire.town') ?? themeTown(themeOf(script));
const townInfo = (text: string) => TOWN_LIST.find((t) => TOWN_TEXT[t.key] === text);
const themeOfTown = (text: string): Theme => townInfo(text)?.theme ?? 'medieval';

const PREFIX = 'grimoire-village-';

export interface Person {
	id: string;
	name: string;
	ink: number;
	x: number;
	y: number;
	/** The level they are on (0 or missing: the ground). Stairs move them up and down. */
	z?: number;
	voice: boolean;
	/** Test villagers hum this note instead of talking. */
	hum?: number;
	seat: number;
	/** The Storyteller (the host). */
	st?: boolean;
	/** The Storyteller's All ears: hears, and is heard by, everyone. */
	ears?: boolean;
	/** Whom they are meeting: each is shown the way to the other. */
	with?: string | null;
	/** The Storyteller, at night: the player being visited (only that player is ever sent it). */
	visiting?: string | null;
	/** The figure they made; none: one of their own by their colour. */
	look?: Look;
	/** How everyone sees them while their camera is on (they choose): their drawn face, letters, or video. */
	cam?: CamLook;
	/** Dead in the game: still walks and talks, faded. */
	dead?: boolean;
}

/** A button a game puts in the village. */
export interface Extra { label: string; act: () => void; /** Its key on a computer. */ hot?: string; /** The script: a button of its own on the bar. */ book?: boolean; /** Done already, and pressed again to undo it: it stands where it stood, on the same key. */ down?: boolean; /** What it costs, while it waits for one more tap. */ note?: string; primary?: boolean; /** Used so often that it stands on the bar itself. */ key?: boolean }

/** A clock the village shows: time left of how long, whether it runs; the Storyteller may start or pause it. */
export interface ClockSource {
	get(): { left: number; total: number; running: boolean; label: string } | null;
	toggle?: () => void;
}

/** Little pictures for the bars: a bell (dusk) and a clock face (the timer). */
/** The Storyteller's next steps in the game, as a bar in the village. */
export interface StActions { text: string; buttons: Extra[]; }
/** A vote in the circle, by seat number round the circle: who is up, where the count is, whose hands are up. */
export interface VoteDraw { nominee: number; /** Votes an execution needs, where it is not half the living. */ need?: number; at: number | null; /** The count has begun (or is done, when `at` is null). */ voting?: boolean; raised: number[]; counted: number[]; /** The clock's hand is on its way to `at`, and takes this long (null: it stands). */ legMs?: number | null; }

/**
 * How a player is seen while their camera is on: a face drawn from their numbers, their letters picture, or
 * their camera as video (sent only to those within earshot, directly: see videocalls.ts).
 */
export type CamLook = 'avatar' | 'letters' | 'video';
const CAM_LOOKS: CamLook[] = ['letters', 'avatar', 'video'];
const CAM_NAME: Record<CamLook, string> = { avatar: 'Face', letters: 'Letters', video: 'Video' };
/** A way of being seen, as a picture of itself with its name under it. */
function drawLook(g: CanvasRenderingContext2D, l: CamLook, p: Person) {
	const S = 216, who = whoOf(p), rig = { ...NEUTRAL, smile: 13 };
	if (l === 'video') {
		// (a plain likeness: a room with a light in it, and someone there)
		g.fillStyle = '#6d7f86'; g.fillRect(0, 0, S, S);
		g.fillStyle = '#e9d9a6'; g.fillRect(S * 0.08, S * 0.1, S * 0.26, S * 0.34);
		g.fillStyle = '#3c4a63'; g.beginPath(); g.ellipse(S / 2, S * 1.02, S * 0.36, S * 0.34, 0, 0, 7); g.fill();
		g.fillStyle = '#c99773'; g.fillRect(S * 0.43, S * 0.54, S * 0.14, S * 0.2); g.beginPath(); g.ellipse(S / 2, S * 0.42, S * 0.16, S * 0.21, 0, 0, 7); g.fill();
		g.fillStyle = '#4a2f22'; g.beginPath(); g.ellipse(S / 2, S * 0.3, S * 0.175, S * 0.13, 0, Math.PI, 0); g.fill();
		if (hatWanted()) { const w = wornBy(p); hatOn(g, { x: S / 2, y: S * 0.44, w: S * 0.31, lean: 0 }, w.hat, w.ink); }
		g.fillStyle = '#c8402c'; g.beginPath(); g.arc(S * 0.88, S * 0.12, S * 0.045, 0, 7); g.fill();
	} else { const t = l === 'letters' ? testShape(3, 0) : null; drawFace(g, S, { who, rig, frame: t?.f, at: t?.at }); }
	g.fillStyle = '#1b1512'; g.fillRect(0, S, S, 40);
	g.fillStyle = '#fff7e5'; g.font = '700 28px "Grimoire Sans",system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(CAM_NAME[l], S / 2, S + 17);
}
/** What someone wears on camera, and its colour. */
const wornBy = (p?: Person) => { const w = onCamera(p?.look); return { hat: w.hat, ink: DYE[w.dye].ink ?? mixInk(p ? whoOf(p).colour : '#c8a040', '#fff7e5', 0.5) }; };
const hatWanted = () => S.cams.hatted;
/** Whether my own picture is to have my hat on it now. */
const hatting = () => myCam.on && S.cams.look === 'video' && S.cams.hatted && wornBy(me()).hat !== 'none';
const isCamLook = (c: unknown): c is CamLook => CAM_LOOKS.includes(c as CamLook);

/** Every seat in the game, for the circle (some may have no phone). */
export interface RingSeat { seat: number; name: string; dead: boolean; }

export type VillageDown = Down;
export type VillageUp = Up;

/** How the host's messages travel: the village's own room, or a game's. */
export interface HostWire { peer: Peer; send(peer: string, m: Down): boolean; peers(): string[]; }
export interface PlayerWire { peer: Peer; send(m: Up): boolean; }

type Down =
	| { t: 'welcome'; you: string; town: string; phase: Phase; people: Person[]; locked: number[]; caption: string[]; vote: VoteDraw | null; ring: RingSeat[] }
	| { t: 'people'; people: Person[]; locked: number[]; caption: string[]; vote: VoteDraw | null; ring: RingSeat[] }
	/** The village is put away (the Storyteller turned it off). */
	| { t: 'off' }
	| { t: 'phase'; phase: Phase }
	/** Move your walker here (sent home at night). */
	| { t: 'place'; x: number; y: number; z?: number }
	/** Set off for here, on your own feet: the bell, and your seat. */
	| { t: 'go'; x: number; y: number }
	/** Someone asks you for a private word. */
	| { t: 'asked'; from: string }
	| { t: 'notice'; text: string }
	/** Something somebody typed, to everyone or to those near them (chat.ts). */
	| { t: 'said'; from: string; name: string; text: string; to: Reach }
	/** The faces this phone may see now (faces.ts): those in earshot, or everyone in the circle. */
	| { t: 'faces'; faces: [string, string, FaceAt | null][] }
	/** Avatars this phone may draw (rig.ts): [who, nine hex digits, detail]; detail 0 drops them. */
	| { t: 'rigs'; rigs: [string, string, Detail][] };
type Up =
	| { t: 'hello'; name: string; clientId: string }
	| { t: 'at'; x: number; y: number; z?: number }
	/** The figure I have made. */
	| { t: 'look'; look: Look }
	| { t: 'voice'; on: boolean }
	/** Something I typed. */
	| { t: 'say'; text: string; to: Reach }
	| { t: 'ask'; to: string }
	| { t: 'reply'; to: string; yes: boolean }
	| { t: 'end' }
	| { t: 'door'; cell: number; x?: number; y?: number }
	/** How everyone is to see me (null: camera off). */
	| { t: 'cam'; cam: CamLook | null }
	/** My letters picture now (faces.ts), my face already blanked, and where my drawn face goes; null: none. */
	| { t: 'face'; f: string | null; at?: FaceAt | null }
	/** My avatar's rig now (rig.ts); null when my camera goes off. */
	| { t: 'rig'; r: string | null };

/** Walkers' inks: bright, to read on a lit map; each person gets their own. */
export const INKS = ['#f0705a', '#86a9de', '#8fd06a', '#d09ad8', '#e8b84a', '#6ccfd2', '#f0905a', '#b0b0ff', '#d8d86a', '#f07aa0', '#7ad08a', '#e0b080', '#8ac0f0', '#e07ae0', '#7ae0c0'];
const ST_INK = '#ffd27a';
const BOT_NAMES = ['Agnes', 'Wat', 'Hild', 'Osric', 'Maud', 'Piers', 'Joan', 'Tib'];
const PHASE_NAME: Record<Phase, string> = { day: 'Day', dusk: 'Dusk', circle: 'The circle', night: 'Night' };

// ---- state ------------------------------------------------------------------------------

const S = {
	host: false,
	room: '',
	hostWire: null as HostWire | null,
	playerWire: null as PlayerWire | null,
	/** Inside a real game (mode 3) rather than the demo. */
	game: false,
	/** What the circle shows in its middle (the day, the block, the votes). */
	caption: [] as string[],
	/** Extra buttons a game adds to a player's bar (their character). */
	extra: (() => []) as () => Extra[],
	/** The Storyteller's bar: what the game wants next. */
	stActions: null as StActions | null,
	/** A vote under way in the circle. */
	vote: null as VoteDraw | null,
	/** In a game: every seat, so the circle shows those without a phone too. */
	ring: [] as RingSeat[],
	/** A list to choose from (whom to nominate). */
	choice: null as null | { title: string; options: { id: string; label: string }[]; pick: (id: string) => void },
	onBack: null as null | (() => void),
	/** A player's way out of the game they are in (the player's page gives it). */
	leave: null as null | (() => void),
	/** The game's clock, if any is running the day (a speech, the discussion, nominations). */
	clock: null as ClockSource | null,
	status: 'connecting' as LinkStatus,
	statusDetail: '',
	/** A thing in the town whose name is shown over it (tapped, or pointed at), and until when. */
	sign: null as { x: number; y: number; text: string; until: number; /** Where you stood when it was pointed at: walk on, and it is no longer under the pointer. */ from?: string } | null,
	/** Try the line again now. */
	retry: null as (() => void) | null,
	/** The line has been up at least once. */
	lined: false,
	town: null as Town | null,
	townText: '',
	phase: 'day' as Phase,
	me: '',
	people: new Map<string, Person>(),
	/** Steps still to take; each may name its level (the route can go by a stair). */
	route: [] as (P & { z?: number })[],
	seen: null as Uint8Array | null,
	voice: null as Voice | null,
	voiceBusy: false,
	/** At the practice table nobody has a voice: what the voice's button does there. */
	solo: null as null | (() => void),
	/** A player among made-up ones: words are tapped, so that is what stands where the microphone would. */
	words: null as null | (() => Extra | null),
	/** Somebody was tapped: true if that opened a talk with them (the made-up players). */
	greet: null as null | ((place: number) => boolean),
	/** What a seat at the council wears of this player's own notes (player.ts), by its place. */
	worn: null as null | ((place: number) => Worn | null),
	quiet: undefined as (() => boolean) | undefined,
	/** What a tap on a seat at the council opens. */
	seated: undefined as ((place: number) => void) | undefined,
	cell: 20,
	dirty: true,
	stOpen: false,
	sheet: null as null | 'people' | 'menu' | 'faces' | 'cams' | 'figure' | 'leave' | 'signs' | 'goto',
	/** The sheet open was reached through the menu: closing it goes back there. */
	nested: false,
	/**
	 * The camera window (camwin.ts): shown, folded to its title, its corner, letters or pictures, and
	 * stand-in faces for everyone (to try the window with nobody else's camera).
	 */
	cams: {
		open: true, folded: false, place: 'auto' as Place, look: 'letters' as CamLook,
		/** Whether my hat is put on my own picture, when I am seen as video. */
		hatted: false,
		/** Where avatars show (the Storyteller's choice, as their phone passes rigs on): rig.ts AvatarPlaces. */
		places: 'talk' as AvatarPlaces,
		/** Which face tracker reads this phone's camera. */
		tracker: 'builtin' as TrackerName
	},
	/** The avatars this phone may draw, by person: their rig and the detail it was sent for. */
	rigs: new Map<string, { rig: string; detail: Detail }>(),
	/** The host: everyone's latest rig, and what each viewer was last sent. */
	hostRigs: new Map<string, string>(),
	rigSent: new Map<string, Map<string, RigSent>>(),
	/** Requests for a private word, waiting for an answer. */
	asks: [] as string[],
	/** Faces as cell frames, by person (the host: everyone's; a phone: the ones it may see). */
	faces: new Map<string, string>(),
	/** Where each letters picture's drawn face goes (its top left, in FACE_W x FACE_H cells). */
	faceAt: new Map<string, FaceAt | null>(),
	/** Faces drawn over the map (the menu's Faces page turns them off). */
	showFaces: true,
	/** Whose full name shows as a banner over their letter (hovered, or tapped), and until when. */
	named: null as { id: string; until: number } | null,
	// host only
	clients: new Map<string, string>(),
	bots: new Map<string, { route: P[]; rest: number }>(),
	/** Doors the night locked, unlocked again at dawn. */
	nightLocks: new Set<number>(),
	/** Walkers of phones that dropped out, by phone, to give back if they return. */
	gone: new Map<string, Person>(),
	/** In a game: the phones that have the village. */
	welcomed: new Set<string>()
};

const store = {
	get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
	set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
};
S.showFaces = store.get('grimoire.faces') !== 'off';
S.cams.open = store.get('grimoire.cams') !== 'off';
S.cams.place = PLACES.find((c) => c === store.get('grimoire.camsPlace')) ?? 'auto';
S.cams.look = CAM_LOOKS.find((l) => l === store.get('grimoire.camsLook')) ?? 'letters';
S.cams.hatted = store.get('grimoire.camsHat') === 'on';
S.cams.places = store.get('grimoire.avatarPlaces') === 'earshot' ? 'earshot' : 'talk';
// Always the built-in one: the test page compares trackers, the village does not.
S.cams.tracker = 'builtin';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const me = () => S.people.get(S.me);
/** The level someone is on, as a town of its own (the ground holds them all). */
const lvl = (q: { z?: number }): Town => S.town!.levels[q.z ?? 0] ?? S.town!;
const nameOf = (id: string | null | undefined) => (id && S.people.get(id)?.name) || 'someone';
/**
 * Each walker's mark on the map: a strong ink of their own, as [glyph ink, ground]. The first
 * seven are bright letters on the dark; the rest are dark letters on a plate of colour, so
 * fifteen people never share a look.
 */

/** Someone as letterface.ts draws them, in the colour they have everywhere else. */
const colourOf = (k: number) => theTerm()?.palette[seatInkOf(k)] ?? INKS[((k % INKS.length) + INKS.length) % INKS.length];
const whoOf = (q: Person) => ({ look: q.look ?? defaultLook(q.ink), colour: q.st ? ST_INK : colourIn(q.look, colourOf(q.ink)), dead: q.dead, st: q.st, plated: !q.st && personInk(q.ink)[1] > 0, letter: q.st ? '' : (q.name[0] ?? '').toUpperCase() });
/** The glyph who walks for them (the dead keep theirs, hollow), where this phone can draw it. */
const tokenOf = (q: Person) => { const f = figureOf({ ...q, dead: false }, q.ink); return canDraw(f) ? f : PLAIN_FIGURE; };
const markOf = (q: Person): [number, number] => (q.st ? [6, 0] : personInk(q.ink));
const glyphOf = (q: Person) => (q.st ? '✦' : q.name[0]?.toUpperCase() ?? '?');
const mayMeet = () => S.phase === 'day' || S.phase === 'dusk';

// ---- the host -----------------------------------------------------------------------------

function spawnPoint(t: Town, n: number): P {
	// In the square, a little apart from the others.
	const base = t.meeting ? { x: Math.round(t.meeting.at.x) - 3, y: Math.round(t.meeting.at.y + 3) } : { x: Math.floor(t.w / 2), y: Math.floor(t.h / 2) };
	for (let r = 0; r < 20; r++) {
		for (let k = 0; k < 16; k++) {
			const p = { x: base.x + Math.round(Math.cos(k + n) * r), y: base.y + Math.round(Math.sin(k + n) * r) };
			// Two steps from anyone else, so the name labels do not overlap.
			if (walkable(t, p.x, p.y) && ![...S.people.values()].some((q) => Math.abs(q.x - p.x) < 3 && Math.abs(q.y - p.y) < 2)) return p;
		}
	}
	return base;
}

function addPerson(id: string, name: string, extra: Partial<Person> = {}): Person {
	const p = spawnPoint(S.town!, S.people.size);
	const lowest = (used: Set<number>) => { let k = 0; while (used.has(k)) k++; return k; };
	const players = [...S.people.values()].filter((q) => !q.st);
	const person: Person = {
		id, name: name.slice(0, 14) || 'Someone', x: p.x, y: p.y, voice: false,
		ink: lowest(new Set(players.map((q) => q.ink))),
		seat: lowest(new Set(players.map((q) => q.seat))),
		with: null, ...extra
	};
	S.people.set(id, person);
	return person;
}

/** Send a message to one person: over the link, to the host's own screen, or to a test villager. */
function sendTo(id: string, msg: Down) {
	if (id === S.me) return onDown(msg);
	if (S.bots.has(id)) {
		// Test villagers say yes to a private word, after a moment.
		if (msg.t === 'asked') setTimeout(() => onUp(id, { t: 'reply', to: msg.from, yes: true }), 900);
		return;
	}
	S.hostWire?.send(id, msg);
}

function welcome(id: string) {
	sendTo(id, { t: 'welcome', you: id, town: S.townText, phase: S.phase, people: seenBy(id), locked: [...S.town!.locked], caption: S.caption, vote: S.vote, ring: S.ring });
}

/**
 * The people a phone is told about. By night a player is told of themselves and, if the Storyteller is visiting them,
 * of the Storyteller: never of a housemate or of a visit to one (perceives, the same rule the screen and the ears use).
 */
function seenBy(id: string): Person[] {
	const viewer = S.people.get(id);
	const all = [...S.people.values()];
	if (!viewer || !S.town) return all;
	refreshVisit();
	return all.filter((q) => perceives(lvl(viewer), viewer, q, S.phase));
}

/** Who the Storyteller is visiting tonight (nobody by day); settled before anything is sent or heard. */
function refreshVisit() {
	const st = [...S.people.values()].find((q) => q.st);
	if (!st || !S.town) return;
	st.visiting = S.phase === 'night' ? visitedBy(lvl(st), st, [...S.people.values()]) : null;
}

/** Everything a phone asks of the host (the host's own taps come here too). */
function onUp(from: string, msg: Up) {
	const t = S.town!;
	const p = S.people.get(from);
	if (!p) return;
	if (msg.t === 'at') {
		if (walkable(lvl(msg), msg.x, msg.y, p.st)) { p.x = msg.x; p.y = msg.y; p.z = msg.z ?? 0; }
		void t;
	} else if (msg.t === 'look') { p.look = cleanLook(msg.look); S.dirty = true; }
	else if (msg.t === 'voice') p.voice = msg.on;
	else if (msg.t === 'say') typed(p, msg.text, msg.to === 'all' ? 'all' : 'near');
	else if (msg.t === 'ask') {
		const q = S.people.get(msg.to);
		if (!q || q.id === from) return;
		if (!mayMeet()) return sendTo(from, { t: 'notice', text: 'Meetings wait for the day.' });
		if (!mayPair(p, q)) return sendTo(from, { t: 'notice', text: p.with ? 'Call off your meeting first.' : `${q.name} cannot just now.` });
		sendTo(q.id, { t: 'asked', from });
		sendTo(from, { t: 'notice', text: `Asked ${q.name}…` });
	} else if (msg.t === 'reply') {
		const q = S.people.get(msg.to);
		if (!q) return;
		if (msg.yes && mayPair(q, p) && mayMeet()) {
			// (a word with the Storyteller comes before a meeting)
			if (p.with) endPrivate(p);
			if (q.with) endPrivate(q);
			p.with = q.id;
			q.with = p.id;
			sendTo(q.id, { t: 'notice', text: `${p.st ? 'The Storyteller' : p.name} agreed. The gold marker shows the way.` });
			sendTo(p.id, { t: 'notice', text: `Meeting ${q.st ? 'the Storyteller' : q.name}. The gold marker shows the way.` });
		} else if (!msg.yes) sendTo(q.id, { t: 'notice', text: `${p.name} would rather not.` });
	} else if (msg.t === 'end') endPrivate(p);
	else if (msg.t === 'cam') {
		p.cam = isCamLook(msg.cam) ? msg.cam : undefined;
		// Nothing of them is passed on that they did not choose.
		if (p.cam !== 'letters') { S.faces.delete(from); S.faceAt.delete(from); }
		if (!p.cam) S.hostRigs.delete(from);
		S.dirty = true;
	}
	else if (msg.t === 'face') {
		const at = msg.at;
		if (p.cam === 'letters' && unpackShape(msg.f) && isFaceAt(at)) { S.faces.set(from, msg.f!); S.faceAt.set(from, at); }
		else { S.faces.delete(from); S.faceAt.delete(from); }
	}
	else if (msg.t === 'rig') {
		const r = msg.r === null || !p.cam ? null : decodeRig(msg.r);
		if (r) S.hostRigs.set(from, msg.r!); else S.hostRigs.delete(from);
	}
	else if (msg.t === 'door') {
		const c = msg.cell;
		if (msg.x !== undefined && msg.y !== undefined && walkable(t, msg.x, msg.y, p.st)) { p.x = msg.x; p.y = msg.y; }
		if (!mayWorkDoor(t, p, c)) return sendTo(from, { t: 'notice', text: S.phase === 'day' ? 'Get nearer the door, on the inside.' : S.phase === 'dusk' ? 'The bell has rung: every door stays open until all are seated.' : 'The doors stay as they are now.' });
		// Double doors go together.
		const leaves = doorLeaves(t, c);
		if ([...S.people.values()].some((q) => leaves.includes(q.x + q.y * t.w))) return sendTo(from, { t: 'notice', text: 'Someone is standing in the doorway.' });
		const lock = !t.locked.has(c);
		for (const d of leaves) {
			if (lock) t.locked.add(d);
			else t.locked.delete(d);
			S.nightLocks.delete(d);
		}
	}
	S.dirty = true;
}

const typing = new Pace();
/** A typed line, sent on to those it is for and to nobody else. */
function typed(p: Person, words: unknown, to: Reach) {
	const text = cleanLine(words);
	if (!text) return;
	if (!maySay(p, S.phase, to)) return sendTo(p.id, { t: 'notice', text: 'The town is asleep.' });
	if (!typing.ok(p.id, performance.now())) return sendTo(p.id, { t: 'notice', text: 'A moment: too many at once.' });
	if (spread(p, text, to) === 1) sendTo(p.id, { t: 'notice', text: 'Nobody is near enough to read that.' });
}
/** To everyone it is for. How many those are, the speaker included. */
function spread(p: Person, text: string, to: Reach): number {
	refreshVisit();
	const line: Down = { t: 'said', from: p.id, name: p.st ? 'Storyteller' : p.name, text, to }, readers = [...S.people.values()].filter((q) => reads(lvl(q), q, p, S.phase, to));
	for (const q of readers) sendTo(q.id, line);
	return readers.length;
}

/** Whether `p` may ask `q` to meet: neither is with the Storyteller, and `p` is not meeting somebody already. (`q` may leave a meeting for this one: that is for them to say.) */
const withSt = (p: Person) => !!p.with && (!!p.st || !!S.people.get(p.with)?.st);
const mayPair = (p: Person, q: Person) => !withSt(p) && !withSt(q) && (!!p.st || !!q.st || !p.with);

function endPrivate(p: Person) {
	const q = p.with ? S.people.get(p.with) : null;
	p.with = null;
	if (q) {
		q.with = null;
		sendTo(q.id, { t: 'notice', text: `${p.st ? 'The Storyteller' : p.name} called off the meeting.` });
	}
}

/** You may lock or unlock a door from inside (never from the street), and by day alone: from the bell on nobody can be shut out of the hall, or off the way to it. The Storyteller never does: they walk through. */
function mayWorkDoor(t: Town, p: Person, cell: number): boolean {
	return !p.st && S.phase === 'day' && canWorkDoor(t, p, cell);
}

/** Where you stood before your last step (to know which way is "in" from a doorway). */
let lastAt: P | null = null;

/** Lock or unlock a door near you. From the doorway itself, step inside first. */
function workDoor(d: number) {
	const p = me(), t = S.town;
	if (!p || !t) return;
	if (doorLeaves(t, d).includes(p.x + p.y * t.w)) {
		const inn = doorStepIn(t, p, d, lastAt);
		if (!inn) return toast('Step inside first.');
		S.route = [];
		lastAt = { x: p.x, y: p.y };
		p.x = inn.x; p.y = inn.y;
		sendPos(p);
	}
	if (!up({ t: 'door', cell: d, x: p.x, y: p.y })) toast('Reconnecting to the Storyteller… try again in a moment.');
	S.dirty = true;
}

function openVillage(key?: string) {
	S.host = true;
	S.room = newRoomCode();
	S.townText = key ? TOWN_TEXT[key] : townFor(undefined);
	loadTown(S.townText);
	const link = hostRoom<Up, Down>(S.room, {
		message: (peerId, msg) => {
			if (msg.t === 'hello') {
				let p = S.people.get(peerId);
				// The same phone again (it lost signal, or reloaded): give it back its walker.
				const back = S.gone.get(msg.clientId);
				if (!p && back) {
					p = { ...back, id: peerId, with: null };
					S.gone.delete(msg.clientId);
					S.people.set(peerId, p);
				}
				if (!p) {
					p = addPerson(peerId, msg.name);
					if (S.phase === 'night') sendHome(S.town!, p, occupied());
				}
				S.clients.set(peerId, msg.clientId);
				welcome(peerId);
			} else onUp(peerId, msg);
			S.dirty = true;
		},
		joined: () => {},
		left: (peerId) => {
			const p = S.people.get(peerId);
			if (p) {
				endPrivate(p);
				const client = S.clients.get(peerId);
				if (client) S.gone.set(client, p);
			}
			S.people.delete(peerId);
			S.dirty = true;
		},
		status: (s, d) => { S.status = s; S.lined ||= s === 'open'; S.statusDetail = d ?? ''; drawChrome(); }
	}, PREFIX);
	S.retry = () => link.retry();
	S.hostWire = { get peer() { return link.peer; }, send: (id, m) => link.send(id, m), peers: () => [...link.peers.keys()] };
	S.me = PREFIX + S.room;
	// Dev mode as a player: the town as a player's phone shows it (walls stop you, you see what is near).
	if (store.get('grimoire.devAs') === 'player') addPerson(S.me, lobbyName || 'You', { look: loadLook() ?? undefined });
	else addPerson(S.me, 'Storyteller', { st: true, ink: -1, seat: -1 });
	startTicker();
	enterMap();
}

/** Everyone's whereabouts, the doors and the circle's words, a few times a second. */
let ticking = false;
function startTicker() {
	if (ticking) return;
	ticking = true;
	setInterval(() => {
		moveBots();
		pushPeople();
	}, 150);
	// Avatars' rigs, up to fifteen times a second for the nearest (rig.ts DETAIL_EVERY).
	setInterval(relayRigs, 33);
	// Faces, a few times a second, each phone only those it may see (and only when that changes).
	const faceSent = new Map<string, string>();
	if (CAMS) setInterval(() => {
		// Test villagers who show letters have drawn ones, so a mixed window can be tried without a second phone.
		let k = 0;
		for (const id of S.bots.keys()) {
			const q = S.people.get(id);
			if (q?.cam !== 'letters') { k++; continue; }
			const shape = testShape(k++, performance.now());
			S.faces.set(id, packShape(shape.f));
			S.faceAt.set(id, shape.at);
		}
		for (const id of [...S.faces.keys()]) if (!S.people.has(id)) { S.faces.delete(id); S.faceAt.delete(id); }
		for (const id of S.hostWire?.peers() ?? []) {
			const r = S.people.get(id);
			if (!r) continue;
			const list = facesFor(r);
			const k = JSON.stringify(list);
			if (faceSent.get(id) === k) continue;
			faceSent.set(id, k);
			sendTo(id, { t: 'faces', faces: list });
		}
	}, 300);
}

/** Avatars: test villagers' made-up rigs, and each phone sent the rigs it may draw, at its own pace. */
function relayRigs() {
	if (!CAMS || !S.town) return;
	const now = performance.now();
	let k = 0;
	for (const id of S.bots.keys()) {
		const q = S.people.get(id);
		S.hostRigs.set(id, encodeRig(idleRig(k++, now, !!q && talking(q) > 0.15)));
	}
	for (const id of S.hostRigs.keys()) if (!S.people.has(id)) S.hostRigs.delete(id);
	const viewers = [S.me, ...(S.hostWire?.peers() ?? [])];
	for (const v of viewers) {
		const r = S.people.get(v);
		if (!r) continue;
		const from: RigFrom[] = [];
		for (const [id, rig] of S.hostRigs) {
			const q = S.people.get(id);
			if (!q || id === v) continue;
			const t = lvl(r);
			from.push({ id, rig, loud: loudness(t, r, q, S.phase), circle: S.phase === 'circle', together: together(t, r, q) });
		}
		let sent = S.rigSent.get(v);
		if (!sent) S.rigSent.set(v, (sent = new Map()));
		const out = planRigs(now, from, S.cams.places, sent);
		if (out.length) sendTo(v, { t: 'rigs', rigs: out });
	}
	for (const v of S.rigSent.keys()) if (!S.people.has(v)) S.rigSent.delete(v);
}

/** Both indoors, in the same room (a building's: not the open air), on the same level. */
function together(t: Town, a: Person, b: Person): boolean {
	if ((a.z ?? 0) !== (b.z ?? 0)) return false;
	const ra = roomsAt(t, a).filter((r) => r !== t.outdoors);
	return ra.length > 0 && roomsAt(t, b).some((r) => ra.includes(r));
}

/** The faces someone may see: their own, and those of whoever they can hear (everyone, in the circle). Not at night. */
function facesFor(r: Person): [string, string, FaceAt | null][] {
	const out: [string, string, FaceAt | null][] = [];
	const one = (id: string): [string, string, FaceAt | null] => [id, S.faces.get(id)!, S.faceAt.get(id) ?? null];
	if (S.phase === 'night' && !r.st) return S.faces.has(r.id) ? [one(r.id)] : [];
	for (const id of S.faces.keys()) {
		const q = S.people.get(id);
		if (!q || q.cam !== 'letters') continue;
		if (id === r.id || S.phase === 'circle' || loudness(lvl(r), r, q, S.phase) > 0) out.push(one(id));
	}
	return out;
}

/** What each phone last was told, so only a change is sent (each phone has its own view at night). */
const toldPeople = new Map<string, string>();
function pushPeople(force = false) {
	if (force) toldPeople.clear();
	const locked = [...S.town!.locked];
	for (const id of S.hostWire?.peers() ?? []) {
		const people = seenBy(id);
		const json = JSON.stringify([people, locked, S.caption, S.vote, S.ring]);
		if (toldPeople.get(id) === json) continue;
		toldPeople.set(id, json);
		sendTo(id, { t: 'people', people, locked, caption: S.caption, vote: S.vote, ring: S.ring });
	}
}

function setPhase(phase: Phase) {
	const t = S.town!;
	const was = S.phase;
	S.phase = phase;
	if (phase === 'circle' || phase === 'night') for (const p of S.people.values()) if (p.with) endPrivate(p);
	if (was === 'night' && phase !== 'night') {
		for (const c of S.nightLocks) t.locked.delete(c);
		S.nightLocks.clear();
	}
	if (phase === 'night') sendEveryoneHome(t);
	// The bell: everyone walks to their seat. When the council sits, anyone still on the way is seated.
	if (phase === 'circle' && t.council) gatherAtCross(t);
	else if (phase === 'dusk' && S.game && !t.council) gatherAtCross(t);
	for (const id of S.hostWire?.peers() ?? []) sendTo(id, { t: 'phase', phase });
	if (phase === 'dusk') t.locked.clear();
	// The bell in a town with a hall: each of them sets off for their own seat (and may turn aside).
	if (phase === 'dusk' && S.game && t.council) {
		pushPeople(true);
		for (const q of S.people.values()) { const c = q.st ? { x: Math.round(t.council.at.x), y: Math.round(t.council.at.y) } : seatCell(t, q.seat); if (c) sendTo(q.id, { t: 'go', x: c.x, y: c.y }); }
	}
	pushPeople(true);
	announcePhase();
}

/** Night: each villager to a home (a room with a bed), and every home's door locked. */
function sendEveryoneHome(t: Town) {
	if (!t.homes.length) return;
	const taken = new Set<number>();
	for (const q of [...S.people.values()].filter((q) => !q.st).sort((a, b) => a.seat - b.seat)) sendHome(t, q, taken);
	for (const room of lodgings(t, sleepers())) for (const d of doorsOf(t, room)) if (!t.locked.has(d)) { t.locked.add(d); S.nightLocks.add(d); }
	S.dirty = true;
}

/** How many sleep in the town: everyone at the table, whether or not their phone is here yet. */
const sleepers = () => Math.max(S.ring.length, 1 + Math.max(-1, ...[...S.people.values()].filter((q) => !q.st && !S.bots.has(q.id)).map((q) => q.seat)));

/** One villager to their home (by seat), to a bed if one is free; `taken` collects the places used. */
function sendHome(t: Town, q: Person, taken: Set<number>) {
	if (!t.homes.length) return;
	const rooms = lodgings(t, sleepers()), room = rooms[q.seat % rooms.length];
	const cells: P[] = [];
	for (let i = 0; i < t.w * t.h; i++) if (t.room[i] === room && !taken.has(i) && walkable(t, i % t.w, Math.floor(i / t.w))) cells.push({ x: i % t.w, y: Math.floor(i / t.w) });
	const bed = cells.find((c) => t.cells[c.x + c.y * t.w].things.includes('bed')) ?? cells[0];
	if (!bed) return;
	taken.add(bed.x + bed.y * t.w);
	q.x = bed.x;
	q.y = bed.y;
	q.z = 0;
	const b = S.bots.get(q.id);
	if (b) b.route = [];
	sendTo(q.id, { t: 'place', x: bed.x, y: bed.y, z: 0 });
}

/** Where the town sits together: the council round the great hall's table, or else the ring of seats in the square. */
function gathering(t: Town): { seats: P[]; at: P } | null {
	return t.council ?? (t.meeting && t.seats.length ? { seats: t.seats, at: t.meeting.at } : null);
}

/** Where seat `i` sits at the gathering: the game's seats spread evenly round it, the first at the top. */
function seatCell(t: Town, i: number): P | null {
	const gp = gathering(t);
	if (!gp) return null;
	const L = gp.seats.length;
	const n = S.ring.length || [...S.people.values()].filter((q) => !q.st).length;
	const m = gp.at;
	let top = 0, best = Infinity;
	gp.seats.forEach((c, k) => {
		const a = Math.abs(Math.atan2(c.y - m.y, c.x - m.x) + Math.PI / 2);
		if (a < best) { best = a; top = k; }
	});
	const step = n > 0 && n <= L && i < n ? L / n : 1;
	return gp.seats[(top + Math.round(i * step)) % L];
}

/** Dusk in a game: everyone to their seat round the market cross, the Storyteller to the cross. */
function gatherAtCross(t: Town) {
	for (const q of S.people.values()) {
		if (q.st) continue;
		const c = seatCell(t, q.seat);
		if (!c) continue;
		endPrivate(q);
		q.x = c.x;
		q.y = c.y;
		q.z = 0;
		const b = S.bots.get(q.id);
		if (b) b.route = [];
		sendTo(q.id, { t: 'place', x: c.x, y: c.y, z: 0 });
	}
	const st = [...S.people.values()].find((q) => q.st);
	const gp = gathering(t);
	if (st && gp) {
		const m = gp.at;
		st.x = Math.round(m.x);
		st.y = Math.round(m.y);
		st.z = 0;
		if (st.id === S.me) { S.route = []; cam.ready = false; }
	}
	S.dirty = true;
}

/** The nearest walkable cell to `p` not in `taken`. */
function nearestOpen(t: Town, p: P, taken: Set<number>): P {
	for (let r = 0; r < Math.max(t.w, t.h); r++)
		for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
			if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
			const x = p.x + dx, y = p.y + dy;
			if (walkable(t, x, y) && !taken.has(x + y * t.w)) return { x, y };
		}
	return p;
}

const occupied = () => new Set([...S.people.values()].map((q) => q.x + q.y * S.town!.w));

/** The Storyteller steps into someone's room, beside them. */
function visit(id: string) {
	const st = me(), q = S.people.get(id);
	if (!st || !q) return;
	const t = lvl(q);
	st.z = q.z ?? 0;
	st.visiting = id;
	const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
		.map(([dx, dy]) => ({ x: q.x + dx, y: q.y + dy }))
		.filter((c) => walkable(t, c.x, c.y, true) && sameRoom(t, c, q) && ![...S.people.values()].some((o) => o.x === c.x && o.y === c.y));
	const spot = spots[0] ?? { x: q.x, y: q.y };
	st.x = spot.x;
	st.y = spot.y;
	refreshVisit();
	S.route = [];
	cam.ready = false;
	S.sheet = null;
	drawChrome();
	S.dirty = true;
}

function addBot() {
	const n = S.bots.size;
	const id = `bot-${n}-${Math.random().toString(36).slice(2, 6)}`;
	// In a game, test villagers sit after the real seats.
	addPerson(id, BOT_NAMES[n % BOT_NAMES.length], { voice: true, hum: 150 + ((n * 67) % 250), cam: n % 2 ? 'letters' : 'avatar', ...(S.game ? { seat: 100 + n } : {}) });
	S.bots.set(id, { route: [], rest: 0 });
	S.dirty = true;
}

let botTick = 0;
function moveBots() {
	if (++botTick % 3 || S.phase === 'circle') return;
	const t = S.town!;
	for (const [id, b] of S.bots) {
		const p = S.people.get(id);
		if (!p || p.with) continue;
		if (b.route.length) {
			const next = b.route.shift()!;
			if (walkable(t, next.x, next.y)) { p.x = next.x; p.y = next.y; } else b.route = [];
		} else if (b.rest > 0) b.rest--;
		else {
			// Dusk: to their seat. Otherwise: wander somewhere nearby (at night, round the house).
			const seat = S.phase === 'dusk' ? seatCell(t, p.seat) : null;
			const goal = seat ?? { x: p.x + Math.round((Math.random() - 0.5) * 24), y: p.y + Math.round((Math.random() - 0.5) * 16) };
			b.route = path(t, p, goal).slice(0, 30);
			b.rest = S.phase === 'dusk' ? 6 : 4 + Math.floor(Math.random() * 12);
		}
	}
	S.dirty = true;
}

/** Ask the host: over the link, or straight to it on the host's own phone. */
function up(msg: Up): boolean {
	if (S.host) { onUp(S.me, msg); return true; }
	return !!S.playerWire?.send(msg);
}

// ---- a player -------------------------------------------------------------------------------

/** What the host tells this phone (the host's own phone too). */
function onDown(msg: Down) {
	if (msg.t === 'rigs') {
		for (const [id, rig, d] of msg.rigs) {
			if (d > 0 && decodeRig(rig)) S.rigs.set(id, { rig, detail: d });
			else S.rigs.delete(id);
		}
		S.dirty = true;
		return;
	}
	if (msg.t === 'place') {
		const p = me();
		if (p) { p.x = msg.x; p.y = msg.y; p.z = msg.z ?? 0; }
		S.route = [];
		cam.ready = false;
	} else if (msg.t === 'asked') {
		if (!S.asks.includes(msg.from)) S.asks.push(msg.from);
		try { navigator.vibrate?.(200); } catch { /* not supported */ }
		sound('word');
		drawChrome();
	} else if (msg.t === 'go') walkTo({ x: msg.x, y: msg.y });
	else if (msg.t === 'notice') toast(msg.text);
	else if (msg.t === 'said') {
		const p = me(), q = S.people.get(msg.from), text = cleanLine(msg.text), all = msg.to === 'all';
		if (!text) return;
		const over = !!p && !!q && S.phase !== 'circle' && (p.z ?? 0) === (q.z ?? 0) && Math.abs(p.x - q.x) < 8 && Math.abs(p.y - q.y) < 6;
		chat.add({ from: msg.from, name: msg.name, text, to: msg.to, mine: msg.from === S.me, colour: q ? whoOf(q).colour : '#e8be60' }, over);
		if (q) saying.set(q.id, { text: text.length > 90 ? text.slice(0, 88).trimEnd() + '\u2026' : text, until: performance.now() + 2600 + Math.min(90, text.length) * 60, all });
	}
	S.dirty = true;
}

function joinVillage(code: string, name: string) {
	S.room = code;
	let clientId = store.get('grimoire.villageClient');
	if (!clientId) { clientId = Math.random().toString(36).slice(2); store.set('grimoire.villageClient', clientId); }
	const link = joinRoom<Down, Up>(code, {
		message: onPlayerDown,
		status: (s, d) => {
			S.status = s;
			S.lined ||= s === 'open';
			S.statusDetail = d ?? '';
			if (s === 'open') link.send({ t: 'hello', name, clientId: clientId! });
			drawChrome();
		}
	}, PREFIX);
	S.playerWire = { get peer() { return link.peer; }, send: (m) => link.send(m) };
	S.retry = () => link.retry();
	drawChrome();
}

/** A player's phone: everything the host sends. */
function onPlayerDown(msg: Down) {
	if (msg.t === 'welcome') {
		S.me = msg.you;
		if (msg.town !== S.townText) { S.townText = msg.town; loadTown(msg.town); }
		S.phase = msg.phase;
		S.people = new Map(msg.people.map((p) => [p.id, p]));
		// (made while waiting, or kept from the last game)
		const look = loadLook();
		if (look) up({ t: 'look', look });
		S.town!.locked = new Set(msg.locked);
		S.caption = msg.caption ?? [];
		S.vote = msg.vote ?? null;
		S.ring = msg.ring ?? [];
		if (S.voice) up({ t: 'voice', on: true });
		showVillage();
		announcePhase();
	} else if (msg.t === 'people') {
		const mine = me();
		S.people = new Map(msg.people.map((p) => [p.id, p]));
		// Our own walker is ours: the host's copy may be a step behind.
		if (mine && S.people.has(S.me)) Object.assign(S.people.get(S.me)!, { x: mine.x, y: mine.y, z: mine.z });
		if (S.town) S.town.locked = new Set(msg.locked);
		S.caption = msg.caption ?? [];
		S.vote = msg.vote ?? null;
		S.ring = msg.ring ?? [];
		drawChromeIfChanged();
	} else if (msg.t === 'phase') {
		S.phase = msg.phase;
		announcePhase();
	} else if (msg.t === 'off') { chat.clear(); hideVillage(); }
	else if (msg.t === 'faces') {
		S.faces = new Map(msg.faces.map(([id, fr]) => [id, fr]));
		S.faceAt = new Map(msg.faces.map(([id, , at]) => [id, at]));
	}
	else onDown(msg);
	S.dirty = true;
}

function sendPos(p: Person) {
	if (!S.host) S.playerWire?.send({ t: 'at', x: p.x, y: p.y, z: p.z ?? 0 });
}

// ---- the town and moving round it ----------------------------------------------------------------

function loadTown(text: string) {
	S.town = makeWorld(parseBlueprint(text));
	// Villagers know their own town: all of it is on the map, dim, until they can see it.
	S.seen = new Uint8Array(S.town.w * S.town.h).fill(1);
	S.dirty = true;
}

/** In a game the town walks to the council itself at the bell; in a town with no council it is seated at once. */
const canWalk = () => S.phase !== 'circle' && !!me() && !(S.game && S.phase === 'dusk' && !me()!.st && !S.town?.council);

/**
 * Stairs: stepping onto one takes you to the level above (or below), onto the same spot there.
 * Arriving on a stair that way does not take you straight back: you must step off it first.
 */
function climb(p: Person) {
	const t = lvl(p);
	const key = `${p.z ?? 0}:${p.x},${p.y}`;
	if (stairFrom.get(p.id) === key) return;
	// Passing over a stair on the way somewhere on this level: stay on this level.
	if (p.id === S.me && S.route.length && (S.route[0].z ?? p.z ?? 0) === (p.z ?? 0)) return;
	stairFrom.delete(p.id);
	const go = stairGoes(at(t, p.x, p.y));
	const to = t.levels[(p.z ?? 0) + go];
	if (!go || !to || !walkable(to, p.x, p.y, p.st)) return;
	p.z = (p.z ?? 0) + go;
	stairFrom.set(p.id, `${p.z}:${p.x},${p.y}`);
	if (p.id === S.me) toast(go > 0 ? 'Up the stairs.' : 'Down the stairs.');
}
const stairFrom = new Map<string, string>();

/** When you last took a step, and how long each of this walk's takes. */
let steppedAt = 0, pace = WALK;
/** How long the step being taken takes: one across a corner is longer, so it takes longer, and the speed is even. */
let due = WALK;
/** The way the key held down goes, and how long a square takes by the keys. */
let held: { key: string; dx: number; dy: number } | null = null;
const KEYED = WALK;
/** Your next step is due at the end of the last, however late this was looked at: the walk is even. */
const inTime = () => { const now = performance.now(); steppedAt = now - steppedAt < due + 40 ? steppedAt + due : now; };
/** A footstep, on whatever is underfoot. */
const footfall = () => { const p = me(), t = p && S.town ? lvl(p) : null, c = p && t ? at(t, p.x, p.y) : null; if (c) tread(groundOf(c.mat, c.things)); };
function step(dx: number, dy: number) {
	const p = me();
	const t = p && S.town ? lvl(p) : null;
	if (!p || !t || !canWalk()) return;
	S.route = [];
	// (nobody walks faster, however fast the key is tapped)
	if (performance.now() - steppedAt < KEYED - 10) return;
	const nx = p.x + dx, ny = p.y + dy;
	if (!walkable(t, nx, ny, p.st)) return;
	if (dx && dy && (!walkable(t, p.x + dx, p.y, p.st) || !walkable(t, p.x, p.y + dy, p.st))) return;
	inTime();
	due = KEYED * (dx && dy ? 1.35 : 1);
	lastAt = { x: p.x, y: p.y };
	p.x = nx; p.y = ny;
	climb(p);
	sendPos(p);
	footfall();
	S.dirty = true;
}

function walkTo(goal: P) {
	const p = me();
	const t = p && S.town ? lvl(p) : null;
	if (!p || !t || !canWalk()) return;
	let g = goal;
	const pz = p.z ?? 0;
	// Tapped the level below, through open air: go there, by a stair down.
	const below = pz > 0 ? t.levels[pz - 1] : null;
	if (below && isAir(at(t, g.x, g.y)) && walkable(below, g.x, g.y, p.st)) {
		S.route = byStairs(p, t, below, g);
		pace = paceFor(S.route.length);
		return;
	}
	if (!walkable(t, g.x, g.y, p.st)) {
		// Tapped a wall or a table: go to the nearest place beside it.
		const near = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]
			.map(([dx, dy]) => ({ x: g.x + dx, y: g.y + dy }))
			.filter((q) => walkable(t, q.x, q.y, p.st))
			.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
		if (!near.length) return;
		g = near[0];
	}
	S.route = path(t, p, g, p.st);
	pace = paceFor(S.route.length);
}

/** The way to `goal` on another level: to the nearest stair that goes there, onto it, then on from its foot. */
function byStairs(p: Person, from: Town, to: Town, goal: P): (P & { z?: number })[] {
	const dir = to.z - from.z;
	let best: (P & { z?: number })[] = [];
	for (let i = 0; i < from.w * from.h; i++) {
		if (stairGoes(from.cells[i]) !== dir) continue;
		const st = { x: i % from.w, y: Math.floor(i / from.w) };
		if (!walkable(to, st.x, st.y, p.st)) continue;
		const a = st.x === p.x && st.y === p.y ? [] : path(from, p, st, p.st);
		if (!a.length && !(st.x === p.x && st.y === p.y)) continue;
		const b = path(to, st, goal, p.st);
		if (!b.length && !(st.x === goal.x && st.y === goal.y)) continue;
		const r = [...a.map((q) => ({ ...q, z: from.z })), ...b.map((q) => ({ ...q, z: to.z }))];
		if (!best.length || r.length < best.length) best = r;
	}
	return best;
}

setInterval(() => {
	const p = me();
	if (held && !S.route.length && performance.now() - steppedAt >= due - 8) step(held.dx, held.dy);
	// (looked at often, stepped when the last step is over: a tap is answered at once)
	if (!p || !S.town || !S.route.length || performance.now() - steppedAt < due - 8) return;
	inTime();
	// The next step is on another level and you stand on the stair there: take it first.
	const nz = S.route[0].z;
	if (nz !== undefined && nz !== (p.z ?? 0) && stairGoes(at(lvl(p), p.x, p.y)) === Math.sign(nz - (p.z ?? 0))) {
		stairFrom.delete(p.id);
		climb(p);
		sendPos(p);
		S.dirty = true;
		return;
	}
	const next = S.route.shift()!;
	const t = lvl(next.z === undefined ? p : next);
	// A door shut in your face: stop. (A step on another level waits for the stair to take you there.)
	if ((next.z ?? p.z ?? 0) !== (p.z ?? 0) || !walkable(t, next.x, next.y, p.st)) { S.route = []; return; }
	due = pace * (next.x !== p.x && next.y !== p.y ? 1.35 : 1);
	lastAt = { x: p.x, y: p.y };
	p.x = next.x; p.y = next.y;
	climb(p);
	sendPos(p);
	footfall();
	S.dirty = true;
	drawChromeIfChanged();
}, 16);

/** The nearest door you could work from here (standing in it, or within two steps inside), if any. */
function doorBeside(): number | null {
	const t = S.town, p = me();
	// Doors lock on the ground only; upstairs they stand open.
	if (!t || !p || p.z) return null;
	let best: number | null = null, bestD = Infinity;
	for (let dy = -DOOR_REACH; dy <= DOOR_REACH; dy++) for (let dx = -DOOR_REACH; dx <= DOOR_REACH; dx++) {
		const x = p.x + dx, y = p.y + dy, d = Math.hypot(dx, dy);
		if (d < bestD && at(t, x, y)?.things.includes('door') && mayWorkDoor(t, p, x + y * t.w)) { best = x + y * t.w; bestD = d; }
	}
	return best;
}

// ---- drawing: Tachyon's look (look.ts) --------------------------------------------------------------

let dyn: Float32Array | null = null;
let litAt = 0, drawnAt = 0, litFor = '';
/** Where you were when the map was last lettered. */
let letteredAt = '';
const spotOf = (p: Person) => `${p.x},${p.y},${p.z ?? 0},${S.phase}`;
/** Where each person is drawn: on their way to where they are, so steps slide instead of jump. */
const shownAt = new Map<string, { x: number; y: number }>();
const slides = new Map<string, Slide>();
/** Something is still changing: draw the next frame too. */
let animating = false;
/** Someone is walking, or has yet to turn round: draw them again. */
let striding = false;
/** What people at the practice table are saying, for as long as it takes to read. */
const saying = new Map<string, { text: string; until: number; /** Said to everyone: walls do not keep it in. */ all?: boolean }>();
/** What is typed, and the box to type it in. */
const chat = new ChatBox((text, to) => up({ t: 'say', text, to }) || (toast('Reconnecting to the Storyteller\u2026 try again in a moment.'), false), () => hudIcon('talk'));
const CALM = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** Move everyone on to where they are drawn now. True while anybody is between two squares. */
function slide(now: number): boolean {
	let on = false;
	for (const q of S.people.values()) {
		const mine = q.id === S.me;
		// (your own step noticed late is over no later for it: the next begins from where this one ends)
		// (a painted map moves a whole square at a time, and you are fixed in the middle of it)
		if (CALM?.matches || (mine && !afoot)) { slides.delete(q.id); shownAt.set(q.id, { x: q.x, y: q.y }); continue; }
		const r = slideOf(slides.get(q.id), q.x, q.y, now, mine ? Math.max(due * 0.6, due - Math.max(0, now - steppedAt)) : undefined);
		slides.set(q.id, r.slide);
		// (you are never more than two squares behind yourself: that is all the map has to spare at its edges)
		shownAt.set(q.id, mine ? { x: Math.max(q.x - 2, Math.min(q.x + 2, r.x)), y: Math.max(q.y - 2, Math.min(q.y + 2, r.y)) } : { x: r.x, y: r.y });
		if (r.x !== q.x || r.y !== q.y) on = true;
	}
	for (const id of [...shownAt.keys()]) if (!S.people.has(id)) { shownAt.delete(id); slides.delete(id); }
	return on;
}
/**
 * The town under clean controls as it was last lettered: `paint` puts it, and everyone on it, where they are now.
 * It is lettered once a square, and slid the rest of the way.
 */
/** When everyone was last painted where they stand. */
let paintedAt = 0;
let afoot: null | { paint: (now: number) => void } = null;
let slid = { x: 0, y: 0 };
function slideMap(x: number, y: number, on = true) {
	const st = theTerm()?.pre.style;
	if (!st) return;
	slid = { x, y };
	const to = on ? `translate3d(${x}px,${y}px,0)` : '';
	if (st.transform !== to) { st.transform = to; st.willChange = on ? 'transform' : ''; }
}
const grounded = () => { if (afoot) { afoot = null; slideMap(0, 0, false); } };
/** The camera: goes with you, so you stay in the middle of the screen. */
const cam = { x: 0, y: 0, ready: false };
/** In clean controls the map leaves its people to hud.ts: who is to be drawn, from which corner, and who is off the edge. */
let folkAt: null | { people: Person[]; x0: number; y0: number; side: number; /** Squares off the screen all round, for the town to slide by. */ spare: number; marks: { q: Person; x: number; y: number; angle: number; level: number; mate: boolean }[] } = null;
const GOLD: Rgb = [220, 160, 60];
const VSHEET = {};
let shown = false;
let banner: { title: string; line: string; until: number } | null = null;
let toastMsg: { text: string; until: number } | null = null;
setExtra(villageCells, () => shown);
// The town in big cells on a desktop; the council room in the finer ones, so its table and lettering fit.
setTownBig(() => S.phase !== 'circle');
setTownSlides(() => true);
function touchesRoom(t: Town, x: number, y: number, rooms: number[]): boolean {
	for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
		const nx = x + dx, ny = y + dy;
		if (nx >= 0 && ny >= 0 && nx < t.w && ny < t.h && rooms.includes(t.room[nx + ny * t.w])) return true;
	}
	return false;
}

const prose = (text: string, tone?: 'dim'): Row[] => paragraph(wrap(text, INNER).map((l) => row(txt(l, tone))), text, tone);

const talking = (q: Person) => (q.id === S.me ? S.voice?.myLevel() ?? 0 : S.voice?.level(q.id) ?? 0);

const hash2 = (x: number, y: number) => (Math.imul(x * 73856093 ^ y * 19349663, 0x27d4eb2d) >>> 15);

/**
 * The glyphs the map draws as they are: the CP437 set the user chose (furniture, lights,
 * plants, water, walls and shading, the sun, the bell, arches). Anything else outside ASCII
 * is folded to a plain stand-in.
 */
const fold = (ch: string) => {
	if (ch.charCodeAt(0) < 128 || KEEP.has(ch)) return ch;
	const m: Record<string, string> = { '·': '.', '∙': '.', '•': '.', '∼': '~', '○': 'o', '✶': '*', '✦': '*', '❀': '*', '↑': '^' };
	return m[ch] ?? '*';
};
const KEEP = new Set([...'≈π╥Θ■ö¡Ω‡♠♣¶⌐◙╫≡═▬†¬╤▒▓░▲♪☼☺☻∩¥⌠¤♦█ôÖ']);

/** How far the eye opens indoors or in a cave, by phase (a room by day is a tenth of the street's light). */
const ADAPT: Record<Phase, number> = { day: 2.4, dusk: 1.8, circle: 1.8, night: 1.15 };
const eye = { v: 1, at: 0 };
/** The light of the phase under this town's sky, seen by an eye that adjusts over half a second going in or out. */
function gradeNow(phase: Phase, w: Weather, inside: boolean, now: number): Grade {
	const base = GRADES[phase];
	const aim = inside ? ADAPT[phase] : 1;
	const dt = Math.min(200, Math.max(0, now - eye.at));
	eye.at = now;
	eye.v += (aim - eye.v) * (1 - Math.exp(-dt / 420));
	if (Math.abs(aim - eye.v) > 0.01) animating = true;
	else eye.v = aim;
	return { ...base, sun: mul(base.sun, w.sky), exposure: base.exposure * eye.v };
}

/** A town's fires (where sparks rise), kept: lights never move. */
const fireCache = new WeakMap<Town, ReturnType<typeof fires>>();
const firesOf = (t: Town) => { let f = fireCache.get(t); if (!f) fireCache.set(t, (f = fires(t))); return f; };

/** The weather's things (rain, snow, sheep, cattle) and the glowing ones (sparks, fireflies), for the palette. */
const THINGS: Rgb[] = [[150, 170, 196], [236, 240, 246], [226, 222, 206], [128, 82, 52]];
const inkCache = new Map<string, Inks>();
let inksShown: Inks | null = null;
/**
 * The map's palette for this town, level and phase: fitted to every colour it can show (grade.ts), kept,
 * and handed to the terminal after the look's own inks when it changes.
 */
function inksFor(t: Town, phase: Phase, w: Weather): Inks {
	const key = `${t.name}|${t.z}|${phase}`;
	let k = inkCache.get(key);
	if (!k) {
		k = fitInks(t, phase, w);
		// The other hours of this town are fitted while nothing else is happening, so the dusk bell never stalls.
		const later = (['day', 'dusk', 'night'] as Phase[]).filter((ph) => ph !== phase);
		const idle = (globalThis as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 400));
		const next = () => {
			const ph = later.shift();
			if (!ph) return;
			if (!inkCache.has(`${t.name}|${t.z}|${ph}`)) fitInks(t, ph, w);
			idle(next);
		};
		idle(next);
	}
	if (k !== inksShown) { inksShown = k; setMapColours(k.colours.map(hex)); }
	return k;
}
function fitInks(t: Town, phase: Phase, w: Weather): Inks {
	const base = GRADES[phase];
	const raw = townColours(t, { ...base, sun: mul(base.sun, w.sky) }, ADAPT[phase], w.fogTint ?? MIST, THINGS, GLOWS);
	const { colours, weights } = thin(raw);
	const k = new Inks(fitPalette(colours, MAP_ROOM, weights), MAP_AT);
	if (inkCache.size >= 8) inkCache.delete(inkCache.keys().next().value!);
	inkCache.set(`${t.name}|${t.z}|${phase}`, k);
	return k;
}

/** The map's frame: move people and the camera, light the town, and ask for a redraw only when something changed. */
function tickMap(): boolean {
	const t = S.town, p = me();
	if (!shown || !t || !p) return false;
	const now = performance.now();
	// Relight when someone carrying a lantern moved, else only now and then for the flicker of the flames.
	const lt = lvl(p);
	const lamps = (p.z ?? 0) + '|' + (S.phase === 'day' ? '' : seen(p).map((q) => q.x + ',' + q.y + ',' + (q.z ?? 0)).join(';'));
	const relight = !dyn || lamps !== litFor || now - litAt > (now - steppedAt < 400 ? 480 : now - stirred < 1500 ? 160 : 330);
	litFor = lamps;
	if (!cam.ready) Object.assign(cam, { x: p.x, y: p.y, ready: true });
	const aim = S.phase === 'circle' && t.council ? t.council.at : p;
	const settled = Math.abs(cam.x - aim.x) < 0.01 && Math.abs(cam.y - aim.y) < 0.01;
	// Live tiles in letters move about eight times a second (pictures repaint themselves, camwin.ts).
	// (not in the same breath as the map: each is a frame's work)
	if (hudShown()) { if (now - facesAt >= (now - drawnAt > 34 ? 80 : 130)) { facesAt = now; paintFaces(faceTiles(p)); } }
	else if (camLetters && now - drawnAt >= 125) S.dirty = true;
	const between = slide(now);
	// The map is lettered at once for a step of your own; for all else (others' steps, voices, the flicker of a flame)
	// it can wait for that, or a moment: they are drawn over it, and a walk is not to be held up for them.
	const spot = spotOf(p);
	if (afoot && dyn && spot === letteredAt && now - drawnAt < (between ? 320 : 90)) {
		if (between || striding) { afoot.paint(now); lookAhead(p, now); if (now - drawnAt > 34) floorAhead(p); }
		return between || striding;
	}
	letteredAt = spot;
	if (!relight && !S.dirty && settled && !animating && !(between && !afoot) && S.phase !== 'circle' && now - drawnAt < (animated(weatherOf(t.name)) ? 100 : 250)) {
		// Nothing to letter again: only slide it.
		if (afoot && between) lookAhead(p, now);
		if (now - drawnAt > 34) floorAhead(p);
		if (afoot && (between || striding || now - paintedAt >= (S.sign || saying.size ? 300 : 900))) afoot.paint(now);
		return between || striding;
	}
	// (the new lettering comes with the next frame: this one is not to be missed)
	if (afoot && between) afoot.paint(now);
	animating = false;
	const me0 = S.phase === 'circle' && t.council ? t.council.at : p;
	Object.assign(cam, { x: me0.x, y: me0.y });
	S.dirty = false;
	drawnAt = now;
	if (relight) {
		litAt = now;
		// The light of the level you are on: its own lamps, and the lanterns of those on it.
		const srcs = sources(lt, now);
		if (S.phase !== 'day') for (const q of seen(p)) if ((q.z ?? 0) === (p.z ?? 0)) srcs.push(source(LANTERN, q.x, q.y, now, q.id === S.me ? 1 : 0.75));
		dyn = lightMap(lt, srcs);
	}
	redraw();
	return between || striding;
}

/** Talk, Mute or Unmute, whichever the voice offers now (the bar's, and a night page's over it). */
function voiceButton(): Button {
	if (S.solo) return btn('Heard', S.solo, { style: 'primary' });
	const words = S.words?.();
	if (words) return btn(words.label, words.act, { style: 'primary', icon: 'talk', key: words.hot });
	const v = S.voice;
	if (v) return v.mode === 'listen' ? btn('Talk', () => act('voice-talk'), { style: 'primary' })
		: btn(v.muted ? 'Unmute' : 'Mute', () => act('mute'), { style: v.muted ? 'on' : 'primary' });
	if (S.voiceBusy) return btn('Starting...', () => {}, { disabled: true });
	return btn('Talk', () => act('voice-mic'), { style: 'primary' });
}

/**
 * The voice for a page of the game laid over the village (cardvoice.ts): the button, and whether the one to talk
 * to can be heard from here: for a player the Storyteller, for the Storyteller the player on phone `peer`. The
 * answer is the voices' own rule (loudness), and changes nothing about who hears whom.
 */
function cardVoice(peer?: string): CardVoice | null {
	if (S.solo) return null;
	const p = me(), t = S.town;
	if (!p || !t) return null;
	if (p.st) refreshVisit();
	// (the Storyteller asking about a player whose phone has dropped has nobody to talk to)
	const q = p.st ? (peer ? S.people.get(peer) : undefined) : [...S.people.values()].find((x) => x.st);
	const v = S.voice;
	return {
		button: voiceButton(),
		near: !!q && loudness(lvl(p), p, q, S.phase) > 0,
		mine: !v ? 'off' : v.mode === 'listen' ? 'listening' : v.muted ? 'muted' : 'on',
		theirs: !!q?.voice
	};
}

/**
 * What the village offers just now: the voice; the actions of the moment, which stand above the dock; and
 * everything else, nested under the menu.
 */
function toolButtons(): { voice: Button; context: Button[]; menu: Button[]; key: Button | null; book: Button | null } {
	const p = me();
	const context: Button[] = [];
	const menu: Button[] = [btn('People', () => act('people'))];
	if (S.host) {
		menu.push(btn('Storyteller tools', () => act('st-toggle')));
	}
	// The game's own menu (a player's circle, notes and characters).
	const own = S.extra().find((e) => e.label === 'Menu');
	if (own) menu.push(btn('My game', own.act));
	const asker = S.asks.map((id) => S.people.get(id)).find(Boolean);
	if (asker) context.push(btn('Meet ' + (asker.st ? 'the Storyteller' : asker.name), () => act('accept'), { style: 'primary' }), btn('Not now', () => act('decline')));
	else {
		// Beside a door: Lock or Unlock comes first.
		const door = doorBeside();
		if (door !== null) context.push(btn(S.town!.locked.has(door) ? 'Unlock' : 'Lock', () => act('door'), { style: 'primary' }));
		if (p?.with) context.push(btn('Call off', () => act('end')));
		const mate = p?.with ? S.people.get(p.with) : null;
		if (mate && p && (Math.hypot(mate.x - p.x, mate.y - p.y) > 4 || (mate.z ?? 0) !== (p.z ?? 0))) context.push(btn('Find ' + (mate.st ? 'them' : mate.name.slice(0, 8)), () => act('find'), { style: 'primary' }));
	}
	const often = S.extra().find((e) => e.key);
	const book = S.extra().find((e) => e.book);
	const key = S.host && S.game ? btn('Grimoire', () => act('back-game')) : often ? btn(often.label, often.act, { key: often.hot }) : null;
	for (const e of S.extra()) {
		if (e.label === 'Menu' || e.label === often?.label || e.book) continue;
		if (e.primary || e.down) context.push(btn(e.label, e.act, { style: e.down ? 'on' : 'primary', note: e.note, key: e.down ? 'space' : undefined })); else menu.push(btn(e.label, e.act));
	}
	if (S.status === 'error' && S.retry) context.unshift(btn('Try again', () => act('retry'), { style: 'primary' }));
	if (S.phase === 'dusk' && (!S.game || S.town?.council) && p && !p.st && S.town && gathering(S.town)) context.push(btn('My seat', () => act('seat'), { style: 'primary' }));
	if (S.voice?.mode === 'listen') menu.push(btn('Listen only', () => act('voice-stop'), { style: 'on' }));
	else if (!S.voice && !S.voiceBusy) menu.push(btn('Listen only', () => act('voice-listen')));
	if (p) menu.push(btn('My face', () => act('figure')));
	menu.push(btn('Signs', () => act('signs')));
	if (deskbound()) menu.push(btn('Keys', () => { S.nested = false; showKeys(); }));
	if (FACES) menu.push(btn('Faces', () => act('faces')));
	const order = ['Storyteller tools', 'My character', 'My game', 'People', 'My face'], place = (b: Button) => { const i = order.indexOf(b.label); return i < 0 ? order.length : i; };
	// (the thing to do now is under the longest key)
	const main = context.find((b) => b.style === 'primary');
	if (main && !context.some((b) => b.key === 'space')) main.key = 'space';
	menu.sort((x, y) => place(x) - place(y));
	return { voice: voiceButton(), context, menu, key, book: book ? btn(book.label, book.act, { key: book.hot }) : null };
}

// ---- the dock -------------------------------------------------------------------------------------

/** The dock's height, and the width of its picture buttons: both a fair target for a thumb. */
const DOCK_H = 3, DOCK_W = 8;

/**
 * The dock along the foot: one row of buttons three lines tall, each a large symbol over its word. The menu
 * and the camera at the left, the voice at the right with any action of the moment beside it, and between
 * them the time of day and who can hear you.
 */
function dock(u: Grid, y: number, voice: Button, actions: Button[], said: string[], ink: number) {
	u.fill({ x: 0, y, w: u.cols, h: u.rows - y }, ' ', 3, 0);
	const key = (x: number, glyph: string, word: string, style: Button['style'], fn: () => void, off = false) => {
		// (the plate and its inks are a button's own)
		drawButton({ g: u, x, y, w: DOCK_W, ink: () => 4, hit: () => {} }, x, y, DOCK_W, { label: ' ', act: fn, style, disabled: off });
		const plate = u.get(x, y + 1)?.bg ?? 0, fg = u.get(x, y + 1)?.fg ?? 4;
		u.fill({ x, y, w: DOCK_W, h: DOCK_H }, ' ', fg, plate);
		u.big(x + Math.floor((DOCK_W - 2) / 2), y, glyph, fg, plate);
		u.text(x + Math.floor((DOCK_W - word.length) / 2), y + 2, word, fg, plate);
		if (!off) u.hit({ x, y, w: DOCK_W, h: DOCK_H }, fn);
	};
	key(0, '≡', 'Menu', S.sheet === 'menu' || S.stOpen || S.nested ? 'on' : undefined, () => act('menu'));
	let left = DOCK_W + 1;
	if (CAMS) { key(left, '◙', 'Camera', S.sheet === 'cams' ? 'on' : undefined, () => act('cams')); left += DOCK_W + 1; }
	let x = u.cols - DOCK_W;
	key(x, voice.label === 'Mute' ? '♫' : '♪', voice.label.slice(0, DOCK_W), voice.style, voice.act, voice.disabled);
	for (const b of [...actions].reverse()) {
		const w = segWidth(b);
		x -= w + 1;
		drawButton({ g: u, x, y, w, ink: () => 4, hit: (rc, fn) => u.hit(rc, fn) }, x, y, w, b);
	}
	const room = x - left - 1;
	if (room < 6) return;
	said.flatMap((s) => wrap(s, room)).slice(0, DOCK_H).forEach((line, i) => u.text(left, y + i, line.slice(0, room), i ? 3 : ink, 0));
}

/** Where you stand, as the dock says it: who can hear you, in a few words. */
function hearing(t: Town, p: Person): string {
	return S.phase === 'circle' ? '' : S.phase === 'night' ? (p.st ? 'room hears you' : 'at home')
		: inMeeting(t, p, S.phase) ? 'ring hears you'
		: atSpeakingPlace(t, p) ? 'town hears you'
		: p.z ? 'level ' + p.z + ' only'
		: t.room[p.x + p.y * t.w] === t.outdoors ? 'outdoors' : 'indoors';
}

/** Stamp wrapped buttons at (x, y) in `w` columns; returns the height used. */
function stampButtons(g: Grid, x: number, y: number, w: number, bs: Button[]): number {
	const lines = buttonRows(bs, w, 1);
	lines.forEach((r, i) => {
		// Each row of buttons in the middle of the bar.
		const used = r.segs.reduce((k, sg) => k + segWidth(sg), 0);
		let bx = x + Math.max(0, Math.floor((w - used) / 2));
		for (const s of r.segs) {
			if (isButton(s)) drawButton({ g, x, y, w, ink: () => 4, hit: (rc, fn) => g.hit(rc, fn) }, bx, y + i * 3, segWidth(s), s);
			bx += segWidth(s);
		}
	});
	return lines.length * 3;
}

/**
 * Split (a phone held upright): the rows of the map's big cells that show whole between the top line and the
 * bars below, which lie on the finer grid over it (its rows mapY to mapY + mapH are the open map). Measured
 * where the two grids really sit on the screen (they need not start at the same place), else by proportion.
 */
function openBand(rows: number, uRows: number, mapY: number, mapH: number): { top: number; bottom: number } {
	const a = theTerm()?.pre.getBoundingClientRect(), b = theOverlay()?.pre.getBoundingClientRect();
	if (!a || !b || !a.height || !b.height) return { top: Math.ceil((mapY * rows) / uRows), bottom: Math.floor(((mapY + mapH) * rows) / uRows) - 1 };
	const lh = a.height / rows, ulh = b.height / uRows;
	const y0 = b.top + mapY * ulh - a.top, y1 = b.top + (mapY + mapH) * ulh - a.top;
	// A row counts when no more than a fifth of it is under a bar.
	const top = Math.max(0, Math.ceil(y0 / lh - 0.2)), bottom = Math.min(rows - 1, Math.floor(y1 / lh + 0.2) - 1);
	return bottom > top ? { top, bottom } : { top: 0, bottom: rows - 1 };
}

/** The village, drawn as cells under the grimoire's pages: map (or circle), status lines and the button bar. */
function villageCells(g: Grid, ui?: Grid): boolean {
	checkFarFont();
	const t = S.town, p = me();
	if (!shown || !t || !p) { grounded(); hideHud(); return false; }
	if (!dyn) tickMap();
	if (!dyn) return false;
	const now = performance.now();
	if (!pageUp()) return cleanVillage(g, t, p, now);
	grounded();
	hideHud();
	const u = ui ?? g;
	const stbar = S.host ? S.stActions : null;
	const tools = toolButtons();
	// (the grimoire is under the menu: its button need not stand on the bar too)
	const stBs = stbar ? stbar.buttons.filter((b) => b.label !== 'Grimoire').map((b) => btn(b.label, b.act, { style: b.primary ? 'primary' : undefined })) : [];
	// What the Storyteller is asked or told, whole: up to five lines (a question cut short cannot be answered).
	const stText = stbar ? wrap(stbar.text, u.cols - 2).slice(0, 5) : [];
	// The action of the moment shares the dock's line; where it leaves no room for words, it stands above.
	const taken = tools.context.reduce((k, b) => k + segWidth(b) + 1, (CAMS ? 3 : 2) * (DOCK_W + 1));
	const above = taken > u.cols - 10 ? tools.context : [];
	const stH = stbar ? stText.length + (stBs.length ? buttonRows(stBs, u.cols, 1).length * 3 : 0) : 0;
	const aboveH = above.length ? buttonRows(above, u.cols, 1).length * 3 : 0;
	const fullY = 0, fullH = Math.max(4, u.rows - DOCK_H - stH - aboveH);
	// The camera bar, when the window is one: rows of its own above or below the map, which gives them up.
	// The camera window at the edge of the screen (camwin.ts Place): a column down the right on a wide
	// screen, whose columns the map gives up; a bar across the top or bottom, whose rows it gives up.
	const place = resolvePlace(S.cams.place, u.cols, !!ui);
	camPlace = place;
	const tileSz = camTile();
	// A strip of its own only when there are faces enough to fill most of it: with just yours (or a few) the
	// window is a small one in the corner over the map, not a long empty band (Lavender, 16 Nov).
	const camsShown = CAMS && S.cams.open && !facesIdle(p);
	const nCams = camsShown ? camTileCount(p) : 0;
	camOnOverlay = !!ui;
	const strip = stripFor(place, nCams, tileSz, u.cols, fullH);
	const fullSide = strip.side, fullBar = strip.bar;
	camPlace = strip.corner;
	camSide = camsShown && fullSide && !S.cams.folded ? sideWidth(tileSz) : 0;
	const barH = camsShown && fullBar ? barHeight(u.cols, S.cams.folded, tileSz) : 0;
	const bar = barH && fullH - barH >= 6 ? barH : 0;
	const mapY = fullY + (place === 'top' ? bar : 0), mapH = fullH - bar;
	// Split: the bars are solid, so a tap on them (not on a button) does not fall through and walk you there.
	if (ui) { u.hit({ x: 0, y: 0, w: u.cols, h: mapY }, () => {}); u.hit({ x: 0, y: mapY + mapH, w: u.cols, h: u.rows - mapY - mapH }, () => {}); }
	// Where we are in the game: said on the dock.
	const c = S.clock?.get() ?? null;
	const sec = c ? Math.ceil(c.left / 1000) : 0;
	const when = PHASE_NAME[S.phase] + (c ? ' ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : '');
	// The council sits in the great hall itself; a town without one shows the old ethereal ring.
	// Nominations and votes: the council room, apart from the map.
	// Split (a phone held upright): the map fills the big cells under everything; the bars lie over it.
	if (S.phase === 'circle') councilRoom(g, ui ? 0 : mapY, ui ? g.rows : mapH, now);
	else mapCells(g, ui ? 0 : mapY, ui ? g.rows : mapH, p, lvl(p), now, ui ? openBand(g.rows, u.rows, mapY, mapH) : undefined);
	if (FACES) faceStrip(u, mapY, mapH, p);
	if (CAMS) camWindow(u, place === 'side' ? { x: u.cols - sideWidth(tileSz), y: fullY, w: sideWidth(tileSz), h: fullH } : bar ? { x: 0, y: place === 'top' ? fullY : fullY + fullH - bar, w: u.cols, h: bar } : { x: 0, y: mapY, w: u.cols, h: mapH }, p, now);
	// Above the dock: what the Storyteller is asked, and any action there was no room for.
	let y = fullY + fullH;
	if (stH || aboveH) u.fill({ x: 0, y, w: u.cols, h: u.rows - y }, ' ', 3, 0);
	if (stbar) {
		stText.forEach((line, i) => u.text(1, y + i, line, 6, 0));
		y += stText.length;
		if (stBs.length) y += stampButtons(u, 0, y, u.cols, stBs);
	}
	if (above.length) stampButtons(u, 0, y, u.cols, above);
	// The dock's words: a passing notice, one who asks for you, trouble with the line, else the hour and the hearing.
	const asker = S.asks.find((id) => S.people.has(id));
	const near = hearList().filter((h) => h.loud > 0).sort((a, b) => b.loud - a.loud).slice(0, 3).map((h) => (h.q.st ? 'Storyteller' : h.q.name)).join(', ');
	const notice = toastMsg && toastMsg.until > now ? toastMsg.text
		: asker ? nameOf(asker) + ' asks for you'
		: S.status !== 'open' ? lineSaid() : '';
	dock(u, u.rows - DOCK_H, tools.voice, above.length ? [] : tools.context, notice ? [notice] : [when, hearing(t, p), near ? 'near: ' + near : S.voice || S.solo || S.words?.() ? '' : 'voice off'].filter(Boolean), notice ? 6 : 5);
	if (banner && banner.until > now) {
		const w = Math.min(u.cols - 2, Math.max(banner.title.length, banner.line.length) + 4);
		const lines = wrap(banner.line, w - 4);
		const bx = Math.floor((u.cols - w) / 2);
		// In the book's game the notice is a slip of parchment pinned over the town.
		const [ink, ground, rule] = onMap() ? [0, 4, 15] : [4, 0, 6];
		u.fill({ x: bx, y: mapY + 1, w, h: lines.length + 4 }, ' ', 5, ground);
		u.box({ x: bx, y: mapY + 1, w, h: lines.length + 4 }, rule, ground, '', rule, 'double');
		u.text(bx + Math.floor((w - banner.title.length) / 2), mapY + 2, banner.title, onMap() ? 9 : 8, ground);
		lines.forEach((l, i) => u.text(bx + 2, mapY + 4 + i, l, ink, ground));
	}
	return true;
}

// ---- the town under clean controls (hud.ts) --------------------------------------------------------

let facesAt = 0;
/** The faces this phone may show, as hud.ts draws them: by the same rules as the painted window (camWindow). */
function faceTiles(p: Person): Tile[] {
	const lettered = facesSeen(p), asker = S.asks.find((id) => S.people.has(id) && id !== S.me) ?? null;
	const tile = (q: Person): Tile | null => {
		const self = q.id === S.me, loud = self ? 1 : loudness(lvl(p), p, q, S.phase);
		const base = { id: q.id, name: self ? 'You' : q.st ? 'Storyteller' : q.name, who: whoOf(q), talking: talking(q) > 0.15, asking: q.id === asker, near: loud };
		const voiced = (r: ReturnType<typeof decodeRig>) => r && withVoice(r, talking(q));
		if (self) {
			if (!myCam.on) return { ...base, name: 'You (off)', kind: 'blank', rig: NEUTRAL };
			if (S.cams.look === 'video') return myCam.picture ? { ...base, kind: 'video', video: hatCam.media ? hatCam.canvas : myCam.picture, mirror: true } : { ...base, kind: 'blank', note: 'starting' };
			const rig = decodeRig(avatar.rig);
			if (S.cams.look === 'letters') {
				// (just what the others are sent: you see yourself as they do)
				const at = avatar.shape;
				return at ? { ...base, kind: 'letters', frame: at.f, at: at.at, rig: voiced(rig) } : { ...base, kind: 'blank', note: avatar.note.startsWith('loading') ? 'loading' : avatar.note === 'error' ? 'error' : 'no face' };
			}
			return rig ? { ...base, kind: 'face', rig: voiced(rig) } : { ...base, kind: 'blank', note: avatar.note.startsWith('loading') ? 'loading' : avatar.note === 'error' ? 'error' : 'no face' };
		}
		if (q.cam === 'video') { const v = videoLinks?.picture(q.id); return v ? { ...base, kind: 'video', video: v } : S.rigs.has(q.id) || q.id === asker ? { ...base, kind: 'blank', note: 'connecting' } : null; }
		const got = S.rigs.get(q.id), rig = voiced(got ? decodeRig(got.rig) : null), lf = q.cam === 'letters' ? lettered.get(q.id) : undefined;
		if (lf) return { ...base, kind: 'letters', frame: unpackShape(lf.f) ?? undefined, at: lf.at ?? undefined, rig };
		if (rig && got!.detail) return { ...base, kind: 'face', rig };
		return q.id === asker ? { ...base, near: 1, kind: 'letters', frame: still(q.seat).f, at: still(q.seat).at, rig: NEUTRAL } : null;
	};
	const shown = [...S.people.values()].map(tile).filter((x): x is Tile => !!x);
	// At the council everyone has a face: at rest, where no camera moves it.
	if (S.phase === 'circle') for (const r of ringNow()) if (!shown.some((x) => S.people.get(x.id)?.seat === r.seat && !S.people.get(x.id)?.st)) shown.push(restTile(r));
	return shown;
}
const ringNow = () => (S.ring.length ? S.ring : [...S.people.values()].filter((q) => !q.st).map((q) => ({ seat: q.seat, name: q.name, dead: !!q.dead })));
/** Someone at the council with no face of their own to show just now. */
function restTile(r: RingSeat): Tile {
	const q = [...S.people.values()].find((x) => !x.st && x.seat === r.seat), ink = q?.ink ?? r.seat;
	return { id: q?.id ?? 'seat' + r.seat, name: r.name, who: { look: q?.look ?? defaultLook(ink), colour: colourIn(q?.look, colourOf(ink)), dead: r.dead, plated: personInk(ink)[1] > 0, letter: (r.name[0] ?? '').toUpperCase() }, talking: !!q && talking(q) > 0.15, near: 1, kind: 'letters', frame: still(r.seat).f, at: still(r.seat).at, rig: NEUTRAL };
}
/** An outline at rest, for someone with no camera: one of a few, by their seat. */
const stills = new Map<number, ReturnType<typeof testShape>>();
const still = (k: number) => { if (!stills.has(k)) stills.set(k, testShape(k, 0)); return stills.get(k)!; };

/** Who has come to the hall, for the Storyteller who rang the bell. */
function seatedNow(t: Town): string {
	const all = [...S.people.values()].filter((q) => !q.st);
	return `${all.filter((q) => t.council && t.room[q.x + q.y * t.w] === t.council.room).length} of ${all.length} in the hall`;
}
/** How tall the dock is with only its keys on it, in pixels. */
const DOCK_PX = 82;
/** What the dock says of a line that is not up. */
const lineSaid = () => (S.status === 'error' ? (/\s/.test(S.statusDetail) ? S.statusDetail : 'No connection. Trying again.') : S.lined ? 'Lost the line. Finding it again...' : 'Joining the village...');
/** The village with its people and controls laid over it as real things, the town itself in letters beneath. */
function cleanVillage(g: Grid, t: Town, p: Person, now: number): boolean {
	const tools = toolButtons(), circle = S.phase === 'circle', c = S.clock?.get() ?? null, sec = c ? Math.ceil(c.left / 1000) : 0;
	const time = c ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : '';
	const asker = S.asks.find((id) => S.people.has(id));
	const near = hearList().filter((h) => h.loud > 0).sort((a, b) => b.loud - a.loud).slice(0, 3).map((h) => (h.q.st ? 'Storyteller' : h.q.name)).join(', ');
	const notice = toastMsg && toastMsg.until > now ? toastMsg.text : asker ? nameOf(asker) + ' asks for you' : S.status !== 'open' ? lineSaid() : '';
	const all = CAMS ? faceTiles(p) : [], ring = circle ? ringNow() : [], v = S.vote;
	const seats: Seat[] = ring.map((r) => {
		const q = [...S.people.values()].find((x) => !x.st && x.seat === r.seat), tile = all.find((x) => x.id === q?.id) ?? restTile(r);
		return { id: tile.id, seat: r.seat, name: r.name, dead: r.dead, nominee: v?.nominee === r.seat, up: !!v?.raised.includes(r.seat), counted: !!v?.counted.includes(r.seat), at: v?.at === r.seat, tile, worn: S.worn?.(r.seat) ?? null };
	});
	// You first, then the one who asks, then the nearest: at the council only those with no seat at the table.
	const rank = (x: Tile) => (x.id === S.me ? 9 : x.asking ? 8 : Math.round(x.near * 4));
	const tiles = all.filter((x) => !seats.some((s) => s.id === x.id)).filter((x) => x.id === S.me || x.near > 0).sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name)).slice(0, 24);
	if (myCam.on || tiles.some((x) => x.id !== S.me)) facesAtLast = now;
	if (now - facesAtLast > 1500 || (!myCam.on && circle)) { for (let i = tiles.length; i--;) if (tiles[i].id === S.me && !myCam.on) tiles.splice(i, 1); }
	const place = S.cams.place === 'top' || S.cams.place === 'bottom' ? S.cams.place : viewW() >= 700 && viewW() > viewH() ? 'side' : 'top';
	camSide = 0;
	camOverlay.show([]);
	const stbar = S.host ? S.stActions : null, named = v ? ring.find((r) => r.seat === v.nominee) : null, counting = v && v.at !== null ? ring.find((r) => r.seat === v.at) : null;
	const off = showHud({
		menuOn: S.sheet === 'menu' || S.stOpen || S.nested, camOn: S.sheet === 'cams', cameras: CAMS, key: tools.key, book: tools.book, go: p.st && S.host && !circle ? { on: S.sheet === 'goto', act: () => act('goto') } : null, menu: () => act('menu'), camera: () => act('cams'),
		voice: tools.voice, actions: tools.context, notice,
		when: PHASE_NAME[S.phase] + (time && !circle ? ' ' + time : ''),
		words: [circle ? '' : p.st && S.phase === 'dusk' && t.council ? seatedNow(t) : hearing(t, p), near && !circle ? 'near: ' + near : S.voice || S.solo || S.words?.() ? '' : 'voice off'].filter(Boolean),
		story: stbar ? { text: stbar.text, buttons: stbar.buttons.filter((b) => b.label !== 'Grimoire').map((b) => btn(b.label, b.act, { style: b.primary ? 'primary' : undefined })) } : null,
		note: banner && banner.until > now && !staging() ? { title: banner.title, line: banner.line, shut: () => { banner = null; S.dirty = true; } } : null,
		hint: hintNow(p, now), candle: S.phase === 'night' && !p.st ? { left: 1 - Math.min(1, (now - nightAt) / CANDLE_MS), touch: () => toast(now - nightAt > CANDLE_MS * 0.8 ? 'It is burning low.' : idleWords('Candle')!) } : null,
		// (at a small screen's council the seats have the room: your own face is not kept beside them)
		faces: CAMS && S.cams.open && !(circle && viewH() < 640) ? { place, folded: S.cams.folded, tiles, fold: () => { S.cams.folded = !S.cams.folded; S.dirty = true; redraw(); }, tap: (id) => { if (id === S.me) { S.sheet = 'cams'; S.stOpen = false; drawChrome(); return; } S.named = { id, until: performance.now() + 2500 }; setTimeout(redraw, 2550); S.dirty = true; } } : null,
		council: circle ? { hand: v && (v.voting || v.at !== null) ? { to: counting ? ring.indexOf(counting) : -1, key: handKey(v), ms: v.legMs ?? null, up: v.counted.map((s) => ring.findIndex((r) => r.seat === s)), need: v.need ?? Math.ceil(ring.filter((r) => !r.dead).length / 2), dyes: seats.map((q) => q.tile.who?.colour ?? '#c4964a') } : null, seats, me: p.st ? -1 : ring.findIndex((r) => r.seat === p.seat), name: counting?.name ?? named?.name ?? '', clock: counting ? '' : time, lines: counting ? [v!.raised.includes(counting.seat) ? 'Hand up' : 'Hand down', `for ${named?.name ?? ''}`] : named && S.caption.length > 1 ? S.caption.slice(1, 3) : S.caption.slice(0, 3), tap: S.seated } : null
	});
	chat.place(document.getElementById('town-ui')!, off.bottom + (document.querySelector<HTMLElement>('#town-ui .hint')?.offsetHeight ?? -10) + 10, off.right, S.phase === 'night' && !p.st, !!S.quiet?.());
	// Where the town's squares are on the screen.
	const box = theTerm()!.pre.getBoundingClientRect(), b = { left: box.left - slid.x, top: box.top - slid.y }, cw = box.width / g.cols, lh = box.height / g.rows;
	if (circle) {
		grounded();
		g.fill({ x: 0, y: 0, w: g.cols, h: g.rows }, ' ', 3, 0);
		stageNominee(named?.name ?? (v?.nominee === -1 ? 'The Storyteller' : undefined), v?.nominee ?? -1);
		if (table && !glazed('council')) councilTable(g, (table.x - b.left) / cw, (table.y - b.top) / lh, table.rx / cw, table.ry / lh, c && c.total > 0 ? 1 - c.left / c.total : 0);
		paintFolk([], [], { w: lh, d: lh });
		return true;
	}
	// A step taken since this drawing was asked for: the map is lettered for where you stand now, not for where you stood.
	Object.assign(cam, { x: p.x, y: p.y }); letteredAt = spotOf(p);
	const top = Math.max(0, Math.ceil((off.top - b.top) / lh)), bottom = Math.min(g.rows - 1, Math.floor((viewH() - off.bottom - b.top) / lh) - 1);
	folkAt = { people: [], x0: 0, y0: 0, side: Math.ceil(off.right / cw), spare: theTerm()!.spare, marks: [] };
	// The town is centred over the dock at its plainest, whatever else stands on it just now: what comes and goes
	// (a door's button, faces, a question) lies over the scene and never moves it.
	// (a hair off the half, where some screens fall exactly: there it went up a row and down again with the last digit of a measurement)
	const shift = Math.round(((viewH() - (taken.bottom ? 0 : DOCK_PX)) / 2 - b.top) / lh - g.rows / 2 - 0.004), mapH = g.rows + 2 * Math.abs(shift), mapY = shift < 0 ? 2 * shift : 0;
	const { people, x0, y0, marks } = (mapCells(g, mapY, mapH, p, lvl(p), now, { top: top - mapY, bottom: bottom - mapY }), folkAt);
	folkAt = null;
	const X = (x: number) => b.left + ((x - x0) * CW + CW / 2) * cw, Y = (y: number) => b.top + (y - y0 + mapY + 0.5) * lh, on = { x: p.x, y: p.y };
	const edge: Marker[] = marks.map((m) => ({ x: Math.min(viewW() - off.right - 26, Math.max(26, X(m.x + x0))), y: Math.max(off.top + 26, Math.min(viewH() - off.bottom - 26, b.top + (m.y + mapY + 0.5) * lh)), angle: m.angle, level: m.level, who: whoOf(m.q), name: m.q.name, mate: m.mate }));
	const paint = (at: number) => {
		paintedAt = at;
		const mine = shownAt.get(p.id) ?? p, px = devicePixelRatio || 1, whole = (v: number) => Math.round(v * px) / px;
		// The town goes the other way from you by as much of the square as you have still to walk.
		const dx = whole((on.x - mine.x) * CW * cw), dy = whole((on.y - mine.y) * lh);
		slideMap(dx, dy);
		const T = theTerm()!, k = Math.min(3, px), ox = Math.round((b.left + T.inset + dx) * k), oy = Math.round((b.top + dy) * k);
		striding = paintFolk(people.map((q): Walker => {
			const d = shownAt.get(q.id) ?? q, me = q.id === S.me;
			return {
				id: q.id, name: q.st ? 'Storyteller' : q.name, x: me ? X(on.x) : X(d.x) + dx, y: me ? Y(on.y) : Y(d.y) + dy, who: whoOf(q), me, talking: talking(q) > 0.15, mate: p.with === q.id, named: S.named?.id === q.id,
				near: me || !canSee(lvl(p), p, q) ? 0 : bannerStrength(Math.hypot(d.x - mine.x, d.y - mine.y)), glyph: tokenOf(q), cx: q.x, cy: q.y, sx: d.x, sy: d.y
			};
		}), edge, { w: cw * CW, d: lh }, at, undefined,
			S.sign && S.sign.until > at && (!S.sign.from || S.sign.from === p.x + ',' + p.y) || saying.size ? (c, k) => {
				if (S.sign && S.sign.until > at) paintSign(c, S.sign.text, (X(S.sign.x) + dx) * k, (Y(S.sign.y) + dy) * k, lh * k, k);
				for (const [id, said] of saying) {
					if (said.until < at) { saying.delete(id); continue; }
					const q = people.find((o) => o.id === id), d = q && (shownAt.get(id) ?? q);
					// (only what you are near enough to hear)
					if (q && d && (said.all || loudness(lvl(p), p, q, S.phase) > 0.05)) paintSaid(c, said.text, (X(d.x) + dx) * k, (Y(d.y) + dy) * k, lh * k, k, (said.until - at) / 400);
				}
			} : undefined,
			// What stands in the row before them hides their feet.
			(c, q) => {
				const row = Math.round(q.sy) + 1 - y0 + mapY;
				c.save(); c.translate(ox, oy);
				for (let i = Math.floor(q.sx - 0.45); i <= Math.ceil(q.sx + 0.45); i++) T.hide(c, (i - x0) * CW, row);
				c.restore();
			});
	};
	// (lettering takes a moment: everyone is put where they are by the end of it, not where they were at its start)
	const by = performance.now();
	if (!afoot) afoot = { paint }; else afoot.paint = paint;
	slide(by); paint(by);
	return true;
}

/** The council's table in letters: its rim, its boards, and twelve marks that go out as the time runs down. */
function councilTable(g: Grid, cx: number, cy: number, tx: number, ty: number, gone: number) {
	const inside = (x: number, y: number) => ((x + 0.5 - cx) / tx) ** 2 + ((y + 0.5 - cy) / ty) ** 2 <= 1;
	for (let y = Math.floor(cy - ty) - 1; y <= cy + ty + 1; y++) for (let x = Math.floor(cx - tx) - 1; x <= cx + tx + 1; x++) {
		if (!inside(x, y)) continue;
		if (!inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1)) {
			const a = Math.atan2((y + 0.5 - cy) / ty, (x + 0.5 - cx) / tx), s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
			g.set(x, y, s > 0.92 ? '=' : c > 0.85 ? '|' : (x > cx) === (y > cy) ? '\\' : '/', 6, shade(6, 0));
		} else g.set(x, y, hash2(x >> 2, y) % 5 || Math.abs(y - cy) < ty * 0.4 && Math.abs(x - cx) < tx * 0.6 ? ' ' : '-', shade(6, 1), shade(6, 0));
	}
	for (let k = 0; k < 12; k++) {
		const a = (k / 12) * 2 * Math.PI;
		g.set(Math.floor(cx + Math.sin(a) * tx * 0.86), Math.floor(cy - Math.cos(a) * ty * 0.84), k % 3 ? '\u2666' : 'o', k / 12 < gone ? shade(6, 1) : 6, shade(6, 0));
	}
}

/** A colour as grey of the same lightness, a touch cool. */
const grey = (c: Rgb): Rgb => { const y = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return [y * 0.97, y * 0.98, y * 1.04]; };
const visMemo: { key: string; town: Town | null; vis: Set<number>; all: Set<number> | null; soft: Map<number, number> } = { key: '', town: null, vis: new Set(), all: null, soft: new Map() };
/** What will be seen from the next square of the walk, worked out on the way to it. */
let ahead: { key: string; town: Town; vis: Set<number>; soft: Map<number, number> } | null = null;
const laying = { key: '', at: 0 };
/** Between steps, the floor of what will soon be in sight is worked, a few squares at a time, so that no step waits for it. */
function floorAhead(p: Person) {
	if (!Brush.look || !afoot) return;
	const t = lvl(p), W = 30, H = 36, x0 = Math.round(cam.x) - W / 2, y0 = Math.round(cam.y) - H / 2, key = `${t.name},${p.z ?? 0},${x0},${y0}`;
	if (laying.key !== key) { laying.key = key; laying.at = 0; }
	for (let done = 0; laying.at < W * H && done < 4; laying.at++) {
		const x = x0 + laying.at % W, y = y0 + Math.floor(laying.at / W), c = at(t, x, y);
		if (c && layAhead(c.mat, x, y)) done++;
	}
}
function lookAhead(p: Person, now: number) {
	const q = S.route[0] as (P & { z?: number }) | undefined, t = lvl(p);
	if (p.st || !q || q.z !== undefined && q.z !== (p.z ?? 0) || now - steppedAt < 35) return;
	const key = `${p.st}|${q.x},${q.y}|${[...t.locked].join(',')}`;
	if (ahead?.key === key && ahead.town === t) return;
	const vis = visibleCells(t, q, 'day');
	ahead = { key, town: t, vis, soft: softEdge(t, vis) };
}
/** How far sight fades past its edge: the cells one, two and three steps beyond what is seen, and how much shows. */
const SOFT = [0.55, 0.3, 0.12];
/** The cells just beyond what is seen, and how much of each still shows (sight fades out rather than stopping). */
function softEdge(t: Town, vis: Set<number>): Map<number, number> {
	const soft = new Map<number, number>();
	// Only from open ground in sight: never from the face of a wall or a door, which would show what lies
	// behind them (18 Nov: the cells either side of a dorter cell showed through its walls).
	const stops = (j: number) => t.cells[j].tile === 'wall' || t.cells[j].things.includes('door') || t.locked.has(j);
	let ring = [...vis].filter((i) => !stops(i));
	for (const k of SOFT) {
		const next: number[] = [];
		for (const i of ring) {
			const x = i % t.w, y = (i - x) / t.w;
			for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
				const nx = x + dx, ny = y + dy, j = nx + ny * t.w;
				if (nx < 0 || ny < 0 || nx >= t.w || ny >= t.h || vis.has(j) || soft.has(j)) continue;
				soft.set(j, k);
				// A wall or a door shows faintly, but sight does not fade on through it (into a room you cannot see).
				if (!stops(j)) next.push(j);
			}
		}
		ring = next;
	}
	return soft;
}
/** Each level's cell looks, kept until a door changes (running water is looked at afresh). */
const lookMemos = new WeakMap<Town, { locks: string; looks: (ReturnType<typeof lookAt> | undefined)[] }>();
function looksFor(t: Town, locks: string) {
	let m = lookMemos.get(t);
	if (!m || m.locks !== locks) { m = { locks, looks: new Array(t.w * t.h) }; lookMemos.set(t, m); }
	return m.looks;
}

/** Tap to walk: the cell under a tap in the map. */
let view = { x0: 0, y0: 0 };

/** Who stands at a screen cell of the map, as last drawn (on my level), if anyone. */
function personAtScreen(sx: number, sy: number): Person | null {
	const p = me();
	if (!p || !S.town) return null;
	const x = view.x0 + Math.floor(sx / CW), y = view.y0 + sy;
	let head: Person | null = null;
	for (const q of S.people.values()) {
		const d = shownAt.get(q.id) ?? q;
		if ((q.z ?? 0) !== (p.z ?? 0) || Math.round(d.x) !== x) continue;
		if (Math.round(d.y) === y) return q;
		// (they are taller than their square: this is their head, unless someone stands here)
		if (afoot && Math.round(d.y) === y + 1) head = q;
	}
	return head;
}
setHover((c) => {
	const q = c && shown ? personAtScreen(c.x, c.y) : null;
	const id = q?.id ?? null;
	const p = me(), t = p && S.town ? lvl(p) : null, x = c ? view.x0 + Math.floor(c.x / CW) : 0, y = c ? view.y0 + c.y : 0, i = t ? x + y * t.w : -1;
	const sign = c && shown && t && !q && S.phase !== 'circle' && (p!.st || visMemo.vis.has(i)) ? signOf(at(t, x, y)) : null;
	if (sign && !(S.sign?.x === x && S.sign.y === y)) { S.sign = { x, y, text: sign, until: Infinity, from: p!.x + ',' + p!.y }; S.dirty = true; }
	else if (!sign && S.sign?.until === Infinity) { S.sign = null; S.dirty = true; }
	if ((S.named?.id ?? null) === id) return;
	S.named = id ? { id, until: Infinity } : null;
	S.dirty = true;
});

/** A faint name over anyone near you, fading with distance (the tapped or hovered one gets the full banner). */
function closeNames(g: Grid, mapY: number, mapH: number, x0: number, y0: number, people: Person[], p: Person) {
	for (const q of people) {
		if (q.id === S.me || S.named?.id === q.id || (q.z ?? 0) !== (p.z ?? 0) || !canSee(lvl(p), p, q)) continue;
		const d = shownAt.get(q.id) ?? q;
		const step = bannerStep(bannerStrength(Math.hypot(d.x - p.x, d.y - p.y)));
		if (step < 0) continue;
		const sy = Math.round(d.y) - y0;
		const row = sy > 0 ? sy - 1 : sy + 1;
		if (row < 0 || row >= mapH) continue;
		const text = q.st ? 'Storyteller' : q.name + (q.dead ? ' \u2020' : '');
		const [fg, bg] = markOf(q);
		// Their colour on a plate of its darkest shade, so the map does not show through the name.
		const ink = shade(bg || fg, step + 2), plate = shade(bg || fg, 0);
		const sx = (Math.round(d.x) - x0) * CW;
		const bx = Math.max(0, Math.min(g.cols - text.length, sx + 1 - Math.floor(text.length / 2)));
		g.text(bx, mapY + row, text, ink, plate);
	}
}

/** The banner over a person's letter: their whole name, on a plate of their colour. */
function nameBanner(g: Grid, mapY: number, mapH: number, x0: number, y0: number) {
	const n = S.named;
	if (!n || n.until < performance.now()) { S.named = null; return; }
	const q = S.people.get(n.id);
	if (!q) return;
	const d = shownAt.get(q.id) ?? q;
	const sx = (Math.round(d.x) - x0) * CW, sy = Math.round(d.y) - y0;
	if (sy < 0 || sy >= mapH) return;
	const text = ' ' + (q.st ? 'Storyteller' : q.name) + (q.dead ? ' (dead)' : '') + ' ';
	const [fg, bg] = markOf(q);
	const ink = bg || fg;
	const bx = Math.max(0, Math.min(g.cols - text.length, sx + 1 - Math.floor(text.length / 2)));
	const by = mapY + (sy > 1 ? sy - 2 : sy + 2);
	g.text(bx, by, text, ink === 0 || ink === 1 ? 4 : 0, ink);
	g.set(bx + Math.floor(text.length / 2), by + (sy > 1 ? 1 : -1), sy > 1 ? 'v' : '^', ink, 0);
}

/**
 * A town cell is two columns wide, so it is square on screen and square buildings look
 * square: the glyph, then a second column that carries a wall's line on, or a little texture.
 */
const CW = 2;
/** The second column of a cell. */
function filler(ch: string, wall: { mask: number; style: string } | undefined, x: number, y: number): string {
	if (wall) return wall.mask & 2 ? (wall.style === 'double' ? '═' : '─') : ' ';
	if (ch === '~' || ch === '▒' || ch === '=' || ch === '-') return ch;
	return ch !== ' ' && (hash2(x * 3 + 1, y) & 3) === 0 ? ch : ' ';
}

/** Where a town's turning lamp stands, on whatever level it is (null if it has none). */
const beacons = new WeakMap<Town, { x: number; y: number } | null>();
function beaconOf(t: Town): { x: number; y: number } | null {
	if (beacons.has(t)) return beacons.get(t)!;
	let found: { x: number; y: number } | null = null;
	for (const l of t.levels.length ? t.levels : [t]) {
		const i = l.cells.findIndex((c) => c.things.includes('beacon'));
		if (i >= 0) { found = { x: i % l.w, y: Math.floor(i / l.w) }; break; }
	}
	beacons.set(t, found);
	return found;
}

/** Far faces use a few letters from other alphabets; a phone whose font lacks any gets the ASCII face. */
let farChecked = false;
function checkFarFont() { if (!farChecked) { farChecked = true; setFarAscii(!FAR_GLYPHS.every(canDraw)); } }

/** The window's tile: larger once anyone in it is seen in letters, whose figure needs the room. */
function camTile(): { tw: number; th: number } {
	const letters = (myCam.on && S.cams.look === 'letters') || [...S.people.values()].some((q) => q.id !== S.me && q.cam === 'letters');
	return letters ? LETTERS_TILE : AVATAR_TILE;
}
/** How many tiles the camera window will show: you, those whose faces this phone has (or whom you can hear), an asker. */
function camTileCount(p: Person): number {
	const faces = facesSeen(p);
	let n = 1;
	for (const q of S.people.values()) if (q.id !== S.me && (S.rigs.has(q.id) || faces.has(q.id))) n++;
	if (S.asks.some((id) => S.people.has(id) && id !== S.me && !S.rigs.has(id) && !faces.has(id))) n++;
	return n;
}
/** Nothing to show in the camera's place: your own is off and nobody else's is near. It is put away until there is. */
const facesIdle = (p: Person) => !myCam.on && camTileCount(p) <= 1;
/** When someone else last had a face to show: the row of faces waits a moment before it goes, so it does not blink as you pass people. */
let facesAtLast = -1e9;
/** The letters pictures this phone may show, and where each one's drawn face goes (the host works its own out). */
function facesSeen(p: Person): Map<string, { f: string; at: FaceAt | null }> {
	if (S.host) return new Map(facesFor(p).map(([id, fr, at]) => [id, { f: fr, at }]));
	return new Map([...S.faces].map(([id, fr]) => [id, { f: fr, at: S.faceAt.get(id) ?? null }]));
}

/** Who is speaking now, held a moment after they stop so the top of the camera list does not flicker. */
let lead: { id: string; until: number } | null = null;
function speaker(ids: string[], now: number): string | null {
	let best: string | null = null, loud = 0.15;
	for (const id of ids) { const q = S.people.get(id); const l = q ? talking(q) : 0; if (l > loud) { loud = l; best = id; } }
	if (best) lead = { id: best, until: now + 1500 };
	else if (lead && (lead.until < now || !ids.includes(lead.id))) lead = null;
	return lead?.id ?? null;
}

/** Columns the camera window's side column takes at the right (the map and the council leave them). */
let camSide = 0;
/** Where the camera window was put last frame. */
let camPlace: Corner = 'top';

/**
 * Draw the town's map in rows mapY.. of `g`. `seen` is the band of those rows (from the map's first) not
 * covered by bars: on a phone held upright the map runs under the bars, and the markers must stay out from under them.
 */
/** What stands up from a square when the town is seen aslant (relief.ts), by the topmost thing on it. */
const STANDS: Record<string, Stands> = {
	table: 'table', chest: 'chest', bed: 'bed', coffin: 'coffin', pew: 'pew', altar: 'altar', barrel: 'barrel', anvil: 'anvil', well: 'well', 'hay bale': 'hay', cart: 'cart', lifeboat: 'low', rail: 'low', bookshelf: 'shelf', oven: 'oven', loom: 'high', piano: 'high',
	oak: 'tree', 'bare tree': 'tree', torch: 'torch', brazier: 'fire', 'gas lamp': 'post', statue: 'statue', sign: 'post', beacon: 'post', chair: 'stool', candle: 'candle', fern: 'small', lamp: 'small', wheel: 'small'
};
const OPEN = new Set(['grass', 'turf', 'soil', 'pasture', 'moss', 'snow', 'mud', 'dirt', 'meadow', 'heath']);
export function upOf(c: Town['cells'][number], look: ReturnType<typeof lookAt>): Stands | null {
	if (c.tile === 'wall') return look.glass ? 'glass' : c.mat === 'leaves' || c.mat === 'pine' ? 'tree' : c.mat === 'paling' ? 'fence' : look.wall ? (look.wall.style === 'double' ? 'stone' : 'timber') : 'rough';
	// (an open door is an arch in a gap of the wall; barred, it fills it)
	if (c.things.includes('door')) return look.wall ? 'door' : 'arch';
	// (a stone set up on turf or bare earth is a grave's)
	for (let i = c.things.length - 1; i >= 0; i--) { const u = STANDS[c.things[i]]; if (u) return u === 'statue' && OPEN.has(c.mat) ? 'grave' : u; }
	return null;
}
const thicks = new WeakMap<Town, Uint8Array>();
/** Which squares lie in the thick of built walls: wall on every side. */
function thickOf(t: Town): Uint8Array {
	let m = thicks.get(t); if (m) return m;
	const built = (x: number, y: number) => { const c = at(t, x, y); return !!c && c.tile === 'wall' && !['leaves', 'pine', 'paling', 'granite', 'reeds'].includes(c.mat); };
	m = new Uint8Array(t.w * t.h);
	for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (built(x, y) && built(x - 1, y) && built(x + 1, y) && built(x, y - 1) && built(x, y + 1)) m[x + y * t.w] = 1;
	thicks.set(t, m); return m;
}
function mapCells(g: Grid, mapY: number, mapH: number, p: Person, t: Town, now: number, seen: { top: number; bottom: number } = { top: 0, bottom: mapH - 1 }) {
	const cols = g.cols - camSide;
	const x0 = Math.round(cam.x) - Math.floor(cols / CW / 2), y0 = Math.round(cam.y) - Math.floor(mapH / 2);
	view = { x0, y0: y0 - mapY };
	/** The screen column of a town column. */
	const scr = (cx: number) => (cx - x0) * CW;
	g.hit({ x: 0, y: mapY, w: cols, h: mapH }, (sx, sy) => {
		audio();
		const cell = { x: x0 + Math.floor(sx / CW), y: y0 + (sy - mapY) };
		// Tapping someone shows their whole name over them, in their colour.
		const who = personAtScreen(sx, sy);
		if (who && who.id !== S.me) { S.named = { id: who.id, until: performance.now() + 2500 }; setTimeout(redraw, 2550); S.dirty = true; if (!who.st) S.greet?.(who.seat); return; }
		// Tapping the stair you stand on takes it.
		if (cell.x === p.x && cell.y === p.y && stairGoes(at(t, p.x, p.y))) { stairFrom.delete(p.id); climb(p); sendPos(p); S.dirty = true; return; }
		const i = cell.x + cell.y * t.w;
		if (t.locked.has(i) && mayWorkDoor(t, p, i)) { workDoor(i); return; }
		// Tapping a thing says what it is; by night at home it answers besides.
		const sign = (p.st || visMemo.vis.has(i)) ? signOf(at(t, cell.x, cell.y)) : null;
		if (sign) { S.sign = { x: cell.x, y: cell.y, text: sign, until: performance.now() + 1800 }; setTimeout(redraw, 1850); }
		if (sign && S.phase === 'night' && !p.st) { const said = idleWords(sign); if (said) toast(said); }
		walkTo(cell);
		S.dirty = true;
	});
	const mine = p.st ? [] : roomsAt(t, p);
	const inside = mine.length > 0 && !mine.includes(t.outdoors);
	const here = at(t, p.x, p.y);
	const inCave = !p.st && !inside && here?.tile !== 'wall' && here?.mat === 'granite';
	// What you can see changes only when you move or a door does: keep it till then.
	const lockKey = [...t.locked].join(',');
	const visKey = `${p.st}|${p.x},${p.y}|${lockKey}`;
	if (visMemo.key !== visKey || visMemo.town !== t) {
		const known = !p.st && ahead?.key === visKey && ahead.town === t ? ahead : null;
		visMemo.vis = p.st ? (visMemo.town === t && visMemo.all ? visMemo.all : new Set(t.cells.map((_, i) => i))) : known?.vis ?? visibleCells(t, p, 'day');
		if (p.st) visMemo.all = visMemo.vis;
		for (const i of visMemo.vis) S.seen![i] = 1;
		visMemo.soft = p.st ? new Map() : known?.soft ?? softEdge(t, visMemo.vis);
		Object.assign(visMemo, { key: visKey, town: t });
	}
	const vis = visMemo.vis;
	const memo = looksFor(t, lockKey);
	const below = t.z > 0 ? t.levels[t.z - 1] : null;
	const memoBelow = below ? looksFor(below, '') : null;
	// The mist rolls slowly: move it on in steps, so a still screen stays still.
	const fogMs = Math.floor(now / 250) * 250;
	const sk = sky(t), w = weatherOf(t.name);
	const mist = w.fogTint ?? MIST;
	// The eye: indoors (or in a cave) it opens up over a moment, and the daylight through the door blazes.
	const gr = gradeNow(S.phase, w, inside || inCave, now);
	const inks = inksFor(t, S.phase, w);
	const ink = (c: Rgb) => inks.of(c);
	// Lightning lights the whole sky white for a moment.
	const fl = w.storm ? flash(now) : 0;
	const flashSun: Rgb = [gr.sun[0] + 2.2 * fl, gr.sun[1] + 2.3 * fl, gr.sun[2] + 2.7 * fl];
	const clouds = S.phase === 'night' ? 0 : w.clouds * (S.phase === 'day' ? 0.42 : 0.25);
	const lamp = w.beam ? beaconOf(t) : null;
	const BEAM = kelvin(3400, 0.5);
	const seatSet = new Set((gathering(t)?.seats ?? []).map((q) => q.x + q.y * t.w));
	const mySeat = !p.st && S.phase === 'dusk' ? seatCell(t, p.seat) : null;
	const litMap = new Map<number, Rgb>();
	const ground = new Map<number, number>();
	/** The light on (x, y) now: clouds' shadows and lightning on the sky's part, the beam over the open ground. */
	const lightHere = (x: number, y: number, i: number): Rgb => {
		const sun = clouds ? mul(flashSun, [1, 1, 1].map(() => 1 - clouds * cloudShade(x, y, now)) as Rgb) : flashSun;
		const l = lightAt(t, sk, dyn!, gr, x, y, sun);
		if (lamp && t.room[i] === t.outdoors) { const b = beamAt(lamp, x, y, now) * 1.6; if (b) { l[0] += BEAM[0] * b; l[1] += BEAM[1] * b; l[2] += BEAM[2] * b; } }
		return l;
	};
	// The edges of the screen fall a little into shadow, so the eye goes to the middle.
	// (on a map that is slid it is laid over the screen, not lettered in: the squares keep their colours as they pass under it)
	const veiled = !!folkAt;
	const vig = (sx: number, sy: number) => { if (veiled) return 1; const dx = sx / Math.max(1, cols) - 0.5, dy = sy / Math.max(1, mapH) - 0.5; return 1 - 0.32 * Math.min(1, Math.max(0, (Math.hypot(dx * 1.1, dy * 1.25) - 0.32) / 0.42)) ** 1.6; };
	for (let sy = 0; sy < mapH; sy++) {
		for (let cx = 0; cx * CW < cols; cx++) {
			const x = x0 + cx, y = y0 + sy, sx = cx * CW;
			if (x < 0 || y < 0 || x >= t.w || y >= t.h) continue;
			const i = x + y * t.w;
			// (the thick of a wall is never seen into: it is there if what is round it has been seen, and no light plays on it)
			const thick = veiled && thickOf(t)[i] === 1, shown = !thick && vis.has(i);
			// Just past the edge of sight: a little of the lit cell still shows, fading over a few steps.
			const edge = shown ? 1 : thick ? 0 : visMemo.soft.get(i) ?? 0;
			if (!shown && !S.seen![i] && !edge && !(thick && (S.seen![i - 1] || S.seen![i + 1] || S.seen![i - t.w] || S.seen![i + t.w]))) continue;
			const r = t.room[i];
			const indoors = r >= 0 ? r !== t.outdoors : inside && touchesRoom(t, x, y, mine);
			// Indoors, the rest of the town is not hidden (18 Nov): it shows as remembered, grey and still, so
			// you can find your way to the next room; nothing in it moves or changes there.
			const rock = t.cells[i].mat === 'granite';
			if (inCave && !shown && !rock) continue;
			// A cell's look is fixed but for running water; the rest is kept until a door changes.
			// Open air above the ground: the level below shows through, dim and far.
			if (below && memoBelow && isAir(t.cells[i])) {
				const lb = memoBelow[i] ?? (memoBelow[i] = lookAt(below, x, y, 0));
				const ch = lb.wall ? (lb.wall.style === 'double' ? WALL_DOUBLE : WALL_SINGLE)[lb.wall.mask] : fold(lb.ch);
				const dim = ink(mul(memoryOf(lb.fg, gr), [0.7, 0.7, 0.78]));
				if (lb.wall) { g.set(sx, mapY + sy, ch, dim, 0); g.set(sx + 1, mapY + sy, filler(ch, lb.wall, x, y), dim, 0); }
				else g.setWide(sx, mapY + sy, ch === ' ' ? '.' : ch, dim, 0);
				continue;
			}
			let look = memo[i];
			if (!look) {
				// Out of sight, running water is remembered still (looked at as at time 0).
				look = lookAt(t, x, y, shown || edge ? now : 0);
				if (t.cells[i].mat !== 'water' && !t.cells[i].things.includes('waterfall')) memo[i] = look;
			}
			// Out of sight, a door is only a door: whether it is locked now is not known from afar.
			if (!shown && t.locked.has(i)) look = { ...look, ch: '∩', wall: undefined, glass: false };
			let fg: Rgb, bg: Rgb;
			const f = Math.min(1, indoors ? 0.2 * (1 - edge)
				: inCave && rock ? fogAt(t, x, y, cam, S.phase, fogMs) * 0.25 * (0.6 + 0.4 * edge) + 0.35 * (1 - edge)
				: fogAt(t, x, y, cam, S.phase, fogMs) * w.fog * (p.st ? 0.6 : 1) * (0.6 + 0.4 * edge) + 0.35 * (1 - edge) + (inCave ? 0.25 : 0));
			const v = vig(sx, sy);
			if (shown || edge) {
				// The mist is lit by the same light as the ground it hangs over: it glows round a lamp.
				const l0 = lightHere(x, y, i);
				const l: Rgb = [l0[0] * v, l0[1] * v, l0[2] * v];
				if (shown) litMap.set(i, l);
				const lf = indoors ? 0 : f;
				fg = look.emissive ? look.fg : litInFog(look.fg, mist, Math.min(1, lf * 1.05), l, gr);
				// The ground takes only a veil of it (a full one turned the far cells into grey squares).
				bg = litInFog(look.bg, mist, lf * 0.06, l, gr);
			} else [fg, bg] = [[0, 0, 0], [0, 0, 0]];
			if (!shown) {
				// Seen before: as it is remembered, faded and cooled; the mist over it too. A locked door stays plain.
				// The remembered ground lies low and dark, so the glyphs sketch the place and what is in sight stands out.
				// In grey (18 Nov): memory keeps the shape of a place, not its colours, so nothing there looks live.
				let mf = grey(mul(memoryOf(look.fg, gr), [0.86, 0.86, 0.88])), mb = grey(mul(memoryOf(look.bg, gr), thick ? [0.95, 0.95, 1] : [0.38, 0.38, 0.41]));
				// The mist over it, but still: the rolling mist moves only over what is in sight.
				if (f > 0.01 && edge) { const m = grey(memoryOf(mist, gr)); mf = lerp(mf, m, Math.min(1, f * 0.5)); }
				const k = 0.75 + 0.25 * v;
				[mf, mb] = [mul(mf, [k, k, k]), mul(mb, [k, k, k])];
				[fg, bg] = edge ? [lerp(mf, fg, edge), lerp(mb, bg, edge)] : [mf, mb];
			}
			let ch = fold(look.ch), falls = false;
			if (look.wall) {
				const m = look.wall.mask;
				ch = (look.wall.style === 'double' ? WALL_DOUBLE : WALL_SINGLE)[m];
			} else if (look.glass) ch = '▒';
			else if (look.icon === 'bell') ch = '♪';
			else if (look.icon === 'clock') ch = '☼';
			else if (ch === ' ' && luma(bg) > 14) { ch = '.'; fg = lerp(bg, [255, 255, 255], 0.28); }
			// Open ground thins out as the light goes: full texture where lit, a dot in the dusk, bare in the dark.
			const bare = !look.wall && !look.glass && !look.icon && t.cells[i].tile !== 'wall' && !t.cells[i].things.length;
			if (bare) {
				const lf = luma(fg);
				if (lf < 16) ch = ' ';
				else if (lf < 34 && ch !== '~') ch = hash2(x, y) & 1 ? '.' : ' ';
			}
			if (shown && !indoors && !look.wall && (w.rain || w.snow)) {
				const f2 = fall(w, x, y, now);
				// A drop or a flake catches whatever light there is, a little more than the ground does.
				if (f2 && !t.cells[i].things.length) { falls = true; ch = f2.ch; fg = lit(f2.c, litMap.get(i)!.map((v, k) => v * 1.2 + gr.fill[k] * 2) as Rgb, gr); }
			}
			if (shown && w.graze && t.cells[i].mat === 'pasture' && !t.cells[i].things.length) {
				const b = grazer(x, y, now);
				if (b) { ch = b.ch; fg = lit(b.c, litMap.get(i)!, gr); }
			}
			const cell = t.cells[i];
			if (shown && !cell.things.length && cell.tile !== 'wall') {
				// Water, ice and snow glint: the sun by day, a lamp or the moon by night; the brighter the light, the more often.
				if (cell.mat === 'water' || cell.mat === 'ice' || cell.mat === 'snow') {
					const l = litMap.get(i)!, e = luma(l) * gr.exposure;
					const h = hash2(x + Math.floor(now / 260) * 31, y);
					if ((h & 1023) < Math.min(40, e * (cell.mat === 'water' ? 26 : 12))) { ch = cell.mat === 'water' ? '*' : '.'; fg = lit([255, 252, 240], l.map((v) => v * 1.6) as Rgb, gr); }
				}
				// Fireflies over the grass at dusk and by night: they make their own light.
				else if (w.fireflies && S.phase !== 'day' && !indoors && (cell.mat === 'grass' || cell.mat === 'pasture' || cell.mat === 'reeds' || cell.mat === 'leaves')) {
					const ff = firefly(x, y, now);
					if (ff) { ch = '.'; fg = ff; }
				}
			}
			const fgi = ink(fg);
			// The ground keeps its own colour, so a lit square glows and the dark falls away.
			// At dusk the seats are picked out in gold.
			const bgi = mySeat && mySeat.x === x && mySeat.y === y ? 8 : S.phase === 'dusk' && seatSet.has(i) ? shade(6, 1) : luma(bg) > 3 ? ink(bg) : 0;
			ground.set(i, bgi);
			// A wall's line runs on through both columns; anything else sits in the middle of its square.
			if (look.wall || look.glass) { g.set(sx, mapY + sy, ch, fgi, bgi); g.set(sx + 1, mapY + sy, look.glass ? '▒' : filler(ch, look.wall, x, y), fgi, bgi); }
			else g.setWide(sx, mapY + sy, ch, fgi, bgi);
			// (a flame as small as a candle's is seen only from where it is in sight, by the Storyteller too, who sees all the rest)
			let up = veiled ? upOf(cell, look) : null;
			if (up === 'candle' && !(p.st ? canSee(t, p, { x, y }) : shown)) up = 'wick';
			if (up) g.lift(sx, mapY + sy, up);
			if (veiled && Brush.look) {
				const M = MATS[cell.mat] ?? MATS.soil, l = litMap.get(i) ?? (edge ? lightHere(x, y, i) : null), c = g.get(sx, mapY + sy), seenNow = shown || edge > 0.4;
				const m = l && seenNow ? lit([110, 110, 110], l, gr).map((v) => v / 110) as Rgb : [1, 1, 1] as Rgb, dusky = (q: Rgb): Rgb => lerp(q, mul(grey(q), [0.86, 0.98, 1.22]), gr.night * 0.72), old = (q: Rgb) => mul(grey(memoryOf(q, gr)), [0.62, 0.62, 0.68]);
				if (c) c.floor = { mat: cell.mat, deep: seenNow ? dusky(M.bg) : old(M.bg), pale: seenNow ? dusky(M.fg) : old(M.fg), light: m, wx: x, wy: y, open: r === t.outdoors, seen: seenNow, bare: bare && !cell.tile.startsWith('stair') && bgi !== 8 && !falls };
			}
		}
	}
	if (Brush.look) { Brush.look.halo = S.phase === 'day' ? 0 : S.phase === 'night' ? 0.5 : 0.38; Brush.look.lamps = fires(t).filter((q) => vis.has(q.x + q.y * t.w)).map((q) => ({ x: q.x, y: q.y, c: [255, 170, 84] as Rgb, r: q.big ? 3.4 : 2.6 })); }
	// Sparks rise from the fires after the day, over open ground in sight.
	if (S.phase !== 'day') for (const s of sparks(firesOf(t), now)) {
		const cx = s.x - x0, sy = s.y - y0;
		if (cx < 0 || sy < 0 || sy >= mapH || cx * CW >= cols) continue;
		const i = s.x + s.y * t.w, c = at(t, s.x, s.y);
		if (!c || !vis.has(i) || c.tile === 'wall' || c.things.length) continue;
		g.setWide(cx * CW, mapY + sy, s.ch, ink(s.c), ground.get(i) ?? 0);
	}
	for (const l of t.labels) {
		const i = l.x + l.y * t.w;
		if (!S.seen![i] && !p.st) continue;
		if (inCave && !vis.has(i)) continue;
		const sx = scr(l.x), sy = l.y - y0 - 1;
		if (sy < 0 || sy >= mapH) continue;
		// The name whole, in faded ink on the ground beneath it (cells are two columns, so it seldom covers much).
		for (let k = 0; k < l.text.length; k++) {
			if (veiled) g.letter(sx + k, mapY + sy, l.text[k]);
			else if (g.get(sx + k, mapY + sy)) g.set(sx + k, mapY + sy, l.text[k], 4);
		}
	}
	const people = [...S.people.values()].filter((q) => {
		if (q.id === S.me) return true;
		if ((q.z ?? 0) !== (p.z ?? 0)) return false;
		if (!perceives(lvl(p), p, q, S.phase)) return false;
		const l = litMap.get(q.x + q.y * t.w);
		return !!l && (luma(l) * gr.exposure > 0.02 || Math.hypot(q.x - p.x, q.y - p.y) < 2);
	});
	if (folkAt) { folkAt.people = people; folkAt.x0 = x0; folkAt.y0 = y0; }
	else for (const q of people) {
		const d = shownAt.get(q.id) ?? q;
		const sx = scr(Math.round(d.x)), sy = Math.round(d.y) - y0;
		if (sy < 0 || sy >= mapH) continue;
		const [fg, bg] = markOf(q);
		const mineQ = q.id === S.me;
		const talk = talking(q) > 0.15;
		// Always a bright figure on a dark plate of its own hue; you on a stronger plate; someone talking in gold.
		const hue = q.dead ? 3 : talk ? 6 : bg || fg;
		// (the figure fills the square, both its columns)
		const figure = figureOf(q, q.ink);
		g.setWide(sx, mapY + sy, filling(canDraw(figure) ? figure : PLAIN_FIGURE), talk ? 5 : hue, shade(hue, mineQ || talk ? 1 : 0));
	}
	if (!folkAt) closeNames(g, mapY, mapH, x0, y0, people, p);
	if (S.game && (S.phase === 'dusk' || S.phase === 'circle') && gathering(t)) {
		for (const r of S.ring) {
			if ([...S.people.values()].some((q) => !q.st && q.seat === r.seat)) continue;
			const cell = seatCell(t, r.seat);
			if (!cell) continue;
			const [rf, rb] = personInk(r.seat);
			g.setWide(scr(cell.x), mapY + cell.y - y0, r.name[0]?.toUpperCase() ?? '?', r.dead ? 3 : rf || 4, r.dead ? shade(3, 0) : letterPlate(rf, rb));
			g.bold(scr(cell.x), mapY + cell.y - y0);
		}
	}
	// Everyone off the screen (or on another floor) is marked at its edge, an arrow and their letter
	// pointing the way, so nobody is ever hard to find. Not at night: then the town is shut indoors.
	if (S.phase !== 'night') {
		// The visible map: whole squares across, the rows between the bars.
		const spare = folkAt?.spare ?? 0, vw = Math.floor((cols - (folkAt?.side ?? 0)) / CW) - spare, top = Math.max(0, seen.top), bottom = Math.min(mapH - 1, seen.bottom);
		// From where you stand (the camera's middle square) toward them, out to the edge of what shows.
		const mx = Math.floor((vw + spare) / 2), my = Math.floor(mapH / 2);
		for (const q of S.people.values()) {
			if (q.id === S.me || (q.st && !p.st && S.phase !== 'day')) continue;
			// The one you are meeting is marked in gold, so the two of you find each other.
			const mate = p.with === q.id;
			const d = shownAt.get(q.id) ?? q;
			const cx = Math.round(d.x) - x0, cy = Math.round(d.y) - y0;
			const dz = (q.z ?? 0) - (p.z ?? 0);
			const onScreen = cx >= spare && cx < vw && cy >= top && cy <= bottom;
			if (onScreen && !dz) continue;
			const dx = cx - mx, dy = cy - my;
			// How far along the way the edge is: the nearer of the side and the top or bottom it heads for.
			const kx = dx > 0 ? (vw - 1 - mx) / dx : dx < 0 ? (spare - mx) / dx : Infinity;
			const ky = dy > 0 ? (bottom - my) / dy : dy < 0 ? (top - my) / dy : Infinity;
			const k = onScreen ? 1 : Math.min(kx, ky);
			const ex = Math.max(spare, Math.min(vw - 1, Math.round(mx + dx * k))), ey = Math.max(top, Math.min(bottom, Math.round(my + dy * k)));
			const arrow = dz && onScreen ? (dz > 0 ? '^' : 'v') : Math.abs(dx) > Math.abs(dy) * 2 ? (dx > 0 ? '>' : '<') : dy > 0 ? 'v' : '^';
			if (folkAt) { folkAt.marks.push({ q, x: ex, y: ey, angle: Math.atan2(dy, dx), level: onScreen ? dz : 0, mate }); continue; }
			const [fg, bg] = markOf(q);
			const ink = mate ? 6 : bg || fg;
			// A marker fills one square: on the left side the arrow leads (<A), elsewhere it follows (A>, Av, A^).
			// (on the right side, flush with the last column, even when the screen ends in half a square)
			const sx = ex === vw - 1 ? cols - CW : ex * CW, lead = arrow === '<';
			g.set(lead ? sx + 1 : sx, mapY + ey, glyphOf(q), bg && !mate ? fg : 0, ink);
			g.bold(lead ? sx + 1 : sx, mapY + ey);
			g.set(lead ? sx : sx + 1, mapY + ey, arrow, ink, 0);
		}
		// On the screen and on your floor: a gold ring round the one you are meeting.
		const mate = p.with ? S.people.get(p.with) : null;
		if (!folkAt && mate && (mate.z ?? 0) === (p.z ?? 0)) {
			const d = shownAt.get(mate.id) ?? mate;
			const sx = (Math.round(d.x) - x0) * CW, sy = Math.round(d.y) - y0;
			if (sy >= 0 && sy < mapH) { g.set(sx - 1, mapY + sy, '(', 6, 0); g.set(sx + CW, mapY + sy, ')', 6, 0); }
		}
	}
	if (!folkAt) nameBanner(g, mapY, mapH, x0, y0);
	else if (S.named && S.named.until < now) S.named = null;
	if (S.route.length) {
		const goal = S.route[S.route.length - 1];
		for (let k = 0; k < CW; k++) {
			const cell = g.get(scr(goal.x) + k, mapY + goal.y - y0);
			if (cell) cell.bg = 6, cell.fg = 0;
		}
	}
}

/**
 * The faces this phone may see, along the top of the map: those talking first, as many as fit, each in
 * ASCII under its owner's name in their colour (faces.ts).
 */
function faceStrip(g: Grid, mapY: number, mapH: number, p: Person) {
	if (!S.showFaces) return;
	const list = (S.host ? facesFor(p) : [...S.faces]).filter(([id]) => S.people.has(id));
	if (!list.length || mapH < FACE_H + 2) return;
	list.sort((a, b) => Number(b[0] === S.me) - Number(a[0] === S.me) || talking(S.people.get(b[0])!) - talking(S.people.get(a[0])!));
	// Small, docked at the right edge of the map, one under another: as many as fit, the rest counted.
	const tw = FACE_W + 1, th = FACE_H + 1;
	const n = Math.max(1, Math.floor((mapH - (list.length * th > mapH ? 1 : 0)) / th));
	const x = g.cols - FACE_W;
	list.slice(0, n).forEach(([id, f], k) => {
		const q = S.people.get(id)!;
		const y = mapY + k * th;
		const [pf, pb] = markOf(q);
		const loud = talking(q) > 0.15;
		g.fill({ x: x - 1, y, w: tw, h: th }, ' ', 4, 0);
		for (let yy = 0; yy < FACE_H; yy++) for (let xx = 0; xx < FACE_W; xx++) {
			const c = cellOf(f, xx, yy);
			g.set(x + xx, y + yy, c.ch, c.level < 6 ? 3 : c.level < 10 ? 4 : c.level < 13 ? 5 : 6, 0);
		}
		// The name under it, in their colour; a gold mark beside it while they talk.
		const label = (q.id === S.me ? 'You' : q.st ? 'Storyteller' : q.name).slice(0, FACE_W);
		g.text(x + Math.floor((FACE_W - label.length) / 2), y + FACE_H, label, pb ? 0 : pf, pb);
		if (loud) g.set(x - 1, y + FACE_H, '>', 6, 0);
	});
	if (list.length > n) g.text(x, mapY + n * th, `+${list.length - n} more`.slice(0, FACE_W), 3, 0);
}

/** This phone's camera, sending its face a few times a second while on. */
const faceCam = new FaceCam();
let faceTimer: ReturnType<typeof setInterval> | null = null;
async function faceCamToggle() {
	if (faceCam.on) {
		faceCam.stop();
		if (faceTimer) clearInterval(faceTimer);
		faceTimer = null;
		up({ t: 'face', f: null });
	} else {
		if (!(await faceCam.start())) { toast(myCam.why || 'No camera (or it was refused).'); return; }
		faceTimer = setInterval(() => { const f = faceCam.frame(); if (f) up({ t: 'face', f }); }, 300);
	}
	drawChrome();
}

// ---- the camera window (camwin.ts, an experiment) -------------------------------------------------

/** This phone's camera for the window: off until the player turns it on; its picture never leaves the phone. */
const myCam = new FaceCam(), hatCam = new HatCam();
/** Put my hat on my picture, or take it off, as things are now. */
function fitHat() {
	if (!hatting()) { if (hatCam.on) { hatCam.stop(); if (S.cams.look === 'video') avatarOff(); } return; }
	hatCam.start(() => myCam.picture, () => wornBy(me()));
	if (!avatar.timer) void avatarOn();
}
/** Whether the camera window is on the finer grid over the town (a phone held upright), not the main one. */
let camOnOverlay = false;
const camOverlay = new CamOverlay(() => (camOnOverlay ? theOverlay() : theTerm()));
/** Other players' video, arriving by calls of its own (made once a phone has a connection to call by). */
let videoLinks: VideoLinks | null = null, videoPeer: Peer | null = null;
function videoLinksFor(): VideoLinks | null {
	const peer = S.hostWire?.peer ?? S.playerWire?.peer ?? null;
	if (!peer) return null;
	if (videoLinks && videoPeer !== peer) { videoLinks.stop(); videoLinks = null; }
	if (!videoLinks) {
		videoPeer = peer;
		// (only someone this phone can hear is taken: a call from out of earshot is turned away)
		videoLinks = startVideoLinks(peer, (id) => { const p = me(), q = S.people.get(id); return !!p && !!q && loudness(lvl(p), p, q, S.phase) > 0; });
	}
	return videoLinks;
}
/** Whether the window last drew live tiles in letters (the map then redraws often enough to move them). */
let camLetters = false;
/** A stand-in's look, the same for a person every time. */
const standInOf = (id: string) => [...id].reduce((k, c) => (k * 31 + c.charCodeAt(0)) >>> 0, 7) % 97;

async function myCamToggle() {
	if (myCam.on) { myCam.stop(); avatarOff(); }
	else {
		if (!(await myCam.start())) { toast(myCam.why || 'No camera (or it was refused).'); drawChrome(); return; }
		if (!S.cams.open) { S.cams.open = true; store.set('grimoire.cams', 'on'); }
		S.cams.folded = false;
		if (tracked()) void avatarOn();
	}
	tellCam();
	S.dirty = true;
	drawChrome();
}
function myCamOff() {
	if (!myCam.on) return;
	myCam.stop();
	avatarOff();
	tellCam();
	S.dirty = true;
}

// ---- the webcam avatar (src/avatar): this phone's tracker ---------------------------------------------------

const avatar = {
	tracker: null as Tracker | null,
	/** Why the tracker is not running: loading, or what went wrong (said, never hidden as "no face"). */
	note: '',
	/** How long a frame takes to track (ms, averaged), and when the next one is due: a slow phone tracks less often. */
	cost: 0,
	nextAt: 0,
	/**
	 * Where my face is in the camera's picture (0..1, unmirrored), for the face over Letters: found in the
	 * frame myCam.snap() copied, the one the letters are drawn from. Not smoothed: smoothing put it behind.
	 */
	box: null as { x: number; y: number; w: number; h: number } | null,
	/** When my letters picture was last sent, and whether one has been (so its end is said). */
	faceSentAt: 0,
	/** My outline as last drawn (Letters), and when. */
	shape: null as { f: string; at: FaceAt } | null,
	shapeAt: 0,
	/** How far down the picture my outline was last cut from. */
	viewAt: undefined as number | undefined,
	faceSent: false,
	/** When a face was last found, and whether "no face found" has been said since the camera came on. */
	seenAt: 0,
	onAt: 0,
	told: false,
	smoother: new RigSmoother(),
	/** My rig as last drawn and as last sent. */
	rig: '',
	sent: '',
	sentAt: 0,
	timer: null as ReturnType<typeof setInterval> | null,
	/** My face at rest (Resync takes it), and a resync under way. */
	neutral: { ...NO_NEUTRAL } as Neutral,
	resync: null as Resync | null
};
/** Resync my face: the tracker learns it afresh and this moment's face becomes its rest. */
function resyncFace() {
	if (!myCam.on) { toast('Turn your camera on first (Cameras).'); return; }
	avatar.tracker?.relearn();
	avatar.smoother.reset();
	avatar.neutral = { ...NO_NEUTRAL };
	avatar.resync = new Resync(performance.now());
	toast('Resyncing: look at the screen as you usually do.');
}

/**
 * Start reading my camera into a rig: the chosen tracker, loaded the first time (MediaPipe's come from a
 * CDN); if it cannot load, the pixel tracker, which needs nothing. Fifteen times a second; the rig goes
 * to the host when it changes, at most fifteen times a second.
 */
/** Whether the look in use needs my face tracked: Faces, Letters (my face goes over the picture), and Video with a hat on. */
const tracked = () => S.cams.look === 'avatar' || S.cams.look === 'letters' || hatting();
async function avatarOn() {
	if (S.cams.look === 'letters') findPeople();
	if (avatar.timer) return;
	avatar.onAt = performance.now();
	avatar.timer = setInterval(avatarTick, 66);
	if (avatar.tracker) return;
	await startTracker(S.cams.tracker);
}
/** MediaPipe's own, for a browser that somehow cannot run the built-in tracker but has WebGL. */
const another = (n: TrackerName) => n !== 'landmarker' && Object.values(webgl2()).some(Boolean);
/** Load a tracker and run it; the built-in one failing moves on to MediaPipe's. */
async function startTracker(name: TrackerName) {
	avatar.note = 'loading ' + TRACKER_LABEL[name];
	drawChrome();
	const t = makeTracker(name);
	try { await t.load(); if (avatar.timer) avatar.tracker = t; avatar.note = ''; }
	catch (e) {
		const why = String((e as Error)?.message ?? e).slice(0, 60);
		if (another(name)) { console.warn('Faces: ' + name + ' could not start (' + why + '); MediaPipe instead'); await startTracker('landmarker'); return; }
		// No quiet fall to Pixels (a poor face, 17 Nov): said, and the tile stays your letter.
		avatar.note = 'error';
		toast(`Faces could not start here (${why}).`);
	}
	avatar.smoother.reset();
	S.dirty = true;
	drawChrome();
}
/** The tracker failed on a frame: say so; the tile shows "error" and your letter (turn the camera off and on to retry). */
function trackerFailed(t: Tracker, why: string) {
	if (avatar.tracker !== t) return;
	t.close();
	avatar.tracker = null;
	S.dirty = true;
	if (another(t.name)) { console.warn('Faces: ' + t.name + ' failed (' + why + '); MediaPipe instead'); void startTracker('landmarker'); return; }
	avatar.note = 'error';
	toast(`Faces stopped (${why.slice(0, 80)}).`);
}
/** My letters picture is no longer shown: say so, so no phone keeps the last one. */
function stopLetters() {
	avatar.shape = null;
	avatar.viewAt = undefined;
	if (avatar.faceSent) up({ t: 'face', f: null });
	avatar.faceSent = false;
}
/** Tell the host how I am to be seen (again, if what it has differs, a couple of seconds on: a reconnect). */
let camTold: { cam: CamLook | null; at: number } = { cam: null, at: -1e9 };
function tellCam() {
	const p = me();
	if (!p) return;
	const want: CamLook | null = myCam.on ? S.cams.look : null;
	if ((p.cam ?? null) === want && camTold.cam === want) return;
	const now = performance.now();
	if (camTold.cam === want && now - camTold.at < 2000) return;
	camTold = { cam: want, at: now };
	up({ t: 'cam', cam: want });
}
/** Who in the picture is me: loaded with Letters, and done without where it cannot be. */
let person: PersonFinder | null = null, personAt: Promise<void> | null = null;
function findPeople() {
	personAt ??= (async () => {
		const f = new PersonFinder();
		try { await f.load(); person = f; } catch (e) { personAt = null; console.warn('Letters: the outline is guessed (' + String((e as Error)?.message ?? e).slice(0, 80) + ')'); }
	})();
}
/** My outline to show and send, from the frame the face was found in: the room and my face are left out here, before it goes anywhere. */
function myShape(src: HTMLCanvasElement, box: { x: number; y: number; w: number; h: number }, t: number): { f: string; at: FaceAt } {
	const view = viewOf(src.width, src.height, box, avatar.viewAt), rgb = myCam.square(src, view, SIL), face = boxIn(view, src.width, src.height, box), was = avatar.shape?.at ?? null;
	avatar.viewAt = view.sy;
	let mask: Float32Array | null = null;
	if (person) try {
		const m = person.find(src);
		if (m) {
			mask = new Float32Array(SIL * SIL);
			for (let i = 0; i < mask.length; i++) {
				// (the mean of what each sample covers, mirrored as the picture is)
				let sum = 0;
				for (let j = 0; j < 9; j++) {
					const x = src.width - 1 - (view.sx + ((i % SIL) + (j % 3) / 3 + 1 / 6) * (view.side / SIL)) , y = view.sy + (Math.floor(i / SIL) + Math.floor(j / 3) / 3 + 1 / 6) * (view.side / SIL);
					sum += m.data[Math.min(m.h - 1, Math.floor((y / src.height) * m.h)) * m.w + Math.max(0, Math.min(m.w - 1, Math.floor((x / src.width) * m.w)))];
				}
				mask[i] = sum / 9;
			}
			if (!soundMask(mask, face)) mask = null;
		}
	} catch (e) { console.warn('Letters: the outline is guessed (' + String((e as Error)?.message ?? e).slice(0, 80) + ')'); person.close(); person = null; }
	const lum = Array.from({ length: SIL * SIL }, (_, i) => 0.3 * rgb[i * 3] + 0.59 * rgb[i * 3 + 1] + 0.11 * rgb[i * 3 + 2]);
	if (mask) return shapeOf(lum, mask, face, was?.[2], was);
	// Guessed: where it is not sure of you the shape is plain, so nothing of the room shows through its edges.
	const guess = guessPerson(rgb, face);
	return shapeOf(lum.map((v, i) => (guess[i] < 0.95 ? 0 : v)), guess, face, was?.[2], was);
}
function avatarOff() {
	if (avatar.timer) clearInterval(avatar.timer);
	avatar.timer = null;
	avatar.rig = '';
	avatar.box = null;
	avatar.resync = null;
	stopLetters();
	avatar.seenAt = 0;
	avatar.told = false;
	if (avatar.sent) up({ t: 'rig', r: null });
	avatar.sent = '';
}
function avatarTick() {
	const t = avatar.tracker;
	if (!t || !tracked()) return;
	// Letters: the tracker reads a copy, and the letters are drawn from that same copy.
	const v = S.cams.look === 'letters' ? myCam.snap() : myCam.picture;
	if (!v) return;
	const vw = v instanceof HTMLVideoElement ? v.videoWidth : v.width, vh = v instanceof HTMLVideoElement ? v.videoHeight : v.height;
	// A slow phone tracks less often: the tracker takes at most about 40% of the time (Rosemary's CPU, 33 ms
	// a frame: every 82 ms; a phone at 80 ms: every 200 ms). The smoother covers the gaps.
	const t0 = performance.now();
	if (t0 < avatar.nextAt) return;
	let tr;
	try { tr = t.track(v, vw, vh, t0); } catch (e) {
		// Said, not hidden (17 Nov: a broken GPU read as "no face" on Rosemary).
		trackerFailed(t, (e as Error)?.message ?? String(e));
		return;
	}
	tracked1(t, v, tr, t0);
}
/** What a tracked frame (found at t0) does: the face's place, my letters picture, my rig. */
function tracked1(t: Tracker, v: HTMLVideoElement | HTMLCanvasElement, tr: Track, t0: number) {
	const spent = performance.now() - t0;
	avatar.cost = avatar.cost ? avatar.cost * 0.8 + spent * 0.2 : spent;
	avatar.nextAt = t0 + Math.max(0, avatar.cost / 0.4 - 66);
	const note = tr.note ?? '';
	if (note !== avatar.note) { avatar.note = note; S.dirty = true; }
	const raw = tr.raw;
	if (S.cams.look === 'letters') S.dirty = true;
	if (!raw || !tr.box) {
		// Lost a moment (a turn, a hand): the face stays where it was; lost longer, it goes (and is said, once).
		if (avatar.box && t0 - avatar.seenAt > 600) { avatar.box = null; S.dirty = true; }
		if (!avatar.told && t0 - Math.max(avatar.seenAt, avatar.onAt) > 4000) {
			avatar.told = true;
			toast('No face found: sit a little closer, face the camera, with some light on you.');
		}
		return;
	}
	const box = { ...tr.box };
	avatar.box = box;
	avatar.seenAt = t0;
	// Letters: my outline about eight times a second here and three to the others, only ever with a face found (so it is always left out).
	if (S.cams.look === 'letters' && v instanceof HTMLCanvasElement && t0 - avatar.shapeAt >= 120) {
		avatar.shapeAt = t0;
		avatar.shape = myShape(v, box, t0);
		if (t0 - avatar.faceSentAt >= 300) { avatar.faceSentAt = t0; avatar.faceSent = true; up({ t: 'face', f: packShape(avatar.shape.f), at: avatar.shape.at }); }
	}
	// Video: only where my head is, for my hat, and it stays on this phone.
	if (S.cams.look === 'video') {
		const w = v instanceof HTMLVideoElement ? v.videoWidth : v.width, h = v instanceof HTMLVideoElement ? v.videoHeight : v.height;
		// (from the outer corner of one eye to that of the other)
		const a = tr.points[0], b = tr.points[3];
		hatCam.found({ x: (box.x + box.w / 2) * w, y: (box.y + box.h / 2) * h, w: box.w * w, lean: a && b ? Math.atan2((b.y - a.y) * h, (b.x - a.x) * w) : 0 });
		return;
	}
	const rest = avatar.resync?.push(raw, t0);
	if (rest) {
		avatar.resync = null;
		avatar.smoother.reset();
		// (into the tracker's own resting levels, where it keeps them: a second correction on top would drift from the first)
		avatar.neutral = t.settle?.(rest) ? { ...NO_NEUTRAL } : rest;
		toast('Face resynced: this is your face at rest.');
	}
	const rig = encodeRig(avatar.smoother.push(rigOf(raw, GAINS, avatar.neutral, NO_FLIPS)));
	if (rig !== avatar.rig) { avatar.rig = rig; S.dirty = true; }
	const now = performance.now();
	if (rig !== avatar.sent && now - avatar.sentAt >= 60) { avatar.sent = rig; avatar.sentAt = now; up({ t: 'rig', r: rig }); }
}
// A page put out of sight (another app, the phone locked) turns the camera off; it stays off until turned on.
document.addEventListener('visibilitychange', () => { if (document.hidden && myCam.on) { myCamOff(); drawChrome(); } });

/**
 * The camera window over the map: you, then those close to you (whoever you can hear: voices' rule, so in
 * the circle everyone, at night only the Storyteller in the room they visit, in a private word the two of
 * you). Each is shown as they chose (17 Nov): a face drawn from their numbers, or their letters picture
 * (their face blanked on their own phone) with a drawn face over it. Nothing else of anyone reaches here.
 */
function camWindow(g: Grid, area: { x: number; y: number; w: number; h: number }, p: Person, now: number) {
	camLetters = false;
	camOverlay.show([]);
	if (!S.cams.open || facesIdle(p)) return;
	// Only those whose numbers or picture the host passed on (it applies the distance, place and night rules).
	const faces = facesSeen(p);
	const video = videoLinks;
	// (their video counts only while they are still seen as video: they may have chosen another look since)
	const filming = (q: Person) => q.cam === 'video' && !!video?.picture(q.id);
	const others = [...S.people.values()].filter((q) => q.id !== S.me && (S.rigs.has(q.id) || faces.has(q.id) || filming(q)))
		.map((q) => ({ id: q.id, name: q.st ? 'Storyteller' : q.name, loud: Math.max(0.01, loudness(lvl(p), p, q, S.phase)) }));
	const close = others.length;
	const tile = camTile();
	// Someone asking you for a word comes right after you, wherever they are, until you answer.
	const asker = S.asks.find((id) => S.people.has(id) && id !== S.me) ?? null;
	const L0 = camLayout(area, 1 + close + (asker ? 1 : 0), camPlace, S.cams.folded, tile);
	if (!L0) return;
	const pick = pickTiles(S.me, others, L0.cap);
	if (asker) { pick.ids = [S.me, asker, ...pick.ids.filter((id) => id !== S.me && id !== asker)].slice(0, Math.max(2, L0.cap)); }
	// Whoever is talking goes to the top of the list (you included), held there a moment after they stop.
	const talker = speaker([S.me, ...others.filter((q) => q.loud > 0 || q.id === asker).map((q) => q.id)], now);
	if (talker) pick.ids = [talker, ...pick.ids.filter((id) => id !== talker)].slice(0, Math.max(1, L0.cap));
	const L = camLayout(area, pick.ids.length, camPlace, S.cams.folded, tile)!;
	/** How loud each is to you: the window fades the farther ones. */
	const loudOf = new Map(others.map((q) => [q.id, q.loud]));
	const { tw, th } = L.tiles[0] ? { tw: L.tiles[0].w, th: L.tiles[0].h } : { tw: tile.tw, th: tile.th };
	const pictures: PictureTile[] = [];
	const tiles: TileView[] = pick.ids.map((id, i) => {
		const q = S.people.get(id)!;
		const self = id === S.me;
		const talk = talking(q) > 0.15;
		// Fainter the farther they are (you and anyone near at full strength); marked while they ask for a word.
		const loud = self ? 1 : loudOf.get(id) ?? 0;
		const fade = loud >= 0.66 ? undefined : loud >= 0.33 ? 3 : 2;
		const base = { id, label: self ? 'You' : q.st ? 'Storyteller' : q.name, ink: markOf(q), glyph: (q.name[0] ?? '?').toUpperCase(), talking: talk, fade, asking: id === asker };
		const r = L.tiles[i];
		const fit = r ? detailThatFits(r.w, r.h) : 0;
		const style = decodeStyle(q.look?.style);
		const small = (rig: ReturnType<typeof decodeRig>) => drawRig(withVoice(rig ?? NEUTRAL, talking(q)), 5, 2, style);
		if (self) {
			if (myCam.on && S.cams.look === 'video') {
				// Mine: my own camera, mirrored, on this phone (those near get it by a call of its own).
				const v = myCam.picture;
				if (!v || !r) return { ...base, kind: 'blank' as const, glyph: '', note: 'starting' };
				pictures.push({ key: id + ':cam', rect: r, paint: paintCamera(v) });
				return { ...base, kind: 'video' as const };
			}
			if (myCam.on && S.cams.look === 'letters') {
				// Mine: from the copy the tracker read (so the face lands on the frame it was found in).
				const still = avatar.tracker ? myCam.lastSnap : null;
				const lum = myCam.lum(tw, th * 2, still);
				if (!lum) return { ...base, kind: 'blank' as const, glyph: '', note: 'starting' };
				const rig = decodeRig(avatar.rig);
				const over = rig && still && avatar.box ? { ...faceOver(avatar.box, still.width, still.height, tw, th, small(rig)), yaw: rig.yaw, pitch: rig.pitch, hair: q.look?.hair, shirt: q.look?.shirt } : undefined;
				return { ...base, kind: 'letters' as const, frame: toFrame(lum, tw, th * 2), over };
			}
			// Your own tile is always there: your face at rest while the camera is off, so you see your style.
			const rig = myCam.on ? decodeRig(avatar.rig) : NEUTRAL;
			if (!rig) return { ...base, kind: 'blank' as const, glyph: '', note: avatar.note.startsWith('loading') ? 'loading' : avatar.note === 'error' ? 'error' : 'no face' };
			const { w, h } = DETAIL_SIZE[fit as Detail];
			// My mouth opens with my voice too, as everyone else's phone opens it with the voice it hears.
			return fit ? { ...base, label: myCam.on ? 'You' : 'You (off)', kind: 'avatar' as const, cells: drawRig(withVoice(rig, talking(q)), w, h, style) } : { ...base, kind: 'blank' as const };
		}
		if (q.cam === 'video') {
			// Their camera, live (they chose to be seen so, and send it only to those who can hear them).
			const v = video?.picture(id);
			if (!v || !r) return { ...base, kind: 'blank' as const, note: 'connecting' };
			pictures.push({ key: id + ':video', rect: r, paint: paintVideo(v, fade === undefined ? 1 : fade >= 3 ? 0.7 : 0.45) });
			return { ...base, kind: 'video' as const };
		}
		const got = S.rigs.get(id);
		const lf = q.cam === 'letters' ? faces.get(id) : undefined;
		if (lf) {
			// Their letters picture (their face already blanked on their phone), their drawn face over it.
			const theirs = got ? decodeRig(got.rig) : null;
			const over = lf.at ? { ...overAt([Math.round((lf.at[0] / SIL) * FACE_W - 2.5), Math.round((lf.at[1] / SIL) * FACE_H - 1)], FACE_W, FACE_H, tw, th, small(theirs)), yaw: theirs?.yaw, pitch: theirs?.pitch, hair: q.look?.hair, shirt: q.look?.shirt } : undefined;
			return { ...base, kind: 'letters' as const, frame: resample(unpackShape(lf.f) ?? '0'.repeat(SIL * SIL), SIL, SIL / 2, tw, th), over };
		}
		// Someone asking from out of sight: their face at rest, so the mark shows.
		const rig = got ? decodeRig(got.rig) : id === asker ? NEUTRAL : null;
		const d = Math.min(fit, got?.detail ?? (id === asker ? 2 : 0)) as Detail;
		if (!rig || !d) return { ...base, kind: 'blank' as const };
		const { w, h } = DETAIL_SIZE[d];
		// The mouth opens with the voice this phone hears from them: in step with the sound, nothing sent.
		return { ...base, kind: 'avatar' as const, cells: drawRig(withVoice(rig, talking(q)), w, h, style) };
	});
	const title = S.phase === 'circle' ? 'The circle' : S.phase === 'night' ? 'Night' : 'Near you';
	drawCamWindow(g, L, {
		title, tiles, more: pick.more, folded: S.cams.folded,
		onMove: () => { S.cams.place = nextPlace(S.cams.place); store.set('grimoire.camsPlace', S.cams.place); S.dirty = true; redraw(); },
		onFold: () => { S.cams.folded = !S.cams.folded; S.dirty = true; redraw(); },
		onClose: () => act('cams-open'),
		onSync: myCam.on ? resyncFace : undefined,
		onTile: (id) => {
			if (id === S.me) { S.sheet = 'cams'; S.stOpen = false; drawChrome(); return; }
			S.named = { id, until: performance.now() + 2500 };
			setTimeout(redraw, 2550);
			S.dirty = true;
		}
	});
	camLetters = !S.cams.folded && tiles.some((t) => t.kind === 'avatar' || t.kind === 'letters');
	camOverlay.show(S.cams.folded ? [] : pictures);
}

/** Wall joins by mask (1 up, 2 right, 4 down, 8 left) as CP437 line glyphs. */
const WALL_SINGLE = [' ', '│', '─', '└', '│', '│', '┌', '├', '─', '┘', '─', '┴', '┐', '┤', '┬', '┼'];
const WALL_DOUBLE = [' ', '║', '═', '╚', '║', '║', '╔', '╠', '═', '╝', '═', '╩', '╗', '╣', '╦', '╬'];


/**
 * The council room: where the whole town sits for nominations and votes, apart from the map. The map's
 * own table drawn large, on a plain dark ground: a round table, a seat for each player round it in their
 * colour, a clock in the middle of the table whose hand runs down the clock of the moment, the nominee
 * lettered in the textura over the table, and the count drawn on the seats (the nominee on a red plate,
 * raised hands green, counted gold, the count's place marked).
 */
function councilRoom(g: Grid, y0: number, h: number, now: number) {
	const ring = S.ring.length ? S.ring : [...S.people.values()].filter((q) => !q.st).map((q) => ({ seat: q.seat, name: q.name, dead: !!q.dead }));
	const n = Math.max(1, ring.length);
	const v = S.vote;
	g.fill({ x: 0, y: y0, w: g.cols, h }, ' ', 3, 0);
	// Room for the nominee's name over the table (six rows of lettering), the caption under it.
	const named = v ? ring.find((r) => r.seat === v.nominee) : null;
	const top = named ? 7 : 1, foot = Math.min(3, S.caption.length) + 1;
	// The faces keep the right edge: the room is centred in what is left.
	const p = me();
	const faceCol = FACES && S.showFaces && p && (S.host ? facesFor(p) : [...S.faces]).length ? FACE_W + 1 : 0;
	const W = g.cols - faceCol - camSide;
	const cx = Math.floor(W / 2), cy = y0 + top + Math.floor((h - top - foot) / 2);
	// A cell is twice as tall as it is wide: the table is twice as many columns across as rows.
	// A little smaller than the room allows (16 Nov), leaving room round it for the seats' faces.
	const ty = Math.max(3, Math.round(Math.min(Math.floor((h - top - foot) / 2) - 3, Math.floor((W / 2 - 10) / 2)) * 0.72));
	const tx = ty * 2;
	const inTable = (x: number, y: number) => Math.hypot(x / tx, y / ty) <= 1;
	for (let y = -ty - 1; y <= ty + 1; y++) for (let x = -tx - 2; x <= tx + 2; x++) {
		if (!inTable(x, y)) continue;
		if (!inTable(x + 1, y) || !inTable(x - 1, y) || !inTable(x, y + 1) || !inTable(x, y - 1)) {
			// The rim, its line following the curve.
			const a = Math.atan2(y / ty, x / tx), s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a));
			const ch = s > 0.92 ? '=' : c > 0.85 ? '|' : (x > 0) === (y > 0) ? '\\' : '/';
			g.set(cx + x, cy + y, ch, 6, 0);
		} else g.set(cx + x, cy + y, (x + y * 3) % 7 ? ' ' : '-', shade(6, 1), shade(6, 0));
	}
	// The clock on the table: twelve marks, and a hand from noon round as the time runs out.
	const c = S.clock?.get() ?? null;
	const cr = Math.max(2, Math.min(5, ty - 2));
	for (let k = 0; k < 12; k++) {
		const a = (k / 12) * 2 * Math.PI;
		g.set(cx + Math.round(Math.sin(a) * cr * 2), cy - Math.round(Math.cos(a) * cr), k % 3 ? '.' : 'o', 6, shade(6, 0));
	}
	const frac = c && c.total > 0 ? 1 - c.left / c.total : 0;
	const ha = frac * 2 * Math.PI;
	for (let r = 0.5; r < cr - 0.4; r += 0.5) {
		const x = Math.round(Math.sin(ha) * r * 2), y = -Math.round(Math.cos(ha) * r);
		const sl = Math.abs(Math.sin(ha)) < 0.38 ? '|' : Math.abs(Math.cos(ha)) < 0.38 ? '-' : Math.sin(ha) * Math.cos(ha) > 0 ? '/' : '\\';
		g.set(cx + x, cy + y, sl, 8, shade(6, 0));
	}
	g.set(cx, cy, '*', 8, shade(6, 0));
	if (c) {
		const sec = Math.ceil(c.left / 1000);
		const t = `${c.label ? c.label + ' ' : ''}${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
		g.text(cx - Math.floor(t.length / 2), cy + cr + 1, t, c.running ? 6 : 3, shade(6, 0));
	}
	// The seats round the table: each player's letter on a plate of their colour (their face is in the camera
	// window now: the faces once picked for the table are gone, 16 Nov), their name outward from the table.
	// With faces at the seats, the seats sit a little further out, clear of the rim.
	const seatFaces = ring.some((r) => { const q = [...S.people.values()].find((x) => !x.st && x.seat === r.seat); return !!q && !r.dead && (q.id === S.me ? myCam.on && !!avatar.rig : S.rigs.has(q.id)); });
	// Each sees the table from their own chair, at six o'clock (the Storyteller between the last seat and the first).
		const mine = p && !p.st ? ring.findIndex((r) => r.seat === p.seat) : -1;
		ring.forEach((r, i) => {
			const a = seatAngle(i, n, mine);
			const sx = cx + Math.round(Math.sin(a) * (tx + (seatFaces ? 5 : 3))), sy = cy - Math.round(Math.cos(a) * (ty + (seatFaces ? 2.2 : 1.6)));
		const person = [...S.people.values()].find((q) => !q.st && q.seat === r.seat);
		const [pf, pb] = personInk(r.seat);
		const plate = v?.nominee === r.seat ? 8 : v?.raised.includes(r.seat) ? 10 : v?.counted.includes(r.seat) ? 6 : -1;
		// A bright face on a dark plate: of what is happening to them (nominated, hand up, counted), else of their colour.
		const hue = r.dead ? 3 : plate >= 0 ? plate : pb || pf;
		const mark = r.dead ? '†' : (r.name[0] ?? '?').toUpperCase();
		// Their small live face (the far avatar, 3 x 2 in its 5 x 2 box, mouth moving with their voice), their
		// letter on its plate in front of their name; else just the letter on its plate.
		const rig = !person || r.dead ? null : person.id === S.me ? (myCam.on ? decodeRig(avatar.rig) : null) : decodeRig(S.rigs.get(person.id)?.rig);
		const face = rig ? drawRig(withVoice(rig, talking(person!)), 5, 2, decodeStyle(person!.look?.style)) : null;
		if (face) {
			const x0 = sx - 3;
			for (let yy = 0; yy < 2; yy++) for (let xx = 0; xx < 5; xx++) {
				const c = face[yy][xx];
				if (c.ch !== ' ') g.set(x0 + xx, sy - 1 + yy, c.ch, c.ink === 2 ? (talking(person!) > 0.15 ? 6 : pb || pf) : 3, 0);
			}
		} else {
			g.set(sx - 1, sy, mark, r.dead ? 3 : 5, shade(hue, plate >= 0 ? 2 : 1));
			g.set(sx, sy, ' ', 5, shade(hue, plate >= 0 ? 2 : 1));
		}
		if (v?.at === r.seat) g.set(sx - 2, sy, '>', 6, 0);
		if (v?.raised.includes(r.seat)) g.set(sx + 2, sy, '^', 10, 0);
		const s = Math.sin(a), up = Math.cos(a);
		const label = (person?.voice && talking(person) > 0.15 ? '~' : '') + r.name.slice(0, 10);
		// Names outward from the table, clear of the face when there is one.
		// With a face, the letter on its plate leads the name.
		const tag = face ? 2 : 0, len = label.length + tag;
		const lx = Math.max(0, Math.abs(s) < 0.3 ? sx - 1 - Math.floor(len / 2) : s > 0 ? sx + 2 : sx - (face ? 4 : 2) - len);
		const ly = Math.abs(s) < 0.3 ? sy + (up > 0 ? (face ? -2 : -1) : 1) : sy;
		if (face) g.set(lx, ly, mark, 5, shade(hue, plate >= 0 ? 2 : 1));
		g.text(lx + tag, ly, label, r.dead ? 3 : v?.nominee === r.seat ? 8 : pb || pf, 0);
	});
	// The nominee, lettered large over the table in the textura (in their colour), or plainly if it will not fit.
	if (named) {
		const px = texturaPixels(named.name, 0) ?? texturaPixels(named.name, 2);
		if (px && px.w <= g.cols - 2) {
			const ink = seatInkOf(named.seat), x0 = cx - Math.floor(px.w / 2);
			for (let y = 0; y < 12; y += 2) for (let x = 0; x < px.w; x++) {
				const t = px.at[y][x], b = px.at[y + 1][x];
				if (!t && !b) continue;
				const it = t === 1 ? 8 : ink, ib = b === 1 ? 8 : ink;
				if (t && b && it === ib) g.set(x0 + x, y0 + y / 2, ' ', 0, it);
				else g.set(x0 + x, y0 + y / 2, '▀', t ? it : 0, b ? ib : 0);
			}
		} else g.text(cx - Math.floor(named.name.length / 2), y0 + 2, named.name.toUpperCase(), 8, 0);
	}
	// The day's business under the table.
	S.caption.slice(0, 3).forEach((line, i) => g.text(cx - Math.floor(Math.min(line.length, g.cols - 2) / 2), y0 + h - foot + i, line.slice(0, g.cols - 2), i === 0 ? 6 : 3, 0));
}

/** Everyone this person may see or hear right now (by night, only themselves and a visiting Storyteller). */
function seen(p: Person): Person[] {
	const t = lvl(p);
	return [...S.people.values()].filter((q) => perceives(t, p, q, S.phase));
}

function hearList() {
	const t = S.town, p = me();
	if (!t || !p) return [];
	if (p.st) refreshVisit();
	return seen(p).filter((q) => q.id !== S.me && q.voice).map((q) => ({ q, loud: loudness(lvl(p), p, q, S.phase) }));
}

let chromeKey = '';
/** Redraw the sheets only when what they offer changes (a door beside you, a private word). */
function drawChromeIfChanged() {
	const p = me();
	const d = doorBeside();
	const key = `${d}|${d !== null && S.town!.locked.has(d)}|${S.town?.locked.size}|${p?.with}|${S.phase}`;
	if (key !== chromeKey) drawChrome();
}

/** Each entry of the village's menu: its symbol, and what it is for. */
const MENU_ABOUT: Record<string, [string, string]> = {
	People: ['\u263a', 'Who is near; ask for a word'],
	Grimoire: ['\u00a7', 'Back to the book'],
	'Storyteller tools': ['\u2660', 'The hour, your hearing, the town'],
	'My game': ['\u2663', 'What you were told, the circle, the bell'],
	Notes: ['\u263a', 'What you think of everyone'],
	'My character': ['\u2666', 'Look at who you are'],
	'My face': ['\u263b', 'Your face and your figure in the village'],
	Signs: ['\u00b6', 'What the letters on the map are'],
	Keys: ['\u2756', 'What the keyboard does'],
	'Listen only': ['\u266b', 'Hear others without your microphone'],
	'Stop listening': ['\u266b', 'Turn the sound off'],
	Faces: ['\u263b', 'Faces in letters, from each camera']
};
/** The sheet over the map (people, a choice, the Storyteller's menu, the lobby): a page of its own, or nothing. */
function sheetRows(): Row[] {
	const p = me();
	if (inLobby) return lobbyRows();
	if (!shown) return [];
	const close = (a: string) => (S.nested && (a === 'sheet-close' || a === 'st-toggle') ? navRow('Menu', () => act('menu-back')) : navRow('Close', () => act(a)));
	/** A sheet's foot: the same ways at the thumbs, back to the menu at the left and closed at the right. */
	const ways = (a: string): Row => (S.nested && (a === 'sheet-close' || a === 'st-toggle')
		? footButtons(btn('\u2039 Menu', () => act('menu-back'), { style: 'quiet' }), btn('Close', () => act('sheet-close'), { style: 'primary' }))
		: footButtons(btn('\u2039 Close', () => act(a), { style: 'quiet' })));
	/** A whole sheet: its head, what is on it, its foot. */
	const framed = (a: string, rows: Row[]): Row[] => [close(a), ...rows, endPanel(), ways(a)];
	if (S.choice) {
		return framed('choice-close', [rubric(S.choice.title), ...S.choice.options.map((o) => buttonBlock([btn(o.label, () => act('choice', o.id), { width: INNER })]))]);
	}
	if (S.sheet === 'figure' && p) return framed('sheet-close', figureRows(p.name, p.ink, (look) => { up({ t: 'look', look }); if (S.host) p.look = look; drawChrome(); }));
	// A player may go for good and come back by the code; a Storyteller alone closes the village as they go.
	const playerInGame = !!S.leave && !S.host;
	if (S.sheet === 'leave') {
		const said = playerInGame ? 'You leave the game on this phone. To come back, join again' + (S.room ? ' with the code ' + S.room : '') + ' and the same name.'
			: S.host ? 'The village closes for everyone in it.' : 'You can come back by its code.';
		return [navRow('Menu', () => act('menu-back')), rubric('Leave the village?'), ...prose(said, 'dim'), endPanel(),
			footButtons(btn('\u2039 Stay', () => act('menu-back'), { style: 'quiet' }), btn('Leave', () => act('leave'), { style: 'danger' }))];
	}
	if (S.sheet === 'menu') {
		// Each entry closes the menu as it is chosen, and a sheet it opens leads back here.
		const tools = toolButtons().menu;
		const toGrimoire = S.game && S.host;
		const entries = tools.filter((b) => !(toGrimoire && b.label === 'Grimoire')).map((b) => {
			const [glyph, about] = MENU_ABOUT[b.label] ?? ['\u2666', ''];
			if (b.label === 'Listen only') return switchRow(entryRow(glyph, b.label, about, () => { b.act(); drawChrome(); }), b.style === 'on');
			return entryRow(glyph, b.label, about, () => { S.sheet = null; S.nested = true; b.act(); drawChrome(); });
		});
		const out = toGrimoire
			? entryRow('\u00a7', 'Back to the grimoire', 'The village stays open for the players', () => act('back-game'), 'primary')
			: entryRow('\u25c4', 'Leave the village', playerInGame ? 'Go back to the title page' : 'Close it and go home', () => { S.sheet = 'leave'; S.nested = false; drawChrome(); }, 'danger');
		return [navRow('Close', () => act('sheet-close')), rubric('Menu'), ...(S.room ? prose('Village ' + S.room, 'dim') : []), ...entries, endPanel(), blank(), out, footButtons(btn('\u2039 Close', () => act('sheet-close'), { style: 'quiet' }))];
	}
	if (S.sheet === 'signs') {
		// What stands in this town, each with its letter as the map has it.
		const t = S.town!, kinds = new Map<string, { ch: string; c: string; up: Stands | null; ink: string }>();
		for (const l of t.levels) l.cells.forEach((c, i) => { const n = signOf(c); if (n && !kinds.has(n)) { const k = lookAt(l, i % l.w, Math.floor(i / l.w)); kinds.set(n, { ch: k.icon === 'bell' ? '♪' : k.ch, up: upOf(c, k), ink: '#' + k.fg.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''), c: `rgb(${k.fg.map((v) => Math.min(255, Math.round(v * 1.15))).join()})` }); } });
		const rows = [...kinds].sort((a, b) => a[0].localeCompare(b[0])).map(([n, k]) => {
			const r = listRow(n, undefined, []);
			if (r.plain?.k === 'list') r.plain.draw = (g) => { g.fillStyle = '#1b1512'; g.fillRect(0, 0, 96, 96); if (isPiece(k.up ?? undefined)) { paintPiece(g, k.up as Piece, { X: 12, Y: 28, W: 72, D: 58, u: 3, ink: k.ink, ground: '#4a3626', left: false, right: false, turn: 1 }, mix); return; } g.fillStyle = k.c; g.font = '700 64px ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k.ch, 48, 50); };
			return r;
		});
		return framed('sheet-close', [rubric('Signs'), ...prose('What stands about the town. Tap anything on the map to be told what it is.', 'dim'), ...rows]);
	}
	if (S.sheet === 'faces') {
		const rows: Row[] = [rubric('Faces'), ...prose('Faces in ASCII, from each phone’s camera: you see those you can hear, and everyone in the circle. Only small frames of letters are sent, never video.', 'dim')];
		rows.push(buttonBlock([btn(faceCam.on ? 'My camera: on' : 'My camera: off', () => { void faceCamToggle(); }, { style: faceCam.on ? 'on' : undefined, width: INNER })]));
		rows.push(buttonBlock([btn(S.showFaces ? 'Show faces: on' : 'Show faces: off', () => act('faces-show'), { style: S.showFaces ? 'on' : undefined, width: INNER })]));
		return framed('sheet-close', rows);
	}
	if (S.sheet === 'cams') {
		// Your camera, how it shows you (each way a picture of itself, a tap away), then where the faces go.
		const b = (label: string, a: string, on = false) => btn(label, () => act(a), { style: on ? 'on' : undefined });
		const look = S.cams.look, said = { avatar: 'A drawn face fills your square and moves with yours. Only numbers about your face are sent.',
			letters: 'Your own outline in letters, wearing a drawn face and your hat. Your real face is never sent, and your room is cut away.',
			video: 'Your camera as it is: your real picture goes straight to those who can hear you, and no one else.' + (S.cams.hatted ? ' Your hat is put on before it goes.' : ' You can wear a hat on it.') }[look];
		const rows: Row[] = [rubric('My camera')];
		rows.push(buttonBlock([btn(myCam.on ? 'Turn the camera off' : 'Turn the camera on', () => act('cams-cam'), { style: myCam.on ? 'on' : 'primary', width: INNER })]));
		if (p) rows.push(...prose('How others see you:'), as({ k: 'pictures', items: CAM_LOOKS.map((l) => ({ w: 216, h: 246, scale: 0.42, label: CAM_NAME[l], on: l === look, act: () => act('cams-as', l), draw: (g: CanvasRenderingContext2D) => drawLook(g, l, p) })) },
			buttonBlock(CAM_LOOKS.map((l) => btn(CAM_NAME[l], () => act('cams-as', l), { style: l === look ? 'on' : undefined })))));
		rows.push(...prose(said + (avatar.note ? ' (' + avatar.note + ')' : ''), 'dim'));
		rows.push(buttonBlock([
			...(look === 'video' ? [b(S.cams.hatted ? 'Hat: on' : 'Hat: off', 'cams-hat', S.cams.hatted)] : []),
			...(look !== 'video' || S.cams.hatted ? [btn(look === 'video' ? 'Choose a hat' : 'Change my face', () => { dressFor(look === 'avatar' ? 'map' : 'camera'); S.sheet = 'figure'; S.nested = false; drawChrome(); })] : []),
			...(myCam.on && look !== 'video' ? [b('Reset to my resting face', 'cams-resync')] : [])
		]));
		rows.push(endPanel(), rubric('Everyone\u2019s faces'));
		rows.push(...prose('They put themselves away when your camera is off and nobody near has one.', 'dim'));
		const open = S.cams.open && !S.cams.folded;
		rows.push(buttonBlock([
			b(open ? 'Shown' : 'Hidden', 'cams-show', open),
			...(open ? [b('Place: ' + PLACE_SHORT[S.cams.place], 'cams-corner')] : []),
			...(S.host ? [b(S.cams.places === 'talk' ? 'Seen: indoors only' : 'Seen: when heard', 'cams-places')] : [])
		]));
		return framed('sheet-close', rows);
	}
	if (S.sheet === 'goto') {
		// One tap and you are beside them; whoever has asked for a word comes first.
		const all = [...S.people.values()].filter((q) => !q.st).sort((a, b) => Number(S.asks.includes(b.id)) - Number(S.asks.includes(a.id)) || a.seat - b.seat);
		return framed('sheet-close', [rubric('Go to'), ...(all.length ? [as({ k: 'pictures', items: all.map((q) => ({ w: 96, h: 96, scale: 2 / 3, label: q.name, cap: q.name + (S.asks.includes(q.id) ? ' (asks for you)' : q.dead ? ' (dead)' : ''), act: () => act('visit', q.id), draw: (g: CanvasRenderingContext2D) => drawPerson(g, 96, whoOf(q), tokenOf(q)) })) },
			buttonBlock(all.map((q) => btn(q.name, () => act('visit', q.id)))))] : prose('Nobody is here yet.', 'dim'))]);
	}
	if (S.sheet === 'people') {
		const others = (p ? seen(p) : []).filter((q) => q.id !== S.me).sort((a, b) => Number(!!b.st) - Number(!!a.st) || a.name.localeCompare(b.name));
		const allowed = p && mayMeet();
		const rows: Row[] = [rubric('People')];
		rows.push(...prose(!allowed ? 'Not until the day.'
			: p.with ? 'You are meeting ' + nameOf(p.with) + '. The gold marker shows the way. What you say carries as usual: for a private word, go into a room together and lock the door.'
			: p.st ? 'Ask a player to meet you: a marker shows you each the way. Anyone near will hear, so for a private word go into a room and lock the door.'
			: 'Ask to meet someone: a marker shows you each the way. Anyone near will hear you, the Storyteller\u2019s words too, so for a private word go into a room together and lock the door.', 'dim'));
		for (const q of others) {
			const bs: Button[] = [];
			if (p?.st && !q.st) bs.push(btn('Visit', () => act('visit', q.id), { width: 9 }));
			if (allowed && p && !withSt(p) && !(q.with && (q.st || S.people.get(q.with)?.st)) && (p.st || q.st || !p.with)) bs.push(btn('Ask', () => act('ask', q.id), { width: 7 }));
			const r = listRow((q.st ? 'Storyteller' : q.name) + (q.dead ? ' (dead)' : '') + (q.with ? ' (meeting)' : ''), q.dead ? 'dim' : undefined, bs);
			if (r.plain?.k === 'list') r.plain.draw = (g) => drawPerson(g, 96, whoOf(q), tokenOf(q));
			rows.push(r);
		}
		return framed('sheet-close', rows);
	}
	if (S.host && S.stOpen) {
		const ph = (k: Phase, label: string) => btn(label, () => act('phase-' + k), { style: S.phase === k ? 'on' : undefined });
		const rows: Row[] = [rubric('Storyteller')];
		if (!S.game) rows.push(buttonBlock([ph('day', 'Day'), ph('dusk', 'Dusk'), ph('circle', 'The circle'), ph('night', 'Night')]));
		const ears = !!me()?.ears;
		if (me()?.st) rows.push(switchRow(entryRow('\u266b', 'All ears: ' + (ears ? 'on' : 'off'), 'Hear everyone, wherever they are', () => act('ears'), ears ? 'on' : undefined), ears));
		rows.push(entryRow('\u263a', 'Add a test villager', 'A stand-in who walks the town', () => act('bot')));
		if (S.game) rows.push(entryRow('\u00a7', 'Open the grimoire', 'The village stays open for the players', () => act('back-game'), 'primary'));
		else rows.push(...prose('Players open ' + location.origin + location.pathname + '#village=' + S.room, 'dim'));
		// Another town of the same look: the game moves there, everyone with it.
		const th = themeOfTown(S.townText), ts = TOWN_LIST.filter((t) => t.theme === th);
		if (ts.length > 1 && !store.get('grimoire.town')) rows.push(buttonBlock(ts.map((t) => btn(t.name, () => act('town-' + t.key), { style: TOWN_TEXT[t.key] === S.townText ? 'on' : undefined }))));
		if (store.get('grimoire.town')) rows.push(buttonBlock([btn('Use the demo village', () => act('town-reset'))]));
		// The way out stands last, apart from the rest.
		if (!S.game) rows.push(blank(), entryRow('\u25c4', 'Leave the village', 'Close it for everyone', () => { S.sheet = 'leave'; S.stOpen = false; drawChrome(); }, 'danger'));
		return framed('st-toggle', rows);
	}
	return [];
}

function drawChrome() {
	const p = me();
	const near = doorBeside();
	chromeKey = `${near}|${near !== null && S.town!.locked.has(near)}|${S.town?.locked.size}|${p?.with}|${S.phase}`;
	const rows = sheetRows();
	// In clean controls the sheet lies over the town, which is seen behind it; the lobby is a page of its own.
	const shut = () => { if (S.choice) { act('choice-close'); return; } if (S.stOpen) act('st-toggle'); S.nested = false; act('sheet-close'); };
	const clean = rows.length > 0 && showPage(rows, {
		owner: 'village', sheet: !inLobby, day: inLobby || S.phase !== 'night', leaf: inLobby ? { theme: themeOfTown(S.townText), seed: 'lobby' } : undefined, team: () => undefined, clock: () => null, shut,
		place: inLobby ? 'lobby' : S.choice ? 'choice' : S.sheet ?? 'st'
	});
	if (!clean) hidePage('village');
	paint(VSHEET, clean ? [] : paneled(rows));
	redraw();
}

/** A candle's length: by the clock alone, so that it can say nothing of who is awake. */
const CANDLE_MS = 15 * 60000;
let nightAt = 0;
/** Three things worth knowing, each said once ever on this phone, when it is of use. */
const HINTS: Record<string, string> = {
	walk: 'Tap anywhere in the town to walk there.',
	voice: 'Voices carry a few steps and no further. Walk off, or go indoors, to talk unheard.',
	bots: 'To talk with someone, tap them, or tap Talk below. They come to you.',
	word: 'For a private word with someone, tap People in the Menu, then Ask.'
};
let hinting: { key: string; at: number } | null = null, hintedAt = -5000, walked = false, met = 0;
const hinted = new Set((store.get('grimoire.hints') ?? '').split(',').filter(Boolean));
function hintNow(p: Person, now: number): { text: string; shut: () => void } | null {
	const done = () => { if (!hinting) return; hinted.add(hinting.key); store.set('grimoire.hints', [...hinted].join(',')); hinting = null; hintedAt = now; S.dirty = true; };
	if (S.route.length) walked = true;
	if (hinting && (now - hinting.at > 14000 || hinting.key === 'walk' && walked || S.phase !== 'day')) done();
	if (hinting) return { text: HINTS[hinting.key], shut: done };
	if (hinted.size >= 4 || p.st || S.phase !== 'day' || banner && banner.until > now || S.asks.length || S.status !== 'open' || now - hintedAt < 9000) return null;
	const close = [...S.people.values()].filter((q) => q !== p && (q.z ?? 0) === (p.z ?? 0)).some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 4);
	if (!close) met = 0; else met ||= now;
	const key = !hinted.has('walk') && !walked ? 'walk' : S.words?.() && !hinted.has('bots') ? 'bots' : !hinted.has('voice') && met && now - met > 1500 ? 'voice' : hinted.has('voice') && !hinted.has('word') && met && now - met > 6000 ? 'word' : null;
	if (!key) return null;
	hinting = { key, at: now };
	return { text: HINTS[key], shut: done };
}
/** The hour last staged; none yet when this phone comes in. */
let stagedPhase: Phase | null = null;
let stagedFor = -1;
/** A new name put to the vote is stamped on the council's table. */
function stageNominee(name: string | undefined, seat: number) {
	if (seat === stagedFor) return;
	stagedFor = seat;
	if (name && table) stage({ kind: 'nominated', words: name, line: 'is nominated', at: { x: table.x, y: table.y, w: Math.min(320, 2 * table.rx - 16) } });
}
const BANNERS: Record<Phase, { title: string; line: string }> = {
	day: { title: 'Dawn', line: 'Day. Wander, talk, conspire.' },
	dusk: { title: 'Dusk falls', line: 'The bell rings. You are on your way to your seat in the great hall. Tap elsewhere to turn aside; My seat sets you off again.' },
	circle: { title: 'The council sits', line: 'The town sits at the council table for nominations and votes. Everyone there hears everyone.' },
	night: { title: 'Night falls', line: 'You are at home and the doors are locked. The Storyteller may visit.' }
};

function showBanner(title: string, line: string, ms = 5000) {
	banner = { title, line, until: performance.now() + ms };
	setTimeout(redraw, ms + 50);
	S.dirty = true;
}

function toast(text: string, ms = 3500) {
	toastMsg = { text, until: performance.now() + ms };
	setTimeout(redraw, ms + 50);
	S.dirty = true;
}

function announcePhase() {
	// (a council sits down to business: its notice is enough)
	if (shown && S.phase !== stagedPhase && (S.phase === 'dusk' || S.phase === 'night' || S.phase === 'day' && stagedPhase === 'night')) stage({ kind: S.phase === 'day' ? 'dawn' : S.phase, words: BANNERS[S.phase].title });
	if (S.phase === 'night' && stagedPhase !== 'night') nightAt = performance.now();
	stagedPhase = S.phase;
	document.documentElement.dataset.phase = S.phase === 'night' ? 'night' : 'day';
	// A town with no council gathers in the square, in the old way.
	const b = !S.town?.council && S.phase === 'dusk' ? { title: 'Dusk falls', line: 'Dusk. The town gathers round the market cross.' }
		: !S.town?.council && S.phase === 'circle' ? { title: 'The circle', line: 'The town gathers. Everyone sees and hears everyone.' } : BANNERS[S.phase];
	// The Storyteller is not sent home: they go where they like.
	const seated = S.phase === 'circle';
	// (in a game the dawn has just been told, with what the night did)
	if (S.game && S.phase === 'day') banner = null;
	else showBanner(b.title, seated ? 'Nominate, speak and vote here.' : me()?.st && S.phase === 'dusk' && S.town?.council ? 'The bell has rung: everyone is walking to their seat in the great hall.' : me()?.st && S.phase === 'night' ? 'The town sleeps behind locked doors. Walk through walls; People, then Visit, takes you to anyone.' : b.line);

	S.asks = [];
	drawChrome();
	S.dirty = true;
}

/** The voice goes from the lobby to the village and back again without being asked for each time. */
async function voiceFrom(k: { mode: VoiceMode; muted: boolean }) {
	await voiceOn(k.mode);
	if (k.muted && S.voice) { S.voice.setMuted(true); drawChrome(); }
}
function voiceAway(): { mode: VoiceMode; muted: boolean } | null {
	const k = S.voice && { mode: S.voice.mode, muted: S.voice.muted };
	if (S.voice) voiceOff();
	return k;
}
async function voiceOn(mode: VoiceMode) {
	const peer = S.hostWire?.peer ?? S.playerWire?.peer;
	if (!peer || S.voice || S.voiceBusy) return;
	S.voiceBusy = true;
	drawChrome();
	try {
		S.voice = await startVoice(peer, mode);
		const p = me();
		if (p) p.voice = true;
		up({ t: 'voice', on: true });
	} catch (e) {
		tell(mode === 'mic' ? 'The microphone could not start. Allow it for this site, or choose Listen to hear the others.' : `Voice could not start: ${e}`);
	}
	S.voiceBusy = false;
	drawChrome();
}

/** Hang up: no more hearing or being heard. */
function voiceOff() {
	S.voice?.stop();
	S.voice = null;
	const p = me();
	if (p) p.voice = false;
	up({ t: 'voice', on: false });
	drawChrome();
}

/** My camera as video, to those in earshot (while I am seen as video), and whose video I am taking; a few times a second. */
function tellVideo() {
	fitHat();
	const links = videoLinksFor(), p = me();
	if (!links || !p) return;
	const near = [...S.people.values()].filter((q) => q.id !== S.me && !q.hum).map((q) => {
		const loud = loudness(lvl(p), p, q, S.phase);
		return { id: q.id, loud, cut: S.phase === 'night' && loud <= 0 };
	});
	links.update(myCam.on && S.cams.look === 'video' ? hatCam.media ?? myCam.media : null, near);
	// A picture that has just arrived (or gone) changes the window.
	S.dirty = true;
}

// Voices: who is in earshot, a few times a second.
setInterval(() => {
	if (!S.town || !me()) return;
	const hear = hearList();
	if (S.voice) S.voice.update(hear.map(({ q, loud }) => ({ id: q.id, loud, hum: q.hum, cut: S.phase === 'night' && loud <= 0 })));
	tellVideo();
	tellCam();
	drawChromeIfChanged();
	if (S.voice) S.dirty = true;
}, 200);

function enterMap() {
	inLobby = false;
	shown = true;
	document.body.classList.add('village-map');
	// Tap to walk: the grid's hit region (see mapCells).
	S.cell = 1;
	drawChrome();
	announcePhase();
	if (looping) return;
	looping = true;
	// Every frame while anyone moves; a look now and then while nobody does, which leaves the phone to rest between.
	let timer: ReturnType<typeof setTimeout> | null = null;
	const loop = () => {
		const moving = tickMap();
		if (moving) stirred = performance.now();
		if (moving || held || S.route.length || S.dirty || animating) requestAnimationFrame(loop);
		else timer = setTimeout(() => { timer = null; requestAnimationFrame(loop); }, shown ? RESTING : 250);
	};
	const wake = () => { if (timer !== null) { clearTimeout(timer); requestAnimationFrame(loop); timer = null; } };
	for (const k of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(k, wake, true);
	requestAnimationFrame(loop);
}
/** How long between looks at a town where nothing moves, in milliseconds. */
const RESTING = 45;
/** When anyone last moved: a town at rest flickers more slowly. */
let stirred = 0;
let looping = false;

// ---- the lobby ------------------------------------------------------------------------------------

function lobbyRows(): Row[] {
	const rows: Row[] = [navRow('Home', () => act('back')), rubric('The Village'), ...prose('Walk the town on your own phone. Talk to whoever is near you: voices fade with distance and stop at walls.', 'dim')];
	if (!lobbyCode) {
		// Dev mode: walk any town alone, as the Storyteller (through walls, the menu) or as a player would.
		const asPlayer = store.get('grimoire.devAs') === 'player';
		const as = (v: string, label: string, on: boolean) => btn(label, () => { store.set('grimoire.devAs', v); drawChrome(); }, { style: on ? 'on' : undefined });
		rows.push(row(txt('Walk as', 'dim')), buttonBlock([as('st', 'Storyteller', !asPlayer), as('player', 'A player', asPlayer)]));
		// The towns, a row for each look, named quietly above it: all alike, none the main one.
		const LOOK: Record<string, string> = { medieval: 'Medieval', grimm: 'Grimm fairy tale', clockwork: 'Clockwork London', lovecraft: 'Lovecraftian' };
		THEMES.forEach((th) => {
			const ts = TOWN_LIST.filter((t) => t.theme === th);
			rows.push(row(txt(LOOK[th] ?? th, 'dim')), buttonBlock(ts.map((t) => btn(t.name, () => { audio(); openVillage(t.key); }))));
		});
		rows.push(row(txt(center('or join one', INNER), 'dim')));
	}
	rows.push(field('v-name', 'Your name', lobbyName, (v) => { lobbyName = v.trim(); store.set('grimoire.villageName', lobbyName); drawChrome(); }, 14, 'tap to type'),
		field('v-code', 'Village code', lobbyCodeIn, (v) => { lobbyCodeIn = v.trim().toUpperCase(); drawChrome(); }, 4, 'four letters'));
	if (lobbyMsg) rows.push(row(txt(lobbyMsg, 'rubric')));
	rows.push(buttonBlock([btn('Join', () => act('join'), { style: 'primary' })]));
	return rows;
}
let inLobby = false, lobbyCode = '', lobbyName = '', lobbyCodeIn = '', lobbyMsg = '';

function act(a: string, id = '') {
	switch (a) {
		case 'join': {
			const code = (lobbyCodeIn || lobbyCode).trim().toUpperCase();
			if (code.length !== 4 || !lobbyName) { lobbyMsg = 'Enter your name and the four-letter code.'; drawChrome(); return; }
			audio();
			inLobby = false;
			setAddress(`#village=${code}`);
			joinVillage(code, lobbyName);
			break;
		}
		case 'back': location.hash = ''; reload(); break;
		case 'leave': if (S.leave && !S.host) S.leave(); else { location.hash = ''; reload(); } break;
		case 'ears': { const m = me(); if (m?.st) { m.ears = !m.ears; S.dirty = true; drawChrome(); } break; }
		case 'voice-mic': void voiceOn('mic'); break;
		case 'signs': S.sheet = 'signs'; S.stOpen = false; drawChrome(); break;
		case 'retry': S.retry?.(); tell('Trying again.'); break;
		case 'voice-listen': void voiceOn('listen'); break;
		case 'voice-stop': voiceOff(); break;
		case 'voice-talk': voiceOff(); void voiceOn('mic'); break;
		case 'mute': S.voice?.setMuted(!S.voice.muted); drawChrome(); break;
		case 'seat': {
			const p = me(), t = S.town;
			const c = p && t ? seatCell(t, p.seat) : null;
			if (c) walkTo(c);
			break;
		}
		case 'figure': S.sheet = S.sheet === 'figure' ? null : 'figure'; S.stOpen = false; drawChrome(); break;
		case 'people': S.sheet = S.sheet === 'people' ? null : 'people'; S.stOpen = false; drawChrome(); break;
		case 'faces': S.sheet = S.sheet === 'faces' ? null : 'faces'; S.stOpen = false; drawChrome(); break;
		case 'faces-show': S.showFaces = !S.showFaces; store.set('grimoire.faces', S.showFaces ? 'on' : 'off'); drawChrome(); break;
		case 'cams': S.sheet = S.sheet === 'cams' ? null : 'cams'; S.stOpen = false; S.nested = false; drawChrome(); break;
		case 'cams-open':
			// Closing the window turns the camera off too.
			S.cams.open = !S.cams.open;
			S.cams.folded = false;
			if (!S.cams.open) myCamOff();
			store.set('grimoire.cams', S.cams.open ? 'on' : 'off');
			S.dirty = true; drawChrome(); break;
		case 'cams-show': { const open = S.cams.open && !S.cams.folded; S.cams.open = true; S.cams.folded = open; store.set('grimoire.cams', 'on'); S.dirty = true; drawChrome(); break; }
		case 'cams-fold': S.cams.folded = !S.cams.folded; drawChrome(); break;
		case 'cams-cam': void myCamToggle(); break;
		case 'cams-hat': S.cams.hatted = !S.cams.hatted; store.set('grimoire.camsHat', S.cams.hatted ? 'on' : 'off'); fitHat(); S.dirty = true; drawChrome(); break;
		case 'cams-resync': resyncFace(); S.sheet = null; drawChrome(); break;
		case 'cams-as':
			if (!CAM_LOOKS.includes(id as CamLook)) break;
			S.cams.look = id as CamLook;
			store.set('grimoire.camsLook', S.cams.look);
			// (video needs no face read, and sends no numbers nor letters)
			if (S.cams.look === 'video') avatarOff();
			else if (S.cams.look === 'avatar') stopLetters();
			fitHat();
			if (myCam.on && tracked()) void avatarOn();
			tellCam();
			S.dirty = true; drawChrome(); break;
		case 'cams-places':
			S.cams.places = S.cams.places === 'talk' ? 'earshot' : 'talk';
			store.set('grimoire.avatarPlaces', S.cams.places);
			S.dirty = true; drawChrome(); break;
		case 'cams-corner': S.cams.place = nextPlace(S.cams.place); store.set('grimoire.camsPlace', S.cams.place); S.dirty = true; drawChrome(); break;
		case 'menu': S.sheet = S.sheet === 'menu' || S.stOpen ? null : 'menu'; S.stOpen = false; S.nested = false; drawChrome(); break;
		case 'menu-back': S.sheet = 'menu'; S.stOpen = false; S.nested = false; drawChrome(); break;
		case 'sheet-close': S.sheet = null; S.nested = false; drawChrome(); break;
		case 'ask': up({ t: 'ask', to: id }); S.sheet = null; drawChrome(); break;
		case 'find': {
			const q = me()?.with ? S.people.get(me()!.with!) : null;
			if (q) { walkTo({ x: q.x, y: q.y, z: q.z } as P); toast('On the way to ' + q.name + '.'); }
			break;
		}
		case 'visit': S.nested = false; visit(id); break;
		case 'goto': S.sheet = S.sheet === 'goto' ? null : 'goto'; S.stOpen = false; S.nested = false; drawChrome(); break;
		case 'accept':
		case 'decline': {
			const from = S.asks.shift();
			if (from) up({ t: 'reply', to: from, yes: a === 'accept' });
			drawChrome();
			break;
		}
		case 'end': up({ t: 'end' }); break;
		case 'door': {
			const d = doorBeside();
			if (d !== null) { workDoor(d); sound('door'); }
			break;
		}
		case 'choice': { const c = S.choice; S.choice = null; c?.pick(id); drawChrome(); break; }
		case 'choice-close': S.choice = null; drawChrome(); break;
		case 'back-game': S.stOpen = false; if (S.onBack) { drawChrome(); S.onBack(); } else hideVillage(); break;
		case 'phase-day': setPhase('day'); break;
		case 'phase-dusk': setPhase('dusk'); break;
		case 'phase-circle': setPhase('circle'); break;
		case 'phase-night': setPhase('night'); break;
		case 'bot': addBot(); break;
		case 'st-toggle': S.stOpen = !S.stOpen; S.sheet = null; drawChrome(); break;
		case 'town-talmberg': case 'town-hamlet': case 'town-abbey': case 'town-grimm': case 'town-whitechapel': case 'town-victorian': case 'town-liner': {
			const key = a.slice(5), info = TOWN_LIST.find((t) => t.key === key)!;
			store.set('grimoire.townOf.' + info.theme, key);
			changeTown(TOWN_TEXT[key]);
			drawChrome();
			break;
		}
		case 'town-reset':
			try { localStorage.removeItem('grimoire.town'); } catch { /* private mode */ }
			toast('Reopen the village to use the demo village.');
			drawChrome();
			break;
	}
	S.dirty = true;
	setTimeout(drawChromeIfChanged, 250);
}

let wired = false;
/** Arrow keys and WASD walk, on a desktop. */
function wire() {
	if (wired) return;
	wired = true;
	window.addEventListener('keydown', (ev) => {
		if (!shown || (ev.target as Element | null)?.closest?.('input,textarea')) return;
		const d: Record<string, [number, number]> = {
			ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
			w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0]
		};
		const v = d[ev.key];
		if (!v) return;
		ev.preventDefault();
		// (held, it walks on in even steps, not by the keyboard's own repeats)
		if (ev.repeat && held?.key === ev.key) return;
		held = { key: ev.key, dx: v[0], dy: v[1] };
		step(v[0], v[1]);
	});
	window.addEventListener('keyup', (ev) => { if (held?.key === ev.key) held = null; });
	for (const k of ['blur', 'pagehide']) window.addEventListener(k, () => { held = null; });
}

/** The demo: #village. */
export function startVillage(_appRoot: HTMLElement, code: string, town?: string, as?: string) {
	// Walking the town alone: the lobby a leaf of the town's own book by candlelight; the map in its own inks.
	setPalette(() => bookKey(themeOfTown(S.townText), true));
	document.body.classList.add('in-village');
	wire();
	inLobby = true;
	lobbyCode = code;
	lobbyCodeIn = code;
	// (the name given to join a game serves here too, and the other way about: typed once)
		lobbyName = store.get('grimoire.villageName') ?? store.get('grimoire.name') ?? '';
	if (as) store.set('grimoire.devAs', as);
	if (town && TOWN_TEXT[town]) { openVillage(town); return; }
	drawChrome();
}

/** In a game the village is its own layer, under the grimoire's pages (night wakes, announcements). */
function gameRoot() {
	wire();
}

function showVillage() {
	inLobby = false;
	shown = true;
	document.body.classList.add('village-map');
	if (!looping) enterMap();
	else drawChrome();
	S.dirty = true;
}

function hideVillage() {
	if (!S.game) return;
	shown = false;
	myCamOff();
	document.body.classList.remove('village-map');
	drawChrome();
}

// ---- inside a real game (mode 3) ---------------------------------------------------------------

/** A seated player, as the game knows them. `seat` is their place round the circle. */
export interface GameSeat { peer: string; name: string; seat: number; dead: boolean; }

export interface VillageHost {
	/** Show the Storyteller the village (Back to the grimoire returns). */
	open(): void;
	/** Back to the grimoire. */
	close(): void;
	fromPhone(peer: string, m: Up): void;
	/** Who is seated with a phone, alive or dead; call whenever it may have changed. */
	seats(list: GameSeat[]): void;
	phase(p: Phase): void;
	/** The Storyteller goes to them (when their night pages are sent). */
	visit(peer: string): void;
	/** What the circle shows in its middle. */
	caption(lines: string[]): void;
	/** Put the village away on every phone. */
	stop(): void;
	/** The Storyteller's next steps, as a bar over the village (null: none). */
	actions(a: StActions | null): void;
	/** A vote in the circle (null when none). */
	vote(v: VoteDraw | null): void;
	/** Every seat in the game, in order round the circle. */
	ring(seats: RingSeat[]): void;
	/** The game's clock (shown in the top bar and on the clock at the cross). */
	clock(src: ClockSource | null): void;
	toast(text: string, ms?: number): void;
	/** Nobody here has a voice (the practice table): the voice's button opens what has been said instead. */
	solo(open: () => void): void;
	/** How well the one looking on hears this player from where they stand, 0 to 1. */
	near(peer: string, by?: string): number;
	/** Which side of them that one stands, -1 (left) to 1. */
	side(peer: string, by?: string): number;
	/** Somebody says this (a practice player: they have no voice), over their head for those who can hear. */
	say(peer: string, text: string, ms: number): void;
	talkOn(k: { mode: VoiceMode; muted: boolean }): void;
	hush(): { mode: VoiceMode; muted: boolean } | null;
	/** They say this to all, or to whoever is near enough: over their head on those players' own phones. */
	speak(peer: string, text: string, to: Reach): void;
	/** The voice, for a page laid over the village: can the player on phone `peer` be spoken to? */
	voice(peer: string | undefined): CardVoice | null;
	/** The script being played, which picks the town. */
	script(id: string | undefined): void;
}

/** The Storyteller's side, on the grimoire's own room. */
export function villageForGame(wire: HostWire, onBack: () => void): VillageHost {
	gameRoot();
	inVillage(true);
	S.game = true;
	S.host = true;
	S.onBack = onBack;
	chat.clear();
	S.hostWire = { ...wire, peers: () => [...S.welcomed] };
	S.status = 'open';
	if (!S.town) {
		S.townText = townFor(undefined);
		loadTown(S.townText);
	}
	// A new room means a new name for the Storyteller's phone.
	for (const q of [...S.people.values()]) if (q.st && q.id !== wire.peer.id) S.people.delete(q.id);
	S.me = wire.peer.id;
	if (!S.people.has(S.me)) addPerson(S.me, 'Storyteller', { st: true, ink: -1, seat: -1 });
	startTicker();
	return {
		open: showVillage,
		close: () => { S.stOpen = false; hideVillage(); },
		fromPhone: (peer, m) => { if (S.people.has(peer)) onUp(peer, m); },
		seats: syncSeats,
		phase: (p) => { if (p !== S.phase) setPhase(p); },
		visit: (peer) => { if (S.people.has(peer)) visit(peer); },
		caption: (lines) => { S.caption = lines; },
		actions: (a) => {
			const was = JSON.stringify(S.stActions && { t: S.stActions.text, b: S.stActions.buttons.map((b) => b.label) });
			S.stActions = a;
			if (JSON.stringify(a && { t: a.text, b: a.buttons.map((b) => b.label) }) !== was) drawChrome();
		},
		vote: (v) => { if (JSON.stringify(v) !== JSON.stringify(S.vote)) { S.vote = v; S.dirty = true; } },
		ring: (seats) => { if (JSON.stringify(seats) !== JSON.stringify(S.ring)) { S.ring = seats; S.dirty = true; } },
		clock: (src) => { S.clock = src; },
		toast,
		solo: (open) => { S.solo = open; drawChrome(); },
		side: (peer, by) => { const p = by ? S.people.get(by) : me(), q = S.people.get(peer); return p && q ? (q.x - p.x) / 7 : 0; },
		near: (peer, by) => { const p = by ? S.people.get(by) : me(), q = S.people.get(peer); return p && q ? loudness(lvl(p), p, q, S.phase, by ? 0.25 : 1) : 0; },
		say: (peer, text, ms) => {
			// (an answer takes the place of what it answers)
			const p = S.people.get(peer);
			for (const id of [...saying.keys()]) { const q = S.people.get(id); if (id === peer || id === p?.with || (p && q && Math.hypot(p.x - q.x, p.y - q.y) < 4)) saying.delete(id); }
			 saying.set(peer, { text, until: performance.now() + ms }); S.dirty = true; },
		talkOn: (k) => void voiceFrom(k), hush: voiceAway,
		speak: (peer, text, to) => { const p = S.people.get(peer); if (p) spread(p, cleanLine(text), to); },
		voice: cardVoice,
		script: (id) => changeTown(townFor(id)),
		stop: () => {
			for (const id of S.welcomed) wire.send(id, { t: 'off' });
			S.welcomed.clear();
			inVillage(false);
			hideVillage();
		}
	};
}

/** Move to another town: everyone stands somewhere in it, and every phone is sent the new map. */
function changeTown(text: string) {
	if (text === S.townText) return;
	S.townText = text;
	loadTown(text);
	// Everyone stands somewhere in the new town: at their seat if they have one, by the meeting place if not.
	const t = S.town!;
	const taken = new Set<number>();
	for (const q of S.people.values()) {
		const c = (!q.st && seatCell(t, q.seat)) || nearestOpen(t, t.meeting ? { x: Math.round(t.meeting.at.x), y: Math.round(t.meeting.at.y) } : { x: t.w >> 1, y: t.h >> 1 }, taken);
		q.x = c.x; q.y = c.y; taken.add(c.x + c.y * t.w);
		const b = S.bots.get(q.id);
		if (b) b.route = [];
	}
	S.route = []; cam.ready = false;
	for (const id of S.welcomed) welcome(id);
}

function rekey(q: Person, id: string) {
	S.people.delete(q.id);
	for (const o of S.people.values()) if (o.with === q.id) o.with = id;
	q.id = id;
	S.people.set(id, q);
}

function syncSeats(list: GameSeat[]) {
	const t = S.town!;
	const peers = new Set(list.map((e) => e.peer));
	for (const q of [...S.people.values()]) {
		if (q.st || S.bots.has(q.id) || peers.has(q.id)) continue;
		// Same seat, new phone connection: the same walker.
		const still = list.find((e) => e.seat === q.seat);
		if (still) { rekey(q, still.peer); continue; }
		endPrivate(q);
		S.gone.set(`seat:${q.seat}`, q);
		S.people.delete(q.id);
	}
	const fresh: Person[] = [];
	for (const e of list) {
		let q = S.people.get(e.peer);
		if (!q) {
			const back = S.gone.get(`seat:${e.seat}`);
			if (back) {
				q = { ...back, id: e.peer, with: null };
				S.gone.delete(`seat:${e.seat}`);
				S.people.set(e.peer, q);
			} else {
				q = addPerson(e.peer, e.name, { seat: e.seat, ink: e.seat % INKS.length });
				if (S.phase === 'night') sendHome(t, q, occupied());
			}
			fresh.push(q);
		}
		q.name = e.name;
		q.seat = e.seat;
		q.dead = e.dead;
	}
	// Joining (or back) while the town is gathered: straight to their seat (in a town with a council, once it sits).
	if (S.game && (t.council ? S.phase === 'circle' : S.phase === 'dusk')) {
		for (const q of fresh) {
			const c = seatCell(t, q.seat);
			if (c) { q.x = c.x; q.y = c.y; q.z = 0; sendTo(q.id, { t: 'place', x: c.x, y: c.y, z: 0 }); }
		}
	}
	for (const id of [...S.welcomed]) if (!peers.has(id)) { S.welcomed.delete(id); S.hostWire?.send(id, { t: 'off' }); }
	for (const e of list) if (!S.welcomed.has(e.peer)) { S.welcomed.add(e.peer); welcome(e.peer); }
	S.dirty = true;
}

/** A player's side, on the grimoire's room. `extra` adds buttons to their bar. */
export function villageOnPhone(wire: PlayerWire, extra: () => Extra[], leave?: () => void) {
	gameRoot();
	inVillage(true);
	S.leave = leave ?? null;
	S.game = true;
	S.playerWire = wire;
	S.extra = extra;
	S.status = 'open';
	return {
		receive: onPlayerDown,
		/** The game's buttons may have changed. */
		refresh: () => drawChrome(),
		/** How the line to the Storyteller stands. */
		line: (st: LinkStatus, detail: string, retry: () => void) => { S.status = st; S.statusDetail = detail; S.lined ||= st === 'open'; S.retry = retry; drawChrome(); },
		/** The game's clock, as this phone last heard it. */
		clock: (src: ClockSource | null) => { S.clock = src; },
		toast,
		talkOn: (k: { mode: VoiceMode; muted: boolean }) => void voiceFrom(k), hush: voiceAway,
		words: (f: () => Extra | null) => { S.words = f; },
		/** Is everybody else here made up? Then there is nobody to type to. */
		quiet: (f: () => boolean) => { S.quiet = f; },
		/** What was lately said in earshot. */
		heard: () => chat.heard,
		greet: (f: (place: number) => boolean) => { S.greet = f; },
		worn: (f: (place: number) => Worn | null) => { S.worn = f; },
		/** A seat at the council is tapped. */
		seated: (f: (place: number) => void) => { S.seated = f; },
		/** The voice, for a page laid over the village: can the Storyteller be spoken to? */
		voice: () => cardVoice(),
		/** Those in the town, by their place round the circle, the nearest to me first. */
		nearest: (within = Infinity): number[] => { const p = me(); return p ? [...S.people.values()].filter((q) => q.id !== S.me && !q.st && Math.hypot(q.x - p.x, q.y - p.y) <= within && (within === Infinity || (q.z ?? 0) === (p.z ?? 0))).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).map((q) => q.seat) : []; },
		/** Who would catch what I say from here, by their place round the circle, the Storyteller as -1. */
		earshot: (): number[] => { const p = me(); return p && S.town ? [...S.people.values()].filter((q) => q.id !== S.me && loudness(lvl(q), q, p, S.phase) > TALKING).map((q) => (q.st ? -1 : q.seat)) : []; },
		/** Ask whoever sits at this place to come to me (a meeting: they are shown the way). */
		askOver: (place: number) => { const p = me(), q = [...S.people.values()].find((x) => !x.st && x.seat === place); if (!p || !q || p.with === q.id) return; if (p.with) up({ t: 'end' }); up({ t: 'ask', to: q.id }); },
		partWays: () => { if (me()?.with) up({ t: 'end' }); },
		/** Am I meeting them? */
		meeting: (place: number): boolean => { const w = me()?.with; return !!w && S.people.get(w)?.seat === place; },
		/** The town sits together: the council has the screen. */
		sitting: () => S.phase === 'circle',
		/** Walk to whoever sits at this place round the circle. */
		goTo: (place: number) => { const q = [...S.people.values()].find((x) => !x.st && x.seat === place); if (q) { walkTo({ x: q.x, y: q.y, z: q.z } as P); toast('On the way to ' + q.name + '.'); } },
		/** Ask the player to pick from a list. */
		choose: (title: string, options: { id: string; label: string }[], pick: (id: string) => void) => { S.choice = { title, options, pick }; S.sheet = null; drawChrome(); }
	};
}

// For trying things from the browser's console (dev mode): __village.act('bot'), __village.act('phase-circle').
(globalThis as { __village?: unknown }).__village = { act, walkTo, S, MANNER, Brush };
