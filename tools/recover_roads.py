"""Recover original path appearances and diffuse ribbons, without modifying the game."""
from pathlib import Path
import argparse,json,hashlib,math,sqlite3
from dbpf import Package
from properties import props
import textures
from PIL import Image

def recover(root,out):
    out.mkdir(parents=True,exist_ok=True);(out/'textures').mkdir(exist_ok=True)
    packs=[Package(root/'SimCityData'/name) for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]
    textures.packs=packs;textures.OUT=out/'textures'
    registry=sqlite3.connect(Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite')
    names={i&0xffffffff:n for i,n in registry.execute('select id,name from Instances')}
    sources={};cache={};image_cache={}
    def flat(group,instance,seen=()):
        if (group,instance) in seen:raise ValueError('Cyclic road property inheritance')
        key=(0x00b1b104,group,instance)
        if key in cache:return cache[key]
        for package in packs:
            if key in package.index:break
        else:return None
        raw=package.get(key);value=props(raw);parent=value.get('00b2cccb');base={}
        if parent:base=flat(parent[2],parent[0],seen+((group,instance),)) or (flat(group,parent[0],seen+((group,instance),)) if parent[2]==0 else None) or {}
        sources[':'.join(f'{v:08x}' for v in key)]={'package':package.path.name,'sha256':hashlib.sha256(raw).hexdigest()}
        cache[key]={**base,**value};return cache[key]
    def at(value,key,index,default):
        values=value.get(key,[])
        return values[index] if index<len(values) else default
    def image(instance):
        if instance not in image_cache:
            descriptor=textures.texture(instance)
            if 'file' not in descriptor:raise ValueError('Road diffuse is not an image')
            image_cache[instance]=descriptor
        return image_cache[instance]
    catalog={'paths':{},'textures':{},'sources':sources,'limitations':['Model sweeps, junctions, retaining-wall geometry, normal maps and original road shaders remain incomplete.','Road pricing and placement/terrain grading are not recovered by these appearances.']}
    ids=[0x82e62ca6,0x173e62c1,0x6f3f4505,0x61dc7636,0x13e5fc33,0x22a85851,0xf8900236,0xe5ce83a6,0xf6f599e2,0x0984f4ed,0x6fb8287e]
    for instance in ids:
        path=flat(0x40e1c400,instance)
        if not path or '09532375' not in path:raise ValueError('Missing original road path')
        key=path['09532375'];appearance=flat(key[2],key[0]);ribbons=[];unsupported=[]
        pending=[(appearance,[0.,0.,0.],[1.,1.,1.],0)]
        while pending:
            value,parent_offset,parent_scale,depth=pending.pop()
            if depth>8:raise ValueError('Road appearance nesting exceeds bound')
            for index,component in enumerate(value.get('bcc53802',[])):
                if component[0]==0:continue
                c=flat(component[2],component[0]) or (flat(key[2],component[0]) if component[2]==0 else None)
                if not c:
                    unsupported.append({'component':component,'reason':'unresolved component/model'});continue
                if c.get('0d942bce')==0xc7ee8594:continue
                local=at(value,'0955882c',index,[0.,0.,0.]);sc=at(value,'79f50f26',index,[1.,1.,1.])
                offset=[parent_offset[j]+local[j]*parent_scale[j] for j in range(3)];scale=[parent_scale[j]*sc[j] for j in range(3)]
                rotation=at(value,'96906170',index,[0.,0.,0.])
                if c.get('bcc53802'):
                    if any(rotation):unsupported.append({'component':component,'reason':'rotated nested appearance'});continue
                    pending.append((c,offset,scale,depth+1));continue
                if '0d942bd1' not in c or '0e534076' not in c:
                    unsupported.append({'component':component,'reason':'model sweep or non-ribbon'});continue
                texture=c['0e534076'][0];descriptor=image(texture);catalog['textures'][f'{texture:08x}']=descriptor
                ribbon=dict(component=f'{component[0]:08x}',offset=offset,scale=scale,rotation=rotation,worldSize=c['0d942bd1'],uvStart=c.get('0d942bcf',[0.,0.]),uvEnd=c.get('0d942bd0',[1.,1.]),texture=f'{texture:08x}')
                # The tram rail ribbons bank one degree about their along axis.
                # Keep tall retaining-wall ribbons and other rotations guarded.
                if abs(rotation[0])>1e-5 or abs(rotation[2])>1e-5 or abs(rotation[1])>1.01:
                    unsupported.append({'component':component,'reason':'rotated/upright ribbon','ribbon':ribbon});continue
                ribbons.append(ribbon)
        half=max((abs(r['offset'][0])+abs(r['worldSize'][0]*r['scale'][0])/2 for r in ribbons),default=0)
        catalog['paths'][f'{instance:08x}']=dict(name=names.get(instance,f'{instance:08x}'),appearance=key,ribbons=ribbons,surfaceWidth=half*2,unsupported=unsupported)
    for instance,descriptor in catalog['textures'].items():
        descriptor['sha256']=hashlib.sha256((out/descriptor['file']).read_bytes()).hexdigest()
    # A clean, unmarked area of the original roadway atlas, without recolouring.
    atlas=catalog['textures']['a855c9a1'];tile=out/'textures/junction-asphalt.png'
    with Image.open(out/atlas['file']) as original:
        if original.size!=(1024,64):raise ValueError('Original road atlas dimensions changed')
        original.crop((0,0,64,64)).save(tile,optimize=True)
    catalog['textures']['junction-asphalt']=dict(file='textures/junction-asphalt.png',width=64,height=64,sha256=hashlib.sha256(tile.read_bytes()).hexdigest())
    street_tile=out/'textures/junction-street.png'
    with Image.open(out/atlas['file']) as original:
        original.crop((832,0,864,64)).save(street_tile,optimize=True)
    catalog['textures']['junction-street']=dict(file='textures/junction-street.png',width=32,height=64,sha256=hashlib.sha256(street_tile.read_bytes()).hexdigest())
    catalog['junctionSurface']=dict(texture='junction-asphalt',streetTexture='junction-street',streetEntries=['13e5fc33'],streetSource=dict(atlas='a855c9a1',atlasSha256=atlas['sha256'],rectangle=[832,0,864,64]),roadTexture='a855c9a1',preserveTextures=['9842b1a9'],period=[4,6],source=dict(atlas='a855c9a1',atlasSha256=atlas['sha256'],rectangle=[0,0,64,64]),limitations=['Browser-derived junction openings and convex corner patches, not recovered native turn meshes, signals or lane restrictions.'])
    buildable={0x13e5fc33,0x22a85851,0xf8900236,0xe5ce83a6,0x82e62ca6,0x0984f4ed,0x6fb8287e};menus=[]
    for package in packs:
        for menu_key in package.index:
            if menu_key[:2]!=(0xb1b104,0x09878a01):continue
            raw=package.get(menu_key);value=props(raw);ref=value.get('d13bb4a6')
            if ref and ref[0] in buildable:
                menus.append(dict(pathEntry=f'{ref[0]:08x}',title=value.get('0a09f5fa'),
                                  source=dict(package=package.path.name,tgi=':'.join(f'{n:08x}' for n in menu_key),sha256=hashlib.sha256(raw).hexdigest())))
    if {row['pathEntry'] for row in menus}!={f'{n:08x}' for n in buildable}:raise ValueError('Missing native ordinary road menu reference')
    (out/'tool-menus.json').write_text(json.dumps(dict(format=1,pathReferenceProperty='d13bb4a6',menus=menus),indent=2)+'\n',encoding='utf-8',newline='\n')
    (out/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf-8',newline='\n')
    return catalog

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',type=Path,required=True);parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/roads')
    args=parser.parse_args();result=recover(args.game_root,args.output)
    print(json.dumps({key:{'ribbons':len(p['ribbons']),'width':p['surfaceWidth'],'unsupported':len(p['unsupported'])} for key,p in result['paths'].items()}))
