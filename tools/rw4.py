from pathlib import Path
import struct,json,math

def sections(b):
 assert b[:8]==b'\x89RW4w32\0'
 n=struct.unpack_from('<I',b,32)[0];start=struct.unpack_from('<I',b,48)[0];end=struct.unpack_from('<I',b,68)[0];s=[]
 for j in range(n):
  p,z,size,align,ind,t=struct.unpack_from('<IIIIII',b,start+j*24);p+=end if t==0x10030 else 0
  assert p+size<=len(b)
  s.append((t,b[p:p+size]))
 return s

def model(b):
 s=sections(b);result=[];bindings={}
 for t,d in s:
  if t==0x2001a:
   me,one,ma=struct.unpack_from('<III',d);bindings[me]=ma
 for mi,(t,d) in enumerate(s):
  if t!=0x20009:continue
  h=struct.unpack_from('<10I',d);ta=s[h[2]][1];th=struct.unpack_from('<7I',ta);ib=s[th[6]][1];fmt='I' if th[4]==102 else 'H';sz=4 if fmt=='I' else 2;indices=list(struct.unpack_from('<'+fmt*h[6],ib,h[5]*sz));vh=struct.unpack_from('<7I',s[h[9]][1]);vf=s[vh[0]][1];vb=s[vh[6]][1];count=struct.unpack_from('<H',vf,12)[0];stride=struct.unpack_from('>H',vf,14)[0];els=[]
  for k in range(count):
   off,typ,usage=struct.unpack_from('>HHH',vf,25+k*12);idx=vf[31+k*12];els.append((off,typ,usage,idx))
  pos=[];normal=[];uv=[];topuv=[];color=[];columns=[]
  for j in range(vh[3]):
   for off,typ,usage,idx in els:
    p=j*stride+off
    if usage==0 and typ==2:pos.extend(struct.unpack_from('<fff',vb,p))
    if usage==3:
     if typ==2:normal.extend(struct.unpack_from('<fff',vb,p))
     elif typ==5:normal.extend((v-127.5)/127.5 for v in vb[p:p+3])
    if usage==5 and idx==0 and typ in (1,3):
     uv.extend(struct.unpack_from('<ff',vb,p))
     topuv.extend(struct.unpack_from('<ff',vb,p+8) if typ==3 else (0,0))
    if usage==10 and typ==4:
     # D3DCOLOR is packed ARGB: little-endian bytes are B, G, R, A.
     color.extend([vb[p+2]/255,vb[p+1]/255,vb[p]/255]);columns.append(vb[p+2])
  if not pos:continue
  tex={};ma=bindings.get(mi)
  if ma is not None:
   md=s[ma][1]
   # Locate validated seven-record reference table, rather than assuming the varying material prefix size.
   for p in range(32,len(md)-167,4):
    slots=[struct.unpack_from('<I',md,p+k*24)[0]&255 for k in range(7)]
    if slots==[45,0,1,2,3,4,5]:
     tex={str(k):f'{struct.unpack_from("<I",md,p+(k+1)*24+8)[0]:08x}' for k in range(6)};break
  result.append(dict(position=pos,normal=normal,uv=uv,topuv=topuv,columns=columns,color=color,indices=indices,textures=tex))
 return result
