"""Read-only DBPF v3 and RefPack decoder. See third_party/OpenSCP attribution."""
from pathlib import Path
import struct,mmap

def unpack(b,n):
 assert b[1]==251
 p=2+(4 if b[0]&128 else 3)*(2 if b[0]&1 else 1);o=bytearray()
 while p<len(b):
  c=b[p];p+=1;l=0;d=0;stop=False
  if c>=252: a=c&3;stop=True
  elif c>=224:a=((c&31)+1)*4
  elif c>=192:
   x,y,z=b[p:p+3];p+=3;a=c&3;l=((c&12)<<6|z)+5;d=(((c&16)<<4|x)<<8|y)+1
  elif c>=128:
   x,y=b[p:p+2];p+=2;a=x>>6;l=(c&63)+4;d=((x&63)<<8|y)+1
  else:
   x=b[p];p+=1;a=c&3;l=((c&28)>>2)+3;d=((c&96)<<3|x)+1
  o.extend(b[p:p+a]);p+=a
  if l:
   assert d<=len(o)
   while l:
    k=min(l,d);o.extend(o[-d:][:k]);l-=k
  if stop:break
 assert len(o)==n,(len(o),n)
 return bytes(o)

class Package:
 def __init__(self,path):
  self.path=Path(path);self.f=self.path.open('rb');self.b=mmap.mmap(self.f.fileno(),0,access=mmap.ACCESS_READ);b=self.b
  if b[:4]!=b'DBPF' or struct.unpack_from('<I',b,4)[0]!=3:raise ValueError('Expected DBPF version 3')
  n=struct.unpack_from('<I',b,36)[0];p=struct.unpack_from('<I',b,64)[0];flags=struct.unpack_from('<I',b,p)[0];p+=4;shared={};self.index={}
  if flags not in [4,5,6,7]:raise ValueError('Unsupported DBPF index header')
  for j in range(3):
   if flags&(1<<j):shared[j]=struct.unpack_from('<I',b,p)[0];p+=4
  for _ in range(n):
   v=[]
   for j in range(3):
    if j in shared:v.append(shared[j])
    else:v.append(struct.unpack_from('<I',b,p)[0]);p+=4
   i,off,sz,n,comp,fl=struct.unpack_from('<IIIIhH',b,p);p+=20;sz&=0x7fffffff
   assert off+sz<=len(b) and comp in [-1,0];self.index[v[0],v[1],i]=(off,sz,n,comp)
 def get(self,key):
  off,sz,n,c=self.index[key];b=self.b[off:off+sz];return unpack(b,n) if c==-1 else b[:n]
