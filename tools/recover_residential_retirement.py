"""Recover installed residential slot5 removal registrations and continuation closure."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from erz import Erz
p=argparse.ArgumentParser();p.add_argument('--game-root',type=Path,required=True);p.add_argument('--repository',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/residential-retirement.json');a=p.parse_args();latest=max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));pack=Package(latest);raw=pack.get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(raw);resources=json.loads((a.repository/'assets/rules/resource-init.json').read_text());creation=json.loads((a.repository/'assets/rules/residential-create.json').read_text());assets={};todo=[];rules={}
for asset in creation['assets']:
 registrations=[]
 for layerIndex,layer in enumerate(resources['assets'][asset]['layers']):
  for index,key in enumerate(layer['ruleRegistrations'].get('08327d4d',[])):registrations.append(dict(rule=f'{key[0]:08x}',layerIndex=layerIndex,registrationIndex=index));todo.append(key[0])
 assets[asset]=dict(registrations=registrations)
while todo:
 identity=todo.pop()
 if identity in[0,0xffffffff]or f'{identity:08x}'in rules:continue
 if len(rules)>4096:raise ValueError('Original retirement closure exceeds bound')
 rule=engine.unit_rule(identity);rules[rule['id']]=rule;todo.extend(int(rule[key],16)for key in['onSuccessRule','onFailRule'])
out=dict(format=1,role='original-residential-retirement',eventSlot=5,registrationProperty='08327d4d',source=dict(package=latest.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(raw).hexdigest()),assets=assets,rules=dict(sorted(rules.items())),limitations=['Actual removal event programs include evacuation, population/map/global accounting and transport actions; a browser bulldoze is not permission to skip positive original branches.','Unit observer/unique-definition bookkeeping, target removal, lifetime invalidation and reset/free are separate core owners.'])
a.out.write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf-8');print('Recovered',len(assets),'actual home removal registrations and',len(rules),'programs')
