"""Execute exact005EB130 creation-reference stores, without a fixture allocator."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ESI,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-transaction-source-reference.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported native source')
u=Uc(UC_ARCH_X86,UC_MODE_32);u.mem_map(0x400000,0x900000);u.mem_map(0x30000000,4096);u.mem_write(0x401000,code);TX=0x30000000;REF=TX+512;cases=[]
for slot in[-1,0,3,0x7fffffff]:
 for stamp in[0,19,0x80000000,0xffffffff]:
  before=[(0x17283940+i*0x113311)&0xffffffff for i in range(16)];u.mem_write(TX,struct.pack('<16I',*before));u.mem_write(REF,struct.pack('<iI',slot,stamp));u.reg_write(UC_X86_REG_EAX,REF);u.reg_write(UC_X86_REG_ESI,TX);u.emu_start(0x5eb1d8,0x5eb1ef,count=32)
  if u.reg_read(UC_X86_REG_EIP)!=0x5eb1ef:raise ValueError('Native reference producer did not reach boundary')
  after=list(struct.unpack('<16I',u.mem_read(TX,64)));cases.append(dict(slot=slot,stamp=stamp,before=before,after=after))
result=dict(format=1,sourceCodeSha256=sha,routine='005eb130',span=['005eb1d8','005eb1ef'],scope='Exact original CreateTransaction stores copy the resolved Unit reference into both +8/+c and +10/+14. Selection, allocator, prototype inventory and source-reference resolver remain separate already-required owners.',cases=cases);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original transaction reference writes')
