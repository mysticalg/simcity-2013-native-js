"""Recover installed endpoint-setting overrides with original inheritance."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
FIELDS=['0ddee949','0ddee941','0fe3c19e','0e028a11','0eb861de','0eb86175','0dd1bbb6','0dca1538','0e712cf4','105bd71c']
GROUPS=[0x40e1c400,0x48e1c400,0x09878a01]
def recover(root,out):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packs=[Package(latest),*[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]];owners={};cache={};origins={};sources={}
 for package in packs:
  for key in package.index:
   if key[0]==0xb1b104:owners.setdefault(key,package)
 label=lambda key:':'.join(f'{word:08x}'for word in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic original endpoint property inheritance '+label(key))
  if key not in owners:raise LookupError(label(key))
  package=owners[key];raw=package.get(key);value=props(raw,metadata=True);parent=value.get('00b2cccb');base={};field_origins={}
  if parent:
   ref=parent['value']
   if parent['type']!=32 or parent['flags']&0x30 or not isinstance(ref,list)or len(ref)!=3 or ref[1]not in [0,0xb1b104]:raise ValueError('Unsupported original property parent '+label(key))
   parent_key=(ref[1]or 0xb1b104,ref[2]or key[1],ref[0]);base=flat(parent_key,seen+(key,));field_origins=origins[parent_key]
  selected={field:value[field]for field in FIELDS if field in value};cache[key]={**base,**selected};origins[key]={**field_origins,**{field:label(key)for field in selected}};sources[label(key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest());return cache[key]
 definitions={};evidence={};unresolved={}
 for key in sorted(key for key in owners if key[1]in GROUPS):
  try:value=flat(key)
  except LookupError as error:unresolved[label(key)]=str(error);continue
  definitions[label(key)]=value;evidence[label(key)]={'origins':origins[key]}
 runtime=dict(format=1,fields=FIELDS,namespaces=[f'{group:08x}'for group in GROUPS],definitions=definitions,unresolved=unresolved);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
 receipt=dict(**runtime,definitionEvidence=evidence,sources=sources,limitations=['Only the listed fields consumed by recovered endpoint-setting and connection-mask code are exposed; other property lookups must not be reported absent.','Original typed values, source override precedence and cross-group parent inheritance are retained. Missing parents remain unresolved.','Resource keys identify definitions; native runtime kind-index registration, mask production and actual tool selection bindings are not inferred.'])
 out.with_name('road-endpoint-properties-source.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n');return receipt
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/road-endpoint-properties.json');a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered',len(r['definitions']),'endpoint-property definitions;',len(r['unresolved']),'unresolved parents;',len(r['sources']),'source records')
