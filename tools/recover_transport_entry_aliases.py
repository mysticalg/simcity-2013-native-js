"""Recover original5FA350 transport multimap alias declarations, read-only."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from properties import props
p=argparse.ArgumentParser();p.add_argument('--game-root',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/transport-entry-aliases.json');a=p.parse_args()
latest=max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packs=[Package(latest)]+[Package(a.game_root/'SimCityData'/name)for name in ['SimCityDataEP1.package','SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']];owners={};cache={};sources={}
for pack in packs:
 for key in pack.index:owners.setdefault(key,pack)
label=lambda key:':'.join(f'{n:08x}'for n in key)
def flat(key,seen=()):
 if key in cache:return cache[key]
 if key in seen:raise ValueError('Cyclic source transport alias inheritance')
 pack=owners[key];raw=pack.get(key);values=props(raw,metadata=True);parent=values.get('00b2cccb',{}).get('value');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else{}
 sources[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest());cache[key]={**base,**values};return cache[key]
entries={}
for key in sorted(packs[0].index):
 if key[0]!=0xb1b104 or key[1]not in[0x40e0c600,0x48e0c600]:continue
 value=flat(key);entries[f'{key[1]:08x}:{key[2]:08x}']=dict(resource=label(key),identity=key[2],aliases=value.get('0e61772e'))
out=dict(format=1,role='original-transport-entry-aliases',producer='005FA2C5..005FA433',selector='005F5170',property='0e61772e',entries=entries,sources=sources,limitations=['Registry ordinals and module/entry registration order belong to the actual shared transport registry. Aliases are not a replacement for that owner.','Each entry registers its own identity then every declared alias; duplicate alias keys retain the original lower-bound insertion order.'])
a.out.write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf-8');print('Recovered',len(entries),'original transport alias declarations')
