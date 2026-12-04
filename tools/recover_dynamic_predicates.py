"""Match bounded original atMost/atLeast bin-reference commands to compiled modes."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from dbpf import Package
from erz import Erz
from recover_event_evidence import fnv


def recover(root, output):
    folder=root/'SimCityUserData/EcoGame'
    def compiled(name):
        package=Package(folder/name)
        key=next(k for k in package.index if k[0]==0x08068aeb)
        raw=package.get(key)
        return Erz(raw),dict(package=name,tgi=':'.join(f'{n:08x}' for n in key),sha256=hashlib.sha256(raw).hexdigest())
    def text(name,instance):
        package=Package(folder/name)
        keys=[k for k in package.index if k[0]==0x08068aec and k[2]==instance]
        if len(keys)!=1:raise ValueError('Missing/ambiguous original dynamic-predicate source')
        raw=package.get(keys[0])
        return raw.decode('utf-8-sig').replace('\r\n','\n'),dict(package=name,tgi=':'.join(f'{n:08x}' for n in keys[0]),sha256=hashlib.sha256(raw).hexdigest())
    hero,hero_source=compiled('HeroesAndVillains-Scripts_277156632.package')
    hero_text,hero_text_source=text('HeroesAndVillains-Scripts_257365692.package',0x573ad901)
    macro=re.search(r'^define VillainBase_TestFullOfCriminals\(\s*criminalType\s*\)(.*?)^enddef\s*$',hero_text,re.M|re.S)
    if not macro:raise ValueError('Original predicate macro changed')
    template=re.search(r'^[ \t]*unitRule (VillainBase_ConvertToHenchmen_TestMax_&\{criminalType\})\s*\n(.*?)^[ \t]*end\s*$',macro[1],re.M|re.S)
    args=re.findall(r'^create VillainBase_TestFullOfCriminals\(\s*(\w+)\s*\)[ \t]*$',hero_text,re.M)
    if not template or len(args)!=8 or len(set(args))!=8:raise ValueError('Unsupported original macro expansion')
    commands=[line.strip() for line in template[2].splitlines() if line.strip()]
    if commands!=['applyCount 1','global Temp atMost DrVuHenchman_Max@local','onSuccess VillainBase_ClearTemp','onFail VillainBase_UseAbsenteeSpot_&{criminalType}']:
        raise ValueError('Original dynamic atMost template changed')
    cases=[]
    for argument in args:
        name=template[1].replace('&{criminalType}',argument)
        rule=hero.unit_rule(fnv(name))
        expected=dict(sourceScopeIndex=0,readRemainingCapacity=False,targetScopeIndex=3,writeMode=3,
                      targetOperationIndex=0,sourceResource=fnv('DrVuHenchman_Max'),rawSourceFlags=0,rawTargetFlags=0x33)
        if rule['scopes']['global']!=[dict(resource=fnv('Temp'),input=0,output=-1000000)] or rule['fromBinOperations']!=[expected] or any(rule['scopes'][s] for s in ['local','nearby','map']) or rule['onSuccessRule']!=f'{fnv("VillainBase_ClearTemp"):08x}' or rule['onFailRule']!=f'{fnv("VillainBase_UseAbsenteeSpot_"+argument):08x}':
            raise ValueError('Expanded atMost command does not match compiled record')
        start=rule['raw'][11]
        cases.append(dict(kind='atMost',name=name,macro='VillainBase_TestFullOfCriminals',argument=argument,
            source=hero_text_source,compiledSource=hero_source,commands=[line.replace('&{criminalType}',argument) for line in commands],
            dynamicBytes=hero.pool[start:start+8].hex(),rule=rule))
    paris,paris_source=compiled('SimCityDLCParis-Scripts_276985846.package')
    paris_text,paris_text_source=text('SimCityDLCParis-Scripts_257365692.package',0x2fb4aff8)
    name='PoliceLotR1_SendOutFrenchPatrol'
    block=re.search(r'^unitRule '+name+r'\s*\n(.*?)^end\s*$',paris_text,re.M|re.S)
    command='connected NeighborTotalCells atLeast CriminalsIncarcerated@local'
    if not block or command not in [line.strip() for line in block[1].splitlines()]:raise ValueError('Original dynamic atLeast command changed')
    rule=paris.unit_rule(fnv(name))
    expected=dict(sourceScopeIndex=0,readRemainingCapacity=False,targetScopeIndex=1,writeMode=4,
                  targetOperationIndex=0,sourceResource=fnv('CriminalsIncarcerated'),rawSourceFlags=0,rawTargetFlags=0x41)
    if rule['fromBinOperations']!=[expected] or rule['scopes']['nearby'][0]!=dict(resource=fnv('NeighborTotalCells'),input=999999,output=999999):
        raise ValueError('Literal atLeast command does not match compiled record')
    start=rule['raw'][11]
    cases.append(dict(kind='atLeast',name=name,source=paris_text_source,compiledSource=paris_source,
        commands=[command],dynamicBytes=paris.pool[start:start+8].hex(),rule=rule))
    latest=max(folder.glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    main,main_source=compiled(latest.name)
    globals={f'{identity:08x}':main.global_rule(identity) for identity in main.globals
             if any(row['writeMode'] in [3,4] for row in main.global_rule(identity)['fromBinOperations'])}
    counts={kind:dict(sorted(Counter(row['writeMode'] for identity in entries for row in read(identity)['fromBinOperations']).items()))
            for kind,entries,read in [('unit',main.units,main.unit_rule),('global',main.globals,main.global_rule)]}
    base=Path(__file__).resolve().parents[1]
    declaration_path=base/'assets/rules/global-bins.json'
    observation_path=base/'assets/regions/cape-trinity/1027-globals.json'
    declarations=json.loads(declaration_path.read_text(encoding='utf-8'))
    observations=json.loads(observation_path.read_text(encoding='utf-8'))
    bins=[]
    for identity in [0x22762f92,0x71cb8478,0x79cb90f6]:
        key=f'{identity:08x}'
        rows=declarations['resources'][key]
        capacities={row['capacity'] for row in rows}
        if len(capacities)!=1 or key not in observations['amounts']:
            raise ValueError('Missing/ambiguous original predicate fixture state')
        capacity=next(iter(capacities));amount=observations['amounts'][key]
        if not 0<=amount<=capacity<=0x7fffffff:raise ValueError('Invalid original predicate fixture amount')
        bins.append(dict(resource=identity,amount=amount,capacity=capacity))
    example=dict(bins=bins,sources=[dict(file=path.relative_to(base).as_posix(),sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        for path in [declaration_path,observation_path]])
    result=dict(format=1,cases=cases,mainSource=main_source,mainModeCounts=counts,globalRules=globals,
        globalExample=example,
        limitations=['Only one known single-parameter macro is expanded; no general ArgScript compiler is claimed.',
            'Installed text and compiled revisions differ; the selected operand rows and macro branches are matched explicitly.',
            'Mode 3 writes -(N+1) as an exclusive bound; mode 4 writes N to both operands. INT_MIN encoding remains guarded.',
            'Patrol scheduling, connected-unit dispatch and its original agent tests are retained and remain unsupported by execution.',
            'Global rules share the serialized substitution primitive; explicit execution does not reproduce their scheduler or city producers.',
            'No automatic traffic, utility delivery, timer or city save is introduced.'])
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/dynamic-predicates-source.json')
    args=parser.parse_args();result=recover(args.game_root,args.output)
    print(json.dumps(dict(cases=len(result['cases']),globalRules=len(result['globalRules']),modes=result['mainModeCounts'])))
