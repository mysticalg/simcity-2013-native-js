"""Execute complete original inbound private movement with native integration, lane and pose bodies."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-arrival-movement.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x30000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;CORE=P+0x1000;CVT=P+0x1800;OWNER=P+0x1900;COMMON=P+0x2000;ACTOR=P+0x3000;UNIT=P+0x4000;SCENE=P+0x5000;GRAPH=SCENE+4;PATHS=P+0x7000;SAMPLES=P+0x8000;STYLES=P+0x9000;BINDINGS=P+0xa000;REC=P+0xb000;VEC=P+0xc000;SOURCE=P+0xd000;ROWS=P+0xe000;SENT=P+0xf000;BUCKET=P+0x10000;LIB=P+0x11000;PRIMARY=P+0x12000;RES=P+0x13000;TARGET=P+0x14000;S=0x10008000;STOP=0x40000000;GETUNIT=STOP+0x10;GETTARGET=STOP+0x20
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def curve(at,points):u.mem_write(at,struct.pack('<12f',*[points[j][axis]for axis in range(3)for j in range(4)]))
def getcurve(at):return[[rf(at+axis*16+j*4)for axis in range(3)]for j in range(4)]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);pop=0;value=0
 if at==0x728e30:assert rd(arg(0))==7;calls.append(['actor',7]);value=ACTOR;pop=1
 elif at==GETUNIT:assert arg(0)==ACTOR+0x4c;calls.append(['unit',[11,19]]);value=UNIT if row['unitExists']else 0;pop=1
 elif at==GETTARGET:assert arg(0)==100;calls.append(['target',100]);value=TARGET;pop=1
 elif at==0x6d1a00:
  assert[arg(i)for i in range(3)]==[UNIT if row['unitExists']else 0,77,9];calls.append(['scene',11 if row['unitExists']else None,77,9]);value=SCENE if row['sceneExists']else 0;pop=3
 elif at==0x60a370:assert uc.reg_read(UC_X86_REG_ECX)==GRAPH;curve(arg(1),row['curves'][arg(0)]);pop=2
 elif at==0x42f6e0:
  assert arg(1)==ACTOR+0x4c;calls.append(['source']);w(arg(0),SOURCE if row['sourceExists']else SENT);value=arg(0);pop=2
 elif at==0x7270f0:
  path=(arg(0)-ROWS)//36;assert arg(2)==ACTOR and si(sp+16)==-1;copied=list(struct.unpack('<4fi',u.mem_read(arg(1),20)));calls.append(['enqueue',path,copied]);copies.append([path,copied]);value=1;pop=4
 elif at==0x720920:
  assert[arg(i)for i in range(3)]==[REC,ACTOR,COMMON];calls.append(['retarget',si(REC+16),rd(ACTOR+0x40)]);w(ACTOR+0x40,rd(ACTOR+0x40)^32);fw(ACTOR+0x15c,1);w(REC+16,-1);w(COMMON+0x30,-1);pop=3
 elif at==0x722130:
  assert[arg(i)for i in range(3)]==[ACTOR,COMMON,7];calls.append(['arrive',7]);value=row['arrival'];pop=3
 elif at==0x720e90:assert arg(0)==ACTOR;calls.append(['releaseCurve']);pop=1
 elif at==0x720c70:
  assert[arg(i)for i in range(4)]==[7,ACTOR,1234,0];calls.append(['chooseLane',7,1234,0]);value=row['lane']&255;pop=4
 elif at==0x72acd0:
  assert arg(0)==REC and arg(1)==ACTOR;calls.append(['public',si(sp+24),arg(6),rf(sp+32)]);w(arg(3),88);pop=8
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x728e30,GETUNIT,GETTARGET,0x6d1a00,0x60a370,0x42f6e0,0x7270f0,0x720920,0x722130,0x720e90,0x720c70,0x72acd0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x72d3d0);cases=[]
for i in range(512):
 graph=dict(paths=[dict(nodes=[j,j+1],tangents=[-1,-1],ringNext=[j*2 if j==0 else (j-1)*2+1,(j+1)*2 if j<2 else j*2+1],nodeRecord=0)for j in range(3)],nodePositions=[[0,0,0],[10,0,0],[25,0,0],[45,0,0]],tangents=[],tangentCount=0)
 controls=[]
 for j in range(3):
  lo=graph['nodePositions'][j][0];hi=graph['nodePositions'][j+1][0];d=f(f(hi-lo)*f(1/3));controls.append([[lo,0,0],[f(lo+d),0,0],[f(hi-d),0,0],[hi,0,0]])
 actor=dict(flags=rng.choice([0,1,2,17,0x2000000,0x10000000,0x800,0x801]),currentSpeed=f(rng.choice([0,.05,.1,1,2,20,200])),targetSpeed=f(rng.choice([0,1,20,200])),speedChange=f(rng.choice([0,1,3])),acceleration=f(2),stopCountdown=f(5),stoppedTime=f(0),angle194=f(.25),laneBias=f(.5),laneBytes=[1,1,1],rows=[[0,3,0],[2,3,0]]+[[j*2,3,0]for j in range(2,12)])
 row=dict(actor=actor,delta=f(rng.choice([0,.1,1])),elapsed=f(12),unitExists=i%7!=0,sceneExists=i%5!=0,sourceExists=i%11!=0,hasReservation=i%13!=0,capacity=rng.choice([0,1,-1,7]),arrival=bool(i&1),path=i%3,parameter=f(rng.choice([0,.2,.7,1])),nextParameter=f(-1 if i%17==0 else .3),lane=rng.choice([-1,0,2]),graph=graph,curves=controls,samples=[[f((graph['nodePositions'][j+1][0]-graph['nodePositions'][j][0])*(k+1)/10)for k in range(10)]for j in range(3)])
 calls=[];copies=[];u.mem_write(P,bytes(0x30000));w(H,VT);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x8c,GETUNIT);w(CVT+0x1f8,GETTARGET);w(H+0xc,OWNER);w(OWNER+0x14,COMMON-7*0x5c);w(H+0xdc,LIB);w(H+0x30,0x54abdf8c);fw(H+0x29c,row['delta']);w(H+0xa8,STYLES);w(STYLES+4,1);fw(STYLES+8,3);fw(STYLES+16,-1.5);w(H+0x110,PRIMARY);w(PRIMARY+4,1234);w(GRAPH+0x7c,PATHS);w(SCENE+0xd4,BINDINGS);w(BINDINGS,0);w(SCENE+0x108c,SAMPLES);w(H+0x16c,BUCKET);w(H+0x170,0);w(BUCKET,SENT);w(SOURCE+4,ROWS);w(ACTOR+0x40,actor['flags']);w(ACTOR+0x48,77);w(ACTOR+0x4c,11);w(ACTOR+0x50,19);w(ACTOR+0x54,9);w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+12 if row['hasReservation']else RES);w(RES,100);w(TARGET+12,row['capacity']);u.mem_write(ACTOR+0x1d0,bytes(actor['laneBytes']));fw(COMMON+0x58,row['elapsed']);w(COMMON+0x30,3);w(COMMON+0x38,0);u.mem_write(COMMON+0x3c,struct.pack('<6f',11,22,33,1,0,0));u.mem_write(UNIT+0x24,struct.pack('<HH13f',2,0,100,200,5,1,1,0,0,0,1,0,0,0,1))
 for offset,key in[(0x34,'acceleration'),(0x15c,'currentSpeed'),(0x160,'targetSpeed'),(0x168,'speedChange'),(0x180,'stopCountdown'),(0x184,'stoppedTime'),(0x194,'angle194'),(0x19c,'laneBias')]:fw(ACTOR+offset,actor[key])
 for j,cache in enumerate(actor['rows']):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',*cache))
 curve(ACTOR+4,controls[row['path']]);u.mem_write(REC,struct.pack('<4fi',row['parameter'],row['nextParameter'],.5,.75,7));w(VEC,REC);w(VEC+4,REC+20)
 for j,path in enumerate(graph['paths']):u.mem_write(PATHS+j*28,struct.pack('<7i',*path['nodes'],-1,-1,*path['ringNext'],0));u.mem_write(SAMPLES+j*40,struct.pack('<10f',*row['samples'][j]))
 for j,n in enumerate([STOP,VEC,row['path']]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x72d3d0,STOP,count=300000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),i,row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original inbound movement did not finish')
 expected=dict(flags=rd(ACTOR+0x40),currentSpeed=rf(ACTOR+0x15c),stopCountdown=rf(ACTOR+0x180),stoppedTime=rf(ACTOR+0x184),angle194=rf(ACTOR+0x194),laneBytes=list(u.mem_read(ACTOR+0x1d0,3)),curve=getcurve(ACTOR+4),elapsed=rf(COMMON+0x58),sinkIndex=si(COMMON+0x30),queueIdentity=si(COMMON+0x38),position=list(struct.unpack('<3f',u.mem_read(COMMON+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(COMMON+0x48,12))),record=list(struct.unpack('<4fi',u.mem_read(REC,20))),copies=copies,calls=[*calls]);cases.append(dict(input=row,expected=expected))
result=dict(format=1,routine='0072d3d0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original inbound movement body, including unchanged speed integration, lane kernels, authored continuation and private pose. Actor/unit/target/scene/source lookup, curve selection, queue insertion, retargeting, direct arrival and public return interfaces are explicit controlled owners. This is not a live city trace.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original inbound movement executions')
