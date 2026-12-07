"""Recover typed transport shape inputs and original bounds without changing the game."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
FIELDS=['0c52409e','0c74595f','0c52409f','0c745960','5e5c7dc5','0b080c67','0e324657']
def recover(root,out):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest)]+[Package(root/'SimCityData'/name)for name in ['SimCityDataEP1.package','SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]
 owners={};cache={};sources={};missing=[]
 for pack in packs:
  for key in pack.index:owners.setdefault(key,pack)
 label=lambda key:':'.join(f'{n:08x}'for n in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic transport shape ancestry '+label(key))
  pack=owners.get(key)
  if pack is None:raise ValueError('Missing transport shape ancestry '+label(key))
  raw=pack.get(key);values=props(raw,metadata=True);sources[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest())
  parent=values.get('00b2cccb',{}).get('value');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {}
  cache[key]={**base,**values};return cache[key]
 master=(0xb1b104,0x40800200,0x622b9cd7);global_values=flat(master)
 global_fields=FIELDS[:4]+['0e324657','0c621067','0a45647a','0a45647b']
 entries={}
 for key in sorted(packs[0].index):
  if key[0]!=0xb1b104 or key[1]not in [0x40e0c600,0x48e0c600]:continue
  try:values=flat(key)
  except ValueError as error:missing.append(dict(entry=label(key),reason=str(error)));continue
  visual_key=(key[0],key[1]+0x10000,key[2]);visual={}
  if visual_key in owners:
   try:visual=flat(visual_key)
   except ValueError as error:missing.append(dict(entry=label(key),reason=str(error)))
  else:missing.append(dict(entry=label(key),reason='No matching installed transport visual property resource'))
  entries[f'{key[1]:08x}:{key[2]:08x}']=dict(simulation=label(key),visual=label(visual_key)if visual else None,properties={field:values.get(field)for field in FIELDS},visualProperties={'00f9efba':visual.get('00f9efba')},handler=values.get('0a31a734'),maxSpeed=values.get('0a2f86e4'),speedVariance=values.get('0a2f86e5'))
 if '40e0c600:66b91bdf'not in entries:raise ValueError('Installed generic car definition missing')
 result=dict(format=1,producer='00841516..00841925',globalPropertiesSource=label(master),globalProperties={field:global_values.get(field)for field in global_fields},entries=entries,sources=sources,missing=missing,limitations=['Typed simulation/visual inputs preserve inherited resource ownership and original storage/type information. Registry entry order is not inferred from sorted asset identities.','The shape builder is a bounded section of 008412e0; complete handler/world startup, scene matrices, LOD/paint instance selection, city journeys and walking animation are separate integration.','Transport entries are from the current main EcoGame package. Additional module registry order and admission are not inferred.'])
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/car-shape-properties.json');a=p.parse_args();r=recover(a.game_root,a.out);print('Recovered',len(r['entries']),'transport shape inputs;',len(r['missing']),'explicit content gaps')
