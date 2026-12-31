/**
 * voices.ts - the voice each of them has, whoever else is at the table: chosen by ear, so it must not shift from game to
 * game. A row is: who, pace, Piper's reader, then Kokoro's readers and how much of each, and what is done to it after
 * (voice/tone.ts): pitch (1 is the reader's own), grit (a rough throat), warm (velvet), zeal (every stop a shout).
 */
import type { Voice } from '../voice/worker.ts';

const ROWS = `
aguirre .894 23 em_alex .86 im_nicola .14
joan .992 18 ff_siwis .94 pf_dora .06 pitch 1.08
machiavelli .987 12 im_nicola .86 pm_alex .14
rasputin .884 104 im_nicola .75 pm_alex .25 pitch 1.03 warm .3
ladymacbeth .84 2 bf_lily .69 bf_isabella .31 pitch 0.95 warm .2
odysseus .941 19 em_alex .9 bm_lewis .1 pitch 0.96
socrates .98 60 im_nicola .86 bm_daniel .14
boudica 1.11 0 bf_emma .75 bf_alice .25 pitch 0.99
brutus .904 57 im_nicola .9 pm_alex .1
holmes 1.016 81 bm_george .69 bm_lewis .31
urbain .893 4 pm_alex .9 bm_fable .1 pitch 0.95 warm .6
sanjuro 1.097 64 jm_kumo .86 bm_daniel .14 pitch 0.97
andrei .924 76 em_alex .94 bm_lewis .06
plainview .884 75 am_michael .62 am_eric .38
armin .904 82 pm_alex .94 bm_daniel .06
janos 1.052 10 em_alex .86 bm_fable .14
alice 1.064 86 bf_isabella .69 bf_alice .31
horatio .914 9 bm_george .69 bm_lewis .31 pitch 1.05
peter 1.12 95 im_nicola .94 bm_daniel .06 pitch 1.03 zeal
ruminawi .894 69 em_alex .9 pm_alex .1 pitch .94
ripley .992 40 af_aoede .76 af_kore .24
jeanne .862 54 ff_siwis .86 if_sara .14
elisabet .935 14 ef_dora .86 bf_alice .14
clarice 1.028 59 af_jessica .76 af_sarah .24
laura .862 21 af_heart .62 af_bella .38
valerie 1.064 77 pf_dora .9 bf_lily .1 pitch 1.07
popelka 1.064 66 if_sara .86 bf_emma .14
coraline 1.039 38 af_nova .76 af_river .24 pitch 1.15
circe .941 15 ef_dora .86 bf_alice .14
elizabeth .904 74 bf_lily .69 bf_emma .31
samwise 1.028 4 bm_fable .62 bm_lewis .38 pitch 1.04
bateman .882 29 am_liam .8300000000000001 am_echo .17
angel .992 4 bm_daniel .76 bm_lewis .24
hanshiro .882 4 jm_kumo .94 bm_george .06
death .862 4 pm_alex .86 bm_fable .14
herzog .862 4 im_nicola .86 bm_george .14
vlad .862 4 em_alex .9 bm_lewis .1 pitch .93 warm .2
orlok .78 4 im_nicola .8 bm_lewis .2 pitch 0.96 grit .25 warm .4
mephisto .952 4 im_nicola .9 bm_fable .1
duke 1.064 47 am_adam .76 am_fenrir .24
antonius .925 4 em_alex .86 bm_george .14
onibaba .88 89 jf_tebukuro .69 jf_nezumi .31 pitch 0.85 grit .25
marketa .902 88 if_sara .94 bf_isabella .06
leto .914 4 bm_lewis .8300000000000001 bm_fable .17
faust .9 4 pm_santa .55 im_nicola .45 pitch 1.01 grit .25
alia .905 31 bf_alice .76 bf_emma .24
almalexia .84 58 bf_isabella .8 bf_lily .2 pitch .9
vivec .92 106 bm_george .76 bm_daniel .24 pitch 1.07
dagoth .82 4 bm_lewis .7 bm_fable .3 pitch 0.95 warm .8
indoril 1.016 25 bm_daniel .76 bm_george .24
gandalf .84 4 bm_lewis .62 bm_fable .38 pitch 0.95 grit .3
galadriel .913 85 bf_lily .62 bf_emma .38 pitch .96
jessica .975 90 bf_alice .69 bf_isabella .31 pitch 0.95
irulan .992 42 bf_emma .62 bf_isabella .38
edric .94 32 bm_george .76 bm_daniel .24 pitch 0.82 warm .4
curie 1.016 48 pf_dora .86 bf_lily .14
katia .96 107 ff_siwis .9 ef_dora .1 pitch .96
maurice .992 4 im_nicola .86 bm_fable .14
takeshi .98 4 jm_kumo 1
ryuichi .935 4 jm_kumo .9 bm_daniel .1
nadja .884 3 if_sara .9 bf_isabella .1
ida .946 1 pf_dora .86 bf_alice .14
jack .873 50 am_onyx .55 am_eric .45 pitch .94 grit .2
sailor 1.058 37 am_eric .8300000000000001 am_fenrir .17
lula 1.064 22 af_kore .69 af_river .31
bobbyperu .975 105 am_onyx .69 am_echo .31 pitch .95
bronson 1.071 4 bm_george .6 bm_lewis .4 pitch 0.93 grit .4
borat 1.016 4 em_alex .86 bm_daniel .14
ash 1.097 24 am_adam .75 am_onyx .25 pitch 1.04
austin 1.12 4 bm_lewis .69 bm_daniel .31 pitch 1.03 zeal
drevil .84 24 bm_fable .7 bm_george .3 warm .3
begbie 1.071 84 bm_george .69 bm_fable .31 pitch 0.97 grit .65
viago .992 4 pm_alex .9 bm_daniel .1 pitch 1.08
vladislav .904 4 im_nicola .9 bm_fable .1
deacon .894 4 em_alex .94 bm_lewis .06
petyr .76 4 im_nicola .7 pm_santa .3 pitch 0.92 grit .3
stu .98 71 bm_daniel .5 bm_george .5
beria .884 4 im_nicola .86 bm_lewis .14 pitch 1.2
malenkov .925 4 em_alex .9 bm_daniel .1
molotov 1.016 4 pm_alex .86 bm_fable .14
zhukov 1.14 4 bm_lewis .76 bm_daniel .24 pitch 1.02 zeal
omar 1.016 4 bm_fable .76 bm_george .24
barry 1.071 4 bm_daniel .8300000000000001 bm_lewis .17 pitch 0.93 grit .2
waj 1.028 4 bm_george .69 bm_lewis .31 pitch 1.03
faisal 1.09 4 bm_fable .8300000000000001 bm_daniel .17
cooper 1.077 24 am_michael .69 am_puck .31 pitch 1.03
audrey .941 33 af_sarah .69 af_bella .31
leland .905 24 am_echo .8300000000000001 am_eric .17
bob .84 24 am_onyx .6 am_adam .4 pitch 1.01 grit .7
gordon 1.11 24 am_onyx .62 am_eric .38 pitch 1.06 grit .15 zeal
giant .72 24 im_nicola .6 am_liam .4 pitch 1.03
bugs 1.06 24 am_adam .76 am_michael .24 pitch 1.3 zeal
daffy .925 24 am_echo .69 am_eric .31
wile .94 24 bm_fable .5 am_michael .5 pitch 1.05
yosemite 1.18 24 am_michael .62 am_puck .38 pitch 1.03 grit .5 zeal
malinche .952 11 ef_dora .86 ff_siwis .14 pitch .97
maddy 1.11 91 ff_siwis .86 if_sara .14
ruben .964 4 bm_lewis .69 bm_daniel .31 pitch 1.04
simon 1.004 0 bm_daniel .55 bm_fable .45 pitch 1.1
lucy .924 0 bf_alice .76 bf_emma .24`;
export type Own = Omit<Voice, 'land'> & { zeal?: boolean };
export const OWN: Map<string, Own> = new Map(ROWS.trim().split('\n').map((l) => {
	const [id, speed, reader, ...rest] = l.split(' '), v: Own = { mix: [], reader: Number(reader), speed: Number(speed) };
	for (let i = 0; i < rest.length; i += 2) { const k = rest[i], n = Number(rest[i + 1]); if (k === 'zeal') { v.zeal = true; i--; } else if (k === 'pitch' || k === 'grit' || k === 'warm') v[k] = n; else v.mix.push([k, n]); }
	return [id, v];
}));
