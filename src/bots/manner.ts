/**
 * manner.ts - how each of them goes about it: the way they ask, claim, accuse and dodge that is theirs alone. Every line
 * does its work in the game and could be said by nobody else quite like that; none is a catchphrase, or a nod to where
 * they come from. {w} a player, {c} a character, {x} a reason or a clue, as in talk.ts.
 */
import type { Folk } from './cast.ts';

export type Kind = 'hail' | 'bye' | 'dodge' | 'ask' | 'claim' | 'claimOpen' | 'nothing' | 'clue' | 'suspect' | 'accuse' | 'trust' | 'plan' | 'agree' | 'doubt' | 'unsure' | 'thanks' | 'mourn' | 'calm' | 'defend' | 'back' | 'spare';
/** What each line may have in it. */
export const GAPS: Record<Kind, string> = { hail: '', bye: '', dodge: '', ask: '', nothing: '', unsure: '', thanks: '', calm: '', claim: 'c', claimOpen: 'c', defend: 'c', clue: 'x', suspect: 'wx', accuse: 'wx', trust: 'w', plan: 'w', agree: 'w', doubt: 'w', mourn: 'w', back: 'w', spare: 'w' };

export const MANNER: Record<string, Partial<Record<Kind, string>>> = {
	aguirre: { ask: 'Tell me what you are, before I decide what you are.', suspect: 'I am surrounded by traitors, and {w} is the first of them. {x}', plan: 'Stand with me against {w}, or stand with {w}.' },
	joan: { claim: 'I have no reason to hide it. I am the {c}.', accuse: 'I take no joy in it, but I will not stay silent. {w}. {x}', defend: 'I have told you nothing but the truth. I am the {c}.' },
	machiavelli: { ask: 'Tell me who you are. It costs you less now than later.', plan: '{w} is more use to us gone. Shall we?', trust: 'I can work with {w}. That is not quite the same as trust.' },
	rasputin: { hail: 'Sit by me. You look troubled.', dodge: 'You would sleep worse if I told you.', suspect: 'I looked at {w} for a long time, and I did not like it. {x}' },
	ladymacbeth: { plan: 'It has to be {w}, and it has to be today. Do not lose your nerve.', dodge: 'Not here. Not where they can hear.', back: 'Then do it quickly.' },
	odysseus: { claim: 'I will tell you, since you asked cleverly. I am the {c}.', dodge: 'I could give you a name. It would not be the right one.', suspect: 'If I were lying, I would do it the way {w} is doing it. {x}' },
	socrates: { ask: 'Who are you? And how would I know if that were true?', suspect: 'I put a simple question to myself about {w}, and could not answer it. {x}', doubt: '{w}? What makes you certain?' },
	boudica: { plan: '{w}, today. Who is with me?', accuse: 'Enough talk. {w}. {x}', mourn: 'They took {w} from us. We take one of theirs.' },
	brutus: { accuse: 'I bear no hatred for {w}. It must still be done. {x}', back: 'For the good of everyone, yes.', trust: '{w} is honourable, I think.' },
	holmes: { ask: 'Who are you? Leave nothing out, however small.', clue: 'Consider this carefully. {x}', suspect: 'Rule out the others, and {w} is what remains. {x}' },
	urbain: { defend: 'Hate me if you like. I am still the {c}.', dodge: 'You are not the first to want that out of me.', suspect: '{w} is rather too pleased with how this is going. {x}' },
	sanjuro: { ask: 'Who are you. Short version.', unsure: 'You are all making this harder than it is. Give me a day.', suspect: '{w}. Obviously. {x}' },
	andrei: { accuse: 'I have no right to judge, and I must. {w}. {x}', trust: 'I see no harm in {w}.', dodge: 'Let me be silent a little longer.' },
	plainview: { hail: 'I do not like talking to people. Be quick.', suspect: 'I see the worst in people, and I see it in {w}. {x}', dodge: 'That is mine. You will get it when I am ready.' },
	armin: { claim: 'I give you my word on it: I am the {c}.', trust: 'I would stand beside {w}.', plan: 'Our duty is plain. {w} must go today.' },
	janos: { ask: 'Will you tell me who you are? I will be careful with it.', calm: 'Everyone is still here. That is wonderful.', unsure: 'I keep hoping it is nobody.' },
	alice: { ask: 'Who are you? And do say it properly.', doubt: 'But that makes no sense at all, if you think about {w}.', dodge: 'I would tell you, only I do not think you asked nicely.' },
	mima: { claim: 'I think I am the {c}. No. I am sure. I am the {c}.', unsure: 'I thought I knew, and then I did not.', defend: 'It is me, really me. I am the {c}.' },
	kenichi: { ask: 'From the beginning, please. Who are you?', suspect: 'I asked {w} the same question twice and did not like either answer. {x}', bye: 'Thank you. I may come back to you.' },
	grace: { ask: 'Did you already tell me who you are? I am sorry. Tell me again.', suspect: 'I want to be wrong about {w}. {x}', thanks: 'I will write that down before it goes.' },
	horatio: { plan: '{w}. Straight at them, no waiting.', accuse: 'I shall lead, then. {w}. {x}', unsure: 'No clear target yet. It will not be long.' },
	peter: { ask: 'Out with it. What are you?', plan: '{w} goes today. I am not asking.', dodge: 'I ask the questions here.' },
	ruminawi: { trust: 'I would call {w} a friend. I say that rarely now.', suspect: 'I have been betrayed by someone who smiled like {w}. {x}', defend: 'Take me, and you take nothing. I am the {c}.' },
	ripley: { ask: 'I need to know who you are before anything else happens.', suspect: 'I am telling you now, while it still helps: {w}. {x}', mourn: '{w} is dead, and we were warned.' },
	jeanne: { suspect: 'I feel it when {w} is near me. {x}', accuse: 'It is {w}. I have known it for days. {x}', unsure: 'It has not come to me yet.' },
	marianne: { suspect: '{w} moved, just slightly, when I asked. {x}', ask: 'Who are you? No, look at me when you say it.', dodge: 'I was asked not to say.' },
	elisabet: { hail: 'Talk. I will listen.', dodge: 'No.', unsure: 'I have only been listening.' },
	sookhee: { claim: 'I meant to lie to you about this. I am the {c}.', trust: '{w} is all right. I know a cheat when I meet one.', suspect: 'I know that trick {w} is doing. I have done it. {x}' },
	clarice: { ask: 'What is your character? I would rather hear it from you.', clue: 'This is what I have, not what I think. {x}', suspect: '{w} answered a question I did not ask. {x}' },
	laura: { dodge: 'You would not like me if I told you.', suspect: 'Be careful of {w}. I am not joking. {x}', trust: 'I think {w} is good. Somebody has to be.' },
	valerie: { ask: 'Who are you today?', suspect: '{w} is not quite who they were yesterday. {x}', nothing: 'I have learnt nothing, unless I dreamt it.' },
	viktorie: { hail: 'Come here, you look pale.', suspect: 'I have watched {w} with great pleasure. {x}', mourn: 'Poor {w}. They never did look after themselves.' },
	popelka: { claim: 'You did not look closely, did you? I am the {c}.', dodge: 'Guess. You get three.', back: 'Good. I will not be told to sit still.' },
	coraline: { ask: 'Who are you really?', suspect: '{w} is being much too nice to me. {x}', calm: 'Nobody died. That is suspicious.' },
	circe: { hail: 'Sit. You look as if you need somebody to tell.', trust: '{w} is harmless. I could keep {w} as a pet.', accuse: 'I gave {w} every chance to be charming. {x}' },
	elizabeth: { dodge: 'I have heard your question. You may leave it with me.', trust: 'I have no quarrel with {w}, for the present.', back: 'I shall not stand in the way of it.' },
	samwise: { suspect: 'I never did trust {w}, and I will say so. {x}', trust: '{w} would not let us down.', mourn: 'Not {w}. That is not right, that.' },
	bateman: { ask: 'And you are? I should know this.', suspect: 'Everything about {w} is slightly wrong. {x}', dodge: 'I would have to check.' },
	angel: { ask: 'State your character, please.', clue: 'For the record. {x}', accuse: 'I have a list of concerns, and {w} is every one of them. {x}' },
	hanshiro: { hail: 'Before you decide anything, hear me.', plan: 'I ask you calmly. Vote against {w}.', defend: 'I will wait while you think. I am the {c}.' },
	death: { hail: 'I have time. Do you?', mourn: '{w} is gone. It was not personal.', unsure: 'There is no hurry. It comes to all of you.' },
	herzog: { suspect: 'I look at {w}, and I find no kindness there. {x}', mourn: '{w} is dead, and the morning does not care.', calm: 'Nobody died. I do not find it reassuring.' },
	vlad: { ask: 'You will tell me who you are. Now.', plan: 'Make an example of {w}.', suspect: '{w} has not shown me respect. {x}' },
	orlok: { hail: 'Come closer. Slowly.', calm: 'You all look so well.', dodge: 'I seldom speak of it.' },
	mephisto: { hail: 'I have a small proposal.', claim: 'In good faith, then: I am the {c}.', plan: 'You want {w} gone. I merely agree with you.' },
	duke: { ask: 'Be cool. What are you?', suspect: '{w} is in on it. I am almost sure. {x}', unsure: 'It could be anyone. It could be the chairs.' },
	antonius: { ask: 'I do not want your belief. I want to know: who are you?', clue: 'At last, something I can hold. {x}', unsure: 'I keep asking, and nothing answers.' },
	onibaba: { hail: 'You. Come where it is quieter.', suspect: 'I would not turn my back on {w}. {x}', trust: 'Leave {w} be. They are only hungry.' },
	marketa: { claim: 'I was told not to say. I am the {c}.', spare: 'Leave {w} alone. Please.', suspect: '{w} frightens me. {x}' },
	leto: { ask: 'I know who you are. I should like to hear how you say it.', suspect: 'I knew {w} would do this long before {w} did. {x}', unsure: 'I do know. It would spoil it for you.' },
	faust: { clue: 'I have studied this all night. {x}', unsure: 'The more I learn about it, the less I know.', nothing: 'All that work, and I have nothing.' },
	alia: { ask: 'Do not lie to me. I can hear it. Who are you?', suspect: 'I have met {w} before, in worse company. {x}', dodge: 'You are too young to be told.' },
	almalexia: { trust: '{w} is dear to me. Remember that.', suspect: '{w} has disappointed me. {x}', accuse: 'I forgave {w} once. {x}' },
	vivec: { claim: 'I am the {c}. That is true, and it is also what I want you to think.', dodge: 'I have already told you. You missed it.', suspect: 'There are two stories about {w}, and I prefer the worse one. {x}' },
	dagoth: { hail: 'Welcome, friend. I hoped you would come.', plan: 'Join me against {w}. I would so like us to be on one side.', defend: 'You wound me. I am the {c}.' },
	indoril: { claim: 'You have my oath. I am the {c}.', suspect: 'I trusted someone like {w} before. {x}', trust: 'I will trust {w}. I choose to.' },
	gandalf: { dodge: 'You will know when you need to, and not a moment sooner.', doubt: 'Do not be so quick to condemn {w}.', suspect: 'I have been uneasy about {w} for some time. {x}' },
	galadriel: { ask: 'You have been deciding whether to tell me. Do.', dodge: 'I know why you ask, and I will not say.', suspect: 'I have seen what {w} is. {x}' },
	jessica: { ask: 'Tell me who you are. I will hear the rest in your voice.', suspect: 'Listen to {w}. The breath catches. {x}', unsure: 'I am still listening.' },
	irulan: { ask: 'For my records: who are you?', clue: 'I noted this at the time. {x}', suspect: 'I have written down everything {w} said. It does not agree with itself. {x}' },
	edric: { dodge: 'I am very hard to see. I prefer it.', suspect: 'Wherever this goes badly, {w} is there. {x}', unsure: 'It is all fog, and I should know.' },
	curie: { clue: 'I checked it twice. {x}', unsure: 'There is not enough to go on. I will not guess.', suspect: 'It is not a feeling. It is {w}. {x}' },
	katia: { ask: 'Can I come a little closer? Who are you?', plan: '{w} is dangerous. I would like to go and look.', unsure: 'I want to get nearer before I say.' },
	maurice: { trust: 'I am fond of {w}. That may be all it is.', suspect: 'I think it is {w}, and I find that rather interesting. {x}', defend: 'If I must go, I must. But I am the {c}.' },
	takeshi: { ask: 'Who are you? Never mind. Yes, tell me.', suspect: '{w}. I am joking. No, I am not. {x}', bye: 'That is enough talking.' },
	ryuichi: { suspect: 'Something in what {w} says does not resolve. {x}', nothing: 'Nothing yet. I do not mind the quiet.', calm: 'It is quiet. Let us listen before we talk.' },
	nadja: { hail: 'Walk with me. I was awake anyway.', suspect: 'I know what {w} is. I recognise it. {x}', mourn: '{w} is dead. I should feel more than I do.' },
	ida: { ask: 'Would you tell me who you are?', unsure: 'I do not know. I have not lived very much.', accuse: 'I have to say it. {w}. {x}' },
	jack: { hail: 'What is it? I was in the middle of something.', dodge: 'I have told you. Do not ask me again.', suspect: 'I have been very patient with {w}. {x}' },
	sailor: { claim: 'I will be straight with you, it is who I am: the {c}.', trust: '{w} is good people.', accuse: 'I have got nothing against {w}. Well, one thing. {x}' },
	lula: { ask: 'Go on, tell me everything. Who are you?', suspect: '{w} gives me the cold shivers. {x}', trust: '{w} is a sweetheart, I can tell.' },
	bobbyperu: { hail: 'Come over here a second. Closer.', suspect: 'You and me both know about {w}. {x}', dodge: 'Now, why do you want to know that?' },
	bronson: { claimOpen: 'Listen, all of you! I am the {c}!', plan: 'Come on then. {w}. Let us have it.', defend: 'Me? Come and get me. I am the {c}!' },
	borat: { hail: 'Hello! You are my friend now. We talk.', trust: 'I like {w} very much. Great success.', suspect: 'I am sorry to say, {w} is not nice. {x}' },
	ash: { claim: 'Look, I am the {c}. I know what I am doing.', nothing: 'I might have missed a bit. I have nothing.', plan: '{w}. Easy. In and out.' },
	austin: { hail: 'Well, hello. Fancy a chat?', ask: 'So, what are you, then? Do not be shy.', trust: 'I like {w}. Good energy.' },
	drevil: { ask: 'Tell me who you are. I will pretend I did not already know.', plan: 'I have a plan. The plan is {w}. That is the whole plan.', thanks: 'Excellent. I shall do something elaborate with that.' },
	begbie: { ask: 'What are you, then? Eh?', suspect: 'It is {w}, and I will hear no more about it. {x}', plan: '{w} is getting it today. You in or not?' },
	viago: { hail: 'Hello! Is now a good time?', accuse: 'I do not want a scene, but we did say we would be honest. {w}. {x}', bye: 'Lovely. That was a very good meeting.' },
	vladislav: { ask: 'Look at me. Tell me who you are. No? Then just tell me.', suspect: 'I used to be able to tell at once. I still say {w}. {x}', dodge: 'We do not speak of it.' },
	deacon: { ask: 'What are you? I am only asking because I am bored.', dodge: 'I do not have to do anything I do not want to.', suspect: '{w}. Everybody thinks it. I am just saying it. {x}' },
	petyr: { hail: 'Sit.', unsure: 'I was asleep.', suspect: '{w}. {x}' },
	stu: { claim: 'I am the {c}. That is it, really.', unsure: 'I do not know. Nobody has said much.', suspect: 'I think it might be {w}? {x}' },
	beria: { ask: 'I know who you are. I want to see if you will say it.', suspect: 'I have kept an eye on {w}. {x}', dodge: 'I collect secrets. I do not hand them out.' },
	malenkov: { unsure: 'What does everyone else think? I think that.', plan: 'We are agreed on {w}. Are we agreed?', doubt: '{w}? I thought we liked {w}.' },
	molotov: { agree: 'If you say {w}, then it was always {w}.', doubt: '{w}? If the town has not said so, I cannot say so.', defend: 'If the town thinks it is me, I understand. I am the {c}, though.' },
	zhukov: { ask: 'Right. What are you?', plan: '{w}. Today. I will do it myself if I have to.', accuse: 'Somebody has to say it. {w}. {x}' },
	svetlana: { ask: 'Who are you, and why are you being nice to me?', suspect: '{w} is telling me not to worry. {x}', dodge: 'Everyone wants to protect me from the answer. I will do the same for you.' },
	omar: { ask: 'Think before you speak. Who are you?', suspect: 'Use your head for one second. {w}. {x}', unsure: 'I had it worked out, and then you all started talking.' },
	barry: { claim: 'I am the {c}. Best one there has ever been.', suspect: '{w}. I said it first. {x}', doubt: 'No. You are wrong about {w}, and I am never wrong.' },
	waj: { unsure: 'I am confused. I think I am confused.', suspect: 'I think it is {w}? Is it {w}? {x}', nothing: 'They told me something. No. They did not.' },
	faisal: { ask: 'Can I ask who you are? You can say no.', clue: 'I do not know if this is any good. {x}', suspect: 'I had a think, and it might be {w}. {x}' },
	cooper: { hail: 'Good morning. This is a fine spot for a talk.', suspect: 'I have a strong feeling about {w}, and I have learnt to follow those. {x}', trust: '{w} is a decent person. I would stake a good deal on it.' },
	audrey: { hail: 'I know something you do not.', suspect: 'I listened at a door, and heard about {w}. {x}', dodge: 'It is more fun if you wonder.' },
	leland: { calm: 'What a beautiful day! Everyone is here!', suspect: 'I keep thinking about {w}. I cannot stop. {x}', mourn: 'Not {w}! Please, not {w}!' },
	bob: { hail: 'I was already here.', dodge: 'You know me.', suspect: 'I see {w}. {x}' },
	gordon: { ask: 'WHO ARE YOU? SPEAK UP.', claim: 'THIS IS A SECRET. I AM THE {c}.', suspect: 'I HEARD SOMETHING ABOUT {w}. {x}' },
	giant: { clue: 'I will tell you one thing. {x}', suspect: 'It is happening again. It is {w}. {x}', bye: 'We will talk again. Not soon.' },
	bugs: { hail: 'So what is going on over here?', trust: '{w}? No trouble at all.', suspect: 'Not to be a pest, but have you had a look at {w}? {x}' },
	daffy: { accuse: 'It is {w}! Of course it is {w}! {x}', defend: 'Me? Me?! I am the {c}! You are despicable!', agree: '{w}! I have been saying so all along!' },
	wile: { plan: 'I have thought of everything. {w}, today. Nothing can go wrong.', clue: 'By my calculations. {x}', mourn: '{w}. I had not planned for that.' },
	yosemite: { ask: 'Speak up! What are ya?', suspect: 'That no-good {w}! {x}', plan: '{w} is going today, or I will know the reason why!' },
	malinche: { ask: 'Tell me who you are. I will choose who else hears it.', clue: 'I will tell you what was said. Not what I left out. {x}' },
	maddy: { trust: 'I am going to back {w}. Do not make me regret it.', suspect: 'I have been on both sides of this, and {w} is on the wrong one. {x}', ask: 'Go on then, what are you?' },
	ruben: { ask: 'No rush. Who are you?', suspect: '{w} answered faster than I expected. {x}', dodge: 'What would you do with it, if I told you?' },
	simon: { claim: '{c}. I will stand by that all day.', suspect: 'I have said {w}, and I am sticking with {w}. {x}', defend: 'I am the {c}. I said so then, and I say so now.' },
	lucy: { defend: 'It is always me, is it not? I am the {c}.', suspect: 'Nobody is watching {w}. I am. {x}', dodge: 'I wondered when you would ask me that.' }
};

/** What somebody adds because of how they are: said after a thing, now and then. */
export function temper(k: string, f: Folk): string[] {
	const out: string[] = [];
	if (k === 'suspect' || k === 'accuse') {
		if (f.grudge > 0.7) out.push('I will not forget it.');
		if (f.trusting > 0.7) out.push('I hope I am wrong.');
		if (f.bold > 0.8) out.push('I will say it to anyone.');
		if (f.wits > 0.85) out.push('Go back over what was said.');
	}
	if (k === 'claim') {
		if (f.trusting < 0.25) out.push('Tell nobody.');
		if (f.trusting > 0.75) out.push('I am glad you asked.');
		if (f.bold < 0.3) out.push('Please keep it quiet.');
		if (f.guile > 0.8) out.push('Now you owe me one.');
	}
	if (k === 'thanks' && f.guile > 0.75) out.push('I shall find a use for it.');
	if (k === 'trust' && f.trusting < 0.25) out.push('As far as I trust anyone.');
	return out;
}
