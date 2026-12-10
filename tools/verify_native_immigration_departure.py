"""Execute unchanged native non-forceNew immigration eligibility/action bodies."""
import argparse,hashlib,json,struct
from collections import deque
from pathlib import Path
from dbpf import Package
from erz import Erz
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();repo=Path(__file__).resolve().parents[1]
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported native capture')
data=a.rdata.read_bytes()
if hashlib.sha256(data).hexdigest()!='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb':raise ValueError('Unsupported native read-only capture')
package=Package(max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda q:int(q.stem.rsplit('_',1)[1])));compiled=package.get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(compiled)
if hashlib.sha256(compiled).hexdigest()!='a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381':raise ValueError('Unsupported native rule library')
definitions=json.loads((repo/'assets/rules/regional-population.json').read_text());transports={0x31ed442d,0x31ed442e,0x31ed442f,0x23f3e9e6,0x23f3e9e5,0x23f3e9e4,0x35f1c7a7,0x35f1c7a4,0x35f1c7a5};rules=[engine.unit_rule(int(key,16))for key,r in definitions['rules'].items()if r['raw'][1]==0x02800000 and r['transportId']in transports];assert len(rules)==18
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x1000000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;CORE=P;UNIT=P+0x4000;RULE=P+0x5000;STATE=P+0x6000;REG=P+0x7000;LIB=P+0x8000;CVT=P+0x9000;RVT=P+0xa000;PROTO=P+0xb000;HANDLER=P+0xc000;HVT=P+0xd000;HANDLERS=P+0xe000;POOL=P+0x100000;TXNS=P+0x300000;STAMPS=P+0x310000;QUEUE=P+0x320000;FREE=P+0x330000;STORAGE=P+0x400000;S=0x10008000;STOP=0x40000000;GETLIB=STOP+0x40;GETREG=STOP+0x60;RESOURCE=STOP+0x80;TINDEX=STOP+0xa0;TRANSPORT=STOP+0xc0;HINDEX=STOP+0xe0;ADMIT=STOP+0x100;ALLOCATED=STOP+0x120
state={};cursor=STORAGE
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def allocate(size):
 global cursor
 at=cursor;cursor+=(size+15)&~15;return at
def bins(at,rows):
 buf=allocate(len(rows)*12);table=allocate(128);u.mem_write(table,b'\xff'*128)
 for n,row in enumerate(rows):
  index=state['indices'][row['resource']];u.mem_write(buf+n*12,struct.pack('<hHii',index,0xffff,row['amount'],row['capacity']));u.mem_write(table+index*2,struct.pack('<H',n))
 w(at,buf);w(at+4,buf+len(rows)*12);w(at+8,buf+len(rows)*12);w(at+0x80,table);w(at+0x84,table+128)
def readbins(at):return[dict(resource=state['resources'][struct.unpack('<h',u.mem_read(n,2))[0]],amount=si(n+4),capacity=si(n+8))for n in range(rd(at),rd(at+4),12)]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);pop=0;value=0
 if at==GETLIB:value=LIB;pop=1
 elif at==GETREG:value=REG
 elif at==RESOURCE:value=state['indices'][rd(sp+4)];pop=1
 elif at in[TINDEX,HINDEX]:pop=1
 elif at==TRANSPORT:value=PROTO;pop=1
 elif at==ADMIT:value=int(state['pathAllowed']);pop=3
 elif at==0x5eb130:
  assert rd(sp+4)==7 and rd(sp+12)==RULE
  w(sp-4,ALLOCATED);uc.reg_write(UC_X86_REG_ESP,sp-4);uc.reg_write(UC_X86_REG_ECX,CORE+0x164c);uc.reg_write(UC_X86_REG_EIP,0x6234b0);return
 elif at==ALLOCATED:
  value=uc.reg_read(UC_X86_REG_EAX);state['created'].append(value);pop=3;tx=TXNS+value*200;w(tx,0);w(tx+8,7);w(tx+0xc,19);w(tx+0x10,7);w(tx+0x14,19);w(tx+0x18,-1);bins(tx+0x1c,state['prototype']['bins'])
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETLIB,GETREG,RESOURCE,TINDEX,TRANSPORT,HINDEX,ADMIT,0x5eb130,ALLOCATED]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
recent=deque(maxlen=30);u.hook_add(UC_HOOK_CODE,lambda uc,at,size,opaque:recent.append(hex(at)))
def run(at,args):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,UNIT)
 try:u.emu_start(at,STOP,count=1000000)
 except Exception as error:raise RuntimeError((state['rule']['id'],hex(u.reg_read(UC_X86_REG_EIP)),list(recent)))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native immigration action did not return')
 return bool(u.reg_read(UC_X86_REG_EAX)&255)
