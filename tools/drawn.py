# Turns the art editor's drawings, saved as one JSON object a line, into src/town/drawn.ts: python3 tools/drawn.py drawings.txt
import json,pathlib,sys
F=['cloak','hood','habit','tunic','halved','robe','studded','plates','surcoat','pawn','bishop']
got={};others=[]
for l in open(sys.argv[1]):
    try: d=json.loads(l)
    except: continue
    x=d.get('data',{})
    if x.get('kind'):
        k=x['ref'].replace('grim-player-','') if x['kind']=='players' else None
        n=sum(c!='.' for f in x['frames'] for r in f for c in r)
        print(d['id'],d['version'],d['updatedAt'][5:19],x['name'],x['kind'],x['ref'],'frames',len(x['frames']),'cells',n,sorted({c for f in x['frames'] for r in f for c in r}),x['pal'][:7]==['#c8503c','#88362a','#17110c','#e4dac2','#b3a68b','#ffc94d','#dc8a76'])
        if k in F and n: assert k not in got,k; got[k]=x['frames'][:3]
assert set(got)==set(F),set(F)-set(got)
import re
two=lambda f: len(re.findall('[^.]+',f[21]))==2
for k,f in got.items():
    if two(f[1]) and not two(f[2]) and k not in('pawn','bishop'): f[1],f[2]=f[2],f[1]; print('swapped side and back:',k)
o="""/**
 * drawn.ts - the people of the village, drawn by hand in the art editor: 24 blocks each way, from the front, the side
 * (facing right) and the back. `0` is the player's own colour, `1` its shade, `6` a softer one, `2` what is behind
 * them (eyes, gaps). blocky.ts puts them on the map, moves their feet and gives them hats.
 */
import type { Form } from './forms.ts';

const S = (t: string) => t.trim().split(/\\s+/);
/** [front, side, back], each a row a line from the top. */
export const DRAWN: Record<Exclude<Form, 'letters' | 'glyph'>, string[][]> = {
"""
o+=',\n'.join(f"\t{k}: [S(`\n"+'\n`), S(`\n'.join('\n'.join(f) for f in got[k])+"\n`)]" for k in F)+'\n};\n'
open(pathlib.Path(__file__).resolve().parent.parent/'src/town/drawn.ts','w').write(o)
