"""Recover the installed base-game fire-truck create/load/send pair, read-only."""
import argparse,hashlib,json
from collections import Counter
from pathlib import Path
from dbpf import Package
from properties import props
from erz import Erz

def recover(root,output):
 package=Package(max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])))
 key=(0x08068aeb,0x40800200,0x622b9cd7);raw=package.get(key);engine=Erz(raw)
 create=engine.unit_rule(0x528cf9d7);send=engine.unit_rule(0xe89f8dd8);entry=0x92bee95f;sources={}
 def flat(g,i,seen=()):
  k=(0xb1b104,g,i)
  if k in seen:raise ValueError('Cyclic original service prototype')
  b=package.get(k);v=props(b);parent=v.get('00b2cccb');base=flat(parent[2]or g,parent[0],seen+(k,))if parent else {}
  sources[':'.join(f'{n:08x}'for n in k)]=dict(package=package.path.name,sha256=hashlib.sha256(b).hexdigest());return {**base,**v}
 v=flat(0x40e0c600,entry);ids=v.get('07e0ad23',[]);caps=v.get('07e0ad24',[]);amounts=v.get('08635e12',[0]*len(ids))
 if not ids or len({len(ids),len(caps),len(amounts)})!=1:raise ValueError('Missing original fire-truck bin prototype')
 if create['transportId']!=entry or create['raw'][1]!=0x02000000 or create['transports'] or create['agentTests'] or create['onSuccessRule']!=send['id']:raise ValueError('Fire-truck preparation changed')
 if send['raw'][1]!=0x00800000 or send['agentTests'] or send['transportId'] or len(send['transports'])!=2:raise ValueError('Pure fire-truck send changed')
 ranges=Counter(tuple(test['rangeBits'])for id in engine.units for test in engine.unit_rule(id)['agentTests'])
 result=dict(format=1,source=dict(package=package.path.name,tgi=':'.join(f'{n:08x}'for n in key),sha256=hashlib.sha256(raw).hexdigest()),
  agentTestCensus=dict(rows=sum(ranges.values()),zeroToFLTMax=ranges.get((0,0x7f7fffff),0),ranges=[dict(bits=list(bits),count=count)for bits,count in sorted(ranges.items())]),
  rules={r['id']:r for r in [create,send]},createRule=create['id'],sendRule=send['id'],
  transports={f'{entry:08x}':dict(entry=entry,handler=v['0a31a734'][0],bins=[dict(resource=r[0],amount=a,capacity=c)for r,a,c in zip(ids,amounts,caps)])},prototypeSources=sources,
  limitations=['This pair starts after the original fire-station eligibility and vehicle-availability gates; it is not an automatically scheduled departure root.','Handler handoff is an explicit browser consumer boundary, not native route attachment, reservation, vehicle movement or a completed fire service.'])
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/service-departures-source.json');a=ap.parse_args();r=recover(a.game_root,a.output);print(json.dumps(dict(create=r['createRule'],send=r['sendRule'],bins=len(next(iter(r['transports'].values()))['bins']))))
