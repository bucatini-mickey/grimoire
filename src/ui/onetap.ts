/**
 * onetap.ts - one tap does one thing. The lettered grid acts as a finger comes down and the real buttons as it
 * lifts, so a tap that opened a page could also press whatever that page put under the finger. Here a press counts
 * only where it began, and the second half of a double tap is not taken by a page that has only just come.
 */
const DOUBLE_MS = 350, NEAR_PX = 28;
type Spot = { x: number; y: number; at: number };
const far: Spot = { x: -999, y: -999, at: -9999 };
/** Where this press began, and the one before it. */
let down = { ...far, layer: null as Element | null }, before: Spot = far, turnedAt = -9999;

/** Another page has come up. */
export const pageTurned = () => { turnedAt = performance.now(); };

/** What a point of the page belongs to: whichever child of the body it is in. */
function layerOf(e: EventTarget | null): Element | null {
	let n = e instanceof Element ? e : null;
	while (n?.parentElement && n.parentElement !== document.body) n = n.parentElement;
	return n;
}

/** Do this when the finger on the screen lifts (at once, if there is none); never, if the press is given up. */
export function onLift(act: () => void) {
	if (!pressed) { act(); return; }
	const end = (e: Event) => {
		removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
		if (e.type === 'pointerup') act();
	};
	addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
let pressed = false;

let wired = false;
export function wireTaps() {
	if (wired) return;
	wired = true;
	addEventListener('pointerdown', (e) => { pressed = true; before = down; down = { x: e.clientX, y: e.clientY, at: e.timeStamp, layer: layerOf(e.target) }; }, true);
	for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { pressed = false; }, true);
	addEventListener('click', (e) => {
		// (a key's press, or a script's, has no finger behind it)
		if (!e.isTrusted || !e.detail) return;
		// (the time is the touch's own, however late a busy phone comes to it)
		const twice = turnedAt > before.at && down.at - before.at < DOUBLE_MS && Math.hypot(down.x - before.x, down.y - before.y) < NEAR_PX;
		const strayed = !!down.layer && layerOf(e.target) !== down.layer;
		if (twice || strayed) { e.preventDefault(); e.stopImmediatePropagation(); }
	}, true);
}
