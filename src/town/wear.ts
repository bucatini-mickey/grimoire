/**
 * wear.ts - the hair and shirts of the letters figure (faces.ts letterFigure), chosen on "My figure and
 * face" and kept in a player's Look. The order of each list is the number sent and saved: add at the end.
 */

/**
 * Hair: the head's top row (9 wide, the outline it replaces being ' .-----. '), and any glyphs beside it as
 * [row, column, glyph] on the four rows of the head. Columns 2..6 of rows 1 and 2 are the face's: not here.
 */
export interface Hair { name: string; top: string; sides?: [number, number, string][] }
export const HAIR: Hair[] = [
	{ name: 'Plain', top: ' .-----. ' },
	{ name: 'Cropped', top: ' .:::::. ' },
	{ name: 'Parted', top: ' .~~\\~~. ' },
	{ name: 'Fringe', top: ' .vvvvv. ' },
	{ name: 'Spiky', top: ' ,\\|||/, ' },
	{ name: 'Curly', top: ' @@@@@@@ ', sides: [[1, 0, '@'], [1, 8, '@']] },
	{ name: 'Big', top: ' oOOOOOo ', sides: [[1, 0, 'O'], [1, 8, 'O'], [2, 0, 'o'], [2, 8, 'o']] },
	{ name: 'Long', top: ' .-~~~-. ', sides: [[1, 1, ')'], [1, 7, '('], [2, 1, '('], [2, 7, ')'], [3, 0, '('], [3, 8, ')']] },
	{ name: 'Bun', top: ' .-(@)-. ' },
	{ name: 'Mohawk', top: ' . ### . ' },
	{ name: 'Hat', top: ' _|###|_ ' }
];

/**
 * Shirts: the two rows under the head, 11 wide, centred. In the first, columns 4 and 6 are the sides of the
 * neck and column 5 the neck itself, or what is worn on it.
 */
export interface Shirt { name: string; rows: [string, string] }
export const SHIRTS: Shirt[] = [
	{ name: 'Collar', rows: [' _.-| |-._ ', '/   \\_/   \\'] },
	{ name: 'Round', rows: [' _.-| |-._ ', "/   '-'   \\"] },
	{ name: 'V neck', rows: [' _.-\\ /-._ ', '/    V    \\'] },
	{ name: 'Tie', rows: [' _.-\\#/-._ ', '/    V    \\'] },
	{ name: 'Buttons', rows: [' _.-\\o/-._ ', '/    o    \\'] },
	{ name: 'Laced', rows: [' _.-\\ /-._ ', '/    X    \\'] },
	{ name: 'Stripes', rows: [' _.-| |-._ ', '/=========\\'] },
	{ name: 'Jacket', rows: [' _.-\\ /-._ ', '/  \\ | /  \\'] },
	{ name: 'Hoodie', rows: [' _(_| |_)_ ', '/   | |   \\'] },
	{ name: 'Cloak', rows: [' _.-|@|-._ ', '/ /  |  \\ \\'] }
];

/** What someone wears: numbers into the lists (none, or one out of range, is the first). */
export interface Wear { hair?: number; shirt?: number }
