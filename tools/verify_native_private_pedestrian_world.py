"""Execute original private queue preparation/compaction/move phases and owned traversal."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-private-pedestrian-world.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha=hashlib.sha256(code).hexdigest();dsha=hashlib.sha256(data).hexdigest()
if sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39' or dsha not in {'98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868','b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
H=0x30000000;BUCKET=H+0x1000;SRC=H+0x1100;SRCEND=H+0x1200;ROWS=H+0x2000;QUEUES=H+0x3000;AB=H+0x5000;AN=H+0x6000;AE=H+0x8000;COMMON=H+0x9000;OWNER=H+0x9800;CORE=H+0xa000;VT=H+0xa400;LIB=H+0xb000;SCENE=H+0xb800;ITER=H+0xc000;S=0x10008000;STOP=0x40000000;VALID=STOP+16;REMOVE=STOP+32;POSITION=STOP+48;FRET=STOP+0x100;FVAL=STOP+0x200
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def node(id):return AN+id*512
def actor(id):return node(id)+4
def qv(path,direction):return ROWS+path*36+direction*16
def qs(path,direction):return QUEUES+(path*2+direction)*512
def current(id):
 at=actor(id);encoded=si(at+0x88);return qs(encoded>>1,encoded&1)+si(at+0x6c)*20
row={};calls=[];steps={}
u.mem_write(FRET,b'\xd9\x05'+struct.pack('<I',FVAL)+b'\xc2\x10\x00')
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0
 if at==VALID:calls.append(['valid',arg(0)]);value=1;pop=1
 elif at==REMOVE:calls.append(['release',arg(0)]);pop=1
 elif at==0x401270:calls.append(['free',rd(arg(0))]);pop=0
 elif at==POSITION:calls.append(['position',arg(0)]);value=H+0xd000+arg(0)*64;pop=1
 elif at==0x6d1fc0:calls.append(['scene',rd(arg(0)),arg(1),arg(2)]);value=0 if row['missingScene']else SCENE;pop=3
 elif at==0x73dda0:
  out=arg(0);identity=rd(arg(1));w(out,node(identity)if str(identity)in row['actors']else AE);w(out+4,AB+identity*4);value=out;pop=2
 elif at==0x42f6e0:
  out=arg(0);key=rd(arg(1));w(out,SRC if key==7 else SRCEND);w(out+4,BUCKET);value=out;pop=2
 elif at==0x73f840:
  identity=rd(arg(0)-4);value=current(identity);pop=1
 elif at==0x83bd20:calls.append(['expired',arg(0)]);value=row['keepExpired'];pop=1
 elif at==0x83c850:
  identity=rd(arg(0)-4);calls.append(['sink',arg(1)]);u.mem_write(arg(0)+0x5c,bytes([row['sinkByte']]));pop=2
 else:
  assert at==0x74e0c0;identity=rd(arg(2)-4);elapsed=rf(sp+16);calls.append(['step',identity,elapsed,si(arg(2)+0x6c)]);stage=steps.get(identity,0);steps[identity]=stage+1;remaining=f(elapsed*.25)if stage==0 and row['repeat']else 0;fw(FVAL,remaining);uc.reg_write(UC_X86_REG_EIP,FRET);return
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[VALID,REMOVE,POSITION,0x401270,0x6d1fc0,0x73dda0,0x42f6e0,0x73f840,0x83bd20,0x83c850,0x74e0c0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,args=[]):
 for j,n in enumerate([STOP,*args]):w(S+j*4,n)
 uc=u;uc.reg_write(UC_X86_REG_ECX,H);uc.reg_write(UC_X86_REG_ESP,S);uc.emu_start(address,STOP,count=100000)
 if uc.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original private world phase did not return')
cases=[]
for i in range(128):
 rows=[dict(queues=[[[0,0,0,0,0],[0,0,0,0,5],[0,0,0,0,0xffffffff]],[[0,0,0,0,1],[0,0,0,0,3]]]),dict(queues=[[],[]])]
 actors={str(id):dict(flags=(0x1000000 if id==0 else 0x4000000)|0x101|0x10000000,queueIndex6c=-1,encodedPath88=0 if id==0 else 1,field130=0,field134=1,target44=-1,sourceReference=[7,19],sourceDefinition48=10,sourceInstance54=0,field12c=0,field154=42,field158=3,flag5c=0)for id in[0,1,5]}
 commons={str(id):dict(elapsed=f(.02*id),lifetime=f(.05 if i%4==0 else 1000),sinkIndex=0)for id in[0,1,5]};delta=f(0 if i%13==0 else .125)
 row=dict(rows=rows,actors=actors,commons=commons,commonCount=4,missingScene=i%11==0,keepExpired=bool(i&1),sinkByte=i,repeat=bool(i&2),delta=delta);calls=[];steps={};u.mem_write(H,bytes(0x20000))
 w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(OWNER+0x18,COMMON+4*0x5c);w(H+0x44,CORE);w(CORE,VT);w(VT+0x124,VALID);w(H,VT);w(VT+0x114,REMOVE);w(H+0xdc,LIB);w(H+0x16c,BUCKET);w(H+0x170,1);w(BUCKET,SRC);w(BUCKET+4,SRCEND);w(SRC,7);w(SRC+4,ROWS);w(SRC+8,ROWS+len(rows)*36);w(SRC+0x34,3);w(H+0x1d4,AB);w(H+0x1d8,8);w(AB+32,AE);w(H+0x28c,-1)
 for path,r in enumerate(rows):
  for direction,records in enumerate(r['queues']):
   w(qv(path,direction),qs(path,direction));w(qv(path,direction)+4,qs(path,direction)+20*len(records));w(qv(path,direction)+8,qs(path,direction)+256)
   for j,words in enumerate(records):u.mem_write(qs(path,direction)+j*20,struct.pack('<5I',*words))
 for key,entry in actors.items():
  id=int(key);at=actor(id);w(AB+id*4,node(id));w(node(id),id)
  for offset,name in[(0x40,'flags'),(0x44,'target44'),(0x48,'sourceDefinition48'),(0x54,'sourceInstance54'),(0x6c,'queueIndex6c'),(0x88,'encodedPath88'),(0x12c,'field12c'),(0x130,'field130'),(0x134,'field134'),(0x154,'field154'),(0x158,'field158')]:w(at+offset,entry[name])
  w(at+0x4c,7);w(at+0x50,19);fw(COMMON+id*0x5c,commons[key]['lifetime']);fw(COMMON+id*0x5c+0x58,commons[key]['elapsed']);w(COMMON+id*0x5c+0x30,0)
 run(0x7478e0);run(0x7490e0);run(0x74e690,[struct.unpack('<I',struct.pack('<f',delta))[0]])
 outputActors={key:dict(flags=rd(actor(int(key))+0x40),queueIndex6c=si(actor(int(key))+0x6c),field154=si(actor(int(key))+0x154),field158=si(actor(int(key))+0x158),flag5c=u.mem_read(actor(int(key))+0x5c,1)[0])for key in actors}
 outputQueues=[]
 for path in range(len(rows)):outputQueues.append([[list(struct.unpack('<5I',u.mem_read(at,20)))for at in range(rd(qv(path,direction)),rd(qv(path,direction)+4),20)]for direction in[0,1]])
 cases.append(dict(input=row,expected=dict(actors=outputActors,elapsed={key:rf(COMMON+int(key)*0x5c+0x58)for key in actors},queues=outputQueues,calls=[*calls])))
erasures=[]
for i in range(64):
 u.mem_write(H,bytes(0x20000));calls=[];keys=[0,1,4,5,9];buckets={j:[key for key in keys if key%4==j]for j in range(4)};w(H+0x1d4,AB);w(H+0x1d8,4);w(H+0x1dc,len(keys));w(AB+16,AE);w(H+0x28c,i%12)
 for bucket,items in buckets.items():
  w(AB+bucket*4,node(items[0])if items else 0)
  for j,key in enumerate(items):w(node(key),key);w(node(key)+0x160,node(items[j+1])if j+1<len(items)else 0)
 target=i%12;run(0x73e9e0,[target]);remaining=[]
 for bucket in range(4):
  entry=rd(AB+bucket*4)
  while entry:remaining.append(rd(entry));entry=rd(entry+0x160)
 erasures.append(dict(keys=keys,target=target,expected=dict(keys=sorted(remaining),count=rd(H+0x1dc),lookupId=si(H+0x28c),freed=[call[1]for call in calls])))
u.mem_write(S-256,bytes([0xa5])*512);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x730329,0x730358,count=1000)
fresh=dict(vectorWords=[list(struct.unpack('<3I',u.mem_read(S+offset,12)))for offset in[0x14,0x24,0x34]],motionMode=si(S+0x44))
primitives=[]
for i in range(256):
 u.mem_write(H,bytes(0x20000));calls=[];metadata=[]
 for j in range(i%9):
  kind=[0x5070da2d,0xea357d4c,0x9e705c66,0x12345678][(i+j*3)%4];radius=f([.1,.5,2,100][(i+j)%4]);metadata.append([j%4,kind,0,struct.unpack('<I',struct.pack('<f',radius))[0]])
 w(ROWS,H+0xe000);w(ROWS+4,H+0xe000+len(metadata)*16)
 for j,entry in enumerate(metadata):u.mem_write(H+0xe000+j*16,struct.pack('<4I',*entry))
 run(0x738830,[actor(0),ROWS]);profile=u.reg_read(UC_X86_REG_EAX)
 private=bool(i&1);reference=[7 if i%3 else 8,19];mode=i%6-1
 w(H+0x16c,BUCKET);w(H+0x170,1);w(BUCKET+4,SRCEND);w(SRC+0x34,mode);w(actor(0)+0x40,0x5000000 if private else 0);w(actor(0)+0x4c,reference[0]);run(0x73ea30,[actor(0)]);actualMode=u.reg_read(UC_X86_REG_EAX);actualMode=actualMode if actualMode<0x80000000 else actualMode-0x100000000
 position=[f(i%5),f(i%7),f(i%3)];points=[[f(position[0]+j*.3),f(position[1]-j*.25),f(position[2]+j*.1)]for j in range(4)]
 w(H+0x44,CORE);w(CORE,VT);w(VT+0x128,POSITION);w(actor(0)+0x130,i%4);fw(actor(0)+0x144,1.2);u.mem_write(COMMON+0x3c,struct.pack('<3f',*position))
 for j,point in enumerate(points):u.mem_write(H+0xd000+j*64+0x28,struct.pack('<3f',*point))
 calls=[];run(0x7388a0,[COMMON,actor(0),ROWS]);primitives.append(dict(input=dict(metadata=metadata,private=private,reference=reference,motionMode=mode,position=position,points=points,actorProfile=i%4,maxSpeed=f(1.2)),expected=dict(profile=profile,motionMode=actualMode,maxSpeed=rf(actor(0)+0x144),calls=[*calls])))
result=dict(format=1,sourceCodeSha256=sha,sourceReadOnlySha256=dsha,routines=['007478e0','007490e0','0073ea90','0074e690','00743020','00742f40','00744c30','007388a0','00730329..00730358','00738830','0073ea30','0073e9e0','0073dd20'],scope='Complete unchanged private profile/compaction/move phase composition for ordinary attached records, including actual queue guards, common lifetime writes and744C30 pre-step flags. Scene/hash/lifetime/step services are explicit original interfaces;74E0C0 numeric and steering consumers have separate whole-source proofs. Additional whole profile/mode/stop and actor-hash deletion primitives and original fresh-source initializer fragment preserve original ownership.',erasures=erasures,fresh=fresh,primitives=primitives,cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original private world phase compositions')
