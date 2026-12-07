"""Execute complete queued-car and fallback admission control over explicit providers."""
import argparse, hashlib, itertools, json, struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-road-admission.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;CORE=H+0x800;CVT=H+0xc00;OWNER=H+0x1000;COMMON=H+0x1400;ID=2;C=COMMON+ID*0x5c;ACTOR=H+0x2000;ENTRIES=H+0x2400;ROADS=H+0x2800;QUEUE=H+0x3000;CANDIDATES=H+0x3400;CONTEXT=H+0x3800;S=0x10008000;STOP=0x40000000
PREPARE=STOP+0x10;RETIRE=STOP+0x20;REMOVE=STOP+0x30;GETCONTEXT=STOP+0x40;ADMIT=STOP+0x50
state={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0;row=state['input'];calls=state['calls']
 if at==PREPARE:assert args(2)==[ID,0xffffffff];calls.append(['prepare',ID,-1]);pop=2
 elif at==RETIRE:assert args(1)==[ID];calls.append(['retire',ID]);value=row['retire'];pop=1
 elif at==0x638320:assert args(2)==[C,ID];calls.append(['attachment',ID]);pop=2;value=CORE
 elif at==0x6c40e0:pass
 elif at==0x71e350:assert args(3)==[row['sourceUnit'],si(C+0x30),0];calls.append(['supports',row['sourceUnit'],si(C+0x30),False]);pop=3;value=row['supports']
 elif at==0x83ccc0:assert args(2)==[ID,si(C+0x30)];calls.append(['alternate',ID,si(C+0x30)]);pop=2;value=row['alternate']
 elif at==0x83cd80:assert args(1)==[ID];calls.append(['spawn',ID]);pop=1;value=row['spawn']
 elif at==0x83c570:assert args(2)[0]==ID;calls.append(['fallback',ID,bool(args(2)[1])]);pop=2;value=row['fallback']
 elif at==0x83cac0:assert args(6)==[ID,row['sourceUnit'],0xffffffff,1,1,int(not row['spawn'])];calls.append(['attach',ID,row['sourceUnit'],-1,True,True,not row['spawn']]);pop=6;value=row['attach']
 elif at==0x728e30:assert rd(args(1)[0])==ID;assert uc.reg_read(UC_X86_REG_ECX)==H+0x1d0;calls.append(['actor',ID]);pop=1;value=ACTOR
 elif at==0x727b80:
  actor,common,identity,marker,path,direction=args(6);assert [actor,common,identity,path,direction]==[ACTOR,C,ID,1,1]
  calls.append(['pose',ID,struct.unpack('<f',struct.pack('<I',marker))[0],path,direction]);pop=6
 elif at==REMOVE:assert args(1)==[ID];calls.append(['remove',ID]);pop=1
 elif at==0x465b80:assert uc.reg_read(UC_X86_REG_ECX)==ENTRIES+4;assert rd(args(1)[0])==ID;state['ids'].append(ID);pop=1
 elif at==GETCONTEXT:
  sink,flag=args(2);assert flag==1;calls.append(['context',sink,True]);w(CONTEXT+0x30,row['capacities'][sink]);value=CONTEXT;pop=2
 elif at==0x89da60:assert args(2)==[C,ID];calls.append(['visual',si(C+0x30),ID]);pop=2
 elif at==ADMIT:assert args(2)==[ID,int(row['spawn'])];calls.append(['road',ID,row['spawn']]);value=row['admit'];pop=2
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
handles={at:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)for at in [PREPARE,RETIRE,0x638320,0x6c40e0,0x71e350,0x83ccc0,0x83cd80,0x83c570,0x83cac0,0x728e30,0x727b80,REMOVE,0x465b80,GETCONTEXT,0x89da60,ADMIT]}
def setup(row):
 global state
 u.mem_write(H,bytes(0x10000));w(H,VT);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x1ec,REMOVE);w(VT+0x11c,PREPARE);w(VT+0x80,RETIRE);w(VT+0xf4,GETCONTEXT);w(VT+0xb0,ADMIT)
 w(H+0xb8,row.get('activeCount',0));w(H+0x2ac,row.get('limit2ac',10));w(H+0x2b0,row.get('limit2b0',10));w(H+0xbc,ENTRIES);w(H+0x110,ROADS)
 w(C+0x30,row.get('sinkIndex',3));w(C+0x34,row.get('entryIndex',0));w(C+0x38,3);w(ACTOR+0x40,row.get('flags',0));w(ENTRIES,row.get('entryCount',0))
 for direction in [0,1]:w(ROADS+56+0x18+direction*16,QUEUE);w(ROADS+56+0x1c+direction*16,QUEUE+20)
 u.mem_write(QUEUE,struct.pack('<ffffI',.25,.25,0,0,ID if row.get('queueMatch',True)else ID+1))
 candidates=row.get('candidates',[]);w(C+0xc,CANDIDATES);w(C+0x10,CANDIDATES+4*len(candidates))
 for i,n in enumerate(candidates):w(CANDIDATES+4*i,n)
 state=dict(input=row,calls=[],ids=[])
