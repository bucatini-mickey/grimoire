/**
 * emblem.ts - the badges of the script menus: each a square tile of grey stone with one simple device
 * engraved in it, spanning it (a lion, a fleur-de-lis, a cauldron). One for each way of choosing and one
 * for each script, chosen to suit its name. Plain data: devices eight pixels square, '#' cut, rows parted
 * by '/'; a tile is ten pixels square, each a letter for a tone of the stone (STONE).
 */
const DEVICES = {
	abacus: '########/#.##...#/########/#...##.#/########/##...#.#/########/#......#',
	acorn: '...##.../.######./########/########/.#....#./.#....#./..#..#../...##...',
	anchor: '...##.../..#..#../...##.../.######./...##.../#..##..#/##.##.##/.######.',
	ankh: '..####../..#..#../..####../...##.../########/...##.../...##.../...##...',
	anvil: '......../########/.#######/...####./...##.../..####../.######./.######.',
	apple: '.....#../....#.../.##.###./########/#.######/########/.######./..#..#..',
	arrow: '....####/.....###/....##.#/...##..#/..##..../#.##..../.##...../###.....',
	arrows: '....#.../....##../#######./....##../..##..../.#######/..##..../...#....',
	axe: '.##...../####.#../######../#####.../.###.#../.....##./......##/.......#',
	banana: '......##/.....##./.....##./....###./#..####./######../.####.../..##....',
	bat: '......../#......#/##.##.##/########/########/#.####.#/...##.../........',
	bell: '...##.../..####../.######./.######./.######./########/......../...##...',
	blindfold: '..####../.######./########/########/.#.##.#./.##..##./.######./..####..',
	bomb: '......#./.....#../...##.../..####../.#.####./.#.####./.######./..####..',
	book: '......../###..###/#..##..#/#..##..#/#..##..#/#..##..#/###..###/...##...',
	boot: '.###..../.###..../.###..../.###..../.####.../.######./.#######/.##..###',
	bow: '.###..../.#..#.../.#...#../########/.#...#../.#..#.../.###..../........',
	bull: '#......#/##....##/.######./.#.##.#./.######./..####../..#..#../..####..',
	butterfly: '.#....#./##.##.##/###..###/########/.######./.##..##./##....##/#......#',
	candle: '...##.../..####../...##.../......../..####../..####../..####../.######.',
	castle: '#.#..#.#/########/.######./.##..##./.######./.##..##./.#....#./.#....#.',
	cat: '#....#../##..##../######../#.##.#.#/######.#/.####..#/.######./.##.##..',
	cauldron: '..#..#../...#..../......../########/.######./########/.######./.#....#.',
	chain: '.##...../#..#..../#..##.../.##..#../..#..##./...##..#/....#..#/.....##.',
	chilli: '.....##./....#.../...####./...####./...###../..###.../.###..../##......',
	church: '...##.../..####../...##.../..####../.######./########/##.##.##/##.##.##',
	clock: '..####../.#.##.#./#..#...#/#..###.#/#......#/#......#/.#....#./..####..',
	coffin: '..####../.#....#./#..##..#/#.####.#/.#.##.#./.#....#./..#..#../..####..',
	coins: '..####../.##..##./##.##.##/#.#..#.#/#.#..#.#/##.##.##/.##..##./..####..',
	comet: '......##/.....###/....####/.#.####./..####../..##..../.#....../#.......',
	compass: '...##.../...##.../..#..#../##.##.##/##.##.##/..#..#../...##.../...##...',
	cross: '.######./..####../#..##..#/########/########/#..##..#/..####../.######.',
	crown: '......../#..##..#/##.##.##/########/########/#.#..#.#/########/........',
	cup: '..#.#.../.#.#..../......../#####.../#######./#####.#./.###.#../######..',
	dagger: '......##/.....###/....###./#..###../.####.../..##..../.#.#..../#...#...',
	devil: '#......#/##....##/.######./#..##..#/########/.#....#./..####../...##...',
	die: '########/#......#/#.##...#/#.##...#/#...##.#/#...##.#/#......#/########',
	door: '..####../.#....#./#......#/#......#/#....#.#/#......#/#......#/########',
	ear: '..####../.#....#./#..##..#/#.#..#.#/#...#..#/.#.#..#./..#..#../...##...',
	eclipse: '..####../.#.####./#...####/#...####/#...####/#...####/.#.####./..####..',
	egg: '...##.../..####../.##.###./.#.####./########/########/.######./..####..',
	eye: '......../..####../.#.##.#./#.####.#/#.####.#/.#.##.#./..####../........',
	fish: '......../..###..#/.#####.#/#.######/########/.#####.#/..###..#/........',
	fist: '.#.#.#../.#.#.#.#/.#######/########/#.######/.######./..####../..####..',
	flame: '...#..../...##.../..###.#./.#####../.###.##./###..###/##....##/.##..##.',
	flask: '..####../...##.../...##.../..#..#../.#....#./########/########/.######.',
	fleur: '...##.../..####../#..##..#/##.##.##/########/.######./...##.../.##..##.',
	gallows: '.######./.##..#../.##..#../.##.###./.##..#../.##...../.##...../####....',
	gate: '..####../.#.##.#./########/#.#..#.#/#.#..#.#/########/#.#..#.#/########',
	gear: '...##.../.######./.##..##./##....##/##....##/.##..##./.######./...##...',
	ghost: '..####../.######./#..##..#/#..##..#/########/########/########/#.#..#.#',
	gingerbread: '..####../..#..#../..####../########/..#..#../..####../.##..##./##....##',
	goat: '##....##/#.#..#.#/..####../.#.##.#./.######./..####../..#..#../...##...',
	hammer: '########/########/########/...##.../...##.../...##.../...##.../..####..',
	hare: '.#..#.../.##.##../..###.../..#.##../...####./..######/..######/.##..##.',
	harp: '###...##/#..###.#/#.#.#.#./#.#.#.#./#.#.##../#.##..../##....../###.....',
	heart: '.##..##./########/########/########/.######./..####../...##.../........',
	helm: '..####../.######./########/#......#/########/###..###/##.##.##/.######.',
	hood: '..####../.######./##....##/#......#/#.#..#.#/##....##/########/########',
	horn: '......##/#....###/##..####/########/########/##..####/#..#..##/..##....',
	horse: '..#.#.../..####../.##.###./########/###.##../...###../..####../.######.',
	hourglass: '########/.#....#./..#..#../...##.../...##.../..#..#../.######./########',
	house: '...##.../..####../.######./########/.######./.##..##./.##..##./.##..##.',
	jester: '#..##..#/.#.##.#./.######./..####../.######./.#.##.#./.######./..#..#..',
	key: '......../.##...../#..#..../#..#####/#..#####/.##..#.#/......../........',
	knot: '.##..##./#..##..#/#..##..#/.##..##./.##..##./#..##..#/#..##..#/.##..##.',
	kraken: '..####../.######./.#.##.#./.######./..####../.#.##.#./#..##..#/#.#..#.#',
	labyrinth: '########/#......#/#.####.#/#.#..#.#/#.#.##.#/#.#....#/#.######/#.......',
	lantern: '...##.../..#..#../.######./.#.##.#./.#.##.#./.#.##.#./.######./..####..',
	lighthouse: '...##.../##.##.##/..####../..#..#../..####../..#..#../.######./########',
	lightning: '....###./...###../..###.../.######./...###../..##..../.##...../.#......',
	lion: '.#.##.#./########/##....##/#.#..#.#/##.##.##/##....##/.##..##./..####..',
	lips: '......../.##..##./########/#......#/##....##/.######./..####../........',
	lizard: '...##.../#.####.#/.######./...##.../...##.../.######./#.####.#/....###.',
	magnifier: '.####.../##..##../#....#../#....#../##..##../.####.../....###./.....###',
	mask: '.######./########/#..##..#/#..##..#/########/.######./.##..##./..####..',
	mirror: '..####../.#....#./.#..#.#./.#.#..#./.#....#./..####../...##.../..####..',
	monkey: '..####../.#....#./##.##.##/##....##/.#.##.#./.#....#./..####../........',
	moon: '...####./..###.../.###..../.###..../.###..../.###...#/..#####./...###..',
	mouse: '##..##../##..##../.####.../######../#.####../#######./.######./......##',
	mushroom: '..####../.##.###./###..###/########/########/...##.../...##.../..####..',
	onion: '...#..../...##.../..####../.#.##.#./##.##.##/##.##.##/.#.##.#./..#..#..',
	owl: '#......#/########/#..##..#/#..##..#/########/##.##.##/.######./..#..#..',
	palm: '.##.##../#.###.#./..###.#./.#.#..../...##.../...##.../...##.../.######.',
	pie: '..#..#../.#..#.../......../.######./##.##.##/########/.######./........',
	poppy: '.##..##./########/###..###/##....##/########/.######./...##.../..###...',
	portcullis: '########/.#.##.#./########/.#.##.#./########/.#.##.#./.#.##.#./.#....#.',
	puppet: '########/.#.##.#./.#....#./.######./...##.../..####../..#..#../.#....#.',
	purse: '..#..#../...##.../..####../.######./###..###/##.##.##/########/.######.',
	quill: '......##/....####/...####./..####../.###..../.##...../#......./#..####.',
	raven: '....##../...##.##/...####./..###.../.####.../#####.../##.#..../..###...',
	rings: '......../.##..##./#..##..#/#..##..#/#..##..#/.##..##./......../........',
	scales: '...##.../########/.#.##.#./#.#..#.#/###..###/...##.../...##.../.######.',
	scroll: '.######./#......#/##.##.##/.#....#./.#.##.#./##....##/#......#/.######.',
	shield: '########/###..###/###..###/#......#/###..###/.##..##./..#..#../...##...',
	ship: '...#..../...##.../...###../...####./...#..../########/.######./..####..',
	snake: '..#####./.##..#.#/.##...../..###.../....##../.....##./#...##../.####...',
	snowflake: '#..##..#/.#.##.#./..####../########/########/..####../.#.##.#./#..##..#',
	speech: '.######./#......#/#.####.#/#......#/.#####../..##..../..#...../........',
	spider: '...##.../#..##..#/.#.##.#./########/.######./#.####.#/#.#..#.#/#......#',
	spiral: '.######./#......#/#.####.#/#.#..#.#/#.#.##.#/#.#....#/#..####./.#......',
	star: '...##.../...##.../########/.######./..####../.######./.##..##./##....##',
	stars: '.#....../###...../.#....../.....#../....###./.#...#../###...../.#......',
	sun: '...##.../.#....#./..####../#.####.#/#.####.#/..####../.#....#./...##...',
	sundial: '.....#../....##../...###../..####../########/.######./...##.../.######.',
	sunrise: '...##.../.#....#./#..##..#/..####../.######./########/......../########',
	sword: '...##.../...##.../...##.../...##.../########/...##.../...##.../..####..',
	tankard: '.####.../######../#....###/#.##.#.#/#.##.#.#/#.##.###/#....#../######..',
	toad: '.##..##./#.#..#.#/########/########/#.####.#/########/#.#..#.#/##....##',
	tombstone: '..####../.#....#./#..##..#/#.####.#/#..##..#/#..##..#/#......#/########',
	tortoise: '......../..###.../.#.#.#../#.###.##/########/.#####../.#...#../........',
	tower: '#.#..#.#/########/.######./..#..#../..####../..####../..#..#../.##..##.',
	tree: '...##.../.######./########/########/.######./...##.../...##.../.######.',
	triangle: '#......./##....../#.#...../#..#..../#.#.#.../#.##.#../#.....#./########',
	tulip: '#..##..#/########/########/.######./...##.../#..##..#/##.##.##/.######.',
	twins: '.##..##./.##..##./..#..#../########/.##..##./.##..##./.#.##.#./.#....#.',
	violet: '..####../..####../###..###/##.##.##/##.##.##/###..###/..####../..####..',
	volcano: '.#..#.../..#...#./...##.../..#..#../..####../.######./########/########',
	wave: '......../.##...##/####.###/#..###../......../.##...##/####.###/#..###..',
	wheel: '..####../.#.##.#./#..##..#/###..###/###..###/#..##..#/.#.##.#./..####..',
	wing: '#......./###...../#####.../.#####../..######/...#####/.....###/......##'
} as const;
type Device = keyof typeof DEVICES;

