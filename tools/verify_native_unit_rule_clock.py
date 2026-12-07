"""Execute whole native rule-clock construction/registration initialization.

Clock getter005e4370 and period-key lookup005e49b0 execute unchanged. This
does not emulate live tick dispatch, scheduling priority or probability.
"""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-rule-clock.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported source capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for address,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(address,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;STATE=P;SCHEDULE=P+0x100;CORE=P+0x1000;PERIODS=P+0x4000;STACK=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
queries=[]
def hook(uc,at,size,opaque):
 if at==0x5e4370:queries.append(['tick'])
 elif at==0x5e49b0:queries.append(['period',rd(uc.reg_read(UC_X86_REG_ESP)+4)])
u.hook_add(UC_HOOK_CODE,hook)
def run(at):
 w(STACK,STOP);u.reg_write(UC_X86_REG_ECX,STATE);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(at,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native clock did not return')
 return list(struct.unpack('<7i',u.mem_read(STATE,28)))
u.mem_write(STATE,bytes([0x7f])*28);constructor=run(0x5cad40);cases=[];registry=[0x11,0x22,0x11,0x33]
for tick in [0,1,30,0xffffffff]:
 for created in [0,1,0xfffffff0]:
  for rate in [-1,0,1,30]:
   for mode in range(5):
    u.mem_write(P,bytes(0x10000));initial=constructor.copy();initial[0]=[0,17,-1][len(cases)%3];initial[4]=2 if mode==4 else -1
    u.mem_write(STATE,struct.pack('<7i',*initial));w(CORE,0xd20888);w(CORE+0x17a0,tick);w(CORE+0x18a4,PERIODS);w(CORE+0x18a8,PERIODS+4*len(registry))
    for i,value in enumerate(registry):w(PERIODS+i*4,value)
    schedule=None if mode==0 else dict(rate=rate,counterOffset=[0,-1,7][len(cases)%3],windows=[dict(period=key)for key in ([0,0,0]if mode==1 else[0x11,0x999,0x22])],triggerTime=-1 if mode==1 else 0.5,triggerPeriod=0x33 if mode==2 else 0x999)
    if schedule:
     w(SCHEDULE+4,schedule['rate']);w(SCHEDULE+8,schedule['counterOffset'])
     for i,row in enumerate(schedule['windows']):w(SCHEDULE+12+i*4,row['period'])
     u.mem_write(SCHEDULE+0x30,struct.pack('<f',schedule['triggerTime']));w(SCHEDULE+0x34,schedule['triggerPeriod'])
    w(STACK+4,SCHEDULE if schedule else 0);w(STACK+8,CORE);w(STACK+12,created);queries=[];result=run(0x5cad70)
    cases.append(dict(initial=initial,schedule=schedule,tick=tick,createdTick=created,registry=registry,result=result,queries=queries))
out=dict(format=1,codeSha256=code_sha,readOnlySha256=data_sha,routines=['005cad40','005cad70','005e4370','005e49b0'],scope='Whole original initializer plus actual clock getter and first-match period registry execute unhooked. Initial raw storage, core tick, Unit creation tick and clock keys are explicit. This is registration-state initialization, not full tick dispatch or probability.',constructor=constructor,cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole native rule-clock initializations')
