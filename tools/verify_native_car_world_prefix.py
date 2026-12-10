"""Execute whole735d90 prepass with explicit derived kernel boundary call trace."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-world-prefix.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=CODE:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);P=0x30000000;H=P;PRIMARY=P+0x1000;SECONDARY=P+0x2000;STYLES=P+0x3000;POOL=P+0x4000;S=0x10008000;STOP=0x40000000;calls=[];pointers={};case=None
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);arg=lambda i:rd(sp+4+i*4);ret=rd(sp);record=arg(0)
 if at==0x734b80:
  pool,path,side=pointers[record];calls.append(['preferred',pool,path,side,arg(3)]);pop=4
 else:
  pool,path,side,index=pointers[record];phase={0x72e2c0:'prepare',0x72b690:'occupancy',0x72fbc0:'horizon'}[at];calls.append([phase,pool,path,side,index,si(record+16)]);pop=3
  if phase=='prepare'and case['remove']and index%2==0:w(record+16,-1)
  if phase=='occupancy':
   # This check occurs inside the first real735d90 kernel boundary.
   assert all(rd(SECONDARY+j*64+0x24)==rd(SECONDARY+j*64+0x20)and rd(SECONDARY+j*64+0x34)==rd(SECONDARY+j*64+0x30)for j in range(case['paths']))
 uc.reg_write(UC_X86_REG_EAX,0);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x72e2c0,0x72b690,0x72fbc0,0x734b80]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x735d90);cases=[]
for n in range(192):
 case={'paths':n%5,'remove':bool(n&1),'lanes':[rng.randrange(1,5)for _ in range(n%5)],'primary':[],'secondary':[]};u.mem_write(P,bytes(0x10000));w(H+0x110,PRIMARY);w(H+0x114,PRIMARY+case['paths']*56);w(H+0x22c,SECONDARY);w(H+0x230,SECONDARY+case['paths']*64);w(H+0xa8,STYLES);cursor=POOL;pointers={};calls=[]
 for pool,base,stride,start in [('secondary',SECONDARY,64,0),('primary',PRIMARY,56,24)]:
  for path in range(case['paths']):
   queues=[];w(PRIMARY+path*56+20,path);w(STYLES+path*32+4,case['lanes'][path])
   for side in[0,1]:
    at=base+path*stride+start+side*16;ids=[(rng.randrange(100)if rng.randrange(5)else-1)for _ in range(rng.randrange(5))];queues.append(ids);w(at,cursor);w(at+4,cursor+len(ids)*20);pointers[at]=(pool,path,side)
    for index,identity in enumerate(ids):pointers[cursor]=(pool,path,side,index);w(cursor+16,identity);cursor+=20
    cursor+=20
   case[pool].append(queues)
   if pool=='secondary':
    for side in[0,1]:at=base+path*stride+32+side*16;w(at,cursor);w(at+4,cursor+12);cursor+=16
 w(S,STOP);u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x735d90,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original prefix did not return')
 cases.append({'input':case,'calls':calls})
result={'format':1,'routine':'00735d90','sourceCodeSha256':CODE,'scope':'Whole original prepass; only already separately verified derived record/occupancy/horizon/preferred kernels are traced boundaries. Initial secondary encoded vectors must all be cleared before first kernel. Marks alter subsequent original horizon gating.','cases':cases};a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(cases),'whole native world prefixes')
