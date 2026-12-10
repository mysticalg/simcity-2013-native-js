"""Run whole73ac30/73fb50/73fc40 using explicit real-interface style/definition fixtures."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--capture',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';capraw=a.capture.read_bytes();capture=json.loads(capraw)
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!=exe_sha or capture['sourceExecutableSha256']!=exe_sha or capture['validatedLayoutCodeSha256']!=sha:raise ValueError('Unsupported original source')
span=list(struct.unpack('<2f',bytes.fromhex(capture['constants']['pedestrianLateralWidthSpan']['bytes'])))
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);P=0x30000000;HANDLER=P;ACTOR=P+0x1000;STYLES=P+0x2000;REG=P+0x3000;VT=P+0x4000;DEFS=P+0x5000;OUT=P+0x6000;S=0x10008000;STOP=0x40000000;COUNT=STOP+4;GETDEF=STOP+8;WRAPPER=STOP+0x100
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);pop=0
 if at==0x73f9e0:value=current['kind'];pop=8
 elif at==COUNT:value=len(current['definitions'])
 elif at==GETDEF:value=DEFS+24*rd(sp+4);pop=4
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x73f9e0,COUNT,GETDEF]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def call(routine,args):
 # A bounded return-store adapter reads native x87 results without replacing
 # any arithmetic in the owner. It pushes the original method's arguments.
 script=b''.join(b'\x68'+struct.pack('<I',arg&0xffffffff)for arg in reversed(args))+b'\xb9'+struct.pack('<I',HANDLER)
 callat=WRAPPER+len(script);script+=b'\xe8'+struct.pack('<i',routine-(callat+5))+b'\xd9\x1d'+struct.pack('<I',OUT)+b'\xc3';u.mem_write(WRAPPER,script);u.ctl_remove_cache(WRAPPER,WRAPPER+len(script));w(S,STOP);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(WRAPPER,STOP,count=10000);return struct.unpack('<f',u.mem_read(OUT,4))[0]
rng=random.Random(0x73fb50);cases=[]
for i in range(384):
 styles=[dict(width=rng.choice([-1,0,.25,1,3,4]),offset=rng.choice([0,2,9,21.15]))for _ in range(i%5)];definitions=[dict(width=rng.choice([1,12,24,48]))for _ in range(i%7)];kind=rng.randrange(-1,7);actor=dict(flags=rng.choice([0,0x5000000,0x20000000,0x40000000,0x65000000]),field130=i%5);current=dict(kind=kind,definitions=definitions)
 u.mem_write(P,bytes(0x7000));w(HANDLER+0xa8,STYLES);w(HANDLER+0xac,STYLES+len(styles)*32);w(HANDLER+0x48,REG);w(REG,VT);w(VT+0x94,COUNT);w(VT+0x98,GETDEF);w(ACTOR+0x40,actor['flags']);w(ACTOR+0x130,actor['field130']);values(0xfe5f74,span)
 for j,row in enumerate(styles):values(STYLES+j*32+8,[row['width']]);values(STYLES+j*32+16,[row['offset']])
 for j,row in enumerate(definitions):values(DEFS+j*24+12,[row['width']])
 cases.append(dict(styles=styles,definitions=definitions,kind=kind,actor=actor,span=span,baseOffset=call(0x73ac30,[kind]),width=call(0x73fb50,[ACTOR,7]),offset=call(0x73fc40,[ACTOR,7])))
result=dict(format=1,routines=['0073ac30','0073fb50','0073fc40'],sourceCodeSha256=sha,sourceExecutableSha256=exe_sha,motionCaptureSha256=hashlib.sha256(capraw).hexdigest(),scope='Whole native dimension owners execute; style-index and definition-count/definition interfaces supply explicit controlled fixtures. Original width span uses targeted32byte receipt. Style-index lifecycle, paths and actors are not fabricated by these comparisons.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original pedestrian path dimension cases')
