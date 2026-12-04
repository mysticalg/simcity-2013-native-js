"""Recover original utility-lot tree slots, resource counts and source models."""
import argparse,hashlib,json,subprocess,math
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model,sections
import textures

def recover(root,out):
    out.mkdir(parents=True,exist_ok=True)
    assets=Path(__file__).resolve().parents[1]/'assets'
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packs=[Package(latest)]+[Package(root/'SimCityData'/n) for n in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]
    cache={};sources={};definitions={};models={};requests=[]
    def flat(group,id,seen=()):
        key=(0xb1b104,group,id)
        if key in seen:raise ValueError('Cyclic tree property inheritance')
        if key in cache:return cache[key]
        pack=next(p for p in packs if key in p.index);raw=pack.get(key);v=props(raw);ref=v.get('00b2cccb')
        base=flat(ref[2] or group,ref[0],seen+(key,)) if ref else {}
        sources[':'.join(f'{v:08x}' for v in key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**v};return cache[key]
    catalog=json.loads((assets/'catalog.json').read_text(encoding='utf-8'))
    for asset in catalog:
        if asset['category'] not in ['power','water']:continue
        unit=flat(0x40e0c000,int(asset['unitId'],16));ref=unit['08e17ed7'];visual=flat(ref[2],ref[0]);groups=[]
        for group in range(13):
            ids=visual.get(f'{0x0c12ef20+group:08x}',[])
            if not ids or any(not 0x14984c68<=ref[0]<=0x14984c6b for ref in ids):continue
            if len(ids)!=1:raise ValueError('Ambiguous tree resource group')
            resource=ids[0][0];definition=flat(0x40e0c100,resource);ref=definition['0d8c29c3'];graphics=flat(ref[2],ref[0])
            part=graphics['0d8c29cf'];class_id=graphics['0c36d30d'][0];impostor=flat(0x40002d00,class_id)
            model_id=impostor['0bd62577'][part][0]
            transforms=visual.get(f'{0x0c12ef30+group:08x}',[]);slots=visual.get(f'{0x0c12ef40+group:08x}',[])
            if len(transforms)!=len(slots) or not transforms or len(set(slots))!=len(slots):raise ValueError('Invalid original tree slot table')
            for transform in transforms:
                if len(transform['matrix'])!=12 or not all(math.isfinite(v) for v in transform['matrix']):raise ValueError('Invalid tree transform')
            groups.append(dict(resource=f'{resource:08x}',part=part,model=f'{model_id:08x}',slots=slots,transforms=transforms))
            if model_id not in models:
                key=(0x2f4e681b,0,model_id);pack=next(p for p in packs if key in p.index);raw=pack.get(key);meshes=model(raw)
                if len(meshes)!=1 or not meshes[0]['uv']:raise ValueError('Unsupported original tree mesh')
                mesh=meshes[0];payload={k:mesh[k] for k in ['position','normal','uv','indices']}
                name=f'{model_id:08x}';(out/(name+'.json')).write_text(json.dumps(payload,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
                textures.packs=packs;textures.OUT=out
                texture=textures.texture(model_id) # First embedded texture: original diffuse/alpha.
                if 'file' not in texture:raise ValueError('Missing original tree diffuse')
                models[name]=dict(mesh='props/trees/'+name+'.json',texture='props/trees/'+name+'.png',
                    source=dict(package=pack.path.name,tgi=[f'{v:08x}' for v in key],sha256=hashlib.sha256(raw).hexdigest()),
                    triangles=len(mesh['indices'])//3)
        if groups:
            definitions[asset['id']]=groups;requests.append(dict(asset=asset['id'],resources=[g['resource'] for g in groups]))
    result=subprocess.run(['node',str(Path(__file__).with_name('native_prop_amounts.mjs'))],input=json.dumps(requests),capture_output=True,text=True,check=True)
    bins=json.loads(result.stdout)
    for asset,groups in definitions.items():
        for group in groups:
            group['initialBin']=bins[asset][group['resource']]
            if group['initialBin']['amount']<max(group['slots'])+1 or group['initialBin']['amount']!=group['initialBin']['capacity']:
                raise ValueError('Partial native tree population needs further slot semantics')
    result=dict(format=1,assets=definitions,models=models,sources=sources,
        seasonLookup=dict(tgi=['00b1b104','3fff0000','e085813d'],checkedPackages=[p.path.name for p in packs],presentInCheckedPackages=any((0xb1b104,0x3fff0000,0xe085813d) in p.index for p in packs)),
        resourceInitSha256=hashlib.sha256((assets/'rules/resource-init.json').read_bytes()).hexdigest(),
        limitations=['Original full initial tree bins and authored slots only; runtime bin updates are not yet projected.',
            'Original impostor source meshes are rendered as 3D instances. Lighting/alpha cutoff are browser presentation adaptations.',
            'No terrain forest scatter, native seasonal cache or original impostor atlas renderer is claimed.'])
    (out/'catalog.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    runtime=dict(format=1,assets=definitions,models={id:{k:v for k,v in definition.items() if k!='source'} for id,definition in models.items()})
    (out/'runtime.json').write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',required=True,type=Path)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/props/trees')
    args=parser.parse_args();result=recover(args.game_root,args.output);print('Recovered tree models:',len(result['models']),'utility lots:',len(result['assets']))
