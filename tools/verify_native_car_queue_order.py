"""Execute whole original road-queue introsort and its heap fallback, unhooked."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-queue-order.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=CODE:raise ValueError('Unsupported original executable')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code)
P=0x30000000;S=0x10008000;STOP=0x40000000;rng=random.Random(0x7264f0);cases=[]
bits=lambda n:struct.unpack('<I',struct.pack('<f',n))[0]
for mode in['sort','heap']:
 for direction in[0,1]:
  for i in range(160 if mode=='sort'else 48):
   count=([0,1,2,27,28,29,31,32,63,64,127,128,255,256,511,512][i%16]if i<64 else rng.randrange(193))
   keys=[j if i%8==0 else count-j if i%8==1 else 0 if i%8==2 else (j%3-1) if i%8==3 else min(j,count-j) if i%8==4 else rng.choice([-0.0,0.0,.5,1,-1,17])if i%8==5 else rng.uniform(-200,200)for j in range(count)]
   values=[[bits(v),rng.getrandbits(32),rng.getrandbits(32),rng.getrandbits(32),j]for j,v in enumerate(keys)]
   u.mem_write(P,b''.join(struct.pack('<5I',*row)for row in values));args=[P,P+count*20,0]if mode=='sort'else[P,P+count*20,P+count*20,0]
   u.mem_write(S,struct.pack('<'+'I'*(len(args)+1),STOP,*args));u.reg_write(UC_X86_REG_ESP,S)
   u.emu_start((0x7264f0 if direction==0 else 0x726580)if mode=='sort'else(0x724e10 if direction==0 else 0x724f50),STOP,count=3000000)
   if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original sort did not return')
   out=[list(struct.unpack('<5I',u.mem_read(P+j*20,20)))for j in range(count)]
   cases.append(dict(mode=mode,direction=direction,input=values,expected=out))
result=dict(format=1,routines=['007264f0','00726580','00724e10','00724f50'],sourceCodeSha256=CODE,scope='Whole original sort/partition/insertion/make-heap/sort-heap, with no hooks. Finite Float keys include ties, signed zero, sorted/reversed/equal/adversarial and random queues. All five words retained.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(cases),'whole native queue orders')
