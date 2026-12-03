from pathlib import Path
from dbpf import *
import json,struct,re,subprocess
import argparse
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
(OUT/'ui/provenance.json').write_text(json.dumps(icons,indent=2))
banks=Package(ROOT/'SimCityData/SimCity_Audio_Banks.package');p=banks;objects={};media={}
for k in p.index:
 b=p.get(k);q=0;chunks={}
 while q+8<=len(b):
  tag=b[q:q+4];n=struct.unpack_from('<I',b,q+4)[0];chunks[tag]=b[q+8:q+8+n];q+=8+n
 if b'HIRC' in chunks:
  d=chunks[b'HIRC'];n=struct.unpack_from('<I',d)[0];q=4
  for _ in range(n):
   typ=d[q];sz=struct.unpack_from('<I',d,q+1)[0];v=d[q+5:q+5+sz];i=struct.unpack_from('<I',v)[0];
   if i not in objects or len(v[4:])>len(objects[i][1]):objects[i]=(typ,v[4:])
   q+=5+sz
 if b'DIDX' in chunks:
  for q in range(0,len(chunks[b'DIDX']),12):
   i,off,sz=struct.unpack_from('<III',chunks[b'DIDX'],q);media[i]=(k,off,sz)
def clip(event):
 seen=set();queue=[event]
 while queue:
  i=queue.pop(0)
  if i in seen:continue
  seen.add(i)
  if i not in objects:continue
  t,b=objects[i]
  if t==2 and len(b)>=12:
   mid=struct.unpack_from('<I',b,8)[0]
   if mid in media:return mid
  refs={struct.unpack_from('<I',b,j)[0] for j in range(len(b)-3)}&objects.keys();queue.extend(sorted(refs))
 return None
report={}
for label,e in [('select',3694329007),('alert',647012730),('objective',1408650347),('mission',2777328896)]:
 mid=clip(e)
 if mid is None:print('unresolved',label,e);continue
 key,off,size=media[mid];b=banks.get(tuple(key));q=0;payload=None
 while q+8<=len(b):
  tag=b[q:q+4];n=struct.unpack_from('<I',b,q+4)[0]
  if tag==b'DATA':payload=b[q+8+off:q+8+off+size];break
  q+=8+n
 if payload:
  src=a.scratch/f'{mid}.wem';src.write_bytes(payload);wav=a.scratch/f'{mid}.wav';r=subprocess.run([str(a.vgmstream),'-o',str(wav),str(src)],capture_output=True,text=True)
  print(label,mid,r.returncode,r.stdout[:250])
  if r.returncode==0:
   subprocess.run([a.ffmpeg,'-y','-v','error','-i',str(wav),'-c:a','libvorbis','-q:a','4',str(OUT/'audio'/f'{label}.ogg')],check=True);report[label]=dict(event=e,media=mid,bank=list(key),sourceBytes=size)
(OUT/'audio/provenance.json').write_text(json.dumps(report,indent=2))
