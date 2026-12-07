"""Run complete original Signal initialization/update with explicit core owners."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';dsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=dsha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;HANDLER=P;CORE=P+0x1000;VT=P+0x2000;OWNER=P+0x3000;COMMONS=P+0x4000;ACTIVE=P+0x5000;TXS=P+0x6000;UNITS=P+0x7000;LISTS=P+0xa000;ITEMS=P+0xb000;SINKS=P+0xc000;CAND=P+0xd000;BUCKETS=P+0xe000;S=0x10008000;STOP=0x40000000
GETTX=STOP+0x10;GETUNIT=STOP+0x20;GETSINK=STOP+0x30;CAN=STOP+0x40;DELIVER=STOP+0x50
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
row={};calls=[]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda n:rd(sp+4+4*n);value=0;pop=0;source=None
 if at==0x89ec70:calls.append(['initializeCommon',arg(0)]);pop=2
 elif at in[0x76fcd0,0x6a6970]:
  ref=arg(1)if at==0x76fcd0 else arg(0);id=(ref-TXS-0x10)//200;assert id in[0,1];found=row['sources'][id]['receivers']is not None
  if at==0x76fcd0:w(arg(0),LISTS+id*16 if found else BUCKETS);value=arg(0);pop=2
  else:value=LISTS+id*16;pop=1
 elif at==GETTX:calls.append(['transaction',arg(0)]);value=TXS+arg(0)*200;pop=1
 elif at==GETUNIT:
  id=(arg(0)-TXS-0x10)//200;calls.append(['sourceUnit',id]);value=UNITS+id*896 if row['sources'][id]['exists']else 0;pop=1
 elif at==GETSINK:calls.append(['sink',arg(0)]);value=SINKS+arg(0)*12;pop=1
 elif at==CAN:calls.append(['canDeliver',arg(0),arg(1),arg(2)]);value=row['allowed'];pop=3
 elif at==DELIVER:calls.append(['deliver',arg(0),arg(1),arg(2)]);pop=3
 elif at==0xc27a70:
  id=arg(0);assert arg(1)==CORE and arg(2)==COMMONS+id*92;calls.append(['advanceDestination',id]);wf(arg(2),row['advanceLifetime']);w(arg(3),0);w(arg(4),0)
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x89ec70,0x76fcd0,0x6a6970,GETTX,GETUNIT,GETSINK,CAN,DELIVER,0xc27a70]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x20000));w(HANDLER+0xc,OWNER);w(OWNER+0x14,COMMONS);w(HANDLER+0x10,ACTIVE);w(HANDLER+0x14,ACTIVE+8);w(HANDLER+0x44,CORE);w(HANDLER+0x54,BUCKETS);w(HANDLER+0x58,0);w(BUCKETS,BUCKETS);w(CORE,VT)
 for offset,fn in[(0x1d4,GETTX),(0x8c,GETUNIT),(0x1f8,GETSINK),(0x1e0,CAN),(0x1e4,DELIVER)]:w(VT+offset,fn)
 for id,common in enumerate(row['commons']):
  at=COMMONS+id*92;w(ACTIVE+id*4,id);wf(at,common['lifetime']);wf(at+0x58,common['elapsed']);w(at+0x30,common['sinkIndex']);w(at+0xc,CAND+id*64);w(at+0x10,CAND+id*64+4*len(common['candidates']))
  for j,n in enumerate(common['candidates']):w(CAND+id*64+j*4,n)
  source=row['sources'][id];w(UNITS+id*896+0xc,source['definitionPointer']);u.mem_write(UNITS+id*896+0x65,bytes([source['inactiveByte']]));values=source['receivers']or[];w(LISTS+id*16,ITEMS+id*64);w(LISTS+id*16+4,ITEMS+id*64+4*len(values))
  for j,n in enumerate(values):w(ITEMS+id*64+j*4,n)
 for id,sink in enumerate(row['sinks']):
  for j,key in enumerate(['sinkIndex','unitIndex','ruleIndex']):w(SINKS+id*12+j*4,sink[key])
def run(address,args):
 for i,n in enumerate([STOP,*args]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER)
 try:u.emu_start(address,STOP,count=200000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Signal routine did not return')
def state():return dict(commons=[dict(sinkIndex=si(COMMONS+id*92+0x30),lifetime=rf(COMMONS+id*92),elapsed=rf(COMMONS+id*92+0x58))for id in[0,1]],delivered=rd(HANDLER+0x74),advanced=rd(HANDLER+0x78),calls=[*calls])
rng=random.Random(0x7518a0);cases=[]
for i in range(160):
 source=dict(delta=f([0,.125,.5,1,-.5][i%5]),advanceLifetime=32,allowed=bool(i&1),commons=[dict(lifetime=f(rng.choice([0,1,2])),elapsed=f(rng.choice([0,1,2,3])),sinkIndex=rng.choice([-1,2,3]),candidates=rng.choice([[2],[2,3],[3,2]]))for _ in range(2)],sources=[dict(exists=i%11!=0,definitionPointer=0 if i%13==0 else 1,inactiveByte=1 if i%7==0 else 0,receivers=rng.choice([None,[],[0,1],[1,0],[2,3],[0,2]]))for _ in range(2)],sinks=[dict(sinkIndex=2,unitIndex=4,ruleIndex=1),dict(sinkIndex=3,unitIndex=4,ruleIndex=2),dict(sinkIndex=2,unitIndex=-1,ruleIndex=1),dict(sinkIndex=3,unitIndex=4,ruleIndex=-1)])
 setup(source);run(0x751a50,[0,TXS]);initialization=state()
 setup(source);run(0x7518a0,[struct.unpack('<I',struct.pack('<f',source['delta']))[0]]);update=state();cases.append(dict(input=source,initialization=initialization,update=update))
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(dict(format=1,sourceCodeSha256=sha,sourceReadOnlySha256=dsha,routines=['00751a50','007518a0'],scope='Complete original Signal common-selection and update bodies. Common initialization, reference-keyed registry lookup, transaction/Unit/sink lookup, core delivery and shared lifetime progression are explicit owners. Signal branch/order/selection/clock writes are unchanged. No native heap-growth claim.',cases=cases),separators=(',',':'))+'\n');print('Captured',len(cases),'whole native Signal initialization/update comparisons')
