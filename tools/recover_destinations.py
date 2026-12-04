"""Recover commuter sink contracts, transport path filters and native bindings."""
from pathlib import Path
import argparse,hashlib,json,math
from dbpf import Package
from properties import props

def recover(root,output):
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packages=[Package(latest),Package(root/'SimCityData/SimCity_Game.package')];sources={};cache={}
    def flat(group,instance,seen=()):
        key=(0xb1b104,group,instance)
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic transport/destination inheritance')
        package=next((p for p in packages if key in p.index),None)
        if package is None:raise ValueError(f'Missing original destination property {key}')
        raw=package.get(key);value=props(raw);parent=value.get('00b2cccb');base=flat(parent[2] or group,parent[0],seen+(key,)) if parent else {}
        sources[':'.join(f'{n:08x}' for n in key)]={'package':package.path.name,'sha256':hashlib.sha256(raw).hexdigest()}
        cache[key]={**base,**value};return cache[key]
    base=Path(__file__).resolve().parents[1]/'assets';departures=json.loads((base/'rules/commuters.json').read_text(encoding='utf-8'))
    transports={};sinks={}
    known={'00b2cccb','08a20f17','0a810f28','0a810f29','0a810f2a','0b555629','0da7921b','0c7cb094','0d6727d0','0d6727d1','0e7a94ff','0e7d5f1f'}
    for rule in departures['rules'].values():
        if rule['transportId']:
            id=rule['transportId'];v=flat(0x40e0c600,id);visual=flat(0x40e1c600,id)
            resources=v.get('07e0ad23',[]);caps=v.get('07e0ad24',[]);amounts=v.get('08635e12',[0]*len(resources))
            if not len(resources)==len(caps)==len(amounts):raise ValueError('Unaligned transport bins')
            transports[f'{id:08x}']=dict(handler=v['0a31a734'][0],maxSpeed=v['0a2f86e4'],pathFilter=visual['0eb22775'][0] if '0eb22775' in visual else None,bins=[dict(resource=r[0],capacity=c,amount=a) for r,c,a in zip(resources,caps,amounts)])
        for op in rule['transports']:
            id=op['sink'];v=flat(0x40e0c500,id)
            indices=v.get('0a810f29',[]);values=v.get('0a810f2a',[]);resources=v.get('0d6727d0',[]);inverts=v.get('0d6727d1',[])
            if len(indices)!=len(values) or len(resources)!=len(inverts):raise ValueError('Unaligned native sink tests')
            if any(n<0 or n>63 for n in indices) or any(n not in [0,1] for n in values+inverts):raise ValueError('Invalid native sink flag/bin tests')
            sinks[f'{id:08x}']=dict(resource=v['0a810f28'][0] if '0a810f28' in v else None,invert=bool(v.get('0b555629',0)),connected=bool(v.get('0da7921b',0)),flagTests=[dict(bit=n,value=bool(x)) for n,x in zip(indices,values)],handlers=[r[0] for r in v.get('0c7cb094',[])],binTests=[dict(resource=r[0],invert=bool(x)) for r,x in zip(resources,inverts)],modifierResource=v.get('0e7a94ff'),modifierAmount=v.get('0e7d5f1f',0),unsupportedProperties=sorted(set(v)-known))
    bindings={}
    for asset in json.loads((base/'catalog.json').read_text(encoding='utf-8')):
        v=flat(0x40e0c000,int(asset['unitId'],16));excluded={r[0] for r in v.get('0a0209b2',[])};enabled=[];rows=[]
        for field in ['0a0209a2','0a0209a3','0a0209a4','0a0209a5']:
            for key in v.get(field,[]):
                if key[0] not in enabled and key[0] not in excluded:enabled.append(key[0])
        for id,b in [(None,v)]+[(id,flat(0x40e0c700,id)) for id in enabled]:
            ids=b.get('0a2725ce',[]);rules=b.get('0a2725cf',[]);keys=b.get('0af38802',[[0,0,0]]*len(ids))
            if not len(ids)==len(rules)==len(keys):raise ValueError('Unaligned native sink bindings')
            for sink,rule,key in zip(ids,rules,keys):
                if f'{sink[0]:08x}' in sinks:rows.append(dict(sink=f'{sink[0]:08x}',rule=f'{rule[0]:08x}',keyResource=key[0],bundle=f'{id:08x}' if id is not None else None))
        bindings[asset['id']]=rows
    result=dict(format=1,departureSource=departures['source'],transports=transports,sinks=sinks,bindings=bindings,sources=sources,limitations=['Sink capacity predicates and static base-game bindings do not implement transaction delivery or scheduling.','Nonzero capacity modifiers and unknown sink properties require additional recovery.','Bindings preserve duplicate rows; a sink ID is not a unique delivery-rule identity. Addon overrides are not resolved here.'])
    if output is None:return result
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/destinations.json');a=ap.parse_args();r=recover(a.game_root,a.output);print(json.dumps({'sinks':len(r['sinks']),'transports':len(r['transports']),'unsupported':{k:v['unsupportedProperties'] for k,v in r['sinks'].items() if v['unsupportedProperties']}}))
