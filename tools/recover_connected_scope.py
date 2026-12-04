"""Match complete literal connected-unit operand tables to their compiled selector."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from dbpf import Package
from erz import Erz
from recover_event_evidence import fnv


def recover(root,output):
    folder=root/'SimCityUserData/EcoGame'
    source=Package(folder/'HeroesAndVillains-Scripts_257365692.package')
    compiled=Package(folder/'HeroesAndVillains-Scripts_277156632.package')
    key=next(k for k in compiled.index if k[0]==0x08068aeb)
    raw=compiled.get(key);reader=Erz(raw)
    matches=[];rules={}
    for tgi in sorted(source.index):
        if tgi[0]!=0x08068aec:continue
        text_raw=source.get(tgi);text=text_raw.decode('utf-8-sig').replace('\r\n','\n')
        for block in re.finditer(r'^unitRule\s+(\w+)[^\n]*\n(.*?)^end\s*$',text,re.M|re.S):
            name,body=block.groups();identity=fnv(name)
            if identity not in reader.units:continue
            rule=reader.unit_rule(identity)
            if rule['raw'][1]!=0x80000000:continue
            commands=re.findall(r'^[ \t]*connected\b[^\n]*',body,re.M)
            literal=list(re.finditer(r'^[ \t]*connected\s+(\w+)\s+(in|out|atLeast|is)\s+(\d+)[ \t]*(?:#.*)?$',body,re.M))
            if not commands or len(commands)!=len(literal):continue
            operations=[];lines=[]
            for match in literal:
                resource,mode,count=match.groups();count=int(count)
                input_amount,output_amount={'in':(count,0),'out':(0,count),'atLeast':(count,count),'is':(count,-count-1)}[mode]
                operations.append(dict(resource=fnv(resource),input=input_amount,output=output_amount))
                lines.append(dict(resource=resource,mode=mode,count=count,sourceLine=text[:block.start(2)+match.start()].count('\n')+1))
            if rule['scopes']['nearby']!=operations:continue
            matches.append(dict(rule=rule['id'],name=name,flags=rule['raw'][1],commands=lines,operations=operations,
                source=dict(package=source.path.name,tgi=':'.join(f'{v:08x}' for v in tgi),sha256=hashlib.sha256(text_raw).hexdigest())))
            rules[rule['id']]=rule
    if len(matches)<5 or not {'in','out','atLeast'} <= {line['mode'] for match in matches for line in match['commands']}:
        raise ValueError('Insufficient complete original connected-unit operand matches')
    base=Path(__file__).resolve().parents[1]
    wind_path=base/'assets/rules/wind.json';wind=json.loads(wind_path.read_text(encoding='utf-8'))
    latest=max(folder.glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    main=Package(latest);main_key=(0x08068aeb,0x40800200,0x622b9cd7)
    main_source=dict(package=latest.name,tgi=':'.join(f'{v:08x}' for v in main_key),sha256=hashlib.sha256(main.get(main_key)).hexdigest())
    if wind['source']['sha256']!=main_source['sha256']:
        raise ValueError('Installed main rules changed; refresh the original wind recovery first')
    secondary_path=base/'assets/rules/secondary-units.json';secondary=json.loads(secondary_path.read_text(encoding='utf-8'))
    resource_path=base/'assets/rules/resource-init.json';resources=json.loads(resource_path.read_text(encoding='utf-8'))
    plant='b5923139-a8a8d19e';turbine='d552c1f3-5dc95780'
    game=Package(root/'SimCityData/SimCity_Game.package');ui_key=(0x67771f5c,0x40464200,0x7ccc548c)
    ui_raw=game.get(ui_key);ui_text=ui_raw.decode('utf-8');identities={}
    for name in ['kResourceIDPowerToTransmit','kResourceIDPeakPower']:
        found=re.findall(r'simcity\.'+name+r'=(\d+);',ui_text)
        if len(found)!=1:raise ValueError('Missing/ambiguous original peak-power UI identity')
        identities[name]=int(found[0])
    if identities['kResourceIDPowerToTransmit']!=wind['rules']['61f012d8']['scopes']['local'][0]['resource'] or identities['kResourceIDPeakPower']!=wind['rules']['61f012d8']['fromBinOperations'][0]['sourceResource']:
        raise ValueError('Original peak-power resource identities changed')
    child=secondary['assets'][plant]['secondary']
    if len(child)!=1 or child[0]['unitId']!=secondary['assets'][turbine]['unitId'] or child[0]['connected'] is not True or child[0]['chance']!=1:
        raise ValueError('Unsupported original deterministic wind connection')
    selected={op['resource'] for op in wind['rules']['61f012d8']['scopes']['local']}
    def selected_bins(asset):
        bins={}
        for layer in resources['assets'][asset]['layers']:
            if any(row['resource'] in selected for rows in layer['propertyMappings'].values() for row in rows):
                raise ValueError('Selected connection fixture needs additional property initialization')
            for row in layer['declarations']:
                if row['resource'] not in selected:continue
                row_capacity=row['capacity'];row_amount=row['amount'] if row['amount'] is not None else 0
                if any(type(value) is not int or value<0 or value>0x7fffffff for value in [row_capacity,row_amount]):
                    raise ValueError('Unsupported selected connection declaration')
                previous=bins.get(row['resource'],dict(capacity=0,amount=0))
                capacity=max(previous['capacity'],row_capacity);amount=max(previous['amount'],row_amount)
                if not 0<=amount<=capacity<=0x7fffffff:raise ValueError('Unsupported connection fixture declaration')
                bins[row['resource']]=dict(resource=row['resource'],amount=amount,capacity=capacity)
        if set(bins)!=selected:raise ValueError('Missing original connection fixture resource')
        return [bins[key] for key in sorted(bins)]
    result=dict(format=1,flag=0x80000000,compiledSource=dict(package=compiled.path.name,
        tgi=':'.join(f'{v:08x}' for v in key),sha256=hashlib.sha256(raw).hexdigest()),matches=matches,rules=rules,
        identities=dict(ids=identities,source=dict(package=game.path.name,tgi=':'.join(f'{v:08x}' for v in ui_key),sha256=hashlib.sha256(ui_raw).hexdigest())),
        currentMainSource=main_source,windExample=dict(plant=plant,turbine=turbine,rule=wind['rules']['61f012d8'],source=wind['source'],
            selectedBins={plant:selected_bins(plant),turbine:selected_bins(turbine)},
            files=[dict(file=p.relative_to(base).as_posix(),sha256=hashlib.sha256(p.read_bytes()).hexdigest()) for p in [wind_path,secondary_path,resource_path]]),
        limitations=['Only complete literal connected operand tables are matched across the two installed revisions.',
            'The implementation binds exactly one reciprocal source link. Multi-target native traversal, aggregation and ordering are not inferred.',
            'Source construction topology is not full initializer events, active state, scheduler, sink notifications or live city simulation.',
            'The wind rule is explicitly invoked as a separate accounting leaf; its relation to other scheduled/event roots is retained rather than guessed.',
            'No road-derived module connection, automatic dispatch, timer or city save is introduced.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/connected-scope-source.json')
    args=parser.parse_args();result=recover(args.game_root,args.output)
    print('Complete connected-unit literal matches:',len(result['matches']))
