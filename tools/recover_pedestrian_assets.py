"""Read original worker-Sim definitions, animated parts and palette resources."""
import argparse,hashlib,io,json,struct
from pathlib import Path
from PIL import Image
from dbpf import Package
from properties import props
from rw4 import sections
from rw4_pedestrian import decode_model

EXE='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
NORMAL_RASTERS={'134b251fa81b9eac58d2f8533f3834a72ba113e7e8782b89dbf8f04d2b23645a','652e4ae4f1c80c8d111fb858f7485d5e16bd6ed9e2e7df770e4e0eef478a32ee'}
SOURCE_RASTERS={'7acd8e0d830a67f0077d4fb9b961ed76e70787c9452e963f89563c7fd62fbcd9','fcb7f496a73314870556a996a7e0346f5b2d319304d188f88c09a5a8cc3f1e55','e0168764e1179d676e913508d9f8c636963f0d9ac4735b0616d979997af6da91','1b4ac3a049909e043020b2a4ea09b6e9f0aad23fab75b1140a67328fa67ba8a1'}
def recover(root,out,capture):
    receipt=json.loads(capture.read_text());constant=receipt['constants']['pedestrianIdleSpeedSquaredThreshold']
    if receipt['sourceExecutableSha256']!=EXE or receipt['validatedLayoutCodeSha256']!=CODE or constant['sourceAddress']!='00e03560' or constant['bytes']!='0bd7233c':raise ValueError('Unsupported original pedestrian idle-threshold capture')
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packs=[Package(latest)]+[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package','SimCityDataEP1.package','SimCity_DLC0.package']]
    owners={};sources={};files={};cache={}
    for pack in packs:
        for key in pack.index:owners.setdefault(key,pack)
    def label(key):return ':'.join(f'{n:08x}'for n in key)
    def read(key):
        owner=owners[key];raw=owner.get(key);sources[label(key)]=dict(package=owner.path.name,bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest());return raw
    def flat(key,seen=()):
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Original pedestrian property inheritance cycle')
        value=props(read(key));parent=value.get('00b2cccb');cache[key]={**(flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {}),**value};return cache[key]
    def save(file,raw,**source):
        target=out/file;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(raw);files[file]=dict(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest(),**source)
    def save_json(file,value,**source):save(file,(json.dumps(value,separators=(',',':'))+'\n').encode(),**source)
    def raster(raw,index,file):
        ss=sections(raw);payload=ss[index][1];kind=struct.unpack_from('<I',payload)[0];width,height=struct.unpack_from('<HH',payload,12);data_index=struct.unpack_from('<I',payload,28)[0];blob=ss[data_index][1]
        if kind in [0x31545844,0x35545844]:
            header=bytearray(128);header[:4]=b'DDS ';struct.pack_into('<7I',header,4,124,0x81007,height,width,len(blob),0,1);struct.pack_into('<II4s',header,76,32,4,struct.pack('<I',kind));struct.pack_into('<I',header,108,0x1000);image=Image.open(io.BytesIO(header+blob));image.load()
        elif kind==21:image=Image.frombytes('RGBA',(width,height),blob[:width*height*4],'raw','BGRA')
        else:raise ValueError('Unsupported original pedestrian raster '+hex(kind))
        buffer=io.BytesIO();image.save(buffer,format='PNG');save(file,buffer.getvalue(),section=index,sourceDataSha256=hashlib.sha256(blob).hexdigest())
        return dict(file=file,width=width,height=height,section=index)
    appearances={};transports={}
    for identity in [0x8e375d1c,0x8e375d1f,0x8e375d1e]:
        logical_key=(0xb1b104,0x40e0c600,identity);visual_key=(0xb1b104,0x40e1c600,identity);logical=flat(logical_key);visual=flat(visual_key)
        if logical['0a31a734'][0]!=0xe7565405:raise ValueError('Original worker is not a pedestrian handler')
        ref=visual['0d8c29c3'];appearance_key=(ref[1]or 0xb1b104,ref[2],ref[0]);appearance=flat(appearance_key)
        if appearance.get('0c36d30d',[0])[0]!=0x22706efa:raise ValueError('Different original Sim class requires explicit recovery')
        appearances[f'{ref[0]:08x}']=dict(source=label(appearance_key),properties={key:value for key,value in appearance.items()if key in [f'{n:08x}'for n in range(0x0cbd25c1,0x0cbd25cc)]})
        transports[f'{identity:08x}']=dict(source=label(logical_key),visual=label(visual_key),handler='e7565405',maxSpeed=logical['0a2f86e4'],appearance=f'{ref[0]:08x}',pathFilter=visual.get('0eb22775',[None])[0])
    class_key=(0xb1b104,0x40002d00,0x22706efa);definition=flat(class_key);parts=[];models={}
    for index,ref in enumerate(definition['0bd62577']):
        visual=flat((0xb1b104,ref[2]or 0x40e02d00,ref[0]));model_ref=visual['00f9efbb'];key=(model_ref[1],model_ref[2],model_ref[0]);identity=f'{key[2]:08x}'
        parts.append(dict(index=index,model=identity,animation=f'{definition["0bd62579"][index][0]:08x}',bounds=definition['0bd62578'][index],width=definition['0bd6257a'][index],height=definition['0bd6257b'][index],attachment=definition['0bd62580'][index],timeScale=definition['0bd62581'][index],materialOverride=f'{definition["0bd6257e"][index][0]:08x}'))
        if identity in models:continue
        raw=read(key);value=decode_model(raw);ss=sections(raw);source_indices=[];normal_indices=[]
        # Section order varies even among these23 parts. Pin the actual six
        # shared native raster payloads, rather than treating the last texture
        # as diffuse (which makes several real body/head parts disappear).
        for index,(kind,payload)in enumerate(ss):
            if kind!=0x20003:continue
            blob=ss[struct.unpack_from('<I',payload,28)[0]][1];digest=hashlib.sha256(blob).hexdigest()
            if digest in SOURCE_RASTERS:source_indices.append(index)
            elif digest in NORMAL_RASTERS:normal_indices.append(index)
            else:raise ValueError('Original Sim part raster payload needs explicit recovery')
        if len(source_indices)!=1 or len(normal_indices)>1:raise ValueError('Original Sim source/normal raster identities unresolved')
        source_index=source_indices[0];normal_index=normal_indices[0]if normal_indices else None
        value['sourceTexture']=raster(raw,source_index,f'textures/{identity}-source.png')
        value['normalTexture']=raster(raw,normal_index,f'textures/{identity}-normal.png')if normal_index is not None else None
        file=f'models/{identity}.json';save_json(file,value,tgi=label(key));models[identity]=dict(file=file,source=label(key),vertices=sum(len(mesh['position'])//3 for mesh in value['meshes']),joints=len(value['skeleton']['joints'])if value['skeleton']else 0,animations=len(value['clips']))
    palette_references=[]
    for group in [0x40212001,0x40212011]:
        for instance in range(4):
            key=(0x2f4e681b,group,instance);raw=read(key)
            if struct.unpack_from('<I',raw,74068)[0]!=0x69c94c5d or struct.unpack_from('<I',raw,74092)[0]!=0x14c5f13f:raise ValueError('Original renderer palette references changed')
            palette_references.append(dict(source=label(key),bodyOffset=74068,clothesOffset=74092))
    palettes={}
    for name,identity in [('body',0x69c94c5d),('clothes',0x14c5f13f)]:
        key=(0x2f4e681b,0,identity);raw=read(key);index=next(i for i,(kind,_)in enumerate(sections(raw))if kind==0x20003);value=raster(raw,index,f'textures/{identity:08x}.png')
        if (value['width'],value['height'])!=(256,32):raise ValueError('Original Sim palette dimensions changed')
        palettes[name]=dict(source=label(key),**value)
    shader_key=(0x0469a3f7,0x40212002,2);shader_raw=read(shader_key);start=shader_raw.index(b'void FindPalEntry(');opening=shader_raw.index(b'{',start);depth=1;end=opening+1
    while depth:
        depth+=(shader_raw[end]==123)-(shader_raw[end]==125);end+=1
    helper=shader_raw[start:end]
    if b'palV = p;'not in helper or b'abs(pals - p) * 1024'not in helper:raise ValueError('Original Sim palette lookup helper changed')
    save('shaders/palette-lookup.hlsl',helper+b'\n',source=label(shader_key),offset=start)
    shader=dict(source=label(shader_key),lookupOffset=start,lookupBytes=len(helper),lookupSha256=hashlib.sha256(helper).hexdigest(),file='shaders/palette-lookup.hlsl')
    threshold=struct.unpack('<f',bytes.fromhex(constant['bytes']))[0]
    runtime=dict(sourceExecutableSha256=EXE,sourceCodeSha256=CODE,sourceReceiptSha256=hashlib.sha256(capture.read_bytes()).hexdigest(),capturedUTC=receipt['capturedUTC'],idleSpeedSquaredThreshold=threshold,idleThresholdAddress='00e03560',idleThresholdBytes=constant['bytes'],selector='0077f050',appearanceLoader='00780e00',sceneUpdate='0068ae40',sceneType='0d897504')
    result=dict(format=1,handler='e7565405',runtime=runtime,transports=transports,appearances=appearances,impostorClass=dict(source=label(class_key),angles=definition['0bd62576'],parts=parts),models=models,palettes=palettes,paletteReferences=palette_references,shader=shader,
        limitations=['Original common worker appearance assets and current selector inputs, not a claim that pedestrian journeys are dispatched.',
            'Source part meshes, skins, original clips and embedded palette/normal textures retained; lighting and GPU skinning use the browser renderer.',
            'The two source-only head meshes have no embedded normal texture. No normal/model or bone fallback is synthesized.'])
    save_json('catalog.json',result);save_json('source.json',dict(format=1,sources=sources,files=files))
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',required=True,type=Path);parser.add_argument('--capture',required=True,type=Path);parser.add_argument('--out',required=True,type=Path);args=parser.parse_args();result=recover(args.game_root,args.out,args.capture);print(json.dumps(dict(parts=len(result['impostorClass']['parts']),models=len(result['models']),appearances=len(result['appearances']),transports=len(result['transports']))))
