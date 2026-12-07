"""Execute complete005e5d20 with original inventory carry/generation/journal bodies."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-core-transaction-forward.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=rsha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;CORE=P;CVT=P+0x2000;REG=P+0x2400;RVT=P+0x2800;TXS=P+0x3000;TX=TXS+7*200;RULE=P+0x4000;PROTO=P+0x4400;OBS=P+0x5000;OBJS=P+0x5100;OVT=P+0x5200;HANDLERS=P+0x6000;HOBJS=P+0x6100;HVT=P+0x6200;UNITS=P+0x7000;STAMPS=P+0xa000;STREAM=P+0xb000;SVT=P+0xb100;S=0x10008000;STOP=0x40000000
RULELOOKUP=STOP+0x10;SELECT=STOP+0x20;HANDLERLOOKUP=STOP+0x30;UNITREF=STOP+0x40;PROTOTYPE=STOP+0x50;RULEWORD=STOP+0x60;OLD=STOP+0x70;OBSERVER=STOP+0x80;START=STOP+0x90;WRITE=STOP+0xa0;MOVE=STOP+0xb0
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def b(at,n):u.mem_write(at,bytes([n]))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda n:rd(sp+4+n*4);this=uc.reg_read(UC_X86_REG_ECX);pop=0;value=0
 if at==RULELOOKUP:assert arg(0)==31;value=RULE;pop=1
 elif at==SELECT:assert arg(0)==0xabc;calls.append(['select',arg(0),rd(arg(1))]);value=row['selected'];pop=2
 elif at==0x5dac10:assert arg(0)==0xabc;calls.append(['defaultHandler',arg(0)]);value=0x222 if row['handlerMode']=='default' else 0;pop=1
 elif at==HANDLERLOOKUP:assert arg(0) in[0x111,0x222];calls.append(['resolve',arg(0)]);value=row['resolved'];pop=1
 elif at==UNITREF:assert si(sp+8)==row['target'];w(arg(0),row['target']);w(arg(0)+4,0xffffffff if row['target']<0 else 19);value=arg(0);pop=2
 elif at==PROTOTYPE:assert arg(0)==row['selected'];value=PROTO;pop=1
 elif at==RULEWORD:assert arg(0)==0x1234abcd;value=0xdeadbeef;pop=1
 elif at==OLD:assert arg(0)==7;calls.append(['old',0,7,u.mem_read(CORE+0x406,1)[0]]);pop=1
 elif at==OBSERVER:
  assert arg(0)==TX and arg(1)==7;index=(this-OBJS)//4;calls.append(['observer',index,7,u.mem_read(CORE+0x406,1)[0]]);pop=2
  if index==0 and row['mutate']:
   w(CORE+0x1f8,OBS+12);w(OBS+8,OBJS+8);w(OBJS+8,OVT);w(TX+0xc4,0)
 elif at==START:assert arg(0)==7 and arg(1)==TX;calls.append(['start',(this-HOBJS)//4,7,u.mem_read(CORE+0x406,1)[0]]);pop=2
 elif at==WRITE:assert this==STREAM and arg(1)==4;writes.append(bytes(u.mem_read(arg(0),4)).hex());value=1;pop=2
 elif at==MOVE:uc.mem_write(arg(0),bytes(uc.mem_read(arg(1),arg(2))));value=arg(0)
 elif at==0x920ed0:assert arg(0)==1;value=2;pop=1
 elif at==0x5e5bc0:assert arg(0)==7;calls.append(['complete',7]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[RULELOOKUP,SELECT,0x5dac10,HANDLERLOOKUP,UNITREF,PROTOTYPE,RULEWORD,OLD,OBSERVER,START,WRITE,MOVE,0x920ed0,0x5e5bc0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(at,this,args):
 for i,n in enumerate([STOP,*args]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(at,STOP,count=1000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original routine did not return')
def bins(at,rows):
 run(0x5de680,at,[]);start=rd(at);lookup=rd(at+0x80);w(at+4,start+len(rows)*12)
 for i,(resource,amount,capacity)in enumerate(rows):u.mem_write(start+i*12,struct.pack('<hHii',resource,0xffff,amount,capacity));u.mem_write(lookup+resource*2,struct.pack('<H',i))
def readbins(at):return[[struct.unpack('<h',u.mem_read(n,2))[0],si(n+4),si(n+8)]for n in range(rd(at),rd(at+4),12)]
cases=[]
for i,(transports,selection,handler_mode,target,allowed)in enumerate(itertools.product([False,True],['none','same','changed'],['none','explicit','default'],[-1,3],[False,True])):
 row=dict(transports=transports,selection=selection,handlerMode=handler_mode,target=target,allowed=allowed,selected={'none':-1,'same':4,'changed':8}[selection],resolved=[-1,0,1][i%3],busy=[0,1,5][i%3],observers=2 if i%2 else 0,handlers=2 if i%5 else 0,mutate=i%4==1,tick=[0,0x12345678,0xffffffff][i%3],lastTick=[0,3,0xffffffff][i%3],generation=[0,18,0xfffffffc][i%3],prototype=[[0,2,6],[1,3,8]]if i%4 else [],previous=[[0,9 if i%3 else 0,20],[1,0 if i%2 else 5,20]])
 calls=[];writes=[];u.mem_write(P,bytes(0x20000));w(0xcee3a0,MOVE);w(CORE,CVT);w(CORE+0x10,REG);w(REG,RVT);w(RVT+0xd0,RULELOOKUP);w(RVT+0x108,SELECT);w(RVT+0xc8,PROTOTYPE);w(RVT+0xe0,RULEWORD);w(CVT+0xf8,HANDLERLOOKUP);w(CVT+0x84,UNITREF)
 w(CORE+0x166c,TXS);w(TX,4);w(TX+4,0x111);w(TX+8,2);w(TX+12,17);w(TX+16,2);w(TX+20,17);w(TX+24,9);w(TX+0xc4,0);w(TX+0xc0,99)
 for j,n in enumerate([1.25,2.5,3.75]):u.mem_write(TX+0xb4+j*4,struct.pack('<f',n))
 bins(TX+0x1c,row['previous']);bins(PROTO+0xc,row['prototype']);w(PROTO+8,0xabc)
 w(RULE,0x1234abcd);w(RULE+0x84,P+0xc000);w(RULE+0x88,P+0xc000+(12 if transports else 0));w(RULE+0x94,0 if selection=='none' else 0xabc);w(RULE+0x98,0x222 if handler_mode=='explicit' else 0)
 w(CORE+0x1f4,OBS);w(CORE+0x1f8,OBS+row['observers']*4);w(OVT+0x8c,OBSERVER)
 for j in range(3):w(OBS+j*4,OBJS+j*4);w(OBJS+j*4,OVT)
 w(CORE+0x264,HANDLERS);w(CORE+0x268,HANDLERS+row['handlers']*4);w(HVT+0x2c,OLD);w(HVT+0x28,START)
 for j in range(2):w(HANDLERS+j*4,HOBJS+j*4);w(HOBJS+j*4,HVT)
 w(CORE+0x554,UNITS)
 for j,n in enumerate([4.5,-5.25,6.75]):u.mem_write(UNITS+3*0x380+0x28+j*4,struct.pack('<f',n))
 w(CORE+0x165c,STAMPS);w(STAMPS+28,row['generation']);w(CORE+0x17a0,row['tick']);w(CORE+0x1904,row['lastTick']);w(CORE+0x18f8,STREAM);w(STREAM,SVT);w(SVT+0x38,WRITE);b(CORE+0x406,row['busy']);b(CORE+0x3f8,int(allowed))
 try:run(0x5e5d20,CORE,[7,target,31])
 except Exception as e:raise RuntimeError((row,hex(u.reg_read(UC_X86_REG_EIP))))from e
 expected=dict(entryIndex=si(TX),handler=rd(TX+4),sourceUnit=si(TX+8),sourceStamp=rd(TX+12),reference10=[si(TX+16),rd(TX+20)],sourceRuleIndex=si(TX+24),position=[rf(TX+0xb4+j*4)for j in range(3)],createdTick=rd(TX+0xc0),handlerIndex=si(TX+0xc4),bins=readbins(TX+0x1c),binIndex=list(struct.unpack('<HH',u.mem_read(rd(TX+0x9c),4))),binLimits=[rf(TX+0x90),rf(TX+0x94)],binChanges=rd(TX+0x98))
 cases.append(dict(input=row,expected=dict(payload=expected,calls=calls,writes=writes,generation=rd(STAMPS+28),busy=u.mem_read(CORE+0x406,1)[0],lastTick=rd(CORE+0x1904))))
result=dict(format=1,routine='005e5d20',codeSha256=sha,readOnlySha256=rsha,scope='Whole forward plus actual prototype bin assignment/swap/carry, occupied-generation invalidation and journal. Typed registry, unit-reference/position and handler/observer consumers are explicit; unknown-handler completion body is separately verified and represented here by its call.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original core forwards')
