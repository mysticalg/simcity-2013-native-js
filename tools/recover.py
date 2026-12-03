from pathlib import Path
import json,sqlite3,hashlib
from dbpf import *
from rw4 import model
import textures
import argparse
from properties import props
ap=argparse.ArgumentParser(description='Recover native runtime building assets from an installed PC SimCity. Source packages are read-only.')
ap.add_argument('--game-root',type=Path,required=True)
ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets')
ap.add_argument('--registry',type=Path,default=Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite')
a=ap.parse_args();ROOT=a.game_root;OUT=a.output.parent;assets=a.output
for folder in ['models','textures']: (assets/folder).mkdir(parents=True,exist_ok=True)
db=sqlite3.connect(a.registry);names={i&0xffffffff:n for i,n in db.execute('select id,name from Instances')};pn={f'{i&0xffffffff:08x}':n for i,n in db.execute('select id,name from Properties')}
latest=max((ROOT/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
paths=[ROOT/'SimCityData/SimCity_Game.package',ROOT/'SimCityData/SimCity_Graphics.package',latest]
allprops={}
for path in paths:
 package=Package(path)
 for t,g,i in package.index:
  if t==0x00b1b104:allprops[f'{t:08x}-{g:08x}-{i:08x}']=props(package.get((t,g,i)))
textures.packs=[Package(ROOT/'SimCityData'/n) for n in ['SimCity_Graphics.package','SimCity_App.package','SimCity_Game.package']]
textures.OUT=assets/'textures'
by={(int(k.split('-')[1],16),int(k.split('-')[2],16)):v for k,v in allprops.items()}
def flat(g,i,seen=None):
 seen=set() if seen is None else seen
 if (g,i) in seen:raise ValueError('cycle')
 seen.add((g,i));v=by.get((g,i),{});key=v.get('00b2cccb');r=flat(key[2],key[0],seen) if key else {};return {**r,**v}
pack=textures.packs[0];used={};catalog=[];receipts=[]
def make(i,category,label=None,visual_override=None):
 visual=flat(0x40e1c000,i)
 # Generic lots are in 41E1C000; named configurations can inherit from that group.
 if not visual.get('00f9efbb'):visual=flat(0x41e1c000,i)
 if visual_override:visual=visual_override
 if not visual.get('00f9efbb'):return
 key=visual['00f9efbb'];mi=key[0];mesh=model(textures.get(mi)[1]);params=[]
 for m in mesh:
  tx={}
  for slot,tid in m['textures'].items():
   tid=int(tid,16)
   try:
    if tid not in used:used[tid]=textures.texture(tid)
    tx[slot]=used[tid]
   except Exception as e:tx[slot]={'missing':f'{tid:08x}'}
  m['textures']=tx
 f=f'{mi:08x}.json';(assets/'models'/f).write_text(json.dumps(mesh,separators=(',',':')))
 unit=flat(0x40e0c000,i)
 relevant={h:v for h,v in unit.items() if isinstance(v,(float,int)) or h in ['07e0ad0a','0a0209a2','0a0209a4','0a0209a5','08080d58','08327d49','08327d4d']}
 size=visual.get('0ccb7fc8',[24,48]);label=label or names.get(mi,names.get(i,f'{i:08x}'))
 record=dict(id=f'{i:08x}-{mi:08x}',unitId=f'{i:08x}',name=label,category=category,model=f'models/{f}',modelId=f'{mi:08x}',size=size,props=relevant,propertyNames={h:pn[h] for h in relevant if h in pn},placement=visual.get('0db7fb17'))
 catalog.append(record);receipts.append(dict(unit=f'{i:08x}',model=f'{mi:08x}',modelSha256=hashlib.sha256(textures.get(mi)[1]).hexdigest()));print(category,hex(i),label,size,unit.get('0a7917cb'),unit.get('0a7917c3'))
# Resolve genuine gameplay lots by visual model names and inherited unit population.
limits={'R_Gen_W1D1':3,'C_Gen_W1D1':2,'I_Gen_W1D1':2,'R_Gen_W1D2':1,'C_Gen_W1D2':1,'I_Gen_W1D2':1}
for k,v in allprops.items():
 g,i=int(k.split('-')[1],16),int(k.split('-')[2],16)
 if g!=0x40e0c000:continue
 unit=flat(g,i);vk=unit.get('08e17ed7')
 if not vk:continue
 visual=flat(vk[2],vk[0]);ref=visual.get('00f9efbb')
 if not ref:continue
 name=names.get(ref[0],'')
 for prefix,n in list(limits.items()):
  if n and name.lower().startswith(prefix.lower()) and name.lower().endswith('_n'):
   make(i,prefix[0].lower(),visual_override=visual);limits[prefix]-=1;break
for i,cat,label in [(0xb5923139,'power','Wind power plant'),(0xd552c1f3,'turbine','Small wind turbine'),(0xbbf240b9,'water','Water tower')]:make(i,cat,label)
(assets/'catalog.json').write_text(json.dumps(catalog,indent=2));(assets/'provenance.json').write_text(json.dumps(receipts,indent=2));print('catalog',len(catalog),'textures',len(used))

from recover_rules import recover as recover_rules
recover_rules(latest, assets/"rules/economy.json")
