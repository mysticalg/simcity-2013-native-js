from pathlib import Path
from dbpf import *
import json,struct,re,subprocess
import argparse
from wwise_bank import WwiseCatalog
ap=argparse.ArgumentParser(description='Recover bundled UI icons and original Wwise effects from installed PC SimCity.')
ap.add_argument('--game-root',type=Path,required=True)
ap.add_argument('--vgmstream',type=Path,required=True)
ap.add_argument('--ffmpeg',default='ffmpeg')
ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets')
ap.add_argument('--scratch',type=Path,default=Path(__file__).resolve().parents[3]/'work/audio-rebuild')
a=ap.parse_args();ROOT=a.game_root;OUT=a.output;a.scratch.mkdir(parents=True,exist_ok=True)
(OUT/'audio').mkdir(parents=True,exist_ok=True);(OUT/'ui').mkdir(parents=True,exist_ok=True)
packs=[Package(ROOT/'SimCityData'/n) for n in ['SimCity_App.package','SimCity_Game.package','SimCity_Graphics.package']];p=packs[0];db=__import__('sqlite3').connect(Path(__file__).resolve().parents[1]/'third_party/OpenSCP/registry.sqlite');names=dict(db.execute('select name,id from Instances'))
icons={}
for label,n in [('roads','icn_category_roads'),('r','icn-zoning-r-norm'),('c','icn-zoning-c-norm'),('i','icn-zoning-i-norm'),('power','icn_sci_power'),('water','icn_sci_Water'),('bulldoze','icn_sci_bulldoze'),('logo','Logo_SimCity')]:
 i=names.get(n)
 matches=[(pack,k) for pack in packs for k in pack.index if k[0]==0x2f7d0004 and k[2]==i]
 if matches:(OUT/'ui'/f'{label}.png').write_bytes(matches[0][0].get(matches[0][1]));icons[label]=dict(instance=f'{i:08x}',name=n)
(OUT/'ui/provenance.json').write_text(json.dumps(icons,indent=2)+'\n',encoding='utf-8',newline='\n')
banks=Package(ROOT/'SimCityData/SimCity_Audio_Banks.package')
catalog=WwiseCatalog((key,banks.get(key)) for key in banks.index)
report={}
for label,e in [('select',3694329007),('alert',647012730),('objective',1408650347),('mission',2777328896)]:
 path=catalog.direct_clip(e);mid=path['media'];key,payload=catalog.media(mid);size=len(payload)
 if payload:
  src=a.scratch/f'{mid}.wem';src.write_bytes(payload);wav=a.scratch/f'{mid}.wav';r=subprocess.run([str(a.vgmstream),'-o',str(wav),str(src)],capture_output=True,text=True)
  print(label,mid,r.returncode,r.stdout[:250])
  if r.returncode==0:
   subprocess.run([a.ffmpeg,'-y','-v','error','-i',str(wav),'-c:a','libvorbis','-q:a','4',str(OUT/'audio'/f'{label}.ogg')],check=True);report[label]=dict(event=e,media=mid,bank=list(key),sourceBytes=size)
(OUT/'audio/provenance.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8',newline='\n')
