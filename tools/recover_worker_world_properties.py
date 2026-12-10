"""Recover bounded actual vehicle world configuration and registered sink inputs."""
import argparse, hashlib, json
from pathlib import Path
from dbpf import Package
from properties import props

SINK_FIELDS=['0f111376','0f8f42d1','0f8f86c5','0d96aec4','0e38c23f','0e576bb5','0f692473','10808687','0c907ce5','0d63733e','0c904c0b','0fb57fcb','0c7cb094','0d64c2a7','0a45647a']
GLOBAL_FIELDS=['0a45647a','0a45647b','0a45647e','0a45647f','0a456480','0a456481','0f068668','0f068704','0f068708','0c621067','0f1009f1','0f10fcfc','0f10fd02','0f1102a6','0e39e666','0e39e66c','0e39e671','0e3a0910']
UNIT_FIELDS=['0c907ce5','0c91dba7','0d63733e','0c904c0b','0db74e1e','0ccb7fc8','0db7fb17','0fecf190','0afe2feb','00f9efba','0fb2db9a','00fba611']
def recover(game,assets,out):
 latest=max((game/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 paths=[latest]+[game/'SimCityData'/name for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCityDataEP1.package','SimCity_App.package']]
 packages=[Package(p)for p in paths if p.exists()];owners={};cache={};sources={};missing={}
 for pack in packages:
  for key in pack.index:owners.setdefault(key,pack)
 def label(key):return ':'.join(f'{word:08x}'for word in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic vehicle property inheritance '+label(key))
  pack=owners.get(key)
  if pack is None:raise KeyError(label(key))
  raw=pack.get(key);declared=props(raw,metadata=True);parent=declared.get('00b2cccb',{}).get('value')
  base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else{}
  cache[key]={**base,**declared};sources[label(key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest());return cache[key]
 def record(key,fields):
  try:value=flat(key)
  except KeyError as error:missing[label(key)]=str(error);return None
  return dict(resource=label(key),properties={field:value.get(field)for field in fields})
 bindings=json.loads((assets/'rules/unit-sink-bindings.json').read_text());citizens=json.loads((assets/'traffic/citizen-unit-properties.json').read_text())
 sinks={identity:{side:record((0xb1b104,group,int(identity,16)),SINK_FIELDS)for side,group in [('logical',0x40e0c500),('visual',0x40e1c500)]}for identity in bindings['sinks']}
 units={name:{side:record(tuple(int(part,16)for part in unit[side]['resource'].split(':')),UNIT_FIELDS)for side in ['unitResource','visualResource']}for name,unit in citizens['units'].items()}
 for name,unit in bindings['assets'].items():
  if name not in units:units[name]={side:record((0xb1b104,group,int(unit['unit'],16)),UNIT_FIELDS)for side,group in [('unitResource',0x40e0c000),('visualResource',0x40e1c000)]}
 views={}
 for filename in ['residential-create.json','residential-construction.json']:
  for key in json.loads((assets/'rules'/filename).read_text()).get('graphicsPropertySets',{}):
   group,instance=(int(part,16)for part in key.split(':'));resource=(0xb1b104,group,instance)
   views.setdefault(label(resource),record(resource,UNIT_FIELDS))
 result=dict(format=1,role='original-worker-world-properties',globalFields=GLOBAL_FIELDS,sinkFields=SINK_FIELDS,unitFields=UNIT_FIELDS,
  globalConfiguration=record((0xb1b104,0x40800200,0x622b9cd7),GLOBAL_FIELDS),sinks=sinks,units=units,unitViews=views,sources=sources,missing=missing,
  limitations=['Only explicitly listed scalar fields are covered; unknown queries are not known absence.','Logical and visual definitions remain separate. Missing visual resources do not establish registry fallback policy.','Live scene spawn-point children, path cache, transaction and route ownership remain runtime state.'])
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/worker-world-properties.json');a=p.parse_args();r=recover(a.game_root,a.assets,a.out);print(json.dumps(dict(sinks=len(r['sinks']),units=len(r['units']),missing=len(r['missing']))))
