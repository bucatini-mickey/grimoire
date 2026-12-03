/**
 * typeface.ts - the book's lettering: Recursive in its casual, cursive, fixed-width cut (art/fonts), put
 * into the page by build.mjs so that nothing is asked of the network. It has the letters but not the boxes
 * and blocks the pages are drawn with: those stay in the device's own fixed-width face, and Recursive is
 * scaled to that face's width, so every cell lines up and the pictures are drawn as they were.
 */
declare const __FACE__: string | null | undefined;

const NAME = 'Grimoire Hand';
const DATA = typeof __FACE__ === 'string' ? __FACE__ : '';
/** The characters the file holds (Latin and its punctuation). */
const RANGE = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
/** Recursive's own advance, as a share of its size. */
const ADVANCE = 0.6;

/** The face's name, to set before another family in a style. */
export const FACE_FAMILY = `"${NAME}"`;
/** The face as a style rule, for a page that stands by itself (the script sheet): drawn a little small, so
 * that names and labels take no more room than they did. */
export const faceRule = () => (DATA ? `@font-face{font-family:${FACE_FAMILY};src:url(data:font/woff2;base64,${DATA}) format("woff2");unicode-range:${RANGE};size-adjust:96%}` : '');

/** The width of a figure over its size, in this family. */
function advance(family: string): number {
	const probe = document.createElement('span');
	probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:100px ${family}`;
	probe.textContent = '0'.repeat(20);
	document.body.appendChild(probe);
	const w = probe.getBoundingClientRect().width / 20 / 100;
	probe.remove();
	return w;
}

let ready: Promise<boolean> | null = null;
/** Make the face ready once, as wide as `system`; false where this device cannot. */
function load(system: string): Promise<boolean> {
	return ready ??= (async () => {
		if (!DATA || typeof FontFace === 'undefined') return false;
		const wide = advance(system);
		const face = new FontFace(NAME, Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0)), { unicodeRange: RANGE, sizeAdjust: `${((wide / ADVANCE) * 100).toFixed(3)}%` } as FontFaceDescriptors);
		await face.load();
		document.fonts.add(face);
		// (a browser that cannot scale a face leaves the widths unlike: the pages are better as they were)
		if (Math.abs(advance(`${FACE_FAMILY},${system}`) - wide) / wide < 0.002) return true;
		document.fonts.delete(face);
		return false;
	})().catch(() => false);
}

/** Letter a terminal in the book's face, as soon as it is ready. */
export function letter(term: { pre: HTMLElement; fit(): void }): void {
	const system = term.pre.style.fontFamily;
	void load(system).then((ok) => {
		if (!ok) return;
		term.pre.style.fontFamily = `${FACE_FAMILY},${system}`;
		term.fit();
	});
}
