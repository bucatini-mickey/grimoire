/**
 * back.ts - the phone's own Back (a button, or a swipe from the edge) goes back a page in the app, as people expect,
 * where it used to shut the whole thing in the middle of a game. One entry is kept in the browser's history above
 * the page's own; Back takes it off, what is open is closed as its own button would, and the entry is put back.
 * With nothing left to close it says so, and the next Back leaves.
 */
import { closeSheet } from './sheet.ts';
import { tell } from './tell.ts';

const LEAVE_MS = 4000;
type Mark = { grimoire?: 'base' | 'up' } | null;
let want = '', ours = false, leaving = 0;
const mark = () => (history.state as Mark)?.grimoire;

/** Change the address shown for this page without going anywhere. */
export function setAddress(url: string) {
	history.replaceState(history.state, '', url);
	want = location.href;
}
/** Whether a change of address just now was only our own entry coming off (nothing is to be opened for it). */
export const ownBack = () => ours;

const up = () => { if (mark() !== 'up' && Date.now() > leaving) history.pushState({ grimoire: 'up' }, '', want || location.href); };

/** Close or leave the topmost thing, as its own button would. False if there is nothing to go back from. */
function goBack(): boolean {
	const press = (b: HTMLButtonElement | null | undefined) => { b?.click(); return !!b; };
	const keys = document.querySelector<HTMLDialogElement>('dialog[open]');
	if (keys) { keys.close(); return true; }
	if (closeSheet()) return true;
	const page = document.querySelector('#clean:not([hidden])');
	if (!page) return false;
	const panel = page.querySelector('.panel');
	if (panel) return press(panel.querySelector<HTMLButtonElement>('.head button, button.x'));
	return press(page.querySelector<HTMLButtonElement>('.top button.back'))
		|| press([...page.querySelectorAll<HTMLButtonElement>('.bar button')].filter((b, i, all) => i === 0 && all.slice(1).some((o) => o.getAttribute('aria-pressed') === 'true'))[0]);
}

export function wireBack() {
	if (!mark()) history.replaceState({ grimoire: 'base' }, '');
	want = location.href;
	// (a browser passes over an entry made before the page was touched)
	for (const k of ['pointerup', 'keydown']) addEventListener(k, up, true);
	addEventListener('popstate', (e) => {
		if ((e.state as Mark)?.grimoire !== 'base') return;
		// (the entry below may still hold the address this page began with)
		if (want && location.href !== want) { ours = true; setTimeout(() => { ours = false; }, 200); history.replaceState(e.state, '', want); }
		if (goBack()) { leaving = 0; up(); return; }
		leaving = Date.now() + LEAVE_MS;
		tell('Go back once more to leave.');
	});
}
