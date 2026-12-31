/**
 * play.ts - whole games at the practice table with nobody there: a plain Storyteller who follows the rules, takes the
 * suggested answers, accepts every nomination in turn and lets each day run until the talk dies down.
 *
 *   node tools/bots/play.ts [games] [players] [level] [script]      win rates and what the games were like
 *   node tools/bots/play.ts one [players] [level] [seed] [script]   one game, told in full
 *   (with --teller=gentle|fair|sly|devious, the Storyteller bot rules instead: teller/teller.ts)
 *
 * The Storyteller here sends exactly what the real page sends (ui/main.ts): the same views, the same messages.
 */
import * as G from '../../src/core/index.ts';
import type { Command, GameState, Info, SeatId } from '../../src/core/index.ts';
import * as V from '../../src/net/views.ts';
import { voteFor } from '../../src/net/protocol.ts';
import type { HostMsg, PlayerMsg, VoteView } from '../../src/net/protocol.ts';
import { Table, gather } from '../../src/bots/table.ts';
import type { Level } from '../../src/bots/cast.ts';
import { answer, dealFor, offered, rule, tell as says, turn } from '../../src/teller/teller.ts';
import { botUse, broke, whispers, riotDue, harpyDue, harpyWords, pointed, madToday, madWords, overdue, useIt, wakeUp } from '../../src/teller/aloud.ts';
import type { Memo, PowerUse } from '../../src/teller/aloud.ts';
import type { Scheme } from '../../src/teller/teller.ts';

export interface Game { state: GameState; table: Table; winner: 'good' | 'evil' | null; days: number; executed: number; problems: string[]; ms: number }

