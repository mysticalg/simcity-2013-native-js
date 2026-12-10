"""Execute the complete original obstruction body on ordinary roads and entry curves."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-road-obstruction.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
data_sha=hashlib.sha256(data).hexdigest()
if hashlib.sha256(code).hexdigest()!=code_sha or data_sha not in {'b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb','98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;OWNER=P+0x1000;COMMON=P+0x2000;C=COMMON+7*0x5c;ACTOR=P+0x4000;LIB=P+0x6000;TABLES=P+0x7000;GRAPH=P+0x9000;CTX=P+0xa000;REC=P+0xb000;OUT=P+0xc000;PRI=P+0x14000;QUEUES=P+0x15000;OTHERS=P+0x18000;BOUNDS=P+0x1e000;S=0x10008000;STOP=0x40000000;GETCTX=STOP+0x10;STORE=STOP+0x300
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT));f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];MAX=f(3.4028234663852886e38);row={};calls=[];selected=0
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def af(i):return ACTOR if i==7 else OTHERS+i*512
def hook(uc,at,size,opaque):
 global selected
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);pop=0
 if at==0x728e30:i=si(arg(0));assert str(i)in row['others'];calls.append(['actor',i]);value=af(i);pop=1
 elif at==0x722cf0:
  first,side,second,nextside=arg(0),arg(1),arg(2),arg(3);calls.append(['build',first,side,second,nextside,arg(6)]);length=30*(1+first+second);controls=[[0,0,0],[length/3,0,0],[length*2/3,0,0],[length,0,0]];u.mem_write(ACTOR+4,struct.pack('<12f',*[point[axis]for axis in range(3)for point in controls]));value=0;pop=7
 elif at==GETCTX:assert arg(0)==5 and arg(1)==1;calls.append(['context',5,True]);value=CTX;pop=2
 elif at==0x6cb190:calls.append(['special',si(sp+4)]);value=0;pop=1
 else:
  assert at==0x89c110 and arg(0)==GRAPH and arg(1)==CTX;request=dict(path=si(sp+16),direction=arg(4),controlBit=u.mem_read(arg(2),1)[0],flag3=arg(5),continuationByte=arg(6),flag2=arg(7));calls.append(['select',request]);choice=row['selections'][selected];selected+=1;value=choice['encoded'];u.mem_write(arg(2),bytes([choice['controlBit']]))
  if choice['actorControl']is not None:u.mem_write(ACTOR+0x1d4,bytes([choice['actorControl']]))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x728e30,GETCTX,0x6cb190,0x89c110,0x722cf0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x730fb0722);cases=[];SEC=P+0x22000;SECONDARY=P+0x24000
for i in range(384):
 direction=i&1;mode=i%3;lane=(i//3)%3;length=60
 curve=[[0,0,0],[20,0,0],[40,0,0],[60,0,0]]
 actor=dict(flags=([0,0x20000,0x400][mode])|rng.choice([0,1,4,5]),field164=f(rng.choice([2,15,40,100,200,450])),stopDistance174=f(rng.choice([0,5,20])),field16c=f(rng.choice([1,4,8])),field178=f(rng.choice([0,.2,.7,.95])),field17c=f(rng.choice([0,.25,.5,.9,1])),curve=curve,curveSamples=[f(length*(j+1)/10)for j in range(10)],controlByte=rng.randrange(256),laneBytes=[lane,lane,lane],rows=[[(j%3)*2|direction,3,0]if j<7 else[-1,3,0]for j in range(12)])
 paths=[dict(samples=[f((path+1)*40*(j+1)/10)for j in range(10)],queues=[[],[]])for path in range(3)]
 intervals=[dict(minimum=[f(.1)]*4,maximum=[f(.8)]*4,oppositeMinimum=[f(.12)]*4,oppositeMaximum=[f(.85)]*4)for _ in paths]
 secondary=[dict(queues=[[],[]])for _ in paths];others={};parameter=f(rng.choice([0,.1,.25,.7,1]))
 paths[0]['queues'][direction].append([bits(parameter),bits(parameter),bits(.5),bits(.5),7])
 for identity in range(8,11):
  olane=rng.randrange(3);other=dict(flags=0x400,currentSpeed=f(12),field170=f(rng.choice([-4,-1,1,4])),field178=f(rng.choice([0,.1,.35,.75,.95])),curveSamples=[f(60*(j+1)/10)for j in range(10)],laneBytes=[olane,olane,olane],rows=[[0,3,0],[(identity%3)*2|direction,3,0]]+[[0,3,0]for _ in range(10)])
  others[str(identity)]=other;path=rng.randrange(3);side=rng.randrange(2);t=f(rng.choice([0,.1,.25,.5,.8,1]));rowbits=[bits(t),bits(t),bits(olane+.5),bits(olane+.5),identity]
  (secondary if (i+identity)%2 else paths)[path]['queues'][side].append(rowbits)
 selections=[];source=dict(actor=actor,others=others,paths=paths,intervals=intervals,secondary=secondary,direction=direction,lane=lane,parameter=parameter,distance2a4=f(rng.choice([0,3,8])),selections=selections)
 row=source;calls=[];selected=0;u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0xf4,GETCTX);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(C+0x30,5);w(H+0xdc,LIB);w(H+0xa4,GRAPH);w(H+0x110,PRI);w(H+0x114,PRI+3*56);w(H+0x21c,BOUNDS);w(H+0x22c,SEC);w(H+0x230,SEC+3*64);fw(H+0x2a4,source['distance2a4']);w(LIB+0xa0,TABLES);w(LIB+0x158,3)
 def store_actor(at,value):
  w(at+0x40,value['flags']);fw(at+0x170,value['field170']if'field170'in value else 0);fw(at+0x178,value['field178']);u.mem_write(at+0x1d0,bytes(value['laneBytes']));u.mem_write(at+0x134,struct.pack('<10f',*value['curveSamples']))
  for j,entryrow in enumerate(value['rows']):u.mem_write(at+0x9c+j*4,struct.pack('<hBB',*entryrow))
 store_actor(ACTOR,actor);u.mem_write(ACTOR+0x1d4,bytes([actor['controlByte']]));u.mem_write(ACTOR+4,struct.pack('<12f',*[point[axis]for axis in range(3)for point in curve]))
 for offset,key in[(0x164,'field164'),(0x174,'stopDistance174'),(0x16c,'field16c'),(0x178,'field178'),(0x17c,'field17c')]:fw(ACTOR+offset,actor[key])
 for path,pdata in enumerate(paths):
  u.mem_write(TABLES+path*80,struct.pack('<10f',*pdata['samples']));u.mem_write(BOUNDS+path*76,struct.pack('<16f',*[n for field in ['minimum','maximum','oppositeMinimum','oppositeMaximum']for n in intervals[path][field]]))
  for owner,base,stride,offset in[(paths,PRI,56,24),(secondary,SEC,64,0)]:
   for side in[0,1]:
    at=(QUEUES if owner is paths else SECONDARY)+(path*2+side)*1024;vector=base+path*stride+offset+side*16;values=owner[path]['queues'][side];w(vector,at);w(vector+4,at+20*len(values));w(vector+8,at+512)
    for j,record in enumerate(values):u.mem_write(at+j*20,struct.pack('<5I',*record))
 for key,other in others.items():store_actor(af(int(key)),other)
 fw(REC,parameter);fw(REC+8,.5);w(REC+16,7);w(OUT+8,99)
 for j,value in enumerate([STORE,REC,ACTOR,source['lane'],0,direction,OUT+8]):w(S+j*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x730fb0,STORE+6,count=300000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),i,source,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STORE+6:raise ValueError(('Original junction obstruction did not finish',i,calls))
 outputcurve=[[rf(ACTOR+4+axis*16+point*4)for axis in range(3)]for point in range(4)]
 cases.append(dict(input=source,expected=dict(distance=rf(OUT),blocker=si(OUT+8),curve=outputcurve,curveSamples=[rf(ACTOR+0x134+j*4)for j in range(10)],controlByte=u.mem_read(ACTOR+0x1d4,1)[0],calls=[*calls])))
result=dict(format=1,routines=['00730fb0','0072ba90','0072b890','00720a60','0071e1e0','006c6810','006c6860','006c68e0','006c4f50','006c5060'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original ordinary/entry/temporary-junction obstruction including actual secondary queues, sampled curve travel, lane/cached-path lookup and original curve retention/restoration.722CF0 curve output is an explicit deterministic geometry boundary; its producer has a separate whole-source verifier. Actor hash and special membership are registered interfaces; private/special successors are excluded.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original junction obstruction executions')
