"""Compare original per-record preparation with real route-cache predicate unhooked."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-queue-preparation.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;HVT=P+0x400;CORE=P+0x800;CVT=P+0xc00;OWNER=P+0x1000;COMMON=P+0x1400;ID=7;C=COMMON+ID*0x5c;ENTRY=P+0x2000;ACTOR=ENTRY+4;RECORD=P+0x2800;RESERVATIONS=P+0x3000;COUNTER_ENTRY=P+0x3400;COUNTER=P+0x3800;LIMIT=P+0x3c00;BUCKETS=P+0x4000;SENTINEL=P+0x4400;RB=P+0x4800;RS=P+0x4c00;S=0x10008000;STOP=0x40000000;CAPACITY=STOP+0x10;RETIRE=STOP+0x20;REMOVE=STOP+0x30
state={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+4*i);pop=0;value=0;row=state['input'];calls=state['calls']
 if at==0x7232d0:
  out,key=arg(0),arg(1);assert rd(key)==ID and uc.reg_read(UC_X86_REG_ECX)==H+0x1d0;w(out,ENTRY if row['actorExists']else SENTINEL);pop=2;value=out;calls.append(['actor',ID])
 elif at==0x76fcd0:
  out,key=arg(0),arg(1);assert key==RESERVATIONS and uc.reg_read(UC_X86_REG_ECX)==H+0x64;w(out,COUNTER_ENTRY if row['counterExists']else RS);pop=2;value=out;calls.append(['counter',rd(key),si(key+4)])
 elif at==CAPACITY:assert arg(0)==99;calls.append(['capacity',99]);value=LIMIT;pop=1
 elif at==0x72ac60:
  assert [arg(i)for i in range(6)]==[C,ACTOR,RECORD,row['path'],row['direction'],1];calls.append(['advance',row['path'],row['direction'],True]);pop=6
  if row['advanceWritesTerminal']:u.mem_write(ACTOR+0x9c,struct.pack('<hBB',-1,9,0))
 elif at==RETIRE:
  assert arg(0)==ID and si(RECORD+16)==-1;calls.append(['retire',ID]);value=row['retire'];pop=1
 elif at==REMOVE:assert arg(0)==ID and si(RECORD+16)==-1;calls.append(['remove',ID]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value));uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x7232d0,0x76fcd0,CAPACITY,0x72ac60,RETIRE,REMOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,receiver,args):
 for i,n in enumerate([STOP,*args]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,receiver);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(address,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original queue preparation did not finish')
 return u.reg_read(UC_X86_REG_EAX)&255
def setup(row):
 state.clear();state.update(input=row,calls=[]);u.mem_write(P,bytes(0x10000));w(H,HVT);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x1ec,REMOVE);w(HVT+0x80,RETIRE);w(CVT+0x1f8,CAPACITY)
 w(H+0x1d4,BUCKETS);w(H+0x1d8,0);w(BUCKETS,SENTINEL);w(H+0x68,RB);w(H+0x6c,0);w(RB,RS);w(COUNTER_ENTRY+4,COUNTER);w(COUNTER+4,row['counterAmount']);w(LIMIT+12,row['capacity']);w(ENTRY,ID)
 fw(H+0x29c,row['delta']);fw(H+0x2a4,row['distance2a4']);fw(C+0x54,row['maxSpeed']);w(C+4,row['start']);w(C+8,row['end']);w(ACTOR+0x40,row['flags']);fw(ACTOR+0x15c,row['currentSpeed']);fw(ACTOR+0x34,row['attribute34']);fw(ACTOR+0x3c,row['inverse38']);fw(ACTOR+0x16c,row['front']);fw(ACTOR+0x164,-99);w(ACTOR+0x1c4,row['budget'])
 w(ACTOR+0xcc,RESERVATIONS);w(ACTOR+0xd0,RESERVATIONS+12*len(row['reservations']))
 for i,rec in enumerate(row['reservations']):u.mem_write(RESERVATIONS+i*12,struct.pack('<Iii',rec['key'],rec['encodedPath'],rec['amount']))
 for i,cache in enumerate(row['rows']):u.mem_write(ACTOR+0x9c+i*4,struct.pack('<hBB',*cache))
 u.mem_write(RECORD,struct.pack('<4fI',.5,.5,.5,.5,ID))
rng=random.Random(0x72e2c0);cases=[]
for i in range(512):
 rows=[[j*2,3,j]for j in range(12)];mode=i%6
 if mode==0:rows[0]=[-1,3,0]
 if mode==1:rows[0]=[-1,9,0]
 if mode==2:rows[3]=[-1,3,0];rows[4]=[-1,9,0]
 if mode==3:rows[4]=[-1,9,0]
 if mode==4:rows[11]=[-1,3,0]
 row=dict(actorExists=i%19!=0,counterExists=i%3!=0,currentSpeed=f(rng.choice([0,1,12,110,.125])),attribute34=f(rng.choice([0,50,1000])),inverse38=f(rng.choice([0,.0005,.02])),front=f(rng.choice([0,4.135371208190918,-2])),delta=f(rng.choice([0,.1,.03125])),distance2a4=f(rng.choice([3,50])),maxSpeed=f(rng.choice([6,12,18])),flags=rng.choice([0,2,4,1<<9,1<<10,1<<11,1<<17,1<<25,(1<<25)|2,0x20000000]),start=rng.choice([0,1]),end=rng.choice([1,4]),budget=rng.choice([-1,0,1,3,20]),counterAmount=rng.choice([0,2,8]),capacity=rng.choice([0,1,4,12]),reservations=[dict(key=99,encodedPath=7,amount=rng.choice([0,1,3]))]if i%2 else[],rows=rows,advanceWritesTerminal=i%3==0,retire=bool(i&8),path=4,direction=i&1)
 setup(row);run(0x72e2c0,H,[RECORD,row['path'],row['direction']]);expected=dict(calls=state['calls'],field164=rf(ACTOR+0x164),budget=si(ACTOR+0x1c4),agentId=si(RECORD+16),counterAmount=si(COUNTER+4),reservations=[dict(key=rd(RESERVATIONS+j*12),encodedPath=si(RESERVATIONS+j*12+4),amount=si(RESERVATIONS+j*12+8))for j in range(len(row['reservations']))],rows=[list(struct.unpack('<hBB',u.mem_read(ACTOR+0x9c+j*4,4)))for j in range(12)])
 cases.append(dict(input=row,expected=expected))
predicate=[]
for i in range(12):
 for kind in [3,9]:
  for path in [-1,6]:
   rows=[[j*2,3,0]for j in range(12)];rows[i]=[path,kind,0]
   for j,cache in enumerate(rows):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',*cache))
   predicate.append(dict(rows=rows,expected=bool(run(0x71da90,H,[ACTOR]))))
result=dict(format=1,routine='0072e2c0',routePredicate='0071da90',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original record preparation and unchanged route-cache predicate. Existing actor/common storage, lookup interfaces, reservation capacity, destination-advance and retirement/removal consumers are explicit inputs. The actor hash-entry prefix is retained in emulated storage. Not a live trip or movement.',cases=cases,predicateCases=predicate)
text=json.dumps({**result,'cases':[],'predicateCases':[]},indent=2)
for key in ['cases','predicateCases']:text=text.replace('"'+key+'": []','"'+key+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in result[key])+'\n  ]')
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete preparations and',len(predicate),'complete route predicates')
