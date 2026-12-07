"""Recover ordered bin declarations and property mappings; do not invent runtime state."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from properties import props

def recover(root,output):
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packages=[Package(latest),Package(root/'SimCityData/SimCity_Game.package')];cache={};sources={}
    def flat(group,id,seen=()):
        key=(0xb1b104,group,id)
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic bin property inheritance')
        package=next((p for p in packages if key in p.index),None)
        if package is None:raise ValueError('Missing original bin definition '+str(key))
        raw=package.get(key);v=props(raw);parent=v.get('00b2cccb');base=flat(parent[2] or group,parent[0],seen+(key,)) if parent else {}
        sources[':'.join(f'{x:08x}' for x in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**v};return cache[key]
    assets={};keyid=lambda v:v[0] if isinstance(v,list) else v
    for asset in json.loads((Path(__file__).resolve().parents[1]/'assets/catalog.json').read_text(encoding='utf-8')):
        unit=flat(0x40e0c000,int(asset['unitId'],16));excluded={x[0] for x in unit.get('0a0209b2',[])};ids=[]
        for field in ['0a0209a2','0a0209a3','0a0209a4','0a0209a5']:
            for ref in unit.get(field,[]):
                if ref[0] not in ids and ref[0] not in excluded:ids.append(ref[0])
        layers=[]
        for id,v in [(None,unit)]+[(id,flat(0x40e0c700,id)) for id in ids]:
            resources=v.get('07e0ad23',[]);caps=v.get('07e0ad24',[]);amounts=v.get('08635e12')
            if len(resources)!=len(caps) or (amounts is not None and len(amounts)!=len(resources)):raise ValueError('Unaligned bin declaration')
            bindings={}
            for name,fields in [('capacity',['0a6fe749','0a6fe74a','0a6fe74d']),('amount',['0a6fe74b','0a6fe74c','0a6fe74e'])]:
                rs,ps=v.get(fields[0],[]),v.get(fields[1],[]);multipliers=v.get(fields[2])
                if len(rs)!=len(ps) or (multipliers is not None and len(multipliers)!=len(rs)):raise ValueError('Unaligned property bin mapping')
                bindings[name]=[dict(resource=keyid(resource),property=keyid(prop),unitValue=unit.get(f'{keyid(prop):08x}'),unitValueIsFloat=isinstance(unit.get(f'{keyid(prop):08x}'),float),multiplier=multipliers[i] if multipliers is not None else None) for i,(resource,prop) in enumerate(zip(rs,ps))]
                inverse=v.get('0ae26620')if name=='amount'else None
                if inverse is not None:
                    if len(inverse)!=len(rs):raise ValueError('Unaligned native bin inversion column')
                    for row,invert in zip(bindings[name],inverse):row['invert']=bool(invert)
            layers.append(dict(bundle=f'{id:08x}' if id is not None else None,core=id is None,declarations=[dict(resource=keyid(resource),capacity=caps[i],amount=amounts[i] if amounts is not None else None) for i,resource in enumerate(resources)],propertyMappings=bindings,ruleRegistrations={f'{field:08x}':v[f'{field:08x}'] for field in [*range(0x08080d58,0x08080d5b),*range(0x08327d48,0x08327d5d)] if f'{field:08x}' in v}))
        assets[asset['id']]=dict(unit=asset['unitId'],excludedBundles=[f'{x:08x}' for x in sorted(excluded)],layers=layers,floatProperties={k:v for k,v in unit.items() if isinstance(v,float)})
    result=dict(format=1,assets=assets,sources=sources,limitations=['Ordered static base-game declarations, not initialized live bins.','Core property mappings are retained as evidence; the native ordinary-bundle override stage skips core mappings.','Null amounts/multipliers mean the column is absent, not a guessed numeric default.','Declaration merge, property multiplier/inversion, initializer events, addon overrides and runtime state remain to be implemented.'])
    if output is None:return result
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/resource-init.json');a=p.parse_args();r=recover(a.game_root,a.output);print(json.dumps(dict(assets=len(r['assets']),sources=len(r['sources']),layers=sum(len(x['layers']) for x in r['assets'].values()))))
