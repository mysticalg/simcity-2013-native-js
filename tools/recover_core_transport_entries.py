"""Recover true generic core transport entries, including non-Vehicle prototypes."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from properties import props
FIELDS=['0a2f86e4','0a2f86e5','0a31a734','0addb13f']
SCENE_FIELDS=['0f1cd1f5','0d8c29c3','00f9efbb','0d897169','0c36d30d']
p=argparse.ArgumentParser();p.add_argument('--game-root',type=Path,required=True);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/core-transport-entries.json');a=p.parse_args();latest=max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packs=[Package(latest)]+[Package(a.game_root/'SimCityData'/name)for name in ['SimCityDataEP1.package','SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']];owners={};cache={};sources={}
for pack in packs:
 for key in pack.index:owners.setdefault(key,pack)
label=lambda key:':'.join(f'{n:08x}'for n in key)
def flat(key,seen=()):
 if key in cache:return cache[key]
 if key in seen:raise ValueError('Cyclic original core transport inheritance')
 pack=owners[key];raw=pack.get(key);values=props(raw,metadata=True);parent=values.get('00b2cccb',{}).get('value');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else{}
 sources[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest());cache[key]={**base,**values};return cache[key]
shape=json.loads((a.assets/'rules/car-shape-properties.json').read_text());entries={};resources=set()
for name,row in shape['entries'].items():
 key=tuple(int(part,16)for part in row['simulation'].split(':'));logical=flat(key);visual_key=(key[0],key[1]+0x10000,key[2]);visual=flat(visual_key)if visual_key in owners else None;values={k:r['value']for k,r in logical.items()};keys=values.get('07e0ad23',[]);capacities=values.get('07e0ad24',[]);amounts=values.get('08635e12')
 aligned=len(keys)==len(capacities)and(amounts is None or len(amounts)==len(keys));declarations=[]
 for i,key_ref in enumerate(keys):
  if len(key_ref)!=3:raise ValueError('Original resource declaration Key required')
  resources.add(key_ref[0])
  if aligned:declarations.append(dict(resource=key_ref[0],capacity=capacities[i],amount=None if amounts is None else amounts[i]))
 entries[name]=dict(identity=key[2],simulation=dict(resource=label(key),properties={field:logical.get(field)for field in FIELDS}),visual=None if visual is None else dict(resource=label(visual_key),properties={field:visual.get(field)for field in [*FIELDS,*SCENE_FIELDS]}),inventory=dict(layers=[dict(core=True,declarations=declarations)])if aligned else None,inventoryIssue=None if aligned else dict(reason='unaligned-original-property-columns',keys=keys,capacities=capacities,amounts=amounts))
out=dict(format=1,role='original-core-transport-entries',constructor='00624280',initializer='006239D0',fields=FIELDS,sceneInitializer='006807C0',sceneFields=SCENE_FIELDS,entries=entries,referencedIds=dict(resources=sorted(resources)),sources=sources,limitations=['These are original core definitions. A non-Vehicle default handler is never relabelled Vehicle or given a car appearance.','Browser registry ordinal translation is supplied by one shared owner and preserved across save/load.','Only consumed speed/default-handler/delivery/declaration/scene-appearance fields are decoded; optional scene-effect definitions remain with their source owner.'])
a.out.write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf-8');print('Recovered',len(entries),'generic core entries and',len(resources),'declared resource identities')
