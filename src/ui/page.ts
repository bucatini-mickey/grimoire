/**
 * page.ts - the Storyteller's night and day as a page of real controls, in the look of controls.ts. It is
 * given the same rows the book is painted from (ascii.ts), each saying what it is (Row.plain), and lays them
 * out as headings, words, buttons, fields and the circle of seats: so every ability, however rare, is here
 * with nothing written twice. Rows it cannot read are left to the painter: showPage says so by returning false.
 *
 * It lies over the painted page, which goes on being drawn beneath it.
 */
import { HAND_STYLES, idleHand, layHand } from './votehand.ts';
import { sign, signOf } from './marks.ts';
import { lowHeight, railWidth, sideWidth, take, taken } from './view.ts';
import { deskbound, keyName, showKeys } from './keys.ts';
import { pageTurned } from './onetap.ts';
import { as, beasts, isButton, portraitOf, seatInk, theTerm } from './ascii.ts';
import type { Button, CircleSeat, Worn, Plain, Row, Text, Tone } from './ascii.ts';
import { groundOf } from './backdrop.ts';
import type { Ground } from './backdrop.ts';
import { ICONS, answer, controlFaces, controlStyles, inkStyles } from './controls.ts';
import type { IconName } from './controls.ts';
import { STONE } from './emblem.ts';
import { cupRing, initial } from './leaf.ts';
import { ivy } from './ivy.ts';
import { seatAngle } from './pov.ts';
import { breakable } from './sheet.ts';

export interface PageOptions {
	/** Vellum by day, dark by night. */
	day: boolean;
	/** The ground behind a character's portrait. */
	team: (id: string) => string | undefined;
	/** What a clock reads now. */
	clock: (timer: string) => string | null;
	/** Which step of the game this is: a new one is shown from its top. */
	place: string;
	/** Shuts what is open over the page (a tapped seat). */
	shut: () => void;
	/** Whose page it is: the book's own lies over the village's where both are up. */
	owner?: 'book' | 'village';
	/** A sheet over what is behind it (the town), not a page of its own. */
	sheet?: boolean;
	/** A leaf of the book itself (before a game): ivy up its margins, and the beasts of this look at its foot. */
	leaf?: { theme: string; seed: string };
	/** A page put in a player's hands: one leaf, its words in the middle, the ways off it at the foot. */
	card?: boolean;
	/** Beside the town, or under it, with the town still in use. */
	dock?: 'side' | 'low';
	/** A player's own page beside the town: narrow, everything on it in reach at once. */
	rail?: boolean;
	/** The heading its right-hand page begins with, where it has two (else they are made even). */
	turn?: string;
	/** A book no wider than its two pages need. */
	snug?: boolean;
	/** Makes a docked page the whole screen, or puts it back. */
	size?: () => void;
}

