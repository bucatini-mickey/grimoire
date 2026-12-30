/** soundpage.ts - the page of sounds, the same on every phone: how loud, and one to choose for each moment, heard as it is tapped. */
import { btn, buttonBlock, endPanel, rubric } from './ascii.ts';
import type { Row } from './ascii.ts';
import type { PublicView } from '../net/views.ts';
import { asFirst, atNight, choicesOf, isFirst, MOMENTS, ORDER, picked, pickSound, setVolume, sound, tryOut, volume, type Volume } from '../town/sounds.ts';

export function soundRows(prose: (t: string, ink?: 'dim') => Row[], render: () => void, width?: number): Row[] {
	const vol = volume(), at = (v: Volume, label: string) => btn(label, () => { setVolume(v); if (v) tryOut('bell', picked('bell')); render(); }, { style: vol === v ? 'on' : undefined });
	return [
		...prose('Tap one to hear it and choose it. These are for this phone only; its own volume and silent switch still decide.', 'dim'),
		rubric('How loud'), buttonBlock([at(0, 'Off'), at(1, 'Quiet'), at(2, 'Full')], width),
		...prose('Nothing sounds when somebody is woken at night, and buttons and steps are silent then, so no phone gives anyone away. Round one table, nightfall, deaths, votes and the like come from the Storyteller\u2019s phone alone, unless you choose a volume here.', 'dim'),
		...ORDER.flatMap((m) => [
			rubric(MOMENTS[m].label), ...prose(MOMENTS[m].about, 'dim'),
			buttonBlock(choicesOf(m).map((c) => btn(c.name, () => { pickSound(m, c.id); tryOut(m, c.id); render(); }, { style: picked(m) === c.id ? 'on' : undefined, aria: `${MOMENTS[m].label}: ${c.name}` })), width)
		]), ...(isFirst() ? [] : [buttonBlock([btn('Put them all back as they were', () => { asFirst(); render(); }, { style: 'quiet' })], width)]), endPanel()
	];
}

/** What the whole table sees change, heard: dusk, dawn, a death, the end. (Never a waking: that is nobody else's business.) */
export function heardView(was: PublicView | null, now: PublicView) {
	atNight(now.phase === 'night');
	if (!was || was.phase === 'setup') return;
	const living = (v: PublicView) => v.seats.filter((s) => s.alive).length, turned = was.phase !== now.phase, fell = living(now) < living(was);
	if (now.phase === 'over') { if (turned) sound('end', { rate: now.winner === 'evil' ? 0.75 : 1 }); return; }
	if (turned) sound(now.phase === 'night' ? 'night' : 'dawn');
	if (fell) sound('death', { wait: turned && now.phase === 'day' ? 2 : 0 });
}

let pressed = false;
/** A sound for each button pressed, for whoever has chosen one. (Not for one that has just made a sound of its own.) */
export function hearButtons() {
	if (pressed) return;
	pressed = true;
	addEventListener('click', (e) => { if ((e.target as Element | null)?.closest?.('button,[role=button]')) sound('page'); });
}
