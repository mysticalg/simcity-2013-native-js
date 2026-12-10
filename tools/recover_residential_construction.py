"""Recover actual attached residential construction Signal and truck programs."""
import argparse,hashlib,json
from pathlib import Path
from dbpf import Package
from properties import props
from erz import Erz
def recover(game,repository,output):
 latest=max((game/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packages=[Package(latest),*[Package(game/'SimCityData'/name)for name in['SimCity_Game.package','SimCity_Graphics.package','SimCityDataEP1.package']]];cache={};typed_cache={};sources={}
 def flat(group,identity,seen=()):
  key=(0xb1b104,group,identity)
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic native construction property inheritance')
  package=next(p for p in packages if key in p.index);raw=package.get(key);typed=props(raw,metadata=True);value={k:r['value']for k,r in typed.items()};parent=value.get('00b2cccb');base=flat(parent[2]or group,parent[0],seen+(key,))if parent else{}
  typed_cache[key]={**(typed_cache[(0xb1b104,parent[2]or group,parent[0])]if parent else{}),**typed}
  sources[':'.join(f'{n:08x}'for n in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest());cache[key]={**base,**value};return cache[key]
 creation_path=repository/'assets/rules/residential-create.json';creation=json.loads(creation_path.read_text());resources=json.loads((repository/'assets/rules/resource-init.json').read_text());assets={};roots=set();sinks={};transports={};graphics={}
 for asset,profile in creation['assets'].items():
  unit=flat(0x40e0c000,int(profile['unit'],16));rows=[];periodic=[];binding_offset=0;periodic_offset=0
  for layer in resources['assets'][asset]['layers']:
   value=unit if layer['core']else flat(0x40e0c700,int(layer['bundle'],16));ids=value.get('0a2725ce',[]);rules=value.get('0a2725cf',[]);keys=value.get('0af38802',[[0,0,0]]*len(ids));periodics=value.get('08080d58',[]);selected=layer['bundle']in['5d5ef1fe','5d5ef1fd','5d5ef1ff']
   if not len(ids)==len(rules)==len(keys):raise ValueError('Unaligned original construction bindings')
   if selected:
    for index,(sink,rule,key)in enumerate(zip(ids,rules,keys)):
     roots.add(rule[0]);sinks[f'{sink[0]:08x}']=flat(0x40e0c500,sink[0]);rows.append(dict(bundle=layer['bundle'],bindingIndex=binding_offset+index,sink=f'{sink[0]:08x}',rule=f'{rule[0]:08x}',keyResource=key[0]))
    for index,rule in enumerate(periodics):roots.add(rule[0]);periodic.append(dict(bundle=layer['bundle'],periodicIndex=periodic_offset+index,rule=f'{rule[0]:08x}'))
   binding_offset+=len(ids);periodic_offset+=len(periodics)
  if len(periodic)!=1 or len(rows)!=2:raise ValueError('Unexpected native residential construction family')
  active=typed_cache[(0xb1b104,0x40e0c000,int(profile['unit'],16))].get('0839470b');active_byte=1
  if active and active['type']==1:
   active_byte=active['value'][0]if active['flags']&0x30 else active['value']
   if not isinstance(active_byte,(int,bool))or not 0<=active_byte<=255:raise ValueError('Invalid native active byte')
  assets[asset]=dict(bindings=rows,periodic=periodic,totalBindingCount=binding_offset,totalPeriodicCount=periodic_offset,initialActiveByte=int(active_byte),initialInactiveByte=0,activeProperty=active,alternativeCreationProperty=typed_cache[(0xb1b104,0x40e0c000,int(profile['unit'],16))].get('08635e16'))
  ref=unit['08e17ed7'];base=flat(ref[2],ref[0]);graphics[f'{ref[2]:08x}:{ref[0]:08x}']=dict(instance=ref[0],group=ref[2],properties=base)
  for target in base.get('0ca5cf4a',[]):
   group=target[2]or ref[2];identity=target[0]
   if any((0xb1b104,group,identity)in p.index for p in packages):graphics[f'{group:08x}:{identity:08x}']=dict(instance=identity,group=group,properties=flat(group,identity))
 compiled=packages[0].get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(compiled);pending=list(roots);rules={}
 while pending:
  identity=pending.pop()
  if identity in[0,0xffffffff]or f'{identity:08x}'in rules:continue
  if len(rules)>=4096:raise ValueError('Construction continuation graph exceeds bound')
  rule=engine.unit_rule(identity);rules[rule['id']]=rule;pending.extend(int(rule[k],16)for k in['onSuccessRule','onFailRule'])
  if rule['transportId']:
   transport=rule['transportId'];value=flat(0x40e0c600,transport);visual=flat(0x40e1c600,transport);keys=value.get('07e0ad23',[]);caps=value.get('07e0ad24',[]);amounts=value.get('08635e12',[0]*len(keys))
   if not len(keys)==len(caps)==len(amounts):raise ValueError('Unaligned original construction prototype')
   transports[f'{transport:08x}']=dict(handler=value['0a31a734'][0],maxSpeed=value['0a2f86e4'],bins=[dict(resource=key[0],capacity=capacity,amount=amount)for key,capacity,amount in zip(keys,caps,amounts)],properties=value,deliveryProperty={side:typed_cache[(0xb1b104,group,transport)].get('0addb13f')for side,group in[('simulation',0x40e0c600),('visual',0x40e1c600)]})
 result=dict(format=1,role='residential-native-construction',source=dict(package=latest.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(compiled).hexdigest()),creationSha256=hashlib.sha256(creation_path.read_bytes()).hexdigest(),assets=assets,rules=dict(sorted(rules.items())),sinks=sinks,transports=transports,graphicsPropertySets=graphics,sources=sources,limitations=['Construction starts through source periodic registrations and genuine Foundation state, not a browser grown timer.','Signal34F64DCD delivers to registered receivers of the transaction source Unit. Bound continuation is queued through005DB530/005E5D20, not a fabricated new journey.','Final completion converts the same construction transaction through the original bound-forward owner to Vehicle54ABDF8C after loading its actual truck token.','Resident move-in intake remains distinct and requires an actual incoming resident dispatch. This catalogue does not seed population or workers.'])
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--repository',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/residential-construction.json');a=p.parse_args();r=recover(a.game_root,a.repository,a.output);print('Recovered',len(r['assets']),'homes,',len(r['rules']),'construction programs and',len(r['transports']),'original truck prototypes')
