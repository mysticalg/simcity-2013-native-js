"""Offline original frontage segment-intersection and containment references."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-intersection.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
POINTS,OUT,OTHER,STOP=0x20000000,0x20001000,0x20002000,0x30000000
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def w32(at,n):u.mem_write(at,struct.pack('<I',n))
def vector(at):return list(struct.unpack('<ff',u.mem_read(at,8)))
def call(fn,arguments):
    sp=0x1000f000;w32(sp,STOP)
    for i,n in enumerate(arguments):w32(sp+4+i*4,n)
    u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(fn,STOP,count=100000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native intersection helper did not return')
    return u.reg_read(UC_X86_REG_EAX)
def intersection(points):
    for i,point in enumerate(points):floats(POINTS+16*i,point)
    floats(OUT,[111,222]);floats(OTHER,[333,444])
    result=call(0x51ed60,[POINTS,POINTS+16,POINTS+32,POINTS+48,OUT,OTHER])
    return {'kind':result,'first':vector(OUT) if result else None,'second':vector(OTHER) if result==2 else None}
def containment(points):
    for i,point in enumerate(points):floats(POINTS+16*i,point)
    return bool(call(0x51d210,[POINTS,POINTS+16,POINTS+32])&255)
rows=[]
def add(points):rows.append({'points':points,'expected':intersection(points)})
fixed=[[[0,0],[0,10],[8,0],[8,10]],[[0,0],[10,10],[0,10],[10,0]],[[0,0],[10,0],[10,0],[20,0]],[[0,0],[10,0],[5,0],[20,0]],[[0,0],[10,0],[20,0],[30,0]],[[0,0],[10,0],[10,0],[0,0]],[[0,0],[0,0],[0,0],[0,0]],[[0,0],[0,0],[0,0],[10,0]],[[10,0],[10,0],[0,0],[20,0]],[[0,0],[10,0],[5,0],[5,0]],[[0,0],[10,10],[0,1],[10,11]],[[0,0],[10,0],[0,1e-8],[10,1e-8]]]
for points in fixed:
    for swap in [False,True]:
        for reverse_a in [False,True]:
            a=points[:2][::(-1 if reverse_a else 1)];b=points[2:]
            add(b+a if swap else a+b)
rng=random.Random(51_60_34)
for _ in range(120):add([[rng.uniform(-1024,1024),rng.uniform(-1024,1024)] for _ in range(4)])
contains=[]
for points in [[[0,0],[0,0],[10,0]],[[5,0],[0,0],[10,0]],[[11,0],[0,0],[10,0]],[[5,1],[0,0],[10,0]],[[5,5],[0,0],[10,10]],[[5,6],[0,0],[10,10]],[[0,0],[0,0],[0,0]]]:contains.append({'points':points,'expected':containment(points)})
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['0051ed60','0051d210'],'scope':'Original planar frontage intersection helpers with supplied finite float coordinates. Synthetic inputs only; no city data or process access.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ],\n  "containment": '+json.dumps(contains,separators=(',',':'))+'\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeIntersectionCases':len(rows),'nativeContainmentCases':len(contains),'fixture':str(args.out)}))
