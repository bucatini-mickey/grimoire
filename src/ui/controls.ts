/**
 * controls.ts - the look of the pages made of real controls (the script sheet, the Storyteller's night and
 * day): flat buttons with pixel-notched corners and a darker foot, pixel art for people, a broad-pen hand
 * for titles and names (black-letter is kept for the book's cover). Dark, like the village's bar, with the book's vellum for daylight. Only styles: it knows
 * nothing of any game.
 *
 * Every button is at least 44px tall. Red is the one next step; gold is what is chosen; blue and red
 * together are a pair of answers.
 */
import { VELLUM, inkwash, vellum } from './leaf.ts';
import { GROUNDS, type Ground } from './backdrop.ts';

declare const __FACE_SANS__: string | null | undefined;
declare const __FACE_TITLE__: string | null | undefined;
declare const __FACE_TEXT__: string | null | undefined;

const SANS = typeof __FACE_SANS__ === 'string' ? __FACE_SANS__ : '';
const TITLE = typeof __FACE_TITLE__ === 'string' ? __FACE_TITLE__ : '';
const TEXT = typeof __FACE_TEXT__ === 'string' ? __FACE_TEXT__ : '';

/** The three faces (a broad pen for titles, a book's face for the pages, a plain one for the town and its buttons) as style rules: they travel inside the page, so nothing is asked of the network. */
export const controlFaces = () =>
	(SANS ? `@font-face{font-family:"Grimoire Sans";src:url("data:font/woff2;base64,${SANS}") format("woff2");font-weight:400 800}` : '')
	+ (TITLE ? `@font-face{font-family:"Grimoire Title";src:url("data:font/woff2;base64,${TITLE}") format("woff2");font-weight:400 700;size-adjust:108%}` : '')
	+ (TEXT ? `@font-face{font-family:"Grimoire Text";src:url("data:font/woff2;base64,${TEXT}") format("woff2");font-weight:400 900;size-adjust:110%}` : '');

/** A square of a ring round a person's picture with its corners bitten off, `n` pixels. */
const notch = (n: number) => `polygon(0 ${n}px,${n}px ${n}px,${n}px 0,calc(100% - ${n}px) 0,calc(100% - ${n}px) ${n}px,100% ${n}px,100% calc(100% - ${n}px),calc(100% - ${n}px) calc(100% - ${n}px),calc(100% - ${n}px) 100%,${n}px 100%,${n}px calc(100% - ${n}px),0 calc(100% - ${n}px))`;

const NIGHT = '--page:#1b1512;--dock:#2b231c;--up:#4d3f32;--up2:#352a20;--rule:#46382a;--edge:#a08f73;--ink:#f3e8d0;--bright:#fff7e5;--dim:#d3c5ab;--gold:#e8be60;--good:#b9d2ec;--bad:#ffb09d;--field:#1b1512';
const DAY = '--page:#ece5d4;--dock:#dccfb1;--up:#c4b189;--up2:#9c885e;--rule:#b7a47c;--edge:#86704a;--ink:#241c17;--bright:#241c17;--dim:#54483a;--gold:#8c2a22;--good:#27496b;--bad:#8c2a22;--field:#f8f2e2';

