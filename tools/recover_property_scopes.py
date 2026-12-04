"""Retain the complete installed resource-property slot census and wind example."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from dbpf import Package
from erz import Erz


def recover(root,output):
    base=Path(__file__).resolve().parents[1]
    folder=root/'SimCityUserData/EcoGame'
    latest=max(folder.glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    package=Package(latest);key=(0x08068aeb,0x40800200,0x622b9cd7);raw=package.get(key);engine=Erz(raw)
    scopes=['local','nearby','map','global']
    census={str(i):dict(operations=0,modes=Counter(),valid=Counter(),unique=Counter(),rows=[]) for i in range(7,11)}
    for identity in engine.units:
        rule=engine.unit_rule(identity)
        for op in rule['propertyOperations']:
            if op['opId'] not in range(7,11):continue
            expected=scopes[op['opId']-7]
            candidates=[scope for scope in scopes if op['data16']<len(rule['scopes'][scope])]
            if expected not in candidates:raise ValueError('Property selector does not fit its expected resource table')
            c=census[str(op['opId'])];c['operations']+=1;c['modes'][str(op['data8'])]+=1;c['valid'].update(candidates)
            if len(candidates)==1:c['unique'].update(candidates)
            c['rows'].append([rule['id'],op['byteOffset'],op['data16'],op['data8'],sum(1<<scopes.index(scope) for scope in candidates)])
    if census['9']['unique']['map']<50 or census['10']['unique']['global']<300:
        raise ValueError('Insufficient unique installed property-scope evidence')
    inputs={name:base/name for name in ['assets/rules/wind.json','assets/rules/resource-init.json',
        'assets/rules/global-bins.json','assets/regions/cape-trinity/1027-globals.json']}
    wind=json.loads(inputs['assets/rules/wind.json'].read_text(encoding='utf-8'))
    if wind['source']['sha256']!=hashlib.sha256(raw).hexdigest():raise ValueError('Installed wind library changed; refresh wind recovery first')
    ids=['f148ba4c','4456e083','c06ee7f8','e6972b5a','e6972b5b']
    rules={identity:engine.unit_rule(int(identity,16)) for identity in ids}
    resource_data=json.loads(inputs['assets/rules/resource-init.json'].read_text(encoding='utf-8'))
    game=Package(root/'SimCityData/SimCity_Game.package')
    owners={p.path.name:p for p in [package,game]}
    for tgi,source in resource_data['sources'].items():
        owner=owners.get(source['package']);key_tuple=tuple(int(part,16) for part in tgi.split(':'))
        if owner is None or hashlib.sha256(owner.get(key_tuple)).hexdigest()!=source['sha256']:
            raise ValueError('Installed resource properties changed; refresh the initializer recovery first')
    definition=resource_data['assets'][wind['asset']]
    if wind['floatProperties']!=definition['floatProperties']:raise ValueError('Wind Float map disagrees with the recovered Unit definition')
    wanted={op['resource'] for rule in rules.values() for op in rule['scopes']['local']}
    wanted.update(row['sourceResource'] for rule in rules.values() for row in rule['fromBinOperations'] if row['sourceScopeIndex']==0)
    local={}
    for layer in definition['layers']:
        if any(mapping['resource'] in wanted for rows in layer['propertyMappings'].values() for mapping in rows):
            raise ValueError('Selected local example needs additional native property initialization')
        for row in layer['declarations']:
            if row['resource'] not in wanted:continue
            amount=row['amount'] if row['amount'] is not None else 0;capacity=row['capacity']
            if any(type(v) is not int or not 0<=v<=0x7fffffff for v in [amount,capacity]):raise ValueError('Invalid original local declaration')
            old=local.get(row['resource'],dict(amount=0,capacity=0))
            local[row['resource']]=dict(resource=row['resource'],amount=max(amount,old['amount']),capacity=max(capacity,old['capacity']))
    if set(local)!=wanted or any(row['amount']>row['capacity'] for row in local.values()):raise ValueError('Missing or invalid local example bin')
    globals=json.loads(inputs['assets/rules/global-bins.json'].read_text(encoding='utf-8'))
    if globals['source']['sha256']!=hashlib.sha256(latest.read_bytes()).hexdigest():
        raise ValueError('Installed global declarations changed; refresh their recovery first')
    observed=json.loads(inputs['assets/regions/cape-trinity/1027-globals.json'].read_text(encoding='utf-8'))
    wanted_global={op['resource'] for rule in rules.values() for op in rule['scopes']['global']}
    wanted_global.update(row['sourceResource'] for rule in rules.values() for row in rule['fromBinOperations'] if row['sourceScopeIndex']==3)
    global_bins=[]
    for resource in sorted(wanted_global):
        identity=f'{resource:08x}';declarations=globals['resources'][identity];capacities={row['capacity'] for row in declarations}
        if len(capacities)!=1 or identity not in observed['amounts']:raise ValueError('Missing/conflicting original global example state')
        amount=observed['amounts'][identity];capacity=next(iter(capacities))
        if type(amount) is not int or not 0<=amount<=capacity:raise ValueError('Invalid observed global example amount')
        global_bins.append(dict(resource=resource,amount=amount,capacity=capacity,declarations=declarations))
    ui_key=(0x67771f5c,0x40464200,0x7ccc548c);ui_raw=game.get(ui_key)
    identity=re.findall(r'simcity\.kResourcePowerProduction=(\d+);',ui_raw.decode('utf-8'))
    if len(identity)!=1 or int(identity[0])!=0x3eb59739:raise ValueError('Original UI power-production identity changed')
    result=dict(format=1,source=dict(package=latest.name,tgi=':'.join(f'{n:08x}' for n in key),sha256=hashlib.sha256(raw).hexdigest()),
        scopeOrder=scopes,census=census,examples={f'{identity:08x}':engine.unit_rule(identity) for identity in [0x685099ad,0x7843f0d8,0x6cfdf716]},
        windExample=dict(asset=wind['asset'],rules=rules,floatProperties=wind['floatProperties'],
            localBins=[local[key] for key in sorted(local)],globalBins=global_bins,
            files=[dict(file=name,sha256=hashlib.sha256(path.read_bytes()).hexdigest()) for name,path in inputs.items()]),
        ui=dict(resourcePowerProduction=int(identity[0]),tgi=':'.join(f'{v:08x}' for v in ui_key),sha256=hashlib.sha256(ui_raw).hexdigest()),
        limitations=[
            'Selectors 9/map and 10/global are inferred from complete slot alignment, including hundreds of uniquely possible targets.',
            'This is structural installed-data evidence, not a new current-executable specialization trace.',
            'Only established output and equal-input/output modes are extended; other modes, keys, spatial map behavior and handlers remain guarded.',
            'The wind production chain is explicitly invoked with original selected bins; its root scheduling and other agent gates remain separate.',
            'The original amount 1440 and Float threshold 2 are retained without assigning an unverified real-world unit.'
        ])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/property-scopes-source.json')
    args=parser.parse_args();result=recover(args.game_root,args.output)
    print(json.dumps({key:dict(operations=value['operations'],unique=value['unique']) for key,value in result['census'].items()}))
