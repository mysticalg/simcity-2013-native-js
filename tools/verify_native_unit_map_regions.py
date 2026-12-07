"""Execute complete original circle rasterizer and Int32 region specializer."""
import argparse,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';dsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=dsha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;CENTER=P;VECTOR=P+0x100;SPANS=P+0x200;BOUNDS=P+0x2000;PLAYCELL=P+0x2100;CEILVALUE=P+0x2200;TRANSFORM=P+0x2300;CONTEXT=P+0x2400;CVT=P+0x2600;SOURCE=P+0x3000;DEST=P+0x3200;OPS=P+0x3400;PROPS=P+0x3600;VT=P+0x3800;VALUE=P+0x3a00;POOL=P+0x4000;S=0x10008000;STOP=0x40000000;CEIL=STOP+0x10;LOOKUP=STOP+0x40;GETCELL=STOP+0x80;GETBOUNDS=STOP+0x90
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def hook(uc,address,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if address==CEIL:
  value=struct.unpack('<d',u.mem_read(sp+4,8))[0];u.mem_write(CEILVALUE,struct.pack('<d',float(math.ceil(value))))
 elif address==LOOKUP:
  if present:w(rd(sp+8),VALUE)
  uc.reg_write(UC_X86_REG_EAX,int(present));uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,rd(sp))
 elif address in [GETCELL,GETBOUNDS]:
  uc.reg_write(UC_X86_REG_EAX,PLAYCELL if address==GETCELL else BOUNDS);uc.reg_write(UC_X86_REG_ESP,sp+4);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,hook);u.mem_write(CEIL,b'\xdd\x05'+struct.pack('<I',CEILVALUE)+b'\xc3');w(0xcee5f0,CEIL)
circle=[];rng=random.Random(0x604790)
for i in range(320):
 u.mem_write(P,bytes(0x10000));width,height=[(128,128),(4,4),(19,7)][i%3];center=[f(rng.uniform(-20,width+20)),f(rng.uniform(-20,height+20))];radius=[2,4,8,16][i%4];u.mem_write(CENTER,struct.pack('<2f',*center));w(VECTOR,SPANS);w(VECTOR+4,SPANS);w(VECTOR+8,SPANS+0x1800);w(BOUNDS,width);w(BOUNDS+4,height);w(S,STOP);w(S+4,CENTER);u.mem_write(S+8,struct.pack('<f',radius));w(S+12,VECTOR);w(S+16,BOUNDS);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x604790,STOP,count=200000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native circle rasterizer did not return')
 rows=[list(struct.unpack('<3i',u.mem_read(at,12)))for at in range(SPANS,rd(VECTOR+4),12)];circle.append(dict(center=center,radius=radius,width=width,height=height,spans=rows))
world=[]
for i in range(160):
 u.mem_write(P,bytes(0x10000));position=[f(rng.uniform(-1200,1200)),f(rng.uniform(-1200,1200))];radius=[2,4,8,16][i%4];playcell=[-1024,-1024,-1024,-1008,-1008,1024];u.mem_write(PLAYCELL,struct.pack('<6f',*playcell));w(CONTEXT,CVT);w(CVT+0xb0,GETCELL);w(CVT+0xb4,GETBOUNDS);w(BOUNDS,128);w(BOUNDS+4,128);u.mem_write(TRANSFORM+4,struct.pack('<2f',*position));u.mem_write(CENTER,struct.pack('<2f',radius,0));w(VECTOR,SPANS);w(VECTOR+4,SPANS);w(VECTOR+8,SPANS+0x1800)
 for j,n in enumerate([STOP,CONTEXT,TRANSFORM,CENTER,VECTOR]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x5cbae0,STOP,count=200000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native world circle builder did not return')
 rows=[list(struct.unpack('<3i',u.mem_read(at,12)))for at in range(SPANS,rd(VECTOR+4),12)];world.append(dict(position=position,radius=radius,playCell=playcell,width=128,height=128,spans=rows))
selectors=[]
for value in [-0x80000000,-1,0,1,2,3,4,77,0x7fffffff]:
 for present,kind in [(True,9),(False,9),(True,13)]:
  u.mem_write(P,bytes(0x10000));w(PROPS,VT);w(VT+0x28,LOOKUP);w(VALUE,value);u.mem_write(VALUE+0x12,struct.pack('<H',kind));w(SOURCE+0x38,1);u.mem_write(OPS,struct.pack('<IffIHBB',0x0a7bb624,1,0,0,0,0,15))
  for i,n in enumerate([STOP,POOL,0,PROPS,1,OPS,SOURCE,DEST]):w(S+i*4,n)
  u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,0);u.emu_start(0x601180,STOP,count=100000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native map-region specializer did not return')
  selectors.append(dict(value=value,present=present,propertyType=kind,base=1,expected=rd(DEST+0x38)))
out=dict(format=1,sourceCodeSha256=sha,sourceReadOnlySha256=dsha,routines=['00604790','005cbae0 scalar circle branch','00601180 op15'],scope='Complete original bounded circle rasterizer and complete world scalar-circle builder with explicit source PlayCell/grid bounds, preallocated span storage and external ceil ABI provider; complete original Int32 map-region specializer with typed property lookup. No native geometry, rounding, selector clamp or rule-write instruction is replaced. Actual field persistence and event consumers remain separate.',circleCases=circle,worldCases=world,selectorCases=selectors)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(out,separators=(',',':'))+'\n');print('Captured',len(circle),'native circles and',len(selectors),'Int32 region selectors')
