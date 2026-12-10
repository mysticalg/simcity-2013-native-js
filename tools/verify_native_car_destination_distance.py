"""Execute original727E50 with real lane, cache, candidate and reservation bodies."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-destination-distance.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest() not in {data_sha,'98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'}:raise ValueError('Unsupported original capture')
data_sha=hashlib.sha256(data).hexdigest()
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;ACTOR=P+0x1000;COMMON=P+0x28000+7*0x5c;CTX=P+0x2000;VECTORS=P+0x3000;REGS=P+0x5000;BUCKETS=P+0x10000;SENT=P+0x10800;NODES=P+0x11000;COUNTERS=P+0x12000;TARGETS=P+0x13000;CORE=P+0x14000;TVT=P+0x14800;RES=P+0x15000;GRAPH=P+0x18000;LIB=P+0x20000;SAMPLES=P+0x21000;BOUNDS=P+0x23000;OUT=P+0x25000;REC=P+0x26000;S=0x10008000;STOP=0x40000000;GETTARGET=STOP+0x10;CONTEXT=STOP+0x20;STORE=STOP+0x100
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT)+b'\xc3')
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
row={};calls=[];mode='distance';GETTX=STOP+0x30;GETUNIT=STOP+0x40;GETPATH=STOP+0x50;GETACTOR=STOP+0x60;CTXDIR=STOP+0x70;NOTIFY=STOP+0x80
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);pop=0;value=0
 if at==GETTARGET:
  key=arg(0);assert 100<=key<108;calls.append(['target',key]);value=TARGETS+(key-100)*32;pop=1
 elif at==CONTEXT:
  assert arg(0)==5 and arg(1)==1;calls.append(['context',5,True]);value=CTX;pop=2
 elif at==0x89c110:
  assert arg(0)==GRAPH and arg(1)==CTX
  request=dict(path=si(sp+16),direction=arg(4),controlBit=u.mem_read(arg(2),1)[0],flag3=arg(5),continuationByte=arg(6),flag2=arg(7));calls.append(['select',request]);next=request['path']+1;value=(next*2+row['direction'])if next<20 else -1
 elif at==GETTX:assert arg(0)==7;calls.append(['source',7]);value=P+0x2a000;pop=1
 elif at==GETUNIT:assert arg(0)==P+0x2a010;value=P+0x2b000;pop=1
 elif at==GETPATH:assert arg(0)==0x1234;calls.append(['path',0]);value=P+0x2c000;pop=1
 elif at==GETACTOR:assert arg(0)==7;calls.append(['actor',7]);value=ACTOR;pop=1
 elif at==CTXDIR:assert arg(0)==0 and rf(sp+8)==row['parameter'] and arg(2)==0;calls.append(['direction',0,row['parameter'],0]);value=2;pop=3
 elif at==0x60a370:
  path,out=arg(0),arg(1);calls.append(['curve',path]);u.mem_write(out,struct.pack('<12f',*[row['curves'][path][j][axis]for axis in range(3)for j in range(4)]));value=out;pop=2
 elif at==NOTIFY:assert arg(0)==CTX;calls.append(['notify',si(sp+8)]);pop=2
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETTARGET,CONTEXT,0x89c110,GETTX,GETUNIT,GETPATH,GETACTOR,CTXDIR,0x60a370,NOTIFY]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0xf4,CONTEXT);w(H+0x44,CORE);w(CORE,TVT);w(TVT+0x1f8,GETTARGET);w(H+0x21c,BOUNDS);w(H+0xa4,GRAPH);w(H+0xdc,LIB);w(LIB+0xa0,SAMPLES);w(LIB+0x158,20);w(COMMON+0x30,5);w(H+0x30,row['identity30']);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]))
 w(H+0xc,P+0x27000);w(P+0x27014,COMMON-7*0x5c)
 actor=row['actor'];w(ACTOR+0x40,actor['flags']);u.mem_write(ACTOR+0x1d4,bytes([actor['controlByte']]));u.mem_write(ACTOR+0x1d0,bytes(actor['laneBytes']));w(ACTOR+0x1c4,actor['resourceBudget']);fw(ACTOR+0x15c,actor['currentSpeed']);fw(ACTOR+0x16c,actor['field16c']);fw(ACTOR+0x164,actor['field164']);w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+12*len(actor['reservations']));w(ACTOR+0xd4,RES+4096)
 for i,res in enumerate(actor['reservations']):u.mem_write(RES+i*12,struct.pack('<Iii',res['key'],res['encodedPath'],res['amount']))
 for i,entry in enumerate(actor['rows']):u.mem_write(ACTOR+0x9c+i*4,struct.pack('<hBB',*entry))
 for path in range(20):
  bounds=row['laneIntervals'][path];u.mem_write(BOUNDS+path*76,struct.pack('<8f',*bounds['minimum'],*bounds['maximum']));u.mem_write(BOUNDS+path*76+72,bytes([row['pathFlags'][path]]));u.mem_write(SAMPLES+path*80,struct.pack('<10f',*row['samples'][path]))
 for direction in[0,1]:
  w(CTX+0xac+direction*16,VECTORS+direction*512)
  for path in range(20):
   source=row['directional'][direction][path];at=VECTORS+direction*512+path*20;target=REGS+(direction*20+path)*512;w(at,source['count']);w(at+4,target);w(at+8,target+8*len(source['records']))
   for i,record in enumerate(source['records']):fw(target+i*8,record['parameter']);w(target+i*8+4,record['key'])
 w(H+0x68,BUCKETS);w(H+0x6c,7);w(BUCKETS+28,SENT)
 for key,target in row['targets'].items():w(TARGETS+(int(key)-100)*32+12,target['capacity'])
 for key,counter in row['counters'].items():
  key=int(key);index=key-100;at=NODES+index*32;value=COUNTERS+index*32;bucket=BUCKETS+(key%7)*4;w(at,key);w(at+4,value);w(at+20,rd(bucket));w(bucket,at);u.mem_write(value+2,bytes([counter['directionByte']]));w(value+4,counter['amount'])
 fw(REC,row['parameter']);w(REC+16,7)
def run():
 for i,n in enumerate([STORE,REC,ACTOR,COMMON,0,row['direction'],STOP]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x727e50,STOP,count=1000000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original destination traversal did not finish',row,calls))
 return dict(distance=rf(OUT),controlByte=u.mem_read(ACTOR+0x1d4,1)[0],resourceBudget=si(ACTOR+0x1c4),reservations=[dict(key=rd(at),encodedPath=si(at+4),amount=si(at+8))for at in range(rd(ACTOR+0xcc),rd(ACTOR+0xd0),12)],counters={key:dict(directionByte=counter['directionByte'],amount=si(COUNTERS+(int(key)-100)*32+4))for key,counter in row['counters'].items()},calls=[*calls])
rng=random.Random(0x727e50);cases=[]
for i in range(384):
 side=i&1;rows=[[path*2+side,3,0]for path in range(12)];lengths=[f(rng.choice([5,20,70,120]))for path in range(20)]
 if i%11==0:rows[1+i%10][0]=-1
 source=dict(identity30=0xcad37bd0 if i%19==0 else 0x54abdf8c,leftHandTraffic=bool(i&2),actor=dict(flags=rng.choice([0,1,0x3000,0x2000]),controlByte=rng.choice([0,4,8,12,128]),laneBytes=[i%4]*3,resourceBudget=rng.choice([0,1,2,7]),currentSpeed=f(rng.choice([.1,1,12])),field16c=f(rng.choice([1,4.1,8.75])),field164=f(rng.choice([0,3,20,100,3000])),rows=rows,reservations=[]),pathFlags=[rng.choice([0,2,8,10])for path in range(20)],samples=[[f(length*(k+1)/10)for k in range(10)]for length in lengths],laneIntervals=[dict(minimum=[0]*4,maximum=[1]*4)for path in range(20)],directional=[[dict(count=0,records=[])for path in range(20)]for direction in range(2)],targets={str(key):dict(capacity=rng.choice([0,1,3,7]))for key in range(100,108)},counters={str(key):dict(directionByte=rng.choice([0,1,255]),amount=rng.randrange(7))for key in range(100,108)if rng.randrange(5)},parameter=f(rng.choice([0,.1,.4,.8,1])),direction=side)
 for path in range(20):
  for direction in range(2):
   records=sorted([dict(parameter=f(rng.choice([0,.2,.5,.8,1])),key=rng.randrange(100,108))for j in range(rng.randrange(3))],key=lambda record:record['parameter']);source['directional'][direction][path]=dict(count=rng.choice([0,1,len(records)]),records=records)
 setup(source);cases.append(dict(input=source,expected=run()))
direction_cases=[];mode='direction'
for i,source in enumerate([case['input']for case in cases]):
 setup(source);w(TVT+0x1d4,GETTX);w(TVT+0x8c,GETUNIT);w(H+0x48,P+0x2f000);w(P+0x2f000,P+0x2f800);w(P+0x2f898,GETPATH);w(GRAPH+0x7c,P+0x2d000);w(GRAPH+0xd0,P+0x2e000);w(P+0x2e000,0x1234);w(VT+0x64,GETACTOR);w(CTX,P+0x29000);w(P+0x29018,CTXDIR);seed=1 if i&1 else 0xffffffff;w(0xe7ad80,seed)
 for j,n in enumerate([STOP,CTX,7,0,bits(source['parameter'])]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x7278d0,STOP,count=1000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original composed ordinary direction did not finish')
 direction_cases.append(dict(input={**source,'seed':seed},expected=dict(direction=u.reg_read(UC_X86_REG_EAX),randomWord=rd(0xe7ad80),controlByte=u.mem_read(ACTOR+0x1d4,1)[0],resourceBudget=si(ACTOR+0x1c4),reservations=[],counters={key:dict(directionByte=counter['directionByte'],amount=si(COUNTERS+(int(key)-100)*32+4))for key,counter in source['counters'].items()},calls=[*calls])))
import copy
temporary=[];mode='temporary';PROFILES=P+0x2a000;STYLES=P+0x2f000;SCRATCH=P+0x30000
def native_call(at,args,this=H):
 for j,n in enumerate([STOP,*args]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(at,STOP,count=1000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native curve preparation did not finish')
def controls(at):return[[rf(at+axis*16+j*4)for axis in range(3)]for j in range(4)]
for i,base in enumerate(cases):
 source=copy.deepcopy(base['input']);actor=source['actor'];actor['flags']=(0x400 if i&2 else 0)|(i&1);actor['field178']=f(rng.choice([0,.1,.5,.9,1]));actor['laneBias']=f(rng.choice([.45,.5,.55]));source['previousLane']=f(rng.choice([.5,1.5,2.5]));actor['field164']=f(rng.choice([0,1,10,50,3000]));source['parameter']=f(.6 if source['direction']==0 else .4)
 source['curves']=[[[f(path*100+j*30),f((path%3)*8+j*3),f(j*.5)]for j in range(4)]for path in range(20)];source['styles']=[dict(laneCount=4,width=f(3.2),offset=f(1))for path in range(20)]
 for path in range(20):source['laneIntervals'][path]=dict(minimum=[f(.1)]*4,maximum=[f(.9)]*4,oppositeMinimum=[f(.1)]*4,oppositeMaximum=[f(.9)]*4)
 if i<64:
  for path in range(20):source['laneIntervals'][path]=dict(minimum=[f(0)]*4,maximum=[f(1)]*4,oppositeMinimum=[f(0)]*4,oppositeMaximum=[f(1)]*4)
  for side in range(2):
   for path in range(20):source['directional'][side][path]=dict(count=0,records=[])
 setup(source);w(VT+0x14c,0x7242d0);w(VT+0xa8,NOTIFY);w(H+0x110,PROFILES);w(H+0xa8,STYLES);fw(REC+8,source['previousLane']);fw(ACTOR+0x178,actor['field178']);fw(ACTOR+0x19c,actor['laneBias'])
 for path in range(20):
  w(PROFILES+path*56+20,path);w(STYLES+path*32+4,4);fw(STYLES+path*32+8,source['styles'][path]['width']);fw(STYLES+path*32+16,source['styles'][path]['offset']);bounds=source['laneIntervals'][path];u.mem_write(BOUNDS+path*76+32,struct.pack('<8f',*bounds['oppositeMinimum'],*bounds['oppositeMaximum']));u.mem_write(SCRATCH,struct.pack('<12f',*[source['curves'][path][j][axis]for axis in range(3)for j in range(4)]));native_call(0x6c68e0,[SCRATCH,SAMPLES+path*80],LIB);source['samples'][path]=[rf(SAMPLES+path*80+j*4)for j in range(10)]
 #An actual original-produced initial transition supplies the active-curve
 #input. Its samples and controls remain canonical through the test.
 if actor['rows'][1][0]<0:actor['rows'][1][0]=2|source['direction'];u.mem_write(ACTOR+0xa0,struct.pack('<hBB',*actor['rows'][1]))
 encoded=actor['rows'][1][0];native_call(0x722cf0,[0,source['direction'],encoded>>1,encoded&1,REC,ACTOR,0]);native_call(0x6c68e0,[ACTOR+4,ACTOR+0x134],LIB);actor['curve']=controls(ACTOR+4);actor['curveSamples']=[rf(ACTOR+0x134+j*4)for j in range(10)];calls=[]
 expected=run();expected['flags']=rd(ACTOR+0x40);expected['curve']=controls(ACTOR+4);expected['curveSamples']=[rf(ACTOR+0x134+j*4)for j in range(10)];temporary.append(dict(input=source,expected=expected))
result=dict(format=1,routines=['00727e50','007278d0','00726cc0','00724b30','0071e1e0','006c6810','006c6860','00609f10','00722cf0','00624b10','006c68e0','007242d0','00720a60'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original727E50 full public traversal, including active/temporary junction curves and64 zero projected-span inputs, unchanged722CF0/624B10/6C68E0 production, real cache reads, lane arithmetic, candidate scans, hash lookup, reservation writes/releases and curve restoration. Whole7278D0 composes native queries and tie RNG. Context/target access, graph-curve/property registries, actor lookup, route-change notification and beyond-cache route selection are source owner boundaries. Controlled topology/actors are not claimed as live city trips.',cases=cases,directionCases=direction_cases,temporaryCases=temporary)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original destination traversals')