export function play(o: { players: number; level: Level; seed: number; script?: string; tell?: (line: string) => void; folk?: string[]; scheme?: Scheme }): Game {
	const { players, level, seed, script = 'trouble-brewing', tell, scheme } = o, told_: Record<number, Info[]> = {}, r = G.rng(seed + 77), problems: string[] = [];
	let st = G.emptyState();
	const act = (c: Command) => { let x = G.perform(st, c); if (!x.ok && x.decision && scheme) { const ruled = rule(st, c, scheme, r); if (ruled) x = G.perform(st, ruled); } if (x.ok) { st = x.state; push(); } else problems.push(`${c.type}: ${x.error}`); return x; };
	const answers: { peer: string; m: PlayerMsg }[] = [];
	const table = new Table(gather(players, level, seed, o.folk), (peer, m) => answers.push({ peer, m }));
	const seatOf = (peer: string) => table.sitters.findIndex((s) => s.peer === peer);
	const send = (seat: SeatId, m: HostMsg) => table.link.send(table.sitters[seat].peer, m);
	let vote: VoteView | null = null, now = 0;
	const push = () => {
		const view = V.publicView(st), label = st.day?.stage === 'discussion' ? 'day' : 'nom';
		for (const s of st.seats) {
			send(s.id, { t: 'public', view, clock: st.phase.kind === 'day' ? { label, remainingMs: 1, running: true, sentAt: 0 } : null });
			send(s.id, { t: 'card', card: V.cardFor(st, s.id) });
			send(s.id, { t: 'vote', vote: voteFor(vote, s.id, !!view.hush, !s.alive && !s.ghostVote) });
		}
	};
	const run = (until: () => boolean, max: number) => { table.tick(0); for (let t = 0; t < max && !until(); t += 200) { table.tick(200); now += 200; } };
	const take = (seat: SeatId | null, kind: PlayerMsg['t']) => { const k = answers.findIndex((a) => a.m.t === kind && (seat === null || seatOf(a.peer) === seat)); return k < 0 ? null : answers.splice(k, 1)[0]; };
	let told = 0;
	const report = () => { if (!tell) return; const L = table.save.log; for (; told < L.length; told++) { const u = L[told]; tell(`  ${st.seats[u.by].name}${u.open ? '' : u.to.length ? ` > ${u.to.map((x) => st.seats[x].name).join(', ')}` : ' > (Storyteller)'}${u.lie ? ' *' : ''}: ${u.text}`); } };

	act({ type: 'create', names: table.sitters.map((s) => s.mind.folk.name), scriptId: script });
	const deal = scheme ? dealFor(G.getScript(script), players, scheme, seed)! : G.randomDeal(G.getScript(script), players, seed);
	act(deal);
	table.sitters.forEach((s, i) => { send(i, { t: 'welcome', room: 'X', seats: [], you: i }); send(i, { t: 'script', chars: V.scriptSheet(st) }); });
	act({ type: 'begin' });
	tell?.(st.seats.map((s) => `${s.name}: ${s.character}${s.believes !== s.character ? ` (thinks ${s.believes})` : ''}`).join(', '));
	let executed = 0;
	const night = () => {
		tell?.(`-- Night ${st.phase.kind === 'night' ? st.phase.n : ''}`);
		for (let k = 0; k < 200; k++) {
			const step = G.nextStep(st);
			if (!step || st.phase.kind !== 'night') break;
			const action = G.stepAction(step.kind);
			const best = (chosen: SeatId[]): Info | null => { if (scheme) return answer(st, step.kind, step.seat!, chosen, told_[step.seat!] ?? [], scheme, r); const v = G.advise(st, step.kind, step.seat!, chosen), c = (v.only ?? v.by.neutral[0] ?? v.by.good[0] ?? v.by.evil[0])?.info ?? G.infoCandidates(st, step.kind, step.seat!, chosen)[0]?.info; return c ?? null; };
			if (step.seat === null) { if (!act(action === 'acknowledge' ? { type: 'acknowledge' } : { type: 'skip', reason: 'nobody' }).ok) { act({ type: 'skip', reason: 'x' }); } continue; }
			if (scheme && !G.wakesPlayer(step.kind)) { const t = turn(st, undefined, [], scheme, r, () => 0); if (t.do === 'act') { if (!act(t.cmd).ok) act({ type: 'skip', reason: 'x' }); continue; } }
			const seat = step.seat, need = V.playerPicks(step.kind, st, seat);
			const wake = V.wakeFor(st, step, action === 'tell' && !need ? best([]) : null, scheme ? offered(st, step.kind) : []);
			answers.length = 0;
			send(seat, { t: 'wake', wake, send: String(k) });
			run(() => answers.some((a) => seatOf(a.peer) === seat && (a.m.t === 'answer' || a.m.t === 'done')), 20000);
			const a = take(seat, 'answer');
			if (action === 'acknowledge') { answerable({ type: 'acknowledge' }, step.kind); continue; }
			if (action === 'choose') {
				const picks = a?.m.t === 'answer' ? a.m.picks : [], said = table.save.log.at(-1)?.say, spec = G.pickSpec(st, step.kind, seat);
				const character = wake.pick?.characters ? (a?.m.t === 'answer' ? a.m.character : undefined) : spec.character && wake.pick && said?.k === 'use' ? said.character : undefined;
				if (wake.pick && !a && !spec.noneAllowed && !character) problems.push(`no choice from ${st.seats[seat].name} (${step.kind}), allowed ${wake.pick.allowed.length}`);
				if (tell && picks.length) tell(`  [${st.seats[seat].name} (${step.kind}) chooses ${picks.map((p) => st.seats[p].name).join(', ')}]`);
				const cmd: Command = picks.length || character ? { type: 'choose', targets: picks, ...(character && (spec.character || wake.pick?.wishes) ? { character } : {}) } : { type: 'choose', none: true };
				answerable(cmd, step.kind);
				continue;
			}
			const picks = a?.m.t === 'answer' ? a.m.picks : [], info = best(picks);
			if (need && !a) problems.push(`no choice from ${st.seats[seat].name} (${step.kind})`);
			if (!info) { act({ type: 'skip', reason: 'nothing to tell' }); continue; }
			if (need) { send(seat, { t: 'wake', wake: V.wakeFor(st, step, info), send: `${k}b` }); run(() => answers.some((x) => seatOf(x.peer) === seat && x.m.t === 'done'), 20000); }
			if (tell) tell(`  [${st.seats[seat].name} (${step.kind}) is told ${JSON.stringify(info)}]`);
			(told_[seat] ??= []).push(info);
			if (!act(scheme ? says(st, info) : { type: 'tell', info }).ok) { problems.pop(); act({ type: 'tell', info, override: true }); }
		}
		if (st.phase.kind === 'night') act({ type: 'end-night' });
	};
	/** A command that may bring a question back to the Storyteller: answered plainly. */
	const answerable = (cmd: Command, kind: string) => {
		if (scheme) { const c = rule(st, cmd, scheme, r); if (c) { act(c); return; } problems.push(`${kind} ${cmd.type}: the bot could not rule`); act({ type: 'skip', reason: 'x' }); return; }
		const some = st.seats.filter((s) => s.alive), minion = some.find((s) => s.alignment === 'evil' && s.character !== 'imp');
		const tries: object[] = [{}, { mayorRedirect: null }, { newDemon: minion?.id }, { drunk: 'targets' in cmd ? cmd.targets?.[0] : undefined }, { executionSurvives: false }, { regurgitate: null }, { exorcised: 'acts' }, { gamblerRight: true }, { gamblerRight: false }, { teaLady: false }, { poisonNeighbour: some[0]?.id }, { evilTwin: some.find((s) => s.alignment === 'good')?.id }];
		let last = '';
		for (const extra of tries) { const x = G.perform(st, { ...cmd, ...extra } as Command); if (x.ok) { st = x.state; push(); return; } last ||= x.error; }
		problems.push(`${kind} ${cmd.type}: ${last}`);
		act({ type: 'skip', reason: 'could not rule' });
	};
	const memo: Memo = {}, said = () => table.save.log.flatMap((u) => (u.day === st.day?.n && (u.say.k === 'claim' || u.say.k === 'counter' || u.say.k === 'use') ? [{ by: u.by, role: u.say.role }] : []));
	const blamed = () => table.save.log.flatMap((u) => (u.day === st.day?.n && (u.say.k === 'suspect' || u.say.k === 'accuse' || u.say.k === 'plan') ? [{ by: u.by, who: u.say.who }] : []));
	/** After the Boomdandy: everyone points, and then it is counted. */
	const pointing = () => { for (let k = 0; st.boom && k < 4; k++) { push(); run(() => false, 12000); uses(); } if (st.boom) act(pointed(st, memo, scheme ?? 'fair', r)); };
	const uses_ = (by: SeatId, use: PowerUse) => {
		const out = scheme ? useIt(st, by, use, memo, scheme, r) : null;
		if (!out) return;
		for (const c of out.cmds) act(c);
		if (out.told) send(by, { t: 'told', told: out.told });
		tell?.(`  [${st.seats[by].name}: ${out.aloud?.lines.join(' ') ?? ''}${out.told?.lines.join(' ') ?? ''}${out.cmds.map((c) => (c.type === 'gossip' ? ` (${c.true})` : '')).join('')}]`);
	};
	const judge = () => { const who = scheme ? broke(st, said(), scheme, r) : null; if (who === null) return; tell?.(`  [${st.seats[who].name} is executed for madness]`); act({ type: 'madness', seat: who }); };
	/** `up`: somebody is nominated, and only the Goblin has anything to say. */
	const uses = (up = false) => {
		if (scheme) for (const c of whispers(st, table.save.log, memo)) if (c.type === 'said-secret') { act(c); tell?.(c.by === c.whose ? `  [${st.seats[c.by].name} said their phrase]` : `  [${st.seats[c.by].name} said ${st.seats[c.whose].name}\u2019s word: ${G.secretOf(st, c.whose)}]`); }
		for (const u of table.save.log.slice(seen)) {
			if (u.say.k !== 'use' || !u.open || st.phase.kind !== 'day') continue;
			if (up) { if (u.say.role === 'goblin') { act({ type: 'claim-goblin', by: u.by }); tell?.(`  [${st.seats[u.by].name} claims to be the Goblin]`); } continue; }
			if (u.say.role === 'damsel' && u.say.who !== undefined) { tell?.(`  [${st.seats[u.by].name} guesses ${st.seats[u.say.who].name}]`); act({ type: 'guess-damsel', by: u.by, target: u.say.who }); }
			const day = botUse(u.say);
			if (day) uses_(u.by, day);
			if (st.phase.kind !== 'day') return;
			if (u.say.role === 'slayer' && u.say.who !== undefined && st.seats[u.by].character === 'slayer' && st.seats[u.by].alive) { act({ type: 'slay', by: u.by, target: u.say.who }); tell?.(`  [the Slayer shoots ${st.seats[u.say.who].name}]`); }
		}
		seen = table.save.log.length;
	};
	let seen = 0;
	const day = () => {
		tell?.(`-- Day ${st.phase.kind === 'day' ? st.phase.n : ''}: ${st.seats.filter((s) => s.alive).length} alive; dead: ${st.seats.filter((s) => !s.alive).map((s) => s.name).join(', ') || 'nobody'}`);
		seen = table.save.log.length;
		wakeUp(st, memo);
		if (scheme) for (const x of G.harpied(st)) { send(x.mad, { t: 'told', told: harpyWords(st, x) }); tell?.(`  [${st.seats[x.mad].name} must say that ${st.seats[x.about].name} is evil]`); }
		if (scheme) for (const x of madToday(st)) { send(x.seat, { t: 'told', told: madWords(st, x.as) }); tell?.(`  [${st.seats[x.seat].name} is mad: ${x.as}]`); }
		// Talk until it dies down (six minutes at most).
		run(() => table.settled, 360000); report(); uses();
		if (st.phase.kind !== 'day') return;
		judge();
		if (st.phase.kind === 'day' && st.day!.executed === null) act({ type: 'open-nominations' });
		for (let k = 0; k < 40 && st.phase.kind === 'day' && st.day!.executed === null; k++) {
			answers.length = 0;
			run(() => table.settled || answers.some((a) => a.m.t === 'nominate'), 60000);
			const a = take(null, 'nominate');
			const on = !a && scheme ? riotDue(st, r) : null;
			if (on) { tell?.('  [the riot must go on]'); if (!act(rule(st, on, scheme!, r) ?? on).ok) break; push(); report(); uses(); continue; }
			if (!a || a.m.t !== 'nominate') break;
			const by = seatOf(a.peer), nominee = a.m.nominee;
			const named: Command = { type: 'nominate', nominator: by, nominee };
			if (!act((scheme && rule(st, named, scheme, r)) || named).ok) { table.refused(); continue; }
			if (st.phase.kind !== 'day' || st.day!.executed !== null) break;
			// (a riot: no vote, and the next nominates)
			if (st.day!.nominations.at(-1)?.riot) { tell?.(`  [the riot: ${st.seats[by].name} nominates ${st.seats[nominee].name}]`); push(); report(); run(() => false, 1500); uses(); continue; }
			const order = G.voteOrder(st, nominee);
			vote = { nominator: by, nominee, voting: false, order, at: null, counted: [], raised: [] };
			const up = new Set<SeatId>(), listen = () => { for (const x of answers.splice(0)) if (x.m.t === 'hand') { if (x.m.up) up.add(seatOf(x.peer)); else up.delete(seatOf(x.peer)); } };
			push(); run(() => false, 3400); uses(true); run(() => false, 5600); listen();
			vote = { ...vote, voting: true, raised: [...up] };
			for (const s of order) { vote = { ...vote!, at: s, raised: [...up] }; push(); run(() => false, 1200); listen(); if (up.has(s) && (st.seats[s].alive || st.seats[s].ghostVote)) vote = { ...vote!, counted: [...vote!.counted, s] }; }
			const voters = vote!.counted;
			vote = { ...vote!, at: null }; push(); run(() => false, 200);
			act({ type: 'vote', voters });
			vote = null; push(); report();
			tell?.(`  [${voters.length} for ${st.seats[nominee]?.name ?? 'the Storyteller'}: ${voters.map((x) => st.seats[x].name).join(', ')}; ${G.votesNeeded(st)} needed]`);
			uses();
		}
		const late = scheme && st.phase.kind === 'day' ? overdue(st, memo, r) : null;
		if (late) uses_(late.by, late.use);
		if (st.phase.kind === 'day' && scheme) { const h = harpyDue(st, blamed(), scheme, r); if (h) act(h); }
		if (st.phase.kind === 'day' && st.day!.block === null && !st.boom) judge();
		if (st.phase.kind === 'day' && st.boom) pointing();
		if (st.phase.kind === 'day') {
			const block = st.day!.block;
			const x = G.perform(st, (scheme && rule(st, { type: 'end-day' }, scheme, r)) || { type: 'end-day' });
			if (x.ok) { st = x.state; push(); } else act({ type: 'end-day', executionSurvives: false });
			if (st.phase.kind === 'day' && st.boom) { tell?.('  [the Boomdandy: everyone points]'); pointing(); if (st.phase.kind === 'day') act({ type: 'end-day' }); }
			if (block !== null) executed++;
			tell?.(block === null ? '  [nobody is executed]' : `  [${st.seats[block]?.name ?? 'the Storyteller'} is executed]`);
		}
	};
	for (let k = 0; k < 30 && st.phase.kind !== 'over'; k++) { if (st.phase.kind === 'night') night(); else if (st.phase.kind === 'day') day(); report(); }
	const over = st.phase.kind === 'over' ? st.phase : null;
	if (over) tell?.(`== ${over.winner} wins: ${over.reason}`); else problems.push('the game did not end');
	return { state: st, table, winner: over?.winner ?? null, days: st.day?.n ?? 0, executed, problems, ms: now };
}

