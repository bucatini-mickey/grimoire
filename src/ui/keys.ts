/**
 * keys.ts - the keyboard, on a computer: what each key does, and the list of them that "?" opens. A key only
 * presses a button that is on the screen, so nothing can be done by one that a tap could not do.
 */
const KEYS: [string, string][] = [
	['Arrows or W A S D', 'Walk in the town (hold to keep walking)'],
	['M', 'The town\u2019s menu'],
	['C', 'Face'],
	['T', 'Talk, or mute yourself'],
	['1 to 5', 'The pages along the foot'],
	['Esc', 'Close what is open'],
	['?', 'This list']
];

/** A computer, as far as can be told: a wide screen and a mouse. */
export const deskbound = () => innerWidth >= 900 && matchMedia('(pointer:fine)').matches;

let list: HTMLDialogElement | null = null;
export function showKeys() {
	if (list) { list.close(); return; }
	const d = document.createElement('dialog'), h = document.createElement('h2'), dl = document.createElement('dl'), shut = document.createElement('button');
	d.id = 'keys';
	h.textContent = 'Keys';
	for (const [k, what] of KEYS) {
		const dt = document.createElement('dt'), dd = document.createElement('dd');
		dt.textContent = k; dd.textContent = what;
		dl.append(dt, dd);
	}
	shut.type = 'button'; shut.textContent = 'Close';
	shut.onclick = () => d.close();
	d.onclick = (e) => { if (e.target === d) d.close(); };
	d.onclose = () => { d.remove(); list = null; };
	d.append(h, dl, shut);
	document.body.append(d);
	list = d;
	d.showModal();
}

let wired = false;
/** From the first page or the first sight of the town, whichever comes sooner. */
export function wireKeys() {
	if (wired) return;
	wired = true;
	const style = document.createElement('style');
	style.textContent = KEY_STYLES;
	document.head.append(style);
	addEventListener('keydown', (e) => {
		const at = e.target as Element | null;
		if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || at?.closest?.('input,textarea,select,[contenteditable]')) return;
		if (e.key === '?') { e.preventDefault(); showKeys(); return; }
		if (list) return;
		const page = document.querySelector<HTMLElement>('#clean:not([hidden])'), press = (q: string, n = 0) => document.querySelectorAll<HTMLButtonElement>(q)[n]?.click();
		// (a page or a question over the others has the keys to itself)
		if (page && !page.classList.contains('sheet')) {
			if (/^[1-9]$/.test(e.key) && !page.querySelector('.panel')) press('#clean .bar button', +e.key - 1);
			if (!page.matches('.side,.low')) return;
		}
		const part = ({ m: 'menu', c: 'camera', t: 'voice' } as Record<string, string>)[e.key.toLowerCase()];
		if (part && (!page || part === 'menu' || !page.classList.contains('sheet'))) press(`#town-ui:not([hidden]) button[data-act="${part}"]`);
	});
}

/** The list's look, beside the pages' own. */
const KEY_STYLES = `
#keys{border:6px double #c99a3c;background:#2a211b;color:#f3ead6;padding:20px 24px;max-width:32rem;font:400 17px/1.4 "Grimoire Sans",Recursive,"Trebuchet MS",sans-serif}
#keys::backdrop{background:rgba(10,7,5,.5)}
#keys h2{margin:0 0 14px;font:700 32px/1.1 "Grimoire Title",Georgia,serif}
#keys dl{display:grid;grid-template-columns:auto 1fr;gap:10px 20px;margin:0 0 18px}
#keys dt{font-weight:700;color:#e8be60}#keys dd{margin:0}
#keys button{font:inherit;font-weight:700;color:inherit;background:#4a3c30;border:0;padding:10px 20px;min-height:44px;cursor:pointer}
#keys button:focus-visible{outline:3px solid #e8be60;outline-offset:2px}`;
