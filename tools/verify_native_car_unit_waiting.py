"""Compare complete original730810 waiting control with explicit real-service boundaries."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-unit-waiting.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;SOURCE=P+0x1000;WAIT=P+0x1800;ACTORS=P+0x2000;CORE=P+0x5000;CVT=P+0x5800;OWNER=P+0x6000;COMMON=P+0x7000;UNIT=P+0x9000;LIB=P+0xc000;SCENE=P+0xd000;TABLES=P+0xe000;ROWS=P+0xf000;REG=P+0x10000;CTX=P+0x11000;S=0x10008000;STOP=0x40000000;RETIRED=STOP+0x10;GETUNIT=STOP+0x20;CONTEXT=STOP+0x30;ADVANCE=STOP+0x40;REMOVE=STOP+0x50;MEMMOVE=STOP+0x60
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];row={};calls=[];last=0
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def actor(i):return ACTORS+i*0x200
def aid(at):assert(at-ACTORS)%0x200==0;return(at-ACTORS)//0x200
def waiting():return[rd(WAIT+i*4)for i in range((rd(SOURCE+0x24)-WAIT)//4)]
def erase(i):
 values=waiting()
 if i in values:
  values.remove(i)
  for j,value in enumerate(values):w(WAIT+j*4,value)
  w(SOURCE+0x24,WAIT+len(values)*4)
def hook(uc,at,size,opaque):
 global last
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0
 if at==0x7302e0:assert arg(0)!=0 and si(arg(0))==11;value=SOURCE;pop=1
 elif at==0x728e30:last=si(arg(0));calls.append(['actor',last]);value=actor(last);pop=1
 elif at==RETIRED:i=arg(0);calls.append(['retire',i]);value=int(i in row['retired']);pop=1
 elif at==GETUNIT:
  i=aid(arg(0)-0x4c);calls.append(['unit',i]);value=UNIT if i not in row['lostUnits']else 0;pop=1
 elif at==CONTEXT:calls.append(['context',si(sp+4),arg(1)]);value=CTX;pop=2
 elif at==0x89e100:
  assert arg(0)==REG and arg(1)==UNIT;calls.append(['select',last]);w(arg(2),row['selectedPath']);fw(arg(3),.5);value=1;pop=4
 elif at==ADVANCE:
  i=aid(arg(0));assert arg(3)==COMMON+i*0x5c;calls.append(['advance',i,si(sp+8),arg(2)]);w(COMMON+i*0x5c+0x30,row['nextSink']);pop=4
 elif at==0x71e650:i=aid(arg(0));assert arg(1)==COMMON+i*0x5c and arg(2)==i;calls.append(['sink',i]);pop=3
 elif at==0x6d1fc0:
  i=aid(arg(0)-0x4c);calls.append(['scene',i,arg(1),arg(2)]);value=SCENE if row['sceneExists']else 0;pop=3
 elif at==0x729310:
  i=arg(2);calls.append(['block',i,si(sp+16),arg(4),rf(sp+24),rf(sp+28)]);value=99 if row['blocked']else -1;pop=9
 elif at==0x83cac0:
  i=arg(0);calls.append(['attach',i,arg(1),si(sp+12),arg(3),arg(4),arg(5)]);value=int(row['attached']);pop=6
  if value:erase(i);w(actor(i)+0x40,rd(actor(i)+0x40)&0xfbffffff)
 elif at==REMOVE:i=arg(0);calls.append(['remove',i]);pop=1
 elif at==0x7262e0:
  i=arg(2);assert arg(0)==actor(i)and arg(1)==SOURCE;calls.append(['unwait',i]);erase(i);w(actor(i)+0x40,rd(actor(i)+0x40)&0xfbffffff);pop=3
 elif at==MEMMOVE:u.mem_write(arg(0),bytes(u.mem_read(arg(1),arg(2))));value=arg(0)
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x7302e0,0x728e30,RETIRED,GETUNIT,CONTEXT,0x89e100,ADVANCE,0x71e650,0x6d1fc0,0x729310,0x83cac0,REMOVE,0x7262e0,MEMMOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(r):
 global row,calls,last
 row=r;calls=[];last=0;u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0x80,RETIRED);w(VT+0xf4,CONTEXT);w(VT+0xc8,ADVANCE);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x8c,GETUNIT);w(CVT+0x1ec,REMOVE);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0xdc,LIB);w(H+0x48,REG);w(H+0x2b4,r['limit']);w(H+0x2bc,r['counter']);w(SOURCE,ROWS);w(SOURCE+0x20,WAIT);w(SOURCE+0x24,WAIT+len(r['waiting'])*4);w(SOURCE+0x28,WAIT+256);w(0xcee3a0,MEMMOVE);w(UNIT,77);w(UNIT+0x2ac,9);w(SCENE+0x108c,TABLES);w(SCENE+0x1090,TABLES+80)
 for i,value in enumerate(r['waiting']):w(WAIT+i*4,value)
 for i in range(1,9):
  w(actor(i)+0x40,0x04000000);w(actor(i)+0x44,42);w(actor(i)+0x48,5);w(actor(i)+0x4c,100+i);w(actor(i)+0x50,19);w(actor(i)+0x54,4);u.mem_write(actor(i)+0x9c,struct.pack('<h',r['encoded']));u.mem_write(actor(i)+0x1d2,bytes([r['lane']]));fw(actor(i)+0x16c,r['front']);w(COMMON+i*0x5c+0x30,i%4)
 for path in range(2):u.mem_write(TABLES+path*40,struct.pack('<10f',*r['samples']));w(ROWS+path*36,P+0x12000);w(ROWS+path*36+16,P+0x13000)
 for i,value in enumerate([STOP,11]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x730810,STOP,count=200000)
 except Exception as e:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),r,calls))from e
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original waiting routine did not terminate',r,calls))
 return dict(waiting=waiting(),counter=rd(H+0x2bc),actors={str(i):dict(flags=rd(actor(i)+0x40),sourceDefinition48=si(actor(i)+0x48),sourceInstance54=si(actor(i)+0x54),sinkIndex=si(COMMON+i*0x5c+0x30))for i in range(1,9)},calls=[*calls])
rng=random.Random(0x730810);cases=[]
for i in range(384):
 count=i%8;path=rng.choice([-1,0,1,4]);r=dict(waiting=list(range(1,count+1)),limit=(i//8)%7,counter=rng.choice([0,5,0xfffffffc]),retired=[n for n in range(1,9)if rng.randrange(4)==0],lostUnits=[n for n in range(1,9)if rng.randrange(4)==0],selectedPath=rng.choice([-1,0,1,3]),nextSink=rng.randrange(4),sceneExists=bool(i%3),blocked=bool(i%2),attached=bool(i%4),encoded=path*2|(i&1),lane=rng.randrange(4),front=f(rng.choice([1,3,5])),samples=[f((j+1)*4)for j in range(10)])
 cases.append(dict(input=r,expected=run(r)))
result=dict(format=1,routine='00730810',sourceCodeSha256=CODE,sourceReadOnlySha256=DATA,scope='Complete original unit waiting orchestration including unsigned trim, front-storage retention, reference/scene checks, native lane parameter sampling and exact interface arguments. Actual existing retirement, cached-unit query, sink selection, attachment/blocker and deferred-removal interfaces are controlled boundaries; their implementation is not fabricated here.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(cases),'whole original waiting-owner calls')
