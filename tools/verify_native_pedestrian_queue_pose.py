"""Execute complete741e40 pose commit with real math and explicit path-dimension interfaces."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--capture',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';capraw=a.capture.read_bytes();capture=json.loads(capraw)
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!=exe_sha or capture['sourceExecutableSha256']!=exe_sha or capture['validatedLayoutCodeSha256']!=sha:raise ValueError('Unsupported original source')
def captured(name,count):return list(struct.unpack('<'+'f'*count,bytes.fromhex(capture['constants'][name]['bytes'])))
runtime=dict(tangentAxis=captured('pedestrianPoseTangentAxis',3),fallbackTangent=captured('pedestrianPoseFallbackTangent',3),zeroReference=[0,0,0])
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);P=0x30000000;HANDLER=P;OWNER=P+0x1000;COMMON=P+0x2000;ACTOR=P+0x3000;RECORD=P+0x4000;CURVE=P+0x5000;CORE=P+0x6000;VT=P+0x6800;UNIT=P+0x7000;TARGETS=P+0x8000;WIDTH=P+0x9000;OFFSET=P+0x9010;S=0x10008000;STOP=0x40000000;GETUNIT=STOP+4;WIDTHRET=STOP+0x100;OFFSETRET=STOP+0x120
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
for at,target in[(WIDTHRET,WIDTH),(OFFSETRET,OFFSET)]:u.mem_write(at,b'\xd9\x05'+struct.pack('<I',target)+b'\xc2\x08\x00')
def hook(uc,at,size,data):
 if at in[0x73fb50,0x73fc40]:uc.reg_write(UC_X86_REG_EIP,WIDTHRET if at==0x73fb50 else OFFSETRET);return
 sp=uc.reg_read(UC_X86_REG_ESP);uc.reg_write(UC_X86_REG_EAX,UNIT if current['unitFrame']is not None else 0);uc.reg_write(UC_X86_REG_ESP,sp+8);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x73fb50,0x73fc40,GETUNIT]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];rng=random.Random(0x741e40);identity=[1,0,0,0,1,0,0,0,1]
def vector():return[f(rng.choice([-10,-1,0,.25,2,10]))for _ in range(3)]
cases=[]
for i in range(384):
 actor=dict(flags=0x5000000 if i%3 else 0,field130=i%4,field134=[-1,0,1][i%3],field150=0 if i%7==0 else -1);common=dict(position=vector(),direction=vector());record=dict(previousParameter=f(-.5),nextParameter=f(rng.choice([0,.1,.5,1,1.1])),previousLane=f(-.25),nextLane=f(rng.choice([0,.25,.5,.75,1])),agentId=0)
 controls=[[0,0,0],[0,0,3],[0,0,6],[0,0,9]]if i%8==0 else[vector()for _ in range(4)];direction=i%2;width=f(rng.choice([1,3,4.1]));offset=f(rng.choice([-1.1,0,9,21.15]));targets=[dict(mode=i%2,position=vector())];unit=None if i%5==0 else dict(flags=rng.choice([0,2,7]),position=vector(),scale=f(rng.choice([.5,1,2])),axes=rng.choice([identity,[0,1,0,-1,0,0,0,0,1]]).copy());current=dict(unitFrame=unit)
 u.mem_write(P,bytes(0xa000));w(HANDLER+0xc,OWNER);w(OWNER+0x14,COMMON);w(OWNER+0x18,COMMON+0x5c);w(HANDLER+0x44,CORE);w(CORE,VT);w(VT+0x8c,GETUNIT);w(HANDLER+0x240,TARGETS);w(TARGETS,targets[0]['mode']);values(TARGETS+0x18,targets[0]['position']);values(COMMON+0x3c,common['position']);values(COMMON+0x48,common['direction']);w(ACTOR+0x40,actor['flags']);w(ACTOR+0x130,actor['field130']);w(ACTOR+0x134,actor['field134']);w(ACTOR+0x150,actor['field150']);values(RECORD,[record[key]for key in['previousParameter','nextParameter','previousLane','nextLane']]);w(RECORD+0x10,0);values(CURVE,[controls[n][axis]for axis in range(3)for n in range(4)]);values(WIDTH,[width]);values(OFFSET,[offset]);values(0xe01400,runtime['tangentAxis']);values(0xe013e8,runtime['fallbackTangent']);values(0xfe5f88,runtime['zeroReference'])
 if unit is not None:u.mem_write(UNIT+0x24,struct.pack('<HH13f',unit['flags'],0,*unit['position'],unit['scale'],*unit['axes']))
 u.mem_write(S,struct.pack('<6I',STOP,0,direction,ACTOR,CURVE,RECORD));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x741e40,STOP,count=100000)
 position=list(struct.unpack('<3f',u.mem_read(COMMON+0x3c,12)));heading=list(struct.unpack('<3f',u.mem_read(COMMON+0x48,12)));cursor=list(struct.unpack('<4f',u.mem_read(RECORD,16)))
 cases.append(dict(actor=actor,common=common,record=record,controls=controls,direction=direction,bindings=dict(width=width,offset=offset,targets=targets,unitFrame=unit,runtime=runtime),expected=dict(position=position,direction=heading,cursor=cursor)))
result=dict(format=1,routines=['00741e40','00737ef0','0073a9e0','004b9550','004a7c70'],sourceCodeSha256=sha,sourceExecutableSha256=exe_sha,motionCaptureSha256=hashlib.sha256(capraw).hexdigest(),scope='Whole original pose commit, cubic, heading and unit-frame transforms execute unhooked. Only width/offset scalar interfaces and source-unit resolution supply controlled inputs. Pose runtime axis/fallback use targeted32byte receipt; zero reference here is an explicit controlled fixture input. No actors, routes or departures are generated.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original pedestrian queue poses')
