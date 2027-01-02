/**
 * hud.ts - what lies over the town as real controls, in the look of controls.ts: the dock and the actions of
 * the moment, the Storyteller's bar, notices, the faces of those near you, the walkers and their names, and
 * the council's seats. The town itself goes on being drawn in letters beneath (village.ts); this knows
 * nothing of the game and is told everything it shows, so what is hidden from a phone is never here either.
 */
import { CHAT_STYLES } from './chat.ts';
import { HAND_STYLES, idleHand, layHand, roomFor, type Box, type VoteHand } from '../ui/votehand.ts';
import { sign as drawSign, signOf as markOf } from '../ui/marks.ts';
import { taken, viewH, viewW } from '../ui/view.ts';
import type { Rig } from '../avatar/rig.ts';
import { ICONS, answer, controlFaces, controlStyles } from '../ui/controls.ts';
import { deskbound, keyName } from '../ui/keys.ts';
import type { IconName } from '../ui/controls.ts';
import type { Button, Worn } from '../ui/ascii.ts';
import { notesOver, seatPlaces } from '../ui/page.ts';
import { drawFace, drawToken, drawWalker, MANNER, mix, plate, trimOf } from './letterface.ts';
import type { Who } from './letterface.ts';
import { gaitOf } from './forms.ts';
import type { Gait } from './forms.ts';
import type { FaceAt } from './silhouette.ts';
import { crop } from './faces.ts';

export interface Tile {
	id: string; name: string; who: Who;
	talking: boolean; asking?: boolean;
	/** How near they are, 0..1: the far are fainter. */
	near: number;
	kind: 'face' | 'letters' | 'video' | 'blank';
	rig?: Rig | null;
	/** An outline (silhouette.ts), and where the drawn face goes in it. */
	frame?: string; at?: FaceAt;
	video?: HTMLVideoElement | HTMLCanvasElement; mirror?: boolean;
	note?: string;
}
export interface Seat { id: string; seat: number; name: string; dead: boolean; nominee: boolean; up: boolean; counted: boolean; at: boolean; tile: Tile; /** What this player's own notes say of them. */ worn: Worn | null }
export interface HudState {
	menuOn: boolean; /** What this person goes to most (their notes, the grimoire), on the bar itself. */ key: Button | null; /** The script, for a player. */ book?: Button | null; /** The Storyteller's way to anybody's side at once. */ go: { on: boolean; act: () => void } | null; camOn: boolean; cameras: boolean; menu: () => void; camera: () => void;
	voice: Button;
	/** The hour and who hears you; or, in gold, a notice that takes their place. */
	when: string; words: string[]; notice: string;
	actions: Button[];
	story: { text: string; buttons: Button[] } | null;
	note: { title: string; line: string; shut: () => void } | null;
	faces: { place: 'side' | 'top' | 'bottom'; folded: boolean; tiles: Tile[]; fold: () => void; tap: (id: string) => void } | null;
	/** Something worth knowing now, said once ever. */
	hint?: { text: string; shut: () => void } | null;
	/** By night at home: how much of the candle is left, 1 to 0, and what a touch does. */
	candle?: { left: number; touch: () => void } | null;
	council: { hand: VoteHand | null; seats: Seat[]; me: number; name: string; clock: string; lines: string[]; /** A seat is tapped: the notes on whoever sits there. */ tap?: (seat: number) => void } | null;
}
/** Pixels of the screen the controls take from each side. */
export interface Insets { top: number; bottom: number; right: number }

