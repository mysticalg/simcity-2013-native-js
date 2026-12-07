"""Recover original W1 arrival continuations and all bound catalogue operands."""
import argparse, hashlib, json
from pathlib import Path
from dbpf import Package
from erz import Erz
from properties import props

def recover(root,output):
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packages=[Package(latest),Package(root/'SimCityData/SimCity_Game.package')];sources={};cache={}
    def flat(group,identity,seen=()):
        key=(0xb1b104,group,identity)
        if key in seen:raise ValueError('Cyclic original worker properties')
        if key in cache:return cache[key]
        pack=next(p for p in packages if key in p.index);raw=pack.get(key);v=props(raw,metadata=True);ref=v.get('00b2cccb',{}).get('value')
        sources[':'.join(f'{n:08x}'for n in key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**(flat(ref[2]or group,ref[0],seen+(key,))if ref else {}),**v};return cache[key]
    base=Path(__file__).resolve().parents[1]/'assets';bindings=json.loads((base/'rules/destinations.json').read_text(encoding='utf-8'))['bindings']
    for asset,sink,rule in [('b5923139-a8a8d19e','1bb6f93b','79efca71'),('2c59d37e-e5bc6ecd','f880afab','5102fdfa')]:
        if not any(row['sink']==sink and row['rule']==rule for row in bindings[asset]):raise ValueError('Original worker binding changed')
    catalog=json.loads((base/'catalog.json').read_text(encoding='utf-8'))
    selected={asset['id']:[row for row in bindings.get(asset['id'],[])if row['sink']in ['1bb6f93b','f880afab']]for asset in catalog}
    selected={asset:rows for asset,rows in selected.items()if rows}
    key=(0x08068aeb,0x40800200,0x622b9cd7);raw=packages[0].get(key);engine=Erz(raw);roots=sorted(set(['79efca71','5102fdfa','c8d1eeea']+[row['rule']for rows in selected.values()for row in rows]));pending=list(roots);rules={};boundaries=[]
    while pending:
        identity=pending.pop()
        if identity in ['00000000','ffffffff']or identity in rules:continue
        if len(rules)>=1024:raise ValueError('Worker arrival closure exceeds bound')
        rule=engine.unit_rule(int(identity,16));rules[identity]=rule
        if rule['transports']:boundaries.append(identity)
        else:pending.extend([rule['onSuccessRule'],rule['onFailRule']])
    assets={}
    for asset in catalog:
        if asset['id']not in selected:continue
        typed=flat(0x40e0c000,int(asset['unitId'],16))
        assets[asset['id']]=dict(floatProperties={k:r['value']for k,r in typed.items()if r['type']==13 and not r['flags']&0x30},keyProperties={k:r['value']for k,r in typed.items()if r['type']==32 and not r['flags']&0x30})
    result=dict(format=1,source=dict(package=latest.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(raw).hexdigest()),roots=roots,rules=dict(sorted(rules.items())),transportBoundaries=sorted(boundaries),assets=assets,bindings=selected,propertySources=sources,
        limitations=['Exact W1 workplace/home arrival and immediate post-arrival continuations. Stops at transport actions, not a completed return journey.',
        'Invocation, selected destination, bound transaction, flags, alias state and global inventories remain actual caller inputs. Extraction does not establish road admission, actor movement, city scheduling or runtime addons.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/worker-arrivals.json');a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered',len(r['rules']),'original W1 arrival records')
