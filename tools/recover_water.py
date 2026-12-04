"""Recover original water behavior registrations, rule chains and rate properties."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from erz import Erz
from recover_resource_init import recover as recover_init

def recover(root,output):
    definitions=recover_init(root,None)
    asset=definitions['assets']['bbf240b9-bbf240b9'];layer=next(l for l in asset['layers'] if l['bundle']=='a8d0e850')
    package=Package(max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])))
    key=(0x08068aeb,0x40800200,0x622b9cd7);raw=package.get(key);e=Erz(raw)
    pending=[ref[0] for rows in layer['ruleRegistrations'].values() for ref in rows];rules={}
    while pending:
        id=pending.pop()
        if id in [0,0xffffffff] or f'{id:08x}' in rules:continue
        if len(rules)>=1024:raise ValueError('Water graph exceeds extraction bound')
        rule=e.unit_rule(id);rules[rule['id']]=rule
        if not rule['transports']:pending.extend(int(rule[k],16) for k in ['onSuccessRule','onFailRule'])
    result=dict(format=1,source=dict(package=package.path.name,tgi=':'.join(f'{x:08x}' for x in key),sha256=hashlib.sha256(raw).hexdigest()),asset='bbf240b9-bbf240b9',bundle='a8d0e850',registrations=layer['ruleRegistrations'],floatProperties=asset['floatProperties'],propertySources=definitions['sources'],rules=dict(sorted(rules.items())),limitations=['One installed base-game water bundle; not the entire utility system.','Registration categories and raw event slots are preserved, not treated as periodic roots.','Graph traversal stops at transport creation. Initializer events, active state, map access, delivery and scheduling phase remain incomplete.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/water.json');a=p.parse_args();r=recover(a.game_root,a.output);print(json.dumps(dict(rules=len(r['rules']),registrations=r['registrations'])))
