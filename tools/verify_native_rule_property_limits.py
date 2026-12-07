"""Execute the installed UnitRule property specializer with explicit property inputs."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--receipt',type=Path,required=True)
p.add_argument('--rdata',type=Path,required=True)
p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-rule-property-limits.json')
a=p.parse_args();receipt=json.loads(a.receipt.read_text(encoding='utf-8'))
code=Path(receipt['dump']).read_bytes();original=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(original).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
# This constant is in captured read-only data, not guessed protected .data.
if rdata[0xd20de4-0xcee000:0xd20de4-0xcee000+4]!=bytes.fromhex('0000404b'):raise ValueError('Unsupported native property rounding constant')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
S=0x10008000;P=0x30000000;SOURCE=P+0x100;DEST=P+0x300;OPS=P+0x500;PROPS=P+0x800;VT=P+0xa00;VALUE=P+0xc00;POOL=P+0x1000;STOP=0x40000000;LOOKUP=STOP+0x40
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
state={}
def lookup(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 assert rd(sp+4)==0x0e33502e
 if state['present']:w(rd(sp+8),VALUE)
 uc.reg_write(UC_X86_REG_EAX,int(state['present']));uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,lookup,begin=LOOKUP,end=LOOKUP)
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
rows=[];rng=random.Random(0x601180)
expressions=[(4,.25,0),(40,.25,0),(400,.25,0),(4,.5,0),(40,.5,0),(6,.25,0),(10,.25,0),(14,.25,0),(18,.25,0),(0,1,0),(1,1,.5),(2,1,.5)]
expressions += [(f(rng.uniform(0,1000)),f(rng.uniform(.01,2)),f(rng.uniform(0,10)))for _ in range(64)]
for selector in [5,6]:
 for n,(value,multiplier,addend)in enumerate(expressions):
  for present,kind in [(True,13),(False,13),(True,9)]:
   u.mem_write(P,bytes(0x10000));w(PROPS,VT);w(VT+0x28,LOOKUP)
   u.mem_write(VALUE,struct.pack('<f',value));u.mem_write(VALUE+0x12,struct.pack('<H',kind))
   w(SOURCE+0x3c,1);w(SOURCE+0x40,25)
   u.mem_write(OPS,struct.pack('<IffIHBB',0x0e33502e,multiplier,addend,0,0,0,selector))
   for i,v in enumerate([STOP,POOL,0,PROPS,1,OPS,SOURCE,DEST]):w(S+i*4,v)
   state['present']=present;u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,0);u.reg_write(UC_X86_REG_MXCSR,0x1f80)
   try:u.emu_start(0x601180,STOP,count=100000)
   except Exception:print('failed',selector,n,present,kind,'at',hex(u.reg_read(UC_X86_REG_EIP)));raise
   if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native specializer did not finish')
   rows.append(dict(selector=selector,value=value,multiplier=multiplier,addend=addend,present=present,propertyType=kind,baseMin=1,baseMax=25,expectedMin=rd(DEST+0x3c),expectedMax=rd(DEST+0x40),changes=u.reg_read(UC_X86_REG_EAX)))
result=dict(format=1,routine='00601180',registryDispatch='005f7740 -> 00601fa0 -> 00601180',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,sourceReadOnlySha256=hashlib.sha256(rdata).hexdigest(),roundingConstantAddress='00d20de4',roundingConstantBytes='0000404b',providerBoundaries=['explicit property lookup and scalar typed property value','zero-length source data pool and empty transport vector','ordinary SSE round-to-nearest state'],scope='Full original scalar minimum/maximum specializer, including native copy, Float type check, expression and rounding. No numeric expression or rule-write instruction is hooked. Not scheduling, departure or traffic integration.',cases=rows)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(rows),'native scalar property cases')
