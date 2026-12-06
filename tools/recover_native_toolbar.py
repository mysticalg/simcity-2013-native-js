"""Extract original toolbar/category and road-shape state images read-only."""
from pathlib import Path
import argparse,sqlite3,json,hashlib
from dbpf import Package

def recover(root,assets):
 packs=[Package(root/'SimCityData'/name) for name in ['SimCity_App.package','SimCity_Game.package','SimCity_Graphics.package']]
 db=sqlite3.connect(Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite')
 rows=db.execute("select name,id from Instances where name like 'icn_sci_%' or name like 'btn_palette_road_%' or name like 'icn-roads-draw-%' or name like 'icn_category_%' or name like 'btn_hud_%' or name in ('PaletteInfobackground','btn_hud_detail_backing','hud_alert_background','hud_palette_background','hud_palette_background_lg_tab') order by name").fetchall()
 out=assets/'ui/native-toolbar';out.mkdir(parents=True,exist_ok=True);found=[];missing=[]
 for name,identity in rows:
  matches=[(pack,key) for pack in packs for key in pack.index if key[0]==0x2f7d0004 and key[2]==identity]
  if not matches:missing.append(name);continue
  pack,key=matches[0];raw=pack.get(key)
  if not raw.startswith(bytes.fromhex('89504e470d0a1a0a')):raise ValueError('Unsupported native image '+name)
  filename=name+'.png';(out/filename).write_bytes(raw)
  found.append(dict(name=name,file='ui/native-toolbar/'+filename,package=pack.path.name,tgi=':'.join(f'{x:08x}' for x in key),sha256=hashlib.sha256(raw).hexdigest()))
 result=dict(format=1,images=found,missing=missing,scope='Original toolbar and road-shape image states; layout, hierarchy and interactions require separate integration.')
 (out/'source.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8');return result
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--game-root',type=Path,required=True);p.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');a=p.parse_args();r=recover(a.game_root,a.assets);print('Original UI images',len(r['images']),'unresolved registry names',len(r['missing']))