const STYLES = `
#town-ui{--sans:"Grimoire Sans",Recursive,"Trebuchet MS",system-ui,sans-serif;position:fixed;inset:0 var(--side,0px) var(--low,0px) 0;z-index:20;background:none;pointer-events:none;display:flex;flex-direction:column}
#town-ui[hidden],#town-folk[hidden]{display:none}
#town-ui button,#town-ui .foot,#town-ui .slip{pointer-events:auto}
#town-folk{position:fixed;left:0;top:0;z-index:2;pointer-events:none}
#town-ui .foot{margin-top:auto;background:var(--dock) var(--paper);background-size:192px;border-top:6px double var(--gold);padding:8px 10px calc(10px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
#town-ui .keys{display:flex;align-items:center;gap:8px}
#town-ui .keys .key{flex:none;width:72px;min-height:58px;padding:5px 2px 9px;font-size:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
#town-ui .key.ready{box-shadow:inset 0 0 0 3px var(--gold)}
#town-ui .four .key{width:64px}#town-ui .four{gap:6px}
@media (max-width:379px){#town-ui .four{flex-wrap:wrap}#town-ui .four .key{flex:1}#town-ui .four .words{order:-1;flex-basis:100%}}
@media (max-width:479px){#town-ui .five{flex-wrap:wrap}#town-ui .five .key{flex:1;width:auto}#town-ui .five .words{order:-1;flex:1 0 100%;flex-direction:row;justify-content:flex-start;align-items:baseline;gap:10px}#town-ui .five .words span{flex:0 1 auto;min-width:0}#town-ui .five .words{position:relative;height:24px;flex:0 0 100%}#town-ui .five .words b.alert{position:absolute;left:0;right:0;bottom:0;padding:4px 0 2px;background:var(--dock)}#town-ui .five .words.round{height:0;margin-bottom:-6px}#town-ui .five .words.round>:not(.alert){display:none}#town-ui .five .words.round b.alert{bottom:4px}}
#town-ui .words{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;font-size:14px;line-height:1.3;color:var(--dim)}
#town-ui .words b{font:700 20px/1.1 var(--title);color:var(--bright)}#town-ui .words b:not(.alert){white-space:nowrap}#town-ui .words i{font-style:normal;display:inline-block;width:.56em;text-align:center}#town-ui .words i.colon{width:.3em}
#town-ui .words b.alert{font:700 15px/1.25 var(--sans);color:var(--gold);overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
#town-ui .words span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#town-ui.above .foot{display:none}#town-ui .foot{position:relative}#town-ui .foot>.acts.over{position:absolute;left:0;right:0;bottom:calc(100% + 6px);padding:10px;pointer-events:none}
#town-ui .acts{display:flex;flex-wrap:wrap;gap:8px}
#town-ui .acts button{flex:1 1 auto}
#town-ui kbd{display:inline-grid;place-items:center;min-width:20px;height:19px;padding:0 5px;box-sizing:border-box;margin-left:8px;font:700 12px/1 var(--sans);color:#f4e8cc;background:#2a1d15;box-shadow:inset 0 -2px 0 #100a07}#town-ui .keys .key{position:relative}#town-ui .keys .key kbd{position:absolute;right:3px;top:3px;margin:0;min-width:17px;height:17px;font-size:11px;padding:0 3px}
#town-ui .acts{position:relative}#town-ui .foot:has(.sure){z-index:6}#town-ui .sure{position:absolute;right:0;bottom:calc(100% + 12px);width:max-content;max-width:min(20rem,86vw);padding:9px 13px;font-weight:700;font-size:15px;line-height:1.3;color:#241c17;background:#f0cf83;box-shadow:inset 0 0 0 2px #8d5a14}
#town-ui .story{margin:0;font-weight:700;font-size:16px;line-height:1.35;color:var(--gold);max-height:7em;overflow:auto}
#town-ui .slip{position:absolute;left:12px;right:12px;margin:0 auto;max-width:25rem;border:0;clip-path:none;z-index:3;text-align:center;--ink:#241c17;color:#241c17;background:#ece5d4;box-shadow:inset 0 0 0 3px #ece5d4,inset 0 0 0 5px #a8883f,inset 0 0 0 8px #ece5d4,inset 0 0 0 9px #a8883f,0 6px 0 rgba(16,10,6,.45);padding:18px 22px 20px;font-weight:400;font-size:16px;line-height:1.4}
#town-ui .slip b{display:block;font:700 28px/1.15 var(--title);margin-bottom:6px}
#town-ui .turnkey{width:24px;height:24px;margin-right:10px;vertical-align:-6px}
#town-ui .turnkey.shut{animation:turn-key .32s steps(5)}#town-ui .turnkey.open{animation:turn-key .32s steps(5) reverse}
@keyframes turn-key{from{transform:rotate(-90deg)}to{transform:rotate(0)}}
@media (prefers-reduced-motion:reduce){#town-ui .turnkey{animation:none!important}}
#town-ui .hint{position:absolute;left:12px;right:12px;margin:0 auto;max-width:25rem;display:flex;align-items:center;gap:12px;text-align:left;padding:10px 12px 14px;font-weight:400;font-size:15px;line-height:1.35;z-index:2;background:#ece5d4;color:#241c17;box-shadow:inset 0 -5px 0 #c4b189}
#town-ui .hint span{flex:1}#town-ui .hint b{flex:none;color:#8c2a22}
#town-ui .candle{position:absolute;left:14px;width:52px;height:104px;padding:2px;background:none;box-shadow:none;clip-path:none;filter:none}
#town-ui .candle .flame{animation:flame 1.1s steps(3) infinite alternate;transform-box:fill-box;transform-origin:50% 100%}
#town-ui .candle.lean .flame{animation:lean .5s steps(5)}
@keyframes flame{from{transform:none}to{transform:translateX(.6px)}}@keyframes lean{40%{transform:translateX(3px) skewX(-24deg)}}
@media (prefers-reduced-motion:reduce){#town-ui .candle .flame{animation:none!important}}
#town-ui .slip.ontable{transform:translateY(-50%);padding:14px 12px 20px;font-size:14px;line-height:1.3}
#town-ui .slip.ontable b{font-size:22px}#town-ui .slip.brief{font-size:0;padding:12px 8px 18px}#town-ui .slip.brief b{font-size:18px;margin:0}
#town-ui .slip b::first-letter{color:#a8392c}
/* The edges of the screen fall a little into shadow, so the eye goes to the middle. */
#town-veil{position:fixed;inset:0 var(--side,0px) var(--low,0px) 0;z-index:1;pointer-events:none;will-change:transform;background:radial-gradient(ellipse 72% 62% at 50% 46%,rgba(0,0,0,0) 45%,rgba(0,0,0,.34) 100%)}
#town-veil:has(~#town-ui[hidden]),#town-veil:has(~#town-ui .council){display:none}
#town-ui .faces{display:flex;gap:6px;pointer-events:none}
#town-ui .faces.top,#town-ui .faces.bottom{overflow-x:auto;padding:calc(8px + env(safe-area-inset-top)) 8px 4px;scrollbar-width:none}
#town-ui .faces.bottom{margin-top:auto;padding:4px 8px 8px}
#town-ui .faces.bottom+.foot{margin-top:0}
#town-ui .faces.top>:first-child,#town-ui .faces.bottom>:first-child{margin-left:auto}#town-ui .faces.top>:last-child,#town-ui .faces.bottom>:last-child{margin-right:auto}
#town-ui .faces.side{position:absolute;right:10px;top:10px;flex-direction:column;align-items:flex-end;overflow-y:auto;scrollbar-width:none}
#town-ui .tile{--line:#0f0b08;flex:none;width:90px;min-height:0;padding:3px 3px 5px;background:var(--line);box-shadow:none;clip-path:var(--notch);display:block;color:var(--bright);font-size:13px;line-height:1.2}
#town-ui .side .tile{width:124px;font-size:14px}
#town-ui .tile canvas{display:block;width:100%;aspect-ratio:1;clip-path:var(--notch2)}
#town-ui .tile span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:4px 3px 0;border-bottom:3px solid var(--hue)}
#town-ui .tile.second span{border-bottom:3px solid var(--trim)}
#town-ui .tile.talking{--line:#e8be60;color:#1b1512}
#town-ui .tile.asking{--line:#a8392c}
#town-ui .fold{flex:none;align-self:flex-start;min-height:44px;font-size:14px;padding:0 10px 4px;display:flex;align-items:center;gap:6px}
#town-ui .council{position:absolute;left:0;right:0}
#town-ui .council .seat{pointer-events:none}
#town-ui .council.taps .seat .dressed{pointer-events:auto;cursor:pointer}#town-ui .council .seat canvas{display:block;width:60px;height:60px;clip-path:var(--notch2)}
#town-ui .council.roomy .seat{transform:translate(-50%,calc(var(--cam) / -2 - 4px))}
#town-ui .council.roomy .seat canvas{width:var(--cam);height:var(--cam)}#town-ui .council.roomy .seat .badge{left:calc(50% + var(--cam) / 2 - 18px)}#town-ui .council.roomy .seat.gone .badge{left:auto;right:calc(50% + var(--cam) / 2 - 18px)}
#town-ui .council.roomy .seat .name{font-size:17px}#town-ui .council.roomy .seat.at .frame{transform:scale(1.1)}#town-ui .council.roomy .also .pic{width:40px;height:40px}#town-ui .council.roomy .marks i{min-width:22px;height:22px;font-size:15px}
#town-ui .council .also .pic{width:26px;height:26px}#town-ui .council .also.think{right:auto;left:-9px;opacity:.85}#town-ui .council .also.claim{background:#d8c79c}
#town-ui .council.many .also .pic,#town-ui .council.tiny .also .pic{width:20px;height:20px}
#town-ui .council .says{font-size:12.5px;line-height:1.1;color:var(--gold);text-shadow:0 0 4px #000;max-width:88px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#town-ui .council.roomy .says{font-size:14px;max-width:none}
#town-ui .council .tray{display:flex;align-items:center;justify-content:center;gap:4px}
#town-ui .council.n-below .tray{height:26px;margin-top:1px}#town-ui .council.n-below .says{max-width:52px}#town-ui .council.n-below:not(.roomy) .tray:has(.think) .says{display:none}#town-ui .council.roomy.n-below .tray{height:32px}#town-ui .council.roomy.n-below .says{max-width:104px}
#town-ui .council .tray .also,#town-ui .council .tray .also.think{position:static;flex:none;opacity:1}#town-ui .council .tray .also .pic{width:22px;height:22px}#town-ui .council.roomy .tray .also .pic{width:28px;height:28px}
#town-ui .council.n-over .also{right:-5px}#town-ui .council.n-over .also.think{right:auto;left:-5px}#town-ui .council.n-over:not(.roomy) .also .pic{width:22px;height:22px}
#town-ui .council.n-beside .also,#town-ui .council.n-beside .also.think{left:calc(100% + 3px);right:auto;bottom:0;opacity:1}#town-ui .council.n-beside .seat.west .also{left:auto;right:calc(100% + 3px)}#town-ui .council.n-beside .also.think{bottom:36px}#town-ui .council.n-beside .also .pic{width:28px;height:28px}
#town-ui .council.n-tap .tray{display:none}#town-ui .council.n-tap .seat.noted{pointer-events:auto;cursor:pointer}
#town-ui .council.n-tap .seat.noted .dressed::after{content:'';position:absolute;right:-3px;bottom:-3px;width:11px;height:11px;background:#e8be60;box-shadow:0 0 0 2px #15100d}
#town-ui .council.n-tap .marks{display:none}
#town-ui .council.n-tap .seat.peek{z-index:6}#town-ui .council.n-tap .seat.peek .tray{display:flex;position:absolute;top:calc(100% + 3px);left:50%;transform:translateX(-50%);padding:5px 9px;background:#241c17;box-shadow:0 0 0 2px #e8be60;height:auto}
#town-ui .council.n-tap .seat.peek.l .tray{left:0;transform:none}#town-ui .council.n-tap .seat.peek.r .tray{left:auto;right:0;transform:none}
#town-ui .council.n-tap .seat.peek .marks{display:flex}#town-ui .council.n-tap .seat.peek .says{max-width:none;font-size:14px}#town-ui .council.n-tap .tray .also .pic{width:34px;height:34px}
#town-ui .council .seat.suspect .frame{--line:#c8402f}#town-ui .council .seat.trust .frame{--line:#4a80ba}#town-ui .council .seat.evilknown .frame{--line:#8d1524;box-shadow:0 0 0 3px #8d1524}
#town-ui .council.many .seat canvas{width:48px;height:48px}
#town-ui .council.tiny .seat canvas{width:34px;height:34px}
#town-ui .council.tiny .seat .frame{padding:3px;margin-bottom:1px}
#town-ui .council.tiny .seat{margin-top:8px}
#town-ui .council.tiny .seat .name{font-size:12px;max-width:58px}
#town-ui .council.tiny .middle b{font-size:26px}#town-ui .council.tiny .middle strong{font-size:20px}#town-ui .council.tiny .middle .small{font-size:12px;line-height:1.2}
#town-ui .council.flat .middle b,#town-ui .council.flat .middle strong{display:inline;margin:0 7px;vertical-align:middle}#town-ui .council.flat .middle .small{display:none}
#town-ui .council .seat.talking .frame{--line:#e8be60}
#town-ui .council .seat.nominee .frame{--line:#e0644f}
#town-ui .council .seat.counted .frame{--line:#e8be60}
#town-ui .council .seat.at .name{background:#a8392c;color:#fff7e4;padding:1px 7px;margin-top:8px;font-size:17px}
#town-ui .council .seat.at{z-index:2}#town-ui .council .seat.at .frame{--line:#e8be60;box-shadow:0 0 0 5px #a8392c;transform:scale(1.22)}
#town-ui .council:has(.seat.at) .seat:not(.at):not(.counted):not(.nominee) .frame{opacity:.75}
#town-ui .council .seat.evilknown .name{margin-top:5px}
#town-ui .council .seat .name{color:var(--bright);font-weight:700;font-size:15px;line-height:1.2;text-shadow:0 0 4px #000}
#town-ui .council.many .seat .name{font-size:13px}
#town-ui .council .seat.at .name{text-shadow:none}
#town-ui .council.many .seat.at .name,#town-ui .council.tiny .seat.at .name{font-size:13px;padding:1px 4px}
#town-ui .council .middle{width:auto;max-width:52%}
#town-ui .council .middle b{font:700 30px/1.05 var(--title);color:var(--bright)}
#town-ui .council .middle b::first-letter{color:#ef8a76}
#town-ui .council .middle strong{display:block;font-size:26px;color:var(--gold);font-variant-numeric:tabular-nums}
@media (max-width:350px){#town-ui .words,#town-ui .words b.alert{font-size:12px}#town-ui .words b{font-size:19px}#town-ui .keys .key{width:64px}}
@media (min-width:700px){#town-ui .foot{padding-left:16px;padding-right:16px}#town-ui .keys .key{width:84px}#town-ui .keys .acts{flex-wrap:nowrap;align-items:center}#town-ui .words{font-size:15px}#town-ui .story{font-size:16px;line-height:1.3;max-height:4em}#town-ui .words b:not(:first-child){font-size:18px}#town-ui .acts button{flex:0 1 auto;min-width:120px}}
`;

