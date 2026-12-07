"""Execute complete original path-limit, cache-query and speed-lookahead bodies together."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-queries.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported captured binary')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;OWNER=P+0x1000;COMMON=P+0x2000;C=COMMON+7*0x5c;ACTOR=P+0x4000;LIB=P+0x6000;TABLES=P+0x7000;RANGES=P+0x9000;LIMITS=P+0xd000;GRAPH=P+0xf000;CTX=P+0x10000;REC=P+0x11000;OUT=P+0x12000;S=0x10008000;STOP=0x40000000;GETCTX=STOP+0x10;row={};calls=[];selected=0
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
MAX=f(3.4028234663852886e38)
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def hook(uc,at,size,opaque):
 global selected
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);pop=0
 if at==GETCTX:assert arg(0)==5 and arg(1)==1;calls.append(['context',5,True]);value=CTX;pop=2
 else:
  assert at==0x89c110 and arg(0)==GRAPH and arg(1)==CTX
  request=dict(path=si(sp+16),direction=arg(4),controlBit=u.mem_read(arg(2),1)[0],flag3=arg(5),continuationByte=arg(6),flag2=arg(7));calls.append(['select',request]);choice=row['selections'][selected];selected+=1;value=choice['encoded'];u.mem_write(arg(2),bytes([choice['controlBit']]))
  if choice['actorControl']is not None:u.mem_write(ACTOR+0x1d4,bytes([choice['actorControl']]))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETCTX,0x89c110]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(source):
 global row,calls,selected
 row=source;calls=[];selected=0;u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0xf4,GETCTX);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0xdc,LIB);w(H+0xa4,GRAPH);fw(H+0x2a4,row['distance2a4']);w(C+0x30,5);fw(ACTOR+0x164,row['field164']);u.mem_write(ACTOR+0x1d4,bytes([row['controlByte']]));w(LIB+0xa0,TABLES);w(LIB+0x158,len(row['paths']));w(LIB+0xb0,LIMITS);w(LIB+0xb4,LIMITS+12*len(row['limits']));w(LIB+0xb8,LIMITS+4096);u.mem_write(LIB+0xc0,bytes([row['comparatorByte']]))
 for i,entry in enumerate(row['rows']):u.mem_write(ACTOR+0x9c+i*4,struct.pack('<hBB',*entry))
 for i,path in enumerate(row['paths']):
  at=TABLES+i*80;u.mem_write(at,struct.pack('<10f',*path['samples']));entries=RANGES+i*4096;w(at+40,entries);w(at+44,entries+24*len(path['ranges']));w(at+48,entries+2048)
  for j,r in enumerate(path['ranges']):w(entries+j*24,0xaaaaaaaa);w(entries+j*24+4,r['key']);fw(entries+j*24+8,r['start']);fw(entries+j*24+12,r['end']);w(entries+j*24+16,0xeeeeeeee);w(entries+j*24+20,0xffffffff)
 for i,limit in enumerate(row['limits']):w(LIMITS+i*12,limit['key']);fw(LIMITS+i*12+4,limit['value']);w(LIMITS+i*12+8,0xdeadbeef)
 fw(REC,row['parameter']);w(REC+16,7);fw(OUT,row['oldParameter']);fw(OUT+4,-7)
def run(at,args,this):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(at,STOP,count=300000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),at,row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original query did not finish',at,row,calls))
def state():return dict(controlByte=u.mem_read(ACTOR+0x1d4,1)[0],calls=[*calls])
rng=random.Random(0x71f530);path_cases=[];cache_cases=[];look_cases=[]
for i in range(384):
 keys=sorted(rng.choices([0,1,2,3,4,8,0x80000000,0xffffffff],k=i%9));limits=[dict(key=key,value=f(rng.choice([-1,0,2,12,20,MAX])))for key in keys];paths=[]
 for path in range(3):
  length=f(rng.choice([5,10,35,70,120]));ranges=[dict(key=rng.choice([0,1,2,3,4,8,0x80000000,0xffffffff]),start=f(rng.choice([0,.2,.4,.6,.8,1])),end=f(rng.choice([0,.2,.4,.6,.8,1])))for _ in range((i+path)%7)];paths.append(dict(samples=[f(length*(j+1)/10)for j in range(10)],ranges=ranges))
 source=dict(rows=[[rng.randrange(6),rng.randrange(10),rng.randrange(4)]for _ in range(12)],controlByte=rng.randrange(256),comparatorByte=rng.randrange(256),paths=paths,limits=limits,field164=f(rng.choice([0,2,50,150,3000])),distance2a4=f(rng.choice([0,3,10])),parameter=f(rng.choice([0,.1,.2,.7,1])),oldParameter=f(.123),path=i%3,direction=i&1,start=f(rng.choice([0,.2,.5,.8,1])),end=f(rng.choice([0,.2,.5,.8,1])),index=i%30,selections=[dict(encoded=rng.randrange(6),controlBit=rng.randrange(256),actorControl=rng.randrange(256)if j%3==0 else None)for j in range(32)])
 if i%11==0:source['rows'][5][0]=-1
 if i%7==0:source['selections'][0]['encoded']=-1
 setup(source);run(0x6cc690,[source['path'],source['direction'],bits(source['start']),bits(source['end']),OUT,OUT+4],LIB);path_cases.append(dict(input=source,expected=dict(parameter=rf(OUT),speed=rf(OUT+4))))
 setup(source);run(0x71e1e0,[ACTOR,7,source['index']],H);cache_cases.append(dict(input=source,expected=dict(encoded=(u.reg_read(UC_X86_REG_EAX)^0x80000000)-0x80000000,**state())))
 look_source=json.loads(json.dumps(source));look_source['selections'][0]['encoded']=rng.randrange(6);look_source['selections'][20]['encoded']=-1;setup(look_source);run(0x71f530,[REC,ACTOR,OUT,OUT+4],H);look_cases.append(dict(input=look_source,expected=dict(distance=rf(OUT),speed=rf(OUT+4),**state())))
destination_guards=[];STORE=STOP+0x300;u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT))
for i in range(256):
 flags=rng.choice([0,1,2,0x20000,0x400000,0x420000,0x20000|0x400]);speed=f(rng.choice([-1,0,.1,12]));flags=flags|0x20000 if not(flags&0x420000)and speed>0 else flags;front=f(rng.choice([1,4,8]));u.mem_write(P,bytes(0x40000));w(ACTOR+0x40,flags);fw(ACTOR+0x15c,speed);fw(ACTOR+0x16c,front)
 for j,value in enumerate([STORE,REC,ACTOR,C,0,0]):w(S+j*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x727e50,STORE+6,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STORE+6:raise ValueError('Original destination early return did not finish')
 destination_guards.append(dict(input=dict(flags=flags,currentSpeed=speed,field16c=front),expected=rf(OUT)))
result=dict(format=1,routines=['006cc690','0082cf80','0071e1e0','0071f530','006c6810','006c6860','006c4f50','006c5060'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original path-limit, cache query and lookahead bodies. Native unsigned lower_bound, interval traversal and lane-distance wrappers execute unchanged. Only context lookup and route selection beyond cache are interfaces with controlled selections/control-byte mutations. Path interval/limit tables are explicit inputs; their live producer and normal City scheduling are not asserted. Destination cases execute original727e50 early returns only: moving ordinary-road traversal is not implemented or asserted.',pathCases=path_cases,cacheCases=cache_cases,lookCases=look_cases,destinationGuards=destination_guards)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(path_cases),'native interval queries,',len(cache_cases),'cached-path queries,',len(look_cases),'composed lookahead queries and',len(destination_guards),'destination early returns')
