"""Recover Cape Trinity terrain and shipped simulation bootstrap, read-only."""
import argparse, gzip, hashlib, json, struct, io, re
from PIL import Image
from pathlib import Path
from dbpf import Package
from properties import props
from bootstrap import read_state

def recover(root, output):
    output.mkdir(parents=True, exist_ok=True)
    terrain=Package(root/'SimCityData/SimCity_RegionTerrain0.package')
    ep=Package(root/'SimCityData/SimCityDataEP1.package')
    app=Package(root/'SimCityData/SimCity_App.package')
    binding_key=(0x00b1b104,0x95f4aef0,0x5277cbc3)
    binding=props(ep.get(binding_key))
    layout=json.loads(Path(__file__).with_name('region-tile-layout.json').read_text())
    sites={1026:('Trinity Point',[1600,-1856],0xc8156be2),1027:('Clearwater',[2080,2736],0x80ed9b57),1028:('Norwich Hills',[-2112,2768],0xbf054698)}
    manifest=dict(id='cape-trinity',name='Cape Trinity',template='CapeTrinity',environment='c2a9c48f',seaZ=-870,
                  heightScale=1/32,heightBias=-1024,sites=[],files={},limitations=['Bootstrap prefix only; remaining runtime state is not yet decoded.','Original traffic curves are geometry, not an implemented traffic simulation.'])
    def write(name,data,source=None):
        (output/name).write_bytes(data)
        manifest['files'][name]=dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),source=source)
        return name
    def field(key):
        data=terrain.get(key)
        if struct.unpack_from('>5I',data)!=(0,256,256,7,131072) or len(data)!=131092:
            raise ValueError('Unexpected original heightfield header')
        return data[20:]
    shader_key=(0x0469a3f7,0x40212002,2);shader=app.get(shader_key)
    start=shader.index(b'float getGrassAmount(sampler');end=shader.index(b'float getGrassAmountMinSpec',start)
    helper=shader[start:end]
    if b'grassAmount = ecoMapsOut.r * ecoMapsOut.b;' not in helper or b'grassAmount = sqrt(grassAmount);' not in helper or helper.count(b'flatness *= flatness;')!=4:raise ValueError('Original grass helper changed')
    constants={}
    for name in ['kTriPlanarGroundTilingDetail','kTriPlanarCliffTilingDetail','kTriPlanarBlendWeights']:
        values={float(v) for v in re.findall(rb'static const float '+name.encode()+rb'\s*=\s*(-?[0-9.]+);',shader)}
        if len(values)!=1:raise ValueError('Ambiguous original terrain constant '+name)
        constants[name]=values.pop()
    receipt=dict(package='SimCity_App.package',tgi=[f'{v:08x}' for v in shader_key],sha256=hashlib.sha256(shader).hexdigest(),grassHelper=dict(offset=start,bytes=end-start,sha256=hashlib.sha256(helper).hexdigest(),normalUpExponent=16),constants=constants,limitations=['Patchy noise, control masks, distance blending and original lighting are not yet reproduced.'])
    manifest['shaderEvidence']=write('terrain-shader-evidence.json',(json.dumps(receipt,indent=2)+'\n').encode())
    manifest['detailTextures']={}
    for slot,instance in [('dirt',0x652665db),('grass',0xd85f0a84),('cliff',0x1549aab9),('sand',0xc7d28b18)]:
        key=(0x03e421ed,0,instance);data=app.get(key)
        if len(data)!=262164 or struct.unpack_from('>5I',data)!=(0,256,256,2,262144):raise ValueError('Unexpected original ground texture header')
        image=Image.frombytes('RGBA',(256,256),data[20:],'raw','BGRA').convert('RGB')
        stream=io.BytesIO();image.save(stream,format='PNG')
        manifest['detailTextures'][slot]=write(f'detail-{slot}.png',stream.getvalue(),dict(package='SimCity_App.package',tgi=[f'{v:08x}' for v in key],rawSha256=hashlib.sha256(data).hexdigest()))
    eco_cache={}
    def eco_pixel(world_x,world_y):
        x,y=int((world_x+16384)//16),int((world_y+16384)//16)
        tile=layout['SHARED_ED_GRID'][y//128][x//128]
        if tile not in eco_cache:
            data=terrain.get((0x03e421ed,0xc2a9c48f,tile))
            if len(data)!=65556 or struct.unpack_from('>5I',data)!=(0,128,128,2,65536):raise ValueError('Unexpected regional ecology header')
            eco_cache[tile]=data[20:]
        at=((y%128)*128+x%128)*4;pixel=eco_cache[tile][at:at+4]
        return bytes([pixel[2],pixel[1],pixel[0],255])
    cache={}
    heights=[]
    # Original 8m source, sampled at 16m over the visible 8192m region.
    for y in range(513):
        for x in range(513):
            sx,sy=1536+x*2,1536+y*2
            tx,ty=sx//256,sy//256
            tile=layout['SHARED_TILE_GRID'][ty][tx]
            if tile not in cache:cache[tile]=field((0x03e421f0,0xc2a9c48f,tile))
            heights.append(struct.unpack_from('<H',cache[tile],((sy%256)*256+sx%256)*2)[0])
    manifest['terrain']=dict(file=write('region-height.u16',struct.pack('<'+'H'*len(heights),*heights)),size=513,spacing=16,origin=[-4096,-4096])
    region_eco=b''.join(eco_pixel(-4096+x*16,-4096+y*16) for y in range(512) for x in range(512))
    manifest['ecology']=dict(file=write('region-ecology.rgba',region_eco,dict(package='SimCity_RegionTerrain0.package',regionGroup='c2a9c48f',channels=['soil','forest','groundwater','opaque'])),size=512,spacing=16,origin=[-4096,-4096])
    for uid,key in zip(binding['46066281'],binding['46066280']):
        raw=gzip.decompress(ep.get((key[1],key[2],key[0])))
        state=read_state(raw)
        if state['environment'] != (0xc2a9c48f if uid==0 else sites[uid][2]):raise ValueError('Bootstrap environment mismatch')
        prefix=str(uid)
        write(prefix+'-paths.json',json.dumps(dict(curves=state['curves'],units=state['units']),separators=(',',':')).encode(),dict(tgi=[f'{v:08x}' for v in (key[1],key[2],key[0])],decompressedSha256=hashlib.sha256(raw).hexdigest(),prefixBytes=state['consumedPrefixBytes'],totalBytes=len(raw)))
        if uid==0:continue
        name,origin,environment=sites[uid]
        maps=[]
        for item in state['maps']:
            filename=f'{uid}-{item["id"]:08x}.i32'
            write(filename,struct.pack('<'+'i'*len(item['values']),*item['values']))
            maps.append(dict(id=f'{item["id"]:08x}',size=item['size'],file=filename))
        filename=write(f'{uid}-height.u16',field((0x03e421f0,environment,0x8238c400)))
        eco=b''.join(eco_pixel(origin[0]-1024+x*16,origin[1]-1024+y*16) for y in range(128) for x in range(128))
        ecology=write(f'{uid}-ecology.rgba',eco,dict(package='SimCity_RegionTerrain0.package',regionGroup='c2a9c48f',channels=['soil','forest','groundwater','opaque'],origin=[origin[0]-1024,origin[1]-1024],spacing=16))
        manifest['sites'].append(dict(uid=uid,name=name,origin=origin,environment=f'{environment:08x}',terrain=dict(file=filename,size=256,spacing=8,origin=[-1024,-1024]),ecology=dict(file=ecology,size=128,spacing=16,origin=[-1024,-1024]),maps=maps,paths=prefix+'-paths.json'))
    (output/'region.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
    return manifest

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/regions/cape-trinity')
    args=parser.parse_args(); result=recover(args.game_root,args.output)
    print(f'Recovered {result["name"]}: {len(result["sites"])} city sites, {len(result["files"])} files')
