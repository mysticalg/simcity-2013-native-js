"""Recover both genuine immigrant transport and carried-resource indexed appearances."""
import argparse,hashlib,json,math,struct
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model
import textures
CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
PE_DATA='98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'
ENTRIES=[0x31ed442d,0x31ed442e,0x31ed442f,0x23f3e9e6,0x23f3e9e5,0x23f3e9e4,0x35f1c7a7,0x35f1c7a4,0x35f1c7a5]
def recover(root,out,rdata,receipt,entries=None,include_carried=True):
 entries=ENTRIES if entries is None else entries
 if not entries or len(set(entries))!=len(entries):raise ValueError('Explicit unique original transport identities required')
 code=Path(json.loads(receipt.read_text())['dump']).read_bytes();data=rdata.read_bytes()
 data_sha=hashlib.sha256(data).hexdigest()
 if hashlib.sha256(code).hexdigest()!=CODE or data_sha not in [DATA,PE_DATA]:raise ValueError('Unsupported original loader code/read-only constants')
 constant=lambda at:struct.unpack_from('<f',data,at-0xcee000)[0]
 f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda path:int(path.stem.rsplit('_',1)[1]));packs=[Package(root/'SimCityData'/name)for name in['SimCity_App.package','SimCity_Graphics.package','SimCity_Game.package','SimCityDataEP1.package']]+[Package(latest)]
 sources={};cache={}
 def name(key):return ':'.join(f'{n:08x}'for n in key)
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Original immigrant appearance inheritance cycle')
  owner=next((pack for pack in reversed(packs)if key in pack.index),None)
  if owner is None:raise ValueError('Original immigrant appearance is not installed: '+name(key))
  raw=owner.get(key);values=props(raw,metadata=True);sources[name(key)]={'package':owner.path.name,'sha256':hashlib.sha256(raw).hexdigest()};parent=values.get('00b2cccb',{}).get('value');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {};cache[key]={**base,**values};return cache[key]
 out.mkdir(parents=True,exist_ok=True);(out/'models').mkdir(exist_ok=True);(out/'textures').mkdir(exist_ok=True);textures.packs=packs;textures.OUT=out/'textures';converted={};model_rows={}
 catalogs={};contexts=[('transport',(0xb1b104,0x40e1c600,entries[0]))]
 if include_carried:contexts.append(('carried-resource',(0xb1b104,0x40e0c100,0xa9ecede4)))
 for label,key in contexts:
  values=flat(key);ref=values.get('0d8c29c3',{}).get('value');appearance_key=(ref[1]or 0xb1b104,ref[2],ref[0])if ref else key;appearance=flat(appearance_key);table=appearance.get('0d897169')
  if table is None or table['type']!=32 or not table['flags']&0x10 or not 1<=len(table['value'])<=4:raise ValueError('Original immigrant indexed model table required')
  rows=[]
  for ref in table['value']:
   model_key=(ref[1],ref[2],ref[0]);identity=name(model_key)
   if identity not in model_rows:
    owner=next(pack for pack in reversed(packs)if model_key in pack.index);raw=owner.get(model_key);meshes=model(raw)
    if not meshes:raise ValueError('Missing original immigrant model geometry')
    for mesh in meshes:
     for slot,value in mesh['textures'].copy().items():
      tex=int(value,16)
      if tex not in converted:
       kind,source=textures.get(tex);converted[tex]=textures.texture(tex);sources[f'{kind:08x}:00000000:{tex:08x}']={'package':next(pack.path.name for pack in reversed(packs)if(kind,0,tex)in pack.index),'sha256':hashlib.sha256(source).hexdigest()}
      mesh['textures'][slot]=converted[tex]
    file=f'models/{ref[0]:08x}.json';target=out/file;target.write_text(json.dumps(meshes,separators=(',',':'))+'\n',encoding='utf8',newline='\n');model_rows[identity]={'reference':[f'{n:08x}'for n in model_key],'file':file,'sourceSha256':hashlib.sha256(raw).hexdigest(),'convertedSha256':hashlib.sha256(target.read_bytes()).hexdigest(),'vertices':sum(len(mesh['position'])//3 for mesh in meshes)}
   rows.append(model_rows[identity])
  thresholds=appearance.get('02e33a81',{}).get('value',[]);override=appearance.get('0ee7248c',{}).get('value');bounds=appearance.get('00f9efba',{}).get('value');maximum=constant(0xd2315c);derivation='captured00d2315c constructor default'
  if override is not None:maximum=f(override);derivation='property override'
  elif thresholds:maximum=f(f(thresholds[-1])*constant(0xcf8d58));derivation='last threshold times captured00cf8d58'
  elif bounds:
   if len(bounds)!=1 or len(bounds[0])!=6:raise ValueError('Original appearance bounds required')
   box=bounds[0];maximum=f(f(max(f(box[j+3]-box[j])for j in range(3))*maximum)*constant(0xcf8510));derivation='largest bounds extent times captured00d2315c times captured00cf8510'
  if not math.isfinite(maximum)or any(not math.isfinite(n)for n in thresholds):raise ValueError('Nonfinite original appearance selection')
  catalogs[label]={'format':1,'visual':name(key),'appearance':name(appearance_key),'appearanceProperty':'0d8c29c3'if ref else None,'modelsProperty':'0d897169','models':rows,'selection':{'routine':'00c14d50','loader':'00780e00','thresholdsProperty':'02e33a81','thresholds':thresholds,'maximumDistanceProperty':'0ee7248c','maximumDistanceOverride':override,'maximumDistance':maximum,'maximumDistanceDerivation':derivation,'boundsProperty':'00f9efba','bounds':bounds},'transform':{'loader':'00780e00','appearance':name(appearance_key),'properties':{field:appearance.get(field)for field in['00fba610','00fba611','00fba613']},'heightScaleEnabled':bool(values.get('0f1cd1f5',{}).get('value',1)),'heightScaleEnableProperty':'0f1cd1f5','heightScaleEnableDefaultOwner':'006807c0'},'sourceCodeSha256':CODE,'sourceReadOnlySha256':DATA,'limitations':['These are separate original appearance choices, not interchangeable fallback models. The source scene-resource selection owner must choose which one belongs to each genuine actor.','Absent LOD thresholds use the original no-threshold branch; no thresholds are invented.','No journeys, poses, actor inventory or paint draws are created by asset loading.']}
 # All nine actual transport definitions must resolve to the SAME table and
 # transform before an entry alias can reuse these particular native assets.
 first=flat(contexts[0][1]);fields=['0d8c29c3','0d897169','00fba610','00fba611','00fba613','02e33a81','0ee7248c','0f1cd1f5']
 for entry in entries:
  current=flat((0xb1b104,0x40e1c600,entry))
  if any(current.get(field)!=first.get(field)for field in fields):raise ValueError('Immigrant visual family is not one genuine appearance')
 for label,catalog in catalogs.items():catalog['sourceReadOnlySha256']=data_sha;catalog['sources']=dict(sources);(out/(label+'-catalog.json')).write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf8',newline='\n')
 index={'format':1,'entries':[f'40e0c600:{entry:08x}'for entry in entries],**({'resource':'40e0c100:a9ecede4'}if include_carried else{}),'catalogs':{label:label+'-catalog.json'for label in catalogs},'sourceCodeSha256':CODE,'sourceReadOnlySha256':data_sha,'sources':sources,'scope':'Selected original transport appearance chains with native loader culling defaults. Scene selection remains its owning operation.'};(out/'catalog.json').write_text(json.dumps(index,indent=2)+'\n',encoding='utf8',newline='\n');return index
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--receipt',type=Path,required=True);a=p.parse_args();r=recover(a.game_root,a.output,a.rdata,a.receipt);print('Recovered',len(r['entries']),'immigrant transport aliases and both original appearance chains')
