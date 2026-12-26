/**
 * sprites.ts - a mock-up, not in the app: the town's things as small pictures, 12 by 12 to a square, in colours a
 * medieval house or a painter's box had. One letter is one colour (PIGMENT); a dot is what lies beneath.
 */
export const N = 12;
export const PIGMENT: Record<string, string> = {
	k: '#17110c',
	a: '#4a311d', b: '#6f4b2b', c: '#94693d', d: '#b98d57', // oak
	1: '#26272b', 2: '#4b4e55', 3: '#7d818a', // iron
	4: '#4b4640', 5: '#746d62', 6: '#9c9484', 7: '#c2b9a6', // stone
	8: '#a3947a', 9: '#cbbd9d', 0: '#e2d6ba', // limewash
	p: '#5f3322', q: '#8f5236', r: '#b87650', // clay
	F: '#b93a1a', G: '#e9832a', H: '#ffcf55', I: '#fff1b5', // fire
	s: '#836629', t: '#b08c44', u: '#d6b767', // straw
	v: '#b3a68b', w: '#e4dac2', // linen
	x: '#64201c', y: '#93322a', z: '#b74f3f', // madder
	B: '#273a55', C: '#3b597f', D: '#5f80a6', // woad
	J: '#1b2d17', K: '#2c4620', L: '#43632d', M: '#61823b', // leaf
	P: '#5b3a5e', Q: '#8a5f8c' // orchil
};
const S = (t: string) => t.trim().split(/\s+/);
export const THINGS: Record<string, string[][]> = {
	// A plank bed: linen bolster, straw tick, a wool blanket dyed in madder or in woad.
	bed: [S(`
.aaaaaaaaaa.
.accccccccc.
.awwwwwwwwa.
.awwwwwwvwa.
.avvvvvvvva.
.azzzzzzzza.
.ayyyyyyyya.
.ayyyyyyyya.
.ayyyyyyyya.
.axxxxxxxxa.
.acccccccca.
.aa......aa.`), S(`
.aaaaaaaaaa.
.accccccccc.
.awwwwwwwwa.
.awwwwwwvwa.
.avvvvvvvva.
.aDDDDDDDDa.
.aCCCCCCCCa.
.aCCCCCCCCa.
.aCCCCCCCCa.
.aBBBBBBBBa.
.acccccccca.
.aa......aa.`)],
	// A hutch chest bound with iron.
	chest: [S(`
............
............
.dddddddddd.
.dc2cccc2cd.
.cc2cccc2cc.
.aa1aaaa1aa.
.bb2b33b2bb.
.bb2b22b2bb.
.bb2bbbb2bb.
.aa1aaaa1aa.
.a........a.
............`)],
	// Boards on two trestles, a loaf and a cup.
	table: [S(`
............
dddddddddddd
dccuutcccccd
dcuuutccc7cd
dcttttccc6cd
dccccccccccd
bbbbbbbbbbbb
aaaaaaaaaaaa
.cb......cb.
.b.b....b.b.
b...b..b...b
............`), S(`
............
dddddddddddd
dccccccc66cd
dcrrcccc65cd
dcqrccuutccd
dccccccccccd
bbbbbbbbbbbb
aaaaaaaaaaaa
.cb......cb.
.b.b....b.b.
b...b..b...b
............`)],
	// Three legs stand steady on an earth floor.
	chair: [S(`
............
............
............
...dddddd...
..dccccccd..
..cccccccc..
...aaaaaa...
...b.bb.b...
...b.bb.b...
..b..b...b..
............
............`)],
	// Oak staves, hoops of split hazel.
	barrel: [S(`
............
...cccccc...
..cddddddc..
..bccccccb..
..uuuuuuuu..
.bcbccbccbb.
.bcbccbccbb.
.bcbccbccbb.
..tttttttt..
..bbcbbcbb..
...aaaaaa...
............`)],
	// A pine brand, its head wound in pitched rag, in an iron ring on a post.
	torch: [S(`
.....H......
....HIH.....
...GHIHG....
...GHHHG....
...FGHGF....
....FGF.....
....aba.....
....232.....
.....c......
.....b......
.....b......
....aba.....`), S(`
......H.....
....HHI.....
....HIHG....
...GHHHG....
...FGHGF....
....FGF.....
....aba.....
....232.....
.....c......
.....b......
.....b......
....aba.....`)],
	// A tallow candle on an iron pricket.
	candle: [S(`
............
.....H......
....HIH.....
.....G......
....www.....
....wwv.....
....wwv.....
....wwv.....
.....2......
.....2......
...22222....
............`), S(`
............
......H.....
....HIH.....
.....G......
....www.....
....wwv.....
....wwv.....
....wwv.....
.....2......
.....2......
...22222....
............`)],
	// A hearth: logs on a bed of fieldstone.
	brazier: [S(`
............
.....H......
....HIH.H...
..H.HIHHH...
..HGHIIHG...
..GGHHHGGH..
.6FGGHGGFF6.
.6bcFFFcbb6.
.65bbccb565.
.5665665665.
.4554554554.
............`), S(`
............
......H.....
...H.HIH....
...HHHIH.H..
...GHIIHGH..
..HGGHHHGG..
.6FFGGHGGF6.
.6bcFFFcbb6.
.65bbccb565.
.5665665665.
.4554554554.
............`)],
	// A bread oven: a clay dome on a stone foot, embers in its mouth.
	oven: [S(`
...rrrrrr...
..rrrrrrrq..
.rrrqqqqrqq.
.rrqkkkkqqq.
rrqkkFFkkqqq
rrqkFGHFkqqq
rqqkGHHGkqqp
777777777777
656665666566
444444444444
566656665666
444444444444`)],
	// A tile stove: a clay body set with the mouths of round tiles, on a stone foot, fed at the front.
	stove: [S(`
...qqqqqq...
..rrrrrrrq..
..rprrprrq..
.rrrrrrrrrq.
.rpprpprppq.
.rpprpprppq.
.rrrrrrrrrq.
.rrqkkkkqrq.
.rrkFGGFkrq.
.rqkGHHGkqp.
766777767766
544554455445`)],
	// The well: a ring of dressed stone, a windlass, water a long way down.
	well: [S(`
..a......a..
..bddddddb..
..b..vv..b..
..b.7v77.b..
.76677776667
.6kkkvkkkk6.
.6kBCvCBkk6.
.66kBBBBk66.
.7666666667.
.5656656565.
.4545545454.
..44444444..`)],
	'hay bale': [S(`
............
....t..t....
...tuttut...
..tutuutut..
..uttuutuu..
..tuuttuut..
...xxxxxx...
..tuttuttu..
.tuutuututt.
.stutuutsts.
..ssssssss..
............`)],
	// A press of books, bound in boards and hide.
	bookshelf: [S(`
aaaaaaaaaaaa
abbbbbbbbbba
ayzCwPyCtyza
ayzCwPyCtyza
ayyBvPxBtxya
addddddddddd
aCtyzwCDyPta
aCtyzwCDyPta
aBsxyvBCxPsa
addddddddddd
abbbbbbbbbba
a..........a`)],
	altar: [S(`
.....H......
.H..HHH..H..
.w...H...w..
.w...H...w..
wwwwwwwwwwww
wvwwwwwwwwvw
wwzwwzzwwzww
7v7v7vv7v7v7
766666666667
756666666657
755555555557
444444444444`)],
	pew: [S(`
............
............
cccccccccccc
dddddddddddd
bbbbbbbbbbbb
aaaaaaaaaaaa
.b........b.
cccccccccccc
bbbbbbbbbbbb
.a........a.
............
............`)],
	reeds: [S(`
..b.....t...
..b..t..t...
..t..b..M...
.Mt..b..M.M.
.M...M.LM.M.
.ML..M.L..M.
..L.LM.L.LM.
..L.L..L.L..
..KLL..LKL..
...KL..LK...
...K....K...
............`)]
};
/** Small flowers of a meadow: two or three heads, by colour. */
export const FLOWER = [['w', 'u'], ['z', 'y'], ['D', 'C'], ['u', 't'], ['Q', 'P']];

