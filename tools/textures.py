from pathlib import Path
from dbpf import *
from rw4 import sections
from PIL import Image
import io
packs=[]
OUT=None
def get(i):
 for pack in packs:
  for t in [0x2f4e681b,0x2f4e681c]:
   key=(t,0,i)
   if key in pack.index:return t,pack.get(key)
 raise KeyError(hex(i))
def texture(i):
 t,b=get(i)
 if t==0x2f4e681b:
  s=sections(b);d=next(d for t,d in s if t==0x20003);typ=struct.unpack_from('<I',d)[0];w,h=struct.unpack_from('<HH',d,12);blob=s[struct.unpack_from('<I',d,28)[0]][1]
 else:
  rt,w,h,mips,ps,typ=struct.unpack_from('>6I',b);size=struct.unpack_from('>I',b,24)[0];blob=b[28:28+size]
 if typ==116:
  values=list(struct.unpack_from('<'+'f'*(w*h*4),blob));return dict(width=w,height=h,values=values)
 if typ==21:im=Image.frombytes('RGBA',(w,h),blob[:w*h*4],'raw','BGRA')
 elif typ in [0x31545844,0x35545844]:
  # Standard DDS header around the original compressed mip data; Pillow decodes BC1/BC3.
  hdr=bytearray(128);hdr[:4]=b'DDS ';struct.pack_into('<IIIIIII',hdr,4,124,0x81007,h,w,len(blob),0,1);struct.pack_into('<II4s',hdr,76,32,4,struct.pack('<I',typ));struct.pack_into('<I',hdr,108,0x1000);im=Image.open(io.BytesIO(hdr+blob));im.load()
 else:raise ValueError((hex(i),typ,w,h))
 im.save(OUT/f'{i:08x}.png');return dict(width=w,height=h,file=f'textures/{i:08x}.png')
