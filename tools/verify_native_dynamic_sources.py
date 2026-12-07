"""Execute original dynamic operand reads, including absent resources/scopes."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-dynamic-sources.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();original=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(original).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;ROW=P;REG=P+0x100;VT=P+0x200;SOURCES=P+0x300;TARGETS=P+0x400;OP=P+0x500;BINS=P+0x600;DATA=P+0x800;TABLE=P+0x900;S=0x10008000;STOP=0x40000000;RESOURCE=STOP+0x40
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def resource(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);assert rd(sp+4)==111
 uc.reg_write(UC_X86_REG_EAX,0);uc.reg_write(UC_X86_REG_ESP,sp+8);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,resource,begin=RESOURCE,end=RESOURCE)
cases=[]
for scope in [0,3]:
 for presence,amount in [('present',0),('present',7),('missing-resource',0),('missing-scope',0)]:
  u.mem_write(P,bytes(0x10000));w(REG,VT);w(VT+0x58,RESOURCE)
  u.mem_write(ROW,struct.pack('<BBHI',scope,0x20|scope,0,111))
  w(TARGETS+scope*8,1);w(TARGETS+scope*8+4,OP);u.mem_write(OP,struct.pack('<Iii',222,0,999999))
  if presence!='missing-scope':w(SOURCES+scope*4,BINS)
  w(BINS,DATA);w(BINS+4,DATA+(12 if presence=='present'else 0));w(BINS+8,DATA+12)
  u.mem_write(DATA,struct.pack('<hHii',0,0xffff,amount,10));w(BINS+0x80,TABLE);w(BINS+0x84,TABLE+2);u.mem_write(TABLE,struct.pack('<H',0 if presence=='present'else 0xffff))
  for i,value in enumerate([STOP,1,ROW,REG,SOURCES,TARGETS,0]):w(S+i*4,value)
  u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x6070c0,STOP,count=100000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native dynamic reader did not finish')
  cases.append(dict(scope=scope,presence=presence,amount=amount,ready=bool(u.reg_read(UC_X86_REG_EAX)&255),output=rd(OP+8)))
result=dict(format=1,routine='006070c0',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,providerBoundaries=['explicit resource-to-index lookup','preallocated source bin/index tables and mutable target operands'],scope='Complete native dynamic read and output substitution, not scheduling or a whole unit rule.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete native dynamic source reads')
