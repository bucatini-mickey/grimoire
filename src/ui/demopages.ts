/**
 * demopages.ts - the pages of the ruling demos (rulingdemos.ts), apart from the grimoire so they can be tested: the
 * list of demos, the slim bar over the grimoire while one is open, its brief, and the page where the Storyteller
 * leaves a ruling. They draw, and say what was tapped; they have no way to touch a game.
 */
import { INNER, blank, btn, buttonBlock, endPanel, entryRow, field, mainRubric, navRow, row, rubric, txt, wrap } from './ascii.ts';
import type { Row, Tone } from './ascii.ts';
import type { RulingDemo } from './rulingdemos.ts';
import { NOTE_MAX, VERDICTS, hasNote, letter } from './rulingnotes.ts';
import type { RulingNote, RulingNotes, Verdict } from './rulingnotes.ts';

const prose = (text: string, tone?: Tone): Row[] => wrap(text, INNER).map((l) => row(txt(l, tone)));

/** Items under a rubric, each lettered by `mark` on its first line and hung beneath it on the rest. */
function items(list: string[], mark: (i: number) => string): Row[] {
	return list.flatMap((text, i) => {
		const lead = mark(i);
		return wrap(text, INNER - lead.length).map((l, k) => row(txt((k ? ' '.repeat(lead.length) : lead) + l)));
	});
}

/** Where the rules are open: the ways it could be ruled, each under its letter. */
const ways = (demo: RulingDemo): Row[] => (demo.options ? [rubric('Ways it could go'), ...items(demo.options, (i) => `${letter(i)}) `), endPanel()] : []);

export interface ListDeps {
	notes: RulingNotes;
	/** Open a demo. */
	open(id: string): void;
	/** Back to where the list was opened from. */
	back(): void;
	/** All the rulings written, copied for one paste (null: none to copy). */
	copyAll: (() => void) | null;
	copied: boolean;
}

/** The list of demos. */
export function demoListRows(demos: RulingDemo[], d: ListDeps): Row[] {
	const rows: Row[] = [navRow('Codex', d.back), mainRubric('Demos')];
	rows.push(...prose('The tricky interactions, each a game made ready for the moment the rule bites. Step through it on the real grimoire, see what the app does, and leave your ruling as a note for Claude.', 'dim'));
	rows.push(...prose('Nothing here is saved, recorded or counted as a game. A gold title has a ruling written.', 'dim'), blank());
	demos.forEach((demo, i) => rows.push(entryRow(String(i + 1), demo.title, demo.about, () => d.open(demo.id), hasNote(d.notes, demo.id) ? 'on' : undefined)));
	if (d.copyAll) rows.push(blank(), buttonBlock([btn(d.copied ? 'Copied' : 'Copy every ruling', d.copyAll)]), ...prose('Paste it into a note on the Switchboard.', 'dim'));
	return rows;
}

export interface BarDeps {
	demo: RulingDemo;
	/** Which of how many, from 1. */
	number: number;
	count: number;
	/** A ruling has been written. */
	written: boolean;
	brief(): void;
	ruling(): void;
	restart(): void;
	list(): void;
}

/** The slim bar over the grimoire while a demo is open: which it is, and the four ways off to its brief, ruling, a fresh start and the list. */
export function demoBarRows(d: BarDeps): Row[] {
	return [
		...prose(`Demo ${d.number} of ${d.count}: ${d.demo.title}`, 'gold'),
		buttonBlock([btn('Brief', d.brief), btn(d.written ? 'Ruling *' : 'Ruling', d.ruling), btn('Restart', d.restart, { style: 'quiet' }), btn('Demos', d.list, { style: 'quiet' })]),
		blank()
	];
}

export interface BriefDeps {
	demo: RulingDemo;
	/** Back to the grimoire. */
	close(): void;
	ruling(): void;
}

/** What the demo is about, what to do, and what the app does now: a page of its own. */
export function briefRows(d: BriefDeps): Row[] {
	const { demo } = d;
	return [
		navRow('Back to the demo', d.close),
		mainRubric(demo.title),
		...prose(demo.on, 'dim'),
		rubric('To rule on'), ...prose(demo.question, 'gold'), endPanel(),
		...ways(demo),
		rubric('Try this'), ...items(demo.steps, (i) => `${i + 1}. `), endPanel(),
		rubric('What the app does now'), ...items(demo.now, () => '- '), endPanel(),
		buttonBlock([btn('Begin', d.close, { style: 'primary' }), btn('My ruling', d.ruling)])
	];
}

export interface RulingDeps {
	demo: RulingDemo;
	note: RulingNote | undefined;
	/** Change the verdict or the words. */
	change(c: { verdict?: Verdict | null; text?: string }): void;
	clear(): void;
	/** Copy what is written, as a note for Claude. */
	copy(): void;
	/** Hand it to the phone's own sharing, where there is one. */
	share: (() => void) | null;
	copied: boolean;
	close(): void;
	/** Open the brief again. */
	brief(): void;
}

/** Where the Storyteller leaves a ruling: right as it is, change it, or not sure; a few words; and copying it for Claude. */
export function rulingRows(d: RulingDeps): Row[] {
	const { demo, note } = d;
	const rows: Row[] = [navRow('Back to the demo', d.close), mainRubric('My ruling'), ...prose(demo.title, 'dim')];
	rows.push(rubric('To rule on'), ...prose(demo.question), endPanel());
	rows.push(...ways(demo));
	rows.push(rubric('How should it be?'));
	if (demo.options) rows.push(...prose('For a change, write the letter below.', 'dim'));
	rows.push(buttonBlock(VERDICTS.map(([v, label]) => btn(label, () => d.change({ verdict: note?.verdict === v ? null : v }), { style: note?.verdict === v ? 'on' : undefined }))));
	rows.push(endPanel(), rubric('In my words'));
	rows.push(field('ruling-' + demo.id, 'Say how it should go', note?.text ?? '', (v) => d.change({ text: v }), NOTE_MAX, 'tap to write'));
	if (note?.text) rows.push(blank(), ...prose(note.text, 'gold'));
	rows.push(endPanel());
	const written = !!note && (!!note.text || !!note.verdict);
	rows.push(buttonBlock([
		btn(d.copied ? 'Copied' : 'Copy for Claude', d.copy, { style: written ? 'primary' : undefined, disabled: !written }),
		...(d.share ? [btn('Share', d.share, { disabled: !written })] : []),
		btn('Brief', d.brief, { style: 'quiet' }),
		...(written ? [btn('Clear', d.clear, { style: 'quiet' })] : [])
	]));
	rows.push(...prose('Kept on this phone only. Copy it, then paste it into a note on the Switchboard.', 'dim'));
	return rows;
}
