"""Recover typed authored building paths and admission bindings, read-only."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
FIELDS=['0cc8fe7a','0d9a4e54','0d9aa2bb','0caa680d','0caa6832','0caa6841','0cb00ed8','0cffe03d','0cfec186','0d1a7636']
PATH_FIELDS=[f'{key:08x}'for key in range(0x0bd81a2d,0x0bd81a32)]+['09e6794c']
def recover(root,assets,out):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest)]+[Package(root/'SimCityData'/name)for name in ['SimCityDataEP1.package','SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package','SimCity_DLC0.package']]
 owners={};cache={};sources={};containers={}
 for pack in packs:
  for key in pack.index:owners.setdefault(key,pack)
 label=lambda key:':'.join(f'{n:08x}'for n in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic authored-path ancestry '+label(key))
  owner=owners.get(key)
  if owner is None:raise ValueError('Missing authored-path ancestry '+label(key))
  raw=owner.get(key);data=props(raw,metadata=True);parent=data.get('00b2cccb',{}).get('value')
  parent_key=(parent[1]or key[0],parent[2]or key[1],parent[0])if parent else None
  base=flat(parent_key,seen+(key,))if parent else {}
  containers[label(key)]=dict(parent=label(parent_key)if parent_key else None,properties={field:data[field]for field in FIELDS+PATH_FIELDS if field in data})
  sources[label(key)]=dict(package=owner.path.name,sha256=hashlib.sha256(raw).hexdigest());cache[key]={**base,**data};return cache[key]
 entries={};missing=[]
 for asset in json.loads((assets/'catalog.json').read_text(encoding='utf-8')):
  identity=int(asset['unitId'],16);unit_key=(0xb1b104,0x40e0c000,identity)
  try:
   unit=flat(unit_key);ref=unit.get('08e17ed7',{}).get('value');visual_key=(ref[1]or 0xb1b104,ref[2]or 0x40e1c000,ref[0])if ref else(0xb1b104,0x40e1c000,identity);visual=flat(visual_key)
   entries[asset['id']]=dict(unitResource=label(unit_key),visualResource=label(visual_key),unitProperties={key:unit.get(key)for key in FIELDS},visualProperties={key:visual.get(key)for key in FIELDS})
  except ValueError as error:missing.append(dict(asset=asset['id'],reason=str(error)))
 path_definitions={};seen_connections=set()
 for entry in entries.values():
  for ref in (entry['visualProperties']['0cc8fe7a']or{}).get('value',[]):
   key=(ref[1]or 0xb1b104,ref[2]or 0x40e0c400,ref[0]);identity=f'{ref[0]:08x}'
   if identity in seen_connections:
    if identity in path_definitions and path_definitions[identity]['resource']!=label(key):raise ValueError('Ambiguous authored connection namespace '+identity)
    continue
   seen_connections.add(identity)
   try:
    values=flat(key);path_definitions[identity]=dict(resource=label(key),properties={field:values.get(field)for field in PATH_FIELDS})
   except ValueError as error:missing.append(dict(connection=identity,reason=str(error)))
 result=dict(format=1,packages=[pack.path.name for pack in packs],fields=FIELDS,pathFields=PATH_FIELDS,loader='0082ac50',attachment='00840a20',assets=entries,pathDefinitions=path_definitions,containers=containers,sources=sources,missing=missing,limitations=['Typed effective declarations retain their original simulation/visual resource boundaries; they are not blindly merged. Raw per-resource containers preserve owner-aware parallel-array lookup.','The native path loader also resolves registered connection types and creation/side keys. Array presence alone is not proof of a usable runtime entrance.','Connection definitions retain the original per-handler lane tables. Their enumeration order is not a claimed native registry order. A missing declaration is reported for the listed packages, not asserted absent from every possible module or damaged installation.','This catalogue does not create units, workers, destinations, scene graphs, regional journeys or walking Sims.','Extraction covers the current bundled browser catalogue, not every unit installed in the original game.'])
 text=json.dumps({**result,**{key:{}for key in ['assets','containers','sources']}},indent=2)
 for key in ['assets','containers','sources']:text=text.replace('"'+key+'": {}','"'+key+'": {\n'+',\n'.join('    '+json.dumps(name)+': '+json.dumps(row,separators=(',',':'))for name,row in result[key].items())+'\n  }')
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(text+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/unit-paths.json');a=p.parse_args();r=recover(a.game_root,a.assets,a.out);print('Recovered',len(r['assets']),'authored unit-path declarations;',len(r['missing']),'content gaps')
