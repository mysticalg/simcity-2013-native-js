"""Recover directly bound original transport meshes; unresolved appearance graphs remain explicit."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model
import textures

def recover(root,out):
 packs=[Package(root/'SimCityData'/name)for name in ['SimCity_App.package','SimCity_Graphics.package','SimCity_Game.package','SimCityDataEP1.package']]
 textures.packs=packs;out.mkdir(parents=True,exist_ok=True);textures.OUT=out/'textures';textures.OUT.mkdir(exist_ok=True);(out/'models').mkdir(exist_ok=True)
 cache={};sources={}
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Transport visual inheritance cycle')
  for pack in reversed(packs):
   if key in pack.index:
    raw=pack.get(key);v=props(raw);sources[':'.join(f'{n:08x}'for n in key)]={'package':pack.path.name,'sha256':hashlib.sha256(raw).hexdigest()};parent=v.get('00b2cccb');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {};cache[key]={**base,**v};return cache[key]
  return {}
 rows=[];unresolved=[];used={};missing=[]
 keys=sorted({k for p in packs for k in p.index if k[0]==0xb1b104 and k[1]==0x40e1c600})
 for key in keys:
  v=flat(key);ref=v.get('00f9efbb')
  if not ref:unresolved.append(':'.join(f'{n:08x}'for n in key));continue
  tid=ref[0]
  try:_,raw=textures.get(tid)
  except KeyError:
   missing.append({'visual':':'.join(f'{n:08x}'for n in key),'model':f'{tid:08x}'});continue
  meshes=model(raw)
  if not meshes:raise ValueError('Transport mesh has no geometry')
  for mesh in meshes:
   for slot,value in mesh['textures'].copy().items():
    identity=int(value,16)
    if identity not in used:
     try:used[identity]=textures.texture(identity)
     except KeyError:
      missing.append({'visual':':'.join(f'{n:08x}'for n in key),'texture':value,'slot':slot});used[identity]={'missing':value}
    mesh['textures'][slot]=used[identity]
  file=f'models/{tid:08x}.json';(out/file).write_text(json.dumps(meshes,separators=(',',':'))+'\n',encoding='utf-8')
  rows.append({'visual':':'.join(f'{n:08x}'for n in key),'model':file,'sourceModelSha256':hashlib.sha256(raw).hexdigest(),'vertices':sum(len(m['position'])//3 for m in meshes),'bounds':v.get('00f9efba')})
 result={'format':1,'models':rows,'sources':sources,'missingResources':missing,'unresolvedAppearanceGraphs':unresolved,'limitations':['Only direct mesh bindings are exported. Appearance-selected ordinary cars and pedestrians remain unresolved. No movement or gameplay integration is claimed.']}
 (out/'catalog.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();r=recover(a.game_root,a.output);print(json.dumps({'boundVisuals':len(r['models']),'unresolved':len(r['unresolvedAppearanceGraphs'])}))
