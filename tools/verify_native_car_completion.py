"""Execute original Vehicle completion and private/public queue removal."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-completion.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x30000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;HOLDER=P+0x1000;COMMONS=P+0x2000;COMMON=COMMONS+7*92;ACTIVE=P+0x3000;INIT=P+0x3100;ENTRIES=P+0x4000;IDS=P+0x5000;CAND=P+0x6000;ACTOR=P+0x7004;CORE=P+0x8000;CVT=P+0x8800;SOURCE=P+0x9000;UNITROWS=P+0xa000;QUEUES=P+0xb000;SENT=P+0xc000;PRIMARY=P+0xd000;SECONDARY=P+0xe000;S=0x10008000;STOP=0x40000000;PRIVATE=STOP+0x10;PUBLIC=STOP+0x20;DESTROY=STOP+0x30;MOVE=STOP+0x40;GETACTOR=STOP+0x50;UNITINDEX=STOP+0x60
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def vector(at):return list(struct.unpack('<3f',u.mem_read(at,12)))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda n:rd(sp+4+n*4);pop=0;value=0
 if at in[PRIVATE,PUBLIC]:assert[arg(0),si(sp+8)]==[7,row['queueIdentity']];calls.append(['private'if at==PRIVATE else'public',7,row['queueIdentity']]);value=row['privateRemoved']if at==PRIVATE else 0;pop=2
 elif at==DESTROY:assert arg(0)==7;calls.append(['destroy',7]);pop=1
 elif at==0x6b7460:assert[rd(arg(0)),rd(arg(1))]==[0x54abdf8c,7];calls.append(['external',0x54abdf8c,7]);pop=2
 elif at==MOVE:
  if arg(2):uc.mem_write(arg(0),bytes(uc.mem_read(arg(1),arg(2))))
  value=arg(0)
 elif at==GETACTOR:assert arg(0)==7;value=ACTOR if row['actorExists']else 0;pop=1
 elif at==UNITINDEX:assert arg(0)==ACTOR+0x4c;value=row['unitIndex'];pop=1
 elif at==0x42f6e0:w(arg(0),SOURCE if row['sourceExists']else 0);w(arg(0)+4,SENT);value=arg(0);pop=2
 elif at==0x7232d0:w(arg(0),ACTOR-4 if row['actorExists']else 0);w(arg(0)+4,SENT);value=arg(0);pop=2
 elif at==0x720e90:assert arg(0)==ACTOR;calls.append(['releaseTemporary']);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[PRIVATE,PUBLIC,DESTROY,MOVE,GETACTOR,UNITINDEX,0x6b7460,0x42f6e0,0x7232d0,0x720e90]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def base():
 u.mem_write(P,bytes(0x30000));w(0,0xffffffff);w(0xcee3a0,MOVE);w(H,VT);w(H+0xc,HOLDER);w(HOLDER+0x14,COMMONS);w(HOLDER+0x18,COMMONS+8*92);w(H+0x30,0x54abdf8c);w(VT+0x54,0x8abc20);w(VT+0x64,GETACTOR);w(VT+0x14c,0x7242d0);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x88,UNITINDEX)
def execute(at,args):
 for j,n in enumerate([STOP,*args]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H)
 try:u.emu_start(at,STOP,count=100000)
 except Exception:print('Failed native completion',hex(at),'at',hex(u.reg_read(UC_X86_REG_EIP)),'input',row);raise
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original car completion body did not finish')
rng=random.Random(0x71da50);handler_cases=[]
for i in range(128):
 row=dict(entryIndex=rng.choice([-1,0,1]),queueIdentity=rng.choice([-1,0,1,5]),privateRemoved=bool(i&1),active=[7,13,7,-1,19],initialized=rng.choice([[7,13,17],[13,7,17,7],[13,17]]),entries=[[7,11,7],[12,7,7]],defaults=dict(position=[-9,-9,-9],direction=[0,0,1]));calls=[];base();w(VT+0x104,PRIVATE);w(VT+0x110,PUBLIC);w(VT+0x8c,DESTROY)
 w(H+0x54,ACTIVE);w(H+0x58,ACTIVE+len(row['active'])*4);w(H+0x10,INIT);w(H+0x14,INIT+len(row['initialized'])*4)
 for j,n in enumerate(row['active']):w(ACTIVE+j*4,n)
 for j,n in enumerate(row['initialized']):w(INIT+j*4,n)
 w(H+0xbc,ENTRIES);w(H+0xc0,ENTRIES+40)
 for j,values in enumerate(row['entries']):
  w(ENTRIES+j*20+4,IDS+j*128);w(ENTRIES+j*20+8,IDS+j*128+len(values)*4)
  for k,n in enumerate(values):w(IDS+j*128+k*4,n)
 w(COMMON+0xc,CAND);w(COMMON+0x10,CAND+8);w(COMMON+0x14,CAND+128);w(CAND,1);w(CAND+4,2);w(COMMON+0x30,0);w(COMMON+0x34,row['entryIndex']);w(COMMON+0x38,row['queueIdentity']);fw(COMMON+0x54,12);fw(COMMON+0x58,4)
 u.mem_write(0x1043900,struct.pack('<3f',*row['defaults']['position']));u.mem_write(0xe4e3dc,struct.pack('<3f',*row['defaults']['direction']));execute(0x71da50,[7])
 handler_cases.append(dict(input=row,expected=dict(calls=calls,active=[si(ACTIVE+j*4)for j in range(len(row['active']))],initialized=[si(at)for at in range(INIT,rd(H+0x14),4)],entries=[[si(IDS+j*128+k*4)for k in range(len(values))]for j,values in enumerate(row['entries'])],common=dict(lifetime=struct.unpack('<f',u.mem_read(COMMON,4))[0],start=rd(COMMON+4),end=rd(COMMON+8),candidates=[],sinkIndex=si(COMMON+0x30),entryIndex=si(COMMON+0x34),queueIdentity=si(COMMON+0x38),position=vector(COMMON+0x3c),direction=vector(COMMON+0x48),maxSpeed=struct.unpack('<f',u.mem_read(COMMON+0x54,4))[0],elapsed=struct.unpack('<f',u.mem_read(COMMON+0x58,4))[0]))))
queue_cases=[]
for stage in ['private','public']:
 for i in range(192):
  row=dict(stage=stage,queueIdentity=rng.choice([-1,0,1,2,3,4,5,6,7]),sinkIndex=rng.choice([-1,0,2]),actorExists=bool(i&1),unitIndex=rng.choice([-1,11]),sourceExists=bool(i&2),temporary=bool(i&4),sourceReference=[11,19],resetReference=[0xffffffff,i%3],queues=[[[rng.choice([-1,7,9])for _ in range(4)]for _ in range(2)]for _ in range(3)],secondary=[[[rng.choice([-1,7,9])for _ in range(3)]for _ in range(2)]for _ in range(2)]);calls=[];base();w(COMMON+0x30,row['sinkIndex']);w(ACTOR+0x40,0x400 if row['temporary']else 0);w(ACTOR+0x4c,11);w(ACTOR+0x50,19);w(ACTOR+0xcc,QUEUES+0x4000);w(ACTOR+0xd0,QUEUES+0x4000)
  w(H+0x16c,SENT);w(H+0x170,0);w(SENT,0);w(SOURCE+4,UNITROWS);w(SOURCE+8,UNITROWS+108);w(VT+0x108,0x83c4d0);w(H+0x1d4,SENT);w(H+0x1d8,0);w(H+0x110,PRIMARY);w(H+0x114,PRIMARY+3*56);w(H+0x22c,SECONDARY);w(H+0x230,SECONDARY+2*64);w(0xe0b6b4,row['resetReference'][0]);w(0xe0b6b8,row['resetReference'][1])
  locations=[]
  for kind,values in [('queues',row['queues']),('secondary',row['secondary'])]:
   output=[]
   for j,directions in enumerate(values):
    dirs=[]
    for direction,ids in enumerate(directions):
     storage=QUEUES+(j*2+direction)*128+(0x1000 if kind=='secondary'else 0);dirs.append(storage)
     for k,n in enumerate(ids):w(storage+k*20+16,n)
     if kind=='queues':head=(UNITROWS+j*36+direction*16)if stage=='private'else(PRIMARY+j*56+24+direction*16)
     else:head=SECONDARY+j*64+direction*16
     w(head,storage);w(head+4,storage+len(ids)*20)
    output.append(dirs)
   locations.append(output)
  execute(0x83e680 if stage=='private'else 0x723fb0,[7,row['queueIdentity']]);result=bool(u.reg_read(UC_X86_REG_EAX)&255)
  values=[]
  for kind,places in zip(['queues','secondary'],locations):values.append([[[si(storage+k*20+16)for k in range(len(row[kind][j][direction]))]for direction,storage in enumerate(directions)]for j,directions in enumerate(places)])
  queue_cases.append(dict(input=row,expected=dict(result=result,queues=values[0],secondary=values[1],sourceReference=[rd(ACTOR+0x4c),rd(ACTOR+0x50)],calls=calls)))
result=dict(format=1,routines=['0071da50','0083be10','0083b8b0','0089e7e0','0083e680','0083c4d0','00723fb0','0083c600'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole handler completion, entry-list marking, common reset and private/public removal bodies execute. External-manager release, actor/scene destruction, lifetime/hash lookups, temporary-curve release and CRT memmove are explicit owners. Private removal uses actual empty-reservation release; nonempty reservation effects are covered separately. Reset globals and topology are controlled inputs.',handlerCases=handler_cases,queueCases=queue_cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(handler_cases),'handler completions and',len(queue_cases),'private/public removals')