const STYLES = `
#clean{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;overflow:hidden}
#clean[hidden]{display:none}
#clean .top{flex:none;display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;border-bottom:4px solid var(--rule)}
#clean .top .title{flex:1;font-size:32px;overflow-wrap:normal}
#clean .top button{padding:0 11px 4px;font-size:15px;min-height:48px}
#clean .btns.both:has(>.go):has(>.quiet){display:flex;flex-wrap:nowrap}#clean .btns.both:has(>.go)>.quiet{flex:none}#clean .btns.both>.go:not(:only-child){flex:1 1 0}
@media (max-width:479px){#clean .top:has(button:nth-of-type(4)) .title{font-size:25px;white-space:nowrap}#clean .top:has(button:nth-of-type(4)){gap:5px}#clean .top:has(button:nth-of-type(4)) button{padding:0 8px 4px;font-size:14px}}
#clean .dock:not(.next) .btns.both{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#clean .dock:not(.next) .btns.both:has(>:nth-child(3):last-child){grid-template-columns:1fr 1fr 1fr}
#clean .dock:not(.next) .btns.both.line{display:flex;flex-wrap:nowrap;gap:8px}#clean .dock:not(.next) .btns.both.line>button{flex:1 1 auto;min-width:0;padding-left:6px;padding-right:6px}
#clean.leaf{--vine:24px}
#clean.leaf .body{padding-left:calc(16px + var(--vine));padding-right:calc(16px + var(--vine))}
#clean .ivy{position:absolute;left:0;bottom:0;image-rendering:pixelated;pointer-events:none}
#clean .ivy{z-index:1}
#clean .beasts{margin-top:auto;padding-top:26px;display:flex;justify-content:space-evenly;align-items:flex-end;border-bottom:4px solid #5a6e3c;pointer-events:none}
#clean .beasts canvas{image-rendering:pixelated;display:block}
#clean.leaf .top,#clean.leaf .dock{padding-left:calc(16px + var(--vine));padding-right:calc(16px + var(--vine))}
#clean.leaf .in{min-height:100%}
/* the book's own opening, as a scribe sets it: a painted initial at the left, what follows run on beside it and then under it */
#clean .bookhead{display:block;text-align:left}
#clean .bookhead::after{content:'';display:block;clear:both}
#clean .bookhead svg{float:left;width:96px;height:auto;margin:3px 14px 6px 0}
#clean .bookhead i{display:block;font:600 15px/1.3 var(--sans);color:var(--red);margin-bottom:6px}
#clean .bookhead b{display:block;font:700 46px/1.02 var(--title);color:var(--bright);margin-bottom:6px}
#clean .bookhead span{font:500 19px/1.42 var(--title);color:var(--ink)}
#clean .bookhead em{display:block;clear:both;height:10px;margin-top:12px;background:var(--ruled) 0 50%/auto 9px repeat-x;image-rendering:pixelated}
/* where a part begins, its first letter painted and let down into the lines */
#clean .drop svg{float:left;height:3.05em;width:auto;margin:.24em .5em 0 0}
#clean .unseen{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#clean .drop::after{content:'';display:block;clear:both}
#clean section:nth-of-type(even)>h2::first-letter{color:var(--blue)}
#clean{--blue:#8fb2ea}#clean[data-day]{--blue:#2f5288}
#clean button.door{display:flex;align-items:center;gap:14px;text-align:left;width:100%;padding:10px 14px 15px 10px;min-height:88px}
#clean button.door svg.initial{flex:none;width:auto;height:62px}
#clean button.door span{flex:1;min-width:0;font:700 25px/1.1 var(--title)}
#clean button.door small{display:block;font:400 15px/1.35 var(--sans);margin-top:5px}
#clean .doors{display:grid;gap:12px}
#clean .code{align-self:center;font:800 44px/1 var(--sans);letter-spacing:.22em;padding:14px 8px 14px 24px;color:var(--bright);background:var(--field);box-shadow:inset 0 0 0 4px var(--gold);clip-path:var(--notch);user-select:all}
#clean .portrait{align-self:center;padding:7px;background:#a8883f;clip-path:polygon(0 26%,8% 13%,22% 4%,50% 0,78% 4%,92% 13%,100% 26%,100% 100%,0 100%)}
#clean .portrait .pic{width:192px;height:192px;clip-path:polygon(0 24%,8% 11%,22% 3%,50% 0,78% 3%,92% 11%,100% 24%,100% 100%,0 100%)}
#clean .badge-row{display:flex;align-items:center;gap:14px}
#clean .badge-row b{font:700 28px/1.1 var(--title);color:var(--bright)}
#clean canvas.stone{flex:none;width:60px;height:60px;image-rendering:pixelated;clip-path:var(--notch2)}
#clean button.entry canvas.stone{width:44px;height:44px;margin:-2px 0}
#clean i.switch{flex:none;width:52px;height:28px;background:var(--field);box-shadow:inset 0 0 0 3px var(--dim);position:relative;clip-path:var(--notch2)}
#clean i.switch::after{content:"";position:absolute;top:6px;left:6px;width:18px;height:16px;background:var(--dim);transition:transform .12s}
#clean [aria-checked="true"] i.switch{background:var(--gold);box-shadow:inset 0 0 0 3px #6b4a10}
#clean [aria-checked="true"] i.switch::after{transform:translateX(22px);background:#1b1512}
@media (prefers-reduced-motion:reduce){#clean i.switch::after{transition:none}}
#clean .chips{display:flex;flex-wrap:wrap;gap:6px}
#clean .chips button{width:44px;min-height:44px;padding:0;box-shadow:none}
#clean .chips button[aria-pressed="true"]{box-shadow:inset 0 0 0 4px #fff7e5,inset 0 0 0 7px #1b1512}
#clean .seg{display:flex;flex-wrap:wrap;gap:4px}#clean .seg button{flex:1 1 auto}
#clean .beside{display:flex;gap:10px}#clean .beside>button{flex:1 1 0;min-width:0}
#clean button.tick .pic{width:36px;height:36px;margin:0 0 0 -4px}#clean button.tick:has(.pic){gap:8px;padding-left:10px;padding-right:4px;font-size:14px}
@media (min-width:700px){#clean.leaf .in{max-width:46rem}#clean .doors{grid-template-columns:1fr 1fr}#clean.leaf .top>*{position:relative}}
#clean .body{position:relative;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px 16px 24px}
#clean .in{max-width:40rem;margin:0 auto;display:flex;flex-direction:column;gap:12px}
#clean section{display:flex;flex-direction:column;gap:12px;border-top:3px solid var(--rule);padding-top:12px}
#clean .in>section:first-child,#clean .ring+section,#clean .rest>section:first-child{border-top:0;padding-top:0}
#clean h2{font:700 25px/1.15 var(--title);color:var(--bright);margin:0;overflow-wrap:anywhere}
#clean p{margin:0;overflow-wrap:anywhere;white-space:pre-line}
#clean .t-dim{color:var(--dim);font-size:15px}
#clean .t-gold{color:var(--bright);font-weight:700;font-size:18px}
#clean .t-evil,#clean .t-rubric,#clean .t-poison{color:var(--bad);font-weight:700}
#clean .t-good{color:var(--good);font-weight:700}
#clean .t-drunk{color:var(--good)}
#clean .btns{display:flex;flex-wrap:wrap;gap:10px}
#clean .btns>button{flex:1 1 auto}
#clean .btns>button.go{flex:1 1 100%}
#clean .btns.names{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr))}
#clean .btns.names>button{padding:0 6px 4px;overflow:hidden;text-overflow:ellipsis}
#clean .btns.pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:8px}
#clean .btns.pics>button{display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 4px 10px;font-size:14px;hyphens:manual}
#clean .btns .pic,#clean .btns .letter{width:48px;height:48px}
#clean .letter{background:var(--rule);color:var(--ink)}
#clean button.quiet{background:rgba(150,128,96,.24);box-shadow:inset 0 -5px 0 rgba(150,128,96,.22)}
#clean button.danger{color:var(--bad)}
#clean button.danger.go{color:#fff7e4}
#clean button.split{background:linear-gradient(90deg,#e8be60 50%,#a8392c 50%);box-shadow:none;color:#fff7e5;text-shadow:0 0 3px #000,0 0 3px #000}
#clean button.target{background:#a8392c;box-shadow:inset 0 -5px 0 #742018;color:#fff7e4}
#clean button.true:not([aria-pressed]){box-shadow:inset 0 0 0 4px #c99a3c}
#clean .line{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
#clean .line>canvas{flex:none}
#clean .line>span:first-child,#clean .line>canvas+span{flex:1 1 7em}
#clean .stepper{display:flex;align-items:center;gap:8px}
#clean .ticker{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--dim)}
#clean .ticker b{font-size:34px;line-height:1;font-weight:800;color:var(--bright);font-variant-numeric:tabular-nums}
#clean button.entry{display:flex;align-items:center;gap:12px;text-align:left;padding:10px 14px 14px;width:100%}
#clean button.entry span{flex:1;min-width:0}
#clean button.entry small{display:block;font-weight:400;font-size:14px;margin-top:3px;line-height:1.35}
#clean button.answer{display:block;width:100%;text-align:left;padding:10px 14px 15px;font-size:18px;line-height:1.3}
#clean button.answer small{display:block;font-weight:400;font-size:14px;line-height:1.35}
#clean button.answer small.tag{font-weight:700;margin-bottom:3px}
#clean button.tick{display:flex;align-items:center;gap:10px;text-align:left;flex:1 1 45%}
#clean button.tick i{flex:none;width:18px;height:18px;border:3px solid currentColor}
#clean button.tick[aria-pressed="true"] i{background:currentColor}
#clean label{display:flex;flex-direction:column;gap:6px;font-weight:700;font-size:15px;color:var(--dim)}
#clean pre{margin:0;overflow:auto;font:700 14px/1.6 ui-monospace,"Cascadia Mono",Consolas,Menlo,monospace}
#clean .steps{display:flex;gap:6px;flex-wrap:wrap}
#clean .steps i{width:14px;height:14px;background:var(--up)}
#clean .steps i.done{background:var(--rule);opacity:.6}
#clean .steps i.now{background:#d4543f;width:28px}
#clean .hands{display:flex;flex-wrap:wrap;gap:6px}
#clean .hands span{padding:4px 9px;background:var(--rule);font-weight:700;font-size:14px}
#clean .hands .up{background:#e8be60;color:#1b1512}
#clean .hands .now{background:#a8392c;color:#fff7e4}
#clean .hands .none{opacity:.55;text-decoration:line-through}
#clean .dock{max-height:52vh;max-height:52dvh;overflow:auto}
#clean .rest{width:100%}
#clean .answer .more{display:block;margin-top:4px}
#clean .dock.next{flex-direction:row;flex-wrap:wrap;align-items:center;gap:8px 12px}
#clean .dock.next>*{flex:1 1 100%}
#clean .dock.next>h2::after,#clean .told h2::after{display:none}
#clean .dock.next>h2{flex:1 1 auto;font-size:26px}
#clean .dock.next>.steps,#clean .dock.next>.ticker{flex:0 1 auto}
#clean .dock.next>.ticker{font-size:0}
#clean .dock.next>.ticker b{font-size:28px}
#clean .dock .btns>button.answerhand{flex:1 1 40%;min-height:76px;font-size:21px}
#clean .panel{max-width:40rem}
#clean .panel section,#clean .dock section{border:0;padding:0}
#clean .in:has(.told){min-height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center}
/* what is told to everyone: a plaque with a ribbon across it, hung over the whole book */
#clean section.told{position:relative;flex:none;box-sizing:border-box;width:min(100%,38rem);margin:26px auto;padding:0 28px 34px;border:0;text-align:center;align-items:center;gap:14px;background:linear-gradient(var(--plaque),var(--plaque)) padding-box;box-shadow:0 0 0 3px #6d4a1f,0 0 0 7px #c4964a,0 0 0 10px #6d4a1f,0 14px 26px 6px rgba(0,0,0,.35);--plaque:#241c15}
#clean[data-day] section.told{--plaque:#f8efd8}
#clean section.told::before{content:'';position:absolute;inset:-17px;pointer-events:none;background:linear-gradient(#c4964a,#c4964a) 0 0/20px 20px,linear-gradient(#c4964a,#c4964a) 100% 0/20px 20px,linear-gradient(#c4964a,#c4964a) 0 100%/20px 20px,linear-gradient(#c4964a,#c4964a) 100% 100%/20px 20px,linear-gradient(#6d4a1f,#6d4a1f) 6px 6px/8px 8px;background-repeat:no-repeat}
#clean section.told::after{content:'';position:absolute;inset:9px;border:2px solid #c4964a;opacity:.55;pointer-events:none}
#clean .told h2{position:relative;z-index:1;box-sizing:border-box;width:calc(100% + 84px);max-width:calc(100vw - 20px);margin:-16px -42px 6px;padding:13px 34px 15px;font-size:40px;line-height:1.05;color:#fff1dc!important;-webkit-text-fill-color:#fff1dc;background:#a8392c!important;background-clip:border-box!important;clip-path:polygon(0 0,100% 0,calc(100% - 18px) 50%,100% 100%,0 100%,18px 50%)}
#clean .told h2:not(:first-child){margin-top:14px}
#clean .told h2,#clean .told h2 *,#clean .told h2::first-letter{color:#ffe08a!important;-webkit-text-fill-color:#ffe08a}
@media (max-width:640px){#clean section.told{width:calc(100% - 24px);padding:0 18px 26px}#clean .told h2{width:calc(100% + 56px);margin-left:-28px;margin-right:-28px;font-size:32px}}
#clean .told .huge{font-size:34px;line-height:1.15;font-weight:800;color:var(--bright)}
#clean .told p{font-size:19px}
#clean .panel>button.x{position:absolute;right:12px;top:10px}
#clean .panel h2{padding-right:60px;min-height:44px;font-size:34px}
#clean .seat .under.gold{color:var(--gold)}
#clean .seat.evilknown .name{margin-top:5px}
#clean .seat.evilknown .frame,#clean .worn.evilknown .frame{--line:#8d1524;box-shadow:0 0 0 3px #8d1524}
#clean .also .pic,#clean .big .seat .also .pic,#clean .many .seat .also .pic{width:22px;height:22px}#clean .also .letter{width:22px;height:22px;font-size:14px}
#clean .seat.suspect .frame,#clean .worn.suspect .frame{--line:#c8402f}#clean .seat.trust .frame,#clean .worn.trust .frame{--line:#4a80ba}
#clean .worn .frame{--line:var(--rule);display:block;padding:3px;background:var(--line);clip-path:var(--notch)}
#clean .worn .pic,#clean .worn .frame .letter{width:44px;height:44px;font-size:22px;display:grid;place-items:center}
#clean .worn .dressed{flex:none!important}#clean .worn .dressed span{flex:none}#clean .worn .also .pic{width:22px;height:22px}
#clean .slots{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#clean button.slot{display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 6px 14px;text-align:center;min-width:0}
#clean button.slot small{display:block;font-weight:400;font-size:14px;margin-bottom:2px}
#clean button.slot .pic,#clean button.slot .letter{width:72px;height:72px;font-size:34px;display:grid;place-items:center;clip-path:var(--notch2)}
#clean button.tick small{display:block;font-weight:400;font-size:12.5px;line-height:1.2}
#clean .seat.now .frame{--line:#e8be60;box-shadow:0 0 0 5px #a8392c;transform:scale(1.18)}
#clean .seat.now .name{background:#a8392c;color:#fff7e4;padding:1px 7px;margin-top:8px}
#clean .seat.off{opacity:.45}
#clean .middle b{color:var(--bright)}
#clean .middle .small{font-size:15px}
#clean .bar{border-top:0}
#clean.sheet{background:none}
#clean.sheet .panel{gap:12px;display:flex;flex-direction:column}
#clean .panel .head .title{font-size:36px}
#clean .canvases{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
#clean .canvases canvas{clip-path:var(--notch2);display:block}
#clean .canvases .capped canvas{margin:0 auto}
#clean .canvases .mate{display:flex;flex-direction:column;align-items:center;padding:8px 6px 10px}
/* those in the room, on the town's own ground by night: their colours are made for it */
#clean .room{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:4px;padding:8px;background:#1c1a1f;clip-path:var(--notch);align-items:stretch}
#clean .room .mate,#clean .room .swatch{min-width:0;padding:6px 2px 8px;background:none;box-shadow:none;color:#e6dcc4;text-align:center;justify-content:flex-end}
#clean .room .swatch{background:#38323a;box-shadow:inset 0 0 0 3px #e8be60;clip-path:var(--notch2)}
#clean .room small{overflow-wrap:anywhere;font-size:14px;line-height:1.15}
#clean .room .swatch small{color:#f3d27e}
#clean .btns.three{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#clean .btns.three>button{padding-left:4px;padding-right:4px}
#clean button.swatch{padding:5px 5px 9px;min-height:0}
#clean button.capped{flex-direction:column;gap:2px;min-width:78px}
#clean button.capped small{font-size:14px}
#clean .chooses{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
#clean .choose{display:flex;align-items:center;gap:2px}
#clean .choose button.square{width:44px}
#clean .choose span{flex:1;text-align:center;font-weight:700}
#clean .choose small{display:block;font-weight:400;font-size:13px;color:var(--dim)}
@media (min-width:640px) and (max-width:1099px) and (max-height:519px){#clean .in.two{max-width:92rem;display:grid;grid-template-columns:minmax(0,1fr) 20rem!important;gap:32px;align-items:start}#clean .top{padding-top:6px;padding-bottom:6px}#clean .bar button{min-height:48px}}
@media (min-width:900px){#clean .in.two{max-width:92rem;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,27rem);gap:32px;align-items:start}#clean .in.two .ring{position:sticky;top:0}#clean .bar{justify-content:center;grid-auto-columns:9rem}#clean .bar button{min-height:56px}}
#clean .big button.seat{width:120px;min-height:112px;font-size:18px;transform:translate(-50%,-42px)}#clean .big button.seat:active{transform:translate(-50%,-39px)}
#clean .big .seat .pic,#clean .big .seat .letter{width:66px;height:66px;font-size:30px}#clean .big .seat .under{font-size:15px}#clean .big .seat .badge{left:calc(50% + 24px)}
#clean .big .middle b:first-child{font-size:40px}#clean .big .middle .small{font-size:18px}
#clean .said{display:flex;flex-direction:column;gap:10px}
#clean .said .one{border-left:3px solid color-mix(in srgb,var(--ink) 18%,transparent);padding:0 0 0 12px}
#clean .said .open{border-left-color:var(--gold)}
#clean .said .by{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px;font-size:14px;color:var(--dim)}
#clean .said p{margin:1px 0 0;font-size:16px;line-height:1.35}
#clean .said .lie p{font-style:italic}
#clean .said .dayed{display:flex;flex-direction:column;gap:10px}#clean .said .dayed>i{font-size:14px;color:var(--dim);text-align:center}
#clean button.who{all:unset;cursor:pointer;font-weight:700;font-size:16px;padding:6px 0;color:var(--ink)}
#clean button.who.t-evil{color:var(--bad)}#clean button.who.dead{opacity:.6;text-decoration:line-through}#clean button.who:focus-visible{outline:2px solid currentColor;outline-offset:3px}
#clean .tiers{display:flex;flex-direction:column}#clean .tier{display:grid;grid-template-columns:8.5rem 1fr;gap:10px;align-items:baseline;padding:4px 0;border-bottom:1px solid color-mix(in srgb,var(--ink) 14%,transparent)}
#clean .tier .names{display:flex;flex-wrap:wrap;gap:0 14px}
#clean .past{display:flex;flex-direction:column;gap:7px;font-size:15px;color:var(--dim)}#clean .past p.on{color:var(--ink)}
/* A page put in a player's hands: one leaf of the book, what it says in the middle, the ways off it at the foot */
#clean.card .in{justify-content:center;max-width:30rem;gap:10px}
#clean.card .in>*{flex:none}
#clean.card h2{font-size:34px;margin-bottom:2px}
#clean.card .in>*+h2{margin-top:18px}
#clean.card p{font-size:18px;line-height:1.45}
#clean.card .t-dim{font-size:16px}
#clean.card .t-rubric{font-size:16px;margin-top:12px}
#clean .more-below{position:relative;z-index:2;height:0;pointer-events:none}
#clean .more-below[hidden]{display:none}
#clean .more-below::before{content:"";position:absolute;left:0;right:0;bottom:0;height:64px;background:linear-gradient(transparent,var(--page) 85%)}
#clean .more-below svg{position:absolute;left:50%;bottom:4px;width:30px;height:30px;transform:translateX(-50%) rotate(90deg);color:var(--gold)}
@media (max-height:460px){#clean.card .ornament{display:none}#clean.card .beside.stack{flex-direction:row-reverse}#clean.card .beside.stack>button{flex:1 1 0}}
@media (max-height:720px){#clean.card .portrait .pic{width:144px;height:144px}#clean.card .in{gap:8px}}
#clean.card .mid{text-align:center;text-wrap:balance}
#clean.card .last{font-size:16px;color:var(--bright);border-top:3px solid var(--rule);margin-top:12px;padding-top:12px;text-wrap:balance}
#clean.card .mid.t-rubric{font:700 24px/1.2 var(--title);margin:0}
#clean.card .plate{font:700 50px/1.04 var(--title);color:var(--bright);text-align:center;margin:0 0 12px;overflow-wrap:normal}
#clean.card .plate.broken{overflow-wrap:anywhere}
#clean.card .plate::first-letter{color:var(--red)}
#clean.card .plate::after{content:"";display:block;height:9px;margin-top:12px;background:var(--ruled) center/auto 9px repeat-x;image-rendering:pixelated}
#clean.card .bigger{font:700 27px/1.22 var(--title);color:var(--bright)}
#clean.card .role{display:flex;align-items:center;gap:14px}
#clean.card .role .pic,#clean.card .role .letter{flex:none;width:72px;height:72px;clip-path:var(--notch2);font-size:32px}
#clean.card .role b{display:block;font:700 27px/1.1 var(--title);color:var(--bright)}
#clean.card .role small{font-size:15px;color:var(--dim)}
#clean.card .ornament{align-self:center;image-rendering:pixelated;margin-bottom:8px}
#clean.card .btns.names{grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:10px}
#clean.card .btns.names>button{min-height:60px;font-size:18px;white-space:normal;overflow-wrap:anywhere}
#clean.card .spied .row{display:grid;grid-template-columns:1fr 1.35fr 3.4em;gap:8px;padding:7px 0;border-top:3px solid var(--rule);font-size:16px}
#clean.card .spied .row:first-child{border-top:0}
#clean.card .spied span{overflow-wrap:anywhere}
#clean.card .spied p{padding:0 0 7px 12px}
#clean .voice{flex:none;display:flex;align-items:center;gap:10px;padding:calc(8px + env(safe-area-inset-top)) calc(12px + var(--vine,0px)) 8px;border-bottom:4px solid var(--rule)}
#clean .voice span{flex:1;min-width:0}#clean .voice small{display:block;font-size:14px;line-height:1.3;color:var(--dim)}
#clean .beside.stack{flex-direction:column}#clean .beside.stack>button{flex:none}
#clean.card .dock button{min-height:56px;font-size:17px}
@media (min-width:700px){#clean .panel{bottom:auto;top:8vh;border:6px double var(--gold)}#clean .dock>*{width:100%;max-width:40rem;margin:0 auto}}
/* The book it is all in: page upon page at its edges, boards of leather, the desk it lies on; one page on a phone, two on a wide screen. */
#desk{position:fixed;inset:0;z-index:39;background:radial-gradient(ellipse at 50% 40%,transparent 30%,rgba(0,0,0,.55)),repeating-linear-gradient(0deg,rgba(0,0,0,.34) 0 3px,transparent 3px 84px),#33221a}
#clean[hidden]+#desk,#clean.sheet+#desk,#clean.side+#desk,#clean.low+#desk{display:none}
#clean.side,#clean.low{contain:layout}
#clean.side:not(.sheet){inset:0 0 0 auto;width:var(--side);box-shadow:-3px 0 0 var(--leafB),-6px 0 0 var(--leafA),-9px 0 0 var(--leafB),-14px 0 0 var(--board),-24px 0 30px rgba(0,0,0,.5)}
#clean.low:not(.sheet){inset:auto 0 0 0;height:var(--low);box-shadow:0 -3px 0 var(--leafB),0 -6px 0 var(--leafA),0 -10px 0 var(--board)}
#clean.low .panel{max-height:92%}#clean.low.card .portrait .pic{width:84px;height:84px}#clean.low.card .ornament{display:none}#clean.low.card .in{gap:6px;justify-content:start}#clean.low.card .plate{font-size:34px!important;margin-bottom:4px}#clean.low.card .plate::after{display:none}#clean.low.card h2{font-size:26px}#clean.low.card p{font-size:16px}#clean.low.card .btns.names>button{min-height:42px;font-size:16px}#clean.low.card .dock{padding-top:8px;padding-bottom:8px}#clean.low.card .dock button{min-height:46px}#clean.low.card .voice{padding-top:6px;padding-bottom:6px;border-bottom-width:2px}#clean.low .top{padding-top:6px;padding-bottom:6px}#clean.low .bar button{min-height:48px}
#clean .role{display:flex;align-items:center;gap:12px}
#clean .cast{display:flex;align-items:flex-start;gap:12px;break-inside:avoid}#clean .cast .pic,#clean .cast .letter{flex:none;width:56px;height:56px;clip-path:var(--notch2)}#clean .cast>div{flex:1;min-width:0}#clean .cast h3{margin:0 0 2px;font:700 18px/1.2 var(--sans)}#clean .cast p{margin:0;font-size:15.5px;line-height:1.35;color:var(--dim)}#clean .cast.good h3{color:var(--good)}#clean .cast.evil h3{color:var(--bad)}#clean .cast .noted{color:var(--bright);font-weight:700;margin-top:3px}
#clean .role .pic,#clean .role .letter{flex:none;width:56px;height:56px;clip-path:var(--notch2);font-size:26px}
#clean .role b{display:block;font:700 24px/1.1 var(--title);color:var(--bright)}#clean .role small{display:block;font-size:16px;color:var(--dim)}
#clean .counting{text-align:center}#clean .counting b{display:block;font:700 44px/1.05 var(--title);color:var(--bright);overflow-wrap:anywhere}#clean .counting small{font-size:16px;color:var(--dim)}
#clean:not(.sheet){--leafA:#8d8878;--leafB:#5b564a;--board:#4a2219;--boardD:#23100c;right:9px;bottom:calc(9px + env(safe-area-inset-bottom));box-shadow:2px 2px 0 var(--leafB),4px 4px 0 var(--leafA),6px 6px 0 var(--leafB),9px 9px 0 var(--board)}
#clean[data-day]:not(.sheet){--leafA:#efe4c6;--leafB:#b49f70;--board:#7a3022;--boardD:#3d150f}
#clean .fold{position:absolute;top:0;bottom:0;left:0;width:22px;z-index:3;pointer-events:none;background:linear-gradient(90deg,rgba(30,16,8,.5),rgba(30,16,8,.18) 35%,transparent)}
#clean:not(.sheet) .bar{padding-bottom:0;background:#2b1611;position:relative;z-index:4}
#clean .ribbon{display:none}
@media (min-width:900px){
#clean:not(.sheet){--w:min(calc(100vw - 64px),1440px);inset:22px calc((100vw - var(--w))/2) 26px;box-shadow:3px 2px 0 var(--leafB),6px 4px 0 var(--leafA),9px 6px 0 var(--leafB),12px 8px 0 var(--leafA),14px 9px 0 var(--leafB),-3px 2px 0 var(--leafB),-6px 4px 0 var(--leafA),-9px 6px 0 var(--leafB),-12px 8px 0 var(--leafA),-14px 9px 0 var(--leafB),0 0 0 17px var(--board),0 6px 0 17px var(--boardD),0 18px 30px 20px rgba(0,0,0,.6)}
#clean .fold{left:calc(50% - 70px);width:140px;background:linear-gradient(90deg,transparent,rgba(30,16,8,.07) 45%,rgba(30,16,8,.3) 48.5%,rgba(20,10,5,.62) 50%,rgba(30,16,8,.3) 51.5%,rgba(30,16,8,.07) 55%,transparent)}
#clean .ribbon{display:block;position:absolute;z-index:3;pointer-events:none;top:0;left:calc(50% + 6px);width:16px;height:104px;background:linear-gradient(90deg,#7a2018,#b03a2a 40%,#8c271c);clip-path:polygon(0 0,100% 0,100% 100%,50% calc(100% - 9px),0 100%)}
#clean:not(.sheet) .top{padding-left:36px;padding-right:36px}
#clean:not(.sheet) .body{padding:18px 40px 30px}
#clean:not(.sheet) .in{max-width:none}
/* what is written runs from one page to the next */
#clean .in.pages:not(.first){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:104px;align-items:start;min-height:0!important}
#clean .in.pages>.side{display:flow-root;min-width:0}
#clean .in.pages>.side>*{margin-bottom:14px}
#clean .in.pages>section,#clean .in.pages>.side>section{display:block;border-top:0;padding-top:0}
#clean .in.pages>section>*,#clean .in.pages>.side>section>*{margin-bottom:12px}
#clean .in.pages .portrait{width:max-content;margin-left:auto;margin-right:auto}
#clean .in.pages .doors{display:block}#clean .in.pages .doors>*{margin-bottom:12px}
#clean .in.pages .code{width:max-content;margin-left:auto;margin-right:auto}
/* the first opening: its name on the left, the ways in on the right */
#clean .in.pages.first{display:grid;grid-template-columns:1fr 1fr;column-gap:104px;align-content:start;columns:auto;min-height:100%!important}
#clean .in.pages.first>*{grid-column:2;margin:0 0 14px}
#clean .in.pages.first>.bookhead{grid-column:1;grid-row:1/span 6;align-self:start;padding-top:18px}
#clean .in.pages.first>.bookhead svg{width:168px;margin:4px 24px 10px 0}#clean .in.pages.first>.bookhead i{font-size:19px;margin-bottom:10px}#clean .in.pages.first>.bookhead b{font-size:76px;margin-bottom:12px}#clean .in.pages.first>.bookhead span{font-size:26px;line-height:1.45}
#clean .in.pages.first>.beasts{grid-column:1;align-self:end}
#clean.leaf:not(.sheet):not(.card) .body,#clean.leaf:not(.sheet):not(.card) .top{padding-left:72px;padding-right:72px}
/* the circle on one page, what is to be done on the other */
#clean:not(.sheet) .in.two{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:104px;max-width:none}
#clean:not(.sheet) .in.two .rest{max-width:38rem;width:100%}
#clean:not(.sheet) .dock{padding-left:calc(50% + 52px);padding-right:40px}
#clean:not(.sheet) .panel{position:absolute;top:8vh;left:calc(50% + 40px);right:40px;max-width:none}
#clean:not(.sheet) .scrim{position:absolute}
}
@media (min-width:900px){
#clean.card:not(.sheet){--w:min(calc(100vw - 64px),44rem)}
#clean.card .fold,#clean.card .ribbon{display:none}
#clean.card:not(.sheet) .in{max-width:30rem}
#clean.card:not(.sheet) .dock{padding-left:calc(16px + var(--vine));padding-right:calc(16px + var(--vine))}
#clean.card .dock>*{max-width:30rem}
}
#clean.open .fold,#clean.open .ribbon{display:none!important}
#clean.open:not(.side) .dock{padding-left:max(16px,calc(50% - 20rem))!important;padding-right:max(16px,calc(50% - 20rem))!important}
#clean .warn span{flex:1}#clean .warn button{flex:none}
#clean .speech>button{align-self:center;white-space:nowrap}
/* what is being said or chosen stands across the foot of the town, over its bar, as talk does in a game */
#clean.rail{overflow:visible}#clean.side.rail:not(.sheet){width:calc(var(--side) - 14px)}
/* (the way out of a choice is in the corner of it) */
#clean .dock .choices:has(>[data-key="escape"]:only-child){position:absolute;right:14px;top:10px;width:auto;display:block}#clean .dock .choices>[data-key="escape"]:only-child{min-height:34px}#clean .dock .choices>[data-key="escape"]:only-child kbd{order:0}
#clean.rail .dock{position:absolute;right:calc(100% + 24px);bottom:calc(var(--foot,80px) + 12px);width:min(62rem,calc(100vw - var(--side) - 28px));max-height:min(66vh,32rem);box-sizing:border-box;border:6px double var(--gold);background-color:var(--dock);box-shadow:0 8px 0 rgba(16,10,6,.4)}
#clean.rail .dock>*{max-width:none}#clean.rail .dock .speech{flex-wrap:nowrap;background:none;box-shadow:none;padding:0;min-height:64px}#clean.rail .dock .speech .worn .frame .pic,#clean.rail .dock .speech .worn .frame .letter{width:60px;height:60px}
#clean.rail .dock .speech b{font-size:21px}#clean.rail .dock .speech p{font-size:18px}
#clean.rail .dock .choices{grid-template-columns:repeat(auto-fill,minmax(146px,1fr))}#clean.rail .dock .choices.faces{max-height:none}
/* keys, on a computer */
#clean kbd{flex:none;display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;font:700 12px/1 var(--sans);color:#f4e8cc;background:#2a1d15;box-shadow:inset 0 -2px 0 #100a07;text-shadow:none}
#clean button>kbd{margin-left:8px;vertical-align:middle}#clean .choices>button>kbd,#clean button.small>kbd{margin-left:0}#clean .choices .known{font-size:9.5px;padding:0 2px}
#clean button.struck{transform:translateY(3px)}
/* a player's page beside the town: all of it in reach, nothing larger than it need be */
#clean.rail .body{padding:8px 14px 10px}#clean.rail .in{gap:8px}
#clean.rail .rest>*{flex:none}
#clean.rail .ring .under:not(.dim){display:none}
#clean.rail .ring .middle b:first-child{font-size:25px}#clean.rail .ring .middle .small{font-size:13.5px;line-height:1.3}
#clean.rail .ring .seat .name{font-size:14px;max-width:86px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#clean.rail .ring.many .seat .name{font-size:12.5px;max-width:68px}
#clean.rail .dock{padding:10px 14px 12px;gap:8px;max-height:62vh}
#clean .seat.picked .frame{outline:3px solid #a8392c;outline-offset:2px}#clean .seat.picked .name{background:#a8392c!important;-webkit-background-clip:border-box!important;background-clip:border-box!important;color:#fff7e4!important;-webkit-text-fill-color:#fff7e4;padding:1px 6px}
#clean .seat.near:not(.picked) .name{text-decoration:underline 2px var(--gold);text-underline-offset:3px}
#clean .seat .bubble{position:absolute;right:2px;top:-8px;width:26px;height:20px;background:#e8be60;color:#1b1512;font:800 17px/10px var(--sans);text-align:center;clip-path:polygon(0 0,100% 0,100% 75%,45% 75%,25% 100%,25% 75%,0 75%)}
#clean .person{display:flex;flex-direction:column;gap:7px;border-top:3px solid var(--rule);padding-top:9px}
#clean .whom{display:flex;align-items:center;gap:10px}#clean .whom .names{flex:1;min-width:0}#clean .whom b{display:block;font:700 23px/1.1 var(--title);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#clean .whom small{font-size:13.5px;color:var(--dim)}
#clean .worn .frame .pic{width:44px;height:44px}
#clean button.small{min-height:38px;padding:4px 9px 7px;font-size:14px;display:flex;align-items:center;justify-content:center;gap:6px}
#clean .person .btns{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}
#clean .person .slots{gap:6px}#clean .person button.slot{flex-direction:row;gap:8px;padding:4px 8px 8px 5px;text-align:left;min-height:48px;font-size:14.5px;line-height:1.15}#clean .person button.slot .pic,#clean .person button.slot .letter{flex:none;width:38px;height:38px;font-size:20px}#clean .person button.slot span:not(.letter){flex:1;min-width:0}#clean .person button.slot small{font-size:12px;margin:0}
#clean .few{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font-size:14px;font-weight:700}#clean .few small{color:var(--dim);font-size:13px;font-weight:600}#clean .few span{display:flex;align-items:center;gap:5px}#clean .few .pic,#clean .few .letter{width:26px;height:26px;clip-path:var(--notch2)}
#clean .person~label{font-size:0;gap:0}#clean .speech{flex-wrap:wrap;display:flex;gap:10px;align-items:flex-start;min-height:58px;padding:8px 10px;background:var(--field);box-shadow:inset 0 0 0 2px var(--rule)}#clean .speech>div{flex:1 1 60%;min-width:0}#clean .person~.speech .dressed,#clean .person~.speech b{display:none}#clean .speech b{font:700 17px/1.1 var(--title)}#clean .speech p{font-size:16px;line-height:1.32}#clean .speech small{display:block;font-size:12.5px;color:var(--dim)}#clean .speech.dim p{color:var(--dim);font-style:italic}
#clean .choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(146px,1fr));gap:6px}
#clean .choices>button{min-height:42px;display:flex;align-items:center;gap:8px;text-align:left;padding:3px 8px 7px;font-size:15px;line-height:1.15;min-width:0}
#clean .choices>button kbd{order:-1}
#clean .choices.faces{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}#clean .choices.faces>button .pic{width:34px;height:34px}#clean .choices.faces .worn .pic,#clean .choices.faces .worn .letter{width:30px;height:30px;font-size:16px}#clean .choices.faces .worn .also .pic{width:16px;height:16px}#clean .choices .marks,#clean .btns.pics .marks{display:none}
#clean.rail .choices.faces{max-height:44vh;overflow:auto}
@media (min-width:1000px) and (pointer:fine){#clean.rail .choices>button{min-height:37px;padding-bottom:6px;font-size:14.5px}}
#clean .btns.pics .worn .frame .pic,#clean .btns.pics .worn .frame .letter{width:48px;height:48px}#clean .btns.pics .worn .also .pic{width:22px;height:22px}#clean.card .warn{position:sticky;bottom:0;z-index:2}
#clean .btns.pics>button kbd{position:absolute;left:4px;top:4px}#clean .btns.pics>button{position:relative}
#clean button.tick kbd,#clean button.slot kbd{margin-left:auto}
#clean .known{white-space:nowrap}
#clean .warn{display:flex;align-items:center;gap:12px;font-weight:700;font-size:15.5px;padding:9px 12px;color:#241c17;background:#f0cf83;box-shadow:inset 0 0 0 2px #8d5a14}
/* On a computer a sheet over the town is a leaf at its side: the town is seen beside it. */
@media (min-width:900px){#clean.sheet .scrim{background:rgba(10,7,5,.18)}#clean.sheet .panel{left:auto;right:0;top:0;bottom:0;width:max(var(--side,0px),24rem);box-sizing:border-box;max-width:none;max-height:none;margin:0;border:0;box-shadow:-3px 0 0 #b49f70,-6px 0 0 #efe4c6,-9px 0 0 #b49f70,-14px 0 0 #7a3022,-24px 0 30px rgba(0,0,0,.5)}#clean.sheet:not([data-day]) .panel{box-shadow:-3px 0 0 #5b564a,-6px 0 0 #8d8878,-9px 0 0 #5b564a,-14px 0 0 #4a2219,-24px 0 30px rgba(0,0,0,.5)}#clean.snug:not(.sheet){--w:min(calc(100vw - 64px),1120px)}#clean.snug:not(.sheet) .in.two{gap:72px}}

`;

