"""Compare complete original public-road planning with explicit lower-level owners."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-planning.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;OWNER=P+0x1000;QV=P+0x2800;RECS=P+0x3000;COMMON=P+0x5000;ACTORS=P+0x10000;TARGETS=P+0x18000;RES=P+0x19000;CORE=P+0x1a000;CVT=CORE+0x800;REG=P+0x1b000;RVT=REG+0x800;BOUNDS=P+0x20000;VIEWS=P+0x21000;SINKS=P+0x22000;TXS=P+0x23000;FLOAT=P+0x24000;LIB=P+0x25000;SAMPLES=P+0x26000;SCRATCH=P+0x27000;S=0x10008000;STOP=0x40000000;GETTARGET=STOP+0x10;GETSINK=STOP+0x20;GETTX=STOP+0x30;UNITREF=STOP+0x40;RETURN_FP=STOP+0x100
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
MAX=f(3.4028234663852886e38);row={};calls=[];last_unit=-1;lane_mode=False
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def actor(i):return ACTORS+i*0x400
def aid(at):assert at>=ACTORS and (at-ACTORS)%0x400==0;return (at-ACTORS)//0x400
for pop in[5,6,8]:u.mem_write(RETURN_FP+pop*16,b'\xd9\x05'+struct.pack('<I',FLOAT)+b'\xc2'+struct.pack('<H',pop*4))
def res_for(i,has):w(actor(i)+0xcc,RES+i*256);w(actor(i)+0xd0,RES+i*256+12*int(has));w(RES+i*256,100+i);w(RES+i*256+4,0);w(RES+i*256+8,1)
def scratch(at):return[dict(actor=None if rd(at+j*16)==0 else aid(rd(at+j*16)),id=si(at+j*16+4),parameter=rf(at+j*16+8),limit=rf(at+j*16+12))for j in range(4)]
def hook(uc,at,size,opaque):
 global last_unit
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);this=uc.reg_read(UC_X86_REG_ECX);value=0;pop=0;floating=None
 if at==0x728e30:i=si(arg(0));calls.append(['actor',i]);value=actor(i);pop=1
 elif at in[0x730fb0,0x71f170]:
  i=aid(arg(1));h=row['helpers'][str(i)];path=arg(3 if at==0x730fb0 else 5);direction=arg(4 if at==0x730fb0 else 6);pop=6 if at==0x730fb0 else 8;assert arg(0)==RECS+i*20 and path==0 and direction==row['direction']
  if at==0x730fb0:calls.append(['road',i,si(sp+12),path,direction])
  else:assert arg(2)==actor(arg(3));calls.append(['following',i,arg(3),rf(sp+20),path,direction])
  w(arg(pop-1),8);floating=h['obstruction']
 elif at==0x720f60:i=aid(arg(0));calls.append(['clearStalled',i]);w(actor(i)+0x40,rd(actor(i)+0x40)^row['helpers'][str(i)]['clearXor']);pop=1
 elif at==0x72f9c0:i=aid(arg(1));assert arg(0)==RECS+i*20 and [arg(2),arg(3),arg(4)]==[0,row['direction'],0];calls.append(['special',i,0,row['direction'],False]);value=row['helpers'][str(i)]['special'];pop=5
 elif at==0x7250f0:i=aid(arg(0));assert arg(1)==COMMON+i*0x5c and arg(2)==RECS+i*20;calls.append(['reservation',i,0,row['direction']]);value=row['helpers'][str(i)]['reservationActive'];pop=5
 elif at==0x727e50:
  i=aid(arg(1));assert arg(0)==RECS+i*20 and arg(2)==COMMON+i*0x5c;h=row['helpers'][str(i)];calls.append(['destination',i,0,row['direction']]);floating=h['destination'];pop=5
  if floating!=MAX:res_for(i,True)
 elif at==0x731dc0:
  if lane_mode:return
  i=aid(arg(1));nextlane=si(sp+12);assert arg(0)==RECS+i*20 and [arg(3),arg(4)]==[0,row['direction']];h=row['helpers'][str(i)];calls.append(['change',i,nextlane,0,row['direction'],scratch(arg(5))]);value=h['left']if nextlane<(u.mem_read(actor(i)+0x1d2,1)[0]<<24>>24)else h['right'];pop=6
  if h['mutateScratch']:fw(arg(5)+12,.125);u.mem_write(actor(i)+0x1d4,bytes([u.mem_read(actor(i)+0x1d4,1)[0]^32]))
 elif at in[0x720ff0,0x721050]:
  i=aid(arg(0));assert arg(1)==i and arg(2)==0;left=at==0x720ff0;calls.append(['left'if left else'right',i,0]);lane=u.mem_read(actor(i)+0x1d2,1)[0];u.mem_write(actor(i)+0x1d0,bytes([lane]));u.mem_write(actor(i)+0x1d2,bytes([lane+(-1 if left else 1)]));w(actor(i)+0x40,rd(actor(i)+0x40)|row['helpers'][str(i)]['changeOr']);pop=3
 elif at==0x72e6d0:i=arg(0);calls.append(['cross',i,arg(1),arg(2),arg(3),rf(sp+20),rf(arg(5)),bool(arg(6))]);value=row['helpers'][str(i)]['behind'];fw(arg(5),17);pop=7
 elif at==GETTARGET:i=arg(0)-100;calls.append(['target',100+i]);value=TARGETS+i*32;pop=1
 elif at==0x71e350:
  i=arg(0)-40;assert arg(1)==i+3 and arg(2)==1;calls.append(['hasPath',40+i,3+i,True]);value=row['helpers'][str(i)]['mode']==0;pop=3
  if row['helpers'][str(i)]['mutateThreshold']:fw(actor(i)+0x164,0)
 elif at in[0x71e4d0,0x71e470]:i=(arg(0)-TARGETS)//32;calls.append(['mode4d0'if at==0x71e4d0 else'mode470',100+i]);value=row['helpers'][str(i)]['mode']==(1 if at==0x71e4d0 else 2);pop=1
 elif at==GETSINK:index=arg(0);calls.append(['sink',index]);value=SINKS+index*32;pop=1
 elif at in[0x71e5c0,0x71e580]:index=(arg(0)-SINKS)//32;i=index-3;calls.append(['mode5c0'if at==0x71e5c0 else'mode580',index]);value=row['helpers'][str(i)]['mode']==(3 if at==0x71e5c0 else 4);pop=1
 elif at==GETTX:value=TXS+arg(0)*200;pop=1
 elif at==UNITREF:i=(arg(0)-TXS-16)//200;value=row['helpers'][str(i)]['unitIndex'];calls.append(['targetUnit',i]);pop=1
 elif at==0x638340:last_unit=si(sp+4);value=VIEWS+0x800;pop=1
 elif at==0x6be3a0:i=last_unit-30;calls.append(['unitSpawnPoints',last_unit]);value=VIEWS+i*32 if row['helpers'][str(i)]['spawnView']else 0
 elif at==0x7b70b0:i=(this-VIEWS)//32;index=arg(0)-0x1000;calls.append(['querySpawn',30+i,index]);value=row['helpers'][str(i)]['spawn'];pop=3
 elif at==0x71f530:
  i=aid(arg(1));assert arg(0)==RECS+i*20;h=row['helpers'][str(i)];calls.append(['lookahead',i,rd(actor(i)+0x40),rf(actor(i)+0x160),rf(actor(i)+0x168),rf(actor(i)+0x174),si(actor(i)+0x1c0)]);fw(arg(2),h['lookDistance']);fw(arg(3),h['lookSpeed']);pop=4
  if h['mutateLookahead']:w(actor(i)+0x40,rd(actor(i)+0x40)^1);fw(COMMON+i*0x5c+0x54,7);fw(actor(i)+0x190,3)
 else:raise ValueError(hex(at))
 if floating is not None:fw(FLOAT,floating);uc.reg_write(UC_X86_REG_EIP,RETURN_FP+pop*16);return
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x728e30,0x730fb0,0x71f170,0x720f60,0x72f9c0,0x7250f0,0x727e50,0x731dc0,0x720ff0,0x721050,0x72e6d0,GETTARGET,0x71e350,0x71e4d0,0x71e470,GETSINK,0x71e5c0,0x71e580,GETTX,UNITREF,0x638340,0x6be3a0,0x7b70b0,0x71f530]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
fields={0x15c:'currentSpeed',0x38:'attribute38',0x164:'field164',0x174:'stopDistance174',0x184:'stoppedTime',0x188:'field188',0x18c:'field18c',0x190:'field190',0x1a0:'field1a0',0x160:'targetSpeed',0x168:'speedChange'}
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x40000));w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x1f8,GETTARGET);w(CVT+0x1d4,GETTX);w(CVT+0x88,UNITREF);w(H+0x48,REG);w(REG,RVT);w(RVT+0xbc,GETSINK);w(H+0x21c,BOUNDS);fw(H+0x29c,row['delta']);w(QV,RECS);w(QV+4,RECS+20*len(row['records']))
 for side,key in enumerate(['minimum','maximum']):u.mem_write(BOUNDS+side*16,struct.pack('<4f',*row['bounds'][key]))
 w(H+0xdc,LIB);w(LIB+0xa0,SAMPLES);w(LIB+0x158,1);u.mem_write(SAMPLES,struct.pack('<10f',*row['laneSamples']))
 for key,common in row['common'].items():i=int(key);w(COMMON+i*0x5c+0x30,common['sinkIndex']);fw(COMMON+i*0x5c+0x54,common['maxSpeed']);w(SINKS+common['sinkIndex']*32+8,0x1000+common['sinkIndex']) if common['sinkIndex']>=0 else None
 for key,a in row['actors'].items():
  i=int(key);w(actor(i)+0x40,a['flags']);u.mem_write(actor(i)+0x1d4,bytes([a['controlByte']]));u.mem_write(actor(i)+0x1d0,bytes(a['laneBytes']));w(actor(i)+0x1c0,a['field1c0']);res_for(i,bool(a['reservations']))
  for offset,name in fields.items():fw(actor(i)+offset,a[name])
  w(TARGETS+i*32,3+i);w(TARGETS+i*32+4,40+i)
 for i,record in enumerate(row['records']):u.mem_write(RECS+i*20,struct.pack('<4fi',record['previousParameter'],record['nextParameter'],record['previousLane'],record['nextLane'],record['agentId']))
def snapshot():
 actors={}
 for key in row['actors']:
  i=int(key);actors[key]={**{name:rf(actor(i)+offset)for offset,name in fields.items()},'flags':rd(actor(i)+0x40),'controlByte':u.mem_read(actor(i)+0x1d4,1)[0],'laneBytes':list(u.mem_read(actor(i)+0x1d0,3)),'field1c0':si(actor(i)+0x1c0),'reservations':[dict(key=rd(ptr),encodedPath=si(ptr+4),amount=si(ptr+8))for ptr in range(rd(actor(i)+0xcc),rd(actor(i)+0xd0),12)]}
 return dict(actors=actors,common={key:dict(sinkIndex=si(COMMON+int(key)*0x5c+0x30),maxSpeed=rf(COMMON+int(key)*0x5c+0x54))for key in row['common']},calls=calls)
rng=random.Random(0x735300);cases=[]
for case in range(512):
 n=case%5;source=dict(direction=case&1,laneCount=4,delta=f(rng.choice([0,.025,.1,1])),bounds=dict(minimum=[0,.1,.2,.3],maximum=[1,.9,.8,.7]),laneSamples=[10*(j+1)for j in range(10)],records=[],actors={},common={'8':dict(sinkIndex=0,maxSpeed=rng.choice([2,12,30]))},helpers={})
 source['bounds']={key:list(map(f,value))for key,value in source['bounds'].items()}
 for i in range(n):
  mode=(case+i)%7;ln=rng.randrange(4);flags=rng.choice([0,1,0x20000,0x400,0x8000,0x10000]);pending=2 if mode in[2,5]else MAX;obstruction=2 if mode in[1,5]else MAX;dest=f(rng.choice([0,.1,4,8]))if mode==4 else MAX
  if mode==3:flags|=rng.choice([0x100,0x200])
  if mode==6:flags|=rng.choice([2,2|0x20,0x400000,0x400000|0x20])
  speed=f(rng.choice([0,.1,.5,2,12,120]));has=bool(case&4);cached=f(rng.choice([0,2,MAX]));source['common'][str(i)]=dict(sinkIndex=-1 if (case+i)%19==0 else i+3,maxSpeed=f(rng.choice([2,12,120])))
  astate=dict(flags=flags,controlByte=rng.choice([0,2,8,64,66,128]),laneBytes=[rng.randrange(4),ln,ln],field1c0=99,currentSpeed=speed,attribute38=f(rng.choice([.5,2,5])),field164=f(rng.choice([1,10,100])),stopDistance174=f(rng.choice([0,5,MAX])),stoppedTime=f(rng.choice([0,5,10,20])),field188=pending,field18c=f(rng.choice([0,1,20])),field190=f(rng.choice([0,3,20,MAX])),field1a0=cached,targetSpeed=37,speedChange=17,reservations=[dict(key=100+i,encodedPath=0,amount=1)]if has else[]);source['actors'][str(i)]=astate
  source['helpers'][str(i)]=dict(obstruction=obstruction,special=bool((case+i)&1),reservationActive=bool(case&2),destination=dest,left=bool(case&8),right=bool(case&16),mode=(case+i)%6,unitIndex=-1 if case%3==0 else 30+i,spawnView=bool(case&8),spawn=bool(case&16),clearXor=0x8000 if case%11==0 else 0,changeOr=0x400 if case%5==0 else 0,mutateThreshold=case%9==0,mutateScratch=case%13==0,lookDistance=f(rng.choice([0,1,30,MAX])),lookSpeed=f(rng.choice([0,3,20,MAX])),mutateLookahead=case%17==0)
  t=f(rng.choice([0,.1,.4,.8,1]));source['records'].append(dict(previousParameter=t,nextParameter=t,previousLane=f(ln+.5),nextLane=f(ln+.5),agentId=-1 if (case+i)%23==0 else i))
 setup(source)
 for i,value in enumerate([STOP,QV,0,source['direction'],source['laneCount']]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x735300,STOP,count=300000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),case,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original planner did not finish',case,calls))
 cases.append(dict(input=source,expected=snapshot()))
lane_mode=True;lane_cases=[];available=[case['input']for case in cases if case['input']['records']and case['input']['records'][0]['agentId']==0]
for i in range(256):
 source=json.loads(json.dumps(available[i%len(available)]));source['actors']['0']['flags']=(1<<(i%32))if i%3==0 else source['actors']['0']['flags'];source['helpers']['0']['obstruction']=MAX if i&1 else 2;source['helpers']['0']['behind']=-1 if i&2 else 8;source['nextLane']=i%4;source['scratch']=[dict(actor=1 if i%5==0 and len(source['actors'])>1 and j==source['nextLane']else None,id=1 if i%5==0 and len(source['actors'])>1 and j==source['nextLane']else-1,parameter=f(.25),limit=f(1))for j in range(4)];setup(source)
 for j,entry in enumerate(source['scratch']):w(SCRATCH+j*16,0 if entry['actor']is None else actor(entry['actor']));w(SCRATCH+j*16+4,entry['id']);fw(SCRATCH+j*16+8,entry['parameter']);fw(SCRATCH+j*16+12,entry['limit'])
 for j,value in enumerate([STOP,RECS,actor(0),source['nextLane'],0,source['direction'],SCRATCH]):w(S+j*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x731dc0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original lane-change query did not finish',i,calls))
 lane_cases.append(dict(input=source,expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),state=snapshot())))
result=dict(format=1,routine='00735300',laneChangeRoutine='00731dc0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original 2695-byte road planner including lane scratch state, strict stop-reason precedence, masks, original speed arithmetic, lookahead callback ordering and final scratch updates. Actor/hash, obstruction/destination/reservation queries, lane-change actions, target modes, spawn queries and lookahead are explicit owners with controlled outputs/mutations. Additional lane-change cases execute complete731dc0 and actual lane-distance wrappers, with forward and rear obstruction owners explicit. No live city or completed journey is asserted.',cases=cases,laneCases=lane_cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete public-road planning queues and',len(lane_cases),'complete lane-change queries')
