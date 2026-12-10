"""Execute complete original walker80-byte road endpoint producers and projection kernels."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-pedestrian-road-profiles.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha=hashlib.sha256(code).hexdigest();dsha=hashlib.sha256(data).hexdigest()
if sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39' or dsha not in {'98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868','b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
H=0x30000000;GRAPH=H+0x1000;PATHS=H+0x2000;TABLES=H+0x3000;C=H+0x4000;POINT=H+0x4100;NODES=H+0x5000;ENTRY=H+0x6000;S=0x10008000;STOP=0x40000000;OUT=STOP+0x200;STORE=STOP+0x100;GETGRAPH=STOP+16;row={}
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT))
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def curve(at):floats(at,[row['controls'][i][axis]for axis in range(3)for i in range(4)])
def ret(n=0,value=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_ESP,sp+4+n*4);u.reg_write(UC_X86_REG_EIP,rd(sp))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);arg=lambda i:rd(sp+4+i*4)
 if at==0x9072c0:w(arg(0),ENTRY if row['hasNode']else H+0x28);ret(2,arg(0))
 elif at==0x60a2a0:ret(3,row['incidentCount'])
 elif at==0x60a1a0:ret(1,int(row['deletedPoint']))
 elif at==0x6c93f0:floats(arg(2),row['boundary'][0]);floats(arg(3),row['boundary'][1]);ret(4,int(row['hasBoundary']))
 elif at==GETGRAPH:ret(0,GRAPH)
 elif at==0x60a370:curve(arg(1));ret(2,arg(1))
 else:raise ValueError(hex(at))
for at in[0x9072c0,0x60a2a0,0x60a1a0,0x6c93f0,GETGRAPH,0x60a370]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(at,args,this=H,result=False):
 for i,n in enumerate([STORE if result else STOP,*args]):w(S+i*4,n)
 end=STORE+6 if result else STOP;u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(at,end,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError(('Original walker road profile did not return',hex(at),row))
 return rf(OUT)if result else None
bits=lambda n:struct.unpack('<I',struct.pack('<f',n))[0]
rng=random.Random(0x6c9ae0);projections=[];cases=[]
u.mem_write(S,bytes([0xcc])*128);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x6cdb81,0x6cdbe4,count=1000)
fresh=list(struct.unpack('<20I',u.mem_read(S+12,80)))
for i in range(512):
 controls=[[f(rng.uniform(-100,100))for _ in range(3)]for _ in range(4)]
 if i%16==0:controls=[controls[0][:]for _ in range(4)]
 point=[f(rng.uniform(-140,140))for _ in range(3)];row=dict(controls=controls);curve(C);floats(POINT,point)
 projections.append(dict(controls=controls,point=point,expected=run(0x6c9460,[C,POINT],result=True)))
for i in range(384):
 controls=[[f(20*j),f((j%3-1)*(i%9)),f(j*(i%4))]for j in range(4)];row=dict(controls=controls,boundary=[[f(rng.uniform(-20,80)),f(rng.uniform(-20,20)),0]for _ in range(2)],hasNode=i%7!=0,hasBoundary=i%5!=0,incidentCount=i%6,deletedPoint=i%11==0,endpoint=i&1,missingBoundaryParameter=f(rng.choice([-1,-2,-100,3.4028234663852886e38])))
 samples=[f((j+1)*(6+i%17))for j in range(10)];u.mem_write(H,bytes(0x10000));w(H+0x148,GRAPH);w(H+0xa0,TABLES);w(H+0x158,1);w(H+0xc,ENTRY);w(ENTRY,ENTRY+64);w(ENTRY+64+0x17c,GETGRAPH);w(GRAPH+0x7c,PATHS);w(PATHS,3);w(PATHS+4,4)
 floats(TABLES,samples);floats(TABLES+56,[0,1,0,0,1,1]);floats(0xdfeda0,[row['missingBoundaryParameter']]);run(0x6c9ae0,[0,row['endpoint']]);cases.append(dict(input=dict(**row,samples=samples),expected=[rf(TABLES+56+j*4)for j in range(6)]))
a.out.write_text(json.dumps(dict(format=1,routines=['006cdb81..006cdbe4','006c9460','006c83e0','006c99f0','006c9ae0'],sourceCodeSha256=sha,sourceReadOnlySha256=dsha,scope='Whole original numeric bodies including unclamped8step projection and15unit distance fallback, plus actual fresh-row initialization fragment. Actual map/graph/boundary lookup interfaces are supplied; no actor, routing decision or default protected global is invented. Cases deliberately vary the explicit failure sentinel.',fresh=fresh,projections=projections,cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(projections),'whole boundary projections and',len(cases),'whole endpoint compositions')
