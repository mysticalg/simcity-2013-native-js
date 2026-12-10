"""Execute whole005E5710 with explicit native phase interfaces and original journal."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-core-ticks.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=rsha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;CORE=P;CVT=P+0x2000;STREAM=P+0x3000;SVT=P+0x3400;S=0x10008000;STOP=0x40000000;BUDGET=STOP+0x10;WRITE=STOP+0x20
names={0x5e1dd0:'prepare',0x5de850:'beforeLastTick',0x5d0110:'advancePeriods',0x5dcc40:'phase5dcc40',0x5dcf80:'phase5dcf80',0x5dea60:'phase5dea60',0x5dd340:'phase5dd340',0x5d01d0:'finishFrame',BUDGET:'processBudget'}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda n:rd(sp+4+n*4);pop=0;value=0
 if at==WRITE:assert arg(1)==4;writes.append(bytes(u.mem_read(arg(0),4)).hex());value=1;pop=2
 else:
  name=names[at];args=[]
  if at==BUDGET:assert arg(0)==0x7fffffff;args=[arg(0)];pop=1
  elif at==0x5d01d0:args=[struct.unpack('<f',u.mem_read(sp+4,4))[0]];pop=1
  calls.append([name,rd(CORE+0x17a0),*args]);value=row['prepare']if name=='prepare'else row['phases'][['phase5dcc40','phase5dcf80','phase5dea60','phase5dd340'].index(name)]if name.startswith('phase')else 0
  if name=='phase5dcc40':w(CORE+0x17b0,99)
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[*names,WRITE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i,(ticks,tick,last,phases)in enumerate(itertools.product([0,1,3],[0,0xfffffffe],[0,3,0xffffffff],[[0,0,0,0],[1,0,0,0],[-1,1,0,0],[0x7fffffff,1,0,0]])):
 row=dict(ticks=ticks,tick=tick,last=last,phases=phases,prepare=[0,7,-1][i%3],remainder=[0,.25,.9999999403953552][i%3]);calls=[];writes=[];u.mem_write(P,bytes(0x10000));w(CORE,CVT);w(CVT+0x260,BUDGET);w(CORE+0x18f8,STREAM);w(STREAM,SVT);w(SVT+0x38,WRITE);w(CORE+0x17a0,tick);w(CORE+0x1904,last);u.mem_write(CORE+0x179c,struct.pack('<f',row['remainder']));w(CORE+0x17b0,17)
 w(S,STOP);w(S+4,ticks);u.reg_write(UC_X86_REG_ECX,CORE);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x5e5710,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original core stepping did not return')
 cases.append(dict(input=row,expected=dict(calls=calls,writes=writes,word17a0=rd(CORE+0x17a0),word1904=rd(CORE+0x1904),word17b0=rd(CORE+0x17b0),count1890=si(CORE+0x1890))))
result=dict(format=1,routine='005e5710',codeSha256=sha,readOnlySha256=rsha,scope='Whole integer tick stepping and original journal; typed phase/handler interfaces are explicit. Phase bodies, Float-based live accumulation and full periodic Unit dispatch are not claimed by this scheduler-order comparison.',cases=cases);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original core tick batches')
