"""Execute whole native005d0110/005d01d0 core period updates."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-core-periods.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=rsha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;F=P+0x3000;PH=P+0x4000;FR=P+0x5000;C=P+0x6000;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fs(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def rf(at,count):return list(struct.unpack('<'+'f'*count,u.mem_read(at,count*4)))
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
rng=random.Random(0x5d0110);cases=[]
for i in range(256):
 count=[0,1,3,9][i%4];state=dict(factors=[f(rng.choice([1,.125,1/1440,1/60,-.2]))for _ in range(count)],phases=[f(rng.uniform(-2,2))for _ in range(count)],fractions=[f(rng.uniform(-1,2))for _ in range(count)],cycles=[f(rng.randint(-10,10))for _ in range(count)])
 for mode in['absolute','frame']:
  u.mem_write(P,bytes(0x10000));w(P+0x18b4,F);w(P+0x18c4,PH);w(P+0x18d4,FR);w(P+0x18d8,FR+count*4);w(P+0x18e4,C);fs(F,state['factors']);fs(PH,state['phases']);fs(FR,state['fractions']);fs(C,state['cycles']);tick=[0,1,15,1440,0x7fffffff,0x80000001,0x80000081,0xffffffff][i%8];delta=f(rng.choice([-.5,0,.125,1,3.75,50]));w(P+0x17a0,tick);w(S,STOP);fs(S+4,[delta]);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,P);u.emu_start(0x5d0110 if mode=='absolute'else 0x5d01d0,STOP,count=100000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original period update did not return')
  cases.append(dict(mode=mode,state=state,tick=tick,delta=delta,expected=dict(fractions=rf(FR,count),cycles=rf(C,count))))
result=dict(format=1,routines=['005d0110','005d01d0'],codeSha256=sha,readOnlySha256=rsha,scope='Complete original unsigned-tick conversion, SSE period multiplication/addition/floor and frame advance. Parallel registered period values are explicit inputs; registry initialization and rule dispatch remain separate.',cases=cases);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original core period updates')
