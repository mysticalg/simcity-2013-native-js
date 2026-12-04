"""Recover readable createAgent options and the original Paris load prototype."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from dbpf import Package
from erz import Erz
from properties import props
from recover_event_evidence import fnv


def receipt(package, key, raw):
    return dict(package=package.path.name, tgi=':'.join(f'{v:08x}' for v in key),
                sha256=hashlib.sha256(raw).hexdigest())


def recover(root, output):
    folder=root/'SimCityUserData/EcoGame'
    matches=[]
    for stem, revision in [('HeroesAndVillains',277156632),('SimCityDLCParis',276985846)]:
        source=Package(folder/f'{stem}-Scripts_257365692.package')
        compiled=Package(folder/f'{stem}-Scripts_{revision}.package')
        key=next(k for k in compiled.index if k[0]==0x08068aeb)
        raw=compiled.get(key); engine=Erz(raw)
        for tgi in sorted(source.index):
            if tgi[0]!=0x08068aec:continue
            text_raw=source.get(tgi);text=text_raw.decode('utf-8-sig').replace('\r','')
            for block in re.finditer(r'^unitRule\s+(\w+)[^\n]*\n(.*?)^end\s*$',text,re.M|re.S):
                commands=list(re.finditer(r'^[ \t]*options\s+-createAgent\s+(\w+)[ \t]*$',block[2],re.M))
                if not commands:continue
                if len(commands)!=1:raise ValueError('Ambiguous original agent creation')
                command=commands[0];identity=fnv(block[1]);entry=fnv(command[1])
                rule=engine.unit_rule(identity)
                if rule['raw'][34]!=entry or rule['transportId']!=entry:
                    raise ValueError('Readable createAgent target does not match compiled transport identity')
                matches.append(dict(name=block[1],entryName=command[1],source=receipt(source,tgi,text_raw),
                    sourceLine=text[:block.start(2)+command.start()].count('\n')+1,
                    compiledSource=receipt(compiled,key,raw),command=command[0].strip(),rule=rule,
                    readableCommands=[line.strip() for line in block[2].splitlines() if line.strip() and not line.lstrip().startswith('#')]))
    if len(matches)!=4:raise ValueError('Original createAgent command set changed')
    selected=next(row for row in matches if row['name']=='PoliceLotR1_LoadFrenchPatrolCar')
    rule=selected['rule'];entry=rule['transportId']
    if (rule['raw'][1]!=0x02000000 or rule['transports'] or rule['handlerId'] or
        rule['minApply']!=1 or rule['maxApply']!=1 or rule['agentTests']):
        raise ValueError('Original Paris creation boundary changed')
    paris=Package(folder/'SimCityDLCParis-Scripts_276985846.package')
    main=Package(max(folder.glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])))
    packages=[paris,main,Package(root/'SimCityData/SimCity_Game.package')]
    sources={}
    def flat(key, seen=()):
        if key in seen:raise ValueError('Cyclic original transport inheritance')
        package=next((p for p in packages if key in p.index),None)
        if package is None:raise ValueError(f'Missing original transport property {key}')
        raw=package.get(key);value=props(raw);parent=value.get('00b2cccb')
        inherited=flat((0xb1b104,parent[2] or key[1],parent[0]),seen+(key,)) if parent else {}
        sources[':'.join(f'{v:08x}' for v in key)]=receipt(package,key,raw)
        return {**inherited,**value}
    key=(0xb1b104,0x47efc600,entry);value=flat(key)
    resources=value['07e0ad23'];caps=value['07e0ad24'];amounts=value.get('08635e12',[0]*len(resources))
    if not len(resources)==len(caps)==len(amounts) or not resources:
        raise ValueError('Invalid or empty original Paris transport prototype')
    prototype=dict(handler=value['0a31a734'][0],bins=[dict(resource=r[0],amount=a,capacity=c)
        for r,a,c in zip(resources,amounts,caps)],maxSpeed=value['0a2f86e4'])
    if len({row['resource'] for row in prototype['bins']})!=len(resources) or any(
        type(row[k]) is not int or row[k]<0 or row[k]>0x7fffffff
        for row in prototype['bins'] for k in ['amount','capacity']):
        raise ValueError('Invalid original transaction bins')
    if any(row['amount']>row['capacity'] for row in prototype['bins']):
        raise ValueError('Original transport amount exceeds capacity')
    # A transport load rule is not the original reachability/dispatch gate.
    if rule['scopes']['nearby']!=[dict(resource=fnv('PatrolPoint'),input=0,output=4)] or rule['scopes']['global']!=[
        dict(resource=fnv('FrenchPatrolCarEnabled'),input=1,output=1)]:
        raise ValueError('Original compiled patrol load operands changed')
    declarations=[]
    for key in sorted(paris.index):
        if key[0]!=0xb1b104:continue
        raw=paris.get(key);fields=props(raw)
        for index,identity in enumerate(fields.get('0a8df590',[])):
            if identity[0]!=fnv('FrenchPatrolCarEnabled'):continue
            declarations.append(dict(resource=identity[0],capacity=fields['0a8df591'][index],
                amount=fields['0a8df592'][index],index=index,source=receipt(paris,key,raw)))
    if len(declarations)!=1 or declarations[0]['amount']!=0 or declarations[0]['capacity']!=0x7fffffff:
        raise ValueError('Original Paris enabled counter declaration changed')
    engine=Erz(paris.get(next(k for k in paris.index if k[0]==0x08068aeb)))
    lifecycle={name:engine.unit_rule(fnv(name)) for name in [
        'FrenchPoliceLot_EnableFrenchPatrolCarOnCreate','FrenchPoliceLot_DisableFrenchPatrolCarOnDestroy']}
    main_key=(0x08068aeb,0x40800200,0x622b9cd7);main_raw=main.get(main_key)
    dispatch=Erz(main_raw).unit_rule(int(rule['onSuccessRule'],16))
    result=dict(format=1,matches=matches,selectedRule=rule['id'],
        transports={f'{entry:08x}':prototype},prototypeSources=sources,
        globalDeclarations=declarations,lifecycle=lifecycle,
        dispatchRule=dispatch,dispatchSource=receipt(main,main_key,main_raw),
        identities=dict(PatrolPoint=fnv('PatrolPoint'),FrenchPatrolCarEnabled=fnv('FrenchPatrolCarEnabled')),
        limitations=[
            'Four readable createAgent identities match compiled records; surrounding revision equivalence is not assumed.',
            'The compiled Paris load output is four; its readable tuning variable is retained, not recompiled or assumed current.',
            'Only the selected original declared-prototype creation/load boundary is executed.',
            'Native transaction pool slots, handler admission, dispatch, destinations, movement, cancellation and cleanup remain separate.',
            'The preceding connected-unit rule still requires two reachability tests and is not bypassed in city gameplay.'
        ])
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/agent-creation-source.json')
    args=parser.parse_args();result=recover(args.game_root,args.output)
    print(json.dumps(dict(matches=len(result['matches']),prototypes=len(result['transports']),selected=result['selectedRule'])))
