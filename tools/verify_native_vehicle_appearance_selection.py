"""Compare original indexed model selection and scene paint-vector submission."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBP,UC_X86_REG_ECX,UC_X86_REG_EDI,UC_X86_REG_EIP,UC_X86_REG_ESI,UC_X86_REG_ESP,UC_X86_REG_MXCSR,UC_X86_REG_XMM0
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-appearance-selection.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;MODEL=P;POOL=P+0x1000;THRESHOLDS=P+0x2000;CAMERA=P+0x3000;SCENE=P+0x4000;RECORDS=P+0x5000;FRAME=P+0x6000;MISC=P+0x7000;HANDLER=P+0x8000;S=0x10008000;STOP=0x40000000
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 global selected
 if phase=='selection':
  if at==0xc14fcb:selected=uc.reg_read(UC_X86_REG_ECX);uc.emu_stop()
  elif at==0xc152ba:selected=0;uc.emu_stop()
  elif at in[0xc15053,0xc15329]:selected=None;uc.emu_stop()
 elif phase=='paint'and at in[0x6382a0,0x7290a0]:
  sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);pop=0
  if at==0x6382a0:value=SCENE
  else:assert uc.reg_read(UC_X86_REG_ECX)==HANDLER and rd(sp+4)==7;value=int(predicate);pop=1
  uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,hook)
rng=random.Random(0xc14d50);cases=[]
for i in range(640):
 thresholds=[[],[300,600,1000],[0],[10,20],[40,10,30],[-40,-10,-30],[.125,.25,.5]][i%7]
 position=[f(rng.choice([-1e7,-100,0,50,1e7]))for _ in range(3)];camera=[f(n+rng.choice([0,.125,.5,10,20,30,300,600,1000,4000]))for n in position]
 row=dict(appearance=dict(modelCount=i%4+1,thresholds=thresholds,maximumDistance=f(rng.choice([0,10,4000,-4000,1e8]))),frame=dict(flags=rng.choice([0,2,4,5,6,0xffffffff]),position=position),camera=camera,scales=dict(visibilityScale=rng.choice([0,.5,1,-1,2]),lodScale=rng.choice([0,.5,1,-1,2])))
 u.mem_write(P,bytes(0x10000));w(MODEL+0x188,row['appearance']['modelCount']);w(MODEL+0x18c,THRESHOLDS);w(MODEL+0x190,len(thresholds));fw(MODEL+0x194,row['appearance']['maximumDistance']);w(MODEL+0x198,POOL);w(MODEL+0x1c0,0x3fffffff)
 for j,n in enumerate(thresholds):fw(THRESHOLDS+j*4,n)
 w(POOL+4,row['frame']['flags']);u.mem_write(POOL+8,struct.pack('<3f',*position));u.mem_write(CAMERA,struct.pack('<3f',*camera))
 fw(S+0x38,row['scales']['visibilityScale']);u.reg_write(UC_X86_REG_ESI,MODEL);u.reg_write(UC_X86_REG_EDI,0);u.reg_write(UC_X86_REG_EBP,0);u.reg_write(UC_X86_REG_ESP,S-12);u.reg_write(UC_X86_REG_XMM0,struct.unpack('<I',struct.pack('<f',row['scales']['lodScale']))[0]);u.reg_write(UC_X86_REG_MXCSR,0x1f80);phase='maximum'
 u.emu_start(0xc14db9,0xc14e18,count=1000)
 if u.reg_read(UC_X86_REG_EIP)!=0xc14e18:raise ValueError('Native maximum-distance preparation did not finish')
 w(S+0x14,1);w(S+0x18,0);w(S+0x34,CAMERA);phase='selection';selected='unreached';u.emu_start(0xc14ee8,STOP,count=1000)
 if selected=='unreached':raise ValueError('Native indexed model selection did not finish')
 cases.append(dict(input=row,modelIndex=selected))
paint=[]
for byte in range(256):
 for predicate in[False,True]:
  u.mem_write(P,bytes(0x10000));w(SCENE+0x164,RECORDS);w(SCENE+0x800,MODEL);w(SCENE+0x808,7);w(SCENE+0x80c,HANDLER);u.mem_write(RECORDS+7*40,bytes([byte]));w(RECORDS+7*40+0x20,0);w(MODEL+0x198,POOL);w(MODEL+0x1b0,MISC)
  u.mem_write(FRAME,struct.pack('<HH13f',6,0,11,22,33,1,1,0,0,0,1,0,0,0,1));w(S,STOP);w(S+4,7);w(S+8,FRAME);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80);phase='paint';u.emu_start(0x67fda0,STOP,count=1000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native scene paint submission did not finish')
  paint.append(dict(byte=byte,predicate=predicate,misc=[rf(MISC+4+j*4)for j in range(4)]))
result=dict(format=1,routines=['00c14d50 indexed visibility/model-selection blocks','0067fda0','00c13aa0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Original maximum-distance arithmetic and complete indexed visibility/LOD decision blocks execute unchanged, stopped before mesh-bucket writes. Whole original paint callback/update executes with actual transform assignment; scene-manager and Vehicle-predicate interfaces are supplied and optional properties absent. Byte/matrix/camera/scale producers, appended instances, allocation, GPU submission and live traffic are not claimed.',cases=cases,paintCases=paint)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'native indexed model selections and',len(paint),'whole scene paint submissions')