/** Someone in a cloak, as the town has them now: `*` the dye, `+` its shade. */
export const PERSON = S(`
....****....
...******...
...*kkkk*...
...*krrk*...
...**kk**...
..********..
.***+**+***.
.***+**+***.
.***+**+***.
.***+**+***.
..**+**+**..
...kk..kk...`);

/** Doors: in a wall that runs across (shut, open), and in one that runs down the map (shut, open). */
export const DOOR = {
	shut: S(`
aaaaaaaaaaaa
abbbbbbbbbba
accbccbccbca
a222222cbbca
accbccbccbca
accbccbcc3ca
accbccbcc2ca
accbccbccbca
a222222cbbca
accbccbccbca
aaaaaaaaaaaa
555555555555`),
	open: S(`
aaaaaaaaaaaa
abbbbbbbbbba
accbkkkkkkka
a22bkkkkkkka
accbkkkkkkka
accbkkkkkkka
accbkkkkkkka
accbkkkkkkka
a22baaaaaaaa
accbaaaaaaaa
accbaaaaaaaa
667777777766`),
	sideShut: S(`
abbbbbbbbbba
....accb....
....accb....
....2222....
....accb....
....accb....
....acc3....
....acc2....
....accb....
....2222....
....accb....
abbbbbbbbbba`),
	sideOpen: S(`
abbbbbbbbbba
acc2cccc2cc3
bbb2bbbb2bb2
444444444444
555555555555
565555555565
555555555555
555555655555
555555555555
565555555555
666666666666
abbbbbbbbbba`)
};
/** A pale fence: riven oak, two rails. */
export const PALE = S(`
............
.d...d...d..
.c...c...c..
.cb..cb..cb.
aabaaabaaaba
.cb..cb..cb.
.cb..cb..cb.
bbbbbbbbbbbb
.cb..cb..cb.
.cb..cb..cb.
.ab..ab..ab.
............`);
