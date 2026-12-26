/** people.ts - a mock-up, not in the app: fuller townsfolk, a square wide and a square and a half tall (12 by 18), about 1400-1450. */
import { PIGMENT } from './sprites.ts';
Object.assign(PIGMENT, { S: '#dcab80', T: '#a8714b' }); // skin, and its shade
const S = (t: string) => t.trim().split(/\s+/);
export interface Person { name: string; note: string; art: string[]; /** Rows from here down are legs; a gown to the ground sways instead. */ legs: number | null }
export const PEOPLE: Record<string, Person> = {
	farmer: { name: 'Farmer', note: 'Straw hat, a belted green tunic, brown hose.', legs: 15, art: S(`
....uuuu....
...uuuuut...
.uuttttttuu.
..taSSSSat..
...SkSSkS...
...SSSSST...
....TSST....
...MMwwML...
..MMMMMMLL..
..MLMMMLLL..
..MLMMMLLL..
..SLbbbbLS..
...MMMMLL...
...MMLMLL...
...MMLLLL...
...bb..ba...
...bb..ba...
...kk..kk...`) },
	washer: { name: 'Washerwoman', note: 'Linen kerchief, woad-blue kirtle with the sleeves pushed up, an apron.', legs: 17, art: S(`
............
...wwwwww...
..wwwwwwwv..
..wwSSSSwv..
..wSkSSkSv..
..vSSSSSSv..
...vTSSTv...
...CCwwCB...
..CCCwwCBB..
..CCCCCCBB..
..SSwwwwSS..
..SSwwwwSS..
...CwwwvB...
..CCwwwvBB..
..CCwwwvBB..
..CCwwwvBB..
.CCCwvwvBBB.
...kk..kk...`) },
	merchant: { name: 'Merchant', note: 'A chaperon with its tail hanging, a long furred gown, a purse at the belt.', legs: 17, art: S(`
...zzzzz....
..zzyyyyzz..
..yyyyyyyyx.
..ySSSSSSyx.
...SkSSkS.x.
...SSSSSS.x.
...bTSSTb.x.
..PbbbbbbP..
.PPPvPPvPPP.
.PPPPvvPPPP.
.PPQPPPPQPP.
.PSPaaaaPSP.
..PPPPHtPP..
..PPQPttPP..
..PPQPPQPP..
..PPQPPQPP..
..vvvvvvvv..
...kk..kk...`) },
	friar: { name: 'Friar', note: 'Shaved crown, brown habit, a rope for a belt, bare feet in sandals.', legs: 17, art: S(`
............
....SSSS....
...aSSSSa...
...aaaaaa...
...SkSSkS...
...SSSSST...
...bTSSTb...
..bbbTTbbb..
..cbbaabbb..
.cbbbbbbbba.
.cbabbbbaba.
.cSabbbbaSa.
..uuuuuuuu..
..cbbubbbb..
..cbbubabb..
..cbbubabb..
..cbbabbba..
...ST..ST...`) },
	guard: { name: 'Watchman', note: 'Kettle hat, a quilted linen jack, red hose, a bill on a pole.', legs: 15, art: S(`
..........6.
...3333...66
..377332..66
.3333332226.
...SkSSkS.b.
...SSSSST.b.
....TSST..b.
...wwwwwv.b.
..wvwvwvwvb.
..wvwvwvwvb.
..wvwvwvwSS.
..Swvwvwv.b.
...aa2aaa.b.
...wvwvwv.b.
...wvwvwv.b.
...yy..yx.b.
...yy..yx.b.
...kk..kk.b.`) },
	knight: { name: 'Knight', note: 'Closed helm and plate, a surcoat in two blues over it.', legs: 15, art: S(`
............
....7773....
...777733...
...773332...
...7kkkk2...
...377332...
....3332....
..733BB332..
.773DDCC332.
.37DDDCCC32.
.37DDHHCC32.
.32DDHHCC22.
.33aaaaaa22.
...DDDCCC...
...DDDCCC...
...73..32...
...73..32...
...22..22...`) },
	smith: { name: 'Smith', note: 'Linen coif, a leather apron, bare forearms, a hammer.', legs: 15, art: S(`
............
...wwwwww...
..wwwwwwwv..
..wSSSSSSv..
...SkSSkS...
...bSSSSb...
...bbbbbb...
..xxabbaxx..
.yyxaccaxyx.
.yyxccccxyx.
.SSaccccaSS.
.ST.cccc.ST.
..T.cccb.33.
....cccb.c..
...acccba...
...aa..aa...
...aa..aa...
...kk..kk...`) },
	lady: { name: 'Lady', note: 'Horned headdress and veil, a high-belted green gown edged with gold.', legs: null, art: S(`
..w......w..
..ww....ww..
..wHwwwwHw..
..wwSSSSwv..
..wSkSSkSv..
..w.SSSS.v..
..w.TSST.v..
..vMuSSuLv..
..MMMuuLLL..
..MMMMLLLL..
..wMHHHHLw..
.MMSMMLLSLL.
.MMMMMMLLLL.
.M.MMLMLL.L.
..MMMLMLLL..
..MMLMMLLL..
.MMMLMMLLLL.
.uuuuuuuuuu.`) },
	pilgrim: { name: 'Pilgrim', note: 'Broad felt hat with a shell badge, grey cloak, white beard, a staff.', legs: 15, art: S(`
............
....bbbb....
...bbwwba...
.bbbbbbbaaa.
...SkSSkS.c.
...vSSSSv.c.
...vvvvvv.c.
..55vvvv44c.
.555vv4444c.
..5565544Sc.
..5565544.c.
..5565544.c.
..5565544.c.
..5565544.c.
..5565544.c.
...bb..ba.c.
...bb..ba.c.
...kk..kk.c.`) },
	fool: { name: 'Fool', note: 'An eared hood with bells, and motley in madder and weld, halved and turned about.', legs: 15, art: S(`
.H........H.
.zz......uu.
..zzz..uuu..
...zzzuuu...
...zSSSSu...
...zkSSku...
...zSSSSu...
....zTTu....
..uuuuzzzz..
.uuuuuzzzzz.
.uuHuuzzHzz.
.SuuuuzzzzS.
...uaaaaz...
...zzzuuu...
..Hzz..uuH..
...zz..uu...
...zz..uu...
...zz..uu...`) },
	teller: { name: 'Storyteller', note: 'A deep hood with nothing in it but two lights, and a lantern.', legs: null, art: S(`
....BBBB....
...BBBBBB...
..BBkkkkBB..
..BkkkkkkB..
..BkHkkHkB..
..BkkkkkkB..
..BBBkkBBB..
.CBBBBBBBBB.
.CBkBBBkBBB.
.CBkBBBkBBB.
.CBkBBBkSS..
.CBkBBBk.2..
.CBkBBB2222.
.CBkBBBHIH2.
.CBkBBBHHG2.
.CBkBBB2222.
.CBkBBBBkBB.
..BBBBBBBB..`) }
};
/** Standing, one foot up, standing, the other foot up. */
export function walk(p: Person): string[][] {
	const step = (left: boolean) => p.art.map((row, y) => {
		if (p.legs === null) return y < 16 ? row : left ? row.slice(1) + '.' : '.' + row.slice(0, 11);
		if (y < p.legs) return row;
		const below = p.art[y + 1] ?? '............', from = left ? 0 : 6, to = left ? 6 : 10;
		return row.slice(0, from) + below.slice(from, to) + row.slice(to);
	});
	return [p.art, step(true), p.art, step(false)];
}
