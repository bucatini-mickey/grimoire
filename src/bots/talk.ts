/**
 * talk.ts - what is said, in words. The minds deal in plain facts (mind.ts Say); this puts them in the mouth of
 * whoever is speaking: a grand queen and a homely squire do not ask the same question the same way.
 */
import type { CharacterId, SeatId } from '../core/index.ts';
import type { Clue } from './clue.ts';
import type { Folk, Tongue } from './cast.ts';
import { MANNER, temper } from './manner.ts';
import type { Kind } from './manner.ts';
import type { Say, Why } from './mind.ts';

export interface Names { seat: (s: SeatId) => string; char: (c: CharacterId) => string; me: SeatId; to: SeatId | null }

/** A clue as its owner would tell it. */
export function clueText(c: Clue, n: Names): string {
	const p = (i: number) => (c.players[i] === n.me ? 'me' : c.players[i] === n.to ? 'you' : n.seat(c.players[i])), ch = (i: number) => `the ${n.char(c.characters[i])}`;
	const when = c.night === 1 ? 'the first night' : `night ${c.night}`;
	switch (c.kind) {
		case 'pair': return `One of ${p(0)} and ${p(1)} is ${ch(0)}.`;
		case 'none': return 'There are no Outsiders in play.';
		case 'fortune': return `On ${when} I asked about ${p(0)} and ${p(1)}, and got a ${c.yes ? 'yes' : 'no'}.`;
		case 'is': return c.role === 'undertaker' ? `The one we executed, ${p(0)}, was ${ch(0)}.` : `${cap(p(0))} ${p(0) === 'you' ? 'are' : p(0) === 'me' ? 'am' : 'is'} ${ch(0)}.`;
		case 'trio': return `One of ${p(0)}, ${p(1)} and ${p(2)} is evil.`;
		case 'one-demon': if (c.players.length === 1) return `${cap(p(0))} ${p(0) === 'you' ? 'are' : p(0) === 'me' ? 'am' : 'is'} the Demon. The King\u2019s death told me.`; return `One of ${c.players.map((_, i) => p(i)).join(' and ')} is the Demon.`;
		case 'good': return `${cap(p(0))} ${p(0) === 'you' ? 'are' : p(0) === 'me' ? 'am' : 'is'} good. I was told so on the first night.`;
		case 'not-demon': return `Neither ${p(0)} nor ${p(1)} is the Demon.`;
		case 'side': if (c.role === 'bounty-hunter') return `${cap(p(0))} ${p(0) === 'you' ? 'are' : p(0) === 'me' ? 'am' : 'is'} evil: that is what I hunt.`; return `On ${when} I asked about ${p(0)}, and was told ${c.yes ? 'good' : 'evil'}.`;
		case 'way': return `The nearest evil player to me sits ${c.yes ? 'clockwise' : 'anticlockwise'}.`;
		case 'seen': return c.role === 'high-priestess' ? `On ${when} I was told to talk to ${p(0)}.` : `On ${when} I was shown ${p(0)}.`;
		case 'same': return `${cap(p(0))} and ${p(1)} are ${c.yes ? 'on the same side' : 'on different sides'}.`;
		case 'dream': return `${cap(p(0))}: either ${ch(0)} or ${ch(1)}.`;
		case 'woke': return `Of ${p(0)} and ${p(1)}, ${c.value === 0 ? 'neither' : c.value === 1 ? 'one' : 'both'} woke on ${when}.`;
		case 'asked': {
			const w = ({ evil: 'evil', good: 'good', demon: 'the Demon', minion: 'a Minion', outsider: 'an Outsider', townsfolk: 'a Townsfolk' } as Record<string, string>)[c.is!] ?? `the ${n.char(c.is!)}`;
			return c.role === 'puzzlemaster' ? `I made my guess, and was shown ${p(0)} as the Demon. It is true if I guessed right.` : c.role === 'fisherman' ? `My advice comes to this: ${p(0)} ${p(0) === 'you' ? 'are' : p(0) === 'me' ? 'am' : 'is'} ${w}.` : `I asked if ${p(0)} ${p(0) === 'you' ? 'are' : p(0) === 'me' ? 'am' : 'is'} ${w}, and was told ${c.yes ? 'yes' : 'no'}.`;
		}
		case 'riddle': { const w = ({ evil: 'evil', good: 'good', demon: 'the Demon', minion: 'a Minion' } as Record<string, string>)[c.is!] ?? c.is!, many = c.players.length > 4, them = many ? `the ${c.players.length} it spoke of` : c.players.map((_, i) => p(i)).join(', '); return c.value !== undefined ? `I have worked my ability out. On ${when} it said that, of ${them}, the number who are ${w} is ${c.value}.` : `I have worked my ability out. On ${when} it said that ${c.yes ? 'at least one' : 'none'} of ${them} is ${w}.`; }
		case 'two': return `One of these is true: ${c.says!.map((s) => s.text.replace(/\{(\d+)\}/g, (_, x) => n.seat(Number(x)))).join(' Or: ')}`;
		case 'winning': return `On ${when} the Storyteller thought ${c.value! > 0 ? 'good was winning' : c.value! < 0 ? 'evil was winning' : 'neither team was winning'}.`;
		case 'roles': return c.role === 'king' ? `On ${when} I learnt that ${ch(0)} is alive.` : `I was shown ${c.characters.map((_, i) => ch(i)).join(' and ')}.`;
		case 'yesno': return c.role === 'flowergirl' ? `The Demon ${c.yes ? 'voted' : 'did not vote'} yesterday.` : c.role === 'town-crier' ? `A Minion ${c.yes ? 'nominated' : 'did not nominate'} yesterday.` : `I got a ${c.yes ? 'yes' : 'no'}.`;
		case 'number': {
			const v = c.value ?? 0;
			if (c.role === 'chef') return v === 0 ? 'I got a zero: no evil players sit side by side.' : `I got a ${v}: ${v === 1 ? 'one pair' : `${v} pairs`} of evil players side by side.`;
			if (c.role === 'empath') return `On ${when} I got a ${v}: ${v === 0 ? 'both my neighbours are good' : v === 1 ? 'one of my neighbours is evil' : 'both my neighbours are evil'}.`;
			if (c.role === 'oracle') return `${v === 0 ? 'None' : v} of the dead ${v === 1 ? 'is' : 'are'} evil, as of ${when}.`;
			if (c.role === 'clockmaker') return `The Demon sits ${v} ${v === 1 ? 'step' : 'steps'} from a Minion.`;
			return `My number on ${when} was ${v}.`;
		}
	}
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Lines by what they do; `*` for anyone, the rest for one tongue. {w} a player, {c} a character, {x} a clue or reason. */
type Lines = Partial<Record<Tongue | '*', string[]>>;
const L: Record<string, Lines> = {
	hail: { '*': ['A quiet word?', 'Have you a moment?'], grand: ['You may walk with me.'], sly: ['Come away from the others a little.'], blunt: ['You. Talk.'], homely: ['Sit down, sit down.'], dark: ['Closer. The walls listen.'], gentle: ['Would you sit with me a moment?'], curious: ['Can I ask you something?'] },
	bye: { '*': ['We should not be seen talking too long.', 'Let us speak again later.', 'That is all I have for now.'], grand: ['You may go.'], sly: ['We never spoke, of course.'], blunt: ['Good. Done.'], homely: ['Well, I must get on.'], dark: ['Go. Trust no one.'], gentle: ['Thank you for telling me.'], curious: ['I must go and look at something.'] },
	dodge: { '*': ['I would rather not say yet.', 'Not today. Ask me tomorrow.'], grand: ['That is not a question one puts to me.'], sly: ['Who I am? Useful. Leave it there.'], blunt: ['None of your business.'], homely: ['Oh, nobody much.'], dark: ['If I tell you, I may not see the morning.'], gentle: ['Please do not ask me that yet.'], curious: ['I am not sure I am supposed to say.'] },
	aside: { '*': ['Not here. Find us a room with a door.', 'Too many ears. Somewhere private first.'], grand: ['Not before these people. Find us a room.'], sly: ['Ask me again behind a locked door.'], blunt: ['Not here. Inside.'], homely: ['Not out here, dear. Come indoors.'], dark: ['The walls I trust. These people I do not. Come inside.'] },
	ask: { '*': ['Who are you?', 'What is your character?', 'Will you tell me who you are?'], grand: ['Declare yourself.'], sly: ['And who are you, if it is no trouble?'], blunt: ['What are you? Quickly.'], homely: ['And who might you be, then?'], dark: ['What did they make of you, in the dark?'], gentle: ['You need not say, but who are you?'], curious: ['What are you? What does it do?'] },
	claim: { '*': ['I am the {c}.', 'You may as well know: I am the {c}.'], grand: ['Know that I am the {c}.'], sly: ['Between ourselves, I am the {c}.', 'I trust you, so: the {c}.'], blunt: ['{c}. That is me.'], homely: ['Me? I am only the {c}.'], dark: ['They made me the {c}.'], gentle: ['I am the {c}. That is all.'], curious: ['I am the {c}! Is that a good one?'] },
	claimOpen: { '*': ['Everyone: I am the {c}.', 'I will say it openly. I am the {c}.'], grand: ['Let it be written: I am the {c}.'], sly: ['I had hoped to keep this quiet, but I am the {c}.'], blunt: ['I am the {c}. Deal with it.'], homely: ['I may as well say, I am the {c}.'], dark: ['Hear me. I am the {c}.'], gentle: ['Forgive me. I should have said: I am the {c}.'], curious: ['I am the {c}, everybody. Was I meant to say?'] },
	changed: { '*': ['I was not straight with you before. I am really the {c}.', 'Forget what I said: I am the {c}.'], sly: ['A small correction. I am the {c}.'], blunt: ['I lied. I am the {c}.'], gentle: ['I am sorry. I was afraid. I am the {c}.'], curious: ['I told you wrong before. I am the {c}, really.'] },
	three: { '*': ['I am one of these: {x}.', 'Three for three? I am the {x}.'], sly: ['Shall we say one of {x}.'], blunt: ['One of {x}. Pick.'], gentle: ['I am one of these: {x}. I would rather say no more.'], curious: ['Guess! I am one of these: {x}.'] },
	clue: { '*': ['{x}', 'Here is what I learnt. {x}', 'Make of this what you will. {x}'], grand: ['Attend. {x}'], sly: ['You did not hear it from me. {x}'], blunt: ['{x} Fact.'], homely: ['Now then. {x}'], dark: ['It was shown to me. {x}'], gentle: ['I do not know what it means. {x}'], curious: ['I found something out! {x}'] },
	nothing: { '*': ['I have learnt nothing yet.', 'I have nothing to show for it so far.'], homely: ['Not that it has told me anything.'], gentle: ['I am sorry, I have nothing to give you.'], curious: ['Nobody has told me anything yet.'] },
	suspect: { '*': ['I do not trust {w}. {x}', 'My eye is on {w}. {x}', 'I would look at {w}. {x}'], grand: ['{w} displeases me. {x}'], sly: ['I hate to say it, but {w}. {x}', 'It pains me: {w}. {x}'], blunt: ['{w} is evil. {x}'], homely: ['There is something off about {w}. {x}'], dark: ['There is blood on {w}. {x}'], gentle: ['I hope I am wrong about {w}. {x}'], curious: ['Why is {w} like that? {x}'] },
	trust: { '*': ['I think {w} is good.', 'I would trust {w}.'], grand: ['{w} has my favour.'], sly: ['{w} is quite harmless, I am sure.'], blunt: ['{w} is fine.'], homely: ['{w} is a good soul.'], dark: ['{w} is clean. For now.'], gentle: ['I believe {w}.'], curious: ['I like {w}.'] },
	rumour: { '*': ['Did you know {w} says they are the {c}?', 'I hear {w} is the {c}.'], sly: ['I should not repeat it, but {w} says they are the {c}.'], homely: ['A little bird says {w} is the {c}.'], blunt: ['{w} told me: the {c}.'], gentle: ['I was told {w} is the {c}. I hope it is true.'], curious: ['Is {w} really the {c}? Somebody said so.'] },
	counter: { '*': ['That cannot be, {w}. I am the {c}.', '{w} says they are the {c}? I am the {c}.'], grand: ['There is one {c} here, {w}, and I am the one.'], sly: ['How odd, {w}. I am the {c} too. One of us must be mistaken.'], blunt: ['Liar, {w}. I am the {c}.'], dark: ['{w} wears my name. I am the {c}.'], gentle: ['I am sorry, {w}, but I am the {c}.'], curious: ['But I am the {c}! How can {w} be one too?'] },
	plan: { '*': ['Will you vote with me against {w}?', 'I mean to see {w} go today.'], grand: ['{w} must fall today. I expect your hand.'], sly: ['If somebody were to nominate {w}, I would not object.'], blunt: ['{w} dies today. Vote.'], homely: ['I think we should put {w} up, don\u2019t you?'], dark: ['{w} should not see another night.'], gentle: ['I think it may have to be {w} today.'], curious: ['What if we all voted for {w}?'] },
	agree: { '*': ['I thought the same of {w}.', '{w}, yes. I agree.'], sly: ['{w}. How well you read people.'], blunt: ['{w}. Agreed.'], gentle: ['I had feared the same of {w}.'], curious: ['I was wondering about {w} too!'] },
	doubt: { '*': ['{w}? I am not so sure.', 'I had {w} down as good.'], grand: ['You are wrong about {w}.'], blunt: ['Not {w}. Think again.'], sly: ['{w}? Now why would you say that, I wonder.'], gentle: ['I cannot believe it of {w}.'], curious: ['{w}? But why would they?'] },
	learnt: { '*': ['What have you learnt?'] },
	whom: { '*': ['Whom do you suspect?'] },
	of: { '*': ['What do you make of {w}?'] },
	unsure: { '*': ['Nobody yet. Ask me again later.', 'I have not made up my mind.'], grand: ['I shall let you know when I have decided.'], sly: ['Oh, I suspect everyone a little.'], blunt: ['No idea yet.'], homely: ['I could not say, not yet.'], dark: ['Everyone. Always.'], gentle: ['I would not like to accuse anybody yet.'], curious: ['I keep changing my mind!'] },
	unsureOf: { '*': ['{w}? I cannot tell yet.', 'I have nothing on {w}, one way or the other.'], blunt: ['{w}? No idea.'], sly: ['{w}. Now there is a question.'], gentle: ['I would not like to judge {w} yet.'] },
	thanks: { '*': ['Good to know. I will think about it.', 'Thank you. I will remember that.'], grand: ['You did well to tell me.'], sly: ['How very useful.'], blunt: ['Noted.'], homely: ['Well, thank you, dear.'], dark: ['I shall not forget it.'], gentle: ['Thank you for trusting me.'], curious: ['Ooh. That changes things.'] },
	mourn: { '*': ['{w} is dead. We should ask why it was them.', 'So they killed {w}. That tells us something.'], grand: ['{w} is lost to us. Someone will answer for it.'], sly: ['Poor {w}. Who gains by it?'], blunt: ['{w} is dead. Who did it?'], homely: ['Oh, not {w}. I liked {w}.'], dark: ['{w} is only the first.'], gentle: ['I am sorry about {w}.'], curious: ['Why {w}? What did they know?'] },
	calm: { '*': ['Good morning, all. Who has something to tell us?', 'Nobody lost. Let us use the day.'], grand: ['The day is ours. Begin.'], blunt: ['Right. Who is lying?'], homely: ['Morning, everyone. Did we all sleep?'], dark: ['A quiet night. I do not like it.'], gentle: ['We are all still here. That is something.'], curious: ['Nobody died! What happens now?'] },
	accuse: { '*': ['I put up {w}. {x}', 'I name {w}. {x}'], grand: ['Before you all I accuse {w}. {x}'], sly: ['I take no pleasure in it, but {w}. {x}'], blunt: ['{w}. Up. {x}'], homely: ['I am sorry, {w}, but there it is. {x}'], dark: ['It is {w}. {x}'], gentle: ['I do not want to, but {w}. {x}'], curious: ['I think it is {w}. {x}'] },
	defend: { '*': ['You are making a mistake. I am the {c}.', 'I am the {c}. Kill me and you help them.'], grand: ['You would execute the {c}? Look to yourselves.'], sly: ['I am the {c}, and I ask only who wants me gone.'], blunt: ['I am the {c}, you fools.'], homely: ['But I am only the {c}! What have I done?'], dark: ['Kill the {c}, then, and see what tomorrow brings.'], gentle: ['I am the {c}. I have not lied to you.'], curious: ['But I am the {c}! Ask me anything!'] },
	back: { '*': ['I am for it.', 'I will vote for {w}.'], blunt: ['Good. Do it.'], grand: ['Let it be done.'], gentle: ['If it must be done.'], curious: ['I will put my hand up too.'] },
	spare: { '*': ['I do not think it is {w}.', 'This feels wrong. Not {w}.'], blunt: ['No. Not {w}.'], sly: ['Are we quite sure about {w}?'], gentle: ['Please, not {w}.'], curious: ['But what if {w} is good?'] },
	bluffs: { '*': ['We are together in this. Nobody is {x}: say one of those.', 'Safe to claim: {x}.'], dark: ['We serve the same dark. Not in play: {x}.'], blunt: ['Same side. Claim one of {x}.'] },
	cover: { '*': ['I am telling them I am the {c}.', 'My story is the {c}. Keep off it.'], sly: ['Today I am the {c}. Do look convinced.'] },
	frame: { '*': ['Let us put it on {w}.', 'We blame {w}. Agreed?'], dark: ['{w} will burn for us.'], sly: ['{w} would make such a good Demon, don\u2019t you think?'], gentle: ['Then it must be {w}. Poor soul.'], curious: ['Could we say it was {w}?'] }
};
const REASON: Record<Why, string[]> = {
	clue: ['It fits what {b} learnt.', 'What {b} learnt points there.'],
	double: ['{b} says they are the {c} too.', 'Two people say they are the {c}. One is lying.'],
	changed: ['Their story has changed.', 'They told me one thing and then another.'],
	quiet: ['They still will not say who they are.', 'Not a word about who they are.'],
	voice: ['I did not like how they said it.', 'They sounded uneasy to me.'],
	gut: ['I cannot say why.', 'Call it a feeling.', 'Somebody has to be.'],
	votes: ['Look how they voted.'],
	alive: ['They say they are the {c}, and the Demon leaves them alone. Why?']
};

/** The words for something said. `r` gives the choice of words. */
export function words(s: Say, f: Folk, n: Names, r: () => number): string {
	const one = (a: string[]) => a[Math.floor(r() * a.length)];
	const who = (x: SeatId) => (x === n.to ? 'you' : x === n.me ? 'me' : n.seat(x));
	const line = (key: string) => { const mine = MANNER[f.id]?.[key as Kind]; if (mine && r() < 0.45) return mine; const l = L[key], own = l[f.tongue]; return one(own && (r() < 0.6 || !l['*']) ? own : l['*'] ?? own!); };
	const reason = (w: { why: Why; by?: SeatId; role?: CharacterId }) => one(REASON[w.why]).replace('{b}', w.by === undefined ? 'someone' : w.by === n.me ? 'I' : w.by === n.to ? 'you' : n.seat(w.by)).replace('{c}', w.role ? n.char(w.role) : '?').replace('I says they are the', 'I am the').replace(/^(I am the .*) too\.$/, '$1, so they cannot be.').replace('you says they are the', 'You are the').replace(/^(You are the .*) too\.$/, '$1, so what are they?');
	const list = (a: CharacterId[], or = 'or') => { const x = a.map((c) => `the ${n.char(c)}`); return x.length > 1 ? `${x.slice(0, -1).join(', ')} ${or} ${x.at(-1)}` : x[0] ?? ''; };
	const fill = (t: string, m: { w?: SeatId; c?: CharacterId; x?: string }) => {
		const w = m.w === undefined ? '' : who(m.w), at = t.startsWith('{w}');
		let out = t.replace(/\{w\} is\b/g, w === 'you' ? 'you are' : w === 'me' ? 'I am' : '{w} is').replace(/\{w\} has\b/g, w === 'you' ? 'you have' : '{w} has').replace(/\{w\}/g, w).replace(/\{c\}/g, m.c ? n.char(m.c) : '').replace(/\{x\}/g, m.x ?? '').trim();
		if (at) out = cap(out);
		return out;
	};
	let out: string;
	switch (s.k) {
		case 'hail': case 'bye': case 'dodge': case 'ask': case 'nothing': case 'calm': case 'learnt': case 'whom': case 'thanks': out = line(s.k); break;
		case 'aside': if (s.text) return `${cap(s.text)}.`; out = line('aside'); break;
		case 'of': out = fill(line('of'), { w: s.who }); break;
		case 'unsure': out = s.who === undefined ? line('unsure') : fill(line('unsureOf'), { w: s.who }); break;
		case 'claim': out = fill(line(s.was ? 'changed' : n.to === null ? 'claimOpen' : 'claim'), { c: s.role }); break;
		case 'three': out = fill(line('three'), { x: list(s.roles).replace(/^the /, '') }).replace('of these: ', 'of these: the ').replace('One of ', 'One of the ').replace('one of ', 'one of the ').replace('the these', 'these').replace('the the', 'the'); break;
		case 'clue': out = fill(line('clue'), { x: clueText(s.clue, n) }); break;
		case 'suspect': case 'accuse': out = fill(line(s.k), { w: s.who, x: reason(s) }); break;
		case 'trust': case 'plan': case 'agree': case 'doubt': case 'mourn': case 'back': case 'spare': case 'frame': out = fill(line(s.k), { w: s.who }); break;
		case 'rumour': out = fill(line('rumour'), { w: s.who, c: s.role }); break;
		case 'counter': out = n.to === s.who ? `But I am the ${n.char(s.role)}.` : fill(line('counter'), { w: s.who, c: s.role }); break;
		case 'defend': out = fill(line('defend'), { c: s.role }); break;
		case 'bluffs': out = fill(line('bluffs'), { x: list(s.roles) }); break;
		case 'cover': out = fill(line('cover'), { c: s.role }); break;
		case 'use': return use(s, n);
	}
	// (what sort of person they are shows in what they add)
	const more = temper(s.k, f);
	return more.length && r() < 0.16 ? `${out} ${one(more)}` : out;
}

/** An ability used aloud, said so that the Storyteller knows what to do. */
function use(s: Extract<Say, { k: 'use' }>, n: Names): string {
	const w = s.who === undefined ? '' : n.seat(s.who), c = s.character ? s.character.split('+').map((x) => n.char(x)).join(' and the ') : '';
	switch (s.role) {
		case 'slayer': return `Storyteller, I am the Slayer, and I choose ${w}.`;
		case 'goblin': return 'I am the Goblin. Go on: execute me.';
		case 'damsel': return `I say ${w} is the Damsel.`;
		case 'klutz': return `I am the Klutz. I choose ${w}.`;
		case 'moonchild': return `I am the Moonchild. I choose ${w}.`;
		case 'juggler': return `I am the Juggler. ${(s.text ?? '').split(',').filter(Boolean).map((x) => { const [a, b] = x.split(':'); return `${n.seat(Number(a))} is the ${n.char(b)}`; }).join('; ')}.`;
		case 'gossip': return w ? `My gossip for today: ${w} is ${s.text ?? 'evil'}.` : 'I have no gossip today.';
		case 'cult-leader': return w ? `I will join ${w === 'you' ? 'your' : w + '\u2019s'} cult.` : 'I am the Cult Leader. Join me, all of you!';
		case 'puzzlemaster': return `Storyteller, my one guess: ${w} is the drunk one.`;
		case 'psychopath': return `I am the Psychopath. ${w ? w[0].toUpperCase() + w.slice(1) : 'You'}: time to die!`;
		case 'alsaahir': { const [a, b] = (s.text ?? ';').split(';').map((x) => x.split(',').filter(Boolean).map((y) => n.seat(Number(y)))); return `I am the Alsaahir, and I name them all. ${a.length ? `${a.join(' and ')}: Minion${a.length > 1 ? 's' : ''}. ` : ''}The Demon: ${b.join(' and ')}.`; }
		case 'vizier': return `I am the Vizier. ${w ? `Execute ${w}` : 'Execute them'}, now.`;
		case 'alchemist': return `I am the Alchemist, and I say ${w} is the Minion whose ability I have.`;
		case 'magician': return `I am the Magician, and I say ${w} is the Wraith.`;
		case 'boomdandy': return `I point at ${w}.`;
		case 'savant': return 'Storyteller, may I have my two statements?';
		case 'artist': return w ? `Storyteller, my one question: is ${w} the Demon?` : 'Storyteller, I will keep my question.';
		case 'amnesiac': return 'Storyteller, I have a guess at my ability.';
		case 'amnesiac-ask': return 'Storyteller, may I use my ability?';
		case 'wizard': return s.text ? `I wish for this: ${s.text}${w ? ` I choose ${w}.` : ''}` : 'No wish tonight.';
		case 'fisherman': return 'Storyteller, may I have my advice?';
		default: return c ? `I choose ${w ? `${w}, and ` : ''}the ${c}.` : w ? `I choose ${w}.` : 'I choose no one.';
	}
}
