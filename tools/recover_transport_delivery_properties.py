"""Recover the native inventory-delivery Boolean for original transport containers."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
FIELD='0addb13f'
def recover(root,assets,out):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest)]+[Package(root/'SimCityData'/name)for name in['SimCityDataEP1.package','SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package','SimCity_DLC0.package']]
 owners={};cache={};sources={};containers={}
 for pack in packs:
  for key in pack.index:owners.setdefault(key,pack)
 label=lambda key:':'.join(f'{n:08x}'for n in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Transport property inheritance cycle')
  owner=owners.get(key)
  if owner is None:raise ValueError('Missing transport property container '+label(key))
  raw=owner.get(key);values=props(raw,metadata=True);parent=values.get('00b2cccb',{}).get('value');parent_key=(parent[1]or key[0],parent[2]or key[1],parent[0])if parent else None
  inherited=flat(parent_key,seen+(key,))if parent_key else dict(property=None,declaring=None)
  cache[key]=dict(property=values.get(FIELD,inherited['property']),declaring=label(key)if FIELD in values else inherited['declaring'])
  sources[label(key)]=dict(package=owner.path.name,sha256=hashlib.sha256(raw).hexdigest());containers[label(key)]=dict(parent=label(parent_key)if parent_key else None,property=values.get(FIELD));return cache[key]
 shapes=json.loads((assets/'rules/car-shape-properties.json').read_text());entries={}
 for name,entry in shapes['entries'].items():
  entries[name]={}
  for side in['simulation','visual']:
   if entry[side]is None:entries[name][side]=None;continue
   key=tuple(int(v,16)for v in entry[side].split(':'));entries[name][side]=dict(resource=label(key),**flat(key))
 result=dict(format=1,field=FIELD,producer=dict(blockStart='00623a1d',blockEndExclusive='00623a9a',destinationOffset='b0',type=1,default=0),entries=entries,containers=containers,sources=sources,limitations=['Simulation and visual containers retain their own typed property and inheritance provenance; runtime primary/fallback ownership is not inferred from property presence.','Native construction selects a typed primary Boolean, then a typed fallback Boolean, then zero. Absence here is established only for this selected field, not an arbitrary property lookup.','This catalogue supplies no actor scheduling, selected destination, road journey, arrival timing or transport appearance.'])
 text=json.dumps({**result,'entries':{},'containers':{},'sources':{}},indent=2)
 for name in['entries','containers','sources']:text=text.replace('"'+name+'": {}','"'+name+'": {\n'+',\n'.join('    '+json.dumps(key)+': '+json.dumps(value,separators=(',',':'))for key,value in result[name].items())+'\n  }')
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(text+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/transport-delivery-properties.json');a=p.parse_args();r=recover(a.game_root,a.assets,a.out);print('Recovered',len(r['entries']),'original transport delivery pairs');print(json.dumps(r['entries'].get('40e0c600:66b91bdf')))
