"""Execute original worker ApplyRule, bin arithmetic and transaction-send queue."""
import argparse,hashlib,json,struct
from collections import deque
from pathlib import Path
from dbpf import Package
from erz import Erz
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--game-root',type=Path,required=True);p.add_argument('--family',choices=['car','pedestrian'],default='car');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-worker-departure.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();exe=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
package=Package(max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda q:int(q.stem.rsplit('_',1)[1])));compiled=package.get((0x08068aeb,0x40800200,0x622b9cd7))
if hashlib.sha256(compiled).hexdigest()!='a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381':raise ValueError('Unsupported rule library')
rule_ids=[0x751b1a2c,0x751b1a2d,0x751b1a2e]if a.family=='car'else[0x978b279d,0x978b279e,0x978b279f]
engine=Erz(compiled);definitions=json.loads((Path(__file__).resolve().parents[1]/'assets/rules/destinations.json').read_text(encoding='utf-8'));prototype=definitions['transports']['66b91bdf'if a.family=='car'else'8e375d1c']
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x1000000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;CORE=P;UNIT=P+0x4000;RULE=P+0x5000;STATE=P+0x6000;REG=P+0x7000;LIB=P+0x8000;CVT=P+0x9000;RVT=P+0xa000;PROTO=P+0xb000;HANDLER=P+0xc000;HVT=P+0xd000;HANDLERS=P+0xe000;POOL=P+0x100000;TXNS=P+0x300000;STAMPS=P+0x310000;QUEUE=P+0x320000;FREE=P+0x330000;STORAGE=P+0x400000;S=0x10008000;STOP=0x40000000;GETLIB=STOP+0x40;GETREG=STOP+0x60;RESOURCE=STOP+0x80;TRANSPORTINDEX=STOP+0xa0;TRANSPORT=STOP+0xc0;HANDLERINDEX=STOP+0xe0;ADMIT=STOP+0x100;ALLOCATED=STOP+0x120
state={};cursor=STORAGE
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def allocate(size):
 global cursor
 at=cursor;cursor+=(size+15)&~15
 if cursor>P+0xf00000:raise ValueError('Bounded fixture storage exhausted')
 return at
def bins(at,rows):
 data=allocate(len(rows)*12);table=allocate(128)
 u.mem_write(table,b'\xff'*128)
 for n,row in enumerate(rows):
  index=state['indices'][row['resource']];assert index<64
  u.mem_write(data+n*12,struct.pack('<hHii',index,0xffff,row['amount'],row['capacity']));u.mem_write(table+index*2,struct.pack('<H',n))
 w(at,data);w(at+4,data+len(rows)*12);w(at+8,data+len(rows)*12);w(at+0x80,table);w(at+0x84,table+128)
 return rows
