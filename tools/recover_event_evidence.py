"""Compare literal original ArgScript events with installed compiled records."""
import argparse, hashlib, json, re
from pathlib import Path
from dbpf import Package
from erz import Erz

def fnv(name):
    result=0x811c9dc5
    for byte in name.lower().encode():result=((result*0x01000193)&0xffffffff)^byte
    return result

def recover(root, output):
    folder=root/'SimCityUserData/EcoGame'
    source=Package(folder/'HeroesAndVillains-Scripts_257365692.package')
    compiled=Package(folder/'HeroesAndVillains-Scripts_277156632.package')
    key=next(k for k in compiled.index if k[0]==0x08068aeb)
    raw=compiled.get(key);reader=Erz(raw);matches=[]
    for tgi in source.index:
        if tgi[0]!=0x08068aec:continue
        text_raw=source.get(tgi);text=text_raw.decode('utf-8-sig')
        for block in re.finditer(r'^unitRule\s+(\w+)[^\n]*\n(.*?)^end\s*$',text,re.M|re.S):
            name,body=block.groups();id=fnv(name)
            if id not in reader.units:continue
            events=reader.unit_rule(id)['successEvents']
            lines=list(re.finditer(r'^[ \t]*successEvent\s+(\w+)\s+(\w+)([^\n]*)',body,re.M))
            if len(lines)!=len(events):continue # No cross-version equivalence assumption.
            for match,event in zip(lines,events):
                kind,value,tail=match.groups();options=tail.split('#',1)[0].split()
                expected=({'uiEvent':(0x84,0)}.get(kind) if not options else
                          ((2,4) if kind=='alert' and options==['-clear'] else None))
                if expected is None:continue
                if (event['type'],event['flags'],event['value'],event['parameter'])!=(*expected,fnv(value),0xffffffff):
                    raise ValueError('Named original event does not match compiled bytes: '+name)
                at=event['poolOffset']
                matches.append(dict(rule=f'{id:08x}',name=name,eventName=value,kind=kind,options=options,
                    aecTgi=[f'{v:08x}' for v in tgi],aecSha256=hashlib.sha256(text_raw).hexdigest(),
                    sourceLine=text[:block.start(2)+match.start()].count('\n')+1,
                    event=event,bytesHex=reader.pool[at:at+12].hex()))
    if not matches or {row['kind'] for row in matches}!={'uiEvent','alert'}:
        raise ValueError('Missing independent named event samples')
    game=Package(root/'SimCityData/SimCity_Game.package')
    ui_key=(0x67771f5c,0x8792243b,0x2a99c945);ui=game.get(ui_key)
    if not re.search(rb'kAlertTypeHelpWanted\s*=\s*0x66682a6d',ui,re.I):
        raise ValueError('Installed HelpWanted alert identity changed')
    alert=dict(name='AlertHelpWanted',id='66682a6d',source=dict(package=game.path.name,
        tgi=[f'{v:08x}' for v in ui_key],sha256=hashlib.sha256(ui).hexdigest()))
    result=dict(format=1,workerAlert=alert,textPackage=source.path.name,compiledSource=dict(package=compiled.path.name,
        tgi=[f'{v:08x}' for v in key],sha256=hashlib.sha256(raw).hexdigest()),matches=matches,
        limitations=['Text and compiled resources are different installed revisions; only exact named event matches are retained.',
            'Plain uiEvent and alert -clear are identified. Other event types/flags/parameters remain unsupported by execution.',
            'Matching event records does not prove the surrounding rules or complete DLC behavior are unchanged.'])
    output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/events.json')
    args=parser.parse_args();result=recover(args.game_root,args.output);print('Verified named event matches:',len(result['matches']))
