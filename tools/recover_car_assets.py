"""Recover the original generic car appearance chain, meshes and material helpers."""
import argparse,hashlib,json,struct
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model
import textures

def recover(root,out):
 packs=[Package(root/'SimCityData'/name)for name in ['SimCity_App.package','SimCity_Graphics.package','SimCity_Game.package','SimCityDataEP1.package']]
 cache={};sources={}
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic vehicle appearance')
  owner=next((p for p in reversed(packs)if key in p.index),None)
  if owner is None:raise ValueError('Missing original vehicle appearance '+str(key))
  raw=owner.get(key);v=props(raw);parent=v.get('00b2cccb');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {}
  sources[':'.join(f'{n:08x}'for n in key)]={'package':owner.path.name,'sha256':hashlib.sha256(raw).hexdigest()};cache[key]={**base,**v};return cache[key]
 visual_key=(0xb1b104,0x40e1c600,0x66b91bdf);visual=flat(visual_key);ref=visual['0d8c29c3'];appearance_key=(ref[1]or 0xb1b104,ref[2],ref[0]);appearance=flat(appearance_key)
 out.mkdir(parents=True,exist_ok=True)
 for name in ['models','textures']:(out/name).mkdir(exist_ok=True)
 textures.packs=packs;textures.OUT=out/'textures';converted={};rows=[]
 for ref in appearance['0d897169']:
  key=(ref[1],ref[2],ref[0]);owner=next(p for p in packs if key in p.index);raw=owner.get(key);meshes=model(raw)
  if not meshes:raise ValueError('Empty car mesh')
  for mesh in meshes:
   for slot,value in mesh['textures'].copy().items():
    identity=int(value,16)
    if identity not in converted:
     kind,source=textures.get(identity);converted[identity]=textures.texture(identity)
     sources[f'{kind:08x}:00000000:{identity:08x}']={'package':next(p.path.name for p in packs if (kind,0,identity)in p.index),'sha256':hashlib.sha256(source).hexdigest()}
    mesh['textures'][slot]=converted[identity]
  file=f'models/{ref[0]:08x}.json';target=out/file;target.write_text(json.dumps(meshes,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
  rows.append({'reference':[f'{n:08x}'for n in key],'file':file,'sourceSha256':hashlib.sha256(raw).hexdigest(),'convertedSha256':hashlib.sha256(target.read_bytes()).hexdigest(),'vertices':sum(len(m['position'])//3 for m in meshes)})
 app=packs[0];key=(0x469a3f7,0x40212002,2);raw=app.get(key);clips={}
 for name,prefix in [('diffuse',b'float3 paintColor   = tex2D( paintPaletteSampler'),('normal',b'float4 normalMap = tex2D( normalSampler, uv0 );')]:
  start=raw.index(prefix);end=raw.index(b'\x00',start)if name=='diffuse'else raw.index(b'float3 bumpNormal',start)
  block=raw[start:end];clips[name]={'offset':start,'bytes':len(block),'sha256':hashlib.sha256(block).hexdigest(),'text':block.decode('ascii')}
 if b'lerp( paintColor, diffuseTex.rgb, diffuseTex.a )'not in clips['diffuse']['text'].encode()or b'normalMap.ga * 2.0f - 0.9985f'not in clips['normal']['text'].encode():raise ValueError('Original vehicle shader changed')
 shader='// Original vehicle paint blend and GA normal decode. Lighting is external.\nvec3 scVehicleDiffuse(vec3 paint,vec4 diffuseTex){return mix(paint,diffuseTex.rgb,diffuseTex.a);}\nvec3 scVehicleNormal(vec4 sampled){vec2 xy=sampled.ga*2.0-.9985;return vec3(xy,sqrt(clamp(1.0-dot(xy,xy),0.0,1.0)));}\n'
 (out/'vehicle-material.glsl').write_text(shader,encoding='utf-8',newline='\n')
 thresholds=appearance.get('02e33a81',[]);override=appearance.get('0ee7248c')
 # Actual 00780e00 reads these thresholds and derives the culling distance.
 # This extractor targets this generic car, whose native LOD table is present.
 if not thresholds and override is None:raise ValueError('Generic car requires recovered native LOD/culling inputs')
 f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
 selection=dict(routine='00c14d50',loader='00780e00',thresholdsProperty='02e33a81',thresholds=thresholds,maximumDistanceProperty='0ee7248c',maximumDistanceOverride=override,maximumDistance=f(override)if override is not None else f(f(thresholds[-1])*4),boundsProperty='00f9efba',bounds=appearance.get('00f9efba'),maximumDistanceDerivation='property override'if override is not None else 'last threshold times captured00cf8d58=4')
 result={'format':1,'visual':':'.join(f'{n:08x}'for n in visual_key),'appearance':':'.join(f'{n:08x}'for n in appearance_key),'appearanceProperty':'0d8c29c3','modelsProperty':'0d897169','models':rows,'sources':sources,'shader':{'package':app.path.name,'tgi':':'.join(f'{n:08x}'for n in key),'sha256':hashlib.sha256(raw).hexdigest(),'clips':clips,'runtimeFile':'vehicle-material.glsl','runtimeSha256':hashlib.sha256(shader.encode()).hexdigest()},'limitations':['Original mesh-table order is retained; LOD/variant selection is not inferred.','Paint coordinate must come from instance state. No default paint, departure, movement, lighting or pedestrian behavior is fabricated.']}
 result['selection']=selection
 result['limitations'][0]='Mesh order and original indexed-instance LOD inputs are retained; appearance variants and camera-scale producers are not inferred.'
 (out/'catalog.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered original car models:',len(r['models']))

