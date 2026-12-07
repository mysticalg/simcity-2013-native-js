"""Execute original map eligibility and mutation with explicit owned grid spans."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported original code')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);P=0x30000000;REGION=P;SPANS=P+0x100;OPS=P+0x200;ROWS=P+0x300;POINTERS=P+0x400;AVAILABLE=P+0x500;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def call(address,args):
 w(S,STOP)
 for i,n in enumerate(args):w(S+4+i*4,n)
 u.reg_write(UC_X86_REG_ESP,S);u.emu_start(address,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native map function did not return')
 n=u.reg_read(UC_X86_REG_EAX);return n if n<0x80000000 else n-0x100000000
rng=random.Random(0x616530);cases=[]
for case in range(192):
 u.mem_write(P,bytes(0x10000));width=4;height=4;spans=[[0,0,4],[1,1,3],[2,0,4],[3,0,4]][:1+case%4];operations=[];maps=[];max_apply=10 if case%6==0 else 0
 for j in range(1+case%3):
  resource=100+j;capacity=rng.choice([10,100,65535]);values=[rng.choice([-1,0,1,5,10,50,capacity])for _ in range(16)];input_value=rng.choice([-1,0,1,5]);output=input_value if max_apply else rng.choice([-101,-6,-1,0,1,5,10]);operation=dict(resource=resource,input=input_value,output=output);operations.append(operation)
  initial=dict(resource=resource,width=width,height=height,capacity=capacity,values=values,total=str(sum(values)),revision=case%4);maps.append(initial);ptr=P+0x1000+j*0x1000;data=ptr+0x100;w(POINTERS+j*4,ptr);w(ptr+4,capacity);w(ptr+8,width);w(ptr+12,height);w(ptr+16,data);u.mem_write(data,struct.pack('<16i',*values));u.mem_write(ptr+0x20,struct.pack('<q',sum(values)));w(ptr+0x28,initial['revision']);u.mem_write(ROWS+j*12,struct.pack('<Iii',resource,input_value,output))
 w(REGION,SPANS);w(REGION+4,SPANS+12*len(spans));w(OPS,len(operations));w(OPS+4,ROWS)
 for j,span in enumerate(spans):u.mem_write(SPANS+j*12,struct.pack('<3i',*span))
 count=call(0x6167a0,[max_apply,REGION,OPS,POINTERS,AVAILABLE])if max_apply else call(0x6163a0,[REGION,OPS,POINTERS]);available=rd(AVAILABLE)if max_apply else count;apply=max(0,min(count,1+case%7))
 if apply:
  if max_apply:call(0x6169d0,[apply,available,REGION,OPS,POINTERS])
  else:call(0x616530,[apply,REGION,OPS,POINTERS])
 after=[]
 for j,row in enumerate(maps):
  ptr=P+0x1000+j*0x1000;after.append(dict(resource=row['resource'],values=list(struct.unpack('<16i',u.mem_read(ptr+0x100,64))),total=str(struct.unpack('<q',u.mem_read(ptr+0x20,8))[0]),revision=struct.unpack('<I',u.mem_read(ptr+0x28,4))[0]))
 cases.append(dict(operations=operations,maps=maps,spans=spans,maxApply=max_apply,count=count,available=available,apply=apply,after=after))
out=dict(format=1,sourceCodeSha256=sha,routines=['006163a0','00616530','006167a0','006169d0'],scope='Complete original map eligibility/mutation functions execute unchanged against supplied owned Int32 grids and explicit Unit spans. Limited mutations are zero-delta records only, matching the sole limited residential initializer. This does not establish region raster construction, registry initialization, op15 specialization, observer callbacks or live city integration.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(out,separators=(',',':'))+'\n');print('Captured',len(cases),'native map operations')
