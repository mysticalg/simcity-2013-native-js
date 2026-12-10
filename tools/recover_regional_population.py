"""Recover shipped regional marker -> immigrant Unit -> moving-in programs."""
import argparse,gzip,hashlib,json,struct
from pathlib import Path
from dbpf import Package
from properties import props
from erz import Erz
from bootstrap import Reader,read_state

def unit_records(raw):
 r=Reader(raw);version=r.u();r.take(8);r.take(r.count(256)*8);r.u();r.take(r.count(16384)*8);ticks,next_uid=r.u(),r.u()
 if version<=18 and r.u()!=0:raise ValueError('Unsupported original skill extension')
 count,map_version=r.count(1024),r.u()
 for _ in range(count):r.u();r.take(r.count(4194304)*4);r.take(8 if map_version==4 else 4)
 count,max_slots,unit_version=r.count(1000000),r.count(1000000),r.u()
 if unit_version!=13:raise ValueError('Unsupported source regional Unit version')
 rows=[]
 for _ in range(count):
  slot,identity,uid,group,selector=r.u(),r.u(),r.u(),r.u(),r.u();normalized=r.floats(2);flags=struct.unpack('>H',r.take(2))[0]
  if flags&~15:raise ValueError('Unsupported original transform flags')
  scale=r.floats(1)[0]if flags&1 else 1.;basis=r.floats(9)if flags&2 else[1.,0.,0.,0.,1.,0.,0.,0.,1.];position=r.floats(3)if flags&4 else[0.,0.,0.]
  controls=struct.unpack('>Q',r.take(8))[0];zone=struct.unpack('>i',r.take(4))[0];creation_tick=r.u();bins=[]
  for _ in range(r.count(16383)):bins.append([r.u(),struct.unpack('>i',r.take(4))[0]])
  links=[r.u()for _ in range(r.count(max_slots))]
  rows.append(dict(slot=slot,unit=f'{identity:08x}',uid=uid,graphicsGroup=group,propertySelector=selector,normalizedPosition=normalized,transform=dict(serializedFlags=flags,scale=scale,basis=basis,position=position),flagsWords=[controls&0xffffffff,controls>>32],zoneIndex=zone,creationTick=creation_tick,bins=bins,links=links))
 return dict(ticks=ticks,nextUid=next_uid,maxSlots=max_slots,units=rows)

