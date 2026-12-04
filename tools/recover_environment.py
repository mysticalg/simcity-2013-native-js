"""Recover the original environment bundle's seven registered global rules."""
from pathlib import Path
import argparse,hashlib,json,re
from dbpf import Package
from properties import props
from erz import Erz

def recover(root,output):
    source=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    package=Package(source);key=(0x08068aeb,0x40800200,0x622b9cd7);raw=package.get(key);reader=Erz(raw)
    bundle_key=(0xb1b104,0x40e0c700,0x1978ff2c);bundle_raw=package.get(bundle_key);bundle=props(bundle_raw)
    ids=[ref[0] for ref in bundle['0a989afa']]
    ui=Package(root/'SimCityData/SimCity_Game.package');ui_key=(0x67771f5c,0x40464200,0x7ccc548c);ui_raw=ui.get(ui_key)
    names={};resources={ref[0] for ref in bundle['0a8df590']}
    for name,value in re.findall(rb'(kResourceID\w+)\s*=\s*(\d+)',ui_raw):
        if int(value) in resources:names[name.decode()]=f'{int(value):08x}'
    for name,identity in {'kResourceIDWindSpeed':'66e9b6bc','kResourceIDWindDirection':'3136055a',
                          'kResourceIDEnvNumActiveRainStorm':'005f13b8','kResourceIDEnvNumClouds':'ce7bff0f'}.items():
        if names.get(name)!=identity:raise ValueError('Original environment resource identity changed')
    wind_rules=[f'{identity:08x}' for identity in reader.globals
                if any(op['resource'] in (0x66e9b6bc,0x3136055a) for op in reader.global_rule(identity)['operations'])]
    result=dict(format=1,source=dict(package=source.name,tgi=':'.join(f'{n:08x}' for n in key),sha256=hashlib.sha256(raw).hexdigest()),
                bundle=dict(tgi=':'.join(f'{n:08x}' for n in bundle_key),sha256=hashlib.sha256(bundle_raw).hexdigest(),registrationColumn='0a989afa',rules=[f'{n:08x}' for n in ids]),
                identities=dict(package=ui.path.name,tgi=':'.join(f'{n:08x}' for n in ui_key),sha256=hashlib.sha256(ui_raw).hexdigest(),names=names),
                rules={f'{identity:08x}':reader.global_rule(identity) for identity in ids},
                globalRuleWindOperationScan=dict(records=len(reader.globals),rules=wind_rules),
                limitations=['Registered global resource rules only; no invented periodic phase, RNG or weather rendering.',
                             'Original windows, trigger periods, variance and chance are retained without automatically dispatching rules.',
                             'The wind-operation scan covers direct global resource operations, not every possible engine or map update.',
                             'Native map effects, storm visuals, global controls and complete environment simulation remain incomplete.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',required=True,type=Path)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/environment.json')
    args=parser.parse_args();result=recover(args.game_root,args.output);print('Recovered environment rules:',len(result['rules']))
