"""Recover all directly bound base-game RCI variants in the installed census.

Wealth/cohort comes from original Wealth-bin declarations, density from the
original bundle markers. Model names are independent cross-checks only.
"""
import argparse,hashlib,json,re,sqlite3
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model
import textures

def recover(root,assets):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest),*[Package(root/'SimCityData'/name)for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package','SimCityDataEP1.package']]]
 census=json.loads((assets/'density/source.json').read_text())['units'];catalog=json.loads((assets/'catalog.json').read_text());cache={};sources={};rows=[];missing=[]
 db=sqlite3.connect(Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite');names={i&0xffffffff:n for i,n in db.execute('select id,name from Instances')};db.close()
 def receipt(pack,key,raw):return {'package':pack.path.name,'tgi':':'.join(f'{n:08x}'for n in key),'sha256':hashlib.sha256(raw).hexdigest()}
 def flat(group,identity,seen=()):
  key=(0xb1b104,group,identity)
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic original RCI inheritance')
  owner=next((p for p in packs if key in p.index),None)
  if owner is None:raise ValueError('Missing original property '+str(key))
  raw=owner.get(key);values=props(raw);parent=values.get('00b2cccb');base=flat(parent[2]or group,parent[0],seen+(key,))if parent else {}
  sources[':'.join(f'{n:08x}'for n in key)]=receipt(owner,key,raw);cache[key]={**base,**values};return cache[key]
 def wealth(unit):
  excluded={r[0]for r in unit.get('0a0209b2',[])};seen=set();evidence=[];mappings=[];capacity=0
  for field in ['0a0209a2','0a0209a3','0a0209a4','0a0209a5']:
   for ref in unit.get(field,[]):
    identity=ref[0]
    if identity in excluded or identity in seen:continue
    seen.add(identity);bundle=flat(0x40e0c700,identity);resources=bundle.get('07e0ad23',[]);amounts=bundle.get('08635e12')
    for i,resource in enumerate(resources):
     if resource[0]==0x01562122:
      capacity=max(capacity,bundle['07e0ad24'][i])
      if amounts is not None:evidence.append({'bundle':f'{identity:08x}','amount':amounts[i]})
    for i,resource in enumerate(bundle.get('0a6fe74b',[])):
     if resource[0]!=0x01562122:continue
     prop=bundle['0a6fe74c'][i];prop=prop[0]if isinstance(prop,list)else prop;value=unit.get(f'{prop:08x}');multipliers=bundle.get('0a6fe74e')
     if not isinstance(value,float)or multipliers is None or multipliers[i]<0:raise ValueError('Unsupported original wealth mapping')
     product=value*multipliers[i]
     if not product.is_integer():raise ValueError('Fractional original wealth mapping')
     mappings.append({'bundle':f'{identity:08x}','property':f'{prop:08x}','unitValue':value,'multiplier':multipliers[i],'amount':int(product)})
  value=max((r['amount']for r in evidence),default=0)
  for mapping in mappings:value=min(capacity,mapping['amount'])
  evidence.extend(mappings)
  if value not in [1,2,3]:raise ValueError('No unambiguous original RCI cohort')
  return value,evidence
 textures.packs=packs;textures.OUT=assets/'textures';converted={}
 for asset in catalog:
  for mesh in json.loads((assets/asset['model']).read_text()):
   for description in mesh['textures'].values():
    if isinstance(description,dict)and description.get('file'):
     try:converted[int(Path(description['file']).stem,16)]=description
     except ValueError:pass
 for asset in catalog:
  if asset['category']in ['r','c','i']:
   unit=flat(0x40e0c000,int(asset['unitId'],16));asset['wealth'],asset['wealthEvidence']=wealth(unit)
 for row in census:
  try:
   identity=int(row['unit'],16);unit=flat(0x40e0c000,identity);cohort,evidence=wealth(unit);ref=unit['08e17ed7'];visual=flat(ref[2]or 0x40e1c000,ref[0]);mesh_id=visual['00f9efbb'][0]
   if mesh_id!=int(row['model'],16):raise ValueError('Original model binding differs from the density census')
   named=re.match(r'[RCI]_Gen_W(\d)D(\d)',row['modelName']or'',re.I)
   if named and (int(named[1])!=cohort or int(named[2])!=row['density']):raise ValueError('Named original model contradicts bundle metadata')
   key=(0x2f4e681b,0,mesh_id);owner=next((p for p in packs if key in p.index),None)
   if owner is None:raise ValueError('Original model resource is missing')
   raw=owner.get(key);filename=f'models/{mesh_id:08x}.json';target=assets/filename
   if not target.is_file():
    meshes=model(raw)
    if not meshes:raise ValueError('Original model has no supported mesh')
    for mesh in meshes:
     for slot,value in list(mesh['textures'].items()):
      tid=int(value,16)
      if tid not in converted:converted[tid]=textures.texture(tid)
      mesh['textures'][slot]=converted[tid]
    target.write_text(json.dumps(meshes,separators=(',',':'))+'\n',encoding='utf-8')
   asset_id=f'{identity:08x}-{mesh_id:08x}';existing=next((a for a in catalog if a['id']==asset_id),None)
   if existing is None:
    label=names.get(mesh_id)or f'Original {row["category"].upper()} cohort {cohort} density {row["density"]} ({mesh_id:08x})'
    catalog.append({'id':asset_id,'unitId':row['unit'],'name':label,'category':row['category'],'model':filename,'modelId':f'{mesh_id:08x}','size':visual['0ccb7fc8'],'props':{k:v for k,v in unit.items()if isinstance(v,(float,int))},'propertyNames':{},'placement':visual.get('0db7fb17'),'lazy':True,'addedBy':'rci-variety','density':row['density'],'densityMarker':row['marker'],'wealth':cohort,'wealthEvidence':evidence,'displayName':label})
   rows.append({**row,'wealth':cohort,'wealthEvidence':evidence,'asset':asset_id,'file':filename,'source':receipt(owner,key,raw),'convertedSha256':hashlib.sha256(target.read_bytes()).hexdigest()})
  except (ValueError,KeyError,StopIteration,AssertionError)as error:missing.append({**row,'error':str(error)})
 (assets/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf-8')
 result={'format':1,'scope':'All 76 directly bound RCI Unit variants in the previously verified installed main-script density census. Not all DLC/conditional/appearance-selected units.','wealthResource':'01562122','declarationRule':'Maximum declared amount/capacity after enabled-bundle exclusion/deduplication, followed by explicit original Float property amount mappings with nonnegative integral products and capacity clamp.','units':rows,'sources':sources,'missing':missing,'limitations':['Industrial original Wealth/cohort metadata is retained without asserting complete technology progression.','Native wealth eligibility, stochastic variant selection and growth scheduling remain separate simulation work.','Models are lazy loaded; extraction alone does not make every wealth cohort eligible in a city.']}
 (assets/'density/variety-source.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8');return result
if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',type=Path,required=True);parser.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');args=parser.parse_args();result=recover(args.game_root,args.assets);print(json.dumps({'recovered':len(result['units']),'missing':len(result['missing'])}))
