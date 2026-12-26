/**
 * tell.ts - a small slip that says a thing was done, or could not be, over whatever page is up; it goes by itself,
 * or at a tap. For what leaves no mark on the page: a copy, a file saved, an undo from another page.
 */
const HOLD_MS = 3200;
let slip: HTMLElement | null = null, timer: ReturnType<typeof setTimeout> | undefined;

export function tell(text: string) {
	if (!slip) {
		slip = document.createElement('div');
		slip.id = 'told';
		slip.setAttribute('role', 'status');
		slip.style.cssText = 'position:fixed;left:50%;top:calc(76px + env(safe-area-inset-top));transform:translateX(-50%);z-index:70;max-width:min(30rem,calc(100vw - 32px));width:max-content;box-sizing:border-box;padding:12px 18px;background:#efe6d2;color:#241a14;border:4px double #a8883f;font:700 16px/1.35 "Grimoire Sans",Recursive,"Trebuchet MS",sans-serif;text-align:center;cursor:pointer';
		slip.onclick = () => { slip!.hidden = true; };
		document.body.append(slip);
	}
	slip.hidden = false;
	slip.textContent = text;
	clearTimeout(timer);
	// (longer words are given longer to be read)
	timer = setTimeout(() => { slip!.hidden = true; }, HOLD_MS + text.length * 25);
}

/** Copy this, and say so; or say that it could not be done. */
export async function copyText(text: string, done: string) {
	let ok = false;
	try { await navigator.clipboard.writeText(text); ok = true; } catch {
		// (an older browser, or one that keeps the clipboard shut: the old way)
		const t = document.createElement('textarea');
		t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;opacity:0';
		document.body.append(t); t.select();
		try { ok = document.execCommand('copy'); } catch { /* neither way */ }
		t.remove();
	}
	tell(ok ? done : 'This browser would not let it be copied.');
}
