/**
 * loading.ts - the veil with the turning clock (index.html holds it, build.mjs draws it): up while the page
 * loads, and laid back over the page while the app waits for a fresh start of itself, so that a tap which
 * reloads is seen to have been taken even on a weak signal. Does nothing where there is no page (tests).
 */
import { hushButtons } from '../town/sounds.ts';
const veil = (): HTMLElement | null => (typeof document === 'undefined' ? null : document.getElementById('loading'));

/** The app has drawn its page: the veil comes off. */
export function loaded(): void {
	const v = veil();
	if (v) v.className = 'done';
}

/** Lay the veil over the page; a tap on it after a long wait tries again. */
export function waiting(words = 'One moment...'): void {
	hushButtons();
	const v = veil();
	if (!v) return;
	v.dataset.since = String(Date.now());
	const p = v.querySelector('p');
	if (p) p.textContent = words;
	v.className = 'over';
}

/** A fresh start of the app, with the clock turning until it comes. */
export function reload(): void {
	waiting();
	location.reload();
}
