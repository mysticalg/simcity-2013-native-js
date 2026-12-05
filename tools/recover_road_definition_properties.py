"""Recover logical transport declarations; do not infer runtime kind order."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
from recover_road_endpoint_properties import FIELDS as ENDPOINT_FIELDS
FIELDS=['0d6498e8','09e6794c','0e76a7e2','0e76a7e3',*ENDPOINT_FIELDS]
GROUP=0x40e0c400

def recover(root,out,*,fields=None,group=None,source_name='road-definition-properties-source.json',limitations=None):
 fields=FIELDS if fields is None else fields;group=GROUP if group is None else group;groups=group if isinstance(group,(list,tuple))else[group]
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packs=[Package(latest),*[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]];owners={};cache={};origins={};sources={}
 for package in packs:
  for key in package.index:
   if key[0]==0xb1b104:owners.setdefault(key,package)
 label=lambda key:':'.join(f'{word:08x}'for word in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic original transport property inheritance '+label(key))
  if key not in owners:raise LookupError(label(key))
  package=owners[key];raw=package.get(key);value=props(raw,metadata=True);parent=value.get('00b2cccb');base={};field_origins={}
  if parent:
   ref=parent['value']
   if parent['type']!=32 or parent['flags']&0x30 or not isinstance(ref,list)or len(ref)!=3 or ref[1]not in [0,0xb1b104]:raise ValueError('Unsupported original property parent '+label(key))
   parent_key=(ref[1]or 0xb1b104,ref[2]or key[1],ref[0]);base=flat(parent_key,seen+(key,));field_origins=origins[parent_key]
  selected={field:value[field]for field in fields if field in value};cache[key]={**base,**selected};origins[key]={**field_origins,**{field:label(key)for field in selected}};sources[label(key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest());return cache[key]
 definitions={};evidence={};unresolved={}
 for key in sorted(key for key in owners if key[1]in groups):
  try:value=flat(key)
  except LookupError as error:unresolved[label(key)]=str(error);continue
  definitions[label(key)]=value;evidence[label(key)]={'origins':origins[key]}
 namespaces=dict(namespace=f'{groups[0]:08x}')if len(groups)==1 else dict(namespaces=[f'{value:08x}'for value in groups]);runtime=dict(format=1,fields=fields,**namespaces,definitions=definitions,unresolved=unresolved);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
 receipt=dict(**runtime,definitionEvidence=evidence,sources=sources,limitations=limitations if limitations is not None else['Only the listed logical/fallback endpoint properties are recovered. Unsupported queries are not absence.','Original typed values, override precedence and inherited origins are retained. Missing parents remain explicit.','Resource-key sorting is only stable serialization, not native runtime registration order or logical/visual pairing. Runtime indices must be supplied explicitly.'])
 out.with_name(source_name).write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n');return receipt
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/road-definition-properties.json');a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered',len(r['definitions']),'logical transport definitions;',len(r['unresolved']),'unresolved parents;',len(r['sources']),'source records')
