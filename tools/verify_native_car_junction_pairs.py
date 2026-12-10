"""Execute both original paired-road kind/path lookups on actual node records."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-junction-pairs.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha=hashlib.sha256(code).hexdigest()
if sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39':raise ValueError('Unsupported original code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);H=0x30000000;RECORD=H+0x1000;ROWS=H+0x2000;MAP=H+0x4000;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);out=r(sp+4);node=r(r(sp+8));w(out,MAP if node==17 else H+0x28);uc.reg_write(UC_X86_REG_EAX,out);uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,r(sp))
u.hook_add(UC_HOOK_CODE,hook,begin=0x9072c0,end=0x9072c0)
def query(address,node,path):
 for j,n in enumerate([STOP,node,path]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(address,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original junction-pair lookup did not return')
 return u.reg_read(UC_X86_REG_EAX)<<0 if u.reg_read(UC_X86_REG_EAX)<0x80000000 else u.reg_read(UC_X86_REG_EAX)-0x100000000
cases=[]
for i in range(192):
 pairs=[[[0,1],[2,3]],[[0,-1],[1,2]],[[2,1],[0,3]],[[-1,-1],[0,1]]][i%4];order=[(i+j)%4 for j in range(i%5)];records=[dict(encoded=path*2+((i+j)&1))for j,path in enumerate(order)];kinds=[(i+j)%6+1 for j in range(len(records))]
 u.mem_write(H,bytes(0x10000));w(H+0x14,RECORD);w(MAP+0x14,0);w(RECORD,ROWS);w(RECORD+4,ROWS+len(records)*0x5c)
 for j,pair in enumerate(pairs):w(RECORD+0x94+j*32,pair[0]);w(RECORD+0x98+j*32,pair[1])
 for j,record in enumerate(records):w(ROWS+j*0x5c,record['encoded']);w(ROWS+j*0x5c+8,kinds[j])
 node=17 if i%7 else 18;path=(i//3)%6;expected=dict(kind=query(0x6c7360,node,path),paired=query(0x6c7030,node,path));cases.append(dict(input=dict(node=node,path=path,record=dict(records=records,connectionKinds=kinds,throughPairs=pairs)),expected=expected))
result=dict(format=1,sourceCodeSha256=sha,routines=['006c7360','006c7030'],scope='Whole unchanged paired-kind and paired-path lookups. Node hash resolution is the sole original registry boundary; source vector ordering and both through-pairs execute natively.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original junction pair lookups')
