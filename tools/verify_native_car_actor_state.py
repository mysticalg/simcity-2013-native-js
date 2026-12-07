"""Compare complete original car reset/start preparation in private emulated memory."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP

p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-actor-state.json');a=p.parse_args()
r=json.loads(a.receipt.read_text());code=Path(r['dump']).read_bytes();data=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;HVT=P+0x400;OWNER=P+0x800;COMMON=P+0x1000;ACTOR=P+0x2000;SERVICE=P+0x3000;SVT=P+0x3400;ENTRIES=P+0x4000;LIST=P+0x5000;RES=P+0x6000;STACK=0x10008000;STOP=0x40000000;PREPARE=STOP+0x10;NOTIFY=STOP+0x20
state={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def fl(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+4*i);pop=0;value=0
 if at==0x6b65f0:
  assert uc.reg_read(UC_X86_REG_ECX)==ACTOR+0x64 and [arg(0),arg(1)]==[0,0];state['calls'].append(['detach',0,0]);w(ACTOR+0x70,0x12345678);pop=2
 elif at==0x405cb0:value=SERVICE
 elif at==NOTIFY:
  assert uc.reg_read(UC_X86_REG_ECX)==SERVICE and [arg(0),arg(1)]==[ACTOR+0x64,1];state['calls'].append(['notify',True,rd(ACTOR+0x70)]);pop=2
 elif at==PREPARE:
  assert [arg(0),arg(1)]==[state['id'],0xffffffff];state['calls'].append(['prepare',state['id'],-1]);w(COMMON+state['id']*0x5c+0x34,state['entryAfter']);pop=2
 elif at==0x83cd80:
  assert arg(0)==state['id'];state['calls'].append(['spawn',state['id']]);value=state['spawn'];pop=1
 elif at==0x4acc40:
  assert rd(arg(1))==state['id'];assert arg(0)==LIST+len(state['ids'])*4;w(arg(0),state['id']);w(ENTRIES+state['entryAfter']*20+8,arg(0)+4);pop=2
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x6b65f0,0x405cb0,NOTIFY,PREPARE,0x83cd80,0x4acc40]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,receiver,args):
 for i,n in enumerate([STOP,*args]):w(STACK+4*i,n)
 u.reg_write(UC_X86_REG_ESP,STACK);u.reg_write(UC_X86_REG_ECX,receiver);u.emu_start(address,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original function did not finish')
float_fields={0x34:'attribute34',0x38:'attribute38',0x3c:'inverse38',0x15c:'currentSpeed',0x160:'targetSpeed',0x164:'field164',0x168:'speedChange',0x16c:'field16c',0x170:'field170',0x174:'stopDistance174',0x178:'field178',0x17c:'field17c',0x180:'stopCountdown',0x184:'stoppedTime',0x188:'field188',0x18c:'field18c',0x190:'field190',0x194:'field194',0x198:'field198',0x19c:'laneBias',0x1a0:'field1a0',0x1a4:'field1a4',0x1a8:'field1a8',0x1ac:'field1ac',0x1b0:'field1b0',0x1b4:'field1b4',0x1b8:'field1b8',0x1bc:'field1bc'}
signed_fields={0x44:'target44',0x48:'sourceDefinition48',0x54:'sourceInstance54',0x58:'field58',0x60:'backupEntry60',0x1c0:'field1c0',0x1c4:'resourceBudget'}
def snapshot():
 out={name:fl(ACTOR+off)for off,name in float_fields.items()};out.update({name:si(ACTOR+off)for off,name in signed_fields.items()});out.update(flags=rd(ACTOR+0x40),sourceReference=[rd(ACTOR+0x4c),rd(ACTOR+0x50)],flag5c=u.mem_read(ACTOR+0x5c,1)[0],controlByte=u.mem_read(ACTOR+0x1d4,1)[0],field1d3=u.mem_read(ACTOR+0x1d3,1)[0],laneBytes=list(u.mem_read(ACTOR+0x1d0,3)),routeState=dict(words=[rd(ACTOR+0x64+i*4)for i in range(14)]),rows=[list(struct.unpack('<hBB',u.mem_read(ACTOR+0x9c+i*4,4)))for i in range(12)],curve=[list(struct.unpack('<3f',u.mem_read(ACTOR+4+i*12,12)))for i in range(4)],reservations=[dict(key=rd(RES+i*12),encodedPath=si(RES+i*12+4),amount=si(RES+i*12+8))for i in range((rd(ACTOR+0xd0)-rd(ACTOR+0xcc))//12)])
 for off,name in [(0x1c8,'field1c8'),(0x1ca,'field1ca'),(0x1cc,'connectionType1cc'),(0x1ce,'field1ce')]:out[name]=struct.unpack('<h',u.mem_read(ACTOR+off,2))[0]
 return out
cases=[]
for i,(attached,reservations,origin)in enumerate(itertools.product([False,True],[0,1,3],[[0,0,0],[1,-2.25,3.5],[-100,200,-.125]])):
 u.mem_write(P,bytes(0x20000));state.clear();state['calls']=[]
 for off in range(0,0x1d8,4):w(ACTOR+off,0x11223344+off)
 for off in float_fields:fw(ACTOR+off,(off-0x100)*.125+i)
 for j in range(12):fw(ACTOR+4+j*4,(j-i)*.25)
 for j in range(12):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',j*3-7,(j*17+i)&255,(j*23+i)&255))
 w(ACTOR+0x64,7 if attached else 0xffffffff);w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+12*reservations);w(ACTOR+0xd4,RES+128)
 for j in range(reservations):u.mem_write(RES+j*12,struct.pack('<Iii',j+3,j*2+1,j+4))
 defaults=dict(sourceReference=[0xfffffffd,i+7],routeOrigin=origin);w(0xe00fc4,defaults['sourceReference'][0]);w(0xe00fc8,defaults['sourceReference'][1]);u.mem_write(0xfe35e8,struct.pack('<3f',*origin));w(SERVICE,SVT);w(SVT+0x18,NOTIFY)
 initial=snapshot();run(0x725790,ACTOR,[]);cases.append(dict(initial=initial,defaults=defaults,expected=snapshot(),calls=state['calls']))
starting=[]
for identity,entry_before,entry_after,spawn,count,has_capacity in itertools.product([0,7],[-1,0],[0,1],[False,True],[0,0xffffffff],[False,True]):
 u.mem_write(P,bytes(0x20000));state.clear();state.update(id=identity,entryAfter=entry_after,spawn=spawn,calls=[],ids=[])
 w(H,HVT);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0xbc,ENTRIES);w(HVT+0x11c,PREPARE);w(COMMON+identity*0x5c+0x34,entry_before)
 for j in range(2):w(ENTRIES+j*20,count);w(ENTRIES+j*20+4,LIST);w(ENTRIES+j*20+8,LIST);w(ENTRIES+j*20+12,LIST+4 if has_capacity else LIST)
 run(0x727530,H,[identity]);length=(rd(ENTRIES+entry_after*20+8)-LIST)//4 if spawn else 0
 starting.append(dict(input=dict(id=identity,entryBefore=entry_before,entryAfter=entry_after,spawn=spawn,count=count,hasCapacity=has_capacity),expected=dict(calls=state['calls'],entryIndex=si(COMMON+identity*0x5c+0x34),counts=[rd(ENTRIES+j*20)for j in range(2)],ids=[rd(LIST+j*4)for j in range(length)])))
result=dict(format=1,routine='00725790',routeReset='006b6b40',startingRoutine='00727530',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete reset with unchanged route-reset control; explicit initialized default globals and route-release consumers. Complete starting-car preparation control with virtual actor preparation and optional spawn consumers supplied. Not a live city or journey.',cases=cases,startingCases=starting)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n');print('Compared',len(cases),'complete resets and',len(starting),'complete starting preparations')
