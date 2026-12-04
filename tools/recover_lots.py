"""Recover original lot atlas, masks, colors and the installed SDF blend helper."""
from pathlib import Path
import argparse,hashlib,json,math,re,io
from dbpf import Package
from properties import props
import textures
from PIL import Image

def recover(root,out):
 out.mkdir(parents=True,exist_ok=True)
 packs=[Package(max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))),*[Package(root/'SimCityData'/n) for n in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]]
 cache={};sources={};images={};assets={};textures.packs=packs;textures.OUT=out
 def flat(g,i,seen=()):
  key=(0xb1b104,g,i)
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic lot property inheritance')
  pack=next((p for p in packs if key in p.index),None)
  if pack is None:raise ValueError('Missing lot property '+str(key))
  raw=pack.get(key);v=props(raw);parent=v.get('00b2cccb');base=flat(parent[2] or g,parent[0],seen+(key,)) if parent else {}
  sources[':'.join(f'{x:08x}' for x in key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest());cache[key]={**base,**v};return cache[key]
 def image(ref,optimize=False):
  id=ref[0];name=f'{id:08x}'
  if name not in images:
   kind,raw=textures.get(id);p=next(p for p in packs if (kind,0,id) in p.index);desc=textures.texture(id)
   if 'file' not in desc:raise ValueError('Lot image is not an RGBA texture')
   filename=f'{name}.png'
   if optimize:
    stream=io.BytesIO()
    with Image.open(out/filename) as decoded:decoded.save(stream,format='PNG',optimize=True,compress_level=9)
    if len(stream.getvalue())<(out/filename).stat().st_size:(out/filename).write_bytes(stream.getvalue())
   images[name]=dict(file='lots/'+filename,width=desc['width'],height=desc['height'],sha256=hashlib.sha256((out/filename).read_bytes()).hexdigest(),source=dict(package=p.path.name,tgi=f'{kind:08x}:00000000:{id:08x}',sha256=hashlib.sha256(raw).hexdigest()))
  return name
 for a in json.loads((Path(__file__).resolve().parents[1]/'assets/catalog.json').read_text(encoding='utf-8')):
  unit=flat(0x40e0c000,int(a['unitId'],16));ref=unit.get('08e17ed7');g,i=(ref[2],ref[0]) if ref else (0x40e1c000,int(a['unitId'],16));v=flat(g,i)
  if v.get('00f9efbb',[None])[0]!=int(a['modelId'],16):raise ValueError('Lot visual/model mismatch '+a['id'])
  colors=[v[f'{0x0d02d586+j:08x}'] for j in range(4)];borders=[v[f'{0x0d7af042+j:08x}'] for j in range(4)];widths=[v[f'{0x0d7af046+j:08x}'] for j in range(4)]
  if any(len(c)!=4 or not all(math.isfinite(n) for n in c) for c in colors+borders):raise ValueError('Invalid original lot palette')
  if '0ccb7fd6' in v:tile=max(0,min(15,int(v['0ccb7fd6'])));tile_source='0ccb7fd6'
  else:
   uv0,uv1=v['0ccb7fd2'],v['0ccb7fd3'];xy=[math.floor((min(a,b)+1/64)*4+.5) for a,b in zip(uv0,uv1)];tile=max(0,min(15,xy[0]+4*xy[1]));tile_source='0ccb7fd2/3'
  assets[a['id']]=dict(atlas=image(v['0ccb7fd4']),mask=image(v['0ccb7fd5']),normal=image(v['0d0082f1'],optimize=True),colorHeights=v.get('0d02d58a',[0,0,0,0]),borderHeights=v.get('0d02d58b',[0,0,0,0]),size=v['0ccb7fc8'],offset=v.get('0ccb7fc9',[0,0]),period=v['0ccb7fd0'],baseTile=tile,baseTileSource=tile_source,colors=colors,borders=borders,borderWidths=widths)
 app=packs[-1];key=(0x0469a3f7,0x40212002,2);raw=app.get(key);at=raw.index(b'void addOverlay',raw.index(b'overlayBlendSDF'));start=raw.index(b'{',at);end=raw.index(b'}',start)+1;helper=raw[at:end]
 helpers=[];parts=[];base=raw.index(b'overlayBlendSDF')
 for prefix in [b'float4 overlayGetAlphaAndIndex',b'void addOverlay',b'void overlayGetHeight']:
  hstart=raw.index(prefix,base);hend=raw.index(b'}',raw.index(b'{',hstart))+1;body=raw[hstart:hend];parts.append(body.decode('ascii'))
  helpers.append(dict(name=prefix.decode('ascii').split()[-1],offset=hstart,bytes=len(body),sha256=hashlib.sha256(body).hexdigest()))
 hstart=raw.index(b'float baseGetAlpha(');hend=raw.index(b'}',raw.index(b'{',hstart))+1;body=raw[hstart:hend]
 if b'return pixelRGBA.a;' not in body:raise ValueError('Original default lot coverage helper changed')
 parts.append(body.decode('ascii'));helpers.append(dict(name='baseGetAlpha',offset=hstart,bytes=len(body),sha256=hashlib.sha256(body).hexdigest()))
 sample_start=raw.index(b'float2 baseUV = In.texcoord0.zw;');sample_end=raw.index(b'\x00',sample_start);sample=raw[sample_start:sample_end]
 if b'baseGetAlpha(baseNormalMap, lotTexCoord, 4.0, 0.47f)' not in sample:raise ValueError('Original lot coverage sample binding changed')
 glsl='\n'.join(parts).replace('float4','vec4').replace('float3','vec3').replace('float2','vec2').replace('make_vec4','vec4').replace('saturate(','scLotSaturate(').replace('lerp(','mix(');glsl=re.sub(r'(\d)f\b',r'\1',glsl)
 glsl=re.sub(r'(?<![\w.])([01])(?![\w.])',r'\1.0',glsl)
 (out/'overlay-sdf.glsl').write_text('float scLotSaturate(float x){return clamp(x,0.0,1.0);}\n'+glsl+'\n',encoding='utf-8',newline='\n')
 result=dict(format=1,assets=assets,images=images,sources=sources,shader=dict(package=app.path.name,tgi=':'.join(f'{x:08x}' for x in key),sha256=hashlib.sha256(raw).hexdigest(),offset=at,bytes=len(helper),helperSha256=hashlib.sha256(helper).hexdigest(),helpers=helpers,baseCoverageSample=dict(offset=sample_start,bytes=len(sample),sha256=hashlib.sha256(sample).hexdigest(),source='normal-atlas-alpha',blurWidth=4.0,maskCenter=.47),file='lots/overlay-sdf.glsl',glslSha256=hashlib.sha256((out/'overlay-sdf.glsl').read_bytes()).hexdigest()),limitations=['Default Alpha lot coverage, installed diffuse and normal/height subset; native SDF-base mode selection, lot-lawn ground-color pass, terrain masks, environment effects and complete coordinate conversion remain unfinished.'])
 (out/'catalog.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/lots');a=p.parse_args();r=recover(a.game_root,a.output);print(json.dumps(dict(lots=len(r['assets']),images=len(r['images']))))
