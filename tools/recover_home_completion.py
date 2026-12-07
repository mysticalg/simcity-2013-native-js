"""Recover residential move-in intake bindings and unbound continuations.

The historical filename and root/sink API are retained for compatibility.
These roots do not represent an OnCreate or construction-finished callback.
"""
import argparse, hashlib, json
from pathlib import Path
from dbpf import Package
from erz import Erz
from properties import props

def recover(root,output):
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packages=[Package(latest),Package(root/'SimCityData/SimCity_Game.package')]; cache={}; sources={}
    def flat(group,identity,seen=()):
        key=(0xb1b104,group,identity)
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic residential property inheritance')
        package=next(p for p in packages if key in p.index);raw=package.get(key);value=props(raw,metadata=True)
        parent=value.get('00b2cccb',{}).get('value');base=flat(parent[2]or group,parent[0],seen+(key,))if parent else {}
        sources[':'.join(f'{v:08x}'for v in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**value};return cache[key]
    # Actual attached intake rules have wealth-specific roots and
    # density-specific sinks. Match those recovered roots, then retain each
    # original sink rather than assigning the W1/D2 sink to every home.
    roots=[0xed171d40,0xed171d43,0xed171d42]
    base=Path(__file__).resolve().parents[1]/'assets'; assets={};sink_ids=set()
    for asset in json.loads((base/'catalog.json').read_text(encoding='utf-8')):
        typed=flat(0x40e0c000,int(asset['unitId'],16));unit={k:r['value']for k,r in typed.items()}
        excluded={r[0]for r in unit.get('0a0209b2',[])};enabled=[];bindings=[]
        for field in ['0a0209a2','0a0209a3','0a0209a4','0a0209a5']:
            for ref in unit.get(field,[]):
                if ref[0]not in excluded and ref[0]not in enabled:enabled.append(ref[0])
        for bundle,value in [(None,unit)]+[(i,{k:r['value']for k,r in flat(0x40e0c700,i).items()})for i in enabled]:
            sinks=value.get('0a2725ce',[]);rules=value.get('0a2725cf',[]);keys=value.get('0af38802',[[0,0,0]]*len(sinks))
            if not len(sinks)==len(rules)==len(keys):raise ValueError('Unaligned native completion bindings')
            for sink,rule,key in zip(sinks,rules,keys):
                if rule[0]in roots:
                    if asset['category']!='r':raise ValueError('Unexpected nonresidential completion binding')
                    sink_ids.add(sink[0])
                    bindings.append(dict(bundle=f'{bundle:08x}'if bundle is not None else None,sink=f'{sink[0]:08x}',rule=f'{rule[0]:08x}',keyResource=key[0]))
        if bindings:assets[asset['id']]=dict(bindings=bindings,floatProperties={k:r['value']for k,r in typed.items()if r['type']==13 and r['flags']&0x30==0},keyProperties={k:r['value']for k,r in typed.items()if r['type']==32 and r['flags']&0x30==0})
    sink={k:r['value']for k,r in flat(0x40e0c500,0xbbaad3d0).items()}
    sinks={f'{identity:08x}':{k:r['value']for k,r in flat(0x40e0c500,identity).items()}for identity in sorted(sink_ids)}
    compiled=packages[0].get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(compiled);pending=list(roots);rules={};bound=[]
    while pending:
        identity=pending.pop()
        if identity in (0,0xffffffff)or f'{identity:08x}'in rules:continue
        if len(rules)>=4096:raise ValueError('Completion graph exceeds recovery bound')
        rule=engine.unit_rule(identity);rules[rule['id']]=rule
        if rule['raw'][1]==0x01000000:
            bound.append(rule['id']);pending.append(int(rule['onFailRule'],16))
        else:pending.extend(int(rule[k],16)for k in ['onSuccessRule','onFailRule'])
    result=dict(format=1,role='residential-move-in-intake',source=dict(package=latest.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(compiled).hexdigest()),root='ed171d40',sink=sink,roots=[f'{identity:08x}'for identity in roots],sinks=sinks,assets=assets,rules=dict(sorted(rules.items())),unboundBranches=sorted(bound),sources=sources,limitations=['Original attached residential move-in intake bindings across catalogue wealth/density variants; these are not OnCreate, construction-finished callbacks or periodic refill roots.','Legacy filename and root/sink fields retain the W1/D2 API; callers must resolve each asset binding and its own sink definition.','The sinks require genuine Vacant and EnoughDesirability state and exclude UnderConstruction and Foundation. The browser grown timer does not establish these predicates or justify intake dispatch.','Continuation closure only for an explicitly absent bound transaction. Bound construction forwarding branches require a real transaction.','Caller must supply genuine incoming-resident dispatch, inventories, flags, event consumers and transaction binding. Recovery does not create a city population or enable traffic.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/home-completion.json');a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered',len(r['assets']),'residential intake bindings and',len(r['rules']),'unbound continuation records')