if (process.argv[1]?.endsWith('bots/play.ts')) {
	const args = process.argv.slice(2), scheme = args.find((x) => x.startsWith('--teller='))?.slice(9) as Scheme | undefined, [a = '40', b = '9', c = 'regular', d, e] = args.filter((x) => !x.startsWith('--'));
	if (a === 'one') { const g = play({ players: +b, level: c as Level, seed: +(d ?? 1), script: e, tell: (l) => console.log(l) }); console.log(g.problems); for (const s of g.table.sitters) console.log(s.mind.folk.name, s.mind.tiers().map((t) => `${t.name}: ${t.seats.map((x) => g.table.name(x)).join(', ')}`).join(' | ')); }
	else {
		const N = +a, T = performance.now(), wins = { good: 0, evil: 0, none: 0 }, bad = new Map<string, number>();
		let days = 0, ex = 0, ms = 0, log = 0, lies = 0;
		for (let s = 1; s <= N; s++) { const g = play({ players: +b, level: c as Level, seed: s, script: d, scheme }); wins[g.winner ?? 'none']++; days += g.days; ex += g.executed; ms += g.ms; log += g.table.save.log.length; lies += g.table.save.log.filter((u) => u.lie).length; for (const p of g.problems) bad.set(p.replace(/[A-Z][a-z]+( [A-Z][a-z]+)*/g, 'X'), (bad.get(p.replace(/[A-Z][a-z]+( [A-Z][a-z]+)*/g, 'X')) ?? 0) + 1); }
		console.log(`${b} players, ${c}: good ${(100 * wins.good / N).toFixed(0)}%, evil ${(100 * wins.evil / N).toFixed(0)}%, unfinished ${wins.none}; ${(days / N).toFixed(1)} days, ${(ex / N).toFixed(1)} executions, ${(ms / N / 60000).toFixed(0)} min at the table, ${(log / N).toFixed(0)} lines (${(lies / N).toFixed(0)} lies); ${((performance.now() - T) / N).toFixed(0)} ms each`);
		console.log([...bad].sort((x, y) => y[1] - x[1]).slice(0, 12));
	}
}
