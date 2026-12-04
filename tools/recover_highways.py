"""Recover the original ordinary regional freeway's twelve visual components."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model
import textures

def recover(root,out):
    out.mkdir(parents=True,exist_ok=True)
    roads=out.parent;(roads/'textures').mkdir(exist_ok=True)
    packs=[Package(root/'SimCityData'/name) for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]
    textures.packs=packs;textures.OUT=roads/'textures';sources={};cache={}
    def flat(group,id,seen=()):
        key=(0xb1b104,group,id)
        if key in seen:raise ValueError('Cyclic original highway property')
        if key in cache:return cache[key]
        package=next((p for p in packs if key in p.index),None)
        if not package:return None
        raw=package.get(key);value=props(raw);parent=value.get('00b2cccb')
        base=(flat(parent[2] or group,parent[0],seen+(key,)) or {}) if parent else {}
        sources[':'.join(f'{v:08x}' for v in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**value};return cache[key]
    path=flat(0x40e1c400,0x017a430a);ref=path['09532375'];appearance=flat(ref[2],ref[0]);ribbons=[];sweeps=[];models={};images={}
    components=appearance['bcc53802']
    if len(components)!=12:raise ValueError('Changed ordinary freeway appearance')
    def image(id):
        name=f'{id:08x}'
        if name not in images:
            descriptor=textures.texture(id)
            if 'file' not in descriptor:raise ValueError('Missing original highway texture')
            descriptor['sha256']=hashlib.sha256((roads/descriptor['file']).read_bytes()).hexdigest();images[name]=descriptor
        return name
    for row,ref in enumerate(components):
        component=flat(ref[2],ref[0]) or flat(0x09558b7e,ref[0])
        if not component:raise ValueError('Missing ordinary freeway component')
        common=dict(row=row,component=f'{ref[0]:08x}',offset=appearance['0955882c'][row],scale=appearance['79f50f26'][row],rotation=appearance['96906170'][row])
        if '0d942bd1' in component:
            ribbons.append(dict(**common,worldSize=component['0d942bd1'],uvStart=component['0d942bcf'],uvEnd=component['0d942bd0'],texture=image(component['0e534076'][0])))
        else:
            key=component['00f9efbb'];name=f'{key[0]:08x}'
            if name not in models:
                tgi=(key[1],key[2],key[0]);package=next(p for p in packs if tgi in p.index);raw=package.get(tgi);meshes=model(raw)
                if len(meshes)!=1:raise ValueError('Unexpected freeway sweep model')
                mesh=meshes[0];models[name]={k:mesh[k] for k in ['position','uv','indices']}
                sources[':'.join(f'{v:08x}' for v in tgi)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest())
            if any(appearance[h][row] for h in ['09558828','09558829','0955882a','0955882b','0e604a97']) or not appearance['0955882d'][row] or not appearance['0955882e'][row]:
                raise ValueError('Unsupported ordinary freeway sweep interval')
            sweeps.append(dict(**common,model=name,texture=image(component['0e534076'][0]),distort=True,repeatUV=True))
    if len(ribbons)!=10 or len(sweeps)!=2:raise ValueError('Unexpected freeway component classification')
    runtime=dict(format=1,entry=0x017a430a,ribbons=ribbons,sweeps=sweeps,models=models,textures=images)
    (out/'runtime.json').write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    result=dict(**runtime,sources=sources,appearanceTables=appearance,limitations=[
        'Source component textures are resolved; appearance-table override keys remain raw evidence and are not assigned guessed material semantics.',
        'Ordinary regional freeway only; dedicated freeway bridges, rail, tunnels, traffic and native adaptive tessellation remain unfinished.',
        'Original source geometry and elevation use a bounded browser extrusion reconstruction, not a complete recovered native road renderer.'])
    (out/'catalog.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    print('Recovered',len(ribbons),'freeway ribbons,',len(sweeps),'sweeps,',len(models),'unique models')
    return result

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True)
    ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/roads/highways')
    args=ap.parse_args();recover(args.game_root,args.output)
