"""Execute original initial transport-group selection and its real RNG."""
import argparse,hashlib,json,struct
from collections import deque
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-destination-initialization.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();original=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(original).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
if rdata[0xda68e4-0xcee000:0xda68e4-0xcee000+4]!=bytes.fromhex('ffff7f7f'):raise ValueError('Unsupported native unlimited lifetime')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;CORE=P;CVT=P+0x300;REG=P+0x600;RVT=P+0x900;TX=P+0xc00;RULE=P+0xf00;ROWS=P+0x1200;SELECTION=P+0x1500;VECTOR=P+0x1800;COUNT=P+0x1b00;PTR=P+0x1c00;HANDLER=P+0x3000;HVT=P+0x3400;HOLDER=P+0x3800;COMMON=P+0x4000;INITIALIZED=P+0x5000;STAMPS=P+0x5400;DEFINITION=P+0x5800;QUEUE=P+0x8000;ACTIVE=P+0x9000;S=0x10008000;STOP=0x40000000;GETREG=STOP+0x40;GETTX=STOP+0x60;GETRULE=STOP+0x80;SINK=STOP+0xa0;GETDEF=STOP+0xc0;PREPARE=STOP+0xe0;MEMMOVE=STOP+0x100
state={}
recent=deque(maxlen=24)
u.hook_add(UC_HOOK_CODE,lambda uc,at,size,data:recent.append(at))
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def lookup(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);count=0 if at in [GETREG,MEMMOVE]else 1
 if at==MEMMOVE:
  dest,src,size=[rd(sp+4+i*4)for i in range(3)];assert size<=8192
  if size:u.mem_write(dest,bytes(u.mem_read(src,size)))
  value=dest
 elif at==GETREG:value=REG
 elif at==GETTX:assert rd(sp+4)==state.get('id',7);value=TX
 elif at==GETRULE:assert rd(sp+4)==31;value=RULE
 elif at==GETDEF:assert rd(sp+4)==0;value=DEFINITION
 elif at==PREPARE:assert rd(sp+4)==state['id'];state['prepared'].append(state['id']);value=0
 else:
  identity=rd(sp+4);state['queries'].append(identity);value=state['mapping'].get(identity,-1)
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+count*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETREG,GETTX,GETRULE,SINK,GETDEF,PREPARE,MEMMOVE]:u.hook_add(UC_HOOK_CODE,lookup,begin=at,end=at)
w(0xcee3a0,MEMMOVE)
worker=json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/native-worker-departure.json').read_text(encoding='utf-8'))['rules']['751b1a2c']['transports']
tables=[worker,[dict(sink=11,life=[5,9])],[dict(sink=11,life=[-1,-1]),dict(sink=12,life=[0,10]),dict(sink=13,life=[-1,-1])],[dict(sink=11,life=[0,2]),dict(sink=12,life=[-1,-1]),dict(sink=11,life=[-1,-1]),dict(sink=14,life=[2,6])],[dict(sink=11,life=[-1,-1]),dict(sink=12,life=[-0.0,0])],[dict(sink=11,life=[-1,-1]),dict(sink=12,life=[100000000,100000008])]]
cases=[]
for table in tables:
 for policy in ['all','some','none']:
  for seed in [1,0x12345678,0xffffffff]:
   mapping={r['sink']:i%3 for i,r in enumerate(table)if policy=='all'or(policy=='some'and i%2==0)}
   u.mem_write(P,bytes(0x10000));w(CORE,CVT);w(CVT+0x34,GETREG);w(CVT+0x1d4,GETTX);w(REG,RVT);w(RVT+0xd0,GETRULE);w(RVT+0xc0,SINK);w(TX+0x18,31)
   w(RULE+0x84,ROWS);w(RULE+0x88,ROWS+len(table)*12);w(RULE+0x8c,ROWS+len(table)*12)
   for i,row in enumerate(table):u.mem_write(ROWS+i*12,struct.pack('<Iff',row['sink'],*row['life']))
   w(SELECTION+0xc,VECTOR);w(SELECTION+0x10,VECTOR+4);w(SELECTION+0x14,VECTOR+4096);w(VECTOR,999);w(0x1037954,seed)
   for i,value in enumerate([STOP,7,CORE,SELECTION,COUNT,PTR]):w(S+i*4,value)
   state=dict(mapping=mapping,queries=[]);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0xc27910,STOP,count=100000)
   if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native initial selection did not finish')
   count=rd(COUNT);assert rd(PTR)==VECTOR
   cases.append(dict(transports=table,mapping={str(k):v for k,v in mapping.items()},seed=seed,expected=dict(lifetime=struct.unpack('<f',u.mem_read(SELECTION,4))[0],start=rd(SELECTION+4),end=rd(SELECTION+8),candidates=[rd(VECTOR+i*4)for i in range(count)],randomWord=rd(0x1037954),queries=state['queries'])))
