"""Execute whole original vehicle-height loading, base latch and scale update."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-height-scale.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
if struct.unpack_from('<f',data,0xcf7eec-0xcee000)[0]!=0 or struct.unpack_from('<f',data,0xd84cdc-0xcee000)[0]!=1:raise ValueError('Source zero/one scalars changed')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;STATE=P;BUFFERS=P+0x1000;PROPS=P+0x3000;CORE=P+0x6000;CVT=P+0x7000;READYOBJ=P+0x8000;RVT=P+0x9000;VALUE_AT=P+0xa000;S=0x10008000;STOP=0x40000000;COPY=STOP+4;GETREADY=STOP+8;ISREADY=STOP+12;VALUE=STOP+16
FIELDS=['0f1cc800','0f1cc801','0f3aef6a','0f32361c','0f1cc802','0f1cc803'];f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def state_write(row):
 fw(STATE+8,row['baseHeight']);u.mem_write(STATE+0x78,bytes([row['baseHeightReady']]))
 for i,n in enumerate(row['scales']):fw(STATE+0xc+i*4,n)
 for i,values in enumerate(row['curves']):
  start=BUFFERS+i*0x400;at=STATE+0x18+i*16;w(at,start);w(at+4,start+len(values)*4);w(at+8,start+0x400)
  for j,n in enumerate(values):fw(start+j*4,n)
def state_read():
 return dict(baseHeight=rf(STATE+8),baseHeightReady=bool(u.mem_read(STATE+0x78,1)[0]),scales=[rf(STATE+0xc+i*4)for i in range(3)],curves=[[rf(rd(STATE+0x18+i*16)+j*4)for j in range((rd(STATE+0x1c+i*16)-rd(STATE+0x18+i*16))//4)]for i in range(6)])
def hook(uc,at,size,opaque):
 if at not in[0x431950,COPY,GETREADY,ISREADY,VALUE]:return
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);pop=0
 if at==VALUE:calls.append(dict(method='value',id=rd(sp+4)));return
 if at==0x431950:
  field=f'{rd(sp+8):08x}';calls.append(dict(method='FloatArray',id=rd(sp+8)));values=properties.get(field);result=int(values is not None)
  if result:
   slot=FIELDS.index(field);w(rd(sp+12),len(values));w(rd(sp+16),PROPS+slot*0x400)
 elif at==COPY:
  dest,source,count=rd(sp+4),rd(sp+8),rd(sp+12)
  if count:uc.mem_write(dest,bytes(uc.mem_read(source,count)))
  result=dest
 elif at==GETREADY:calls.append(dict(method='readinessObject'));result=READYOBJ
 else:calls.append(dict(method='ready'));result=int(ready)
 uc.reg_write(UC_X86_REG_EAX,result);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,hook);w(0xcee3a0,COPY);u.mem_write(VALUE,b'\xd9\x05'+struct.pack('<I',VALUE_AT)+b'\xc2\x04\x00')
def run(address,args=()):
 w(S,STOP)
 for i,n in enumerate(args):w(S+4+i*4,n)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,STATE);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(address,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Whole original height owner did not finish')
rng=random.Random(0x8192e0)
def vector():return [f(rng.choice([-1000,-250,-1,0,.125,.5,1,50,100,250,350,1500,1900,2500]))for _ in range(rng.randrange(0,8))]
def state():return dict(baseHeight=f(rng.choice([-100,0,.5,125])),baseHeightReady=bool(rng.randrange(2)),scales=[2,3,4],curves=[vector()for _ in range(6)])
loads=[]
for i in range(64):
 u.mem_write(P,bytes(0x10000));before=state();state_write(before);properties={field:rng.choice([None,vector()])for field in FIELDS}
 for j,field in enumerate(FIELDS):
  for k,n in enumerate(properties[field]or[]):fw(PROPS+j*0x400+k*4,n)
 calls=[];run(0x819530,[P+0xb000]);loads.append(dict(input=before,properties=properties,state=state_read(),calls=calls))
updates=[];actual=[[150,2500],[f(.4),f(1.1)],[50,350,1500],[f(.4),1,f(2.5)],[250,1900],[1,f(1.8)]]
for i in range(2048):
 u.mem_write(P,bytes(0x10000));before=state();before['curves']=actual if i%2==0 else before['curves'];camera=f(rng.choice([-1000,0,.5,49.999,50,150,250,350,1900,2500,10000])+rng.choice([0,0,0,.125]));multiplier=f(rng.choice([-2,0,.25,.5,1,2]));state_write(before);fw(0xe098ec,multiplier);calls=[];run(0x8192e0,[struct.unpack('<I',struct.pack('<f',camera))[0]]);updates.append(dict(input=before,cameraHeight=camera,multiplier=multiplier,state=state_read()))
latches=[]
for i in range(24):
 u.mem_write(P,bytes(0x10000));before=state();state_write(before);w(CORE,CVT);w(CVT+0xd0,GETREADY);w(CVT+0xa8,VALUE);w(READYOBJ,RVT);w(RVT+0x14,ISREADY);ready=bool(i%2);height=f(rng.choice([-50,0,.5,1000]));fw(VALUE_AT,height);calls=[];run(0x819270,[CORE]);latches.append(dict(input=before,ready=ready,value=height,state=state_read(),calls=calls))
result=dict(format=1,routines=['00819530','008192e0','00819270','00819200','008191a0','005384d0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original load/latch/update owners execute unchanged. Float-array property, core readiness/value and CRT memmove interfaces supplied; source vectors have existing capacity. Actual vector assignment, curve location and interpolation execute unhooked. Runtime.data multiplier is explicit synthetic input, not an admitted capture; no live camera/actor claim.',loads=loads,updates=updates,latches=latches)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(loads),'whole height property loads,',len(updates),'whole updates and',len(latches),'whole core-height latches')
