"""Execute whole ordinary current73da40 using explicit controlled actor/runtime inputs."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported original pedestrian source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336])
P=0x30000000;HANDLER=P;VT=P+0x800;BASIS=P+0x1000;FRAME=P+0x2000;COMMON=P+0x3000;ACTOR=P+0x4000;S=0x10008000;STOP=0x40000000;GETACTOR=STOP+4
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
def frame_write(at,row):u.mem_write(at,struct.pack('<HH13f',row['flags'],row['revision'],*row['position'],row['scale'],*row['rotation']))
def frame_read(at):
 v=struct.unpack('<HH13f',u.mem_read(at,56));return dict(flags=v[0],revision=v[1],position=list(v[2:5]),scale=v[5],rotation=list(v[6:]))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if rd(sp+4)!=7:raise ValueError('Unexpected original actor identity')
 uc.reg_write(UC_X86_REG_EAX,ACTOR);uc.reg_write(UC_X86_REG_ESP,sp+8);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,hook,begin=GETACTOR,end=GETACTOR)
rng=random.Random(0x73da40);identity=[1,0,0,0,1,0,0,0,1]
def vector():return[f(rng.choice([-100,-3,-.125,0,.25,2,100]))for _ in range(3)]
def frame():return dict(flags=rng.choice([0,1,2,3,4,6,7,0xffff]),revision=rng.choice([0,1,123,65534,65535]),position=vector(),scale=f(rng.choice([0,.5,1,2,-1])),rotation=rng.choice([identity,[0,1,0,-1,0,0,0,0,1],[2,.125,0,0,3,.25,0,0,-1]]).copy())
cases=[]
for i in range(320):
 u.mem_write(P,bytes(0x10000));rt=dict(zeroDirectionReference=rng.choice([[0,0,0],[1,0,0],[0,0,1]]));values(0xfe5f88,rt['zeroDirectionReference'])
 common=dict(position=vector(),direction=rng.choice([vector(),[0,0,0],[0,0,1],[0,0,-1],[1,0,0],[0,1,0]]));actor=dict(flags=rng.choice([0,0x5000000,0xff0000]),scale64=f(rng.choice([.75,1,1.5,-1,0])));source=frame();dest=frame()
 frame_write(BASIS,source);frame_write(FRAME,dest);values(COMMON+0x3c,common['position']);values(COMMON+0x48,common['direction']);w(ACTOR+0x40,actor['flags']);values(ACTOR+0x64,[actor['scale64']]);w(HANDLER,VT);w(VT+0x64,GETACTOR)
 u.mem_write(S,struct.pack('<5I',STOP,FRAME,BASIS,COMMON,7));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x73da40,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Whole original ordinary pedestrian frame did not finish')
 cases.append(dict(input=dict(actor=actor,common=common,appearanceFrame=source,frame=dest,runtime=rt),frame=frame_read(FRAME)))
result=dict(format=1,routines=['0073da40 ordinary existing actor/non-null appearance path','00a4adc0','004bb9d0','004a90a0'],sourceCodeSha256=code_sha,sourceExecutableSha256=exe_sha,scope='Whole original supported frame path and all shared math execute unchanged; only existing actor lookup is provided. Actor/common/appearance/runtime are explicit controlled inputs, NOT a live capture. No null appearance, absent actor or special40000000 notification path is claimed.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original ordinary pedestrian frames')
