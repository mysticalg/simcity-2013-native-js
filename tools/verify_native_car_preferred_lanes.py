"""Execute whole734b80 queues with actual map/lane-distance and explicit planning interfaces."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-preferred-lanes.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported captured source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;QV=P+0x1000;RECS=P+0x2000;ACTORS=P+0x4000;BOUNDS=P+0xa000;PROFILES=P+0xb000;STYLES=P+0xc000;LIB=P+0xd000;SAMPLES=P+0xe000;BUCKETS=P+0xf000;SENT=P+0xf800;NODES=P+0x10000;COUNTERS=P+0x11000;RES=P+0x12000;FLOAT=P+0x14000;S=0x10008000;STOP=0x40000000;FP=STOP+0x100
for pop in[6,8]:u.mem_write(FP+pop*16,b'\xd9\x05'+struct.pack('<I',FLOAT)+b'\xc2'+struct.pack('<H',pop*4))
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];MAX=f(3.4028234663852886e38);row={};calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def actor(i):return ACTORS+i*0x400
def aid(at):assert(at-ACTORS)%0x400==0;return(at-ACTORS)//0x400
def scratch(at):return[dict(actor=None if rd(at+i*16)==0 else aid(rd(at+i*16)),id=si(at+i*16+4),parameter=rf(at+i*16+8),limit=rf(at+i*16+12))for i in range(4)]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0;floating=None
 if at==0x728e30:i=si(arg(0));calls.append(['actor',i]);value=actor(i);pop=1
 elif at==0x76fcd0:
  if uc.reg_read(UC_X86_REG_ECX)==H+0x64:calls.append(['counter',rd(arg(1))])
  return
 elif at==0x7227d0:i=aid(arg(0));h=row['helpers'][str(i)];calls.append(['preferred',i]);u.mem_write(actor(i)+0x1d3,bytes([h['desired']]));value=int(h['hasDesired']);pop=1
 elif at==0x731dc0:i=aid(arg(1));calls.append(['try',i,si(sp+12),arg(3),arg(4),scratch(arg(5))]);value=int(row['helpers'][str(i)]['tryAllowed']);pop=6
 elif at in[0x720ff0,0x721050]:
  i=aid(arg(0));left=at==0x720ff0;calls.append(['left'if left else'right',i,arg(2)]);ln=u.mem_read(actor(i)+0x1d2,1)[0];u.mem_write(actor(i)+0x1d0,bytes([ln,ln,min(3,max(0,ln+(-1 if left else 1)))]));w(actor(i)+0x40,rd(actor(i)+0x40)|(0x1000 if left else 0x2000));pop=3
 elif at in[0x730fb0,0x71f170]:
  i=aid(arg(1));h=row['helpers'][str(i)];pop=6 if at==0x730fb0 else 8
  if at==0x730fb0:calls.append(['road',i,si(sp+12),arg(3),arg(4)])
  else:calls.append(['following',i,arg(3),rf(sp+20),arg(5),arg(6)])
  w(arg(pop-1),h['obstructionActor']);floating=h['obstruction']
 elif at==0x72e6d0:i=arg(0);calls.append(['cross',i,arg(1),arg(2),arg(3),rf(sp+20),rf(arg(5)),bool(arg(6))]);fw(arg(5),17);value=row['helpers'][str(i)]['rear'];pop=7
 else:raise ValueError(hex(at))
 if floating is not None:fw(FLOAT,floating);uc.reg_write(UC_X86_REG_EIP,FP+pop*16);return
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x728e30,0x76fcd0,0x7227d0,0x731dc0,0x720ff0,0x721050,0x730fb0,0x71f170,0x72e6d0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(r):
 global row,calls
 row=r;calls=[];u.mem_write(P,bytes(0x40000));w(H+0x21c,BOUNDS);w(H+0x110,PROFILES);w(H+0xa8,STYLES);w(H+0xdc,LIB);w(LIB+0xa0,SAMPLES);w(LIB+0x158,1);u.mem_write(SAMPLES,struct.pack('<10f',*r['samples']));w(PROFILES+20,0);w(STYLES+4,r['laneCount']);fw(H+0x2a4,r['distance2a4']);w(QV,RECS);w(QV+4,RECS+len(r['records'])*20);w(H+0x68,BUCKETS);w(H+0x6c,7);w(BUCKETS+28,SENT)
 u.mem_write(BOUNDS,struct.pack('<8f',*r['bounds']['minimum'],*r['bounds']['maximum']));w(BOUNDS+72,r['pathFlags'])
 for i,record in enumerate(r['records']):u.mem_write(RECS+i*20,struct.pack('<4fi',record['previousParameter'],record['nextParameter'],record['previousLane'],record['nextLane'],record['agentId']))
 for key,a in r['actors'].items():
  i=int(key);w(actor(i)+0x40,a['flags']);u.mem_write(actor(i)+0x1d0,bytes([*a['laneBytes'],a['field1d3'],a['controlByte']]));fw(actor(i)+0x15c,a['currentSpeed']);w(actor(i)+0x1c0,a['field1c0']);u.mem_write(actor(i)+0x9c,struct.pack('<h',0));w(actor(i)+0xcc,RES+i*64);w(actor(i)+0xd0,RES+i*64+12*len(a['reservations']))
  for j,value in enumerate(a['reservations']):u.mem_write(RES+i*64+j*12,struct.pack('<Iii',value['key'],value['encodedPath'],value['amount']))
 for key,value in r['counters'].items():
  key=int(key);i=key-100;node=NODES+i*32;counter=COUNTERS+i*16;bucket=BUCKETS+(key%7)*4;w(node,key);w(node+4,counter);w(node+8,counter+12);w(node+20,rd(bucket));w(bucket,node);u.mem_write(counter+2,bytes([value['directionByte']]));w(counter+4,value['amount'])
 for i,value in enumerate([STOP,QV,0,r['direction'],r['laneCount']]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x734b80,STOP,count=300000)
 except Exception as e:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),r,calls))from e
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Native preferred-lane owner did not terminate',r,calls))
 result={}
 for key in r['actors']:
  i=int(key);n=(rd(actor(i)+0xd0)-rd(actor(i)+0xcc))//12;result[key]=dict(flags=rd(actor(i)+0x40),controlByte=u.mem_read(actor(i)+0x1d4,1)[0],laneBytes=list(u.mem_read(actor(i)+0x1d0,3)),field1d3=u.mem_read(actor(i)+0x1d3,1)[0],reservations=[dict(zip(['key','encodedPath','amount'],struct.unpack('<Iii',u.mem_read(rd(actor(i)+0xcc)+j*12,12))))for j in range(n)])
 return dict(actors=result,calls=[*calls])
rng=random.Random(0x734b80);cases=[]
for case in range(512):
 count=case%5;ln=rng.choice([1,2,3,4]);r=dict(records=[],actors={},helpers={},counters={},direction=case&1,laneCount=ln,distance2a4=f(rng.choice([0,3,10])),samples=[f((j+1)*10)for j in range(10)],bounds=dict(minimum=[0,0,0,0],maximum=[1,1,1,1]),pathFlags=rng.choice([0,8]))
 for i in [*range(count),9,10,11]:
  lane=rng.randrange(ln);has=i<count and bool(rng.randrange(2));r['actors'][str(i)]=dict(flags=rng.choice([0,16,0x100000,0x40000,0x20000,2,0x1000,0x40002,0x8000,0x10000]),controlByte=rng.randrange(256),laneBytes=[rng.randrange(ln),lane,lane],field1d3=rng.randrange(ln),currentSpeed=f(rng.choice([0,.1,1,10])),field1c0=rng.choice([-1,9,10,11]),reservations=[dict(key=100+i,encodedPath=0,amount=1)]if has else[])
  if has and rng.randrange(3):r['counters'][str(100+i)]=dict(directionByte=rng.randrange(2),amount=1)
  r['helpers'][str(i)]=dict(desired=rng.randrange(ln),hasDesired=bool(rng.randrange(2)),tryAllowed=bool(rng.randrange(2)),obstruction=f(rng.choice([MAX,0,1,2,5])),obstructionActor=rng.choice([9,10,11]),rear=rng.choice([-1,9,10,11]))
  if i<count:
   t=f(rng.choice([0,.1,.5,.8,1]));r['records'].append(dict(previousParameter=t,nextParameter=t,previousLane=f(lane+.5),nextLane=f(lane+.5),agentId=-1 if(case+i)%17==0 else i))
 cases.append(dict(input=r,expected=run(r)))
result=dict(format=1,routine='00734b80',leftWrapper='00734ab0',sourceCodeSha256=CODE,sourceReadOnlySha256=DATA,scope='Complete original preferred-lane queue owner including real native hash lookup, left-control wrapper, lane-distance arithmetic and exact scratch/provider order.7227d0 desired-lane calculation, lane-change/obstruction/action services are explicit boundaries with controlled outputs; no City worker spawning is asserted.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(cases),'whole original preferred-lane queues')
