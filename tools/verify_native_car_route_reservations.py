"""Execute native destination matching, road reservations and cache-entry acquisition."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-route-reservations.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;ACTOR=P+0x1000;COMMON=P+0x1800;CTX=P+0x2000;CVT=P+0x2800;VECTORS=P+0x3000;REGS=P+0x4000;BUCKETS=P+0x10000;SENT=P+0x10800;NODES=P+0x11000;COUNTERS=P+0x12000;TARGETS=P+0x13000;CORE=P+0x14000;TVT=P+0x14800;RES=P+0x15000;GRAPH=P+0x18000;PATHS=P+0x19000;LIB=P+0x20000;SAMPLES=P+0x21000;BOUNDS=P+0x22000;OUT=P+0x23000;CANDIDATE=P+0x24000;S=0x10008000;STOP=0x40000000;GETTARGET=STOP+0x10;CONTEXT=STOP+0x20;REFRESH=STOP+0x30;SWEEP=STOP+0x40;CAN=STOP+0x50;DELIVER=STOP+0x60;NOTIFY=STOP+0x70;STORE=STOP+0x100
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT+16)+b'\xc3')
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
row={};calls=[]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0
 if at==GETTARGET:key=arg(0);assert 100<=key<108;calls.append(['target',key]);value=TARGETS+(key-100)*32;pop=1
 elif at==CONTEXT:assert arg(0)==5 and arg(1)==1;calls.append(['context',5,True]);value=CTX;pop=2
 elif at==REFRESH:assert arg(0)==CTX;calls.append(['refresh',u.mem_read(CTX+0x105,1)[0]]);pop=1
 elif at==SWEEP:assert uc.reg_read(UC_X86_REG_ECX)==CTX and arg(0)==1000;calls.append(['sweep',1000,u.mem_read(CTX+0x105,1)[0]]);pop=1
 elif at==CAN:calls.append(['canDeliver',arg(0),arg(1),arg(2)]);value=row['canDeliver'];pop=3
 elif at==DELIVER:calls.append(['deliver',arg(0),arg(1),arg(2),rd(ACTOR+0x40),si(ACTOR+0x1c4),(rd(ACTOR+0xd0)-rd(ACTOR+0xcc))//12]);pop=3
 elif at==NOTIFY:
  assert arg(0)==CTX;calls.append(['notify',arg(1)]);pop=2
  if row['mutateTarget']:
   for key in row['targets']:key=int(key);w(TARGETS+(key-100)*32+4,key+1000);w(TARGETS+(key-100)*32+8,key+2000)
 elif at==0x720e90:assert arg(0)==ACTOR;calls.append(['releaseCurve']);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETTARGET,CONTEXT,REFRESH,SWEEP,CAN,DELIVER,NOTIFY,0x720e90]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,args,fp=False):
 for i,n in enumerate([STORE if fp else STOP,*args,STOP]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(address,STOP,count=300000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original reservation routine did not finish',row,calls))
 return rf(OUT+16)if fp else bool(u.reg_read(UC_X86_REG_EAX)&255)
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0xf4,CONTEXT);w(VT+0xa4,REFRESH);w(H+0x44,CORE);w(CORE,TVT);w(TVT+0x1f8,GETTARGET);w(CTX,CVT);w(CVT+8,SWEEP);u.mem_write(CTX+0x105,bytes([2]));w(H+0x30,row['identity30']);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]));w(H+0x21c,BOUNDS);w(H+0xa4,GRAPH);w(H+0xdc,LIB);w(LIB+0xa0,SAMPLES);w(LIB+0x158,2);w(GRAPH+0x7c,PATHS);w(COMMON+0x30,5)
 w(VT+0x14c,0x7242d0);w(VT+0xa8,NOTIFY);w(TVT+0x1e0,CAN);w(TVT+0x1e4,DELIVER)
 w(ACTOR+0x40,row['flags']);u.mem_write(ACTOR+0x1d4,bytes([row['controlByte']]));w(ACTOR+0x1c4,row['budget']);fw(ACTOR+0x158,row['curveLength']);fw(ACTOR+0x16c,row['front']);fw(ACTOR+0x1a0,17);w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+12*len(row['initialReservations']));w(ACTOR+0xd4,RES+4096)
 for i,res in enumerate(row['initialReservations']):u.mem_write(RES+i*12,struct.pack('<Iii',res['key'],res['encodedPath'],res['amount']))
 for path in range(2):
  u.mem_write(BOUNDS+path*76+72,bytes([row['pathFlags'][path]]));u.mem_write(SAMPLES+path*80,struct.pack('<10f',*row['samples'][path]));record=row['graph']['paths'][path];u.mem_write(PATHS+path*28,struct.pack('<7i',*record['nodes'],-1,-1,*record['ringNext'],record['nodeRecord']))
 for direction in[0,1]:
  w(CTX+0xac+direction*16,VECTORS+direction*256)
  for path in range(2):
   source=row['directional'][direction][path];at=VECTORS+direction*256+path*20;target=REGS+(direction*2+path)*1024;w(at,source['count']);w(at+4,target);w(at+8,target+8*len(source['records']))
   for i,record in enumerate(source['records']):fw(target+i*8,record['parameter']);w(target+i*8+4,record['key'])
 w(H+0x68,BUCKETS);w(H+0x6c,7);w(BUCKETS+28,SENT)
 for key,target in row['targets'].items():key=int(key);w(TARGETS+(key-100)*32+12,target['capacity']);w(TARGETS+(key-100)*32+4,key+10);w(TARGETS+(key-100)*32+8,key+20)
 for key,counter in row['counters'].items():
  key=int(key);index=key-100;at=NODES+index*32;value=COUNTERS+index*32;bucket=BUCKETS+(key%7)*4;w(at,key);w(at+4,value);w(at+20,rd(bucket));w(bucket,at);u.mem_write(value+2,bytes([counter['directionByte']]));w(value+4,counter['amount'])
 fw(CANDIDATE,row['candidate']['parameter']);w(CANDIDATE+4,row['candidate']['key']);w(OUT,88);fw(OUT+4,.125)
def snapshot():
 return dict(controlByte=u.mem_read(ACTOR+0x1d4,1)[0],budget=si(ACTOR+0x1c4),distance=rf(ACTOR+0x1a0),searching=u.mem_read(CTX+0x105,1)[0],reservations=[dict(key=rd(at),encodedPath=si(at+4),amount=si(at+8))for at in range(rd(ACTOR+0xcc),rd(ACTOR+0xd0),12)],counters={key:dict(directionByte=counter['directionByte'],amount=si(COUNTERS+(int(key)-100)*32+4))for key,counter in row['counters'].items()},calls=[*calls])
rng=random.Random(0x726cc0);cases=[];arrivals=[]
for i in range(384):
 directional=[]
 for side in[0,1]:
  roads=[]
  for path in range(2):
   records=sorted([dict(parameter=f(rng.choice([0,.2,.5,.8,1])),key=rng.randrange(100,108))for _ in range(rng.randrange(5))],key=lambda record:record['parameter']);roads.append(dict(count=rng.choice([0,1,len(records)]),records=records))
  directional.append(roads)
 source=dict(identity30=0xcad37bd0 if i%19==0 else 0x54abdf8c,leftHandTraffic=bool(i&1),flags=rng.choice([0,0x400]),controlByte=rng.choice([0,4,8,128,132]),budget=rng.choice([0,1,2,7]),curveLength=f(rng.choice([0,30,100])),front=f(4.1),pathFlags=[rng.choice([0,2,8,10])for _ in range(2)],samples=[[f(10*(j+1))for j in range(10)],[f(15*(j+1))for j in range(10)]],graph=dict(paths=[dict(nodes=[0,1],ringNext=[0,2],nodeRecord=0),dict(nodes=[1,2],ringNext=[1,3],nodeRecord=0)]),directional=directional,targets={str(key):dict(capacity=rng.choice([0,1,3,7]))for key in range(100,108)},counters={str(key):dict(directionByte=rng.choice([0,1,255]),amount=rng.randrange(7))for key in range(100,108)if rng.randrange(5)},candidate=dict(parameter=f(rng.choice([0,.2,.5,.8,1])),key=rng.randrange(100,108)),path=i&1,direction=i>>1&1,start=f(rng.choice([0,.2,.8,1])),end=f(rng.choice([0,.2,.8,1])),allowBoth=bool(i&4),opposite=bool(i&8),reserve=bool(i&16),initialReservations=[dict(key=100,encodedPath=0,amount=1)]if i%23==0 else [])
 setup(source);matched=run(0x724b30,[ACTOR,CANDIDATE,bits(source['start']),bits(source['end']),source['direction'],int(source['allowBoth']),int(source['opposite']),OUT,OUT+4]);match=dict(result=matched,key=rd(OUT),parameter=rf(OUT+4),state=snapshot())
 setup(source);reserved=run(0x726cc0,[CTX,ACTOR,source['path'],source['direction'],bits(source['start']),bits(source['end']),int(source['reserve'])],True);road=dict(result=reserved,state=snapshot())
 setup(source);run(0x727b80,[ACTOR,COMMON,7,bits(source['start']),source['path'],source['direction']]);acquire=snapshot()
 cases.append(dict(input=source,match=match,road=road,acquire=acquire))
 if acquire['reservations']:
  source={**source,'canDeliver':i%3!=0,'mutateTarget':bool(i&1),'arrivalFlags':source['flags']|((i%4)<<18)};row=source;w(ACTOR+0x40,source['arrivalFlags']);calls=[];before=snapshot();result=run(0x722130,[ACTOR,COMMON,7]);arrivals.append(dict(input=source,initial=before,expected=dict(result=result,flags=rd(ACTOR+0x40),state=snapshot())))
result=dict(format=1,routines=['00724b30','00726cc0','00727b80','0076fcd0','00722130','007242d0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original candidate, road reservation and acquisition bodies, including real keyed hash lookup, authored continuation, lane wrappers, reservation append/erase and distance arithmetic. Arrival cases continue real acquired reservations through complete arrival and release bodies. Target access, context lookup/refresh/sweep/notify, delivery eligibility/application and optional curve release have explicit owners. Target capacity/direction, road registration flags/order and initialized actor length are controlled inputs, not a live city registry or completed journey.',cases=cases,arrivals=arrivals)
text=json.dumps({**result,'cases':[],'arrivals':[]},indent=2)
for name in['cases','arrivals']:text=text.replace('"'+name+'": []','"'+name+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in result[name])+'\n  ]')
a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete candidate/reservation/acquisition comparisons and',len(arrivals),'arrival compositions')
