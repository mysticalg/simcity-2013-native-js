"""Recover the shipped city-entry interchange, read-only."""
import argparse,hashlib,json,struct,io
from pathlib import Path
from PIL import Image
from dbpf import Package
from properties import props
from rw4 import model,sections

def recover(root,out):
    out.mkdir(parents=True,exist_ok=True)
    package=Package(root/'SimCityData/SimCity_Game.package')
    prop_key=(0xb1b104,0x40e1c000,0x30360939)
    prop_raw=package.get(prop_key);definition=props(prop_raw)
    ref=definition['00f9efbb'];key=(ref[1],ref[2],ref[0]);raw=package.get(key)
    if key!=(0x2f4e681b,0,0x30360939):raise ValueError('Unexpected interchange model binding')
    meshes=model(raw);table=sections(raw)
    if len(meshes)!=1 or len(meshes[0]['position'])!=5610*3:raise ValueError('Unexpected interchange mesh')
    images=[]
    for index,(kind,data) in enumerate(table):
        if kind!=0x20003:continue
        typ=struct.unpack_from('<I',data)[0];w,h=struct.unpack_from('<HH',data,12)
        source=struct.unpack_from('<I',data,28)[0]
        if source>=len(table) or table[source][0]!=0x10030:raise ValueError('Invalid interchange raster reference')
        blob=table[source][1]
        if typ not in [0x31545844,0x35545844]:raise ValueError('Unexpected interchange texture encoding')
        header=bytearray(128);header[:4]=b'DDS '
        struct.pack_into('<IIIIIII',header,4,124,0x81007,h,w,len(blob),0,1)
        struct.pack_into('<II4s',header,76,32,4,struct.pack('<I',typ));struct.pack_into('<I',header,108,0x1000)
        image=Image.open(io.BytesIO(header+blob));image.load();name=f'30360939-{index}.png';image.save(out/name)
        images.append(dict(section=index,file=name,width=w,height=h,encoding=f'{typ:08x}',blobSha256=hashlib.sha256(blob).hexdigest()))
    if [i['section'] for i in images]!=[11,13,15]:raise ValueError('Changed embedded interchange textures')
    mesh=meshes[0];payload={k:mesh[k] for k in ['position','normal','uv','indices']}
    geometry=b''.join(struct.pack('<'+'f'*len(mesh[k]),*mesh[k]) for k in ['position','normal','uv'])+struct.pack('<'+'H'*len(mesh['indices']),*mesh['indices'])
    (out/'30360939.bin').write_bytes(geometry)
    def receipt(k,b):return dict(package=package.path.name,tgi=[f'{v:08x}' for v in k],sha256=hashlib.sha256(b).hexdigest())
    result=dict(format=1,unit=0x30360939,model='30360939.bin',vertices=len(mesh['position'])//3,indices=len(mesh['indices']),geometryFormat='f32-position-normal-uv-u16-index-le',geometrySha256=hashlib.sha256(geometry).hexdigest(),diffuse=images[0]['file'],textures=images,
        sources=[receipt(prop_key,prop_raw),receipt(key,raw)],
        internalPaths={k:definition[k] for k in ['0cc8fe7a','0caa680d','0caa6832','0caa6841','0cb00ed8']},
        materialSections=[dict(section=i,sha256=hashlib.sha256(d).hexdigest(),bytes=len(d)) for i,(t,d) in enumerate(table) if t==0x2000b],
        limitations=['Original mesh, diffuse atlas and serialized unit transforms; browser lighting is adapted.',
            'Embedded normal/specular atlases are retained for recovery but not used by this material.',
            'Internal paths are evidence, not new simulated traffic or native turn restrictions.'])
    (out/'catalog.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    runtime={k:result[k] for k in ['format','unit','model','vertices','indices','geometryFormat','diffuse']}
    (out/'runtime.json').write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True)
    ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/roads/interchanges')
    args=ap.parse_args();r=recover(args.game_root,args.output);print('Recovered interchange',r['unit'],'with',len(r['textures']),'embedded textures')