/** The ornament ruled under a heading: a line with a lozenge on it, as the book's painted headings end. */
const ruled = (c: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="9" shape-rendering="crispEdges"><path fill="${c}" d="M0 4h40v1H0zM56 4h40v1H56zM47 0h2v2h2v2h2v1h-2v2h-2v2h-2V7h-2V5h-2V4h2V2h2z"/></svg>`)}")`;

/**
 * Ink on a page: the lettering is uneven, dark where it pooled and brown and thin where the pen ran dry (the large more
 * than the small, which must read as clearly as ever), and it has sunk a little way into the sheet. The page has
 * a stain or two, on a few the ring of a cup (leaf.ts), and is worn dark at its edges. All of it stands still, and costs nothing to scroll.
 */
export function inkStyles(root: string, page: string): string {
	const large = ['h2', '.title', '.plate', '.bigger', '.huge', '.bookhead b', '.role b', '.middle b'], small = ['p:not([class])', '.seat:not(.now) .name'];
	const all = (list: string[]) => list.map((s) => `${page} ${s}`).join(',');
	return `
${root}{--wash:${inkwash([247, 243, 236], [182, 176, 166])};--wash2:${inkwash([240, 236, 228], [200, 194, 184])};--soft:rgba(240,236,228,.16);--worn:rgba(0,0,0,.62);--stain:rgba(176,120,62,.1)}
${root}[data-day]{--wash:${inkwash([26, 17, 13], [136, 96, 62])};--wash2:${inkwash([28, 20, 15], [92, 69, 50])};--soft:rgba(70,38,16,.34);--worn:rgba(112,70,26,.46);--stain:rgba(134,84,32,.15)}
${page}{background-image:var(--cup,none),radial-gradient(ellipse 34% 17% at 84% 14%,var(--stain) 76%,transparent),radial-gradient(ellipse 42% 20% at 10% 79%,var(--stain) 64%,transparent),radial-gradient(ellipse 78% 74% at 50% 48%,transparent 50%,var(--worn) 135%),var(--paper);background-size:100% 100%,100% 100%,100% 100%,100% 100%,${VELLUM * 4}px}
${page} p,${page} small,${page} label{text-shadow:0 0 1.5px var(--soft)}
${page} button small{text-shadow:none}
/* (the painted first letter keeps its own red or blue; the lines are a little taller, for ink is cut off at their edges) */
@supports ((-webkit-background-clip:text) or (background-clip:text)){@media not (forced-colors:active){
${all([...large, ...small])}{background-image:var(--wash);background-size:${VELLUM * 2}px;-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none}
${all(large)}{line-height:1.28;padding-bottom:.08em}
${all(small)}{background-image:var(--wash2)}
}}
`;
}

/** The styles, for a page whose root element is `root`; `data-day` on it turns the page to vellum. */
export const controlStyles = (root = ':root') => `
${root}{color-scheme:dark;${NIGHT};--paper:${vellum([27, 21, 18])};--ruled:${ruled('#a8883f')};--red:#ef8a76;--notch:${notch(4)};--notch2:${notch(3)};--sans:"Grimoire Text","Grimoire Sans",Recursive,"Trebuchet MS",system-ui,sans-serif;--title:"Grimoire Title","Grimoire Sans",Georgia,serif}
${root}[data-day]{color-scheme:light;${DAY};--paper:${vellum()};--ruled:${ruled('#8c6a30')};--red:#a8392c}
.gc,.gc *{box-sizing:border-box}

.gc{font:400 16px/1.4 var(--sans);color:var(--ink);background:var(--page);-webkit-text-size-adjust:100%}
.gc{background:var(--page) var(--paper);background-size:${VELLUM * 4}px}
.gc [hidden]{display:none!important}
.gc button{font:700 16px/1.2 var(--sans);color:var(--ink);background:var(--up);border:0;border-radius:0;min-height:50px;min-width:44px;padding:0 12px 4px;box-shadow:inset 0 -5px 0 var(--up2);clip-path:var(--notch);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.gc button:active{transform:translateY(3px);box-shadow:inset 0 -2px 0 var(--up2);filter:brightness(.93)}
.gc button.go:active{box-shadow:inset 0 -2px 0 #742018}.gc button[aria-pressed="true"]:active{box-shadow:inset 0 -2px 0 #ab8436}
.gc button:disabled:active{filter:none}
.gc button:disabled{opacity:.45;cursor:default;transform:none}
.gc button:focus-visible{outline:3px solid var(--bright);outline-offset:-7px}
.gc button.go{background:#a8392c;box-shadow:inset 0 -5px 0 #742018;color:#fff7e4;min-height:56px;font-size:17px}
.gc button[aria-pressed="true"],.gc button.gold{background:#e8be60;box-shadow:inset 0 -5px 0 #ab8436;color:#1b1512}
.gc button.blue,.gc button.trust[aria-pressed="true"]{background:#3d6590;box-shadow:inset 0 -5px 0 #274666;color:#fff}
.gc button.suspect[aria-pressed="true"]{background:#a8392c;box-shadow:inset 0 -5px 0 #742018;color:#fff7e4}
.gc button.square{width:50px;padding:0 0 4px;flex:none;display:grid;place-items:center}
.gc input{font:400 17px/1.3 var(--sans);color:var(--bright);background:var(--field);border:3px solid var(--edge);border-radius:0;height:52px;padding:0 12px;min-width:0;width:100%}
.gc input:focus-visible{outline:3px solid var(--gold);outline-offset:0}
.gc textarea{display:block;font:400 17px/1.55 var(--sans);color:var(--bright);background:var(--field);border:3px solid var(--edge);border-radius:0;padding:10px 12px;width:100%;min-height:9.5rem;resize:vertical;field-sizing:content;max-height:50vh}
.gc textarea:focus-visible{outline:3px solid var(--gold);outline-offset:0}
.gc textarea::placeholder,.gc input::placeholder{color:var(--dim);opacity:1}
.gc .row{display:flex;gap:10px}
.gc .row>button{flex:1 1 0;min-width:0}
.gc .row>button.square{flex:none}
.gc .small{font-size:14px;line-height:1.35;color:var(--dim);margin:0}
.gc .big{font-weight:800;font-size:20px;line-height:1.25;color:var(--bright);margin:0}
.gc .title{font:700 30px/1.1 var(--title);color:var(--bright);margin:0;min-width:0;overflow-wrap:anywhere}
/* As a scribe would: the first letter in red, and a ruled ornament under a heading. */
.gc .title::first-letter,.gc h2::first-letter{color:var(--red)}
.gc h2::after{content:"";display:block;height:9px;margin-top:5px;background:var(--ruled) left center repeat-x}
.gc .bar{flex:none;display:grid;grid-auto-flow:column;grid-auto-columns:1fr;background:#101213;padding-bottom:env(safe-area-inset-bottom)}
.gc .bar button{clip-path:none;background:none;box-shadow:none;color:#d4c5ab;min-height:62px;padding:6px 2px;font-size:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.gc .bar button[aria-pressed="true"]{background:#e2dcc8;color:#1b1512}
.gc .bar button:focus-visible{outline-color:#e8be60;outline-offset:-4px}
.gc .dock{flex:none;background:var(--dock);border-top:6px double var(--gold);padding:12px 16px 14px;display:flex;flex-direction:column;gap:10px}
.gc .scrim{position:fixed;inset:0;z-index:4;background:rgba(10,7,5,.62)}
.gc .panel{position:fixed;left:0;right:0;bottom:0;z-index:5;margin:0 auto;max-width:36rem;max-height:86vh;max-height:86dvh;overflow:auto;overscroll-behavior:contain;background:var(--dock);border-top:6px double var(--gold);padding:12px 16px calc(16px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}
.gc .panel>*{flex:none}
.gc .head{display:flex;align-items:center;gap:8px}
.gc .head .title{flex:1}
.gc .ico{flex:none;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:square}
.gc .pic{display:block;flex:none;image-rendering:pixelated;clip-path:var(--notch2)}
.gc .letter{display:grid;place-items:center;flex:none;font-weight:800;clip-path:var(--notch2)}
${(Object.keys(GROUNDS) as Ground[]).map((g) => { const [a, b, c] = GROUNDS[g].map((t) => `rgb(${t.join(',')})`); return `.gc .pic[data-g="${g}"]{background:radial-gradient(circle at 50% 45%,${a} 0 36%,${b} 36% 62%,${c} 62%)}`; }).join('\n')}
.gc .dressed{position:relative;display:block;flex:none}
.gc .also{position:absolute;right:-9px;bottom:-2px;padding:2px;background:#e8be60;clip-path:var(--notch2)}
.gc .marks{position:absolute;left:-8px;top:-5px;display:flex;flex-direction:column;gap:2px}
.gc .marks i{min-width:17px;height:17px;display:grid;place-items:center;font:800 12px/1 var(--sans);background:#e8dcc0;color:#1b1512;clip-path:var(--notch2)}
.gc .marks i.bad{background:#a8392c;color:#fff7e4}.gc .marks i.good{background:#2f5f93;color:#fff}
.gc .known{position:absolute;left:50%;bottom:-4px;transform:translateX(-50%);padding:1px 6px 2px;background:#8d1524;color:#fff1dc;font:800 11.5px/1.2 var(--sans);letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;clip-path:var(--notch2)}
.gc .dressed:has(.known) .also{bottom:14px}
.gc .ring{position:relative}
.gc .seat{position:absolute;transform:translate(-50%,-30px);display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
.gc button.seat,.gc button.seat[aria-pressed]{background:none;color:var(--ink);box-shadow:none;clip-path:none;padding:0;width:84px;min-height:84px;font-weight:700;font-size:15px;line-height:1.2}
.gc button.seat:active{transform:translate(-50%,-28px)}
.gc button.seat:focus-visible{outline-offset:0}
.gc .seat .frame{--line:var(--rule);position:relative;display:block;padding:4px;background:var(--line);clip-path:var(--notch);margin-bottom:3px}
.gc .seat .pic,.gc .seat .letter{width:44px;height:44px;font-size:22px}
.gc .seat .name{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gc .seat .under{max-width:100%;font-weight:400;font-size:12.5px;line-height:1.15;color:var(--good);overflow-wrap:anywhere}
.gc .seat .under.evil{color:var(--bad)}
.gc .seat .under.dim{color:var(--dim)}
.gc .seat .badge{position:absolute;top:-7px;left:calc(50% + 14px);min-width:22px;height:22px;padding:0 4px;display:grid;place-items:center;font-size:13px;font-weight:800;line-height:1;background:#e8be60;color:#1b1512;clip-path:var(--notch2)}
.gc .seat .badge.red{background:#a8392c;color:#fff7e4}
.gc .seat .badge.hand{background:#e8be60;color:#1b1512;width:30px;height:32px;padding:0;top:-12px}.gc .seat .badge.cross{background:none;clip-path:none;color:#fff7e4;width:30px;height:36px;padding:0;top:-12px;left:auto;right:calc(50% + 10px)}.gc .seat .badge.cross svg{width:28px;height:34px}
.gc .sign{flex:none;vertical-align:-3px}
.gc .seat.suspect .frame{--line:#e0644f}.gc .seat.trust .frame{--line:#6f9fd0}.gc .seat.on .frame{--line:#e8be60}
.gc .seat.gone .frame{filter:grayscale(1);opacity:.6}
.gc .seat.gone .name{text-decoration:line-through}
.gc .many button.seat{width:66px;min-height:70px;font-size:13px}
.gc .many .seat .pic,.gc .many .seat .letter{width:34px;height:34px;font-size:18px}
.gc .many .seat .under{font-size:12px}
.gc .middle{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;width:46%;pointer-events:none}
.gc .middle b{display:block;font-weight:800;font-size:26px;line-height:1.2;color:var(--gold)}
@media (prefers-reduced-motion:reduce){.gc button:active{transform:none}.gc button.seat:active{transform:translate(-50%,-30px)}}
`;

/** Line icons for the bar and small square buttons, by what they do: the inside of a 24 by 24 SVG. */
/** A short buzz under the finger, where the phone has one: for the buttons that do the thing to do now. */
export const answer = (long = false) => { try { navigator.vibrate?.(long ? [14, 40, 22] : 12); } catch { /* no buzzer */ } };
export const ICONS = {
	key: '<path d="M4 9h7v6H4zM11 12h10M17 12v4M20 12v3"/>',
	table: '<path d="M9 9h6v6H9zM10 3h4v2h-4zM10 19h4v2h-4zM3 10h2v4H3zM19 10h2v4h-2z"/>',
	notes: '<path d="M5 6h14M5 12h14M5 18h9"/>',
	chars: '<path d="M9 4h6v6H9zM5 20v-6h14v6"/>',
	more: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
	settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9M13 4h4v6h-4zM7 14h4v6H7z"/>',
	close: '<path d="M5 5l14 14M19 5 5 19"/>',
	back: '<path d="M14 5l-7 7 7 7"/>',
	next: '<path d="M9 5l7 7-7 7"/>',
	up: '<path d="M12 20V5M5 12l7-7 7 7"/>',
	down: '<path d="M12 4v15M5 12l7 7 7-7"/>'
};
export type IconName = keyof typeof ICONS;
