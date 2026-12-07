"""Execute the actual capacity conversion block in 0061cff0 without hooks."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBP,UC_X86_REG_EDI,UC_X86_REG_ESI,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-bin-property-conversion.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes()
assert hashlib.sha256(code).hexdigest()=='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
assert hashlib.sha256(data).hexdigest()=='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);S=0x10008000;P=0x30000000
def w(at,n):u.mem_write(at,struct.pack('<I',n))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
cases=[]
for value,multiplier in itertools.product([-100,-3.5,-2.5,-1.5,-.5,0,.25,.5,.75,1.5,2.5,7.5,9.5,77.5,65535,4194303],[None,-2,.5,1,1.5,2]):
 fw(P,value);w(S+0x2c,0 if multiplier is None else P+0x100);w(P+0x200,P+0x300)
 if multiplier is not None:fw(P+0x100,multiplier)
 for reg,n in [(UC_X86_REG_EAX,P),(UC_X86_REG_ESP,S),(UC_X86_REG_ESI,0),(UC_X86_REG_EDI,0),(UC_X86_REG_EBP,P+0x200),(UC_X86_REG_MXCSR,0x1f80)]:u.reg_write(reg,n)
 u.emu_start(0x61d0e2,0x61d11c,count=100)
 result=struct.unpack('<i',u.mem_read(P+0x308,4))[0];cases.append(dict(value=value,multiplier=multiplier,expected=result))
a.out.write_text(json.dumps(dict(format=1,block=['0061d0e2','0061d11c'],scope='Original Float32 capacity multiplication and bit conversion, no hooks; controlled inputs and default MXCSR. Not whole unit initialization.',cases=cases),indent=2)+'\n',encoding='utf-8');print(len(cases),'original conversion executions')
