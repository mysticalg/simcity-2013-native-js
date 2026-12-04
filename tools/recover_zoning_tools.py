"""Recover original zoning tool -> simulation/graphics zone registrations.

This is source evidence, not a replacement geometry or zoning executor.
"""
import argparse, hashlib, json
from pathlib import Path
from dbpf import Package
from properties import props
from erz import Erz

TOOLS={'r':0xd625659e,'c':0xd2c7ea02,'i':0xc19b0bd5,'unzone':0x7c7a8f59}

def recover(root,out):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest),Package(root/'SimCityData/SimCity_Game.package'),Package(root/'SimCityData/SimCity_App.package')]
 library=(0x08068aeb,0x40800200,0x622b9cd7);raw=packs[0].get(library);engine=Erz(raw)
 records={}
 def read(group,identity):
  key=(0x00b1b104,group,identity);name=':'.join(f'{v:08x}' for v in key)
  owner=next((p for p in packs if key in p.index),None)
  if owner is None:raise ValueError('Missing original zoning resource '+name)
  raw=owner.get(key);value=props(raw)
  records[name]={'package':owner.path.name,'sha256':hashlib.sha256(raw).hexdigest(),'properties':value}
  return value
 master=read(0x40800200,0x622b9cd7)
 declared_unit_groups={ref[2] for ref in master['07e0ac00']}
 tools={}
 for category,identity in TOOLS.items():
  tool=read(0x09878a01,identity)
  if tool['08f672c7']!=[0x6fe8d729,0,0]:raise ValueError('Changed native zoning action')
  parent=tool['00b2cccb'];read(0x09878a01,parent[0])
  row={'menu':f'{identity:08x}','action':'6fe8d729','mode':tool['09769ccd'],'color':tool['0dca011d'],'alternateColor':tool['0dca012d'],'opacity':tool['0dca013d']}
  if category=='unzone':
   if row['mode']!=1 or '09433d98' in tool:raise ValueError('Changed native unzoning contract')
  else:
   target=tool['09433d98'];simulation=read(0x40e0c300,target[0]);graphics=read(0x40e0c100,target[0])
   if row['mode']!=0 or target[1:]!=[0,0]:raise ValueError('Changed native zoning target')
   row.update(target=f'{target[0]:08x}',field_0dbb7cb2=tool['0dbb7cb2'],field_0dbb7cb3=tool['0dbb7cb3'],zoneRules=[f'{r[0]:08x}' for r in simulation['08080d58']],graphicsZone=graphics['08a16042'])
  tools[category]=row
 linked={identity:{**engine.zones[int(identity,16)],'schedule':engine.zone_schedule(int(identity,16))} for tool in tools.values() for identity in tool.get('zoneRules',[])}
 # Resolve ZoneID through both leaf units and template families. Keep only
 # matching ancestry receipts; unrelated package records are not bundled.
 unresolved=[]
 wanted={int(row['header'][-8:],16) for row in linked.values()};cache={};unit_sources={};matches={key:[] for key in wanted}
 def flat(group,identity,stack=()):
  key=(0x00b1b104,group,identity)
  if key in stack:raise ValueError('Cyclic native zone unit ancestry')
  if key in cache:return cache[key]
  owner=next((p for p in packs if key in p.index),None)
  if owner is None:raise ValueError('Missing native zone unit ancestry '+str(key))
  payload=owner.get(key);value=props(payload);parent=value.get('00b2cccb')
  inherited,ancestry=flat(parent[2] or group,parent[0],stack+(key,)) if parent else ({},[])
  unit_sources[key]={'package':owner.path.name,'sha256':hashlib.sha256(payload).hexdigest()}
  cache[key]=({**inherited,**value},ancestry+[key]);return cache[key]
 for kind,group,identity in sorted(set(key for package in packs[:2] for key in package.index)):
  if kind!=0x00b1b104 or group not in [0x40e0c000,0x48e0c000]:continue
  try:value,ancestry=flat(group,identity)
  except ValueError as error:
   unresolved.append({'group':f'{group:08x}','unit':f'{identity:08x}','error':str(error)});continue
  zone=value.get('092f9cb4')
  if not zone or zone[0] not in wanted:continue
  matches[zone[0]].append({'tgi':f'00b1b104:{group:08x}:{identity:08x}','visualReference':value.get('08e17ed7'),'groupDeclaredByMaster':group in declared_unit_groups,'ancestry':[':'.join(f'{v:08x}' for v in key) for key in ancestry]})
 used={key for units in matches.values() for unit in units for key in unit['ancestry']}
 for row in linked.values():
  row['unitZoneID']=row['header'][-8:];row['unitMatches']=matches[int(row['unitZoneID'],16)]
 if any(not row['unitMatches'] for row in linked.values()):raise ValueError('Unresolved native zone-to-unit target')
 selected_sources={':'.join(f'{v:08x}' for v in key):value for key,value in unit_sources.items() if ':'.join(f'{v:08x}' for v in key) in used}
 result={'format':1,'tools':tools,'sources':records,'zoneSource':{'package':latest.name,'tgi':':'.join(f'{v:08x}' for v in library),'sha256':hashlib.sha256(raw).hexdigest(),'totalZoneRules':engine.zone_count},'zoneRecords':linked,'unitSources':selected_sources,'masterUnitGroupReferences':master['07e0ac00'],'unresolvedUnitAncestry':unresolved,'limitations':['Tool records establish references, colors and stored field values, not the native geometry execution.','0dbb7cb2/3 semantics are not assumed to equal model lot dimensions.','The rectangle/parcel adapter is not original zoning. Native zone geometry, growth selection and unzoning remain unfinished.','A template association is not proof of runtime registration or spawn eligibility. Master group references are recorded separately.','Zone records retain raw headers and arrays. Their full execution semantics are not inferred from field values.']}
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/zoning-tools-source.json');args=p.parse_args();data=recover(args.game_root,args.out);print({key:len(row.get('zoneRules',[])) for key,row in data['tools'].items()})
