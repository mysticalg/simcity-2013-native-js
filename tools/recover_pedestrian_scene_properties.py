"""Recover the three actual Sim appearance transform/property owners."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from properties import props
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/pedestrians/scene-properties.json');a=p.parse_args()
latest=max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packs=[Package(latest)]+[Package(a.game_root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package','SimCityDataEP1.package','SimCity_DLC0.package']];owners={};cache={};sources={};fields=['00fba610','00fba611','00fba613']
for pack in packs:
 for key in pack.index:owners.setdefault(key,pack)
label=lambda key:':'.join(f'{n:08x}'for n in key)
def flat(key,seen=()):
 if key in cache:return cache[key]
 if key in seen:raise ValueError('Cyclic original pedestrian appearance inheritance')
 pack=owners[key];raw=pack.get(key);value=props(raw,metadata=True);parent=value.get('00b2cccb',{}).get('value');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else{};cache[key]={**base,**value};sources[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest());return cache[key]
catalog=json.loads((a.assets/'pedestrians/catalog.json').read_text());appearances={}
for identity,row in catalog['appearances'].items():
 key=tuple(int(n,16)for n in row['source'].split(':'));values=flat(key)
 #Exact original scene family must remain the already-recovered Sim class.
 if values['0c36d30d']['value'][0]!=0x22706efa:raise ValueError('Unexpected original Sim appearance class')
 appearances[identity]=dict(resource=label(key),properties={field:values.get(field)for field in fields})
result=dict(format=1,role='original-pedestrian-scene-properties',initializer='00780e00',fields=fields,appearances=appearances,sources=sources,scope='Only actual inherited transform properties consumed by780E00 are recovered. Null means proven absence in the installed three worker Sim appearances; other appearance properties/frames are not inferred.')
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8');print('Recovered',len(appearances),'original Sim appearance transform owners')
