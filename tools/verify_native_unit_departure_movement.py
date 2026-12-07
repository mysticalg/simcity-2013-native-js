"""Execute complete original outbound-unit movement, including transition geometry."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-departure-movement.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x30000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x600;OWNER=P+0x800;COMMON=P+0x1000;ID=7;C=COMMON+ID*0x5c;ACTOR=P+0x2000;REC=P+0x3000;QV=P+0x3400;SCENE=P+0x4000;GRAPH=SCENE+4;PATHS=P+0x6000;PSAMPLES=P+0x7000;ROAD=P+0x8000;SLOTS=P+0x9000;LIB=P+0xa000;SAMPLES=P+0xb000;PRIMARY=P+0xc000;STYLES=P+0xd000;BOUNDS=P+0xe000;ROWS=P+0xf000;SOURCE=P+0xf800;MAPNODE=P+0xfc00;CORE=P+0x10000;CVT=P+0x10400;S=0x10008000;STOP=0x40000000
FIND=STOP+0x10;CONTEXT=STOP+0x20;DIRECTION=STOP+0x30;ADMIT=STOP+0x40;RELEASE=STOP+0x50;REMOVE=STOP+0x60
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def short(at,n):u.mem_write(at,struct.pack('<h',n))
def curve(at,controls):u.mem_write(at,struct.pack('<12f',*[controls[i][axis]for axis in range(3)for i in range(4)]))
row={};calls=[]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);argf=lambda i:rf(sp+4+i*4);value=0;pop=0
 if at==0x728e30:assert si(arg(0))==ID;value=ACTOR;pop=1
 elif at==0x6d1fc0:
  assert arg(0)==ACTOR+0x4c;assert [si(sp+8),si(sp+12)]==[77,9];calls.append(['scene']);value=SCENE if row['sceneExists']else 0;pop=3
 elif at==0x60a370:
  index=arg(0);controls=row['privateCurves'if uc.reg_read(UC_X86_REG_ECX)==GRAPH else'roadCurves'][index];curve(arg(1),controls);pop=2
 elif at==0x42f6e0:
  assert arg(1)==ACTOR+0x4c;w(arg(0),SOURCE if row['sourceOwnerExists']else H+0x168+4);value=arg(0);pop=2;calls.append(['source'])
 elif at==0x7270f0:
  assert arg(1)!=REC and arg(2)==ACTOR and si(sp+16)==-1
  index=(arg(0)-ROWS-0x10)//36;record=list(struct.unpack('<ffffi',u.mem_read(arg(1),20)));calls.append(['enqueue',index,1,record,-1]);pop=4
 elif at==FIND:
  assert arg(0)==ACTOR and arg(2)==ACTOR+0x17c and arg(3)==C;calls.append(['find']);w(arg(1),row['foundPath']);fw(arg(2),row['foundParameter']);value=row['viable'];pop=4
 elif at==CONTEXT:assert arg(0)==3 and arg(1)==1;calls.append(['context',3,True]);value=0x123456;pop=2
 elif at==DIRECTION:
  assert [arg(i)for i in range(3)]==[0x123456,ID,row['foundPath']];calls.append(['direction',row['foundPath'],argf(3)]);value=row['foundDirection'];pop=4
 elif at==0x7294b0:
  assert [arg(i)for i in range(3)]==[ACTOR,C,REC];calls.append(['initialize',arg(3),arg(4),arg(5)]);short(ACTOR+0x9c,row['initializedPath']);short(ACTOR+0xa0,row['nextPath']);value=0;pop=6
 elif at==0x72b890:
  calls.append(['front',arg(0),arg(1),arg(2),arg(3),argf(4),argf(5)]);value=row['front'];pop=8
 elif at==0x72e6d0:
  calls.append(['rear',arg(0),arg(1),arg(2),arg(3),argf(4),rf(arg(5)),bool(arg(6))]);value=row['rear'];pop=7
 elif at==ADMIT:
  calls.append(['admit',arg(0),arg(1),arg(2),argf(3)]);value=row['admit'];pop=4
  # Real admission can rebuild both cache and pose. These explicit outputs
  # test the movement consumer without pretending to own its destination.
  if row['admit']:
   short(ACTOR+0xa0,row['admittedNextPath'])
   if row['admittedPosition']is not None:u.mem_write(C+0x3c,struct.pack('<3f',*row['admittedPosition']))
 elif at==RELEASE:assert arg(0)==ACTOR and arg(1)==C;calls.append(['release']);pop=2
 elif at==REMOVE:calls.append(['remove',arg(0)]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x728e30,0x6d1fc0,0x60a370,0x42f6e0,0x7270f0,FIND,CONTEXT,DIRECTION,0x7294b0,0x72b890,0x72e6d0,ADMIT,RELEASE,REMOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x30000));w(H,VT);w(VT+0xcc,FIND);w(VT+0xf4,CONTEXT);w(VT+0x160,DIRECTION);w(VT+0x15c,ADMIT);w(VT+0x14c,RELEASE);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x1ec,REMOVE);w(H+0xa4,ROAD);w(H+0xdc,LIB);w(H+0x110,PRIMARY);w(H+0xa8,STYLES);w(H+0x21c,BOUNDS);w(H+0x30,row['identity30']);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]));fw(H+0x29c,row['delta']);fw(H+0x2a4,row['distance2a4']);w(0x1037954,row['randomWord']);fw(C+0x58,row['elapsed']);w(C+0x30,3);u.mem_write(C+0x3c,struct.pack('<3f',*row['position']));u.mem_write(C+0x48,struct.pack('<3f',*row['direction']));w(C+0x38,1)
 actor=row['actor'];w(ACTOR+0x40,actor['flags']);w(ACTOR+0x48,77);w(ACTOR+0x54,9)
 for off,key in [(0x34,'attribute34'),(0x15c,'currentSpeed'),(0x160,'targetSpeed'),(0x168,'speedChange'),(0x16c,'field16c'),(0x17c,'field17c'),(0x180,'stopCountdown'),(0x184,'stoppedTime')]:fw(ACTOR+off,actor[key])
 short(ACTOR+0x9c,actor['firstPath']);short(ACTOR+0xa0,row['nextPath']);u.mem_write(ACTOR+0x1d0,bytes([0,0,0]));u.mem_write(ACTOR+0x1d4,bytes([row['controlByte']]));curve(ACTOR+4,row['initialCurve']);u.mem_write(ACTOR+0x134,struct.pack('<10f',*row['initialSamples']));u.mem_write(REC,struct.pack('<ffffi',row['parameter'],row['nextParameter'],.5,.75,row['id']));w(QV,REC);w(QV+4,REC+20)
 w(GRAPH+0x7c,PATHS);w(SCENE+0x108c,PSAMPLES);w(ROAD+0x6c,SLOTS);w(ROAD+0x70,SLOTS+4*len(row['roadCurves']));w(LIB+0xa0,SAMPLES);w(LIB+0x158,len(row['roadCurves']));w(H+0x16c,MAPNODE);w(H+0x170,0);w(MAPNODE,H+0x168+4);w(SOURCE+4,ROWS)
 for index,path in enumerate(row['privateGraph']['paths']):u.mem_write(PATHS+index*28,struct.pack('<7i',*path['nodes'],-1,-1,*path['ringNext'],path['nodeRecord']))
 for index,table in enumerate(row['privateSamples']):u.mem_write(PSAMPLES+index*40,struct.pack('<10f',*table))
 for index,table in enumerate(row['roadSamples']):
  w(SLOTS+index*4,row['pathSlots'][index]);u.mem_write(SAMPLES+index*80,struct.pack('<10f',*table));w(PRIMARY+index*56+20,index);w(STYLES+index*32+4,row['styles'][index]['laneCount']);fw(STYLES+index*32+8,row['styles'][index]['width']);fw(STYLES+index*32+16,row['styles'][index]['offset']);u.mem_write(BOUNDS+index*76,struct.pack('<8f',*row['intervals'][index]['minimum'],*row['intervals'][index]['maximum']))
  for direction in [0,1]:
   for lane in range(4):fw(BOUNDS+index*76+(8+direction*4+lane)*4,row['transitionParameters'][index][direction][lane])
def graph():return dict(paths=[dict(nodes=[0,1],ringNext=[3,1],tangents=[-1,-1],nodeRecord=0),dict(nodes=[2,0],ringNext=[2,0],tangents=[-1,-1],nodeRecord=0)],nodePositions=[[0,0,0],[0,30,0],[0,-30,0]],tangents=[],tangentCount=0)
rng=random.Random(0x72e970);cases=[]
for i in range(384):
 controls=[[[0,0,0],[40,0,0],[80,0,0],[120,0,0]],[[120,0,0],[150,30,2],[180,60,4],[210,90,6]]];samples=[[f(12*(j+1))for j in range(10)],[f(13*(j+1))for j in range(10)]]
 flags=rng.choice([0,1,2,17,0x02000011,0x800000,0x800001]);first=rng.choice([-1,0,1,2,3,30]);speed=f(rng.choice([0,.5,1.99,2,12,300]));target=f(rng.choice([0,1,12,300]));direction=rng.randrange(2);found=rng.randrange(2)
 source=dict(identity30=rng.choice([0x54abdf8c,0x6afe622f,0xcad37bd0]),leftHandTraffic=bool(i&1),delta=f(rng.choice([0,.025,.1,1])),distance2a4=f(rng.choice([0,3,50])),randomWord=rng.randrange(1,0xffffffff),elapsed=f(rng.choice([0,12])),position=[f(rng.choice([5,60,120])),f(rng.choice([-5,0,5])),f(rng.choice([0,3]))],direction=rng.choice([[1,0,0],[0,1,0],[40,4,0],[1,3,2]]),privateGraph=graph(),privateCurves=[[[0,0,0],[0,10,0],[0,20,0],[0,30,0]],[[0,-30,0],[0,-20,0],[0,-10,0],[0,0,0]]],privateSamples=[[f(3*(j+1))for j in range(10)]]*2,roadCurves=controls,roadSamples=samples,pathSlots=[0,2],styles=[dict(laneCount=3,width=3,offset=-4.5),dict(laneCount=2,width=4,offset=-4)],intervals=[dict(minimum=[0,.1,.2,0],maximum=[1,.8,.9,1])for _ in range(2)],transitionParameters=[[[f(.05*(lane+1))for lane in range(4)],[f(1-.05*(lane+1))for lane in range(4)]]for _ in range(2)],actor=dict(flags=flags,attribute34=f(2),currentSpeed=speed,targetSpeed=target,speedChange=f(rng.choice([0,.5,50])),field16c=f(4.1),field17c=f(rng.choice([0,.25,.9,1])),stopCountdown=f(5),stoppedTime=f(0),firstPath=first),parameter=f(rng.choice([0,.5,1])),nextParameter=f(rng.choice([-1,.5,1])),id=-1 if i%29==0 else ID,path=0,initialCurve=[[0,0,0],[5,2,0],[10,2,0],[15,0,0]],initialSamples=[f(1.5*(j+1))for j in range(10)],sceneExists=i%7!=0,sourceOwnerExists=i%11!=0,foundPath=found,foundParameter=f(rng.choice([0,.25,.9,1])),foundDirection=direction,viable=i%13!=0,initializedPath=found*2|direction,nextPath=rng.choice([-1,0,1,2,3]),admittedNextPath=rng.choice([-1,0,1,2,3]),controlByte=32 if i%3==0 else 8,front=3 if i%17==0 else-1,rear=4 if i%19==0 else-1,admit=i%23!=0,admittedPosition=[10,2,1]if i%5==0 else None)
 # Deleted road slots exercise re-selection without ever inventing a curve.
 if i%9==0:source['pathSlots'][0]=1
 setup(source)
 for j,n in enumerate([STOP,QV,source['path']]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x72e970,STOP,count=300000)
 except Exception as error:raise RuntimeError((i,hex(u.reg_read(UC_X86_REG_EIP)),calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original outbound movement did not finish',i,calls))
 expected=dict(calls=calls,flags=rd(ACTOR+0x40),currentSpeed=rf(ACTOR+0x15c),stopCountdown=rf(ACTOR+0x180),stoppedTime=rf(ACTOR+0x184),field17c=rf(ACTOR+0x17c),laneBias=rf(ACTOR+0x19c),laneBytes=list(u.mem_read(ACTOR+0x1d0,3)),firstPath=struct.unpack('<h',u.mem_read(ACTOR+0x9c,2))[0],nextPath=struct.unpack('<h',u.mem_read(ACTOR+0xa0,2))[0],elapsed=rf(C+0x58),queueIdentity=si(C+0x38),record=list(struct.unpack('<ffffi',u.mem_read(REC,20))),position=list(struct.unpack('<3f',u.mem_read(C+0x3c,12))),curve=[[rf(ACTOR+4+axis*16+j*4)for axis in range(3)]for j in range(4)],curveSamples=list(struct.unpack('<10f',u.mem_read(ACTOR+0x134,40))),randomWord=rd(0x1037954))
 cases.append(dict(input=source,expected=expected))
result=dict(format=1,routine='0072e970',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original body, speed integration, authored continuation, curve evaluation, lane cursor wrappers, spawn side, lane bounds, RNG and curve sampler execute unchanged. Actor/scene/graph accessors, source owner/enqueue, route-context/initialization, clearance, admission, release and removal have explicit controlled interfaces. Not normal-city or intercity traffic.',cases=cases)
text=json.dumps({**result,'cases':[]},indent=2).replace('"cases": []','"cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in cases)+'\n  ]');a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete outbound movement and transition-curve executions; admissions:',sum(any(c[0]=='admit'for c in r['expected']['calls'])for r in cases))
