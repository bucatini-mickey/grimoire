/**
 * library.ts - the way back to the shelf this book was taken from. The Library opens it with ?from=library; anyone
 * else (a player with a link, the book on its own) is shown nothing. The Library's app listens for this very address,
 * so it is gone to plainly, in the same window.
 */
import { controlFaces } from './controls.ts';

const LIBRARY = 'https://bucatini-mickey.github.io/biblioteca/';
export const fromLibrary = () => new URLSearchParams(location.search).get('from') === 'library';
export const toLibrary = () => location.assign(LIBRARY);

const STYLE = `#shelf{position:fixed;z-index:31;left:calc(12px + env(safe-area-inset-left));top:calc(12px + env(safe-area-inset-top));min-height:46px;padding:0 16px 5px 12px;border:0;font:700 16px/1.2 "Grimoire Text",Georgia,serif;color:#f0d9a4;background:#4a2a1b;box-shadow:inset 0 -5px 0 #2c170e,inset 0 3px 0 #6c4630;clip-path:polygon(0 4px,4px 4px,4px 0,calc(100% - 4px) 0,calc(100% - 4px) 4px,100% 4px,100% calc(100% - 4px),calc(100% - 4px) calc(100% - 4px),calc(100% - 4px) 100%,4px 100%,4px calc(100% - 4px),0 calc(100% - 4px));cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#shelf[hidden]{display:none}#shelf:active{transform:translateY(3px)}#shelf:focus-visible{outline:3px solid #f0d9a4;outline-offset:-7px}`;
let button: HTMLButtonElement | null = null;
/** On the table beside the shut book, over its picture (cover.ts): or taken away. */
export function showShelf(on: boolean) {
	if (!on || !fromLibrary()) { if (button) button.hidden = true; return; }
	if (!button) {
		const style = document.createElement('style'); style.textContent = controlFaces() + STYLE; document.head.append(style);
		button = document.createElement('button'); button.id = 'shelf'; button.type = 'button'; button.textContent = '\u2039 Back to the Library';
		button.onclick = toLibrary;
		// (the shut book opens to a key: not to one pressed on this)
		button.addEventListener('keydown', (e) => e.stopPropagation());
		document.body.append(button);
	}
	button.hidden = false;
}
