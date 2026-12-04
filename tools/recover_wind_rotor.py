"""Recover the original upper turbine model, clip and packed-axis shader."""
import argparse,collections,hashlib,json,re,struct
from pathlib import Path
from PIL import Image
from dbpf import Package
from properties import props
from rw4 import model,sections
from rw4_animation import read_clip
import textures

def recover(root,assets):
    packs=[Package(root/'SimCityData'/n) for n in ['SimCity_Game.package','SimCity_App.package','SimCity_Graphics.package']]
    sources={}
    def flat(group,id,seen=()):
        key=(0xb1b104,group,id)
        if key in seen:raise ValueError('Cyclic rotor property inheritance')
        p=next(p for p in packs if key in p.index);raw=p.get(key);v=props(raw);ref=v.get('00b2cccb')
        base=flat(ref[2] or group,ref[0],seen+(key,)) if ref else {}
        sources[':'.join(f'{v:08x}' for v in key)]=dict(package=p.path.name,sha256=hashlib.sha256(raw).hexdigest())
        return {**base,**v}
    visual=flat(0x40e1c000,0xd552c1f3)
    def graphics(field):
        ref=visual[field];return flat(ref[2],ref[0])
    rotor=graphics('0e691bc2');combined=graphics('0f10d7cf')
    def raw_model(id):
        key=(0x2f4e681b,0,id);pack=next(p for p in packs if key in p.index);raw=pack.get(key)
        return raw,dict(package=pack.path.name,tgi=[f'{v:08x}' for v in key],sha256=hashlib.sha256(raw).hexdigest())
    rotor_id=rotor['00f9efbb'][0];raw,receipt=raw_model(rotor_id);meshes=model(raw);s=sections(raw)
    if len(meshes)!=1:raise ValueError('Unsupported rotor mesh count')
    mast_raw,_=raw_model(visual['00f9efbb'][0]);combined_raw,combined_receipt=raw_model(combined['00f9efbb'][0])
    def vertices(meshes):
        result=collections.Counter()
        for m in meshes:
            p=m['position'];result.update(struct.pack('<3f',*p[i:i+3]) for i in range(0,len(p),3))
        return result
    if vertices(model(mast_raw))+vertices(meshes)!=vertices(model(combined_raw)):
        raise ValueError('Native combined model does not verify rotor assembly coordinates')
    header=struct.unpack_from('<10I',next(d for t,d in s if t==0x20009));vh=struct.unpack_from('<7I',s[header[9]][1]);vf=s[vh[0]][1];vb=s[vh[6]][1]
    count,stride=struct.unpack_from('<H',vf,12)[0],struct.unpack_from('>H',vf,14)[0]
    declarations=[(*struct.unpack_from('>HHH',vf,25+k*12),vf[31+k*12]) for k in range(count)]
    axis=next(offset for offset,kind,usage,index in declarations if (kind,usage,index)==(5,5,1))
    centre=next(offset for offset,kind,usage,index in declarations if (kind,usage,index)==(7,5,2))
    if len(vb)<stride*vh[3]:raise ValueError('Truncated rotor vertices')
    meshes[0]['axisAnim']=[v for i in range(vh[3]) for v in struct.unpack_from('<4B',vb,i*stride+axis)]
    meshes[0]['centerAngle']=[v for i in range(vh[3]) for v in struct.unpack_from('<4h',vb,i*stride+centre)]
    textures.packs=packs;textures.OUT=assets/'textures'
    for mesh in meshes:
        bindings={}
        for slot,id in mesh['textures'].items():
            existing=assets/'textures'/f'{id}.png'
            if existing.exists():
                with Image.open(existing) as image:bindings[slot]=dict(file='textures/'+existing.name,width=image.width,height=image.height)
            else:bindings[slot]=textures.texture(int(id,16))
        mesh['textures']=bindings
    filename=f'models/{rotor_id:08x}.json'
    (assets/filename).write_text(json.dumps(meshes,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    # Section addresses are absolute for animation-name/info pointers.
    records=[];number=struct.unpack_from('<I',raw,32)[0];table=struct.unpack_from('<I',raw,48)[0]
    for i in range(number):
        offset,_,size,_,_,kind=struct.unpack_from('<6I',raw,table+i*24)
        if kind==0x70001:records.append((offset,raw[offset:offset+size]))
    if len(records)!=1:raise ValueError('Unsupported rotor clip count')
    base,payload=records[0];clip=read_clip(payload,base)
    animation_table=next(d for t,d in s if t==0xff0001)
    if struct.unpack_from('<2I',animation_table)!=(0x800000,1):raise ValueError('Unsupported rotor animation table')
    clip_id,clip_section=struct.unpack_from('<2I',animation_table,8)
    if s[clip_section][0]!=0x70001:raise ValueError('Invalid rotor animation reference')
    app=packs[1];key=(0x0469a3f7,0x40212002,2);shader=app.get(key);parts=[];helpers=[]
    for prefix in [b'float3 rotateQ(',b'float4 unpackAxisAnim(',b'float4 unpackTransAngle(',b'void animMorphRot(']:
        bodies=[]
        for match in re.finditer(re.escape(prefix),shader):
            start=match.start();opening=shader.index(b'{',start);depth=1;end=opening+1
            while depth:
                depth+=(shader[end]==123)-(shader[end]==125);end+=1
            bodies.append((start,shader[start:end]))
        if not bodies or len({body for _,body in bodies})!=1:raise ValueError('Ambiguous original axis helper')
        start,body=bodies[0];parts.append(body.decode('ascii'));helpers.append(dict(name=prefix.decode(),offset=start,bytes=len(body),sha256=hashlib.sha256(body).hexdigest()))
    glsl='\n\n'.join(parts).replace('\r\n','\n')
    for a,b in [('float4','vec4'),('float3','vec3'),('float2','vec2')]:glsl=glsl.replace(a,b)
    glsl=glsl.replace('sincos(halfTheta,s,c);','s=sin(halfTheta);c=cos(halfTheta);')
    folder=assets/'animations';folder.mkdir(exist_ok=True)
    (folder/'axis-animation.glsl').write_text(glsl+'\n',encoding='utf-8',newline='\n')
    fingerprint=hashlib.sha256(b''.join(sorted(v for v,n in vertices(model(combined_raw)).items() for _ in range(n)))).hexdigest()
    evidence=dict(controllerProperties={field:visual.get(field) for field in ['0840f516','0ce1fa3c','0d369188','0d3785b3']},assemblyFingerprint=fingerprint,glslSha256=hashlib.sha256((glsl+'\n').encode()).hexdigest(),format=1,asset='d552c1f3-5dc95780',propertySources=sources,model=receipt,
        combinedModel=combined_receipt,combinedVerticesEqualParts=True,clipId=f'{clip_id:08x}',clip=clip,
        clipPayload=dict(base=base,bytes=len(payload),sha256=hashlib.sha256(payload).hexdigest()),
        shader=dict(package=app.path.name,tgi=[f'{v:08x}' for v in key],sha256=hashlib.sha256(shader).hexdigest(),helpers=helpers),
        limitations=['Native geometry and explicit-phase shader deformation; automatic native phase control is not established.',
            'The retained run clip is a bounded interval, not proof of a continuous looping rotation.'])
    (folder/'wind-turbine.json').write_text(json.dumps(evidence,indent=2)+'\n',encoding='utf-8',newline='\n')
    runtime=dict(format=1,asset=evidence['asset'],model=filename,shader='animations/axis-animation.glsl')
    (folder/'wind-turbine-runtime.json').write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    return evidence,payload

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',required=True,type=Path)
    args=parser.parse_args();evidence,_=recover(args.game_root,Path(__file__).resolve().parents[1]/'assets')
    print('Recovered rotor clip:',evidence['clipId'],'seconds:',evidence['clip']['length'])
