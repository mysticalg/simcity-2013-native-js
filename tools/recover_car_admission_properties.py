"""Recover typed car preparation/admission inputs from original packages, read-only."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
UNIT_FIELDS=['0c907ce5','0c91dba7','0d63733e','0c904c0b']
SINK_FIELDS=['0f111376','0f8f42d1','0f8f86c5','0d96aec4','0e38c23f','0e576bb5','0f692473','10808687','0c907ce5','0d63733e','0c904c0b']
ENTRY_FIELDS=['0ff671dc','0ffcc3cd','0ffcc3fd']
def recover(root,assets,out):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest)]+[Package(root/'SimCityData'/name)for name in ['SimCityDataEP1.package','SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package','SimCity_DLC0.package']]
 owners={};cache={};sources={};containers={};missing=[];fields=UNIT_FIELDS+SINK_FIELDS+ENTRY_FIELDS+['08e17ed7']
 for pack in packs:
  for key in pack.index:owners.setdefault(key,pack)
 label=lambda key:':'.join(f'{n:08x}'for n in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic car admission ancestry '+label(key))
  owner=owners.get(key)
  if owner is None:raise ValueError('Missing car admission ancestry '+label(key))
  raw=owner.get(key);values=props(raw,metadata=True);parent=values.get('00b2cccb',{}).get('value');parent_key=(parent[1]or key[0],parent[2]or key[1],parent[0])if parent else None
  base=flat(parent_key,seen+(key,))if parent_key else {};cache[key]={**base,**values};containers[label(key)]=dict(parent=label(parent_key)if parent_key else None,properties={field:values[field]for field in fields if field in values});sources[label(key)]=dict(package=owner.path.name,sha256=hashlib.sha256(raw).hexdigest());return cache[key]
 def record(key,selected):
  values=flat(key);return dict(resource=label(key),properties={field:values.get(field)for field in selected},visualOverride=values.get('08e17ed7'))
 unit_paths=json.loads((assets/'traffic/unit-paths.json').read_text());shapes=json.loads((assets/'rules/car-shape-properties.json').read_text());sinks=json.loads((assets/'rules/destinations.json').read_text())['sinks'];units={};sink_inputs={};entries={}
 for name,source in unit_paths['assets'].items():
  units[name]={}
  for side in ['unitResource','visualResource']:
   key=tuple(int(part,16)for part in source[side].split(':'));units[name][side]=record(key,UNIT_FIELDS)
 for name in sinks:
  sink_inputs[name]={}
  for side,group in [('logical',0x40e0c500),('visual',0x40e1c500)]:
   try:sink_inputs[name][side]=record((0xb1b104,group,int(name,16)),SINK_FIELDS)
   except ValueError as error:missing.append(dict(sink=name,side=side,reason=str(error)));sink_inputs[name][side]=None
 for name,source in shapes['entries'].items():
  entries[name]={}
  for side in ['simulation','visual']:
   if source[side]is None:entries[name][side]=None;continue
   key=tuple(int(part,16)for part in source[side].split(':'));entries[name][side]=record(key,ENTRY_FIELDS)
 result=dict(format=1,unitFields=UNIT_FIELDS,sinkFields=SINK_FIELDS,entryFields=ENTRY_FIELDS,units=units,sinks=sink_inputs,entries=entries,containers=containers,sources=sources,missing=missing,limitations=['Original logical and visual owner containers are retained separately. The runtime registry must choose the correct owner/visual binding; this catalogue does not infer that from property presence.','Only listed fields are covered; an unrecovered query must not be treated as absence. Source lifetime, visual spawn-point state, unit control flags and scene ownership remain live inputs.','Package extraction and controlled composition are not a normal-city journey, movement, destination delivery or renderer validation.'])
 text=json.dumps({**result,**{key:{}for key in ['units','sinks','entries','containers','sources']}},indent=2)
 for key in ['units','sinks','entries','containers','sources']:text=text.replace('"'+key+'": {}','"'+key+'": {\n'+',\n'.join('    '+json.dumps(name)+': '+json.dumps(row,separators=(',',':'))for name,row in result[key].items())+'\n  }')
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(text+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/car-admission-properties.json');a=p.parse_args();r=recover(a.game_root,a.assets,a.out);print('Recovered',len(r['units']),'unit,',len(r['sinks']),'sink and',len(r['entries']),'transport input pairs;',len(r['missing']),'explicit missing containers')
