"""Execute complete original ordered car candidate-context viability search."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-viable-road.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;UNITS=H+0x800;UVT=H+0xc00;COMMON=H+0x1000;ACTOR=H+0x1400;CANDIDATES=H+0x1800;SHAPES=H+0x1c00;CONTEXTS=H+0x2000;CTXVT=H+0x4000;FORWARD=H+0x5000;REVERSE=H+0x6000;SINK=H+0x7000;PROPS=H+0x7400;PVT=H+0x7800;PROP=H+0x7c00;VALUE=H+0x7f00
S=0x10008000;STOP=0x40000000;OUT=H+0x8000;PARAM=OUT+4;PATH=3;CONTEXTGET=STOP+0x10;REFRESH=STOP+0x20;SWEEP=STOP+0x30;GETSINK=STOP+0x40;GETPROP=STOP+0x50
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
row={};calls=[];current=-1
def hook(uc,at,size,data):
 global current
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==CONTEXTGET:
  current,flag=args(2);assert flag==1;calls.append(['context',current,True]);pop=2;value=CONTEXTS+current*0x200 if row['contexts'][current]['exists']else 0
 elif at==0x610040:
  pos,path,parameter,radius,mask,null,zero,one=args(8);assert pos==COMMON+0x3c and mask==CONTEXTS+current*0x200+0x38;calls.append(['nearest',current]);pop=8;value=row['contexts'][current]['nearest']
  if value:w(path,PATH);wf(parameter,.25)
 elif at==REFRESH:
  assert args(1)==[CONTEXTS+current*0x200];assert bytes(u.mem_read(args(1)[0]+0x105,1))==b'\x01';calls.append(['refresh',current]);pop=1
 elif at==GETSINK:
  assert args(1)==[current];calls.append(['empty',current]);pop=1;value=SINK
  kind=row['contexts'][current]['override'];w(SINK+4,0 if kind=='missing'else PROPS);u.mem_write(PROP+0x12,struct.pack('<H',3 if kind=='wrongType'else 1));u.mem_write(VALUE,bytes([int(kind=='true')]))
 elif at==GETPROP:
  key,out=args(2);assert key==0xfb57fcb;w(out,PROP);value=1;pop=2
 elif at==0x40b990:assert uc.reg_read(UC_X86_REG_ECX)==PROP;value=VALUE
 elif at==SWEEP:assert args(1)==[2000];assert uc.reg_read(UC_X86_REG_ECX)==CONTEXTS+current*0x200;calls.append(['sweep',current,2000]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [CONTEXTGET,0x610040,REFRESH,GETSINK,GETPROP,0x40b990,SWEEP]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
MAX=struct.unpack('<f',bytes.fromhex('ffff7f7f'))[0]
rng=random.Random(0x71edb0);inputs=[]
for i in range(300):
 contexts=[dict(exists=bool(rng.randrange(4)),nearest=bool(rng.randrange(3)),capacity=rng.choice([-1,0,0,2]),override=rng.choice(['missing','wrongType','false','true']),costs=rng.choice([[MAX,MAX],[3,MAX],[MAX,4],[3,4]]))for _ in range(3)]
 inputs.append(dict(candidates=rng.sample([0,1,2],rng.randrange(4)),contexts=contexts,competition=rng.choice([0,1,255]),candidateIndex58=rng.choice([-1,0,1,3])))
cases=[]
for row in inputs:
 calls=[];current=-1;u.mem_write(H,bytes(0x10000));w(H,VT);w(H+0x48,UNITS);w(UNITS,UVT);w(UVT+0xbc,GETSINK);w(PROPS,PVT);w(PVT+0x28,GETPROP);w(VT+0xf4,CONTEXTGET);w(VT+0xa4,REFRESH);w(CTXVT+8,SWEEP);wf(H+0xd0,100);w(H+0x158,SHAPES);u.mem_write(SHAPES+0x38,bytes([row['competition']]))
 w(COMMON+0xc,CANDIDATES);w(COMMON+0x10,CANDIDATES+len(row['candidates'])*4);w(COMMON+0x30,7);w(COMMON+0x34,0);w(ACTOR+0x58,row['candidateIndex58']);w(OUT,-1);wf(PARAM,0)
 for i,sink in enumerate(row['candidates']):w(CANDIDATES+i*4,sink)
 for i,ctx in enumerate(row['contexts']):
  at=CONTEXTS+i*0x200;w(at,CTXVT);w(at+0x30,ctx['capacity']);u.mem_write(at+0x105,b'\x02');w(at+0xcc,FORWARD+i*0x100);w(at+0xdc,REVERSE+i*0x100);wf(FORWARD+i*0x100+PATH*16+8,ctx['costs'][0]);wf(REVERSE+i*0x100+PATH*16+8,ctx['costs'][1])
 u.mem_write(S,struct.pack('<5I',STOP,ACTOR,OUT,PARAM,COMMON));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x71edb0,STOP,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original context viability did not finish')
 result=bool(u.reg_read(UC_X86_REG_EAX)&255)
 expected=dict(result=dict(segmentIndex=si(OUT),parameter=struct.unpack('<f',u.mem_read(PARAM,4))[0])if result else None,sinkIndex=si(COMMON+0x30),candidateIndex58=si(ACTOR+0x58),searching105=[u.mem_read(CONTEXTS+i*0x200+0x105,1)[0]for i in range(3)],calls=calls)
 cases.append(dict(input=row,expected=expected))
result=dict(format=1,routine='0071edb0',sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,scope='Complete candidate ordering, context refresh/sweep, capacity and typed Bool override gates, directional-cost acceptance and shape competition. Real nearest search, route context producers and sink definitions remain explicit input boundaries.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original context-viability cases')