const BAR_ICONS: Record<string, IconName> = { Grim: 'table', Log: 'notes', Ties: 'more', Settings: 'settings', 'Settings*': 'settings', Town: 'chars', Acts: 'next' };
const BAR_NAMES: Record<string, string> = { Grim: 'Circle', Acts: 'Now', 'Settings*': 'Settings \u2022' };

const el = (tag: string, cls = '', ...kids: (Node | string | null | undefined | false)[]): HTMLElement => {
	const e = document.createElement(tag);
	if (cls) e.className = cls;
	for (const k of kids) if (k) e.append(k);
	return e;
};
const icon = (n: IconName) => { const t = document.createElement('template'); t.innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`; return t.content.firstChild!; };

const pictures = new Map<string, string>();
/** A character's portrait at its own size (the page shows it larger, its pixels square), or their first letter. */
export function face(id: string | undefined, name: string, ground: Ground | undefined): HTMLElement {
	const px = portraitOf(id);
	if (!id || !px) return el('span', 'letter', [...name][0] ?? '?');
	if (!pictures.has(id)) {
		const c = document.createElement('canvas');
		c.width = px[0].length; c.height = px.length;
		const g = c.getContext('2d')!;
		px.forEach((r, y) => r.forEach((ink, x) => { if (ink) { g.fillStyle = ink; g.fillRect(x, y, 1, 1); } }));
		pictures.set(id, c.toDataURL());
	}
	const img = document.createElement('img');
	img.src = pictures.get(id)!; img.alt = ''; img.className = 'pic'; img.draggable = false;
	if (ground) img.dataset.g = ground;
	return img;
}

/** Whether every row can be shown as real controls. */
export const readable = (rows: Row[]) => rows.every((r) => r.plain || r.foot || r.title !== undefined || !r.block);

const said = (r: Row) => r.segs.map((s) => (isButton(s) ? '' : s.t)).join('').trim();
const words = (label: string) => breakable(label.replace(/\n/g, ' ').replace(/^[‹<]\s*/, '').replace(/\s*[›>►]$/, ''));

/** What is laid out for a wide screen is not for a page standing beside the town. */
function wideOnly(css: string): string {
	let out = '', at = 0;
	for (let i; (i = css.indexOf('@media (min-width', at)) >= 0;) {
		let k = css.indexOf('{', i) + 1, deep = 1;
		const from = k;
		while (deep) { const c = css[k++]; deep += c === '{' ? 1 : c === '}' ? -1 : 0; }
		out += css.slice(at, from) + css.slice(from, k).replace(/#clean/g, '#clean:where(:not(.side))').replace(/#desk/g, '#desk');
		at = k;
	}
	return out + css.slice(at);
}

let host: HTMLElement | null = null;
let shown = '';
let opts: PageOptions;
/** A finger is down on the page, or a field is being written in: a page redrawn then would take the button from under it. */
let pressing = false;
let waiting: (() => void) | null = null;
let written: (() => void) | null = null;
/** The field just entered: if it comes back empty it is for another of the same (players' names), and is written in next. */
let entered = '';

/** Put away what was written in a field, then whatever page came meanwhile. */
function settle() {
	const w = written; written = null; w?.();
	const n = waiting; waiting = null; n?.();
}
/** Do what a button does, on the page as it stands. */
const press = (act: () => void) => () => {
	pressing = false;
	// (not every browser takes the field's focus when a button is tapped: what it does must not wait for that)
	if (typing()) (document.activeElement as HTMLElement).blur();
	settle();
	act();
};

function make(b: Button, o: { cls?: string; go?: boolean } = {}): HTMLButtonElement {
	const e = document.createElement('button');
	e.type = 'button';
	const style = b.style === 'primary' ? (o.go === false ? '' : 'go') : b.style === 'on' ? '' : b.style ?? '';
	e.className = [style, b.truth ? 'true' : '', o.cls ?? ''].filter(Boolean).join(' ');
	if (b.pic) e.append(face(b.pic, b.label, groundOf(opts.team(b.pic))));
	if (b.label.startsWith('\u2191 ')) e.append(sign('hand', 20), ' ');
	e.append(words(b.label.replace(/^[\u2191\u2193] /, '')));
	if (b.of) e.prepend(dressed(b.of, b.label));
	if (b.key && deskbound()) { e.dataset.key = b.key; e.append(cap(b.key)); }
	if (b.aria) e.setAttribute('aria-label', b.aria);
	if (b.style === 'on') e.setAttribute('aria-pressed', 'true');
	e.disabled = !!b.disabled;
	e.onclick = press(style === 'go' ? () => { answer(); b.act(); } : b.act);
	return e;
}

/** A key, as it is drawn on the button it presses. */
const cap = (k: string) => { const c = el('kbd', '', keyName(k)); c.setAttribute('aria-hidden', 'true'); return c; };
/** A player's picture as my notes dress it. */
const dressed = (w: Worn, name: string) => el('span', ['dressed worn', w.trust ?? '', w.known ? 'evilknown' : ''].filter(Boolean).join(' '), worn(w, name), ...extras(w));

function buttons(list: Button[], names = false, both = false): HTMLElement {
	// (one red button at most: where several are offered as equals, none of them is the next step)
	const go = list.filter((b) => b.style === 'primary').length === 1;
	const pics = list.length > 1 && list.every((b) => b.pic) || list.some((b) => b.of);
	const even = names || (list.length > 3 && list.every((b) => b.width && b.width <= 12)) || (list.length > 5 && list.every((b) => b.label.length < 11));
	return el('div', 'btns' + (pics ? ' pics' : even ? ' names' : both ? ' both' : ''), ...list.map((b) => make(pics ? b : { ...b, pic: undefined }, { go })));
}

const para = (text: string, tone?: Tone) => el('p', tone ? 't-' + tone : '', text);

function field(p: Extract<Plain, { k: 'field' }>): HTMLElement {
	const i = document.createElement(p.tall ? 'textarea' : 'input');
	i.value = p.value; i.maxLength = p.max; i.placeholder = p.placeholder; i.dataset.field = p.id;
	i.autocomplete = 'off'; i.enterKeyHint = p.tall ? 'enter' : 'done';
	i.oninput = () => p.live?.(i.value);
	// (a long page is kept letter by letter: there is nothing more to put away)
	if (!p.tall) i.onchange = () => { written = () => p.set(i.value); };
	i.onkeydown = (e: KeyboardEvent) => { if (e.key === 'Enter' && !p.tall) { entered = p.id; i.blur(); } };
	i.onblur = () => { setTimeout(() => { if (!pressing) settle(); }, 0); };
	return el('label', '', p.label, i);
}

/**
 * Where each of `n` seats goes in a space W by H: evenly along an oval a little square at its shoulders, from the
 * seat of `me` at the foot where there is one. (x, y) is the middle of the seat's picture.
 */
export function seatPlaces(n: number, W: number, H: number, many: boolean, me = -1, big = false) {
	const swell = (x: number) => (x < 0 ? -1 : 1) * Math.pow(Math.abs(x), 0.6);
	const rx = Math.min(W / 2 - (big ? 60 : many ? 33 : 42), big ? 440 : 300), top = big ? 50 : 38, foot = big ? 104 : many ? 60 : 78, ry = (H - top - foot) / 2, cy = top + ry, pts: number[][] = [];
	let len = 0;
	for (let i = 0; i <= 720; i++) {
		const t = (i / 720) * 2 * Math.PI, x = rx * swell(Math.sin(t)), y = -ry * swell(Math.cos(t));
		if (i) len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
		pts.push([x, y, len]);
	}
	const at = (i: number): [number, number] => {
		const a = (((seatAngle(i, n, me) / (2 * Math.PI)) % 1) + 1) % 1;
		let j = 0;
		while (j < 720 && pts[j][2] < len * a) j++;
		return [W / 2 + pts[j][0], cy + pts[j][1]];
	};
	return { at, rx, ry, cy };
}

/** Room for the circle and what is done next side by side: a computer, or a phone on its side. */
/** The page stands beside the town: it is as narrow as a phone's, whatever the screen. */
const byTown = () => !!host?.classList.contains('side');
const pageW = () => (byTown() ? taken.right || sideWidth() : innerWidth);
export const beside = () => pageW() >= 900 || flat();
const flat = () => !byTown() && innerWidth >= 640 && innerWidth < 1100 && innerHeight < 520;

/** The circle: each player where they sit, evenly spaced round an oval a little square at its shoulders. */
function circle(p: Extract<Plain, { k: 'circle' }>, width: number, room: number): HTMLElement {
	// (a computer has the room for faces and names half as large again)
	const n = p.seats.length, rail = !!opts.rail && byTown(), big = pageW() >= 900 && width >= 600 && 1.8 * (Math.min(width - 120, 880) + Math.min(room, 960) - 154) >= n * 150, tight = !!p.hand && !big && room < n * 54, many = !big && (rail ? n > 8 : flat() || tight || n > 11 || (n > 9 && width < 370));
	const ring = el('div', 'ring' + (big ? ' big' : many ? ' many' : ''));
	const W = Math.min(width, big ? 1000 : 700), H = rail ? Math.round(Math.max(n * 25 + (n > 8 ? 60 : 100), Math.min(room, n * 46, 460))) : big ? Math.min(room, 960) : pageW() >= 900 && !many ? Math.min(room, Math.max(480, n * 72)) : flat() ? Math.max(room, n * 30) : tight ? Math.max(300, n * 35, room) : Math.max(330, n * (many ? 40 : 54), Math.min(room, n * (many ? 46 : 60), 960));
	ring.style.height = H + 'px';
	ring.style.width = W + 'px'; ring.style.margin = '0 auto';
	const { at, cy } = seatPlaces(n, W, H, many, p.me ?? -1, big);
	const [first, ...rest] = p.middle.filter(Boolean);
	const mid = el('div', 'middle', el('b', '', first), ...rest.map((l) => el('span', 'small', l, el('br'))));
	if (p.timer) { const c = el('b', '', opts.clock(p.timer) ?? ''); c.dataset.timer = p.timer; mid.append(c); }
	ring.append(mid);
	p.seats.forEach((s, i) => {
		const [x, y] = at(i);
		const e = seat(s);
		e.onclick = press(() => p.tap(s.id));
		e.style.left = x + 'px'; e.style.top = y + 'px';
		ring.append(e);
	});
	const h = p.hand, spots = p.seats.map((_, i) => at(i));
	const palette = theTerm()?.palette;
	layHand('page', ring, W / 2, cy, spots, h?.idle ? idleHand(n) : h ? { to: h.at === null ? -1 : p.seats.findIndex((s) => s.id === h.at), key: h.key, ms: h.ms, up: h.up.map((id) => p.seats.findIndex((s) => s.id === id)), need: h.need, dyes: p.seats.map((_, i) => palette?.[seatInk(i)] ?? '#c4964a') } : null);
	return ring;
}

const teamGround = (id: string | undefined) => groundOf(id ? opts?.team(id) : undefined);
/** The same marks for a seat that shows a live face (hud.ts): the portraits small beside it. */
export const notesOver = (w: Worn): HTMLElement[] => [w.pic ? el('span', 'also claim', face(w.pic, w.says ?? '?', 'other')) : null, w.also ? el('span', 'also think', face(w.also, '?', 'other')) : null, ...extras({ ...w, also: undefined })].filter((x): x is HTMLElement => !!x);
/** A player as the notes dress them: the claimed character's portrait, a small one for who they are thought to be, and the marks. */
function worn(w: Worn, name: string): HTMLElement {
	return el('span', 'frame' + (w.also ? ' two' : ''), face(w.pic, name, w.pic ? teamGround(w.pic) : undefined));
}
const extras = (w: Worn) => [w.also ? el('span', 'also', face(w.also, '?', teamGround(w.also))) : null, w.marks?.length ? el('span', 'marks', ...w.marks.map((m) => el('i', m === '+' ? 'good' : m === '?' ? 'bad' : '', m))) : null, w.known ? el('span', 'known', w.known) : null];
function seat(s: CircleSeat): HTMLButtonElement {
	const e = document.createElement('button');
	e.type = 'button';
	e.className = ['seat', s.dead ? 'gone' : '', s.look === 'target' ? 'suspect' : s.look ?? '', s.trust ?? '', s.known ? 'evilknown' : '', s.picked ? 'picked' : '', s.wants ? 'wants' : ''].filter(Boolean).join(' ');
	const tone = s.tone === 'evil' ? ' evil' : s.tone === 'dim' ? ' dim' : '';
	const under = [el('span', 'under' + tone, breakable(s.role)), s.says ? el('span', 'under gold', '\u201c' + breakable(s.says) + '\u201d') : null, s.notes.length ? el('span', 'under dim', s.notes.join(', ')) : null];
	const frame = worn(s, s.name), more = extras(s).filter((x): x is HTMLElement => !!x);
	e.append(more.length ? el('span', 'dressed', frame, ...more) : frame);
	const mark = signOf(s.mark ?? (s.dead ? '\u2020' : undefined));
	if (s.mark || mark) e.append(el('span', 'badge' + (mark ? ' ' + mark : s.look === 'target' || s.look === 'now' ? ' red' : ''), mark ? sign(mark) : s.mark!));
	e.append(el('span', 'name', s.name), ...under.filter((x): x is HTMLElement => !!x));
	e.dataset.seat = String(s.id);
	if (s.says) e.title = `${s.name} says they are the ${s.says}`;
	if (s.wants) e.append(el('span', 'bubble', '\u2026'));
	e.setAttribute('aria-label', [s.name, s.wants ? 'wants a word' : '', s.known ? 'known: ' + s.known : '', s.role, s.dead ? 'dead' : '', s.says ? 'claims ' + s.says : '', ...s.notes].filter(Boolean).join(', '));
	if (s.look === 'on' || s.look === 'target') e.setAttribute('aria-pressed', 'true');
	return e;
}

/** Pixels, each `scale` of the screen's. */
function pixels(px: (string | null)[][], scale: number, cls = ''): HTMLCanvasElement {
	const c = document.createElement('canvas'), g = c.getContext('2d')!;
	c.width = px[0].length; c.height = px.length; c.className = cls;
	if (scale) { c.style.width = c.width * scale + 'px'; c.style.height = c.height * scale + 'px'; }
	c.setAttribute('aria-hidden', 'true');
	px.forEach((r, y) => r.forEach((ink, x) => { if (ink) { g.fillStyle = ink; g.fillRect(x, y, 1, 1); } }));
	return c;
}
const stone = (art: string[]) => pixels(art.map((r) => [...r].map((ch) => `rgb(${STONE[ch].join()})`)), 0, 'stone');
const drawn = (svg: string) => { const t = document.createElement('template'); t.innerHTML = svg; return t.content.firstChild; };

function picture(w: number, h: number, scale: number, draw: (g: CanvasRenderingContext2D) => void) {
	const c = document.createElement('canvas');
	c.width = w; c.height = h; c.style.width = w * scale + 'px'; c.style.height = h * scale + 'px';
	draw(c.getContext('2d')!);
	return c;
}

/** One row's worth of the page, or null where there is nothing to show. */
function piece(r: Row, circled: boolean): HTMLElement | null {
	const p = r.plain;
	if (!p) {
		const texts = r.segs.filter((s): s is Text => !isButton(s) && !!s.t.trim()), bs = r.segs.filter(isButton);
		const clock = texts.find((s) => s.data?.timer) ?? r.segs.find((s): s is Text => !isButton(s) && !!s.data?.timer);
		if (clock) {
			const b = el('b', '', opts.clock(clock.data!.timer) ?? '');
			b.dataset.timer = clock.data!.timer;
			return el('div', 'ticker', texts.filter((s) => s !== clock).map((s) => s.t.trim()).join(' '), b);
		}
		if (!bs.length) {
			if (!texts.length) return null;
			if (texts.length === 1) return para(texts[0].t.trim(), texts[0].tone);
			return el('div', 'line', ...texts.map((s) => el('span', s.tone ? 't-' + s.tone : '', s.t.trim())));
		}
		// (words with buttons among them keep their order: less, a length, more)
		const [head, ...rest] = r.segs.filter((s) => isButton(s) || s.t.trim());
		const each = (s: Button | Text) => (isButton(s) ? make(s, { cls: s.label.length === 1 ? 'square' : '' }) : el('span', s.tone ? 't-' + s.tone : '', s.t.trim()));
		return el('div', 'line', isButton(head) ? '' : each(head), el('div', 'stepper', ...(isButton(head) ? [head, ...rest] : rest).map(each)));
	}
	switch (p.k) {
		case 'none': case 'nav': return null;
		// (a page's own tabs; those of the game itself are its bar)
		case 'tabs': return el('div', 'seg', ...p.tabs.map((t) => make({ label: t.label, act: t.act, style: t.on ? 'on' : 'quiet' })));
		case 'said': return el('div', 'said', ...p.lines.map((l, i) => {
			const who = el('button', 'who' + (l.evil ? ' t-evil' : ''), l.who);
			who.addEventListener('click', l.tap);
			const line = el('div', 'one' + (l.open ? ' open' : '') + (l.lie ? ' lie' : ''), el('div', 'by', who, el('span', '', l.to + (l.lie ? ', a lie' : ''))), el('p', '', l.text));
			return i && p.lines[i - 1].day !== l.day ? el('div', 'dayed', el('i', '', `Day ${l.day}`), line) : line;
		}));
		case 'tiers': return el('div', 'tiers', ...p.tiers.map((t) => el('div', 'tier', el('b', 't-' + t.tone, t.name), el('div', 'names', ...t.names.map((n) => { const b = el('button', 'who' + (n.dead ? ' dead' : ''), n.name); b.addEventListener('click', n.tap); return b; })))));
		case 'past': return el('div', 'past', ...p.lines.map((l, i) => el('p', i === p.lines.length - 1 ? 'on' : '', l)));
		case 'book': return el('div', 'bookhead', el('i', '', 'Here begins the'), drawn(initial('G', 'blue')), el('b', '', 'rimoire'), el('span', '', p.lines.join(' ')), el('em'));
		case 'door': {
			const b = make({ label: '', act: p.act, style: p.style === 'on' ? 'on' : undefined, aria: `${p.label}. ${p.sub}` }, { cls: 'door' });
			b.append(...[drawn(initial(p.label[0], p.colour)), el('span', '', p.label, p.sub ? el('small', '', p.sub) : null), icon('next')].filter((x): x is HTMLElement => !!x));
			return b;
		}
		case 'code': { const c = el('div', 'code', p.text); c.setAttribute('aria-label', 'Room code ' + [...p.text].join(' ')); return c; }
		case 'portrait': return el('div', 'portrait', face(p.id, '', p.ground));
		case 'badge': return el('div', 'badge-row', stone(p.art), el('b', '', p.name));
		case 'chips': return el('div', 'chips', ...p.items.map((t) => { const b = make({ label: '', act: t.act, style: t.on ? 'on' : undefined, aria: t.hex }); b.style.background = t.hex; return b; }));
		case 'para': return p.text.trim() ? para(p.text, p.tone) : null;
		case 'buttons':
			if (p.choices) return el('div', 'btns choices' + (p.buttons.some((b) => b.of || b.pic) ? ' faces' : ''), ...p.buttons.map((b) => make(b)));
			if (p.answers) return el('div', 'btns', ...p.buttons.map((b) => { const e = make(b, { cls: 'answerhand' + (b.style === 'on' ? ' gold' : '') }); e.removeAttribute('aria-pressed'); return e; }));
			if (p.names && circled || !p.buttons.length) return null; { const b = buttons(p.buttons, p.names, p.both); if (p.three) b.classList.add('three'); if (p.line) b.classList.add('line'); return b; }
		case 'list': return el('div', 'line', p.draw && picture(96, 96, 0.45, p.draw), el('span', '', p.text), ...p.buttons.map((b) => make(b)));
		case 'field': return field(p);
		case 'steps': { const d = el('div', 'steps', ...p.steps.map((s) => el('i', s))); d.setAttribute('role', 'img'); d.setAttribute('aria-label', `${p.steps.filter((s) => s === 'done').length} of ${p.steps.length} done tonight`); return d; }
		case 'hands': return circled ? null : el('div', 'hands', ...p.hands.map((h) => el('span', h.mark, h.mark === 'up' && sign('hand', 14), h.name)));
		case 'ticks': return el('div', 'btns', ...p.items.map((t) => {
			const b = make({ label: '', act: t.act, style: t.on ? 'on' : undefined }, { cls: 'tick' });
			b.append(t.pic && portraitOf(t.pic) ? face(t.pic, t.label, groundOf(opts.team(t.pic))) : el('i'), el('span', '', t.label, t.sub ? el('small', '', t.sub) : null));
			b.setAttribute('aria-pressed', String(t.on));
			return b;
		}));
		case 'entry': {
			const b = make({ label: '', act: p.act, style: p.style }, { cls: 'entry' });
			if (p.art) b.append(stone(p.art));
			if (p.of) { b.classList.add('worn'); if (p.of.trust) b.classList.add(p.of.trust); if (p.of.known) b.classList.add('evilknown'); b.append(el('span', 'dressed', worn(p.of, p.label), ...extras(p.of))); }
			b.append(el('span', '', p.label, p.sub ? el('small', '', p.sub) : null), p.on === undefined ? icon('next') : el('i', 'switch'));
			if (p.on !== undefined) { b.removeAttribute('aria-pressed'); b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(p.on)); }
			return b;
		}
		case 'person': {
			const slot = (t: (typeof p.slots)[number]) => {
				const b = make({ label: '', act: t.act, aria: `${t.label}: ${t.name}`, key: t.key }, { cls: 'slot' });
				b.prepend(t.pic ? face(t.pic, t.name, teamGround(t.pic)) : el('span', 'letter', '?'), el('span', '', el('small', '', t.label), t.name));
				return b;
			};
			return el('div', 'person', el('div', 'whom', dressed(p.of, p.name), el('span', 'names', el('b', '', p.name), p.sub ? el('small', '', p.sub) : null), ...p.side.map((b) => make(b, { cls: 'small' }))),
				p.slots.length ? el('div', 'slots', ...p.slots.map(slot)) : null, p.buttons.length ? el('div', 'btns ones', ...p.buttons.map((b) => make(b, { cls: 'small' }))) : null);
		}
		case 'speech': { const s = el('div', 'speech' + (p.dim ? ' dim' : ''), dressed(p.of, p.who), el('div', '', p.mine ? el('small', '', p.mine) : null, el('b', '', p.who), el('p', '', p.text)), ...(p.side ?? []).map((b) => make(b, { cls: 'small' }))); s.setAttribute('role', 'status'); return s; }
		case 'warn': { const e = el('div', 'warn', el('span', '', p.text), p.button && make(p.button)); e.setAttribute('role', 'status'); return e; }
		case 'few': return el('div', 'few', el('small', '', p.label), ...p.items.map((t) => el('span', '', face(t.pic, t.name, teamGround(t.pic)), t.name)));
		case 'slots': return el('div', 'slots', ...p.items.map((t) => {
			const b = make({ label: '', act: t.act, aria: `${t.label}: ${t.name}` }, { cls: 'slot' });
			b.append(t.pic ? face(t.pic, t.name, teamGround(t.pic)) : el('span', 'letter', '?'), el('span', '', el('small', '', t.label), t.name));
			return b;
		}));
		case 'answer': {
			const b = make({ label: '', act: p.act, style: p.on ? 'on' : undefined }, { cls: 'answer' });
			if (p.tag !== '') b.append(el('small', 'tag t-' + p.tone, p.tag ?? (p.truthful ? 'TRUE' : 'FALSE')));
			b.append(...p.text.split('\n').map((l, i) => (i ? el('span', 'more', l) : l))); if (p.why) b.append(el('small', '', p.why));
			return b;
		}
		case 'head': return el('h2', '', p.text);
		case 'plate': return el('p', 'plate', p.text);
		case 'mid': return el('p', 'mid' + (p.tone ? ' t-' + p.tone : ''), p.text);
		case 'last': return el('p', 'last', p.text);
		case 'big': return el('p', 'bigger', p.text);
		case 'counting': return el('div', 'counting', el('b', '', p.name), el('small', '', p.sub));
		case 'cast': return el('div', 'cast ' + p.ground, face(p.id, p.name, p.ground), el('div', '', el('h3', '', p.name), el('p', '', p.text), ...p.notes.map((n) => el('p', 'noted', n))));
		case 'role': return el('div', 'role', face(p.id, p.name, p.ground), el('span', '', el('b', '', p.name), p.sub && el('small', '', p.sub)));
		case 'ornament': return pixels(p.px, 4, 'ornament');
		case 'table': return el('div', 'spied', el('div', 'row t-dim', ...p.head.map((t) => el('span', '', t))),
			...p.rows.flatMap((r) => [el('div', 'row', ...r.cells.map((c) => el('span', c.tone ? 't-' + c.tone : '', c.t))), ...r.notes.map((n) => el('p', 't-dim', n))]));
		case 'voice': return el('div', 'voice', p.back && make(p.back), el('span', '', ...p.lines.map((l) => el('small', '', l))), p.button && make(p.button));
		case 'feet': return null;
		case 'told': return el('section', 'told', ...p.items.flatMap((t) => [el('h2', '', t.title), ...t.big.map((b) => el('p', 'huge', b)), ...t.lines.map((l) => para(l))]));
		case 'circle': return null;
		case 'pictures': return el('div', p.room ? 'canvases room' : 'canvases', ...p.items.map((t) => {
			const c = picture(t.w, t.h, t.scale, t.draw);
			if (!t.act) return t.cap ? el('div', 'mate capped', c, el('small', '', t.cap)) : c;
			const b = make({ label: '', act: t.act, aria: t.label, style: t.on ? 'on' : undefined }, { cls: 'swatch' });
			b.append(c);
			if (t.cap) { b.append(el('small', '', t.cap)); b.classList.add('capped'); }
			return b;
		}));
		case 'choose': return el('div', 'chooses', ...p.items.map((t) => {
			const less = make({ label: '', act: () => t.step(-1), aria: t.label + ': the one before' }, { cls: 'square' }), more = make({ label: '', act: () => t.step(1), aria: t.label + ': the next' }, { cls: 'square' });
			less.append(icon('back')); more.append(icon('next'));
			return el('div', 'choose', less, el('span', '', el('small', '', t.label), t.value), more);
		}));
	}
}

/** Lay rows out one under another, each heading opening a part of its own. */
function lay(into: HTMLElement, rows: Row[], circled: boolean) {
	let box = into, pre: HTMLElement | null = null, red = false;
	for (const r of rows) {
		if (r.title !== undefined) { box = el('section', '', el('h2', '', r.title)); into.append(box); pre = null; red = false; continue; }
		if (r.cls === 'end-panel') { box = into; pre = null; continue; }
		// (a table drawn in letters keeps its columns)
		if (!r.plain && r.segs.some((s) => !isButton(s) && s.face === 'art')) {
			if (!pre) box.append((pre = el('pre')));
			pre.append(r.segs.map((s) => (isButton(s) ? '' : s.t)).join('').trimEnd() + '\n');
			continue;
		}
		const e = piece(r, circled);
		if (!e) continue;
		pre = null;
		// (one red button to a part of the page: the first is the next step, what follows it another way)
		for (const b of e.matches('button.go') ? [e] : [...e.querySelectorAll('button.go')]) { if (red) b.classList.remove('go'); red = true; }
		box.append(e);
	}
	for (const s of into.querySelectorAll('section')) if (s.childElementCount === 0) s.remove();
	for (const d of [...into.querySelectorAll('.door')]) {
		if (d.parentElement?.classList.contains('doors')) continue;
		const run = [d]; while (run[run.length - 1].nextElementSibling?.classList.contains('door')) run.push(run[run.length - 1].nextElementSibling!);
		if (run.length > 1) { const box = el('div', 'doors'); d.before(box); box.append(...run); }
	}
}

/** The clocks, moved on without redrawing the page. */
export function tickPage() {
	if (!host || host.hidden) return;
	for (const e of host.querySelectorAll<HTMLElement>('[data-timer]')) {
		const t = opts.clock(e.dataset.timer!) ?? '';
		if (e.textContent !== t) e.textContent = t;
	}
}

type Asked = { rows: Row[]; o: PageOptions; dock: Row[] };
const asked = new Map<'book' | 'village', Asked>();
/** (the town's own sheets lie over a page that stands beside it) */
const topmost = () => { const b = asked.get('book'), v = asked.get('village'); return b && !(b.o.dock && v) ? b : v ?? b; };

/** Put away a page of the book's, or of the village's: the other, if it is up, is seen again. */
export function hidePage(owner: 'book' | 'village' = 'book') {
	const was = topmost();
	asked.delete(owner);
	const next = topmost();
	if (next) { if (next !== was) draw(next); return; }
	waiting = null;
	if (!host || host.hidden) return;
	host.hidden = true;
	host.textContent = '';
	host.classList.remove('side', 'low');
	take(0, 0);
	document.getElementById('app')?.removeAttribute('inert');
}

function ensure(): HTMLElement {
	if (host) return host;
	const style = document.createElement('style');
	style.textContent = controlFaces() + controlStyles('#clean') + wideOnly(STYLES) + HAND_STYLES + inkStyles('#clean', '#clean:not(.sheet)');
	document.head.append(style);
	host = el('div', 'gc');
	host.id = 'clean';
	host.hidden = true;
	host.addEventListener('pointerdown', () => { pressing = true; });
	// (the click comes after the finger lifts, and is done first)
	for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { if (pressing) setTimeout(() => { pressing = false; if (!typing()) settle(); }, 80); });
	addEventListener('keydown', (e) => { if (e.key === 'Escape' && host && !host.hidden && host.querySelector('.panel')) opts.shut(); });
	let w = innerWidth;
	addEventListener('resize', () => { if (innerWidth !== w && again) { w = innerWidth; again(); } });
	const desk = el('div'); desk.id = 'desk';
	document.body.append(host, desk);
	return host;
}
const typing = () => !!host && host.contains(document.activeElement) && (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement);
/** Put down the pen: what is being written is kept, and a page that waited for it is shown. */
export function penDown() { if (typing()) (document.activeElement as HTMLElement).blur(); }
let again: (() => void) | null = null;

/** On a page to be read, the first words of each part begin with a painted letter, blue and red by turns. */
function scribe(inner: HTMLElement) {
	const firsts = [...inner.querySelectorAll<HTMLElement>('.t-rubric + p')].filter((p) => !p.className && (p.textContent ?? '').length > 110 && /^[a-z]/i.test(p.textContent!));
	if (firsts.length < 2) return;
	firsts.forEach((p, i) => {
		const say = p.textContent!, letter = drawn(initial(say[0].toUpperCase(), i % 2 ? 'red' : 'blue')); if (!letter) return;
		const seen = el('span', '', say.slice(1)); seen.setAttribute('aria-hidden', 'true');
		const heard = el('span', 'unseen', say);
		p.classList.add('drop'); p.replaceChildren(heard, letter, seen);
	});
}

/**
 * Show these rows as a page of controls. `dock` rows are held at the foot, always in reach. False if any row
 * is one only the painter can draw (the page is hidden then, and the painted one seen).
 */
export function showPage(rows: Row[], o: PageOptions, dock: Row[] = []): boolean {
	const owner = o.owner ?? 'book', page = { rows, o, dock };
	if (!readable(rows) || !readable(dock)) { hidePage(owner); return false; }
	asked.set(owner, page);
	if (topmost() === page) draw(page);
	return true;
}
function draw({ rows, o, dock }: Asked) {
	const h = ensure();
	const go = () => { opts = o; build(h, rows, dock); };
	again = () => { if (!h.hidden) go(); };
	if (!h.hidden && (pressing || typing())) waiting = go;
	else go();
}

/**
 * On a phone the next step is held at the foot, under the thumb, however far the page runs: the heading, where the
 * night or the clock stands, what is asked, and its one button. The other ways stay on the page below the circle.
 */
function nextStep(page: HTMLElement, dock: HTMLElement) {
	const parts = [...page.querySelectorAll('section')];
	const part = parts.find((s) => s.querySelector('button.go')) ?? parts.find((s) => s.querySelector('.t-gold'));
	if (!part) return;
	const go = part.querySelector('button.go'), runs = part.querySelectorAll('.btns');
	const take = [part.querySelector('h2'), part.querySelector('.steps,.ticker'), part.querySelector('.role'), ...part.querySelectorAll('.t-gold'), go?.closest('.btns.both') ?? go ?? (runs.length === 1 ? runs[0] : null)];
	for (const e of take) if (e) dock.append(e);
	dock.classList.add('next');
	for (const b of part.querySelectorAll('.btns')) if (!b.childElementCount) b.remove();
	if (!part.childElementCount) part.remove();
}

/** A name on a card is as large as its longest word will go on one line. */
function fitNames(page: HTMLElement) {
	for (const e of page.querySelectorAll<HTMLElement>('.plate')) {
		let size = Math.min(58, Math.max(40, pageW() * 0.14));
		do e.style.fontSize = size + 'px'; while (e.scrollWidth > e.clientWidth && (size -= 2) >= 20);
		e.classList.toggle('broken', e.scrollWidth > e.clientWidth);
	}
}

/** The ways off a card: back at the left and on at the right; long ones one under another, the way on first. */
function waysOff(back: Button[], on: Button[]): HTMLElement {
	const long = [...back, ...on].reduce((k, b) => k + b.label.length, 0) > 32;
	return el('div', 'beside' + (long ? ' stack' : ''), ...(long ? [...on, ...back] : [...back, ...on]).map((b) => make(b)));
}

/** A sheet over the town: its heading, what is on it, the way back to the menu if it came from there. */
function sheet(h: HTMLElement, rows: Row[], title: string, at: number, sign: string) {
	const scrim = el('div', 'scrim'), panel = el('div', 'panel'), nav = rows.find((r) => r.plain?.k === 'nav')?.plain;
	scrim.onclick = press(opts.shut);
	const left = rows.filter((r) => !r.foot && r.plain?.k !== 'nav'), i = left.findIndex((r) => r.title === title), head = el('div', 'head');
	if (i >= 0) left.splice(i, 1);
	if (nav?.k === 'nav' && !/^close$/i.test(nav.label)) { const b = make({ label: '', act: nav.act, aria: nav.label, style: 'quiet' }, { cls: 'square' }); b.append(icon('back')); head.append(b); }
	const x = make({ label: '', act: opts.shut, aria: 'Close', style: 'quiet' }, { cls: 'square' });
	x.append(icon('close'));
	head.append(el('h1', 'title', title), x);
	panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', title);
	lay(panel, left, false);
	panel.prepend(head);
	const round = rows.find((r) => r.plain?.k === 'circle')?.plain as Extract<Plain, { k: 'circle' }> | undefined;
	const on = rows.find((r) => r.foot)?.foot?.on;
	if (on) panel.append(make(on));
	h.append(scrim, panel);
	if (round) { const pad = getComputedStyle(panel), w = panel.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight); (panel.querySelector('section:has(.seg)') ?? panel.querySelector('.seg') ?? head).after(circle(round, w, 440)); }
	panel.scrollTop = sign === shown ? at : 0;
	if (shown !== sign) pageTurned();
	shown = sign;
}

/** What stood on each side of the opening when this page was last drawn. */
let sides: { sign: string; left: Set<string>; right: Set<string> } | null = null;
/**
 * The page over both sides of the opening. It is divided evenly when it is first opened; after that everything stays
 * on the side it was on for as long as the page is open, however much is added or taken away.
 */
function bothSides(inner: HTMLElement, high: number, sign: string, turn?: string) {
	interface Unit { el: HTMLElement; sec: HTMLElement | null; key: string; h: number; /** The right side may begin here. */ may: boolean }
	const left = el('div', 'side'), right = el('div', 'side'), units: Unit[] = [], count = new Map<string, number>();
	left.append(...inner.childNodes);
	inner.append(left, right);
	let head = '';
	const unit = (x: HTMLElement, sec: HTMLElement | null, may: boolean) => {
		const said = (x.textContent ?? '').slice(0, 24);
		if (x.matches('h2')) head = said;
		const k = `${head}|${x.tagName}|${said}`, n = (count.get(k) ?? 0) + 1;
		count.set(k, n);
		units.push({ el: x, sec, key: k + n, h: 0, may });
	};
	for (const c of [...left.children] as HTMLElement[]) {
		if (!c.matches('section') || !c.childElementCount) { unit(c, null, !units.at(-1)?.el.matches('h2')); continue; }
		// (a part that fits on one side is not broken over two, nor is a heading left behind by what it heads)
		const whole = c.offsetHeight < high * 0.62, kids = [...c.children] as HTMLElement[];
		kids.forEach((k, i) => unit(k, c, !i || (!whole && !kids[i - 1].matches('h2,.t-dim,.t-rubric'))));
	}
	if (units.length < 2) return;
	const known = sides?.sign === sign ? sides : null;
	let at = turn ? units.findIndex((u) => u.el.matches('h2') && u.el.textContent?.trim() === turn) : known ? units.findIndex((u) => known.right.has(u.key)) : -1;
	// (its first line may have changed its words: what comes with it goes with it)
	while (at > 0 && units[at].sec && units[at - 1].sec === units[at].sec && !known!.left.has(units[at - 1].key)) at--;
	if (at < 1) {
		const top = left.getBoundingClientRect().top, end = left.getBoundingClientRect().height;
		let best = Infinity;
		units.forEach((u, i) => {
			if (!i || !u.may) return;
			const y = u.el.getBoundingClientRect().top - top, tall = Math.max(y, end - y);
			if (tall < best) { best = tall; at = i; }
		});
	}
	if (at > 0) {
		const first = units[at], sec = first.sec;
		let from: Element | null = first.el;
		if (sec && sec.firstElementChild !== first.el) {
			const on = sec.cloneNode(false) as HTMLElement;
			for (let x: Element | null = first.el; x;) { const next: Element | null = x.nextElementSibling; on.append(x); x = next; }
			right.append(on);
			from = sec.nextElementSibling;
		} else if (sec) from = sec;
		while (from) { const next: Element | null = from.nextElementSibling; right.append(from); from = next; }
	}
	const on = (a: Unit[]) => new Set(a.map((u) => u.key));
	sides = { sign, left: on(at > 0 ? units.slice(0, at) : units), right: on(at > 0 ? units.slice(at) : []) };
}
/** The width of the book's edge, which the town is not drawn under. */
const BOARD = 14;
/** Room kept under the circle for whoever is picked, so that it does not change its size as they are. */
const RAIL_REST = 246;
function build(h: HTMLElement, rows: Row[], dock: Row[]) {
	const at = h.querySelector('.body')?.scrollTop ?? 0, overAt = h.querySelector('.panel')?.scrollTop ?? 0;
	const held = document.activeElement instanceof HTMLButtonElement && h.contains(document.activeElement) ? document.activeElement : null;
	const mark = held && (held.getAttribute('aria-label') ?? held.textContent);
	const find = <K extends Plain['k']>(k: K) => rows.find((r) => r.plain?.k === k)?.plain as Extract<Plain, { k: K }> | undefined;
	const nav = find('nav'), tabs = nav ? undefined : find('tabs'), ring = find('circle'), list = tabs ? find('list') : undefined;
	const title = nav || opts.sheet ? rows.find((r) => r.title !== undefined)?.title : undefined;
	const sign = (list ? list.text + tabs!.tabs.find((t) => t.on)?.label : title ?? '') + opts.place;
	const back = nav ? { label: nav.label, act: nav.act } : undefined;
	h.hidden = false;
	h.style.setProperty('--cup', cupRing(sign));
	h.toggleAttribute('data-day', opts.day);
	h.classList.toggle('sheet', !!opts.sheet);
	h.classList.toggle('leaf', !!opts.leaf || !!opts.card);
	h.classList.toggle('card', !!opts.card);
	// (beside or under the town, which stays in use; a circle of seats under it would be too small to read)
	const stand = opts.sheet || (opts.dock === 'low' && ring) ? null : opts.dock ?? null;
	h.classList.toggle('side', stand === 'side');
	h.classList.toggle('low', stand === 'low');
	h.classList.toggle('rail', !!opts.rail && stand === 'side');
	h.classList.toggle('snug', !!opts.snug);
	// (a sheet of the town's own lies on the page that stands beside it: the town does not move for it)
	const below = opts.sheet && opts.owner === 'village' ? asked.get('book')?.o : undefined;
	take(stand === 'side' ? (opts.rail ? railWidth() + BOARD : sideWidth()) : below?.dock === 'side' ? (below.rail ? railWidth() + BOARD : sideWidth()) : 0, stand === 'low' ? lowHeight() : 0);
	document.getElementById('app')?.toggleAttribute('inert', !stand);
	h.textContent = '';
	if (opts.sheet) { sheet(h, rows, title ?? '', overAt, sign); return; }

	const voice = opts.card ? find('voice') : undefined;
	if (voice) h.append(piece(rows.find((r) => r.plain === voice)!, false)!);
	const top = el('header', 'top');
	if (back) { const b = make({ ...back, label: '', aria: back.label }, { cls: 'square back' }); b.append(icon('back')); if (deskbound()) b.dataset.key = 'escape'; top.append(b); }
	top.append(el('h1', 'title', list?.text ?? title ?? ''));
	for (const b of [...(list?.buttons ?? []), ...(nav?.right ? [nav.right] : [])]) top.append(make(b));
	if (list && deskbound()) top.append(make({ label: '?', aria: 'Keys', act: showKeys, style: 'quiet' }, { cls: 'square' }));
	if (opts.size && !(opts.dock === 'low' && ring)) top.append(make({ label: opts.dock ? 'Larger' : 'Smaller', act: opts.size, style: 'quiet' }));
	if (list || nav) h.append(top);

	const body = el('div', 'body'), inner = el('div', 'in');
	body.append(inner);
	h.append(body);
	const feet = rows.filter((r) => r.foot).map((r) => r.foot!), foot = { back: feet.find((f) => f.back)?.back, on: feet.find((f) => f.on)?.on };
	let left = rows.filter((r) => !r.over && !(voice && r.plain === voice) && !r.foot && !(tabs && r.plain === tabs) && r.plain?.k !== 'nav' && r.plain?.k !== 'circle' && !(list && r.plain === list));
	if (title !== undefined) { const i = left.findIndex((r) => r.title === title); left = [...left.slice(0, i), ...left.slice(i + 1)]; }
	const rest = ring ? el('div', 'rest in') : inner;
	if (ring && rest !== inner) inner.append(rest);
	lay(rest, left, !!ring);
	const fixed = el('section', 'dock');
	lay(fixed, dock, !!ring);
	// (the foot's way back is at the head of the page already; a way on is held in reach)
	// (but the one before, where a page has one, stands beside the next)
	const before = foot.back && /^</.test(foot.back.label) && !/back$/i.test(foot.back.label) ? foot.back : null;
	if (before) fixed.append(el('div', 'beside', make(before), foot.on && make(foot.on)));
	else if (foot.on && !opts.card) fixed.append(make(foot.on));
	const ways = find('feet');
	if (ways) fixed.append(waysOff(ways.back, ways.on));
	if (ring) {
		// (what is done to the circle itself comes after what is done next)
		const tools = rest.firstElementChild;
		if (tools?.matches('.btns')) rest.insertBefore(tools, rest.querySelector('section:has(.past)'));
		if (!dock.length && !beside() && !opts.rail) nextStep(rest, fixed);
	}
	if (fixed.childElementCount) h.append(fixed);
	if (tabs) h.append(el('nav', 'bar', ...tabs.tabs.map((t) => {
		const b = make({ label: '', act: t.act });
		b.append(icon(BAR_ICONS[t.label] ?? 'more'), BAR_NAMES[t.label] ?? t.label);
		b.setAttribute('aria-pressed', String(t.on));
		return b;
	})));
	if (ring) {
		if (!dock.length && left.length && !opts.rail) inner.classList.add('two');
		const wide = beside(), w = !inner.classList.contains('two') || !wide ? inner.clientWidth : flat() ? inner.clientWidth - 20 * 16 - 32 : (inner.clientWidth - 104) / 2;
		const room = opts.rail ? body.clientHeight - 22 - Math.max(RAIL_REST, ([...rest.children] as HTMLElement[]).reduce((k, e) => k + e.offsetHeight + 10, 0)) : wide || dock.length ? body.clientHeight - 36 : body.clientHeight - 20;
		inner.prepend(circle(ring, w, room));
	}
	const over = rows.filter((r) => r.over);
	if (over.length) {
		const scrim = el('div', 'scrim'), panel = el('div', 'panel');
		scrim.onclick = press(opts.shut);
		const x = make({ label: '', act: opts.shut, aria: 'Close', style: 'quiet' }, { cls: 'square x' });
		x.append(icon('close'));
		panel.setAttribute('role', 'dialog');
		lay(panel, over, false);
		panel.append(x);
		h.append(scrim, panel);
		panel.scrollTop = overAt;
	}
	// (a circle over both pages lies on a sheet of its own: no fold runs through its middle)
	// (nor through what is told to everyone: a plaque hung across the opening)
	const plaque = !!inner.querySelector('.told');
	h.classList.toggle('open', plaque || !!ring && !inner.classList.contains('two')); h.classList.toggle('hung', plaque);
	h.append(el('i', 'fold'), el('i', 'ribbon'));
	scribe(inner);
	// (a page with words enough runs over both sides of the opening)
	if (!ring && !opts.card && pageW() >= 900 && !inner.querySelector('.told')) { inner.classList.add('pages'); if (inner.querySelector('.bookhead')) inner.classList.add('first'); else bothSides(inner, body.clientHeight, sign, opts.turn); }
	if (opts.leaf || opts.card) h.append(ivy(h.clientWidth, h.clientHeight, pageW() >= 900 && !opts.card, !opts.day));
	// The beasts stand at the foot of a leaf with room for them.
	if (opts.leaf && !ring && (!inner.classList.contains('pages') || inner.classList.contains('first')) && inner.offsetHeight <= body.clientHeight) {
		const last = inner.lastElementChild, free = body.getBoundingClientRect().bottom - (last?.getBoundingClientRect().bottom ?? 0);
		if (free > 150) inner.append(el('div', 'beasts', ...beasts(opts.leaf.theme, opts.leaf.seed).map((m) => pixels(m.px, innerWidth >= 700 ? 4 : 3))));
	}
	// (the same page drawn again stays where it was read to)
	body.scrollTop = sign === shown ? at : 0;
	if (opts.card) { fitNames(inner); void document.fonts?.ready.then(() => fitNames(inner)); }
	// (a card longer than the screen says so, until its end has been seen: what is under the fold is not to be missed)
	if (opts.card) {
		const more = el('div', 'more-below', icon('next')), look = () => { more.hidden = body.scrollTop + body.clientHeight > body.scrollHeight - 12; };
		more.setAttribute('aria-hidden', 'true');
		body.after(more); body.onscroll = look; look();
	}
	if (shown !== sign) pageTurned();
	shown = sign;
	const next = entered && [...h.querySelectorAll<HTMLInputElement>('input')].find((x) => x.dataset.field === entered && !x.value);
	entered = '';
	if (next) next.focus({ preventScroll: true });
	else if (mark) [...h.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === mark)?.focus({ preventScroll: true });
}

/** Words that stand for a whole paragraph, on the first of the rows it is broken over. */
export const paragraph = (rows: Row[], text: string, tone?: Tone): Row[] => rows.map((r, i) => as(i ? { k: 'none' } : { k: 'para', text, tone }, r));
