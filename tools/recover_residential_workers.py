"""Recover actual attached residential W1 worker departure programs and ordinals."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from erz import Erz
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/residential-workers.json');a=p.parse_args()
latest=max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));package=Package(latest);raw=package.get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(raw);initial=(a.assets/'rules/resource-init.json').read_bytes();definitions=json.loads(initial)['assets'];supported=json.loads((a.assets/'rules/residential-create.json').read_text())['assets'];targets={0x978b279d,0x978b279e,0x978b279f};cache={}
def rule(identity):
 if identity not in cache:cache[identity]=engine.unit_rule(identity)
 return cache[identity]
def closure(root):
 pending=[root];seen=set()
 while pending:
  identity=pending.pop()
  if identity in(0,0xffffffff)or identity in seen:continue
  if len(seen)>=4096:raise ValueError('Original worker continuation bound exceeded')
  seen.add(identity);source=rule(identity);pending.extend(int(source[branch],16)for branch in['onSuccessRule','onFailRule'])
 return seen
assets={};selected=set();allroots=set()
for asset,profile in definitions.items():
 if asset not in supported:continue
 registrations=[key for layer in profile['layers']for key in layer['ruleRegistrations'].get('08080d58',[])];periodic=[]
 for index,key in enumerate(registrations):
  graph=closure(key[0])
  if not graph&targets:continue
  selected.update(graph);allroots.add(key[0]);periodic.append(dict(rule=f'{key[0]:08x}',periodicIndex=index,departureRules=[f'{identity:08x}'for identity in sorted(graph&targets)]))
 if periodic:assets[asset]=dict(periodic=periodic)
rules={f'{identity:08x}':cache[identity]for identity in sorted(selected)}
for source in rules.values():
 for branch,offset in [('onSuccessRule',18),('onFailRule',22)]:
  if source[branch]!='00000000'and source['raw'][offset]!=1:raise ValueError('Worker continuation needs original count-cache dispatcher')
resources=sorted({op['resource']for source in rules.values()for operations in source['scopes'].values()for op in operations});out=dict(format=1,role='original-residential-worker-programs',source=dict(package=latest.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(raw).hexdigest()),initializationSha256=hashlib.sha256(initial).hexdigest(),roots=[f'{identity:08x}'for identity in sorted(allroots)],assets=assets,rules=rules,referencedIds=dict(resources=resources),limitations=['Actual attached source Unit periodic indices retain their original ordinals; no worker stock, resident intake or job capacity is initialized by this catalogue.','The original worker branch chooses Pedestrian first and its actual Vehicle fallback. Both require genuine native reachability and registered handlers.','Other residential wealth families and other attached Unit periods remain with their own source owners.'])
a.out.write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf-8');print('Recovered',len(assets),'actual worker-source homes and',len(rules),'intact continuation records')
