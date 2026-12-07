"""Execute original core startup dispatch with registered observer/handler interfaces."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-core-transaction-start.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();original=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(original).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;CORE=P;CVT=P+0x2000;TXS=P+0x3000;TX=TXS+7*200;OBS=P+0x4000;OBSOBJ=P+0x4100;OVT=P+0x4200;HANDLERS=P+0x5000;HOBJ=P+0x5100;HVT=P+0x5200;S=0x10008000;STOP=0x40000000;RESOLVE=STOP+0x40;OBSERVER=STOP+0x60;HANDLER=STOP+0x80
state={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def busy():return u.mem_read(CORE+0x406,1)[0]
def callback(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);this=uc.reg_read(UC_X86_REG_ECX)
 if at==RESOLVE:
  assert this==CORE and rd(sp+4)==0x54abdf8c;count=1;uc.reg_write(UC_X86_REG_EAX,state['index']&0xffffffff)
 elif at==OBSERVER:
  assert rd(sp+4)==TX and rd(sp+8)==7;count=2;n=(this-OBSOBJ)//4;state['calls'].append(dict(kind='observer',index=n,id=7,busy=busy()))
  if n==0 and state['mutate']:
   w(OBS+state['observers']*4,OBSOBJ+state['observers']*4);w(OBSOBJ+state['observers']*4,OVT);w(CORE+0x1e8,OBS+(state['observers']+1)*4)
   w(TX+0xc4,1);w(CORE+0x268,HANDLERS+8)
 else:
  assert rd(sp+4)==7 and rd(sp+8)==TX;count=2;n=(this-HOBJ)//4;state['calls'].append(dict(kind='handler',index=n,id=7,busy=busy()))
 uc.reg_write(UC_X86_REG_ESP,sp+4+count*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [RESOLVE,OBSERVER,HANDLER]:u.hook_add(UC_HOOK_CODE,callback,begin=at,end=at)
cases=[]
for initial_busy in [0,1,5]:
 for handler_index in [-1,0,1]:
  for observers in [0,2]:
   for handlers in [0,2]:
    for mutate in ([False,True]if observers else[False]):
     u.mem_write(P,bytes(0x10000));w(CORE,CVT);w(CVT+0xf8,RESOLVE);w(CORE+0x166c,TXS);w(TX+4,0x54abdf8c);w(TX+0xc4,0xffffffff);u.mem_write(CORE+0x406,bytes([initial_busy]))
     w(CORE+0x1e4,OBS);w(CORE+0x1e8,OBS+observers*4);w(OVT+0x88,OBSERVER)
     for i in range(observers):w(OBS+i*4,OBSOBJ+i*4);w(OBSOBJ+i*4,OVT)
     w(CORE+0x264,HANDLERS);w(CORE+0x268,HANDLERS+handlers*4);w(HVT+0x28,HANDLER)
     for i in range(2):w(HANDLERS+i*4,HOBJ+i*4);w(HOBJ+i*4,HVT)
     w(S,STOP);w(S+4,7);state=dict(index=handler_index,observers=observers,mutate=mutate,calls=[]);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,CORE);u.emu_start(0x5d4dd0,STOP,count=100000)
     if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native core startup did not finish')
     cases.append(dict(busy=initial_busy,handlerIndex=handler_index,observers=observers,handlers=handlers,mutate=mutate,expected=dict(calls=state['calls'],handlerIndex=struct.unpack('<i',u.mem_read(TX+0xc4,4))[0],busy=busy())))
result=dict(format=1,routine='005d4dd0',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,providerBoundaries=['handler-index registry','observer slot88 and handler slot28 consumers','preallocated transaction/interface arrays'],scope='Complete original core startup, including observer argument order, fixed observer count, current handler state and busy-byte restoration. Actual common/car actor initialization remains inside the handler provider.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete native core startup executions')