def recover(game,repository,output):
 latest=max((game/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]));packages=[Package(latest),Package(game/'SimCityData/SimCity_Game.package'),Package(game/'SimCityData/SimCity_Graphics.package'),Package(game/'SimCityData/SimCityDataEP1.package')];cache={};sources={};declared={};parents={}
 def typed(group,identity,seen=()):
  key=(0xb1b104,group,identity)
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic regional population inheritance')
  package=next(p for p in packages if key in p.index);raw=package.get(key);value=props(raw,metadata=True);parent=value.get('00b2cccb',{}).get('value');base=typed(parent[2]or group,parent[0],seen+(key,))if parent else{}
  declared[key]=value;parents[key]=(0xb1b104,parent[2]or group,parent[0])if parent else None
  sources[':'.join(f'{n:08x}'for n in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest());cache[key]={**base,**value};return cache[key]
 def flat(group,identity):return{k:r['value']for k,r in typed(group,identity).items()}
 def delivery_bindings(group,identity):
  #00620DF0/431FA0: the first found array binds the property owner;
  #subsequent columns from a different ancestor are absent, not merged.
  typed(group,identity);current=(0xb1b104,group,identity);columns=[];bound=False;count=None
  for index,field in enumerate(['0a2725ce','0a2725cf','0af38802']):
   owner=current
   while owner is not None and field not in declared[owner]:owner=parents[owner]
   if owner is None or bound and owner!=current:
    if index==0:return[]
    columns.append(None);continue
   if not bound:current=owner;bound=True
   row=declared[owner][field]
   if row['type']!=32 or not row['flags']&0x10:return[]
   values=row['value']
   if count is not None and count!=len(values):return[]
   if any(not isinstance(value,list)or len(value)!=3 or any(not isinstance(word,int)or not 0<=word<=0xffffffff for word in value)for value in values):raise ValueError('Invalid regional Unit delivery binding Key')
   count=len(values);columns.append(values)
  return[dict(sink=columns[0][index],rule=columns[1][index]if columns[1]is not None else None,resource=columns[2][index]if columns[2]is not None else None,owner=':'.join(f'{word:08x}'for word in current))for index in range(count or 0)]
 assets={};resources={};roots=set()
 for identity in[0xe5b99030,0xa9c0518d,0x0bae5713,0x22dd0345]:
  values=typed(0x40e0c000,identity);unit=flat(0x40e0c000,identity);excluded={r[0]for r in unit.get('0a0209b2',[])};enabled=[]
  for field in['0a0209a2','0a0209a3','0a0209a4','0a0209a5']:
   for ref in unit.get(field,[]):
    if ref[0]not in excluded and ref[0]not in enabled:enabled.append(ref[0])
  layers=[];flags=0;periodic=[];events={str(slot):[]for slot in range(22)};delivery=[]
  for bundle,value in[(None,unit)]+[(id,flat(0x40e0c700,id))for id in enabled]:
   name=f'{bundle:08x}'if bundle is not None else None;keys=value.get('07e0ad23',[]);caps=value.get('07e0ad24',[]);amounts=value.get('08635e12')
   if len(keys)!=len(caps)or amounts is not None and len(keys)!=len(amounts):raise ValueError('Unaligned regional Unit declarations')
   mappings={}
   for field,columns in[('capacity',['0a6fe749','0a6fe74a','0a6fe74d']),('amount',['0a6fe74b','0a6fe74c','0a6fe74e'])]:
    rs,ps=value.get(columns[0],[]),value.get(columns[1],[]);multipliers=value.get(columns[2]);inverse=value.get('0ae26620')if field=='amount'else None
    if len(rs)!=len(ps)or multipliers is not None and len(rs)!=len(multipliers)or inverse is not None and len(rs)!=len(inverse):raise ValueError('Unaligned regional resource mapping')
    mappings[field]=[]
    for i,(resource,prop)in enumerate(zip(rs,ps)):
     resource=resource[0]if isinstance(resource,list)else resource;prop=prop[0]if isinstance(prop,list)else prop;row=dict(resource=resource,property=prop,unitValue=unit.get(f'{prop:08x}'),unitValueIsFloat=values.get(f'{prop:08x}',{}).get('type')==13,multiplier=multipliers[i]if multipliers is not None else None)
     if inverse is not None:row['invert']=bool(inverse[i])
     mappings[field].append(row)
   registrations={f'{field:08x}':value[f'{field:08x}']for field in[0x08080d58,*range(0x08327d48,0x08327d5e)]if f'{field:08x}'in value}
   layers.append(dict(bundle=name,core=bundle is None,declarations=[dict(resource=key[0],capacity=capacity,amount=amounts[i]if amounts is not None else None)for i,(key,capacity)in enumerate(zip(keys,caps))],propertyMappings=mappings,ruleRegistrations=registrations))
   for binding in delivery_bindings(0x40e0c000 if bundle is None else 0x40e0c700,identity if bundle is None else bundle):
    delivery.append(dict(bindingIndex=len(delivery),bundle=name,**binding))
    if binding['rule']is not None:roots.add(binding['rule'][0])
   for bit in value.get('0a88d179',[]):flags|=1<<bit
   for ref in value.get('08080d58',[]):periodic.append(dict(rule=f'{ref[0]:08x}',bundle=name));roots.add(ref[0])
   for slot in range(22):
    for ref in value.get(f'{0x08327d48+slot:08x}',[]):events[str(slot)].append(dict(rule=f'{ref[0]:08x}',bundle=name));roots.add(ref[0])
  name=f'unit-{identity:08x}';resources[name]=dict(unit=f'{identity:08x}',layers=layers,floatProperties={k:r['value']for k,r in values.items()if r['type']==13 and r['flags']&0x30==0})
  size=values.get('07e0ad20');size=size['value']if size and size['type']==13 and not size['flags']&0x30 else 5.
  active=values.get('0839470b');active=int(active['value'])if active and active['type']==1 and not active['flags']&0x30 else 1
  assets[name]=dict(unit=f'{identity:08x}',floatProperties=resources[name]['floatProperties'],keyProperties={k:r['value']for k,r in values.items()if r['type']==32 and r['flags']&0x30==0},intProperties={k:r['value']for k,r in values.items()if r['type']==9 and r['flags']&0x30==0},alternativeCreationProperty=values.get('08635e16'),initialFlagsWords=[flags&0xffffffff,flags>>32],initialBytes={'64':active,'65':0,'66':0,'67':1},periodic=periodic,eventRegistrations=events,deliveryBindings=delivery,secondaryKeys=unit.get('07e0ad0a',[]),spawnSize=size)
 compiled=packages[0].get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(compiled);rules={};pending=list(roots);transports={}
 while pending:
  identity=pending.pop()
  if identity in[0,0xffffffff]or f'{identity:08x}'in rules:continue
  if len(rules)>4096:raise ValueError('Regional population closure exceeds bound')
  rule=engine.unit_rule(identity);rules[rule['id']]=rule;pending.extend(int(rule[k],16)for k in['onSuccessRule','onFailRule'])
  if rule['transportId']:
   transport=rule['transportId'];value=flat(0x40e0c600,transport);visual=typed(0x40e1c600,transport);keys=value.get('07e0ad23',[]);caps=value.get('07e0ad24',[]);amounts=value.get('08635e12',[0]*len(keys))
   if not len(keys)==len(caps)==len(amounts):raise ValueError('Unaligned regional transport prototype')
   transports[f'{transport:08x}']=dict(handler=value['0a31a734'][0],bins=[dict(resource=key[0],capacity=capacity,amount=amount)for key,capacity,amount in zip(keys,caps,amounts)],properties=value,deliveryProperty=dict(simulation=typed(0x40e0c600,transport).get('0addb13f'),visual=visual.get('0addb13f')))
 sites=[]
 for folder in['cape-trinity','sunrunner-bay','whitewater-valley']:
  region=json.loads((repository/f'assets/regions/{folder}/region.json').read_text())
  for site in region['sites']:
   receipt=json.loads((repository/f"assets/regions/{folder}/{site['initialGlobals']}").read_text())['source'];raw=gzip.decompress(packages[-1].get(tuple(int(n,16)for n in receipt['tgi'])))
   if hashlib.sha256(raw).hexdigest()!=receipt['decompressedSha256']:raise ValueError('Regional bootstrap hash changed')
   verified=read_state(raw);records=unit_records(raw)
   if len(records['units'])!=len(verified['units'])or any(row['unit']!=f"{check['id']:08x}"or row['transform']['position']!=check['position']for row,check in zip(records['units'],verified['units'])):raise ValueError('Regional Unit reader disagrees with validated prefix')
   markers=[]
   for row in records['units']:
    if row['unit']!='e5b99030':continue
    transform=row['transform']
    #Complete4a7730 zeros flags/revision, then reads serialized flags and
    #the present scale/basis/position columns without revision increments.
    #Every shipped marker includes basis+position; no mutable.data default
    #matrix/position is guessed. Missing scale uses nativeD84CDC=1.
    if transform['serializedFlags']&6!=6:raise ValueError('Marker requires uncaptured default transform components')
    markers.append({**row,'runtimeTransform':dict(flags=transform['serializedFlags'],revision=0,position=transform['position'],scale=transform['scale'],basis=transform['basis']),'definition':f"unit-{row['unit']}"})
   #005ed820 at005edd6e clears free/stamp lengths, resizes Units to maxSlots,
   #and zero-fills BOTH lifetime arrays through005de1c0. Each serialized Unit
   #loads into its source slot at005ede50; valid entry identities retain0.
   #These shipped inputs have no holes/unresolved definitions, so free=[] is
   #the real result. Reserve unported source Units as well as selected markers.
   if sorted(row['slot']for row in records['units'])!=list(range(records['maxSlots'])):raise ValueError('Regional Unit bootstrap requires unsupported sparse load ownership')
   for row in records['units']:
    if not any((0xb1b104,0x40e0c000,int(row['unit'],16))in p.index for p in packages):raise ValueError('Regional Unit bootstrap has unresolved original entry')
   pool=dict(format=1,stamps574=[0]*records['maxSlots'],stamps584=[0]*records['maxSlots'],free=[])
   sites.append(dict(key=f"{region['template']}:{site['uid']}",source=receipt,ticks=records['ticks'],nextUid=records['nextUid'],maxSlots=records['maxSlots'],sourceUnitCount=len(records['units']),unitPool=pool,sourceUnits=[{key:row[key]for key in['slot','unit','uid']}for row in records['units']],markers=markers))
 global_ids=sorted({row['resource']for rule in rules.values()for row in rule['scopes']['global']}|{row['sourceResource']for rule in rules.values()for row in rule['fromBinOperations']if row['sourceScopeIndex']==3})
 result=dict(format=1,role='regional-original-immigration',source=dict(package=latest.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(compiled).hexdigest()),unitPoolLoad=dict(owner='005ed820',zeroFill='005de1c0',unitLoad='00622960',sourceCodeSha256='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39',scope='Full source maxSlots reserved; serialized slots preserved; both lifetime arrays zero; no source holes or unresolved entries in these10 shipped inputs.'),assets=assets,resourceDefinitions=dict(format=1,assets=resources),rules=dict(sorted(rules.items())),transports=transports,sites=sites,globalResources=global_ids,sources=sources,limitations=['Only selected original population-marker and immigrant Unit profiles; these are logical non-lot owners under the same native UnitPool.','Shipped marker records retain original flags, inventories, position, UID and creation tick; restoring them must not fire OnCreate. UnitPool reserves ALL source slots with original load stamps0, not only selected markers. Marker runtime transform follows4A7730 with all basis/position columns present.','15A83166 bit20 spawns A9C0518D and BA84F7FC spawns0BAE5713 in0061EF90 through005EACA0;61F84E7B requests deletion through5DF400. Actual offsets use first PlayCell dimensions, source scale/basis and original target07E0AD20 size.','Attached current move-in programs are actual BB973EE1 /5A66DD4A Vehicle families; previously examined6734/352D/5B30 roots are not substituted for these bindings.','Recovery does not enable unsupported creation, scheduling, global flags, reachability, road paths or intake. No workers/residents are seeded.'])
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--repository',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--out',required=True,type=Path);a=p.parse_args();r=recover(a.game_root,a.repository,a.out);print('Recovered',len(r['rules']),'population rules;',sum(len(site['markers'])for site in r['sites']),'original markers across',len(r['sites']),'sites')
