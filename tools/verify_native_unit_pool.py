"""Execute native Unit allocation/cleanup and exact postFillProps stamp block."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_EDI,UC_X86_REG_ESI,UC_X86_REG_EBP,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported native Unit code')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x30000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);P=0x30000000;CORE=P;UNITS=P+0x4000;A=P+0x14000;B=P+0x18000;FREE=P+0x1c000;S=0x10008000;STOP=0x40000000;calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);this=uc.reg_read(UC_X86_REG_ECX)
 if at==0x5ea020:
  assert this==CORE+0x554;calls.append('appendUnit');w(CORE+0x558,rd(CORE+0x558)+0x380)
 else:assert at==0x6220d0;calls.append(['resetUnit',(this-UNITS)//0x380])
 uc.reg_write(UC_X86_REG_ESP,sp+4);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x5ea020,0x6220d0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def snap():return dict(format=1,stamps574=[rd(at)for at in range(A,rd(CORE+0x578),4)],stamps584=[rd(at)for at in range(B,rd(CORE+0x588),4)],free=[rd(at)for at in range(FREE,rd(CORE+0x568),4)])
def run(at,args=[]):
 for i,n in enumerate([STOP,*args]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,CORE);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(at,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native Unit operation did not return')
 return u.reg_read(UC_X86_REG_EAX)
rng=random.Random(0x5ea3a0);cases=[]
for case in range(240):
 n=case%24;initial=dict(format=1,stamps574=[rng.choice([0,1,2,55,0xffffffff])for _ in range(n)],stamps584=[rng.choice([0,1,8,93,0xffffffff])for _ in range(n)],free=rng.sample(range(n),case%(n+1)));tick=rng.randrange(0xffffffff);calls=[];u.mem_write(P,bytes(0x30000));w(CORE+0x554,UNITS);w(CORE+0x558,UNITS+n*0x380);w(CORE+0x55c,UNITS+64*0x380)
 for offset,start,values in[(0x564,FREE,initial['free']),(0x574,A,initial['stamps574']),(0x584,B,initial['stamps584'])]:
  w(CORE+offset,start);w(CORE+offset+4,start+4*len(values));w(CORE+offset+8,start+4096)
  for i,value in enumerate(values):w(start+i*4,value)
 slot=run(0x5ea3a0);allocated=snap();w(CORE+0x17a0,tick);u.reg_write(UC_X86_REG_EDI,CORE);u.reg_write(UC_X86_REG_EBX,slot);u.reg_write(UC_X86_REG_ESI,UNITS+slot*0x380);u.emu_start(0x5e6782,0x5e67a6,count=1000)
 if u.reg_read(UC_X86_REG_EIP)!=0x5e67a6:raise ValueError('PostFillProps native stamp block did not finish')
 setup=snap();creation_tick=rd(UNITS+slot*0x380+0x368);run(0x5dc710,[slot]);released=snap();cases.append(dict(initial=initial,tick=tick,slot=slot,allocated=allocated,setup=setup,creationTick=creation_tick,released=released,calls=calls))
invalidations=[]
for row in cases:
 initial=row['setup'];slot=row['slot'];u.mem_write(P,bytes(0x30000))
 for offset,start,values in[(0x564,FREE,initial['free']),(0x574,A,initial['stamps574']),(0x584,B,initial['stamps584'])]:
  w(CORE+offset,start);w(CORE+offset+4,start+4*len(values));w(CORE+offset+8,start+4096)
  for i,value in enumerate(values):w(start+i*4,value)
 u.reg_write(UC_X86_REG_ESI,CORE);u.reg_write(UC_X86_REG_EBP,slot);u.reg_write(UC_X86_REG_EDI,UNITS+slot*0x380);u.emu_start(0x5df51a,0x5df536,count=1000)
 if u.reg_read(UC_X86_REG_EIP)!=0x5df536:raise ValueError('Native invalidation block did not finish')
 invalidations.append(dict(initial=initial,slot=slot,expected=snap(),inactive65=u.mem_read(UNITS+slot*0x380+0x65,1)[0]))
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(dict(format=1,sourceCodeSha256=sha,routines=['005ea3a0','005dc710','005e6782..005e67a6','005df51a..005df536'],scope='Complete original allocation/free-vector control and actual postFillProps dual-stamp increment/core-clock-copy block, plus exact deletion dual-invalidation/inactive stores. Unit vector append/constructor storage and Unit reset are explicit owners; all stamp/free-list instructions execute unchanged, including uint32 wrap. Preallocated capacity only; this does not claim whole005e66e0 or full005df400 cleanup/observer ownership.',cases=cases,invalidations=invalidations),separators=(',',':'))+'\n');print('Captured',len(cases),'native Unit allocation/setup/cleanup comparisons and',len(invalidations),'invalidation blocks')
