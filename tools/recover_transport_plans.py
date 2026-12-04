"""Recover original transport candidate sequences; source files remain read-only."""
import argparse,hashlib,json,re
from pathlib import Path
from dbpf import Package
from erz import Erz
from recover_event_evidence import fnv

def recover(root,output):
 folder=root/'SimCityUserData/EcoGame'
 main=Package(max(folder.glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])))
 key=(0x08068aeb,0x40800200,0x622b9cd7);raw=main.get(key);engine=Erz(raw)
 def receipt(p,k,b):return dict(package=p.path.name,tgi=':'.join(f'{n:08x}'for n in k),sha256=hashlib.sha256(b).hexdigest())
 ids=[0x4c1b0c89,0xf9542a40,0x7a88c4ea,0x03d4180a,0xed032509,0x8fbe0801,0x978b279d,0x978b279e,0x978b279f]
 rules={f'{i:08x}':engine.unit_rule(i)for i in ids}
 source=Package(folder/'HeroesAndVillains-Scripts_257365692.package')
 compiled=Package(folder/'HeroesAndVillains-Scripts_277156632.package')
 ck=next(k for k in compiled.index if k[0]==0x08068aeb);cr=compiled.get(ck);ce=Erz(cr);matches=[]
 for k in source.index:
  if k[0]!=0x08068aec:continue
  b=source.get(k);text=b.decode('utf-8-sig').replace('\r','')
  for block in re.finditer(r'^unitRule\s+(\w+)[^\n]*\n(.*?)^end\s*$',text,re.M|re.S):
   commands=re.findall(r'^\s*options\s+(-sendTo\s+\w+(?:\s+-or\s+\w+)*)\s*$',block[2],re.M)
   if len(commands)!=1:continue
   names=re.findall(r'-(?:sendTo|or)\s+(\w+)',commands[0]);rid=fnv(block[1])
   if rid not in ce.units:continue
   rule=ce.unit_rule(rid)
   if rule['transports']!=[dict(sink=fnv(n),life=[-1.,-1.])for n in names]:continue
   matches.append(dict(name=block[1],source=receipt(source,k,b),sourceLine=text[:block.start()].count('\n')+1,command='options '+commands[0],sinkNames=names,compiledSource=receipt(compiled,ck,cr),rule=rule))
 if len(matches)<2:raise ValueError('Missing independent literal transport sequences')
 send=rules['4c1b0c89'];redirect=rules['03d4180a'];fallback=rules['ed032509'];commuter=rules['978b279d']
 if [r['sink']for r in send['transports']]!=[0xf5830efb,0xb2fc5bff,0x377aa3b3,0x9ddb15a8]:raise ValueError('Bus departure candidates changed')
 if len(redirect['transports'])!=6 or [r['sink']for r in fallback['transports']]!=[0x9ddb15a8,0x9584ae26]:raise ValueError('Bus redirect/return candidates changed')
 if commuter['transports'][4]['life']!=[30.,30.]:raise ValueError('Commuter fallback timing changed')
 timedSwitch=dict(rule=ce.unit_rule(fnv('HeroBase_MaxisManSendToNeedsAmbulance')),source=receipt(compiled,ck,cr))
 result=dict(format=1,source=receipt(main,key,raw),rules=rules,literalMatches=matches,timedSwitch=timedSwitch,
  limitations=['Candidate group semantics follow available engine-reference excerpts, not a new current-executable trace.','Groups preserve sink types and lifetime ranges, not nearest-unit selection, path direction, reservations, dispatch, movement or delivery.','Explicit path pools must already reflect actual sink admission; missing pool tables are not interpreted as empty known state.'])
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/transport-plans-source.json');a=ap.parse_args();r=recover(a.game_root,a.output);print(json.dumps(dict(rules=len(r['rules']),literalMatches=len(r['literalMatches']))))