/** Each script's device, chosen to suit it: every script its own. */
const OF: Record<string, Device> = {
	'trouble-brewing': 'cauldron', 'bad-moon-rising': 'moon', 'sects-and-violets': 'violet', 'laissez-un-faire': 'lighthouse',
	'lib:catfishing': 'fish', 'lib:extension-cord': 'knot', 'lib:trust': 'anchor', 'lib:everyone-can-play': 'die',
	'lib:a-lleech-of-distrust': 'snake', 'lib:nobody-fucking-move': 'dagger', 'lib:no-greater-joy': 'sun', 'lib:no-roles-barred': 'portcullis',
	'lib:the-midnight-oasis': 'palm', 'lib:race-to-the-bottom': 'boot', 'lib:the-ballad-of-seat-7': 'harp', 'lib:harold-holt-s-revenge': 'wave',
	'lib:pies-baking': 'pie', 'lib:hide-and-seek': 'eye', 'lib:uncertain-death': 'hourglass', 'lib:the-minotaur-s-labyrinth': 'labyrinth',
	'lib:boozling': 'tankard', 'lib:dusk-in-the-house-of-the-damned': 'bat', 'lib:half-of-the-108': 'shield', 'lib:lunar-eclipse-v1-6': 'eclipse',
	'lib:poppyganda': 'poppy', 'lib:veiled-threats': 'mask', 'lib:onion-pies': 'onion', 'lib:ride-the-cyclone': 'wheel',
	'lib:a-grimm-chorus': 'raven', 'lib:frankenstein-s-mayor': 'lightning', 'lib:whose-cult-is-it-anyway': 'candle', 'lib:gaslight-gatekeep-giggle': 'lantern',
	'lib:strings-pulling': 'puppet', 'lib:kill-my-darlings': 'quill', 'lib:the-passage-of-time': 'sundial', 'lib:trouble-with-violets': 'tulip',
	'lib:revenge-of-the-martian-vampires': 'comet', 'lib:wherein-everyone-is-a-witch-cursed-recluse': 'cat', 'lib:vigormortis-high-school': 'book',
	'lib:oops-all-outsiders': 'door', 'lib:kaboom': 'bomb', 'lib:outed-evil': 'devil', 'lib:contempt': 'axe',
	'lib:separation-of-church-and-state': 'church', 'lib:china-shop': 'bull', 'lib:clockwork-cyborg': 'gear', 'lib:reptiles-ii-lizard-in-the-city': 'tortoise',
	'lib:good-moon-rising': 'sunrise', 'lib:irrational-behaviour': 'butterfly', 'lib:over-the-river': 'ship', 'lib:miserable-little-pile-of-secrets': 'key',
	'lib:the-horrifying-spectacle-of-public-executions': 'gallows', 'lib:unholier-than-thou': 'goat', 'lib:broken-circles': 'rings',
	'lib:the-squall-of-cthulhu': 'kraken', 'lib:immortal-dance-party': 'jester', 'lib:trouble-brewing-on-expert-mode': 'flask',
	'lib:switchcraft': 'arrows', 'lib:with-great-power': 'lion', 'lib:on-thin-ice': 'snowflake', 'lib:turbulence-boiling': 'flame',
	'lib:tour': 'compass', 'lib:buyer-s-remorse': 'purse', 'lib:star-pass-all-stars': 'star', 'lib:high-stakes-betting': 'coins',
	'lib:choose-your-own-alignment': 'scales', 'lib:late-night-drive-by': 'horse', 'lib:hell-s-chili-cookoff': 'chilli', 'lib:the-academy': 'owl',
	'lib:sects-dungeon': 'chain', 'lib:psychosocial': 'volcano', 'lib:servant-of-osiris': 'ankh', 'lib:xenophobia': 'tower',
	'lib:twinning-nadinesyville': 'twins', 'lib:the-phantom-detectives': 'ghost', 'lib:devout-theists': 'cross', 'lib:the-ones-you-least-expect': 'mushroom',
	'lib:one-night-ultimate-carl': 'clock', 'lib:binary-supernovae': 'stars', 'lib:yes-your-imminence': 'crown', 'lib:trained-killer': 'bow',
	'lib:deadly-penance-day': 'bell', 'lib:i-claim-slayer-and-shoot-myself': 'arrow', 'lib:minion-is-angel-protected-the-demon-has-2-bluffs': 'wing',
	'lib:coffee-laced-with-cyanide': 'cup', 'lib:loose-lips-beginner-script': 'lips', 'lib:indigestion-brewing': 'toad', 'lib:everybody-fucking-run': 'hare',
	'lib:social-strings': 'spider', 'lib:anonymous-dishonesty': 'hood', 'lib:insanity-and-intuition': 'spiral', 'lib:blind-man-s-bluff': 'blindfold',
	'lib:curious-george': 'monkey', 'lib:kingdom-come': 'castle', 'lib:me-and-my-scruples': 'acorn', 'lib:star-s-edge': 'sword',
	'lib:okay-buthearmeout': 'horn', 'lib:the-jamie-oliver-petrol-station': 'apple', 'lib:punchy': 'fist', 'lib:this-here-vizier': 'scroll',
	'lib:knowing-me-knowing-you-rev-pairs': 'tree', 'lib:pearly-gates': 'gate', 'lib:de-based': 'anvil', 'lib:reptiles': 'lizard',
	'lib:comrade-demon': 'hammer', 'lib:illusions-of-evil': 'mirror', 'lib:the-final-nail-in-the-boffin': 'coffin', 'lib:the-keening-call': 'tombstone',
	'lib:best-friends-forever': 'heart', 'lib:yapville': 'speech', 'lib:gingerbread-baking': 'gingerbread', 'lib:word-around-town': 'ear',
	'lib:chatastrophe': 'mouse', 'lib:quis-custodiet-ipsos-custodes': 'helm', 'lib:leviaxaan-eggs-in-a-basket-approved': 'egg',
	'lib:creme-de-la-creme': 'fleur', 'lib:monkey-do-math': 'banana', 'lib:quick-maths': 'abacus', 'lib:a-different-kind-of-mathematics': 'triangle'
};

