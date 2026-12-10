"""Execute whole83b630 round-robin context budget and updated-byte behavior."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xa00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);P=0x30000000;HANDLER=P;VT=P+0x1000;CONTEXTS=P+0x2000;CVT=P+0x3000;S=0x10008000;STOP=0x40000000;NEXT=STOP+4;REFRESH=STOP+8;PROCESS=STOP+12
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);pop=4;value=0
 if at==NEXT:
  cursor=rd(rd(sp+4))
  if count:value=CONTEXTS+cursor*256;w(rd(sp+4),(cursor+1)%count)
 elif at==REFRESH:trace.append(['refresh',(rd(sp+4)-CONTEXTS)//256])
 elif at==PROCESS:trace.append(['process',(uc.reg_read(UC_X86_REG_ECX)-CONTEXTS)//256,rd(sp+4)])
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[NEXT,REFRESH,PROCESS]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i in range(80):
 count=i%5;start=i%count if count else 0;flags=[1 if(i>>j)&1 else 0 for j in range(count)];trace=[];u.mem_write(P,bytes(0x4000));w(HANDLER,VT);w(HANDLER+0x130,start);w(VT+0xb8,NEXT);w(VT+0xa4,REFRESH);w(CVT+8,PROCESS)
 for j,flag in enumerate(flags):w(CONTEXTS+j*256,CVT);u.mem_write(CONTEXTS+j*256+0x88,bytes([flag]))
 w(S,STOP);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.emu_start(0x83b630,STOP,count=10000)
 cases.append(dict(cursor=start,flags=flags,trace=trace,nextCursor=rd(HANDLER+0x130),nextFlags=[u.mem_read(CONTEXTS+j*256+0x88,1)[0]for j in range(count)]))
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(dict(format=1,routine='0083b630',sourceCodeSha256=sha,scope='Whole native two-context owner executes. The actual iterator/refresh/process interfaces receive explicit controlled cyclic contexts; no production iterator or route-cost result is substituted.',cases=cases),separators=(',',':'))+'\n');print('Captured',len(cases),'whole original context-budget passes')
