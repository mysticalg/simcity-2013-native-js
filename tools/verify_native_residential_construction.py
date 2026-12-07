"""Execute original residential construction eligibility, ApplyRule and queues."""
import argparse,hashlib,json,struct
from collections import deque
from pathlib import Path
from dbpf import Package
from erz import Erz
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();repo=Path(__file__).resolve().parents[1]
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported native capture')
package=Package(max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1])));compiled=package.get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(compiled)
definition=json.loads((repo/'assets/rules/residential-construction.json').read_text());profiles=json.loads((repo/'assets/rules/residential-create.json').read_text())['assets'];profile=profiles['2c59d37e-e5bc6ecd'];replacement=profile['keyProperties']['0d02d846'][0]
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x1000000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;CORE=P;UNIT=P+0x4000;RULE=P+0x5000;STATE=P+0x6000;REG=P+0x7000;LIB=P+0x8000;CVT=P+0x9000;RVT=P+0xa000;PROTO=P+0xb000;POOL=P+0x100000;TXNS=P+0x300000;STAMPS=P+0x310000;QUEUE=P+0x320000;FREE=P+0x330000;UNITSTAMPS=P+0x340000;STORAGE=P+0x400000;S=0x10008000;STOP=0x40000000;GETLIB=STOP+0x10;RESOURCE=STOP+0x20;TINDEX=STOP+0x30;TRANSPORT=STOP+0x40;ALLOCATED=STOP+0x50;PROPERTYSET=STOP+0x60;GETREG=STOP+0x70
state={};cursor=STORAGE
recent=deque(maxlen=30);u.hook_add(UC_HOOK_CODE,lambda uc,at,size,data:recent.append(hex(at)))
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def allocate(size):
 global cursor
 at=cursor;cursor+=(size+15)&~15;return at
def bins(at,rows):
 data=allocate(len(rows)*12);table=allocate(512);u.mem_write(table,b'\xff'*512)
 for i,row in enumerate(rows):
  index=state['indices'][row['resource']];u.mem_write(data+i*12,struct.pack('<hHii',index,0xffff,row['amount'],row['capacity']));u.mem_write(table+index*2,struct.pack('<H',i))
 w(at,data);w(at+4,data+len(rows)*12);w(at+8,data+len(rows)*12);w(at+0x80,table);w(at+0x84,table+512)
def readbins(at):return[dict(resource=state['resources'][struct.unpack('<h',u.mem_read(entry,2))[0]],amount=si(entry+4),capacity=si(entry+8))for entry in range(rd(at),rd(at+4),12)]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda n:rd(sp+4+n*4);pop=0;value=0
 if at==GETLIB:value=LIB;pop=1
 elif at==GETREG:value=REG
 elif at==PROPERTYSET:value=P+0xc000;pop=1
 elif at==RESOURCE:value=state['indices'][arg(0)];pop=1
 elif at==TINDEX:value=0;pop=1
 elif at==TRANSPORT:value=PROTO;pop=1
 elif at==0x5eb130:
  state['calls'].append(['createTransaction',state['rule']['transportId']]);w(sp-4,ALLOCATED);uc.reg_write(UC_X86_REG_ESP,sp-4);uc.reg_write(UC_X86_REG_ECX,CORE+0x164c);uc.reg_write(UC_X86_REG_EIP,0x6234b0);return
 elif at==ALLOCATED:
  value=uc.reg_read(UC_X86_REG_EAX);state['created'].append(value);pop=3;tx=TXNS+value*200;w(tx,0);w(tx+8,7);w(tx+0xc,19);w(tx+0x10,7);w(tx+0x14,19);w(tx+0x18,-1);bins(tx+0x1c,state['prototype']['bins'])
 elif at==0x5cbfa0:w(arg(3),PROPERTYSET)
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETLIB,GETREG,RESOURCE,TINDEX,TRANSPORT,PROPERTYSET,0x5eb130,ALLOCATED,0x5cbfa0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(at,args):
 for i,n in enumerate([STOP,*args]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,UNIT);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(at,STOP,count=1000000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),hex(rd(u.reg_read(UC_X86_REG_ESP))),state['rule']['id'],list(recent)))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original construction routine did not return')
 return bool(u.reg_read(UC_X86_REG_EAX)&255)
