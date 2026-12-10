"""Execute the complete original empty-opposing-traffic signal request."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-empty-signal-request.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha=hashlib.sha256(code).hexdigest();data_sha=hashlib.sha256(data).hexdigest()
if sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39' or data_sha not in {'b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb','98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);H=0x30000000;RECORD=H+0x1000;MAP=H+0x4000;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def r(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);out=r(sp+4);node=r(r(sp+8));w(out,MAP if node==17 else H+0x28);uc.reg_write(UC_X86_REG_EAX,out);uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,r(sp))
u.hook_add(UC_HOOK_CODE,hook,begin=0x9072c0,end=0x9072c0);cases=[]
for i in range(256):
 phases=[dict(paths=[0,1],duration=4,elapsed=float(i%7),phase=i%4,flags=[0,1,0,0,0]),dict(paths=[2,3],duration=4,elapsed=float((i//3)%7),phase=(i//4)%4,flags=[0,0,0,(i//16)%2,0])];node=17 if i%11 else 18;path=(i//7)%6
 u.mem_write(H,bytes(0x10000));w(H+0x14,RECORD);w(MAP+0x14,0)
 for j,phase in enumerate(phases):
  at=RECORD+0x94+j*32;w(at,phase['paths'][0]);w(at+4,phase['paths'][1]);fw(at+8,phase['duration']);fw(at+16,phase['elapsed']);w(at+20,phase['phase']);u.mem_write(at+24,bytes(phase['flags']))
 for j,n in enumerate([STOP,node,path]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x6c6c80,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original signal request did not return')
 expected=[{**phase,'elapsed':rf(RECORD+0xa4+j*32),'flags':list(u.mem_read(RECORD+0xac+j*32,5))}for j,phase in enumerate(phases)];cases.append(dict(input=dict(phases=phases,node=node,path=path),expected=expected))
result=dict(format=1,sourceCodeSha256=sha,sourceReadOnlySha256=data_sha,routines=['006c6c80'],scope='Whole unchanged signal request body and original one-unit Float threshold. Node hash lookup is the sole registry boundary; both mutable native signal-phase records execute unchanged.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original empty-signal requests')
