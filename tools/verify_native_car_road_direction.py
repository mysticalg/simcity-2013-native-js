"""Compare full original ordinary direction, typed overrides and tie RNG."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-road-direction.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;CORE=H+0x800;CVT=H+0xc00;OWNER=H+0x1000;COMMON=H+0x1400;REG=H+0x2000;RVT=H+0x2400;TX=H+0x2800;SOURCE=H+0x2c00;PATHUNIT=H+0x3000;PROPS=H+0x3400;PVT=H+0x3800;PROP=H+0x3c00;GRAPH=H+0x4000;PATHS=H+0x4400;METADATA=H+0x4800;CONTEXT=H+0x5000;CTXVT=H+0x5400;FVAL=H+0x5800
S=0x10008000;STOP=0x40000000;ID=2;PATH=3;C=COMMON+ID*0x5c;GETTX=STOP+0x10;GETUNIT=STOP+0x20;GETPATH=STOP+0x30;GETPROP=STOP+0x40;CTXDIR=STOP+0x50;TXKEY=STOP+0x60
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
row={};calls=[];active_kind='missing'
def configure_property(kind):
 global active_kind
 active_kind=kind
 if kind in ['missing','null']:return
 typ=13 if kind=='wrongType'else 1;flags=0x10 if kind.startswith('array')else 0;value=1 if kind in ['true','arrayTrue']else 0
 w(PROP+0x10,flags|(typ<<16))
 if flags:w(PROP,PROP+0x20);w(PROP+0x14,1);w(PROP+0x20,value)
 else:w(PROP,value)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==GETTX:assert args(1)==[ID];calls.append(['source',ID]);value=TX;pop=1
 elif at==GETUNIT:
  assert args(1)==[TX+0x10];configure_property(row['sourceKind']);w(SOURCE+8,0 if active_kind=='null'else PROPS);value=SOURCE;pop=1
 elif at==GETPATH:
  assert args(1)==[0x1234];calls.append(['path',PATH]);configure_property(row['pathKind']);w(PATHUNIT+4,0 if active_kind=='null'else PROPS);value=PATHUNIT;pop=1
 elif at==GETPROP:
  key,out=args(2);assert key==0xdb74e1e;pop=2
  if active_kind!='missing':w(out,PROP);value=1
 elif at==CTXDIR:assert args(3)==[PATH,rd(S+16),0];calls.append(['direction',PATH,row['parameter'],0]);value=row['contextDirection'];pop=3
 elif at==TXKEY:assert args(1)==[ID];calls.append(['key',ID]);value=77;pop=1
 elif at==0x726cc0:
  context,key,path,direction,param,end,zero=args(7);assert [context,key,path,zero]==[CONTEXT,77,PATH,0];assert struct.unpack('<f',struct.pack('<I',param))[0]==row['parameter'];assert struct.unpack('<f',struct.pack('<I',end))[0]==1-direction
  calls.append(['cost',direction]);wf(FVAL,row['costs'][direction]);return
 elif at==0x60a370:
  path,out=args(2);assert path==PATH;calls.append(['curve',PATH]);pop=2;u.mem_write(out,struct.pack('<12f',*[row['controls'][i][axis]for axis in range(3)for i in range(4)]))
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETTX,GETUNIT,GETPATH,GETPROP,CTXDIR,TXKEY,0x726cc0,0x60a370]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
# A bounded external cost provider returns ST0 via a tiny emulated ABI stub.
# Only this private emulation mapping changes; installed/process bytes do not.
u.mem_write(0x726cc0,b'\xd9\x05'+struct.pack('<I',FVAL)+b'\xc2\x1c\x00')
float32=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
MAX=float32(3.4028234663852886e38);kinds=['missing','null','wrongType','false','true','arrayFalse','arrayTrue'];pairs=[[-1,-1],[0,1],[1,0],[.4,.4],[1,3],[3,1],[MAX,MAX],[0,.8]]
inputs=[]
for i,(src,path,direction,hand)in enumerate(itertools.product(kinds,kinds,[0,1,2],[False,True])):
 inputs.append(dict(sourceKind=src,pathKind=path,contextDirection=direction,leftHandTraffic=hand,seed=[1,0xffffffff][i%2],costs=list(map(float32,pairs[i%len(pairs)])),parameter=float32(.4),controls=[[0,0,0],[30,70,5],[90,-20,8],[120,0,0]],sourcePosition=[50,20,3]))
cases=[]
for row in inputs:
 calls=[];u.mem_write(H,bytes(0x10000));w(H,VT);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x1d4,GETTX);w(CVT+0x8c,GETUNIT);w(H+0x48,REG);w(REG,RVT);w(RVT+0x98,GETPATH);w(PROPS,PVT);w(PVT+0x28,GETPROP);w(CONTEXT,CTXVT);w(CTXVT+0x18,CTXDIR);w(VT+0x64,TXKEY)
 w(H+0xc,OWNER);w(OWNER+0x14,COMMON);u.mem_write(C+0x3c,struct.pack('<3f',*row['sourcePosition']));u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]));w(H+0xa4,GRAPH);w(GRAPH+0x7c,PATHS);w(GRAPH+0xd0,METADATA);w(PATHS+PATH*28+0x18,0);w(METADATA,0x1234);w(0xe7ad80,row['seed'])
 u.mem_write(S,struct.pack('<IIIIf',STOP,CONTEXT,ID,PATH,row['parameter']));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x7278d0,STOP,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original ordinary direction did not finish')
 cases.append(dict(input=row,expected=dict(direction=u.reg_read(UC_X86_REG_EAX),randomWord=rd(0xe7ad80),calls=calls)))
result=dict(format=1,routine='007278d0',sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,unhookedRoutines=['0040b990','0083bbd0','00624b10','00928fe0'],scope='Complete ordinary direction, scalar/array typed Boolean overrides, directed-cost comparison and original tie RNG. Route context direction and directed costs remain explicit providers; no live journey claim.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original ordinary direction cases')
