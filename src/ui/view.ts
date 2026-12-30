/**
 * view.ts - how much of the screen the town has. A page of the grimoire can stand beside it (a computer) or under
 * it (a phone held upright): the town is then drawn, tapped and walked in what is left.
 */
export const taken = { right: 0, bottom: 0 };
export const viewW = () => innerWidth - taken.right;
export const viewH = () => innerHeight - taken.bottom;

/** The room there is for a page beside the town, or under it; null where it must have the whole screen. */
export function room(): 'side' | 'low' | null {
	if (innerWidth >= 1000 && innerHeight >= 520) return 'side';
	return innerHeight >= 620 && innerHeight > innerWidth ? 'low' : null;
}
export const sideWidth = () => Math.round(Math.min(620, Math.max(440, innerWidth * 0.42)));
/** A player's own page beside the town: the circle, whoever they have picked, and the talk. */
export const railWidth = () => Math.round(Math.min(430, Math.max(340, innerWidth * 0.29)));
export const lowHeight = () => Math.round(innerHeight * 0.54);

export function take(right: number, bottom: number) {
	if (taken.right === right && taken.bottom === bottom) return;
	Object.assign(taken, { right, bottom });
	const css = document.documentElement.style;
	css.setProperty('--side', right + 'px'); css.setProperty('--low', bottom + 'px');
	dispatchEvent(new Event('resize'));
}
