"""Execute complete original initial road entry with actual RNG and curve sampling."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-road-entry.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;CORE=H+0x800;CVT=H+0xc00;OWNER=H+0x1000;COMMON=H+0x1400;ACTOR=H+0x3000;PROFILES=H+0x4000;STYLES=H+0x5000;PATHS=H+0x6000;CONTEXT=H+0x7000;GRAPH=H+0x8000
S=0x10008000;STOP=0x40000000;ID=2;PATH=3;C=COMMON+ID*0x5c
GETACTOR=0x728e30;VIABLE=STOP+0x10;CONTEXTGET=STOP+0x20;DIRECTION=STOP+0x30;PREPARE=STOP+0x40;REFERENCE=STOP+0x50;RESOLVE=STOP+0x60;REFRESH=STOP+0x70;SWEEP=STOP+0x80
CTXVT=H+0x8400;FORWARD=H+0x8500;REVERSE=H+0x8600;CANDIDATES=H+0x2000;SHAPES=H+0x9000
row={};calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
def record(at):
 values=list(struct.unpack('<4fI',u.mem_read(at,20)));return dict(zip(['previousParameter','nextParameter','previousLane','nextLane','agentId'],values))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==GETACTOR:assert rd(args(1)[0])==ID;calls.append(['actor',ID]);pop=1;value=ACTOR
 elif at==VIABLE:
  actor,path,parameter,common=args(4);assert actor==ACTOR and common==C
  calls.append(['viable']);pop=4;value=row['viable']
  if value:w(path,PATH);wf(parameter,row['parameter'])
 elif at==CONTEXTGET:
  assert args(2)==[5,1];calls.append(['context',5,True]);pop=2;value=CONTEXT
 elif at==0x610040:
  pos,path,parameter,radius,mask,null,zero,one=args(8);assert pos==C+0x3c and mask==CONTEXT+0x38 and [null,zero,one]==[0,0,1]
  calls.append(['nearest']);pop=8;value=row['nearest']
  if value:w(path,PATH);wf(parameter,row['parameter'])
 elif at==DIRECTION:
  context,identity,path,param=args(4);assert [context,identity,path]==[CONTEXT,ID,PATH];assert struct.unpack('<f',struct.pack('<I',param))[0]==row['parameter'];calls.append(['direction',ID,PATH,row['parameter']]);pop=4;value=row['direction']
 elif at==PREPARE:assert args(2)==[ID,0xffffffff];calls.append(['prepare',ID,-1]);pop=2
 elif at==REFERENCE:
  out,identity=args(2);assert identity==ID;w(out,ID);w(out+4,123);calls.append(['reference',ID]);pop=2
 elif at==RESOLVE:assert rd(args(1)[0])==ID;calls.append(['resolve',ID]);pop=1;value=ID if row['referenceValid']else -1
 elif at==REFRESH:assert args(1)==[CONTEXT];calls.append(['refresh']);pop=1
 elif at==SWEEP:assert args(1)==[2000];calls.append(['sweep',2000]);pop=1
 elif at==0x60a370:
  path,out=args(2);assert path==PATH;calls.append(['curve',PATH]);pop=2
  u.mem_write(out,struct.pack('<12f',*[row['controls'][i][axis]for axis in range(3)for i in range(4)]))
 elif at==0x7294b0:
  actor,common,rec,path,direction,one=args(6);assert [actor,common,path,one]==[ACTOR,C,PATH,1];calls.append(['route',record(rec),path,direction,one]);pop=6;value=row['route']
 elif at==0x7270f0:
  queue,rec,actor,path=args(4);assert actor==ACTOR and path==PATH;direction=(queue-(PROFILES+PATH*56+0x18))//16;assert direction in [0,1]
  calls.append(['enqueue',record(rec),path,direction]);pop=4
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETACTOR,VIABLE,CONTEXTGET,0x610040,DIRECTION,PREPARE,REFERENCE,RESOLVE,REFRESH,SWEEP,0x60a370,0x7294b0,0x7270f0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
curves=[[[0,0,0],[30,70,5],[90,-20,8],[120,0,0]],[[0,0,0],[40,0,0],[80,0,0],[120,0,0]]]
inputs=[]
for lanes,flags,spawn,valid,route,viable,seed in itertools.product([0,1,3],[0,8],[False,True],[False,True],[False,True],[False,True],[1,0xffffffff]):
 inputs.append(dict(laneCount=lanes,pathFlags=flags,spawn=spawn,referenceValid=valid,route=route,viable=viable,nearest=True,seed=seed,styleIndex=1,direction=1,parameter=struct.unpack('<f',struct.pack('<f',.4))[0],variation=struct.unpack('<f',struct.pack('<f',.3))[0],controls=curves[int(spawn)],sourcePosition=[50,20,3],leftHandTraffic=bool(seed&2)))
for style,viable,nearest in itertools.product([-1,3],[False,True],[False,True]):
 inputs.append(dict(inputs[0],styleIndex=style,viable=viable,nearest=nearest))
for i in range(8):inputs.append(dict(inputs[i],viable=False,nearest=False))
for spawn,route,reachable,nearest in itertools.product([False,True],repeat=4):inputs.append(dict(inputs[0],spawn=spawn,route=route,laneCount=3,nearest=nearest,useNativeViability=True,reachable=reachable))
cases=[]
for row in inputs:
 calls=[];u.mem_write(H,bytes(0x10000));w(H,VT);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x44,CORE);w(CORE,CVT)
 for off,fn in [(0xcc,VIABLE),(0xf4,CONTEXTGET),(0x160,DIRECTION),(0x11c,PREPARE)]:w(VT+off,fn)
 if row.get('useNativeViability'):
  w(VT+0xcc,0x71edb0);w(VT+0xa4,REFRESH);w(CONTEXT,CTXVT);w(CTXVT+8,SWEEP);w(CONTEXT+0x30,1);w(CONTEXT+0xcc,FORWARD);w(CONTEXT+0xdc,REVERSE);wf(FORWARD+PATH*16+8,0 if row['reachable']else 3.4028234663852886e38);wf(REVERSE+PATH*16+8,3.4028234663852886e38);w(H+0x158,SHAPES);w(CANDIDATES,5);w(C+0xc,CANDIDATES);w(C+0x10,CANDIDATES+4);w(C+0x34,0)
 w(CVT+0x1d8,REFERENCE);w(CVT+0x1dc,RESOLVE);w(H+0xa4,GRAPH);w(H+0xa8,STYLES);w(H+0xac,STYLES+3*32);w(H+0x110,PROFILES);w(H+0x21c,PATHS);wf(H+0xd0,100);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]))
 w(PROFILES+PATH*56+0x14,row['styleIndex']);w(STYLES+32+4,row['laneCount']);wf(STYLES+32+0xc,row['variation']);u.mem_write(PATHS+PATH*0x4c+0x48,bytes([row['pathFlags']]))
 w(C+0x30,5);w(C+0x38,-1);u.mem_write(C+0x3c,struct.pack('<3f',*row['sourcePosition']));u.mem_write(C+0x48,struct.pack('<3f',7,8,9));wf(ACTOR+0x19c,.25);wf(ACTOR+0x78,11);wf(CONTEXT+0x78,17);u.mem_write(ACTOR+0x1d0,bytes([5,6,7]));w(0x1037954,row['seed'])
 u.mem_write(S,struct.pack('<III',STOP,ID,int(row['spawn'])));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x72a870,STOP,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original initial road entry did not finish')
 expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),calls=calls,common=dict(sinkIndex=5,queueIdentity=si(C+0x38),position=list(struct.unpack('<3f',u.mem_read(C+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(C+0x48,12)))),actor=dict(laneBias=rf(ACTOR+0x19c),distance78=rf(ACTOR+0x78),laneBytes=list(u.mem_read(ACTOR+0x1d0,3))),context=dict(distance78=rf(CONTEXT+0x78)),randomWord=rd(0x1037954))
 cases.append(dict(input=row,expected=expected))
result=dict(format=1,routine='0072a870',unhookedRoutines=['0083bbd0','00624b10','0071da20','00929010','00928fe0','004106d0'],combinedContextSearchCases=16,sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,scope='Complete initial road-entry control, native curve pose/direction and both native RNG paths, including preserved failure writes. Sixteen cases also execute complete 0071edb0 context search without intercepting it. Nearest query, ordinary directed-cost choice, actor/reference consumers, route-cache initialization and scene-aware insertion are explicit providers.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original initial-road-entry cases')
