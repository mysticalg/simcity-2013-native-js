"""Recover arrival chains registered by installed commuter destination bindings."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from erz import Erz

def recover(root,output):
    base=Path(__file__).resolve().parents[1]/'assets/rules'
    destinations=json.loads((base/'destinations.json').read_text(encoding='utf-8'))
    source=destinations['departureSource']
    package=Package(root/'SimCityUserData/EcoGame'/source['package'])
    key=tuple(int(x,16) for x in source['tgi'].split(':'));data=package.get(key)
    if hashlib.sha256(data).hexdigest()!=source['sha256']:raise ValueError('Destination evidence must be regenerated for the updated library')
    erz=Erz(data)
    roots=sorted({row['rule'] for rows in destinations['bindings'].values() for row in rows})
    pending=list(roots);rules={};external=set();launches=[]
    while pending:
        rid=pending.pop()
        if rid in rules or rid in external or rid in ['00000000','ffffffff']:continue
        if int(rid,16) not in erz.units:external.add(rid);continue
        if len(rules)>=4096:raise ValueError('Arrival graph exceeds bounded extraction')
        rule=erz.unit_rule(int(rid,16));rules[rid]=rule
        if rule['transports']:
            launches.append(rid)
            continue
        pending.extend([rule['onSuccessRule'],rule['onFailRule']])
    result=dict(format=1,source=source,bindingSha256=hashlib.sha256((base/'destinations.json').read_bytes()).hexdigest(),roots=roots,rules=dict(sorted(rules.items())),externalRules=sorted(external),transportBoundaries=sorted(launches),limitations=['Static delivery graph, not a running commute cycle.','Both success and failure branches retained; no claim that each branch is reachable in play.','Traversal stops at transport creation. Agent tests, specialization, transaction context and scheduling are not implemented by extraction.'])
    output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/arrivals.json');a=p.parse_args();r=recover(a.game_root,a.output);print(json.dumps(dict(roots=len(r['roots']),rules=len(r['rules']),external=r['externalRules'],launches=len(r['transportBoundaries']))))
