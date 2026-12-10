"""Resolve the actual visual-or-logical road containers consumed by worker routing."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
FIELDS=['0db62aad','0f9b2e0f','0db613dd','0db74e1e','0ee147fb']
def recover(root,catalog,out):
 source=json.loads(catalog.read_text());latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packs=[Package(latest),*[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]];cache={};evidence={};sources={}
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic native road inheritance')
  owner=next((p for p in packs if key in p.index),None)
  if owner is None:raise ValueError('Missing native road property container '+str(key))
  raw=owner.get(key);value=props(raw,metadata=True);parent=value.get('00b2cccb',{}).get('value');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else{}
  label=':'.join(f'{n:08x}'for n in key);sources[label]={'package':owner.path.name,'sha256':hashlib.sha256(raw).hexdigest()};cache[key]={**base,**value};return cache[key]
 definitions={}
 for resource in source['definitions']:
  logical=tuple(int(x,16)for x in resource.split(':'));visual=(logical[0],0x40e1c400,logical[2]);selected=visual if any(visual in p.index for p in packs)else logical;values=flat(selected);selected_values={}
  for field in FIELDS:
   if field not in values:continue
   row=values[field]
   if row['type']!=1 or row['flags']&0x30 or not isinstance(row['value'],int)or not 0<=row['value']<=255:raise ValueError('Unsupported native road Boolean representation')
   selected_values[field]=row
  identity=f'{logical[2]:08x}';definitions[identity]=selected_values;evidence[identity]={'container':':'.join(f'{n:08x}'for n in selected),'logicalFallback':selected==logical}
 result={'format':1,'namespace':'40e1c400','meaning':'Effective visual-or-logical properties selected by005f8d30, not proof of runtime ordinals.','fields':FIELDS,'definitions':definitions,'unresolved':{},'sourceCatalogSha256':hashlib.sha256(catalog.read_bytes()).hexdigest(),'bindings':evidence,'sources':sources}
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--catalog',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/road-definition-properties.json');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/worker-road-properties.json');a=p.parse_args();r=recover(a.game_root,a.catalog,a.out);print('Recovered',len(r['definitions']),'effective native worker road definitions;',sum(v['logicalFallback']for v in r['bindings'].values()),'logical fallbacks')
