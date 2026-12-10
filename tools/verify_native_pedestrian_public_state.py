"""Execute original fresh74A390/840C50/73B860 walker public-state ownership."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-pedestrian-public-state.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha=hashlib.sha256(code).hexdigest();dsha=hashlib.sha256(data).hexdigest()
if sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39' or dsha not in {'98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868','b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
H=0x30000000;VT=H+0x800;GRAPH=H+0x1000;PRIMARY=H+0x2000;STATS=H+0x3000;SPECIAL=H+0x4000;REFS=H+0x5000;PATHS=H+0x6000;POINTS=H+0x7000;PS=H+0x8000;NS=H+0x9000;META=H+0xa000;FIRST=H+0xb000;LENGTH=H+0xc000;W0=H+0xd000;W1=H+0xd100;REG=H+0xe000;DEFS=H+0xe800;STYLES=H+0xf000;HEAP=H+0x10000;MANAGER=H+0x18000;S=0x10008000;STOP=0x40000000;GETCONTEXT=STOP+16;GETDEFINITION=STOP+32;row={};heap=HEAP
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def ret(n=0,value=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_ESP,sp+4+n*4);u.reg_write(UC_X86_REG_EIP,rd(sp))
def hook(uc,at,size,opaque):
 global heap
 sp=uc.reg_read(UC_X86_REG_ESP);arg=lambda n:rd(sp+4+n*4);this=uc.reg_read(UC_X86_REG_ECX)
 if at==GETCONTEXT:ret(1,0)
 elif at==GETDEFINITION:ret(1,DEFS+arg(0)*24)
 elif at==0x6c79b0:ret(1,int(arg(0)in row['managerNodes']))
 elif at==0x401270:ret(0)
 elif at==0x4acc40:
  if rd(this)==0:heap+=1024;w(this,heap);w(this+4,heap);w(this+8,heap+512);w(heap-4,1)
  end=rd(this+4);w(end,rd(arg(1)));w(this+4,end+4);ret(2)
 else:raise ValueError(hex(at))
for at in[GETCONTEXT,GETDEFINITION,0x6c79b0,0x401270,0x4acc40]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run():
 w(S,STOP);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H)
 try:u.emu_start(0x74a390,STOP,count=1000000)
 except Exception:print('Walker public state failed',hex(u.reg_read(UC_X86_REG_EIP)),row);raise
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original public graph owner did not return')
rng=random.Random(0x840c50);cases=[]
for case in range(192):
 count=1+case%9;positions=[[0,0,0]]+[[f(rng.choice([-1,0,1])*rng.uniform(0,100)),f(rng.uniform(-80,80)),f(rng.choice([0,0,0,1])*rng.uniform(0,600))]for _ in range(count)];edges=[(0,n+1)if case%2==0 else(n,n+1)for n in range(count)];paths=[dict(nodes=list(edge),ringNext=[-1,-1],nodeRecord=n)for n,edge in enumerate(edges)];first=[-1]*(count+1)
 for node in range(count+1):
  ring=[n*2+side for n,p in enumerate(paths)for side in[0,1]if p['nodes'][side]==node]
  if ring:first[node]=ring[0]
  for n,encoded in enumerate(ring):paths[encoded>>1]['ringNext'][encoded&1]=ring[(n+1)%len(ring)]
 row=dict(paths=paths,nodePositions=positions,nodeFirstEncoded=first,nodeKinds=[n%3 for n in range(count)],pathSlots=[rng.choice([0,2,4])for _ in paths],pointSlots=[rng.choice([0,2,4])for _ in positions],pathLengths=[f(rng.uniform(1,400))for _ in paths],managerNodes=[n for n in range(count+1)if(case+n)%3==0]);u.mem_write(H,bytes(0x40000));heap=HEAP;w(H,VT)
 for offset,target in[(0xbc,GETCONTEXT),(0xdc,0x73b860),(0xd4,0x83b6d0),(0xf0,0xa6bc90),(0xfc,0x83bac0),(0x168,0x740ce0)]:w(VT+offset,target)
 w(H+0xa4,GRAPH);w(H+0xdc,MANAGER);w(H+0x48,REG);w(REG,REG+128);w(REG+128+0x98,GETDEFINITION);w(H+0xa8,STYLES);w(H+0xac,STYLES+3*32)
 for offset,address,length,stride in[(0x110,PRIMARY,count,56),(0x230,SPECIAL,count+1,56),(0x250,STATS,count,40),(0x100,REFS,count+1,8),(0x84,W0,count,4),(0x94,W1,count,4),(0x188,H+0x1a000,count,12),(0x198,H+0x1b000,count,12)]:w(H+offset,address);w(H+offset+4,address+length*stride);w(H+offset+8,address+length*stride)
 for offset,address,length in[(0x10,NS,count+1),(0x6c,PS,count)]:w(GRAPH+offset,address);w(GRAPH+offset+4,address+length*4)
 w(GRAPH+0x20,POINTS);w(GRAPH+0x7c,PATHS);w(GRAPH+0xd0,META);w(GRAPH+0x130,FIRST);w(GRAPH+0x90,LENGTH)
 for n,pth in enumerate(paths):
  u.mem_write(PATHS+n*28,struct.pack('<7i',*pth['nodes'],-1,-1,*pth['ringNext'],pth['nodeRecord']));w(PS+n*4,row['pathSlots'][n]);w(META+n*24,row['nodeKinds'][n]);fw(LENGTH+n*4,row['pathLengths'][n]);w(PRIMARY+n*56+16,-1);w(PRIMARY+n*56+20,-1)
  u.mem_write(STATS+n*40,bytes([0xa5 if case%2 else 0x7f])*40)
 for n,point in enumerate(positions):u.mem_write(POINTS+n*12,struct.pack('<3f',*point));w(FIRST+n*4,first[n]);w(NS+n*4,row['pointSlots'][n]);w(REFS+n*8,-1);w(REFS+n*8+4,-1);w(SPECIAL+n*56,-1);w(SPECIAL+n*56+48,3);w(SPECIAL+n*56+52,3)
 u.mem_write(0xfe60e8,struct.pack('<3f',0,0,1));run()
 expected=dict(primary=[dict(nodes=[rd(PRIMARY+n*56+j*4)for j in range(2)],nodeGenerations=[rd(PRIMARY+n*56+8+j*4)for j in range(2)],generation=rd(PRIMARY+n*56+16),styleIndex=si(PRIMARY+n*56+20))for n in range(count)],publicStats=[dict(direction=[rf(STATS+n*40+j*4)for j in range(3)],side=[rf(STATS+n*40+12+j*4)for j in range(3)],forcedMode=rd(STATS+n*40+32),flags=rd(STATS+n*40+36))for n in range(count)],special=[si(SPECIAL+n*56)for n in range(count+1)],pointReferences=[[si(REFS+n*8),si(REFS+n*8+4)]for n in range(count+1)],pathWeights=[[rf(base+n*4)for n in range(count)]for base in[W0,W1]])
 cases.append(dict(input=row,expected=expected))
a.out.write_text(json.dumps(dict(format=1,sourceCodeSha256=sha,sourceReadOnlySha256=dsha,routines=['0074a390','00840c50','0073b860','0083d720','0083bac0','0060a0e0','0089c080'],scope='Whole original fresh registration/public geometry bodies, with actual graph rings and real no-context/no-actor branches. Vector growth uses explicit allocator storage; only actual node-membership, entry-definition and empty-context interfaces are supplied. Definitions have genuinely null visual property pointers;89C080 then returns0 unchanged. Native40byte scheduling words are prefilled varied unknown bytes and not asserted as initialized.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original public-state compositions')
