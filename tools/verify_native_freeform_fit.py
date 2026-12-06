"""Execute the original freeform fitter with CRT-only memory boundaries."""
"""Execute the original rectangle candidate generator over synthetic anchors."""
import argparse
import hashlib
import json
import math
import random
import struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--receipt',type=Path,required=True)
parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-freeform-fit.json')
args=parser.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'))
code=Path(receipt['dump']).read_bytes();raw=Path(receipt['module']).read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(raw).hexdigest()!=source_sha:
    raise ValueError('Unsupported original executable or code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])

from unicorn.x86_const import *
u.mem_map(0,4096)
F=0x30000000;P=F+0x4000;S=0x10008000;STOP=0x40000000
f=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def w(a,n):u.mem_write(a,struct.pack('<I',n&0xffffffff))
def rd(a):return struct.unpack('<I',u.mem_read(a,4))[0]
def floats(a,vs):u.mem_write(a,struct.pack('<'+'f'*len(vs),*vs))
def vecs(o):return [list(struct.unpack('<3f',u.mem_read(a,12)))for a in range(rd(F+o),rd(F+o+4),12)]
def indices(o):return [rd(a)for a in range(rd(F+o),rd(F+o+4),4)]
# CRT-only boundaries: byte fill and overlapping byte copy, not geometry.
def crt(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);dst=rd(sp+4);value=rd(sp+8);length=rd(sp+12)
 if length>0x4000:raise ValueError('Unexpected CRT memory size')
 uc.mem_write(dst,bytes([value&255])*length if at==0xa9668e else bytes(uc.mem_read(value,length)))
 uc.reg_write(UC_X86_REG_EAX,dst);uc.reg_write(UC_X86_REG_ESP,sp+4);uc.reg_write(UC_X86_REG_EIP,rd(sp))
w(0xcee3a0,0x40000080)
for at in [0xa9668e,0x40000080]:u.hook_add(UC_HOOK_CODE,crt,begin=at,end=at)
rng=random.Random(0x8b7660);cases=[]
for n in range(128):
 count=2+n%79;points=[[f(i*4-100),f(math.sin(i*.3+n)*30+(rng.random()-.5)*3),f(math.cos(i*.1)*5)]for i in range(count)]
 if n<4:points=[[],[[0,0,0]],[[0,0,0],[10,0,0]],[[0,0,0],[5,0,0],[10,0,0]]][n]
 settings=dict(inputTolerance=f(.1),outputTolerance=f(1),iterations=40,ratio=f(.1),relaxation=f(.9))
 if n%5==0:settings['iterations']=0
 if n%7==0:settings.update(inputTolerance=f(2.1),outputTolerance=f(2.1),iterations=1,ratio=f(.5),relaxation=f(.12))
 u.mem_write(F,bytes(0x20000))
 for i,o in enumerate([0,0x10,0x20,0x30,0x4c,0x5c,0x6c]):
  at=P+i*0x4000;w(F+o,at);w(F+o+4,at+(len(points)*12 if o==0 else 0));w(F+o+8,at+0x4000)
 if points:floats(P,[v for p in points for v in p])
 w(F+0x40,settings['iterations']);floats(F+0x44,[settings['ratio'],settings['relaxation']]);floats(F+0x7c,[settings['inputTolerance'],settings['outputTolerance']]);w(S,STOP)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,F)
 try:u.emu_start(0x8b7660,STOP,count=10000000)
 except Exception as e:print('case',n,'ip',hex(u.reg_read(UC_X86_REG_EIP)));raise
 assert u.reg_read(UC_X86_REG_EIP)==STOP
 cases.append(dict(points=points,settings=settings,expected=dict(valid=bool(u.reg_read(UC_X86_REG_EAX)&255),points=vecs(0x4c),initialIndices=indices(0x30),smoothed=vecs(0x20),outputIndices=indices(0x5c))))
args.out.parent.mkdir(parents=True,exist_ok=True)
args.out.write_text(json.dumps(dict(routine='008b7660',sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,providerBoundaries=['preallocated vector capacity','CRT byte fill and overlapping byte copy'],scope='Complete original simplification/smoothing/output execution over explicit fitted-point inputs and settings. No geometry hooks, allocator replacement, original input acquisition or grading is claimed.',cases=cases),indent=2)+'\n');print('Captured',len(cases))
