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
 linked={identity:engine.zones[int(identity,16)] for tool in tools.values() for identity in tool.get('zoneRules',[])}
 result={'format':1,'tools':tools,'sources':records,'zoneSource':{'package':latest.name,'tgi':':'.join(f'{v:08x}' for v in library),'sha256':hashlib.sha256(raw).hexdigest(),'totalZoneRules':engine.zone_count},'zoneRecords':linked,'limitations':['Tool records establish references, colors and stored field values, not the native geometry execution.','0dbb7cb2/3 semantics are not assumed to equal model lot dimensions.','The rectangle/parcel adapter is not original zoning. Native zone geometry, growth selection and unzoning remain unfinished.','Zone records retain raw headers and arrays. Their full execution semantics are not inferred from field values.']}
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/zoning-tools-source.json');args=p.parse_args();data=recover(args.game_root,args.out);print({key:len(row.get('zoneRules',[])) for key,row in data['tools'].items()})
