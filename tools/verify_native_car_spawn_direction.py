"""Execute original car spawn-side choice and its complete native curve sampler."""
import argparse,hashlib,itertools,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-spawn-direction.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;OWNER=H+0x800;COMMON=H+0x1000;GRAPH=H+0x2000;S=0x10008000;STOP=0x40000000;ID=2;PATH=7
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 assert uc.reg_read(UC_X86_REG_ECX)==GRAPH and rd(sp+4)==PATH
 # 0060a370 is the graph curve accessor. Actual 00624b10 evaluation is NOT
 # intercepted; it executes with the source-packed axis-major coefficients.
 u.mem_write(rd(sp+8),struct.pack('<12f',*[row['controls'][i][axis]for axis in range(3)for i in range(4)]))
 uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,hook,begin=0x60a370,end=0x60a370)
cases=[]
curves=[[[0,0,0],[40,0,0],[80,0,0],[120,0,0]],[[0,0,5],[30,80,10],[90,-60,-10],[120,10,20]],[[7,9,3]]*4,[[0,0,0],[0,0,0],[0,80,1],[80,80,0]]]
inputs=[]
for controls,t,source,handed in itertools.product(curves,[0,.25,.5,.999,1],[[60,-20,0],[60,20,0],[0,0,0],[60,0,100],[60,1e-8,0],[60,-1e-8,0]],[False,True]):
 inputs.append(dict(controls=controls,parameter=f(t),sourcePosition=list(map(f,source)),leftHandTraffic=handed))
rng=random.Random(0x83bbd0)
for _ in range(180):
 inputs.append(dict(controls=[[f(rng.uniform(-1024,1024))for _ in range(3)]for _ in range(4)],parameter=f(rng.uniform(-.1,1.1)),sourcePosition=[f(rng.uniform(-1024,1024))for _ in range(3)],leftHandTraffic=bool(rng.getrandbits(1))))
for row in inputs:
 u.mem_write(H,bytes(0x10000));w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0xa4,GRAPH);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]))
 u.mem_write(COMMON+ID*0x5c+0x3c,struct.pack('<3f',*row['sourcePosition']))
 u.mem_write(S,struct.pack('<III f',STOP,ID,PATH,row['parameter']));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H)
 u.emu_start(0x83bbd0,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original spawn direction did not finish')
 cases.append(dict(input=row,expected=u.reg_read(UC_X86_REG_EAX)))
result=dict(format=1,routines=['0083bbd0','00624b10'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,scope='Complete original spawn direction and curve evaluation. The only provider supplies an explicit graph cubic; no path viability, scene or journey scheduling is inferred.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original car spawn-direction cases')
