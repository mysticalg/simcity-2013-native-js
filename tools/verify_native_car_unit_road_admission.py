"""Execute complete original building-to-public-road admission with original RNG."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-unit-road-admission.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;HVT=P+0x400;CORE=P+0x800;CVT=P+0xc00;OWNER=P+0x1000;COMMON=P+0x1400;ID=2;PATH=3;C=COMMON+ID*0x5c;ACTOR=P+0x2000;PROFILES=P+0x3000;STYLES=P+0x4000;CANDIDATES=P+0x5000;CONTEXTS=P+0x6000;TX=P+0x7000;UNIT=P+0x7400;REG=P+0x7800;RVT=P+0x7c00;SINK=P+0x8000;S=0x10008000;STOP=0x40000000;PREPARE=STOP+0x10;CONTEXT=STOP+0x20;GETREF=STOP+0x30;RESOLVE=STOP+0x40;GETTX=STOP+0x50;GETINDEX=STOP+0x60;GETSINK=STOP+0x70
row={};calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def record(at):return dict(zip(['previousParameter','nextParameter','previousLane','nextLane','agentId'],struct.unpack('<4fI',u.mem_read(at,20))))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+4*i);pop=0;value=0
 if at==0x728e30:assert rd(arg(0))==ID;calls.append(['actor',ID]);value=ACTOR;pop=1
 elif at==PREPARE:
  assert [arg(0),arg(1)]==[ID,0xffffffff];calls.append(['prepare',ID,-1]);w(ACTOR+0x40,row['preparedFlags']);u.mem_write(ACTOR+0x9c,struct.pack('<h',-1));pop=2
 elif at==CONTEXT:
  candidate,flag=arg(0),arg(1);assert flag==1;calls.append(['context',candidate,True]);value=CONTEXTS+candidate*256;pop=2
 elif at==0x71e650:assert [arg(i)for i in range(3)]==[ACTOR,C,ID];calls.append(['sinkUpdate',si(C+0x30),ID]);pop=3
 elif at==GETREF:
  out,identity=arg(0),arg(1);assert identity==ID;w(out,ID);w(out+4,19);calls.append(['reference',ID]);pop=2
 elif at==RESOLVE:assert rd(arg(0))==ID;calls.append(['resolve',ID]);value=ID if row['referenceValid']else-1;pop=1
 elif at==0x7294b0:
  actor,common,rec,path,direction,one=[arg(i)for i in range(6)];assert [actor,common,path,direction,one]==[ACTOR,C,PATH,row['direction'],1];calls.append(['route',record(rec),path,direction,one]);u.mem_write(ACTOR+0x9c,struct.pack('<h',row['firstWord']));value=row['initializeResult'];pop=6
 elif at==0x7270f0:
  queue,rec,actor,path=[arg(i)for i in range(4)];assert [queue,actor,path]==[PROFILES+PATH*56+0x18+row['direction']*16,ACTOR,PATH];assert si(C+0x38)==-1;calls.append(['enqueue',record(rec),path,row['direction']]);pop=4
 elif at==GETTX:assert arg(0)==ID;value=TX;pop=1
 elif at==GETINDEX:assert arg(0)==TX+16;calls.append(['unitIndex',ID,16]);value=row['unitIndex'];pop=1
 elif at==0x6be3a0:assert arg(0)==row['unitIndex'];calls.append(['visualUnit',row['unitIndex']]);value=UNIT if row['visualExists']else 0;pop=1
 elif at==GETSINK:assert arg(0)==rd(C+0x30);calls.append(['sink',si(C+0x30)]);value=SINK;pop=1
 elif at==0x7b70b0:
  assert arg(0)==0x1bb6f93b;calls.append(['consume',0x1bb6f93b]);value=row['pose']!='none';pop=3
  if value:u.mem_write(arg(1),struct.pack('<3f',*(row['sentinel']if row['pose']=='sentinel'else[11,22,33])));u.mem_write(arg(2),struct.pack('<3f',1,0,0))
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x728e30,PREPARE,CONTEXT,0x71e650,GETREF,RESOLVE,0x7294b0,0x7270f0,GETTX,GETINDEX,0x6be3a0,GETSINK,0x7b70b0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run():
 for i,n in enumerate([STOP,ID,PATH,row['direction'],struct.unpack('<I',struct.pack('<f',row['parameter']))[0]]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x729ed0,STOP,count=100000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original building-road entry did not finish')
 return bool(u.reg_read(UC_X86_REG_EAX)&255)
rng=random.Random(0x729ed0);cases=[]
for i in range(384):
 row=dict(sinkIndex=rng.choice([-1,0,3]),candidates=[0,1,2],capacities=rng.choice([[0,0,0],[-1,7,3],[8,2,0],[0,0,3]]),laneCount=rng.choice([-3,-1,0,1,3]),variation=f(rng.choice([0,.15,.3,2])),seed=rng.choice([1,0xffffffff,7,123456789]),referenceValid=bool(i&1),firstWord=rng.choice([-1,-2,0,7]),initializeResult=bool(i&2),preparedFlags=rng.choice([0,1,0x02000000]),initialBias=f(.25),parameter=f(rng.choice([0,.4,1])),direction=i&1,unitIndex=7 if i%3 else-1,visualExists=bool(i&4),pose=rng.choice(['none','sentinel','point']),sentinel=[-1,-2,-3])
 if i%31==0:row['candidates']=[];row['referenceValid']=False
 calls=[];u.mem_write(P,bytes(0x20000));w(H,HVT);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x44,CORE);w(CORE,CVT);w(HVT+0x11c,PREPARE);w(HVT+0xf4,CONTEXT);w(CVT+0x1d8,GETREF);w(CVT+0x1dc,RESOLVE);w(CVT+0x1d4,GETTX);w(CVT+0x88,GETINDEX);w(H+0x110,PROFILES);w(H+0xa8,STYLES);w(PROFILES+PATH*56+0x14,1);w(STYLES+32+4,row['laneCount']);fw(STYLES+32+12,row['variation']);w(H+0x48,REG);w(REG,RVT);w(RVT+0xbc,GETSINK);w(SINK+8,0x1bb6f93b)
 w(C+0x30,row['sinkIndex']);w(C+0x34,0);w(C+0x38,77);w(C+0xc,CANDIDATES);w(C+0x10,CANDIDATES+4*len(row['candidates']));u.mem_write(C+0x3c,struct.pack('<6f',9,8,7,6,5,4));w(ACTOR+0x40,0);fw(ACTOR+0x19c,row['initialBias']);w(0x1037954,row['seed']);u.mem_write(0xfe5ce8,struct.pack('<3f',*row['sentinel']))
 for j,candidate in enumerate(row['candidates']):w(CANDIDATES+j*4,candidate)
 for j,capacity in enumerate(row['capacities']):w(CONTEXTS+j*256+0x30,capacity);fw(CONTEXTS+j*256+0x78,17+j)
 result=run();expected=dict(result=result,calls=calls,sinkIndex=si(C+0x30),queueIdentity=si(C+0x38),flags=rd(ACTOR+0x40),laneBias=rf(ACTOR+0x19c),firstWord=struct.unpack('<h',u.mem_read(ACTOR+0x9c,2))[0],randomWord=rd(0x1037954),contextDistances=[rf(CONTEXTS+j*256+0x78)for j in range(3)],position=list(struct.unpack('<3f',u.mem_read(C+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(C+0x48,12))))
 cases.append(dict(input=row,expected=expected))
result=dict(format=1,routine='00729ed0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original building-road admission with actual random bodies. Existing actor/common/style/context storage, preparation, sink update, references, route initializer, enqueue and optional visual spawn are explicit consumers. Initializer Boolean versus first-row acceptance and unchanged direction are observed, not invented route continuations. Not a live trip.',cases=cases)
text=json.dumps({**result,'cases':[]},indent=2).replace('"cases": []','"cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in cases)+'\n  ]');a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete building-to-road admissions')
