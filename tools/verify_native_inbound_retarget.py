"""Execute original failed-destination retargeting, preserving native source selection and cache reset."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-inbound-retarget.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;CORE=P+0x1000;CVT=P+0x1800;ACTOR=P+0x2000;COMMON=P+0x3000;UNIT=P+0x4000;TX=P+0x5000;REC=P+0x6000;CANDIDATES=P+0x7000;CTX=P+0x8000;S=0x10008000;STOP=0x40000000;RELEASE=STOP+0x10;CONTEXT=STOP+0x20;UNITREF=STOP+0x30;GETTX=STOP+0x40;TXREF=STOP+0x50;REMOVE=STOP+0x60
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);pop=0;value=0
 if at==RELEASE:assert[arg(i)for i in range(2)]==[ACTOR,COMMON];calls.append(['release']);w(ACTOR+0x1c4,si(ACTOR+0x1c4)+row['refund']);pop=2
 elif at==CONTEXT:
  sink=arg(0);assert arg(1)==1;calls.append(['context',sink,True]);value=CTX+sink*64;w(value+0x30,row['capacities'][sink]);pop=2
 elif at==0x71e650:assert[arg(i)for i in range(3)]==[ACTOR,COMMON,7];calls.append(['initialize',si(COMMON+0x30),7]);u.mem_write(ACTOR+0x1d4,bytes([row['controlByte']^2]));pop=3
 elif at==UNITREF:assert arg(0)==ACTOR+0x4c;calls.append(['unit',[11,19]]);value=UNIT if row['unitExists']else 0;pop=1
 elif at==GETTX:assert arg(0)==7;value=TX;pop=1
 elif at==TXREF:assert arg(0)==TX+0x10;calls.append(['transactionSource',7,16]);value=row['fallback']&0xffffffff;pop=1
 elif at==0x83cac0:
  source=si(sp+8);assert[arg(i)for i in[0,2,3,4,5]]==[7,0xffffffff,1,1,1];calls.append(['attach',7,source,si(COMMON+0x30),si(REC+16)]);value=row['attached']and source>=0;pop=6
 elif at==REMOVE:assert arg(0)==7;calls.append(['remove',7]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[RELEASE,CONTEXT,0x71e650,UNITREF,GETTX,TXREF,0x83cac0,REMOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x720920);cases=[]
for i in range(256):
 row=dict(flags=rng.getrandbits(32),controlByte=rng.randrange(256),budget=rng.randrange(5),refund=rng.randrange(4),candidates=rng.sample(range(4),rng.randrange(5)),capacities=[rng.choice([-1,0,1,7])for _ in range(4)],unitExists=bool(i&1),fallback=rng.choice([-1,7,20]),attached=bool(i&2),rows=[[j*2,rng.randrange(256),rng.randrange(256)]for j in range(12)]);calls=[];u.mem_write(P,bytes(0x10000));w(H,VT);w(VT+0x14c,RELEASE);w(VT+0xf4,CONTEXT);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x8c,UNITREF);w(CVT+0x1d4,GETTX);w(CVT+0x88,TXREF);w(CVT+0x1ec,REMOVE);w(ACTOR+0x40,row['flags']);fw(ACTOR+0x15c,12);w(ACTOR+0x1c4,row['budget']);u.mem_write(ACTOR+0x1d4,bytes([row['controlByte']]));w(ACTOR+0x4c,11);w(ACTOR+0x50,19);w(COMMON+0xc,CANDIDATES);w(COMMON+0x10,CANDIDATES+4*len(row['candidates']));w(COMMON+0x30,3);w(REC+16,7)
 for j,sink in enumerate(row['candidates']):w(CANDIDATES+j*4,sink)
 for j,cache in enumerate(row['rows']):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',*cache))
 for j,n in enumerate([STOP,REC,ACTOR,COMMON]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x720920,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original inbound retarget did not finish')
 cases.append(dict(input=row,expected=dict(flags=rd(ACTOR+0x40),currentSpeed=rf(ACTOR+0x15c),controlByte=u.mem_read(ACTOR+0x1d4,1)[0],budget=si(ACTOR+0x1c4),sinkIndex=si(COMMON+0x30),agentId=si(REC+16),rows=[list(struct.unpack('<hBB',u.mem_read(ACTOR+0x9c+j*4,4)))for j in range(12)],calls=[*calls])))
result=dict(format=1,routine='00720920',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original retarget control and actual cache-word reset. Reservation release, sink initialization, route context, reference resolution, source attachment and removal are explicit owner interfaces; not a city actor cancellation claim.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original inbound retarget executions')