def execute(address,args):
 for i,value in enumerate([STOP]+args):w(S+4*i,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(address,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Admission control did not finish')
 return dict(calls=state['calls'],activeCount=rd(H+0xb8),entryCount=rd(ENTRIES),ids=state['ids'],flags=rd(ACTOR+0x40),sinkIndex=si(C+0x30),result=bool(u.reg_read(UC_X86_REG_EAX)&255))
rows=[]
for supports,alternate,spawn,attach,fallback,skipCount in itertools.product([False,True],repeat=6):
 row=dict(sourceUnit=4,supports=supports,alternate=alternate,spawn=spawn,attach=attach,fallback=fallback,flags=0x4000000 if skipCount else 0,retire=False)
 setup(row);rows.append(dict(input=row,expected=execute(0x72a570,[ID,4])))
for fallback,entry,flags in itertools.product([False,True],[-1,0],[0,0x4000000]):
 row=dict(sourceUnit=-1,fallback=fallback,entryIndex=entry,flags=flags,retire=False);setup(row);rows.append(dict(input=row,expected=execute(0x72a570,[ID,0xffffffff])))
for active,limitA,limitB,retire in [(1,1,1,True),(2,1,10,True),(2,10,1,True),(2,1,1,False),(0xffffffff,1,1,False)]:
 row=dict(sourceUnit=-1,fallback=True,retire=retire,activeCount=active,limit2ac=limitA,limit2b0=limitB);setup(row);rows.append(dict(input=row,expected=execute(0x72a570,[ID,0xffffffff])))
row=dict(sourceUnit=4,supports=False,alternate=True,spawn=True,attach=False,fallback=True,retire=False,queueMatch=False);setup(row);rows.append(dict(input=row,expected=execute(0x72a570,[ID,4])))
# Run the complete fallback helper itself, rather than its outer boundary.
u.hook_del(handles[0x83c570]);fallback_rows=[]
for candidates,capacities in [([],[]),([0],[0]),([0,1,2],[-1,0,2]),([0,1],[2,3]),([0,1],[0,-1])]:
 for spawn,admit in itertools.product([False,True],repeat=2):
  row=dict(candidates=candidates,capacities=capacities,spawn=spawn,admit=admit,sinkIndex=8)
  setup(row);fallback_rows.append(dict(input=row,expected=execute(0x83c570,[ID,int(spawn)])))
result=dict(format=1,routines=['0072a570','0083c570'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,
 scope='Complete new-car admission control, budget/retirement, spawn/fallback/attach ordering, actor flag, removal and per-entry counts/list. Actual source attachment, eligibility/spawn, road admission and scene update are explicit consumers, not fake successes.',
 providerBoundaries=['derived actor preparation and budget retirement','source attachment and binding predicates','optional spawn-pose preparation','fallback/road and source admission','existing actor/road queues and entry-pose consumer','removal and vector append'],cases=rows,fallbackCases=fallback_rows)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(rows),'queued-car and',len(fallback_rows),'fallback native admission cases')
