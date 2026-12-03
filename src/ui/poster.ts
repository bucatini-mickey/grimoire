/**
 * poster.ts - the shareable picture of a game, or of a night of games: a page of the book drawn on a canvas, to save
 * as a PNG or hand to the phone's share sheet. It shows no secret that the game's own end does not (who was what is
 * known once it is over), and it is made on this phone from the record: nothing is sent anywhere.
 *
 * (The pages themselves are text on a character grid; this picture is an export, like the script sheet.)
 */
import type { Outline } from '../core/index.ts';
import { seatAngle } from './pov.ts';
import type { GameLine, NightSummary } from './summary.ts';

const INK = '#241c17', DIM = '#6b5d4a', PAPER = '#e4dccb', PAPER2 = '#d6ccb8', GOLD = '#b8913e', GOOD = '#3a5576', EVIL = '#8c2a22', FAINT = '#9c8f7a';
const W = 1080;
const SERIF = '"Old English Text MT", "UnifrakturMaguntia", Georgia, serif';
const BODY = 'Georgia, "Times New Roman", serif';
const MONO = '"Cascadia Mono", "SFMono-Regular", Consolas, "Courier New", monospace';

type Ctx = CanvasRenderingContext2D;

/** A blank page of the book: vellum, specks, a gold frame. */
function page(h: number): { c: HTMLCanvasElement; g: Ctx } {
	const c = document.createElement('canvas');
	c.width = W; c.height = h;
	const g = c.getContext('2d')!;
	const grd = g.createLinearGradient(0, 0, W, h);
	grd.addColorStop(0, PAPER); grd.addColorStop(1, PAPER2);
	g.fillStyle = grd; g.fillRect(0, 0, W, h);
	// (a little foxing, the same for the same size of page)
	let seed = h * 7919 % 2147483647 || 1;
	const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
	for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,86,44,${0.02 + rnd() * 0.05})`; g.beginPath(); g.arc(rnd() * W, rnd() * h, 1 + rnd() * 5, 0, 6.3); g.fill(); }
	g.strokeStyle = GOLD; g.lineWidth = 6; g.strokeRect(28, 28, W - 56, h - 56);
	g.lineWidth = 2; g.strokeRect(42, 42, W - 84, h - 84);
	return { c, g };
}

const text = (g: Ctx, s: string, x: number, y: number, font: string, colour: string, align: CanvasTextAlign = 'left', max?: number) => {
	g.font = font; g.fillStyle = colour; g.textAlign = align; g.textBaseline = 'alphabetic';
	if (max) g.fillText(s, x, y, max); else g.fillText(s, x, y);
};

const dateOf = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** A rule with a small diamond in its middle. */
function rule(g: Ctx, y: number) {
	g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.moveTo(110, y); g.lineTo(W / 2 - 14, y); g.moveTo(W / 2 + 14, y); g.lineTo(W - 110, y); g.stroke();
	g.fillStyle = GOLD; g.beginPath(); g.moveTo(W / 2, y - 8); g.lineTo(W / 2 + 8, y); g.lineTo(W / 2, y + 8); g.lineTo(W / 2 - 8, y); g.fill();
}

/** A small dot for a player at the end: filled if standing, a ring if fallen, by side. */
function dot(g: Ctx, x: number, y: number, r: number, alignment: 'good' | 'evil', alive: boolean) {
	const col = alignment === 'evil' ? EVIL : GOOD;
	g.beginPath(); g.arc(x, y, r, 0, 6.3);
	if (alive) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = col; g.lineWidth = 2.5; g.stroke(); }
}

/** A game: who won, the table as it ended, and round by round what happened. */
export function gamePoster(o: Outline, info: { scriptName: string; group?: string; when: number; charName: (id: string) => string }): HTMLCanvasElement {
	const rounds = o.rounds.filter((r) => r.died.length || r.executed !== null || r.kind === 'day');
	const rowH = 38, R = 270, top = 150;
	const circleBottom = top + 120 + R * 2 + 90;
	const H = circleBottom + 110 + rounds.length * rowH + 120;
	const { c, g } = page(H);
	text(g, info.group ? info.group : 'Grimoire', W / 2, 98, `500 26px ${BODY}`, DIM, 'center');
	text(g, o.winner === 'good' ? 'Good Prevails' : o.winner === 'evil' ? 'Evil Prevails' : 'A Game Unfinished', W / 2, 168, `72px ${SERIF}`, o.winner === 'evil' ? EVIL : o.winner === 'good' ? GOOD : INK, 'center', W - 160);
	text(g, `${info.scriptName}  ·  ${o.players.filter((p) => !p.traveller).length} players  ·  ${o.nights} nights, ${o.days} days  ·  ${dateOf(info.when)}`, W / 2, 212, `22px ${BODY}`, DIM, 'center', W - 140);
	rule(g, 240);
	// The table, as a ring: each player a dot and a name and their character.
	const cx = W / 2, cy = 270 + R + 30, n = o.players.length;
	g.strokeStyle = FAINT; g.lineWidth = 1.5; g.setLineDash([4, 8]); g.beginPath(); g.ellipse(cx, cy, R, R * 0.92, 0, 0, 6.3); g.stroke(); g.setLineDash([]);
	if (o.reason) text(g, o.reason, cx, cy + 6, `italic 22px ${BODY}`, DIM, 'center', R * 1.3);
	o.players.forEach((p, i) => {
		const a = -Math.PI / 2 + seatAngle(i, n), x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.92;
		dot(g, x, y, 13, p.alignment, p.alive);
		const right = Math.cos(a) > 0.2, left = Math.cos(a) < -0.2;
		const tx = right ? x + 24 : left ? x - 24 : x, al: CanvasTextAlign = right ? 'left' : left ? 'right' : 'center';
		const ty = right || left ? y - 2 : Math.sin(a) < 0 ? y - 38 : y + 40;
		const col = p.alignment === 'evil' ? EVIL : GOOD;
		text(g, p.name, tx, ty, `600 24px ${BODY}`, p.alive ? INK : DIM, al, 190);
		const was = p.started && p.started !== p.character ? ` (was ${info.charName(p.started)})` : '';
		text(g, info.charName(p.character) + was, tx, ty + 24, `italic 20px ${BODY}`, col, al, 190);
		if (!p.alive) text(g, p.fate ? `died ${p.fate.when}` : 'fallen', tx, ty + 46, `16px ${BODY}`, DIM, al, 190);
	});
	// Round by round.
	let y = circleBottom + 40;
	rule(g, y); y += 50;
	const nameOf = (id: number) => o.players.find((p) => p.seat === id)?.name ?? '?';
	for (const r of rounds) {
		text(g, `${r.kind === 'night' ? 'Night' : 'Day'} ${r.n}`, 110, y, `600 24px ${BODY}`, INK);
		const bits: string[] = [];
		if (r.executed !== null) bits.push(`${nameOf(r.executed)} executed`);
		const others = r.died.filter((d) => !(d.cause === 'execution' && d.seat === r.executed));
		if (others.length) bits.push(`${others.map((d) => nameOf(d.seat)).join(', ')} died`);
		if (r.kind === 'day') bits.push(`${r.nominations} nomination${r.nominations === 1 ? '' : 's'}`);
		text(g, bits.join('  ·  ') || 'quiet', 280, y, `22px ${BODY}`, r.executed !== null || others.length ? INK : DIM, 'left', W - 390);
		y += rowH;
	}
	text(g, 'Grimoire', W / 2, H - 64, `28px ${SERIF}`, GOLD, 'center');
	return c;
}

/** A night of games: the tally, each game, and how everyone did. */
export function nightPoster(n: NightSummary, charName: (id: string) => string): HTMLCanvasElement {
	const rowH = 54, pRow = 42;
	const gamesH = n.games.length * rowH, peopleH = Math.min(n.people.length, 12) * pRow;
	const H = 330 + 120 + gamesH + 110 + peopleH + (n.characters.length ? 130 : 0) + (n.longest ? 80 : 0) + 120;
	const { c, g } = page(H);
	text(g, n.title || 'A Night of Blood on the Clocktower', W / 2, 138, `62px ${SERIF}`, INK, 'center', W - 140);
	text(g, `${dateOf(n.from)}  ·  ${n.games.length} game${n.games.length === 1 ? '' : 's'}`, W / 2, 182, `24px ${BODY}`, DIM, 'center');
	rule(g, 212);
	// The tally: one bar, good against evil.
	const bx = 130, bw = W - 260, by = 262, bh = 44, total = Math.max(1, n.good + n.evil);
	g.fillStyle = GOOD; g.fillRect(bx, by, bw * (n.good / total), bh);
	g.fillStyle = EVIL; g.fillRect(bx + bw * (n.good / total), by, bw * (n.evil / total), bh);
	if (!n.good && !n.evil) { g.fillStyle = FAINT; g.fillRect(bx, by, bw, bh); }
	g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
	text(g, `Good ${n.good}`, bx, by - 14, `600 26px ${BODY}`, GOOD);
	text(g, `Evil ${n.evil}`, bx + bw, by - 14, `600 26px ${BODY}`, EVIL, 'right');
	let y = 380;
	rule(g, y); y += 56;
	n.games.forEach((gm: GameLine, i) => {
		text(g, String(i + 1), 112, y, `600 30px ${SERIF}`, GOLD, 'center');
		text(g, gm.scriptName, 150, y - 2, `600 24px ${BODY}`, INK, 'left', 330);
		text(g, gm.winner ? (gm.winner === 'good' ? 'Good won' : 'Evil won') : 'unfinished', 150, y + 22, `20px ${BODY}`, gm.winner === 'evil' ? EVIL : gm.winner === 'good' ? GOOD : DIM);
		text(g, `${gm.days} day${gm.days === 1 ? '' : 's'}`, 290, y + 22, `20px ${BODY}`, DIM);
		// (the table at the end, a dot a player)
		const step = Math.min(30, 520 / Math.max(1, gm.seats.length));
		gm.seats.forEach((s, k) => dot(g, W - 110 - (gm.seats.length - 1 - k) * step, y + 4, 10, s.alignment, s.alive));
		y += rowH;
	});
	rule(g, y); y += 56;
	text(g, 'The players', 110, y, `600 28px ${BODY}`, INK); y += 30;
	for (const p of n.people.slice(0, 12)) {
		text(g, p.name, 130, y + 20, `24px ${BODY}`, INK, 'left', 260);
		text(g, `${p.wins} of ${p.games} won`, 400, y + 20, `20px ${BODY}`, DIM);
		g.fillStyle = PAPER2; g.fillRect(600, y + 4, 330, 20);
		g.fillStyle = GOLD; g.fillRect(600, y + 4, 330 * (p.games ? p.wins / p.games : 0), 20);
		g.strokeStyle = FAINT; g.lineWidth = 1.5; g.strokeRect(600, y + 4, 330, 20);
		if (p.evilGames) text(g, `evil ${p.evilGames}`, W - 70, y + 20, `18px ${BODY}`, EVIL, 'right');
		y += pRow;
	}
	if (n.characters.length) {
		y += 34;
		text(g, 'Most played', 110, y, `600 28px ${BODY}`, INK); y += 40;
		text(g, n.characters.map((k) => `${charName(k.id)} ×${k.count}`).join('   ·   '), 130, y, `22px ${BODY}`, DIM, 'left', W - 260);
	}
	if (n.longest && n.quickest) {
		y += 56;
		text(g, `Longest: ${n.longest.scriptName}, ${n.longest.days} days   ·   Quickest: ${n.quickest.scriptName}, ${n.quickest.days} days`, W / 2, y, `italic 22px ${BODY}`, DIM, 'center', W - 200);
	}
	text(g, 'Grimoire', W / 2, H - 64, `28px ${SERIF}`, GOLD, 'center');
	return c;
}

/** Save the picture (or hand it to the share sheet where the phone has one). */
export async function savePicture(c: HTMLCanvasElement, fileName: string, share: boolean): Promise<void> {
	const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
	if (!blob) return;
	const file = new File([blob], fileName, { type: 'image/png' });
	const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
	if (share && nav.canShare?.({ files: [file] })) {
		try { await navigator.share({ files: [file], title: 'Grimoire' }); return; } catch { /* declined: save it instead */ }
	}
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob); a.download = fileName;
	document.body.append(a); a.click(); a.remove();
	setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
