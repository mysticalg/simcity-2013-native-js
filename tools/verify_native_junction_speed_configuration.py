"""Execute the original Vehicle turn-factor initialization and complete typed loader."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EDI,UC_X86_REG_ESI,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-speed-configuration.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha=hashlib.sha256(code).hexdigest();data_sha=hashlib.sha256(data).hexdigest()
if code_sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39' or data_sha not in {'b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb','98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
H=0x30000000;OWNER=H+0x1000;VT=H+0x1100;PROPS=H+0x2000;STACK=0x10008000;STOP=0x40000000;LOOKUP=STOP+16
fields=[('turnSpeed23c',0x0e39e666),('turnSpeed240',0x0e39e66c),('turnSpeed244',0x0e39e671),('turnSpeed248',0x0e3a0910)];rows={};calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=r(sp)
 if at==LOOKUP:
  identity=r(sp+4);out=r(sp+8);calls.append(identity);index=next(j for j,(_,key)in enumerate(fields)if key==identity);row=rows[f'{identity:08x}'];address=PROPS+index*128
  if row is not None:w(out,address)
  value=int(row is not None);pop=8
 else:
  assert at==0x40c4e0;value=uc.reg_read(UC_X86_REG_ECX)+32;pop=0
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [LOOKUP,0x40c4e0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i in range(128):
 u.mem_write(H,bytes(0x10000));u.reg_write(UC_X86_REG_ESI,H);u.reg_write(UC_X86_REG_EDI,0);u.reg_write(UC_X86_REG_ESP,STACK)
 u.emu_start(0x73324c,0x7332b0,count=1000)
 initial={name:rf(H+0x23c+j*4)for j,(name,_)in enumerate(fields)};rows={};calls=[]
 for j,(_,identity)in enumerate(fields):
  mode=(i//(j+1)+j)%4;value=(i*3+j*7+1)/64;row=None if mode==0 else dict(type=13 if mode!=1 else 10,flags=0x30 if mode==3 else 0,value=[value,value+1]if mode==3 else value);rows[f'{identity:08x}']=row
  if row is not None:
   address=PROPS+j*128;u.mem_write(address+0x12,struct.pack('<H',row['type']));u.mem_write(address+32,struct.pack('<f',value))
 w(OWNER,VT);w(VT+0x28,LOOKUP);w(STACK,STOP);w(STACK+4,0 if i%17==0 else OWNER);u.reg_write(UC_X86_REG_ECX,H+0x23c);u.reg_write(UC_X86_REG_ESP,STACK)
 u.emu_start(0x89bfb0,STOP,count=3000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original speed loader did not return')
 cases.append(dict(properties=None if i%17==0 else rows,initial=initial,expected={name:rf(H+0x23c+j*4)for j,(name,_)in enumerate(fields)},queries=[*calls]))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,routines=['0073324c..007332b0','007334b7..007334c3','0089bfb0'],scope='Unmodified source default-initialization fragment and complete original four-field loader. Typed property lookup and Float value accessor are explicit property-container boundaries.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original junction-speed initializations and loaders')
