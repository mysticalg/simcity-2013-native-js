"""Recover typed path visual properties used by original route-context inputs."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
FIELDS=['0db62aad','0f9b2e0f','0db613dd'];GROUP=0x40e1c400
def recover(root,out):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest),*[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]];cache={};sources={};origins={}
 def flat(group,identity,seen=()):
  key=(0xb1b104,group,identity)
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic original path definition')
  owner=next((p for p in packs if key in p.index),None)
  if owner is None:raise LookupError(':'.join(f'{v:08x}'for v in key))
  raw=owner.get(key);value=props(raw,metadata=True);ref=value.get('00b2cccb',{}).get('value');base=flat(ref[2]or group,ref[0],seen+(key,))if ref else {}
  label=':'.join(f'{v:08x}'for v in key);sources[label]=dict(package=owner.path.name,sha256=hashlib.sha256(raw).hexdigest())
  result={**base,**value};origins[key]={**(origins[(0xb1b104,ref[2]or group,ref[0])]if ref else {}),**{field:label for field in value}}
  cache[key]=result;return result
 definitions={};evidence={};missing={}
 for identity in sorted({k[2]for p in packs for k in p.index if k[0]==0xb1b104 and k[1]==GROUP}):
  try:value=flat(GROUP,identity)
  except LookupError as error:missing[f'{identity:08x}']=str(error);continue
  selected={};field_origins={};encoded={}
  for field in FIELDS:
   if field not in value:continue
   typed=value[field]
   if typed['type']!=1 or typed['flags']&0x30 or not isinstance(typed['value'],int)or not 0<=typed['value']<=255:raise ValueError('Changed original path Bool property '+field)
   selected[field]=dict(type=typed['type'],value=typed['value']);field_origins[field]=origins[(0xb1b104,GROUP,identity)][field];encoded[field]=typed
  definitions[f'{identity:08x}']=selected;evidence[f'{identity:08x}']=dict(properties=selected,origins=field_origins,encodedProperties=encoded)
 runtime=dict(format=1,namespace=f'{GROUP:08x}',fields=FIELDS,definitions=definitions,unresolved=missing)
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
 receipt=dict(**runtime,definitionEvidence=evidence,sources=sources,limitations=['Original typed properties and inheritance, not native runtime kind-index registration order.','An absent field stays absent; the recovered native getter supplies its own zero-result behavior.','Missing parent definitions are listed and are not replaced by fabricated empty definitions.','Graph construction, context initialization, external weights/count production and actual traffic remain unfinished.'])
 out.with_name('route-path-properties-source.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n');return receipt
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/route-path-properties.json');a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered',len(r['definitions']),'path definitions;',len(r['unresolved']),'unresolved parents;',len(r['sources']),'source records')