common_cases=[];handler_cases=[]
def scalar(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def vector(at):return list(struct.unpack('<3f',u.mem_read(at,12)))
for stage in ['common','handler']:
 for mode in ['all','none','cached']:
  for entry in [0,-1]:
   for stamp in [0,2,1]:
    for speed,variance in [(12,2),(600,100),(-1,0),(0,2),(.1,.2)]:
     actor_id=[0,1,7][len(common_cases if stage=='common'else handler_cases)%3]
     u.mem_write(P,bytes(0x10000));w(CORE,CVT);w(CVT+0x34,GETREG);w(CVT+0x1d4,GETTX);w(CVT+0x1d8,0x5e4900);w(CVT+0x1dc,0x5e4950);w(REG,RVT);w(RVT+0xd0,GETRULE);w(RVT+0xc0,SINK);w(RVT+0xc8,GETDEF);w(TX,entry);w(TX+0x18,31)
     u.mem_write(TX+0xb4,struct.pack('<3f',11,22,33));w(CORE+0x165c,STAMPS);w(CORE+0x1660,STAMPS+8*4);w(STAMPS+actor_id*4,stamp);w(0xdf7d5c,-1);w(0xdf7d60,0)
     u.mem_write(DEFINITION+0xa4,struct.pack('<ff',speed,variance));w(RULE+0x84,ROWS);w(RULE+0x88,ROWS+len(worker)*12)
     for i,row in enumerate(worker):u.mem_write(ROWS+i*12,struct.pack('<Iff',row['sink'],*row['life']))
     common=COMMON+actor_id*0x5c;w(HANDLER,HVT);w(HVT+0x1c,0xb58a20);w(HANDLER+0xc,HOLDER);w(HOLDER+0x14,COMMON);w(HOLDER+0x18,COMMON+8*0x5c);w(HANDLER+0x10,INITIALIZED);w(HANDLER+0x14,INITIALIZED);w(HANDLER+0x18,INITIALIZED+128);w(HANDLER+0x44,CORE);w(HANDLER+0x48,REG)
     w(common+0xc,VECTOR);w(common+0x10,VECTOR+(8 if mode=='cached'else 0));w(common+0x14,VECTOR+4096);u.mem_write(common,struct.pack('<fii',15,1 if mode=='cached'else 0,2 if mode=='cached'else 0));w(VECTOR,91);w(VECTOR+4,92);w(common+0x30,3 if mode=='cached'else-1);w(common+0x34,-1);w(common+0x38,-1)
     u.mem_write(common+0x3c,struct.pack('<3f',-9,-9,-9));u.mem_write(common+0x48,struct.pack('<3f',0,0,1));u.mem_write(common+0x54,struct.pack('<ff',1,5))
     mapping={row['sink']:i for i,row in enumerate(worker)}if mode!='none'else{};state=dict(mapping=mapping,queries=[],prepared=[],id=actor_id)
     w(HVT+0x88,PREPARE);w(HANDLER+0x54,ACTIVE);w(HANDLER+0x58,ACTIVE);w(HANDLER+0x5c,ACTIVE+128);w(CVT+0x1ec,0x5db510);w(CORE+0x187c,QUEUE);w(CORE+0x1880,QUEUE);w(CORE+0x1884,QUEUE+4096)
     u.mem_write(0x1043900,struct.pack('<3f',-9,-9,-9));u.mem_write(0xe4e3dc,struct.pack('<3f',0,0,1))
     for i,value in enumerate([STOP,actor_id,TX]):w(S+i*4,value)
     u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER)
     try:u.emu_start(0x89ec70 if stage=='common'else 0x83ffd0,STOP,count=100000)
     except Exception:print('Failed',stage,mode,entry,stamp,speed,variance,'at',hex(u.reg_read(UC_X86_REG_EIP)),'recent',[hex(at)for at in recent]);raise
     if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native car common initialization did not finish')
     (common_cases if stage=='common'else handler_cases).append(dict(id=actor_id,mode=mode,entry=entry,stamp=stamp,speed=struct.unpack('<f',struct.pack('<f',speed))[0],variance=struct.unpack('<f',struct.pack('<f',variance))[0],expected=dict(lifetime=scalar(common),start=rd(common+4),end=rd(common+8),candidates=[rd(VECTOR+i*4)for i in range((rd(common+0x10)-VECTOR)//4)],sinkIndex=struct.unpack('<i',u.mem_read(common+0x30,4))[0],entryIndex=struct.unpack('<i',u.mem_read(common+0x34,4))[0],queueIdentity=-1,position=vector(common+0x3c),direction=vector(common+0x48),maxSpeed=scalar(common+0x54),elapsed=scalar(common+0x58),initialized=[rd(INITIALIZED+i*4)for i in range((rd(HANDLER+0x14)-INITIALIZED)//4)],queries=state['queries'])))
     if stage=='handler':handler_cases[-1]['expected'].update(prepared=state['prepared'],active=[rd(ACTIVE+i*4)for i in range((rd(HANDLER+0x58)-ACTIVE)//4)],removalQueue=[list(struct.unpack('<6I',u.mem_read(at,24)))for at in range(QUEUE,rd(CORE+0x1880),24)])
result=dict(format=1,routine='00c27910',commonRoutine='0089ec70',handlerRoutine='0083ffd0',commonReset='0089e7e0',removalRequest='005db510',carAgePredicate='00b58a20',referenceRoutines=['005e4900','005e4950'],speedVariationRoutine='00c27580',randomRoutine='00929010',randomStateAddress='01037954',unlimitedLifetime=dict(address='00da68e4',bytes='ffff7f7f'),sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,sourceReadOnlySha256=hashlib.sha256(rdata).hexdigest(),providerBoundaries=['typed core/transaction/source-rule/sink-index/definition lookups','preallocated common/candidate/initialized vectors; reserve executes unhooked','explicit invalid-reference sentinel for the released-reference case','explicit input/common-constructor fallback pose constants and scaled speed definitions; definition loading is separate','derived car prepare callback and CRT memmove; common reset and removal enqueue execute unhooked'],scope='Complete initial candidate-group construction, native RNG and car common initialization over existing storage. Original reference validation, speed variation and car elapsed-age predicate execute unhooked. Not nearest building selection, reservation or actor attachment.',cases=cases,commonCases=common_cases,handlerCases=handler_cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'destination,',len(common_cases),'common and',len(handler_cases),'handler startup executions')