cases=[]
for id,rule in definition['rules'].items():
 if rule['raw'][1]not in[0x00800001,0x01000000,0x03000000]:continue
 family=rule['transportId']or next(r['transportId']for r in definition['rules'].values()if r['raw'][1]==0x00800001 and r['transports']==rule['transports']);prototype=definition['transports'][f'{family:08x}']
 for progress,truck_amount in[(progress,amount)for progress in[0,1,2,4,6]for amount in[0,1]]:
  for has_bound in[False,True]:
   cursor=STORAGE;u.mem_write(P,bytes(0x1000000));u.mem_write(POOL,engine.pool);w(0,-1);specialized=json.loads(json.dumps(rule))
   for op in specialized['propertyOperations']:
    if op['opId']==11:specialized['scopes']['local'][op['data16']]['resource']=replacement;w(POOL+rule['raw'][3]+op['data16']*12,replacement)
   keys=sorted({op['resource']for rows in specialized['scopes'].values()for op in rows}|{row['resource']for row in prototype['bins']});state=dict(resources=keys,indices={key:i for i,key in enumerate(keys)},rule=rule,prototype=prototype,created=[],calls=[])
   w(CORE,CVT);w(CORE+0x10,REG);w(REG,RVT);w(RVT+0x40,GETLIB);w(RVT+0x58,RESOURCE);w(RVT+0xcc,TINDEX);w(RVT+0xc8,TRANSPORT);w(LIB,POOL);w(CORE+0x166c,TXNS);w(CORE+0x165c,STAMPS);w(CORE+0x1660,STAMPS+4);w(CORE+0x1664,STAMPS+4096);w(CORE+0x164c,FREE);w(CORE+0x1650,FREE);w(CORE+0x1654,FREE+4096);w(STAMPS,2);w(CORE+0x584,UNITSTAMPS);w(UNITSTAMPS+7*4,26);w(CVT+0x1e8,0x5db4f0);w(CORE+0x187c,QUEUE);w(CORE+0x1880,QUEUE);w(CORE+0x1884,QUEUE+65536)
   w(CVT+0x34,GETREG);w(RVT+0x74,PROPERTYSET);bins(PROTO+0xc,prototype['bins']);w(PROTO+8,0);u.mem_write(RULE,struct.pack('<33I',*rule['raw'][:33]));w(RULE+0x94,rule['transportId']);w(RULE+0x98,rule['handlerId'])
   # Current typed key-property binding is supplied as the previously validated
   # rule-instance owner. All ApplyRule/dynamic-bin/flags/queue instructions run.
   rows=[]
   for key in keys:
    if key not in{op['resource']for op in specialized['scopes']['local']}:continue
    cap=6 if key==0x568282eb else 1;amount=progress if key==0x568282eb else(truck_amount if key==family else 0)
    if key==0x1cbf8231:amount=progress%2
    rows.append(dict(resource=key,amount=amount,capacity=cap))
   flags=(1<<13)|(1<<30);bins(UNIT+0x210,rows);w(UNIT+0x200,flags);w(UNIT+0x358,0 if has_bound else -1);w(UNIT+0x2ac,0);w(TXNS,0);w(TXNS+0x18,77);w(TXNS+4,0x34f64dcd);bins(TXNS+0x1c,prototype['bins']);w(STATE+0x14,-1)
   eligible=run(0x6201e0,[0,RULE,STATE,CORE]);applied=rd(STATE)
   if eligible:run(0x61e6f0,[7,0,RULE,STATE,CORE])
   cases.append(dict(rule=id,initialLocal=rows,initialFlags=flags,hasBound=has_bound,bound=dict(id=0,entry=family,bins=prototype['bins']),keyReplacement=replacement,eligible=eligible,applied=applied,expectedLocal=readbins(UNIT+0x210),expectedFlags=rd(UNIT+0x200),boundAfter=si(UNIT+0x358),selector=rd(UNIT+0x2ac),created=state['created'],transactions=[dict(id=id,sourceRuleIndex=si(TXNS+id*200+0x18),handler=rd(TXNS+id*200+4),bins=readbins(TXNS+id*200+0x1c))for id in[0,*state['created']]],queue=[list(struct.unpack('<6I',u.mem_read(at,24)))for at in range(QUEUE,rd(CORE+0x1880),24)]))
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(dict(format=1,sourceCodeSha256=sha,compiledLibrarySha256=hashlib.sha256(compiled).hexdigest(),routines=['006201e0','0061e6f0','006071f0','005db460','005db530','005db360','006234b0'],scope='Complete original twelve construction eligibility/action branches including actual dynamic-bin substitution, local/agent writes, flags, bound/startup queues and native transaction allocation. Original typed resource-key binding and declared-prototype record storage are explicit owners. Source creation timing, core forwarding/Signal/Vehicle handlers and UI/sound observers are separate.',cases=cases),separators=(',',':'))+'\n');print('Captured',len(cases),'original construction action comparisons')
