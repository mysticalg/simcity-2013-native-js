"""Execute original local/global resource-key property specialization."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-resource-keys.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();original=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(original).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;SOURCE=P;DEST=P+0x100;OPS=P+0x200;PROPS=P+0x300;VT=P+0x400;VALUE=P+0x500;POOL=P+0x600;DATA=P+0x800;S=0x10008000;STOP=0x40000000;LOOKUP=STOP+0x40
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
state={}
def lookup(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);assert rd(sp+4)==0x0d02da46
 if state['present']:w(rd(sp+8),VALUE)
 uc.reg_write(UC_X86_REG_EAX,int(state['present']));uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,lookup,begin=LOOKUP,end=LOOKUP)
cases=[]
for selector in [11,14]:
 for identity in [0,835924091,0xb1731656,0xffffffff]:
  for present,kind in [(True,32),(False,32),(True,9)]:
   u.mem_write(P,bytes(0x10000));w(PROPS,VT);w(VT+0x28,LOOKUP);w(VALUE,identity);u.mem_write(VALUE+0x12,struct.pack('<H',kind))
   w(POOL,DATA);w(POOL+4,DATA+24);w(POOL+8,DATA+24)
   for scope,offset in [(0,0xc),(3,0x24)]:w(SOURCE+offset,scope//3*12);w(SOURCE+offset+4,1)
   u.mem_write(DATA,struct.pack('<IiiIii',111,2,3,222,4,5));u.mem_write(OPS,struct.pack('<IffIHBB',0x0d02da46,1,0,0,0,0,selector))
   for i,value in enumerate([STOP,POOL,0,PROPS,1,OPS,SOURCE,DEST]):w(S+i*4,value)
   state['present']=present;u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,0);u.emu_start(0x601180,STOP,count=100000)
   if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native key specializer did not finish')
   cases.append(dict(selector=selector,identity=identity,present=present,propertyType=kind,local=rd(DATA),globalResource=rd(DATA+12),changes=u.reg_read(UC_X86_REG_EAX)))
result=dict(format=1,routine='00601180',keyGetter='00432130',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,providerBoundaries=['explicit scalar typed property lookup','preallocated private resource-operation pool with no copy/allocation required'],scope='Complete original local/global resource-key property selection; only instance keys with zero type/group are represented by the browser resource bins.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete native resource-key specializations')
