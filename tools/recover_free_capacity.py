"""Recover the installed literal free-capacity command and matching signed operand."""
import argparse
import hashlib
import json
import re
from pathlib import Path
from dbpf import Package
from erz import Erz
from recover_event_evidence import fnv


def recover(root, output, fixtures):
    folder = root/'SimCityUserData/EcoGame'
    source = Package(folder/'SimCityDLCParis-Scripts_257365692.package')
    compiled = Package(folder/'SimCityDLCParis-Scripts_276985846.package')
    name = 'PoliceLot_SyncFrenchPatrolCarOnCreate'
    matches = []
    for key in source.index:
        if key[0] != 0x08068aec:
            continue
        raw = source.get(key)
        text = raw.decode('utf-8-sig').replace('\r\n','\n')
        block = re.search(r'^unitRule\s+'+name+r'\s*\n(.*?)^end\s*$',text,re.M | re.S)
        if block:
            commands = [line.strip() for line in block[1].splitlines() if line.strip()]
            matches.append(dict(package=source.path.name,tgi=':'.join(f'{v:08x}' for v in key),
                sha256=hashlib.sha256(raw).hexdigest(),sourceLine=text[:block.start()].count('\n')+1,commands=commands))
    expected = ['priority 100','maxApplyCount','local Police free 1','local FrenchPatrolCar in 1']
    if len(matches) != 1 or matches[0]['commands'] != expected:
        raise ValueError('Changed or ambiguous literal free-capacity source')
    key = next(k for k in compiled.index if k[0] == 0x08068aeb)
    raw = compiled.get(key)
    reader = Erz(raw)
    rule = reader.unit_rule(fnv(name))
    operations = [dict(resource=fnv('Police'),input=-1,output=0),dict(resource=fnv('FrenchPatrolCar'),input=1,output=0)]
    if rule['scopes']['local'] != operations or any(rule['scopes'][scope] for scope in ['nearby','map','global']):
        raise ValueError('Literal free command does not match compiled operands')
    r = rule['raw']
    if rule['minApply'] or rule['maxApply'] or r[1] or r[14] or r[17] or rule['propertyOperations'] or rule['localControl'] or rule['controlTailWords'] or rule['fromBinCount'] or rule['successEvents'] or rule['failureEvents'] or any(r[26:31]) or any(r[32:36]) or rule['onSuccessRule'] != '00000000' or rule['onFailRule'] != '00000000':
        raise ValueError('Free-capacity fixture needs additional execution semantics')
    record = raw[rule['byteOffset']:rule['byteOffset']+144]
    operands = reader.pool[r[3]:r[3]+r[4]*12]
    result = dict(format=1,name=name,textSource=matches[0],compiledSource=dict(package=compiled.path.name,
        tgi=':'.join(f'{v:08x}' for v in key),sha256=hashlib.sha256(raw).hexdigest()),rule=rule,
        fixture=dict(recordSha256=hashlib.sha256(record).hexdigest(),operandsSha256=hashlib.sha256(operands).hexdigest()),
        limitations=[
            'Readable and compiled resources are different installed revisions; the complete two-operand table is matched exactly.',
            'The literal command identifies free-capacity encoding. Non-mutating updates follow its predicate interpretation and the available signed-clamp engine reference.',
            'General free-N arithmetic extends that encoding to the -2/-6 operands observed in the main library; no current-executable runtime trace is claimed.',
            'Mixed negative-input/nonzero-output variants and INT_MIN remain unsupported.',
            'No automatic police, worker, vehicle or scheduler behavior is established by this explicit rule fixture.'
        ])
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    fixtures.mkdir(parents=True,exist_ok=True)
    (fixtures/'free-capacity-rule.bin').write_bytes(record)
    (fixtures/'free-capacity-ops.bin').write_bytes(operands)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game-root',type=Path,required=True)
    base = Path(__file__).resolve().parents[1]
    parser.add_argument('--output',type=Path,default=base/'assets/rules/free-capacity-source.json')
    parser.add_argument('--fixtures',type=Path,default=base/'tests/fixtures')
    args = parser.parse_args()
    result = recover(args.game_root,args.output,args.fixtures)
    print('Matched original free-capacity rule:',result['rule']['id'])
