"""Recover actual residential map declarations, Unit regions and site buffers."""
import argparse,hashlib,json,struct
from pathlib import Path
from dbpf import Package
from properties import props

def recover(game,repository,output):
    latest=max((game/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packages=[Package(latest),Package(game/'SimCityData/SimCity_Game.package')];cache={};sources={}
    def flat(group,identity):
        key=(0xb1b104,group,identity)
        if key not in cache:
            package=next(p for p in packages if key in p.index);raw=package.get(key);value=props(raw);parent=value.get('00b2cccb');base=flat(parent[2]or group,parent[0])if parent else{}
            cache[key]={**base,**value};sources[':'.join(f'{x:08x}'for x in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest())
        return cache[key]
    creation_path=repository/'assets/rules/residential-create.json';creation=json.loads(creation_path.read_text());initial=json.loads((repository/'assets/rules/resource-init.json').read_text());ids=sorted({op['resource']for rule in creation['rules'].values()for op in rule['scopes']['map']});maps={}
    for identity in ids:
        value=flat(0x40e0c200,identity);capacity=value.get('07e0ae01')
        if not isinstance(capacity,int)or not 0<=capacity<=0x7fffffff:raise ValueError('Missing actual map capacity')
        maps[f'{identity:08x}']=dict(resource=identity,capacity=capacity,definition=value)
    assets={}
    for identity,profile in creation['assets'].items():
        regions=[None]*4;layers=[]
        for layer in initial['assets'][identity]['layers']:
            value=flat(0x40e0c000,int(profile['unit'],16))if layer['core']else flat(0x40e0c700,int(layer['bundle'],16));changes=[]
            for slot in range(4):
                vector=value.get(f'{0x09486fd0+slot:08x}');scalar=value.get(f'{0x09486fc0+slot:08x}')
                if vector is not None:regions[slot]=[x*.5 for x in vector];changes.append(dict(slot=slot,property=f'{0x09486fd0+slot:08x}',value=vector))
                elif scalar is not None:regions[slot]=[scalar,0];changes.append(dict(slot=slot,property=f'{0x09486fc0+slot:08x}',value=scalar))
            if changes:layers.append(dict(bundle=layer['bundle'],changes=changes))
        if any(region is None or region[1]!=0 or region[0]not in [2,4,8,16]for region in regions):raise ValueError('Unvalidated residential map region family')
        assets[identity]=dict(regions=regions,origins=layers)
    script=flat(0x40800200,0x622b9cd7);play_area=script['07e0ac05'][0];bounds=script['0d4ae7fe'];sites=[];selected=json.loads((repository/'assets/rules/city-global-resources.json').read_text())
    for site in selected['sites']:
        globals_path=repository/'assets'/site['file'];global_snapshot=json.loads(globals_path.read_text());folder=globals_path.parent;region=json.loads((folder/'region.json').read_text());uid=int(globals_path.name.split('-')[0]);definition=next(row for row in region['sites']if row['uid']==uid);fields=[]
        for identity in ids:
            key=f'{identity:08x}';row=next(row for row in definition['maps']if row['id']==key);path=folder/row['file'];raw=path.read_bytes();count=row['size']**2
            if len(raw)!=count*4:raise ValueError('Original map buffer length differs')
            values=struct.unpack('<'+'i'*count,raw)
            fields.append(dict(resource=identity,width=row['size'],height=row['size'],file=path.relative_to(repository/'assets').as_posix(),sha256=hashlib.sha256(raw).hexdigest(),total=str(sum(values))))
        sites.append(dict(key=site['key'],sourceSha256=global_snapshot['source']['decompressedSha256'],fields=fields))
    result=dict(format=1,source=dict(creationSha256=hashlib.sha256(creation_path.read_bytes()).hexdigest(),package=latest.name),resources=ids,maps=maps,assets=assets,playArea=play_area,bounds=bounds,sites=sites,sources=sources,nativeImplementation=dict(capacityRead='006174a0 -> entry+10',capacityCopy='0061774a -> map+4',revisionZero='00617406',playCell='005e90b2..005e9144',unitRegion='005cbae0',circle='00604790',mapLookup='00616330',unlimitedEligibility='006163a0',unlimitedWrite='00616530',limitedEligibility='006167a0',limitedWrite='006169d0'),limitations=['Selected original fields and all original site bootstrap buffers; bootstrap is for fresh city construction only.','Existing original bootstrap parser verifies each serialized map total equals its cell sum before exporting these buffers.','The selected residential regions are scalar circles; unsupported rectangle/rotated region families are not replaced by circles.','Whole map action effects require actual owned/persisted fields, source-correct world placement and event observers.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--repository',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--output',required=True,type=Path);a=p.parse_args();r=recover(a.game_root,a.repository,a.output);print(json.dumps(dict(assets=len(r['assets']),maps=len(r['maps']),sites=len(r['sites']))))
