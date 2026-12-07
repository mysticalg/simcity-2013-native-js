"""Execute complete current737ef0 including624360 for real curve-order comparison."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35':raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);P=0x30000000;OUT=P+0x1000;DERIV=P+0x2000;S=0x10008000;STOP=0x40000000;f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];rng=random.Random(0x737ef0);cases=[]
for i in range(512):
 controls=[[f(rng.uniform(-1000,1000))for axis in range(3)]for point in range(4)];t=f(rng.choice([-.2,-.001,0,.1,.5,.9,1,1.001,1.2,rng.uniform(0,1)]));raw=[controls[n][axis]for axis in range(3)for n in range(4)]
 u.mem_write(P,struct.pack('<12f',*raw));u.mem_write(S,struct.pack('<IIfII',STOP,P,t,OUT,DERIV));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x737ef0,STOP,count=10000)
 cases.append(dict(controls=controls,parameter=t,point=list(struct.unpack('<3f',u.mem_read(OUT,12))),derivative=list(struct.unpack('<3f',u.mem_read(DERIV,12)))))
a.out.write_text(json.dumps(dict(format=1,routine='00737ef0',sourceCodeSha256=sha,scope='Complete original737ef0 and624360 execute unhooked on controlled cubics/parameters. No path creation or live pose claim.',cases=cases),separators=(',',':'))+'\n');print('Captured',len(cases),'whole original pedestrian curve samples')
