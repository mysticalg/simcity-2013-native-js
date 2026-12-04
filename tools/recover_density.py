"""Recover representative original RCI density stages, appending assets read-only."""
import argparse,hashlib,json,re,sqlite3
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model
import textures
DENSITY={'r':{0x5d5ef1fd:1,0x5d5ef1fe:2,0x5d5ef1ff:3},'c':{0x7424049f:1,0x7424049c:2,0x7424049d:3},'i':{0x7424049f:1,0x7424049c:2,0x7424049d:3}}
SECTOR={'r':2780418674,'c':1170479022,'i':2544028297}
ADDITIONS=[(0x10daf7bf,0xc551dc34,'r',3),(0x5c124fd3,0xe5439c4c,'c',3),(0xc77fee7f,0x1f9e9bc5,'i',1),(0x1c3b3d9d,0xa81c3987,'i',3)]
def recover(root,assets):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 main=Package(latest);game=Package(root/'SimCityData/SimCity_Game.package');graphics=Package(root/'SimCityData/SimCity_Graphics.package');app=Package(root/'SimCityData/SimCity_App.package');packages=[main,game,graphics,app];cache={};sources={};receipts=[];texture_receipts={}
 registry=sqlite3.connect(Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite');names={i&0xffffffff:n for i,n in registry.execute('select id,name from Instances')}
 def receipt(p,k,raw):return dict(package=p.path.name,tgi=':'.join(f'{v:08x}' for v in k),sha256=hashlib.sha256(raw).hexdigest())
 def flat(g,i,seen=()):
  key=(0xb1b104,g,i)
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic density property inheritance')
  owner=next((p for p in packages if key in p.index),None)
  if owner is None:raise ValueError('Missing density property '+str(key))
  raw=owner.get(key);v=props(raw);parent=v.get('00b2cccb');base=flat(parent[2] or g,parent[0],seen+(key,)) if parent else {}
  sources[':'.join(f'{n:08x}' for n in key)]=receipt(owner,key,raw);cache[key]={**base,**v};return cache[key]
 def classification(unit,cat):
  bs={r[0] for r in unit.get('0a0209a2',[])};tokens={r[0] for r in unit.get('0a0209a4',[])}
  if SECTOR[cat] not in bs:raise ValueError('Changed source RCI sector')
  ds=[(marker,d) for marker,d in DENSITY[cat].items() if marker in tokens]
  if len(ds)!=1:raise ValueError('Ambiguous original density cohort')
  return ds[0]
 census=[]
 for t,g,i in main.index:
  if t!=0xb1b104 or g!=0x40e0c000:continue
  unit=flat(g,i);bs={r[0] for r in unit.get('0a0209a2',[])};cat=next((cat for cat,bundle in SECTOR.items() if bundle in bs),None)
  if not cat:continue
  if not any(r[0] in DENSITY[cat] for r in unit.get('0a0209a4',[])):continue
  marker,d=classification(unit,cat);ref=unit.get('08e17ed7')
  if not ref:continue
  visual=flat(ref[2] or 0x40e1c000,ref[0]);m=visual.get('00f9efbb')
  if not m:continue
  name=names.get(m[0]);match=re.match(r'[RCI]_Gen_W\dD(\d)',name or '',re.I)
  if match and int(match[1])!=d:raise ValueError('Source density marker contradicts original named model')
  census.append(dict(unit=f'{i:08x}',model=f'{m[0]:08x}',category=cat,density=d,marker=f'{marker:08x}',modelName=name,size=visual['0ccb7fc8']))
 catalog=[a for a in json.loads((assets/'catalog.json').read_text(encoding='utf-8')) if a.get('addedBy')!='density-growth']
 for a in catalog:
  if a['category'] in DENSITY:
   u=flat(0x40e0c000,int(a['unitId'],16));marker,d=classification(u,a['category']);a['density']=d;a['densityMarker']=f'{marker:08x}';a['lazy']=d>1;a['displayName']=f'{["Low","Medium","High"][d-1]} density '+dict(r='homes',c='shops',i='industry')[a['category']]
 textures.packs=[graphics,app,game];textures.OUT=assets/'textures';texture_cache={}
 for a in catalog:
  for mesh in json.loads((assets/a['model']).read_text(encoding='utf-8')):
   for desc in mesh['textures'].values():
    if isinstance(desc,dict) and desc.get('file'):
     try:texture_cache[int(Path(desc['file']).stem,16)]=desc
     except ValueError:pass
 for identity,expected,cat,d in ADDITIONS:
  if any(a['unitId']==f'{identity:08x}' for a in catalog):continue
  unit=flat(0x40e0c000,identity);marker,actual=classification(unit,cat);ref=unit['08e17ed7'];visual=flat(ref[2] or 0x40e1c000,ref[0]);mi=visual['00f9efbb'][0]
  if actual!=d or mi!=expected:raise ValueError('Changed original density asset')
  key=(0x2f4e681b,0,mi);owner=next(p for p in packages if key in p.index);raw=owner.get(key);meshes=model(raw)
  if not meshes:raise ValueError('Empty density model')
  for mesh in meshes:
   recovered={}
   for slot,tid in mesh['textures'].items():
    tid=int(tid,16)
    if tid not in texture_cache:texture_cache[tid]=textures.texture(tid)
    recovered[slot]=texture_cache[tid]
    if tid not in texture_receipts:
     kind,texture_raw=textures.get(tid);tk=(kind,0,tid);tp=next(p for p in packages if tk in p.index);desc=texture_cache[tid]
     texture_receipts[tid]=dict(identity=f'{tid:08x}',source=receipt(tp,tk,texture_raw))
     if desc.get('file'):texture_receipts[tid].update(file=desc['file'],convertedSha256=hashlib.sha256((assets/desc['file']).read_bytes()).hexdigest())
   mesh['textures']=recovered
  filename=f'models/{mi:08x}.json';(assets/filename).write_text(json.dumps(meshes,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
  numeric={h:v for h,v in unit.items() if isinstance(v,(float,int))}
  label=names.get(mi) or f'Original {dict(r="residential",c="commercial",i="industrial")[cat]} density {d} ({mi:08x})'
  catalog.append(dict(id=f'{identity:08x}-{mi:08x}',unitId=f'{identity:08x}',name=label,category=cat,model=filename,modelId=f'{mi:08x}',size=visual['0ccb7fc8'],props=numeric,propertyNames={},placement=visual.get('0db7fb17'),lazy=True,addedBy='density-growth',density=d,densityMarker=f'{marker:08x}',displayName=f'{["Low","Medium","High"][d-1]} density '+dict(r='homes',c='shops',i='industry')[cat]))
  receipts.append(dict(file=filename,source=receipt(owner,key,raw),convertedSha256=hashlib.sha256((assets/filename).read_bytes()).hexdigest(),visualReference=ref))
 for markers in DENSITY.values():
  for marker in markers:flat(0x40e0c700,marker)
 (assets/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf-8',newline='\n');out=assets/'density';out.mkdir(exist_ok=True)
 doc=dict(format=1,markers={cat:{f'{k:08x}':v for k,v in rows.items()} for cat,rows in DENSITY.items()},units=census,sources=sources,assets=receipts,textures=list(texture_receipts.values()),limitations=['Density marker interpretation is cross-checked against every available named original RCI model in the same source cohorts.','Four representative original stages are added; all variants, wealth/technology selection and the native growth scheduler remain unfinished.'])
 (out/'source.json').write_text(json.dumps(doc,indent=2)+'\n',encoding='utf-8',newline='\n');print(json.dumps(dict(sourceUnits=len(census),namedCrossChecks=sum(bool(re.match(r'[RCI]_Gen_W\dD\d',a['modelName'] or '',re.I)) for a in census),newModels=len(receipts),catalog=len(catalog))))
if __name__=='__main__':
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True);ap.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');a=ap.parse_args();recover(a.game_root,a.assets)
