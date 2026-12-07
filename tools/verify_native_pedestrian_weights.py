"""Run complete captured 0083bac0 over bounded controlled Float tables."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_ESP

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--receipt',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported original pedestrian source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code)
P=0x30000000;GRAPH=P+0x1000;LENGTHS=P+0x2000;FIRST=P+0x4000;SECOND=P+0x6000;S=0x10008000;STOP=0x40000000
def word(address,value):u.mem_write(address,struct.pack('<I',value&0xffffffff))
def read(address,count):return list(struct.unpack('<'+'f'*count,u.mem_read(address,count*4)))if count else[]
f=lambda value:struct.unpack('<f',struct.pack('<f',value))[0]
rng=random.Random(0x83bac0);cases=[]
for size in list(range(25))+[31,32,33,63,64,65,255]:
 for extra in [0,3]:
  lengths=[f(rng.choice([0,-0.,.001,1.25,100,10000])*rng.uniform(.1,2))for _ in range(size+extra)]
  first=[f(-7)]*size;second=[f(-8)]*(size+extra)
  u.mem_write(P,bytes(0x8000));word(P+0x84,FIRST);word(P+0x88,FIRST+size*4);word(P+0x94,SECOND);word(P+0xa4,GRAPH);word(GRAPH+0x90,LENGTHS)
  if lengths:u.mem_write(LENGTHS,struct.pack('<'+'f'*len(lengths),*lengths))
  if first:u.mem_write(FIRST,struct.pack('<'+'f'*len(first),*first))
  if second:u.mem_write(SECOND,struct.pack('<'+'f'*len(second),*second))
  word(S,STOP);u.reg_write(UC_X86_REG_ECX,P);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x83bac0,STOP,count=100000)
  cases.append(dict(lengths=lengths,first=first,second=second,expected=[read(FIRST,size),read(SECOND,size+extra)]))
result=dict(format=1,routine='0083bac0',sourceCodeSha256=code_sha,sourceExecutableSha256=exe_sha,scope='Complete original copy routine executes without hooks. Explicit controlled storage and lengths exercise empty, remainder, unrolled and tail-preservation cases. Vector sizing and live actor motion are not claimed.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'complete original pedestrian route-weight copies')
