"""Compare complete original 005cbfa0 property-set selection and fallback."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported original code')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);P=0x30000000;REG=P;VT=P+0x100;REF=0x40000010;LOOKUP=0x40000020;OUT=P+0x200;S=0x10008000;STOP=0x40000000
def w(at,value):u.mem_write(at,struct.pack('<I',value&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);target=rd(sp);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_ESP,sp+4+4*pop);u.reg_write(UC_X86_REG_EIP,target)
def hook(uc,address,size,data):
 if address==0x405da0:ret(REG,0)
 elif address==REF:ret(0,0)
 elif address==LOOKUP:
  sp=uc.reg_read(UC_X86_REG_ESP);key=(rd(sp+4),rd(sp+8));found=by_key.get(key);queries.append(list(key))
  if found:w(rd(sp+12),found)
  ret(int(bool(found)),3)
 elif address==0x431bf0:
  sp=uc.reg_read(UC_X86_REG_ESP);owner=rd(sp+4);field=rd(sp+8);rows=by_pointer[owner]['properties'].get(f'{field:08x}')
  if rows is not None:
   at=owner+0x100+(0x200 if field==0xca5cf4b else 0);w(rd(sp+12),len(rows));w(rd(sp+16),at)
   for i,key in enumerate(rows):u.mem_write(at+i*12,struct.pack('<3I',*key))
  ret(int(rows is not None),0)
u.hook_add(UC_HOOK_CODE,hook);cases=[]
for profile in range(6):
 for alternate in [0,0x40e0c100,0x40e0c101,0x40e0c102]:
  for selector in [0,1,2,3,77,0x14e5cde1,0xdeadbeef]:
   u.mem_write(P,bytes(0x10000));w(REG,VT);w(VT+0x2c,LOOKUP);w(VT,REF);w(VT+4,REF)
   sets=[dict(instance=1234,group=0x40e0c100,properties={}),dict(instance=1234,group=0x40e0c101,properties={}),dict(instance=0x14e5cde1,group=0x40e0c100,properties={}),dict(instance=0x14e5cde1,group=0x40e0c101,properties={})]
   for row in sets[:2]:
    if profile>=1:row['properties']['0ca5cf4a']=[[0x14e5cde1,0,0],[0xdeadbeef,0,0],[0,0,0]][:profile%4]
    if profile>=3:row['properties']['0ca5cf4b']=[[77,0,0],[88,0,0],[99,0,0]]
    if profile==5:row['properties']['0ca5cf4a']=[[0x14e5cde1,0,0x40e0c101]]
   by_key={};by_pointer={}
   for i,row in enumerate(sets):
    ptr=P+0x1000+i*0x1000;w(ptr,VT);w(ptr+8,row['instance']);w(ptr+16,row['group']);by_key[(row['instance'],row['group'])]=ptr;by_pointer[ptr]=row
   queries=[];w(S,STOP);w(S+4,P+0x1000);w(S+8,alternate);w(S+12,selector);w(S+16,OUT);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x5cbfa0,STOP,count=10000)
   if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native property-view resolver did not return')
   selected=by_pointer[rd(OUT)];cases.append(dict(base=sets[0],sets=sets,alternateGroup=alternate,selector=selector,queries=queries,result=[selected['instance'],selected['group']]))
out=dict(format=1,sourceCodeSha256=sha,routine='005cbfa0',scope='Whole original property-set resolver with supplied property-array reader, registry lookup and reference-count interfaces. Tests selector indexes, aliases, group overrides, missing lookups and base fallback; does not claim observer callbacks or live Unit creation.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(out,separators=(',',':'))+'\n');print('Captured',len(cases),'native property-view resolutions')
