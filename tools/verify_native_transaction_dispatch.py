"""Execute the complete original deferred transaction-queue consumer."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-transaction-dispatch.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();original=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(original).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;CORE=P;STAMPS=P+0x4000;UNITSTAMPS=P+0x5000;QUEUE=P+0x6000;S=0x10008000;STOP=0x40000000
targets=[0x5d4dd0,0x5e5bc0,0x5e1f30,0x5e5d20];state={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def row(at,values):u.mem_write(at,struct.pack('<6I',*(v&0xffffffff for v in values)))
def dispatch(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);kind=targets.index(at);count=[1,1,2,3][kind];args=[rd(sp+4+i*4)for i in range(count)]
 if kind==3:args[1]=struct.unpack('<i',struct.pack('<I',args[1]))[0]
 assert uc.reg_read(UC_X86_REG_ECX)==CORE;state['calls'].append(dict(kind=kind,args=args))
 if kind==0 and args[0]==0:
  if state['append']:
   at=rd(CORE+0x1880);row(at,[2,7,17,-1,-1,0]);w(CORE+0x1880,at+24)
  if state['invalidate']:w(STAMPS+4,12)
 uc.reg_write(UC_X86_REG_ESP,sp+4+count*4);uc.reg_write(UC_X86_REG_EIP,ret)
for target in targets:u.hook_add(UC_HOOK_CODE,dispatch,begin=target,end=target)
rows=[[0,0,10,-1,-1,0],[1,1,11,-1,-1,0],[2,2,12,-1,-1,0],[3,3,13,99,0,20],[3,4,14,100,1,999],[4,5,15,-1,-1,0],[0,6,0,-1,-1,0]];cases=[]
for append in [False,True]:
 for invalidate in [False,True]:
  u.mem_write(P,bytes(0x10000));w(CORE+0x165c,STAMPS);w(CORE+0x584,UNITSTAMPS);w(CORE+0x187c,QUEUE);w(CORE+0x1880,QUEUE+len(rows)*24);w(CORE+0x1884,QUEUE+0x1000)
  for i in range(8):w(STAMPS+i*4,10+i)
  w(UNITSTAMPS,20);w(UNITSTAMPS+4,21)
  for i,value in enumerate(rows):row(QUEUE+i*24,value)
  w(S,STOP);state=dict(append=append,invalidate=invalidate,calls=[]);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,CORE);u.emu_start(0x5e6450,STOP,count=100000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native queue consumer did not finish')
  cases.append(dict(append=append,invalidate=invalidate,calls=state['calls'],remaining=(rd(CORE+0x1880)-QUEUE)//24))
result=dict(format=1,routine='005e6450',dispatchTargets=[f'{v:08x}'for v in targets],sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,providerBoundaries=['the four core dispatch callees; their internals are separate','explicit stamp tables, preallocated queue, reentrant append and lifetime invalidation'],scope='Complete original queue traversal, lifetime filtering, target invalidation, appended-record processing and final queue clearing. Does not create a vehicle actor.',rows=rows,cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete native deferred dispatch executions')
