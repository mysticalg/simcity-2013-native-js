"""Recover original worker departure records and residential role capacities."""
from pathlib import Path
import argparse, hashlib, json
from dbpf import Package
from properties import props
from erz import Erz

def recover(root,output):
    package=Package(max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])))
    key=next(k for k in package.index if k[0]==0x08068aeb);data=package.get(key);erz=Erz(data)
    sources={};cache={}
    def flat(group,instance,seen=()):
        k=(0xb1b104,group,instance)
        if k in cache:return cache[k]
        if k in seen:raise ValueError('Cyclic residential properties')
        raw=package.get(k);value=props(raw);parent=value.get('00b2cccb')
        base=flat(parent[2] or group,parent[0],seen+(k,)) if parent else {}
        sources[':'.join(f'{v:08x}' for v in k)]={'package':package.path.name,'sha256':hashlib.sha256(raw).hexdigest()}
        cache[k]={**base,**value};return cache[k]
    roots=[0x07a49947,0x2e5c8ce0,0xe9fc4c3d];rules={};pending=list(roots)
    while pending:
        rid=pending.pop()
        if f'{rid:08x}' in rules or rid in [0,0xffffffff]:continue
        if len(rules)>128:raise ValueError('Departure graph exceeds expected bound')
        rule=erz.unit_rule(rid);rules[rule['id']]=rule
        if not rule['transports']:
            pending.extend(int(rule[k],16) for k in ['onSuccessRule','onFailRule'])
    roles={}
    catalog=json.loads((Path(__file__).resolve().parents[1]/'assets/catalog.json').read_text(encoding='utf-8'))
    for asset in catalog:
        if asset['category']!='r':continue
        value=flat(0x40e0c000,int(asset['unitId'],16))
        role={name:value[prop] for name,prop in [('population','0a7917cb'),('workers','0e33502e'),('shoppers','0e335022'),('children','0a7917cc')]}
        if role['workers']+role['shoppers']!=role['population']:raise ValueError('Unexpected native residential role capacities')
        roles[asset['id']]=role
    flag_rules=[0x203f0385,0x6ae5fc34,0x6be5fda4,0x6de6008f]
    for rid in flag_rules:rules[f'{rid:08x}']=erz.unit_rule(rid)
    result=dict(format=1,source=dict(package=package.path.name,tgi=':'.join(f'{v:08x}' for v in key),sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),unitRuleCount=erz.unit_count),roots=[f'{v:08x}' for v in roots],flagRules=[f'{v:08x}' for v in flag_rules],rules=rules,residentialRoles=roles,propertySources=sources,limitations=['Static departure graph stops at the first transport-bearing rule; this is not a complete commuter cycle.','Only the first local-control block is interpreted. Remaining control words are retained without interpretation; execution rejects nonzero remainder words.','Property specialization, dynamic bin quantities, agent eligibility, sinks, trip scheduling and actual motion remain incomplete.','Residential role values are capacities, not proof of dispatched or employed workers.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/commuters.json');a=ap.parse_args();r=recover(a.game_root,a.output);print(json.dumps({'departureRecords':len(r['rules']),'residentialAssets':len(r['residentialRoles'])}))
