"""Recover original ordinary railway track ribbons, preserving unresolved parts."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props

def recover(root,out):
    import textures
    out.mkdir(parents=True,exist_ok=True);roads=out.parent;(roads/'textures').mkdir(exist_ok=True)
    packs=[Package(root/'SimCityData'/n) for n in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]
    textures.packs=packs;textures.OUT=roads/'textures';sources={};cache={};images={};ribbons=[];unsupported=[];tables={}
    def flat(group,id,seen=()):
        key=(0xb1b104,group,id)
        if key in seen:raise ValueError('Cyclic original railway property')
        if key in cache:return cache[key]
        package=next((p for p in packs if key in p.index),None)
        if not package:return None
        raw=package.get(key);v=props(raw);ref=v.get('00b2cccb');base=flat(ref[2] or group,ref[0],seen+(key,)) if ref else {}
        sources[':'.join(f'{n:08x}' for n in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**(base or {}),**v};return cache[key]
    def image(id):
        name=f'{id:08x}'
        if name not in images:
            d=textures.texture(id)
            if 'file' not in d:raise ValueError('Missing original railway atlas')
            d['sha256']=hashlib.sha256((roads/d['file']).read_bytes()).hexdigest();images[name]=d
        return name
    path=flat(0x40e1c400,0x7b7a0394);ref=path['09532375'];appearance=flat(ref[2],ref[0])
    def visit(value,transforms,ancestors,row_path):
        if len(ancestors)>8:raise ValueError('Excessive original railway component depth')
        tables[row_path or 'root']=value
        components=value.get('bcc53802',[])
        def at(h,i,default):
            rows=value.get(h,[])
            if rows and len(rows)!=len(components):raise ValueError('Misaligned original railway component column')
            return rows[i] if rows else default
        for i,key in enumerate(components):
            row=(row_path+'/' if row_path else '')+str(i)
            component=flat(key[2],key[0]) or flat(ref[2],key[0]);fallback=at('09558827',i,None)
            if component is None and fallback:component=flat(fallback[2],fallback[0])
            chain=transforms+[dict(offset=at('0955882c',i,[0.,0.,0.]),scale=at('79f50f26',i,[1.,1.,1.]),rotation=at('96906170',i,[0.,0.,0.]))]
            if not component:
                unsupported.append(dict(row=row,component=key,reason='Unresolved original component/model',fallback=fallback));continue
            if key[0] in ancestors:raise ValueError('Cyclic original railway compound')
            if component.get('bcc53802'):
                visit(component,chain,ancestors+[key[0]],row);continue
            if '0d942bd1' not in component:
                unsupported.append(dict(row=row,component=key,fallback=fallback,transforms=chain,reason='Foundation model sweep and compound roll require further native recovery'));continue
            texture=component.get('0e534076')
            if not texture:
                unsupported.append(dict(row=row,component=key,reason='No component diffuse declaration; appearance-table material resolution remains unverified',appearanceTexture=at('0a49aea4',i,None)));continue
            ribbons.append(dict(row=row,component=f'{key[0]:08x}',transforms=chain,worldSize=component['0d942bd1'],uvStart=component.get('0d942bcf',[0.,0.]),uvEnd=component.get('0d942bd0',[1.,1.]),texture=image(texture[0])))
    visit(appearance,[],[],'')
    if [r['row'] for r in ribbons]!=['3/0','3/1','3/2','3/3'] or len(unsupported)!=4:raise ValueError('Changed original ordinary railway appearance')
    runtime=dict(format=1,entry=0x7b7a0394,ribbons=ribbons,sweeps=[],models={},textures=images)
    (out/'runtime.json').write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    document=dict(**runtime,sources=sources,unsupported=unsupported,appearanceTables=tables,limitations=[
        'Four original visible track ribbons only; foundation sweeps and two unresolved material rows are retained, not fabricated.',
        'Bilinear terrain draping is not used; authored 3D regional curves retain their elevation.',
        'Nested affine placement and eight-metre tessellation are browser renderer reconstruction, not complete recovered native extrusion code.',
        'Rail bridges, tunnels, trains, stations, signals, transactions and the native simulation scheduler remain unfinished.'])
    (out/'catalog.json').write_text(json.dumps(document,indent=2)+'\n',encoding='utf-8',newline='\n')
    print('Recovered',len(ribbons),'rail track ribbons,',len(images),'atlases;',len(unsupported),'unresolved rows retained')
    return document

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True)
    ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/roads/railways')
    args=ap.parse_args();recover(args.game_root,args.output)
