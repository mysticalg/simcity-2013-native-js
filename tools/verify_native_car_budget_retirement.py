"""Execute full7275a0/729160 with bounded JS-map-equivalent cache allocation."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-budget-retirement.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;ACTOR=P+0x1000;OWNER=P+0x2000;COMMON=P+0x3000;CTX=P+0x4000;GRAPH=P+0x5000;SLOTS=P+0x6000;VECTORS=P+0x7000;COSTS=P+0x8000;REGS=P+0xa000;CORE=P+0xd000;CVT=P+0xd800;TARGETS=P+0xe000;BUCKETS=P+0xf000;SENT=P+0xf800;NODES=P+0x10000;COUNTERS=P+0x11000;RES=P+0x12000;CACHEBUCKETS=P+0x13000;CACHESENT=P+0x13800;CACHENODE=P+0x14000;CACHEWORDS=P+0x15000;S=0x10008000;STOP=0x40000000;CONTEXT=STOP+0x10;TARGET=STOP+0x20
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];MAX=f(3.4028234663852886e38);row={};calls=[];cache_exists=False
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 global cache_exists
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);this=uc.reg_read(UC_X86_REG_ECX);value=0;pop=0
 if at==0x728e30:assert si(arg(0))==7;calls.append(['actor',7]);value=ACTOR;pop=1
 elif at==CONTEXT:calls.append(['context',si(sp+4),bool(arg(1))]);value=CTX;pop=2
 elif at==TARGET:key=arg(0);calls.append(['target',key]);value=TARGETS+(key-100)*32;pop=1
 elif at==0x76fcd0:
  if this==H+0x138:w(arg(0),CACHENODE if cache_exists else CACHESENT);w(arg(0)+4,CACHEBUCKETS);value=arg(0);pop=2
  else:assert this==H+0x64;calls.append(['counter',rd(arg(1))]);return
 elif at==0x83e450:
  assert this==H+0x138;cache_exists=True;w(arg(0),CACHENODE);w(arg(0)+4,CACHEBUCKETS);w(CACHENODE,rd(arg(1)));w(CACHENODE+4,CACHEWORDS);w(CACHENODE+8,CACHEWORDS);w(CACHENODE+12,CACHEWORDS+64);value=arg(0);pop=3
 elif at==0x722130:assert arg(0)==ACTOR and arg(1)==COMMON+7*0x5c and arg(2)==7;calls.append(['arrival',7]);value=int(row['allowed']);pop=3
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x728e30,CONTEXT,TARGET,0x76fcd0,0x83e450,0x722130]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(r):
 global row,calls,cache_exists
 row=r;calls=[];cache_exists=r['cached']is not None;u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0xf4,CONTEXT);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(COMMON+7*0x5c+0x30,5);w(H+0xa4,GRAPH);w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+len(r['pathSlots'])*4);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x1f8,TARGET);w(H+0x68,BUCKETS);w(H+0x6c,7);w(BUCKETS+28,SENT);w(H+0x13c,CACHEBUCKETS);w(H+0x140,7);w(CACHEBUCKETS+28,CACHESENT);w(0xe7ad80,r['seed']);u.mem_write(ACTOR+0x5c,bytes([r['flag5c']]));w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+12*len(r['reservations']));w(ACTOR+0xd4,RES+1024)
 for i,res in enumerate(r['reservations']):u.mem_write(RES+i*12,struct.pack('<Iii',res['key'],res['encodedPath'],res['amount']))
 if cache_exists:
  w(CACHENODE,5);w(CACHENODE+4,CACHEWORDS);w(CACHENODE+8,CACHEWORDS+4*len(r['cached']));w(CACHENODE+12,CACHEWORDS+64)
  for i,value in enumerate(r['cached']):w(CACHEWORDS+i*4,value)
 for i,slot in enumerate(r['pathSlots']):w(SLOTS+i*4,slot)
 for side in[0,1]:
  vector=VECTORS+side*512;cost=COSTS+side*512;w(CTX+0xac+side*16,vector);w(CTX+0xb0+side*16,vector+20*len(r['directional'][side]));w(CTX+0xcc+side*16,cost)
  for path,source in enumerate(r['directional'][side]):
   at=vector+path*20;records=REGS+(side*4+path)*256;w(at,source['count']);w(at+4,records);w(at+8,records+8*len(source['records']));fw(cost+path*16+8,r['costs'][side][path])
   for i,candidate in enumerate(source['records']):fw(records+i*8,candidate['parameter']);w(records+i*8+4,candidate['key'])
 for key,target in r['targets'].items():key=int(key);at=TARGETS+(key-100)*32;w(at+4,target['unitIndex']);w(at+12,target['capacity'])
 for key,counter in r['counters'].items():
  key=int(key);i=key-100;node=NODES+i*32;value=COUNTERS+i*32;bucket=BUCKETS+(key%7)*4;w(node,key);w(node+4,value);w(node+8,value if counter['empty']else value+12);w(node+20,rd(bucket));w(bucket,node);w(value+4,counter['amount'])
def run(at,args):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(at,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Native budget did not finish',hex(at),row,calls))
rng=random.Random(0x729160);paths=[];retire=[]
for i in range(384):
 slots=[rng.choice([0,0,0,1])for _ in range(4)];directional=[[dict(count=rng.choice([0,0,1,2]),records=[dict(parameter=f(.5),key=100+j)for j in rng.sample(range(4),rng.randrange(5))])for _ in range(4)]for _ in range(2)];r=dict(pathSlots=slots,directional=directional,costs=[[rng.choice([MAX,0,5,50])for _ in range(4)]for _ in range(2)],cached=None if i%3 else rng.sample(range(8),i%3+1),seed=rng.randrange(0x100000000),flag5c=i%3,allowed=bool(i%2),reservations=[dict(key=100,encodedPath=0,amount=1)]if i%7==0 else[],targets={str(100+j):dict(unitIndex=rng.choice([-1,11,12]),capacity=rng.choice([-1,0,1,2]))for j in range(4)},counters={str(100+j):dict(amount=rng.choice([0,1,2]),empty=bool(i%5==0))for j in range(4)if rng.randrange(4)})
 setup(r);run(0x7275a0,[5,CTX]);v=u.reg_read(UC_X86_REG_EAX);result=[rd(rd(v)+j*4)for j in range((rd(v+4)-rd(v))//4)];paths.append(dict(input=r,expected=result))
 setup(r);run(0x729160,[7]);n=(rd(ACTOR+0xd0)-rd(ACTOR+0xcc))//12;retire.append(dict(input=r,expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),randomWord=rd(0xe7ad80),reservations=[dict(zip(['key','encodedPath','amount'],struct.unpack('<Iii',u.mem_read(RES+j*12,12))))for j in range(n)],counters={key:si(COUNTERS+(int(key)-100)*32+4)for key in r['counters']},calls=[*calls])))
result=dict(format=1,routines=['007275a0','00729160'],sourceCodeSha256=CODE,sourceReadOnlySha256=DATA,scope='Whole original cache construction and capacity-budget reservation/delivery attempt. Original target hash lookup, RNG, array scans and reservation append run unchanged. JS-map-equivalent cache lookup/bounded insertion, actor/context/target interfaces and final original-arrival consumer are explicit boundaries; no invented worker or destination is used.',pathCases=paths,retirementCases=retire)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(paths),'whole budget path owners and',len(retire),'whole native retirement attempts')