const VILLAGE_ICONS: Record<string, string> = {
	menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
	camera: '<path d="M3 7h12v11H3zM15 11l6-3v9l-6-3"/>',
	book: '<path d="M12 7v13M12 7C10 5 7 4 3 4v13c4 0 7 1 9 3 2-2 5-3 9-3V4c-4 0-7 1-9 3"/>',
	mic: '<path d="M9 3h6v10H9zM5 11v5h14v-5M12 16v5"/>',
	mute: '<path d="M9 3h6v10H9zM5 11v5h14v-5M12 16v5M3 3l18 18"/>',
	talk: '<path d="M3 4h18v12h-9l-5 4v-4H3zM7 8h10M7 12h6"/>',
	go: '<path d="M12 21l-6-8V5h12v8zM10 8h4v3h-4z"/>',
	ear: '<path d="M4 9v6h4l5 4V5L8 9zM17 9v6"/>'
};
export const hudIcon = (n: string) => icon(n);
const icon = (n: string) => { const t = document.createElement('template'); t.innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${VILLAGE_ICONS[n] ?? ICONS[n as IconName]}</svg>`; return t.content.firstChild!; };
const el = (tag: string, cls = '', ...kids: (Node | string | null | undefined | false)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };

let host: HTMLElement | null = null, folk: HTMLCanvasElement | null = null;
/** Each part of the layer as last built (so a tap is never lost to a redraw), and what its buttons do now. */
const parts = new Map<string, { sign: string; e: HTMLElement | null }>();
const acts = new Map<string, () => void>();
let insets: Insets = { top: 0, bottom: 0, right: 0 }, moved = true;

function ensure(): HTMLElement {
	if (host) return host;
	const style = document.createElement('style');
	style.textContent = (document.getElementById('clean') ? '' : controlFaces()) + controlStyles('#town-ui') + STYLES + CHAT_STYLES + HAND_STYLES;
	document.head.append(style);
	host = el('div', 'gc'); host.id = 'town-ui';
	folk = document.createElement('canvas'); folk.id = 'town-folk'; folk.setAttribute('aria-hidden', 'true');
	const veil = el('div'); veil.id = 'town-veil';
	document.body.append(veil, folk, host);
	addEventListener('resize', () => { moved = true; });
	return host;
}

/** What the door's button last said, and when it was last pressed. */
let locked = '', turned = -1e9;
function button(key: string, b: Button, o: { cls?: string; icon?: string; go?: boolean } = {}): HTMLButtonElement {
	const e = document.createElement('button');
	e.type = 'button';
	e.className = [b.style === 'primary' && o.go !== false ? 'go' : b.style === 'danger' || b.style === 'quiet' ? b.style : '', o.cls ?? ''].filter(Boolean).join(' ');
	if (o.icon) e.append(icon(o.icon));
	e.append(b.label);
	if (b.style === 'on') e.setAttribute('aria-pressed', 'true');
	if (b.key && deskbound()) { e.dataset.key = b.key; const k = el('kbd', '', keyName(b.key)); k.setAttribute('aria-hidden', 'true'); e.append(k); }
	e.disabled = !!b.disabled;
	e.dataset.act = key;
	acts.set(key, b.act);
	const lock = /^(Lock|Unlock)$/.test(b.label);
	if (lock) {
		// The key turns as the lock does: the other way to open.
		const k = icon('key') as Element;
		k.classList.add('turnkey');
		if (locked && locked !== b.label && performance.now() - turned < 900) k.classList.add(b.label === 'Unlock' ? 'shut' : 'open');
		locked = b.label;
		e.prepend(k);
	}
	e.onclick = () => { if (lock) { turned = performance.now(); answer(true); } else if (e.classList.contains('go')) answer(); acts.get(key)?.(); };
	return e;
}
/** A candle in its dish, `left` sixteenths of it still to burn. */
function candleArt(left: number): string {
	const top = 40 - Math.max(2, left) * 1.5, R = (x: number, y: number, w: number, h: number, c: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
	return `<svg viewBox="0 0 24 48" width="48" height="96" shape-rendering="crispEdges" aria-hidden="true"><g class="flame">${R(11, top - 9, 2, 2, '#fff3cf')}${R(10, top - 7, 4, 4, '#ffd873')}${R(11, top - 5, 2, 3, '#f0905a')}</g>${R(11.5, top - 2, 1, 2, '#2a1d12')}${R(9, top, 6, 41 - top, '#e8dcc0')}${R(13, top, 2, 41 - top, '#c4b48c')}${R(8, top + 1, 1, Math.min(5, 40 - top), '#e8dcc0')}${R(4, 41, 16, 2, '#a8883f')}${R(6, 43, 12, 2, '#6b4a10')}</svg>`;
}
/** A clock's figures each in a place of their own, so that a wide one never pushes the bar about. */
const steady = (t: string) => [...t.matchAll(/\d|:|[^\d:]+/g)].map(([x]) => (/\d/.test(x) ? el('i', '', x) : x === ':' ? el('i', 'colon', x) : x));
/** One part, made again only when what it shows changed. */
function part(name: string, sign: string, make: () => HTMLElement | null) {
	const was = parts.get(name);
	if (was && was.sign === sign) return;
	const e = make();
	was?.e?.remove();
	parts.set(name, { sign, e });
	moved = true;
}
const signOf = (bs: Button[]) => bs.map((b) => [b.label, b.style, b.disabled, b.key, b.note].join()).join('|');
const refresh = (name: string, bs: Button[]) => bs.forEach((b, i) => acts.set(name + i, b.act));

export function hideHud() {
	if (!host || host.hidden) return;
	host.hidden = true;
	folk!.hidden = true;
}
export const hudShown = () => !!host && !host.hidden;

/** Show this over the town; how much of the screen it takes. */
export function showHud(s: HudState): Insets {
	const h = ensure();
	if (h.hidden || folk!.hidden) { h.hidden = false; folk!.hidden = false; moved = true; }
	const wide = viewW() >= (taken.right ? 860 : 700);
	h.classList.toggle('above', taken.bottom > 0);

	const f = s.faces;
	const order: HTMLElement[] = [];
	part('faces', !f || !f.tiles.length ? '' : [f.place, f.folded, ...f.tiles.map((t) => t.id + t.name + t.who.colour)].join('|'), () => {
		if (!f || !f.tiles.length) return null;
		const e = el('div', 'faces ' + f.place);
		if (!f.folded) for (const t of f.tiles) {
			const b = document.createElement('button');
			b.type = 'button'; b.className = 'tile' + (t.who.plated ? ' second' : ''); b.dataset.id = t.id; b.style.setProperty('--hue', t.who.colour); b.style.setProperty('--trim', trimOf(t.who.colour));
			b.append(document.createElement('canvas'), el('span', '', t.name));
			b.onclick = () => f.tap(t.id);
			e.append(b);
		}
		// (folded away from the camera's sheet; one button brings them back)
		if (f.folded) { const b = button('fold', { label: `Faces ${f.tiles.length}`, act: f.fold }, { cls: 'fold', icon: 'chars' }); b.setAttribute('aria-label', 'Show faces'); e.append(b); }
		return e;
	});
	if (f) acts.set('fold', f.fold);

	part('note', s.note ? s.note.title + s.note.line : '', () => {
		if (!s.note) return null;
		const b = document.createElement('button');
		b.type = 'button'; b.className = 'slip';
		b.append(el('b', '', s.note.title), s.note.line);
		b.onclick = () => acts.get('note')?.();
		return b;
	});
	if (s.note) acts.set('note', s.note.shut);

	const red = [...(s.story?.buttons ?? []), ...s.actions].some((b) => b.style === 'primary');
	const v = s.voice, live = v.label === 'Mute';
	// The voice is never red (that is for the thing to do now): gold while you are heard, a gold edge while it waits for you.
	const vb: Button = { ...v, style: live ? 'on' : v.label === 'Unmute' ? undefined : undefined };
	const inline = wide && s.actions.length > 0;
	part('foot', JSON.stringify([s.key?.label, s.book?.label, vb.key, s.go?.on, s.menuOn, s.camOn, s.cameras, vb.label, vb.style, vb.disabled, !!s.council, s.when, s.words, s.notice, signOf(s.actions), s.story?.text, signOf(s.story?.buttons ?? []), inline]), () => {
		const keys = el('div', 'keys');
		keys.append(button('menu', { label: 'Menu', key: 'm', act: s.menu, style: s.menuOn ? 'on' : undefined }, { cls: 'key', icon: 'menu' }));
		if (s.cameras) keys.append(button('camera', { label: 'Face', key: 'c', act: s.camera, style: s.camOn ? 'on' : undefined }, { cls: 'key', icon: 'camera' }));
		if (s.key) { keys.append(button('key', s.key, { cls: 'key', icon: s.key.label === 'Notes' ? 'notes' : 'table' })); keys.classList.add('four'); }
		if (s.book) { keys.append(button('book', s.book, { cls: 'key', icon: 'book' })); keys.classList.add('five'); }
		if (s.go) { keys.append(button('go', { label: 'Go to', act: s.go.act, style: s.go.on ? 'on' : undefined }, { cls: 'key', icon: 'go' })); keys.classList.add('five'); }
		const words = el('div', s.council ? 'words round' : 'words', s.notice ? el('b', 'alert', s.notice) : el('b', '', ...steady(s.when)), ...(s.notice ? [] : s.words).map((w) => el('span', '', w)));
		words.setAttribute('role', 'status');
		keys.append(words);
		const go = s.actions.filter((b) => b.style === 'primary').length === 1 && !s.story?.buttons.some((b) => b.style === 'primary');
		const row = s.actions.length ? el('div', inline ? 'acts' : 'acts over', ...s.actions.map((b, i) => button('act' + i, b, { go }))) : null;
		const note = s.actions.find((b) => b.note)?.note;
		if (row && note) { const n = el('span', 'sure', note); n.setAttribute('role', 'status'); row.append(n); }
		if (inline && row) keys.append(row);
		keys.append(button('voice', vb, { cls: 'key' + (v.style === 'primary' ? ' ready' : ''), icon: v.icon === 'talk' ? 'talk' : v.label === 'Unmute' ? 'mute' : live ? 'mic' : v.label.startsWith('Talk') ? 'mic' : 'ear' }));
		const story = s.story && el('p', 'story', s.story.text), storyActs = s.story?.buttons.length ? el('div', 'acts', ...s.story.buttons.map((b, i) => button('st' + i, b, { go: s.story!.buttons.filter((x) => x.style === 'primary').length === 1 }))) : null;
		// With room for it, everything stands on one line and the town keeps the height.
		if (wide) { if (story) words.prepend(story); if (storyActs) words.after(storyActs); return el('div', 'foot', keys); }
		return el('div', 'foot', story, storyActs, row, keys);
	});
	acts.set('menu', s.menu); if (s.key) acts.set('key', s.key.act); if (s.book) acts.set('book', s.book.act); acts.set('camera', s.camera); if (s.go) acts.set('go', s.go.act); acts.set('voice', v.act);
	refresh('act', s.actions); refresh('st', s.story?.buttons ?? []);

	part('hint', s.hint?.text ?? '', () => {
		if (!s.hint) return null;
		const b = document.createElement('button');
		b.type = 'button'; b.className = 'hint';
		b.append(el('span', '', s.hint.text), el('b', '', 'Got it'));
		b.onclick = () => acts.get('hint')?.();
		return b;
	});
	if (s.hint) acts.set('hint', s.hint.shut);
	// (in sixteenths: it is seen to be lower, never seen to move)
	const wax = s.candle ? Math.round(s.candle.left * 16) : -1;
	part('candle', String(wax), () => {
		if (wax < 0) return null;
		const b = document.createElement('button');
		b.type = 'button'; b.className = 'candle'; b.setAttribute('aria-label', 'Your candle');
		b.innerHTML = candleArt(wax);
		b.onclick = () => { b.classList.remove('lean'); void b.offsetWidth; b.classList.add('lean'); acts.get('candle')?.(); };
		return b;
	});
	if (s.candle) acts.set('candle', s.candle.touch);

	for (const k of ['faces', 'foot', 'note', 'hint', 'candle']) { const e = parts.get(k)?.e; if (e) order.push(e); }
	for (const e of order) if (!e.isConnected) h.append(e);
	if (moved) {
		// (kept in order: the faces first, the foot last)
		const fe = parts.get('faces')?.e, fo = parts.get('foot')?.e;
		if (fe && fo && fe.nextElementSibling !== fo) h.insertBefore(fe, fo);
		const foot = fo ? fo.offsetHeight : 0;
		// (what can be done here stands over the town, clear of the dock: neither moves for it)
		const over = fo?.querySelector<HTMLElement>('.acts.over')?.offsetHeight ?? 0;
		insets = { top: 0, bottom: foot + over, right: 0 };
		document.documentElement.style.setProperty('--foot', foot + over + 'px');
		if (fe) fe.style.marginBottom = over && f?.place === 'bottom' && !f.folded ? over + 'px' : '';
		if (fe && f) {
			if (f.place === 'side') { fe.style.maxHeight = viewH() - foot - 20 + 'px'; if (!f.folded) insets.right = fe.offsetWidth + 14; }
			else if (!f.folded) insets[f.place] += fe.offsetHeight;
		}
	}
	for (const k of ['hint', 'candle']) { const e = parts.get(k)?.e; if (e) e.style.bottom = insets.bottom + 10 + 'px'; }
	const note = parts.get('note')?.e;
	council(h, s);
	// (at the council it lies on the table itself, clear of every seat round it)
	if (note) {
		const on = s.council && table;
		note.classList.toggle('ontable', !!on);
		note.classList.toggle('brief', !!on && (on.ry < 84 || on.rx < 90));
		note.style.width = on ? Math.min(340, 2 * on.rx - 12) + 'px' : '';
		note.style.top = (on ? on.y : insets.top + 14) + 'px';
	}
	if (moved) { moved = false; size(); }
	return insets;
}

/** Where the council's table is, in pixels: the town's letters draw it there. */
export let table: { x: number; y: number; rx: number; ry: number } | null = null;
/** On a laptop there is room to see one another: the faces as large as they will go round the table without touching. */
export function bigCouncil(n: number, W: number, H: number, me: number) {
	for (let cam = 150; ; cam -= 6) {
		const more = cam - 66, p = seatPlaces(n, W - more, H - more, false, me, true), at = (i: number): [number, number] => { const [x, y] = p.at(i); return [x + more / 2, y + more / 2]; };
		// (a face in its frame, and under it a name and what they claim)
		const w = cam + 26, h = cam + 68, spots = Array.from({ length: n }, (_, i) => at(i));
		// (and the table keeps its room: the vote's window stands on it)
		const boxes = spots.map(([x, y]): Box => [x - cam / 2 - 8, y - cam / 2 - 8, x + cam / 2 + 8, y + cam / 2 + 58]);
		if (cam <= 60 || roomFor(boxes, W / 2, p.cy + more / 2, 230).r >= Math.min(190, H * 0.21) && !spots.some((a, i) => spots.some((b, j) => j > i && Math.abs(a[0] - b[0]) < w && Math.abs(a[1] - b[1]) < h))) return { cam, at, rx: p.rx, ry: p.ry, cy: p.cy + more / 2 };
	}
}
/**
 * Where the notes on a seat go: under its name, or beside it, clear of the face, wherever the whole table has the room; else over the
 * edge of the picture; and at a table so full that even that would cover a neighbour, behind a mark that opens on a tap.
 */
function notesWay(e: HTMLElement, foot: number, me: number): 'n-below' | 'n-beside' | 'n-over' | 'n-tap' {
	const seats = [...e.querySelectorAll<HTMLElement>(':scope>.seat')].map((d) => ({ f: d.querySelector('.frame')!.getBoundingClientRect(), n: d.querySelector('.name')!.getBoundingClientRect() }));
	const meet = (b: Box[]) => b.some((p, i) => b.some((q, j) => j > i && p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]));
	const mid = parseFloat(e.querySelector<HTMLElement>('.middle')!.style.top) + e.getBoundingClientRect().top;
	const boxes = (side: number, more: number): Box[] => seats.map(({ f, n }, i) => (i === me ? [f.left - 2, f.top - 3, f.right + 2, n.bottom] : [Math.min(f.left - 2, n.left, (f.left + f.right) / 2 - side), f.top - 3, Math.max(f.right + 2, n.right, (f.left + f.right) / 2 + side), n.bottom + more]));
	const below = boxes(36, e.classList.contains('roomy') ? 34 : 27);
	if (!meet(below) && below.every((b) => b[3] <= foot) && roomFor(below, viewW() / 2, mid, 230).r >= 62) return 'n-below';
	// (on the side away from the table)
	const beside = seats.map(({ f, n }, i): Box => { const left = (f.left + f.right) / 2 < viewW() / 2; return [Math.min(n.left, f.left - (i !== me && left ? 38 : 3)), f.top - 3, Math.max(n.right, f.right + (i !== me && !left ? 38 : 3)), n.bottom + (i === me ? 0 : 15)]; });
	if (!meet(beside) && beside.every((b) => b[0] >= 0 && b[2] <= viewW() && b[3] <= foot + 4)) return 'n-beside';
	const over = boxes(seats[0].f.width / 2 + 6, 14);
	return seats[0].f.width >= 50 && !meet(over) && over.every((b) => b[3] <= foot + 4) ? 'n-over' : 'n-tap';
}
let ringAt = '';
/** The room kept at the foot while the council sits, for the most it has had to hold: its seats stay put as buttons come and go. */
let kept = { at: '', foot: 0 };
function council(h: HTMLElement, s: HudState) {
	const c = s.council;
	if (!c) { part('council', '', () => null); table = null; ringAt = ''; kept.at = ''; return; }
	const at = viewW() + 'x' + viewH(), dock = parts.get('foot')?.e?.offsetHeight ?? 0;
	kept = { at, foot: Math.max(kept.at === at ? kept.foot : viewH() < 640 ? 0 : dock + 74, insets.bottom) };
	const low = kept.foot;
	const tiny = viewH() - insets.top - low < 440, top = insets.top + 6, H = viewH() - insets.top - low - 12, n = c.seats.length, many = n > 11 || (n > 9 && viewW() < 370);
	const roomy = viewW() >= 900 && H >= 480, W = Math.min(viewW() - 2 * insets.right, roomy ? 1180 : 860);
	const sign = JSON.stringify([top, H, W, c.me, c.seats.map((q) => [q.id, q.name, q.dead])]);
	if (sign !== ringAt) {
		ringAt = sign;
		const high = roomy ? Math.min(H, 900) : Math.min(H, Math.max(420, n * 62, Math.min(560, W * 0.62))), y0 = top + (H - high) * (viewW() < 900 ? 0.2 : 0.4);
		const { cam, at, rx, ry, cy } = roomy ? bigCouncil(n, W, high, c.me) : { cam: 0, ...seatPlaces(n, W, high, many, c.me) };
		table = { x: viewW() / 2, y: y0 + cy, rx: Math.max(50, rx - (cam ? cam / 2 + 26 : tiny ? 34 : many ? 46 : 58)), ry: Math.max(tiny ? 34 : 50, ry - (cam ? cam / 2 + 46 : tiny ? 44 : many ? 58 : 74)) };
		part('council', sign, () => {
			const e = el('div', 'council' + (cam ? ' roomy' : many ? ' many' : '') + (tiny ? ' tiny' : '') + (tiny && H < 300 ? ' flat' : ''));
			e.style.top = y0 + 'px'; e.style.height = high + 'px';
			if (cam) e.style.setProperty('--cam', cam + 'px');
			c.seats.forEach((q, i) => {
				const [x, y] = at(i), d = el('div', 'seat');
				d.dataset.id = q.tile.id;
				d.style.left = viewW() / 2 - W / 2 + x + 'px'; d.style.top = y + 'px';
				d.append(el('span', 'dressed', el('span', 'frame', document.createElement('canvas'))), el('span', 'name', q.name), el('span', 'tray'));
				d.onclick = () => { if (!e.classList.contains('n-tap')) return acts.get('seat' + i)?.(); for (const o of e.querySelectorAll('.seat.peek')) if (o !== d) o.classList.remove('peek'); d.classList.toggle('peek'); };
				if (x < W / 2) d.classList.add('west'); if (x < 110) d.classList.add('l'); else if (x > W - 110) d.classList.add('r');
				e.append(d);
			});
			const m = el('div', 'middle'); m.style.top = cy + 'px';
			e.append(m);
			h.prepend(e);
			return e;
		});
	}
	const e = parts.get('council')!.e!, noted = c.seats.some((q) => q.worn);
	if (e.dataset.way !== String(noted)) { e.dataset.way = String(noted); e.classList.remove('n-below', 'n-beside', 'n-over', 'n-tap'); if (noted) e.classList.add(notesWay(e, viewH() - low, c.me)); }
	const way = /n-(over|beside)/.test(e.className) ? 'over' : 'under';
	e.classList.toggle('taps', !!c.tap);
	c.seats.forEach((q, i) => acts.set('seat' + i, () => c.tap?.(q.seat)));
	c.seats.forEach((q, i) => {
		const d = e.querySelectorAll<HTMLElement>(':scope>.seat')[i];
		const cls = ['seat', q.dead ? 'gone' : '', q.worn?.trust ?? '', q.worn?.known ? 'evilknown' : '', q.nominee ? 'nominee' : '', q.counted ? 'counted' : '', q.at ? 'at' : ''].filter(Boolean).join(' ') + ['talking', 'noted', 'west', 'l', 'r', 'peek'].filter((k) => d.classList.contains(k)).map((k) => ' ' + k).join('');
		if (d.className !== cls) d.className = cls;
		const notes = way + JSON.stringify(q.worn ?? {});
		if (d.dataset.notes !== notes) {
			d.dataset.notes = notes;
			const on = d.querySelector<HTMLElement>('.dressed')!;
			for (const x of [...on.children].slice(1)) x.remove();
			const tray = d.querySelector<HTMLElement>('.tray')!, w = q.worn, all = w ? notesOver(w) : [], pics = all.filter((x) => x.classList.contains('also'));
			on.append(...all.filter((x) => way === 'over' || !pics.includes(x)));
			// (what they claim, and who you think they are, beside their name)
			tray.replaceChildren(...(way === 'over' ? [] : pics.filter((x) => x.classList.contains('claim'))), ...(w?.says ? [el('span', 'says', w.says)] : []), ...(way === 'over' ? [] : pics.filter((x) => x.classList.contains('think'))));
			d.classList.toggle('noted', !!tray.childElementCount);
		}
		const mark = q.up ? '\u2191' : q.nominee ? '!' : q.dead ? '\u2020' : '', pic = markOf(mark);
		let b = d.querySelector<HTMLElement>('.badge');
		if (!mark) b?.remove();
		else { if (!b) { b = el('span', 'badge'); d.append(b); } if (b.dataset.mark !== mark) { b.dataset.mark = mark; b.replaceChildren(pic ? drawSign(pic) : mark); b.className = 'badge' + (pic ? ' ' + pic : q.nominee ? ' red' : ''); } }
	});
	const m = e.querySelector<HTMLElement>('.middle')!, lines = table && table.ry < 90 && c.lines.length ? [c.lines.join(' \u00b7 ')] : c.lines.flatMap((l) => l.split(' \u00b7 ')), says = [c.name, c.clock, ...lines].join('\n');
	if (m.dataset.says !== says) {
		m.dataset.says = says;
		m.replaceChildren(...(c.name ? [el('b', '', c.name)] : []), ...(c.clock ? [el('strong', '', c.clock)] : []), ...lines.map((l) => el('span', 'small', l, el('br'))));
	}
	layHand('council', e, viewW() / 2, parseFloat(e.querySelector<HTMLElement>('.middle')!.style.top), c.seats.map((_, i) => { const d = (e.querySelectorAll<HTMLElement>(':scope>.seat')[i]).style; return [parseFloat(d.left), parseFloat(d.top)]; }), c.hand ?? idleHand(c.seats.length));
}

/** Paint every live face, in the frames near you and round the council. */
export function paintFaces(tiles: Tile[]) {
	if (!host || host.hidden) return;
	const by = new Map(tiles.map((t) => [t.id, t]));
	for (const e of host.querySelectorAll<HTMLElement>('.tile,.council .seat')) {
		const t = by.get(e.dataset.id!), c = e.querySelector('canvas')!, close = !e.classList.contains('tile');
		if (!t) continue;
		e.classList.toggle('talking', t.talking);
		e.classList.toggle('asking', !!t.asking);
		const label = t.kind === 'blank' && t.note ? t.note : t.name, name = e.lastElementChild as HTMLElement;
		if (!close && name.textContent !== label) name.textContent = label;
		const still = t.kind === 'video' ? '' : JSON.stringify([t.rig, t.who, t.kind, t.frame, t.at]);
		if (still && c.dataset.still === still) continue;
		c.dataset.still = still;
		c.style.opacity = String(t.kind === 'blank' && !close ? 0.5 : 0.45 + 0.55 * Math.min(1, t.near * 1.5));
		const S = 216, g = c.getContext('2d')!, v = t.video;
		if (c.width !== S) { c.width = S; c.height = S; }
		const vw = v ? ('videoWidth' in v ? v.videoWidth : v.width) : 0, vh = v ? ('videoHeight' in v ? v.videoHeight : v.height) : 0;
		if (t.kind === 'video' && v && vw) {
			const r = crop(vw, vh, 1);
			g.save();
			if (t.mirror) { g.translate(S, 0); g.scale(-1, 1); }
			g.drawImage(v, r.sx, r.sy, r.sw, r.sh, 0, 0, S, S);
			g.restore();
		} else drawFace(g, S, { who: t.who, rig: t.rig, frame: t.kind === 'letters' ? t.frame : undefined, at: t.at });
	}
}

// ---- the walkers ------------------------------------------------------------------------------------

export interface Walker { id: string; name: string; x: number; y: number; who: Who; me: boolean; talking: boolean; mate: boolean; named: boolean; near: number; glyph: string; /** The square of the town they stand on: when it changes, they step. */ cx: number; cy: number; /** Where on it they are drawn, on their way there. */ sx: number; sy: number }
/** Someone off the edge: where on it, which way they are, and which letter arrow if they are a floor away. */
export interface Marker { x: number; y: number; angle: number; level: number; who: Who; name: string; mate: boolean }

const dpr = () => Math.min(3, devicePixelRatio || 1);
function size() {
	const k = dpr(), w = Math.round(viewW() * k), h = Math.round(viewH() * k);
	if (folk!.width === w && folk!.height === h) return;
	folk!.width = w; folk!.height = h;
	folk!.style.width = viewW() + 'px'; folk!.style.height = viewH() + 'px';
}

/** How tall people stand, in squares: near enough that a block of them is whole dots of the screen. */
const TALL = 1.5;
const tallness = (s: number) => { const b = (TALL * s) / 24, n = Math.round(b); return n > 0 && Math.abs(n - b) / b < 0.2 ? n * 24 : TALL * s; };
/** A glyph's figure there: an edge round it instead of a dark square behind. */
const STANDING = { ...MANNER, plate: 0, edge: 0.045, edgeInk: 0.95 };
const gaits = new Map<string, Gait>();
/** Draw everyone in sight: (x, y) is the middle of the square they stand on, `cell` its size, in pixels. Says whether anyone is mid-stride. */
export function paintFolk(folks: Walker[], marks: Marker[], /** A square of ground: its width, and how deep it looks. */ cell: { w: number; d: number }, now = performance.now(), /** What is drawn on the ground first, and over everyone last: the canvas's own pixels are `k` to one of the page's. */ ground?: (g: CanvasRenderingContext2D, k: number) => void, over?: (g: CanvasRenderingContext2D, k: number) => void, /** Paint again what stands before someone just drawn. */ before?: (g: CanvasRenderingContext2D, q: Walker) => void): boolean {
	if (!folk || !host || host.hidden) return false;
	let walking = false;
	const g = folk.getContext('2d')!, k = dpr(), s = cell.w * k, deep = cell.d * k, tall = tallness(s), taken: [number, number, number, number][] = [];
	g.setTransform(1, 0, 0, 1, 0, 0);
	g.clearRect(0, 0, folk.width, folk.height);
	ground?.(g, k);
	const R = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
	for (const q of [...folks]
		// (from the back to the front; you before whoever is level with you)
		.sort((a, b) => a.y - b.y || Number(a.me) - Number(b.me))) {
		const x = q.x * k, y = q.y * k;
		// They stand on their square: the feet are where they are.
		const feet = y + deep * 0.3;
		if (q.me || q.mate) {
			// Corners about you, and about the one you are meeting.
			const w = s * 1.16, h = deep * 1.16, u = Math.max(1, Math.round(s / 20)), c = q.mate ? '#e8be60' : '#fff7e5', len = w * 0.26;
			for (const [cx, sx] of [[x - w / 2, 1], [x + w / 2, -1]]) for (const [cy, sy] of [[y - h / 2, 1], [y + h / 2, -1]]) { R(sx > 0 ? cx : cx - len, sy > 0 ? cy : cy - u, len, u, c); R(sx > 0 ? cx : cx - u, sy > 0 ? cy : cy - len, u, len, c); }
		}
		const { gait, stride, swing, busy } = gaitOf(gaits.get(q.id), q.cx, q.cy, q.sx, q.sy, now);
		gaits.set(q.id, gait);
		if (busy) walking = true;
		// Their shadow; a colour's second wearer stands on a patch of their second colour.
		const twin = q.who.plated && !q.who.st && !q.who.dead, rx = s * 0.33, dot = Math.max(1, Math.round(tall / 24));
		for (const [ink, more] of twin ? [[trimOf(q.who.colour), dot * 1.5], ['rgba(10,8,6,.55)', 0]] as const : [['rgba(10,8,6,.5)', 0]] as const) { g.fillStyle = ink; g.beginPath(); g.ellipse(x, feet - dot, rx + more, rx * 0.4 + more, 0, 0, 2 * Math.PI); g.fill(); }
		g.globalAlpha = q.who.dead ? 0.85 : 1;
		drawWalker(g, x, feet, tall, q.who, q.glyph, { stride, swing, talking: q.talking, way: gait.way, tall: true }, STANDING);
		g.globalAlpha = 1;
		before?.(g, q);
		taken.push([x - s / 2, feet - tall, s, tall]);
	}
	// Names: over them, else under; where neither is clear, the nearer one's is kept.
	const u = Math.max(1, Math.round(k)), fs = Math.max(12, Math.min(15, cell.w * 0.56)) * k * MANNER.name;
	g.textBaseline = 'middle'; g.textAlign = 'center';
	// (in a crowd only the nearest few, those who speak, and whoever was asked for; and none so close to another that they read as one)
	const few = new Set([...folks].filter((q) => !q.me && q.near > 0).sort((a, b) => b.near - a.near).slice(0, 6)), air = 3 * u;
	const hits = (r: number[]) => taken.some((b) => r[0] - air < b[0] + b[2] && r[0] + r[2] + air > b[0] && r[1] < b[1] + b[3] && r[1] + r[3] > b[1]);
	for (const q of [...folks].sort((a, b) => Number(b.named) - Number(a.named) || Number(b.talking) - Number(a.talking) || b.near - a.near)) {
		if (q.me && !q.named || !q.named && (q.near <= 0 || !few.has(q) && !q.talking)) continue;
		g.font = `700 ${q.named ? fs * 1.15 : fs}px "Grimoire Sans",Recursive,system-ui,sans-serif`;
		const text = q.name + (q.who.dead ? q.named ? ' (dead)' : ' \u2020' : ''), w = g.measureText(text).width + 10 * u, h = (q.named ? fs * 1.15 : fs) + 7 * u, mid = q.y * k;
		const x = Math.max(2, Math.min(folk.width - w - 2, q.x * k - w / 2)), over = mid + deep * 0.3 - tall - h - u - (q.who.look?.hat && q.who.look.hat !== 'none' ? tall * 0.1 : 0);
		const at = [over, mid + deep / 2 + 3 * u, over - h * 0.9].map((y) => [x, y, w, h]).find((r) => !hits(r)) ?? (q.named ? [x, over, w, h]
			// (somebody right beside you is always named: beside them, or higher up, where there is room)
			: q.near > 0.6 ? [[q.x * k + s * 0.55, mid - h / 2, w, h], [q.x * k - s * 0.55 - w, mid - h / 2, w, h], [x, over - h * 1.9, w, h], [x, mid + deep / 2 + 4 * u + h, w, h]].find((r) => r[0] > 0 && r[0] + w < folk!.width && !hits(r)) ?? null : null);
		if (!at) continue;
		taken.push(at as [number, number, number, number]);
		g.globalAlpha = q.named ? 1 : 0.7 + 0.3 * q.near;
		const quiet = !q.named && MANNER.slip < 1, full = g.globalAlpha;
		if (quiet) g.globalAlpha = full * MANNER.slip;
		plate(g, at[0], at[1], w, h, q.named ? '#ece5d4' : '#1b1512', 2 * u);
		g.globalAlpha = full;
		// (a quiet name is in their colour, with no rule under it)
		if (!quiet) R(at[0] + 2 * u, at[1] + h - 2 * u, w - 4 * u, 2 * u, q.who.colour);
		// (a colour's second wearer has a rule of their second colour, as under their picture)
		if (q.who.plated && !q.who.st) R(at[0] + 2 * u, at[1] + h - 2 * u, w - 4 * u, 2 * u, trimOf(q.who.colour));
		g.fillStyle = q.named ? '#241c17' : q.who.dead ? '#e4ddcf' : quiet ? mix(q.who.colour, '#fff7e5', 0.55) : '#fff7e5';
		g.fillText(text, at[0] + w / 2, at[1] + h / 2);
		g.globalAlpha = 1;
	}
	for (const m of marks) {
		const s = 26 * k, x = m.x * k, y = m.y * k, hue = m.mate ? '#e8be60' : m.who.colour;
		// A small arrow pointing the way, from behind a plate with their head (or letter) on it.
		g.save(); g.translate(x, y);
		if (m.level) g.rotate(m.level > 0 ? -Math.PI / 2 : Math.PI / 2); else g.rotate(m.angle);
		g.fillStyle = hue; g.beginPath(); g.moveTo(s * 0.86, 0); g.lineTo(s * 0.4, -s * 0.36); g.lineTo(s * 0.4, s * 0.36); g.closePath(); g.fill();
		g.restore();
		drawToken(g, x, y, s * 0.92, { ...m.who, colour: hue }, m.who.st ? '\u263C' : m.name[0]?.toUpperCase() ?? '?', m.mate);
	}
	over?.(g, k);
	return walking;
}

/** The name of a thing in the town, on a small slip over it: (x, y) is the middle of its square, in the canvas's pixels. */
/** What somebody within hearing is saying, on a slip of paper over their head. */
export function paintSaid(g: CanvasRenderingContext2D, text: string, x: number, y: number, s: number, k: number, fade: number) {
	const u = Math.max(1, Math.round(k)), fs = 14 * k, lines: string[] = [];
	g.save(); g.globalAlpha = Math.max(0, Math.min(1, fade));
	g.font = `500 ${fs}px "Grimoire Sans",Recursive,system-ui,sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
	for (const w of text.split(' ')) { const at = lines.length - 1, more = at >= 0 ? `${lines[at]} ${w}` : w; if (at >= 0 && g.measureText(more).width <= 210 * k) lines[at] = more; else lines.push(w); }
	const lh = fs * 1.25, w = Math.max(...lines.map((l) => g.measureText(l).width)) + 18 * u, h = lines.length * lh + 11 * u;
	const x0 = Math.max(4 * u, Math.min(g.canvas.width - w - 4 * u, x - w / 2)), y0 = Math.max(4 * u, y - s * 1.75 - h);
	plate(g, x0, y0, w, h, '#ece5d4', 2 * u);
	g.fillStyle = '#ece5d4'; g.fillRect(Math.round(x - 3 * u), Math.round(y0 + h), 6 * u, 3 * u);
	g.fillStyle = '#241c17'; lines.forEach((l, i) => g.fillText(l, x0 + 9 * u, y0 + 5 * u + lh * (i + 0.5)));
	g.restore();
}

export function paintSign(g: CanvasRenderingContext2D, text: string, x: number, y: number, s: number, k: number) {
	const u = Math.max(1, Math.round(k)), fs = 14 * k;
	g.font = `700 ${fs}px "Grimoire Sans",Recursive,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
	const w = g.measureText(text).width + 16 * u, h = fs + 11 * u, x0 = Math.max(4 * u, Math.min(g.canvas.width - w - 4 * u, x - w / 2)), y0 = y - s * 0.62 - h;
	plate(g, x0, y0, w, h, '#ece5d4', 2 * u);
	g.fillStyle = '#a8883f'; g.fillRect(Math.round(x0 + 3 * u), Math.round(y0 + h - 4 * u), Math.round(w - 6 * u), u);
	g.fillStyle = '#ece5d4'; g.fillRect(Math.round(x - 3 * u), Math.round(y0 + h), 6 * u, 3 * u);
	g.fillStyle = '#241c17'; g.fillText(text, x0 + w / 2, y0 + h / 2 - u);
}