/** The tones of the stone: lit edges, its face, the face's grain, its shaded edges, and the floor of a cut. */
export const STONE: Record<string, [number, number, number]> = {
	l: [216, 212, 202], s: [168, 164, 156], g: [156, 152, 145], d: [108, 104, 98], c: [58, 55, 52]
};

/**
 * A device engraved in its tile: the slab lit along its top and left and shaded along its foot and right,
 * its face speckled (always the same way for the same device), the device sunk dark into it, and the lip
 * below each cut catching the light.
 */
function tile(d: Device): string[] {
	const art = DEVICES[d].split('/'), side = art.length + 2;
	const cut = (x: number, y: number) => art[y - 1]?.[x - 1] === '#';
	const seed = [...d].reduce((k, ch) => Math.imul(k ^ ch.charCodeAt(0), 16777619), 2166136261);
	return Array.from({ length: side }, (_, y) => Array.from({ length: side }, (_, x) => {
		if (cut(x, y)) return 'c';
		if (cut(x, y - 1)) return 'l';
		if ((x === 0 && y === side - 1) || (y === 0 && x === side - 1)) return 's';
		if (x === 0 || y === 0) return 'l';
		if (x === side - 1 || y === side - 1) return 'd';
		return (Math.imul(seed ^ (x * 374761393 + y * 668265263), 1274126177) >>> 29) < 2 ? 'g' : 's';
	}).join(''));
}

/** The ways of choosing a script. */
export const SECTION_EMBLEMS = {
	official: tile('crown'), popular: tile('heart'), mine: tile('quill'), random: tile('die'),
	search: tile('magnifier'), editions: tile('book'), teensy: tile('house'), featured: tile('star')
};

/** A script's badge: its own device, or for one the book does not know (a custom script) one picked from its name. */
export function scriptEmblem(id: string): string[] {
	let of: Device | undefined = OF[id];
	if (!of) {
		const name = id.startsWith('custom:') && id.includes('|') ? id.slice(id.indexOf('|') + 1) : id;
		const h = [...name].reduce((k, ch) => Math.imul(k ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;
		const all = Object.keys(DEVICES) as Device[];
		of = all[h % all.length];
	}
	return tile(of);
}
