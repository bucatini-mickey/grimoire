/**
 * The hand of the vote's clock: it goes round the circle from the accused, seat by seat, and each vote is taken as
 * it comes to it. Drawn the same on the village's table, the Storyteller's circle and the players' own.
 */
export interface VoteHand { /** The seat it is at, or on its way to: its place among the seats drawn. */ to: number; /** The leg: another key, another movement. */ key: string; /** How long it takes to get there; null while it stands still. */ ms: number | null }

/** One name for each movement of the hand, the same on every screen. */
export const handKey = (v: { nominee: number; at: number | null; legMs?: number | null }) => [v.nominee, v.at, v.legMs ?? 'still'].join(':');

export const HAND_STYLES = `
.votehand{--needle:#a8392c;position:absolute;width:8px;margin-left:-4px;transform-origin:50% 100%;pointer-events:none;z-index:0;will-change:transform;background:var(--needle);clip-path:polygon(50% 0,78% 100%,22% 100%)}
.council>.votehand{--needle:#e8be60}
`;

const TURN = 2 * Math.PI;
/** Where the next leg ends, going on clockwise from `from` (or, standing still, the short way). */
export function onward(from: number, to: number, clockwise: boolean): number {
	let d = (((to - from) % TURN) + TURN) % TURN;
	if (d > TURN - 0.02 || (!clockwise && d > Math.PI)) d -= TURN;
	return from + d;
}

/** The needle at one moment: which way it points, and from where to where along that way. */
type Pose = [turn: number, from: number, to: number];
interface Leg { key: string; p0: Pose; p1: Pose; at: number; ms: number }
const legs = new Map<string, Leg>();
/**
 * Lay it on a circle whose middle is (cx, cy); `seats` are where the faces stand, and `words` half the width and height
 * of what is lettered in the middle: the needle runs between the two and touches neither. `where`: which circle, so
 * that a redraw goes on from where it was.
 */
export function layHand(where: string, ring: HTMLElement, cx: number, cy: number, seats: [number, number][], words: [number, number], hand: VoteHand | null) {
	let e = ring.querySelector<HTMLElement>(':scope>.votehand');
	const seat = hand && seats[hand.to];
	if (!hand || !seat) { e?.remove(); legs.delete(where); return; }
	const now = performance.now();
	const pose = ([x, y]: [number, number]): Pose => {
		const a = Math.atan2(x - cx, cy - y), s = Math.sin(a), c = Math.cos(a);
		// (a name hangs under each face, so the needle stops shorter of those above)
		const to = Math.hypot(x - cx, y - cy) - 40 - 30 * Math.max(0, c), from = 1 / Math.max(Math.abs(s) / (words[0] + 10), Math.abs(c) / (words[1] + 8));
		return [a, Math.max(0, Math.min(from, to - 26)), to];
	};
	let leg = legs.get(where);
	const fresh = leg?.key !== hand.key;
	if (!leg || fresh) {
		const k = leg ? Math.min(1, (now - leg.at) / leg.ms) : 0, was = leg;
		const p0 = was ? was.p0.map((v, i) => v + (was.p1[i] - v) * k) as Pose : pose(seats[(hand.to - 1 + seats.length) % seats.length]), p1 = pose(seat);
		leg = { key: hand.key, p0, p1: [onward(p0[0], p1[0], hand.ms !== null), p1[1], p1[2]], at: now, ms: hand.ms ?? 240 };
		legs.set(where, leg);
	}
	if (e && !fresh) return;
	if (!e) { e = document.createElement('div'); e.className = 'votehand'; e.setAttribute('aria-hidden', 'true'); ring.prepend(e); }
	const drawn = ([a, from, to]: Pose) => ({ transform: `translateY(${from - to}px) rotate(${a}rad) translateY(${-from}px)`, height: to - from + 'px' });
	e.style.left = cx + 'px'; e.style.top = cy + 'px';
	const end = drawn(leg.p1);
	Object.assign(e.style, end);
	for (const a of e.getAnimations()) a.cancel();
	// (for eyes that would rather nothing moved, it is simply there)
	if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
	e.animate([drawn(leg.p0), end], { duration: leg.ms, delay: leg.at - now, fill: 'backwards', easing: 'linear' });
}
