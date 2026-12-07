"""Recover the attached day/night workplace capacity-registration chains."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from erz import Erz

def recover(root,output):
    base=Path(__file__).resolve().parents[1]/'assets/rules';initial_raw=(base/'resource-init.json').read_bytes();initial=json.loads(initial_raw)
    roots=['5ec841a2','1352cc9e'];assets={}
    for asset,definition in initial['assets'].items():
        bindings=[dict(bundle=layer['bundle'],field=field,rule=f'{ref[0]:08x}')for layer in definition['layers']for field,refs in layer['ruleRegistrations'].items()for ref in refs if f'{ref[0]:08x}'in roots]
        if bindings:assets[asset]=bindings
    package=Package(max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])))
    compiled=package.get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(compiled);pending=[int(r,16)for r in roots];rules={}
    while pending:
        identity=pending.pop()
        if identity in (0,0xffffffff)or f'{identity:08x}'in rules:continue
        if len(rules)>=4096:raise ValueError('Worker registration graph exceeds recovery bound')
        rule=engine.unit_rule(identity);rules[rule['id']]=rule;pending.extend(int(rule[k],16)for k in ['onSuccessRule','onFailRule'])
    result=dict(format=1,source=dict(package=package.path.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(compiled).hexdigest()),initializationSha256=hashlib.sha256(initial_raw).hexdigest(),roots=roots,assets=assets,rules=dict(sorted(rules.items())),limitations=['Attached workplace day/night registration chains, including property-specialized zero-base outputs.','Caller owns native scheduling, OpenForBusiness flag state and connected-unit topology.','Registration is not job arrival, employment completion or a rendered journey.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/worker-registrations.json');a=p.parse_args();r=recover(a.game_root,a.output);print('Recovered',len(r['assets']),'workplaces and',len(r['rules']),'registration rules')
