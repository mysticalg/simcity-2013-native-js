"""Match explicit readable continuations against installed compiled branch fields."""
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
    raw=compiled.get(key);engine=Erz(raw);matches=[]
    for tgi in sorted(source.index):
        if tgi[0]!=0x08068aec:continue
        text_raw=source.get(tgi);text=text_raw.decode('utf-8-sig').replace('\r','')
        for block in re.finditer(r'^unitRule\s+(\w+)[^\n]*\n(.*?)^end\s*$',text,re.M|re.S):
            identity=fnv(block[1])
            if identity not in engine.units:continue
            rule=engine.unit_rule(identity);branches=[]
            for command in re.finditer(r'^[ \t]*(chain|onSuccess|onFail)\s+(\w+)[ \t]*$',block[2],re.M):
                kind,target=command.groups();target_id=f'{fnv(target):08x}'
                fields=['onSuccessRule','onFailRule'] if kind=='chain' else ['onSuccessRule' if kind=='onSuccess' else 'onFailRule']
                slots=[18 if field=='onSuccessRule' else 22 for field in fields]
                if any(rule[field]!=target_id or rule['raw'][slot]!=1 for field,slot in zip(fields,slots)):continue
                branches.append(dict(command=command[0].strip(),kind=kind,targetName=target,target=target_id,
                    sourceLine=text[:block.start(2)+command.start()].count('\n')+1,fields=fields,counts=[rule['raw'][slot] for slot in slots]))
            if branches:
                matches.append(dict(name=block[1],rule=rule['id'],byteOffset=rule['byteOffset'],branches=branches,
                    source=dict(package=source.path.name,tgi=':'.join(f'{v:08x}' for v in tgi),sha256=hashlib.sha256(text_raw).hexdigest())))
    if len(matches)<10 or {branch['kind'] for match in matches for branch in match['branches']}!={'chain','onSuccess','onFail'}:
        raise ValueError('Insufficient original literal continuation matches')
    selected=[0x24f13c03,0xfafb955a,0x6cb6500e,0x0a183f84]
    result=dict(format=1,compiledSource=dict(package=compiled.path.name,tgi=':'.join(f'{v:08x}' for v in key),sha256=hashlib.sha256(raw).hexdigest()),
        matches=matches,rules={f'{identity:08x}':engine.unit_rule(identity) for identity in selected},
        limitations=[
            'Only explicit single-target readable commands with count one are matched; macros and compound commands are not inferred.',
            'Source/compiled revisions are compared per matched branch, not assumed globally identical.',
            'The executor follows immediate resource/control continuations in an explicit context, not a root scheduler or handler dispatcher.',
            'Unsupported rules, missing targets, non-single continuation counts and the work bound stop execution with a partial trace.',
            'A chain may have completed earlier writes before stopping; no speculative rollback or bypass is introduced.'
        ])
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/unit-chain-source.json')
    args=parser.parse_args();result=recover(args.game_root,args.output)
    print(json.dumps(dict(matches=len(result['matches']),branches=sum(len(m['branches']) for m in result['matches']))))