cases=[]
for rule in rules:
 prototype=definitions['transports'][f"{rule['transportId']:08x}"]
 for amount in[0,1,2]:
  for global_amount in[0,1,30]:
   for path_allowed in[False,True]:
    for has_bound in[False,True]:
     cursor=STORAGE;u.mem_write(P,bytes(0x1000000));u.mem_write(POOL,engine.pool);w(0,-1);resources=sorted({op['resource']for rows in rule['scopes'].values()for op in rows}|{row['resource']for row in prototype['bins']});state=dict(resources=resources,indices={key:i for i,key in enumerate(resources)},created=[],prototype=prototype,pathAllowed=path_allowed,rule=rule)
     w(CORE,CVT);w(CORE+0x10,REG);w(CORE+0x166c,TXNS);w(CORE+0x164c,FREE);w(CORE+0x1650,FREE);w(CORE+0x1654,FREE+4096);w(CORE+0x165c,STAMPS);w(CORE+0x1660,STAMPS+(4 if has_bound else 0));w(CORE+0x1664,STAMPS+4096);w(STAMPS,2);w(CORE+0x187c,QUEUE);w(CORE+0x1880,QUEUE);w(CORE+0x1884,QUEUE+65536);w(CVT+0x34,GETREG);w(CVT+0x1e8,0x5db4f0)
     w(REG,RVT);w(RVT+0x40,GETLIB);w(RVT+0x58,RESOURCE);w(RVT+0xcc,TINDEX);w(RVT+0xc8,TRANSPORT);w(LIB,POOL);w(CVT+0xf8,HINDEX);w(CORE+0x264,HANDLERS);w(HANDLERS,HANDLER);w(HANDLER,HVT);w(HVT+0x24,ADMIT);bins(PROTO+0xc,prototype['bins'])
     u.mem_write(RULE,struct.pack('<33I',*rule['raw'][:33]));w(RULE+0x94,rule['transportId']);w(RULE+0x98,rule['handlerId']);local=[dict(resource=0xa7f15ae3,amount=amount,capacity=1)];global_bins=[dict(resource=0x9c124fc1,amount=global_amount,capacity=30)];bins(UNIT+0x210,local);bins(CORE+0x478,global_bins);w(UNIT+0x358,0 if has_bound else -1);w(STATE+0x14,-1)
     if has_bound:w(TXNS,0);w(TXNS+0x18,77);w(TXNS+4,0x54abdf8c);bins(TXNS+0x1c,prototype['bins'])
     eligible=run(0x6201e0,[0,RULE,STATE,CORE]);applied=rd(STATE)
     if eligible:run(0x61e6f0,[7,0,RULE,STATE,CORE])
     cases.append(dict(rule=rule['id'],initialLocal=local,initialGlobal=global_bins,pathAllowed=path_allowed,hasBound=has_bound,eligible=eligible,applied=applied,expectedLocal=readbins(UNIT+0x210),expectedGlobal=readbins(CORE+0x478),boundAfter=si(UNIT+0x358),created=state['created'],transactions=[dict(id=n,sourceRuleIndex=si(TXNS+n*200+0x18),handler=rd(TXNS+n*200+4),bins=readbins(TXNS+n*200+0x1c))for n in state['created']],queue=[list(struct.unpack('<6I',u.mem_read(n,24)))for n in range(QUEUE,rd(CORE+0x1880),24)]))
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(dict(format=1,sourceCodeSha256=sha,compiledLibrarySha256=hashlib.sha256(compiled).hexdigest(),routines=['006201e0','0061e6f0','006071f0','005db460','005db4f0','005db360','006234b0'],scope='Complete18 attached BB973EE1 non-forceNew immigration action/eligibility programs. Original resource arithmetic, completion/startup queues, bound-record writes and transaction generation allocation execute unchanged. Registry/resource resolution, declared-prototype storage, reachability result and zero delta observers remain explicit owners. No population source initialization, scheduler, route, actor or arrival is simulated.',cases=cases),separators=(',',':'))+'\n');print('Captured',len(cases),'complete native immigration actions')
