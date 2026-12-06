"""Recover original road-menu and missing base utility thumbnails read-only."""
from pathlib import Path
import argparse,json,hashlib,collections
from dbpf import Package
from properties import props

def recover(root,assets):
 latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
 packs=[Package(latest),*[Package(root/'SimCityData'/n) for n in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]]
 owners={}
 for pack in packs:
  for key in pack.index:owners.setdefault(key,pack)
 cache={};sources={}
 def flat(key,seen=()):
  if key in cache:return cache[key]
  if key in seen:raise ValueError('Cyclic original menu inheritance')
  pack=owners[key];raw=pack.get(key);value=props(raw);parent=value.get('00b2cccb');base=flat((parent[1]or key[0],parent[2]or key[1],parent[0]),seen+(key,))if parent else {}
  sources[':'.join(f'{x:08x}'for x in key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest());cache[key]={**base,**value};return cache[key]
 output=assets/'ui/road-menu';output.mkdir(parents=True,exist_ok=True);receipts=[]
 def image(value,name):
  ref=value.get('0977aa8f')
  if not ref:return None
  key=(ref[1]or 0x2f7d0004,ref[2],ref[0]);pack=owners[key];raw=pack.get(key)
  if not raw.startswith(bytes.fromhex('89504e470d0a1a0a')):raise ValueError('Original menu icon is not PNG')
  file='ui/road-menu/'+name+'.png';(assets/file).write_bytes(raw);receipts.append(dict(file=file,package=pack.path.name,tgi=':'.join(f'{x:08x}'for x in key),sha256=hashlib.sha256(raw).hexdigest()));return file
 roads={}
 for row in json.loads((assets/'roads/tool-menus.json').read_text())['menus']:
  identity=row['pathEntry']
  if identity in roads:continue
  key=tuple(int(x,16)for x in row['source']['tgi'].split(':'));icon=image(flat(key),identity)
  if icon:roads[identity]=icon
 catalog=json.loads((assets/'catalog.json').read_text());missing={int(a['unitId'],16):a for a in catalog if a['category']in ['power','water']and not a.get('nativeMenu')}
 for key in sorted(k for k in owners if k[0]==0xb1b104 and k[1]==0x09878a01):
  value=flat(key);unit=value.get('0975695f',[None])[0]
  if unit not in missing:continue
  icon=image(value,f'{unit:08x}')
  if icon:
   asset=missing.pop(unit);asset['thumbnail']=icon;asset['nativeMenu']=f'{key[2]:08x}'
 for asset in catalog:
  if not asset.get('nativeMenu'):continue
  value=flat((0xb1b104,0x09878a01,int(asset['nativeMenu'],16)));order=value.get('0dc1e3e0')
  if not isinstance(order,list)or not order or not all(isinstance(n,int) for n in order):raise ValueError('Missing original menu item order '+str((asset['name'],asset['nativeMenu'],order)))
  if asset.get('thumbnail','').startswith('ui/road-menu/'):
   asset['thumbnail']=image(value,asset['unitId'])
  asset['nativeMenuOrder']=order[0];asset['nativeMenuOrders']=order;asset['nativeMenuParents']=value.get('0db9fc63');asset['nativeMenuParent']=value.get('0975695e')
 grouped=collections.defaultdict(list)
 for asset in catalog:
  if asset.get('nativeMenuOrders'):
   group=asset.get('buildGroup',{'power':'Power','water':'Water'}.get(asset['category'],asset['category']));grouped[group].append(asset)
 common_parents={}
 for group,entries in grouped.items():
  common=set.intersection(*[{row[0]for row in asset['nativeMenuParents']}for asset in entries])
  if len(common)!=1:continue
  parent=next(iter(common));common_parents[group]=f'{parent:08x}'
  for asset in entries:
   index=next(i for i,row in enumerate(asset['nativeMenuParents'])if row[0]==parent);asset['nativeMenuOrder']=asset['nativeMenuOrders'][index]
 (assets/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf-8')
 result=dict(format=1,roads=roads,images=list({row['file']:row for row in receipts}.values()),sources=sources,missingUtilityUnits=[f'{n:08x}'for n in missing],commonCategoryParents=common_parents);(output/'source.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8');return result
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--game-root',type=Path,required=True);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');a=p.parse_args();r=recover(a.game_root,a.assets);print('Original road thumbnails',len(r['roads']),'images',len(r['images']),'missing utility units',r['missingUtilityUnits'])
