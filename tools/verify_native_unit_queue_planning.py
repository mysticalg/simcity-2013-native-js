"""Execute original private queue obstruction and complete unit planning control."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-queue-planning.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x30000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;OWNER=P+0x800;COMMON=P+0x1000;ID=7;C=COMMON+ID*0x5c;ACTORS=P+0x2000;ACTOR=ACTORS+ID*512;REC=P+0x4000;SOURCE=P+0x4400;ROWS=P+0x4800;SCENE=P+0x5000;GRAPH=SCENE+4;PATHS=P+0x7000;SAMPLES=P+0x8000;QUEUES=P+0xa000;UNIT=P+0xe000;CORE=P+0xe800;CVT=P+0xec00;TX=P+0xf000;REG=P+0xf400;RVT=P+0xf800;SINK=P+0xfc00;OUT=P+0x10000;QUEUEV=P+0x10400;S=0x10008000;STOP=0x40000000;STORE=STOP+0x100;LOAD_OBSTRUCTION=STOP+0x200;GETTX=STOP+0x10;GETINDEX=STOP+0x20;GETSINK=STOP+0x30;REMOVE=STOP+0x40
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT)+b'\xc3');u.mem_write(LOAD_OBSTRUCTION,b'\xd9\x05'+struct.pack('<I',OUT)+b'\xc2\x1c\x00')
state={};f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];MAX=f(3.4028234663852886e38)
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def af(identity):return ACTORS+identity*512
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+4*i);pop=0;value=0;row=state['input'];calls=state['calls']
 if at==0x728e30:
  identity=si(arg(0));value=af(identity);pop=1
  if state['mode']=='planning':assert identity==ID;calls.append(['actor',identity])
 elif at==0x6d1a00:
  definition=row.get('sourceDefinition48',77);instance=row.get('sourceInstance54',9);assert [arg(i)for i in range(3)]==[UNIT,definition&0xffffffff,instance&0xffffffff];calls.append(['scene',definition,instance]);value=SCENE if row['sceneExists']else 0;pop=3
 elif at==0x72e2c0:
  assert [arg(i)for i in range(3)]==[REC,row['path']&0xffffffff,row['direction']];calls.append(['prepare',row['path'],row['direction']]);pop=3
  if row['dropRecord']:w(REC+16,-1)
 elif at==0x72d830:
  if state['mode']=='obstruction':return
  assert [arg(i)for i in range(7)]==[ACTOR,SOURCE,SCENE,REC,UNIT,row['path'],row['direction']];calls.append(['obstruction',row['path'],row['direction']]);fw(OUT,row['obstruction']);uc.reg_write(UC_X86_REG_EIP,LOAD_OBSTRUCTION);return
 elif at==0x722130:assert [arg(i)for i in range(3)]==[ACTOR,C,ID];calls.append(['arrival',ID]);value=row['arrival'];pop=3
 elif at==0x727ac0:
  assert [arg(i)for i in range(3)]==[ACTOR,SOURCE,ID];calls.append(['wait',ID]);w(ACTOR+0x40,rd(ACTOR+0x40)|0x04000000);u.mem_write(C+0x3c,struct.pack('<3f',0,0,-100000));state['waiting'].append(ID);pop=3
 elif at==REMOVE:assert arg(0)==ID;calls.append(['remove',ID]);pop=1
 elif at==GETTX:assert arg(0)==ID;value=TX;pop=1
 elif at==GETINDEX:assert arg(0)==TX+16;calls.append(['unitIndex',ID,16]);value=row['unitIndex'];pop=1
 elif at==0x6be3a0:assert arg(0)==row['unitIndex'];calls.append(['visualUnit',row['unitIndex']]);value=UNIT if row['visualExists']else 0;pop=1
 elif at==GETSINK:assert arg(0)==0;calls.append(['sink',0]);value=SINK;pop=1
 elif at==0x7b70b0:assert arg(0)==0x1bb6f93b;calls.append(['consume',0x1bb6f93b]);value=row['spawnConsumed'];pop=3
 elif at==0x72c790:assert [arg(i)for i in range(3)]==[REC,row['path'],row['direction']];calls.append(['curve',row['path'],row['direction']]);value=row['curveWorks'];pop=3
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x728e30,0x6d1a00,0x72e2c0,0x72d830,0x722130,0x727ac0,REMOVE,GETTX,GETINDEX,0x6be3a0,GETSINK,0x7b70b0,0x72c790]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,args,fp=False):
 for i,n in enumerate([STORE if fp else STOP,*args,STOP]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(address,STOP,count=200000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),state['input'],state['calls']))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original unit queue routine did not finish')
 return rf(OUT)if fp else None
def setup(row,mode):
 state.clear();state.update(input=row,mode=mode,calls=[],waiting=[]);u.mem_write(P,bytes(0x30000));w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x1d4,GETTX);w(CVT+0x88,GETINDEX);w(CVT+0x1ec,REMOVE);w(H+0x48,REG);w(REG,RVT);w(RVT+0xbc,GETSINK);w(SINK+8,0x1bb6f93b)
 fw(H+0x29c,row.get('delta',.1));fw(H+0x2a4,row['distance2a4']);fw(C+0x54,row.get('maxSpeed',12));w(C+0x30,0);u.mem_write(C+0x3c,struct.pack('<3f',11,22,33))
 actor=row['actor'];w(ACTOR+0x40,actor['flags']);w(ACTOR+0x48,row.get('sourceDefinition48',77));w(ACTOR+0x54,row.get('sourceInstance54',9))
 for off,key in [(0x34,'attribute34'),(0x38,'attribute38'),(0x3c,'inverse38'),(0x15c,'currentSpeed'),(0x160,'targetSpeed'),(0x164,'field164'),(0x168,'speedChange'),(0x16c,'field16c'),(0x174,'stopDistance174')]:fw(ACTOR+off,actor.get(key,0))
 u.mem_write(ACTOR+0x1d0,bytes(actor['laneBytes']));u.mem_write(REC,struct.pack('<ffffI',row['parameter'],row['parameter'],.5,.5,ID));w(QUEUEV,REC);w(QUEUEV+4,REC+20);w(QUEUEV+8,REC+1024);w(SOURCE,ROWS)
 g=row['graph'];tables=row['pathSamples'];w(GRAPH+0x7c,PATHS);w(SCENE+0x108c,SAMPLES);w(SCENE+0x1090,SAMPLES+40*len(tables))
 for path,record in enumerate(g['paths']):u.mem_write(PATHS+path*28,struct.pack('<7i',*record['nodes'],-1,-1,*record['ringNext'],record['nodeRecord']))
 for path,table in enumerate(tables):u.mem_write(SAMPLES+path*40,struct.pack('<10f',*table))
 for path in range(len(g['paths'])):
  for direction in [0,1]:
   queue=row.get('queues',{}).get(str(path*2+direction),[]);at=ROWS+path*36+direction*16;data=QUEUES+(path*2+direction)*512;w(at,data);w(at+4,data+20*len(queue))
   for j,record in enumerate(queue):u.mem_write(data+j*20,struct.pack('<5I',*record))
 for identity,other in row.get('others',{}).items():fw(af(int(identity))+0x170,other['field170']);u.mem_write(af(int(identity))+0x1d0,bytes([0,0,other['laneByte']]))
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
base=Path(__file__).resolve().parents[1];graphs=[r['input']for r in json.loads((base/'tests/fixtures/native-unit-exit-stop-distance.json').read_text())['cases'][::64]];rng=random.Random(0x72f5f0);obstruction=[]
for i in range(384):
 g=graphs[i%len(graphs)];actor=dict(flags=rng.choice([0,4,0x02000000,0x02000004]),field164=f(rng.choice([0,.125,3,25,1000])),stopDistance174=f(rng.choice([-5,0,30])),field16c=f(rng.choice([0,4.135371])),laneBytes=[0,0,rng.choice([0,1,255])]);queues={};others={str(identity):dict(field170=f(rng.choice([-4,-1.77,0,2])),laneByte=rng.choice([0,1,255]))for identity in range(3,6)}
 for path in range(len(g['graph']['paths'])):
  for direction in [0,1]:queues[str(path*2+direction)]=[[bits(f(rng.choice([0,.125,.5,.75,1]))),0,0,0,rng.choice([3,4,5,7,0xffffffff])]for _ in range(rng.randrange(3))]
 row=dict(graph=g['graph'],pathSamples=g['pathSamples'],actor=actor,queues=queues,others=others,path=rng.randrange(len(g['pathSamples'])),direction=i&1,parameter=f(rng.choice([0,.25,.5,1])),distance2a4=f(rng.choice([0,3])))
 setup(row,'obstruction');obstruction.append(dict(input=row,expected=run(0x72d830,[ACTOR,SOURCE,SCENE,REC,0,row['path'],row['direction']],True)))
planning=[]
for i in range(384):
 g=graphs[i%len(graphs)];actor=dict(flags=rng.choice([0,2,4,1<<11,0x02000000,0x02000002,0x02000004]),field164=f(rng.choice([0,3,25,1000])),field16c=f(rng.choice([0,4.135371])),stopDistance174=f(rng.choice([-5,0,30])),laneBytes=[0,0,0],currentSpeed=f(rng.choice([0,.1,12,50])),targetSpeed=f(7),speedChange=f(8),attribute34=f(rng.choice([0,50,1000])),attribute38=f(rng.choice([0,50,1800])),inverse38=f(rng.choice([.0005,.02])))
 row=dict(graph=g['graph'],pathSamples=g['pathSamples'],actor=actor,path=rng.choice([-1,len(g['pathSamples']),rng.randrange(len(g['pathSamples']))]),direction=i&1,parameter=f(rng.choice([0,.5,1])),distance2a4=3,delta=f(rng.choice([0,.1,.025])),maxSpeed=f(rng.choice([6,12,30])),sceneExists=i%11!=0,dropRecord=i%17==0,obstruction=f(rng.choice([MAX,-5,0,3,50])),arrival=bool(i&4),unitIndex=7 if i%3 else-1,visualExists=bool(i&8),spawnConsumed=bool(i&16),curveWorks=bool(i&32))
 row['sourceDefinition48']=-1 if i%23==0 else 77;row['sourceInstance54']=-1 if i%29==0 else 9
 if row['sourceDefinition48']<0 or row['sourceInstance54']<0:row['sceneExists']=False
 setup(row,'planning');run(0x72f5f0,[QUEUEV,SOURCE,UNIT,row['path'],row['direction']]);planning.append(dict(input=row,expected=dict(calls=state['calls'],flags=rd(ACTOR+0x40),currentSpeed=rf(ACTOR+0x15c),targetSpeed=rf(ACTOR+0x160),speedChange=rf(ACTOR+0x168),stopDistance174=rf(ACTOR+0x174),agentId=si(REC+16),parameters=[rf(REC),rf(REC+4)],position=list(struct.unpack('<3f',u.mem_read(C+0x3c,12))),waiting=state['waiting'])))
result=dict(format=1,obstructionRoutine='0072d830',planningRoutine='0072f5f0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Full original obstruction executions restricted to the ordinary private-graph branch with original blocker/lane/ring bodies unhooked; actual actor lookup is explicit. Complete planner control/arithmetic with preparation, obstruction, scene lifetime, optional spawn/curve, arrival, waiting and removal interfaces supplied; exit lookahead executes unchanged. Not a live city or completed road merge.',obstructionCases=obstruction,planningCases=planning)
text=json.dumps({**result,'obstructionCases':[],'planningCases':[]},indent=2)
for key in ['obstructionCases','planningCases']:text=text.replace('"'+key+'": []','"'+key+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in result[key])+'\n  ]')
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(obstruction),'private obstruction and',len(planning),'complete planning-control executions')
