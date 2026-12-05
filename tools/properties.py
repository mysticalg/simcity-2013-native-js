from pathlib import Path
import struct,sqlite3,json

def props(b, metadata=False):
 p=4;out={}
 def read(fmt):
  nonlocal p
  r=struct.unpack_from('>'+fmt,b,p);p+=struct.calcsize('>'+fmt);return r[0] if len(r)==1 else list(r)
 def value(t,f):
  nonlocal p
  if t in {1,9,10,13,32,34,48,49,50,51,52,57}:return read({1:'B',9:'i',10:'I',13:'f',32:'III',34:'II',48:'ff',49:'fff',50:'fff',51:'ffff',52:'ffff',57:'ffffff'}[t])
  if t in (18,19):
   n=read('I');n=read('B') if n==0 and f&256 and t==18 else n;n*=2 if t==19 else 1;assert p+n<=len(b);s=b[p:p+n];p+=n;return s.decode('utf-16be' if t==19 else 'utf8',errors='replace')
  if t==56:
   fl=read('H');u=read('f') if fl==15 else None;n={12:3,13:4}.get(fl,12);return dict(flags=fl,unknown=u,matrix=read('f'*n))
  raise ValueError(t)
 for _ in range(struct.unpack_from('>I',b)[0]):
  h=read('I');t=read('H');f=read('H')
  if f&48==0:v=value(t,f)
  elif f&64:v=None
  else:
   count=read('I');stride=read('I');assert count<100000;v=[value(t,0) for _ in range(count)]
  out[f'{h:08x}']={'type':t,'flags':f,'value':v} if metadata else v
 assert p==len(b),(p,len(b))
 return out