def readbins(at):
 result=[]
 for entry in range(rd(at),rd(at+4),12):
  index,_,amount,capacity=struct.unpack('<hHii',u.mem_read(entry,12));result.append(dict(resource=state['resources'][index],amount=amount,capacity=capacity))
 return result
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp)
 if at==GETLIB:value=LIB;count=1
 elif at==GETREG:value=REG;count=0
 elif at==RESOURCE:value=state['indices'][rd(sp+4)];count=1
 elif at in [TRANSPORTINDEX,HANDLERINDEX]:value=0;count=1
 elif at==TRANSPORT:value=PROTO;count=1
 elif at==ADMIT:value=int(state['pathAllowed']);count=3
 elif at==0x5eb130:
  # Execute the actual generation allocator before resuming the bounded
  # prototype/record-storage provider. No allocator instruction is replaced.
  assert rd(sp+4)==7 and rd(sp+12)==RULE
  w(sp-4,ALLOCATED);uc.reg_write(UC_X86_REG_ESP,sp-4);uc.reg_write(UC_X86_REG_ECX,CORE+0x164c);uc.reg_write(UC_X86_REG_EIP,0x6234b0);return
 else:
  assert at==ALLOCATED
  value=uc.reg_read(UC_X86_REG_EAX);assert value==state['created'];state['created']+=1;count=3;tx=TXNS+value*200
  w(tx,0);w(tx+8,7);w(tx+0xc,19);w(tx+0x10,7);w(tx+0x14,19);w(tx+0x18,0xffffffff);bins(tx+0x1c,prototype['bins'])
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+count*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETLIB,GETREG,RESOURCE,TRANSPORTINDEX,TRANSPORT,HANDLERINDEX,ADMIT,0x5eb130,ALLOCATED]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
recent=deque(maxlen=32)
u.hook_add(UC_HOOK_CODE,lambda uc,at,size,data:recent.append(at))
cases=[]
for rule_id in rule_ids:
 rule=engine.unit_rule(rule_id)
 for count,pathAllowed in [(n,allowed)for n in [0,1,2,5,10,25]for allowed in [False,True]]:
  cursor=STORAGE;u.mem_write(P,bytes(0x1000000));u.mem_write(POOL,engine.pool);w(0,0xffffffff)
  resources=sorted({row['resource']for rows in rule['scopes'].values()for row in rows}|{row['resource']for row in prototype['bins']})
  state=dict(resources=resources,indices={key:i for i,key in enumerate(resources)},created=0,pathAllowed=pathAllowed)
  w(CORE,CVT);w(CORE+0x10,REG);w(CORE+0x166c,TXNS);w(CORE+0x164c,FREE);w(CORE+0x1650,FREE);w(CORE+0x1654,FREE+0x1000);w(CORE+0x165c,STAMPS);w(CORE+0x1660,STAMPS);w(CORE+0x1664,STAMPS+0x1000);w(CORE+0x187c,QUEUE);w(CORE+0x1880,QUEUE);w(CORE+0x1884,QUEUE+0x10000);w(CVT+0x34,GETREG)
  w(REG,RVT);w(RVT+0x40,GETLIB);w(RVT+0x58,RESOURCE);w(LIB,POOL);w(RVT+0xcc,TRANSPORTINDEX);w(RVT+0xc8,TRANSPORT);w(CVT+0xf8,HANDLERINDEX);w(CORE+0x264,HANDLERS);w(HANDLERS,HANDLER);w(HANDLER,HVT);w(HVT+0x24,ADMIT);bins(PROTO+0xc,prototype['bins'])
  raw=rule['raw'];u.mem_write(RULE,struct.pack('<33I',*raw[:33]));w(RULE+0x94,rule['transportId']);w(RULE+0x98,rule['handlerId'])
  local=[dict(resource=row['resource'],amount=count*row['input']if row['input']>0 else 0,capacity=1000)for row in rule['scopes']['local']]
  global_bins=[dict(resource=row['resource'],amount=count*row['input'],capacity=1000)for row in rule['scopes']['global']]
  bins(UNIT+0x210,local);bins(CORE+0x478,global_bins);w(UNIT+0x358,0xffffffff);w(STATE+0x14,0xffffffff)
  for i,value in enumerate([STOP,0,RULE,STATE,CORE]):w(S+i*4,value)
  u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,UNIT)
  try:u.emu_start(0x6201e0,STOP,count=1000000)
  except Exception:print('eligibility failed',hex(rule_id),count,'at',hex(u.reg_read(UC_X86_REG_EIP)),'recent',[hex(at)for at in recent]);raise
  eligible=bool(u.reg_read(UC_X86_REG_EAX)&255);applied=rd(STATE)
  for i,value in enumerate([STOP,7,0,RULE,STATE,CORE]):w(S+i*4,value)
  u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,UNIT)
  try:
   if eligible:u.emu_start(0x61e6f0,STOP,count=1000000)
  except Exception:print('failed',hex(rule_id),count,'at',hex(u.reg_read(UC_X86_REG_EIP)),'return',hex(rd(u.reg_read(UC_X86_REG_ESP))),'recent',[hex(at)for at in recent]);raise
  if eligible and u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native ApplyRule did not finish')
  queued=[list(struct.unpack('<6I',u.mem_read(at,24)))for at in range(QUEUE,rd(CORE+0x1880),24)]
  cases.append(dict(rule=rule['id'],sourceUnit=7,sourceStamp=19,sourceRuleIndex=0,pathAllowed=pathAllowed,eligible=eligible,applied=applied,initialLocal=local,initialGlobal=global_bins,expectedLocal=readbins(UNIT+0x210),expectedGlobal=readbins(CORE+0x478),transactions=[dict(sourceRuleIndex=rd(TXNS+i*200+0x18),handler=rd(TXNS+i*200+4),bins=readbins(TXNS+i*200+0x1c))for i in range(state['created'])],queue=queued,result=(u.reg_read(UC_X86_REG_EAX)&255)if eligible else 0))
result=dict(format=1,family=a.family,routine='0061e6f0',eligibilityRoutine='006201e0',binRoutine='006071f0',sendRoutine='005db460',queueRoutine='005db360',allocationRoutine='006234b0',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,compiledLibrarySha256=hashlib.sha256(compiled).hexdigest(),providerBoundaries=['typed original library/resource-index queries','bounded transaction record storage copying the original declared prototype; native generation allocator executes unhooked','registered transport-handler reachability predicate','explicit zero delta-stream observer'],scope='Full original three W1 worker eligibility and departure action/resource programs for the selected family. Native generation allocation, transaction payload arithmetic and send queue execute unhooked. Source inventory initialization, scheduling, handler reachability internals, destination selection, route motion and delivery remain outside this fixture.',rules={f'{key:08x}':engine.unit_rule(key)for key in rule_ids},prototype=prototype,cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete native worker departure actions')
