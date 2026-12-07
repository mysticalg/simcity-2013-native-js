"""Execute the original ordinary-car scene-frame owner and callback traversal.

Writable runtime globals are explicit synthetic inputs here: this verifier does
not admit their values into the game or claim they came from a live capture.
"""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-scene-frame.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;HANDLER=P;BASIS=P+0x1000;FRAME=P+0x2000;COMMON=P+0x3000;MANAGER=P+0x4000;TABLE=P+0x5000;LIST=P+0x6000;IDS=P+0x7000;RECORDS=P+0x8000;S=0x10008000;STOP=0x40000000;CALLBACK=STOP+4
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def frame_write(at,row):u.mem_write(at,struct.pack('<HH13f',row['flags'],row['revision'],*row['position'],row['scale'],*row['rotation']))
def frame_read(at):
 v=struct.unpack('<HH13f',u.mem_read(at,56));return dict(flags=v[0],revision=v[1],position=list(v[2:5]),scale=v[5],rotation=list(v[6:]))
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
def globals_write(runtime):
 values(0xfe5ce8,runtime['zeroDirectionReference']);values(0xe01068,runtime['defaultRotation']);values(0xff0194,runtime['sceneInitialPosition']);values(0xe0b758,runtime['sceneInitialRotation'])
def common_write(at,row):
 w(at+0x30,row['activeIndex']);w(at+0x34,row['appearanceIndex']);values(at+0x3c,row['position']);values(at+0x48,row['direction'])
def hook(uc,at,size,opaque):
 if phase!='traversal':return
 if at==CALLBACK:
  sp=uc.reg_read(UC_X86_REG_ESP);submitted.append(dict(id=rd(sp+4),frame=frame_read(rd(sp+8))));uc.reg_write(UC_X86_REG_ESP,sp+4);uc.reg_write(UC_X86_REG_EIP,rd(sp))
 elif at in[0x638350,0x6ffd80]:
  sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);count=2 if at==0x6ffd80 else 0
  if at==0x6ffd80:notifications.append(frame_read(rd(sp+4)))
  uc.reg_write(UC_X86_REG_EAX,MANAGER);uc.reg_write(UC_X86_REG_ESP,sp+4+4*count);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,hook)
rng=random.Random(0x721bc0);identity=[1,0,0,0,1,0,0,0,1]
def vector():return [f(rng.choice([-100,-3,-.125,0,.25,2,100]))for _ in range(3)]
def random_frame():return dict(flags=rng.choice([0,1,2,3,4,6,7,0xffff]),revision=rng.choice([0,1,123,65534,65535]),position=vector(),scale=f(rng.choice([0,.5,1,2,-1])),rotation=rng.choice([identity,[0,1,0,-1,0,0,0,0,1],[2,.125,0,0,3,.25,0,0,-1]]).copy())
def runtime():return dict(zeroDirectionReference=rng.choice([[0,0,0],[1,0,0],[0,0,1]]),defaultPosition=[0,0,0],defaultRotation=identity.copy(),sceneInitialPosition=vector(),sceneInitialRotation=identity.copy())
cases=[];phase='frame'
for i in range(320):
 u.mem_write(P,bytes(0x10000));rt=runtime();rt['defaultPosition']=rt['zeroDirectionReference'].copy();globals_write(rt)
 common=dict(position=vector(),direction=rng.choice([vector(),[0,0,0],[0,0,1],[0,0,-1],[1,0,0],[0,1,0]]));source=random_frame()if i%5 else None;dest=random_frame()
 row=dict(handlerIdentity=0x54abdf8c,common=common,appearanceFrame=source,frame=dest,runtime=rt)
 frame_write(FRAME,dest)
 if source is not None:frame_write(BASIS,source)
 w(HANDLER+0x30,0x54abdf8c);values(COMMON+0x3c,common['position']);values(COMMON+0x48,common['direction'])
 w(S,STOP);w(S+4,FRAME);w(S+8,BASIS if source is not None else 0);w(S+12,COMMON);w(S+16,7);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x721bc0,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Whole original scene frame did not finish')
 cases.append(dict(input=row,frame=frame_read(FRAME)))
traversals=[];phase='traversal'
for i in range(64):
 u.mem_write(P,bytes(0x10000));rt=runtime();globals_write(rt);source=random_frame();frame_write(BASIS,source);rows=[]
 for j in range(6):
  row=dict(activeIndex=rng.choice([-1,0,4]),appearanceIndex=rng.choice([1,2]),position=vector(),direction=rng.choice([vector(),[0,0,0],[0,0,1]]));rows.append(row);common_write(RECORDS+j*0x5c,row)
 ids=[-1,6,1,0,5,2,4,3,1];w(HANDLER,TABLE);w(TABLE+0x124,0x721bc0);w(HANDLER+0x30,0x54abdf8c);w(HANDLER+0xc,MANAGER);w(MANAGER+0x14,RECORDS);w(MANAGER+0x18,RECORDS+6*0x5c);w(HANDLER+0xbc,LIST);w(LIST+2*20,len(ids));w(LIST+2*20+4,IDS)
 for j,n in enumerate(ids):w(IDS+j*4,n)
 submitted=[];notifications=[];w(S,STOP);w(S+4,2);w(S+8,BASIS);w(S+12,CALLBACK);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x83c260,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Whole original callback traversal did not finish')
 if [row['frame']for row in submitted]!=notifications:raise ValueError('Original notification ordering differs')
 traversals.append(dict(input=dict(handlerIdentity=0x54abdf8c,visibleIds=ids,commonCount=6,commons=rows,appearanceIndex=2,appearanceFrame=source,runtime=rt),submitted=submitted))
result=dict(format=1,routines=['00721bc0 ordinary-car branch','0083c260','00a4adc0','004bb9d0','004a90a0','0040d0c0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original ordinary-car scene-frame owner executes unchanged; whole original visible-list traversal invokes actual car vtable+124 and supplied callback. Runtime .data constants are explicit synthetic inputs, NOT recovered native values. Notification interfaces are supplied. No drone body, appearance loading, paint-byte producer, native GPU conversion, actor creation or live-city traffic claim.',cases=cases,traversals=traversals)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole native ordinary-car frames and',len(traversals),'whole callback traversals')
