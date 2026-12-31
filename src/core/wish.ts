/**
 * wish.ts - what a Wizard may wish for. Those the app can grant by itself, and the Wizard's own words, which are the
 * Storyteller's to carry out. A wish granted may have a price, and may leave a clue that everyone hears at dawn.
 */
export type WishId = 'cup' | 'fever' | 'rope' | 'doom' | 'own';
export type WishPrice = 'none' | 'life' | 'sleep' | (string & {});
export interface Wish { id: WishId; name: string; text: string; /** How many players it is about. */ needs: number; /** A clue that would fit it. */ clue: string }
export const WISHES: readonly Wish[] = [
	{ id: 'cup', name: 'A bitter cup', text: 'One player I choose is drunk for the rest of the game.', needs: 1, clue: 'Something has got into somebody\u2019s cup, and it will not wear off.' },
	{ id: 'fever', name: 'A fever', text: 'Every good player is drunk until tomorrow\u2019s dusk.', needs: 0, clue: 'Nobody slept well. What you learnt last night may have been a dream.' },
	{ id: 'rope', name: 'A rotten rope', text: 'The Demon cannot die by execution tomorrow.', needs: 0, clue: 'The rope at the gallows has been gnawed: it may not hold today.' },
	{ id: 'doom', name: 'A death', text: 'One player I choose dies tonight.', needs: 1, clue: 'One of last night\u2019s deaths was wished for.' }
];
export const OWN_WISH: Wish = { id: 'own', name: 'In my own words', text: 'Anything at all: the Storyteller decides.', needs: 0, clue: '' };
export const wishOf = (id: string | undefined): Wish | undefined => (id === 'own' ? OWN_WISH : WISHES.find((w) => w.id === id));
export const PRICES: Record<'none' | 'life' | 'sleep', string> = { none: 'Nothing', life: 'The Wizard dies for it', sleep: 'The Demon kills nobody tonight' };
