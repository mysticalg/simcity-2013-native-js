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
parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-rectangle.json')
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
OBJECT,ANCHORS,OUTPUT=0x30000000,0x30008000,0x3000a000
STACK,STOP=0x10008000,0x40000000
lines=[];basis=[];trace={}
def w(at,value):u.mem_write(at,struct.pack('<I',value&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def pair(at):return list(struct.unpack('<2f',u.mem_read(at,8)))
def f(value):return struct.unpack('<f',struct.pack('<f',value))[0]
def ret(pop=0):
    sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop);u.reg_write(UC_X86_REG_EAX,0)
def hook(uc,at,size,data):
    sp=uc.reg_read(UC_X86_REG_ESP)
    if at==0x7ccc00:
        trace['basisQueries']+=1
        floats(rd(sp+12),basis);w(rd(sp+16),-1);w(rd(sp+20),-1);ret(20)
    elif at==0x7d3d70:
        trace['reserveCapacity']=rd(sp+4);ret(4)
    elif at==0x7dc3f0:
        lines.append({'from':pair(rd(sp+8)),'to':pair(rd(sp+12))});ret(12)
for address in [0x7ccc00,0x7d3d70,0x7dc3f0]:u.hook_add(UC_HOOK_CODE,hook,begin=address,end=address)
def run(row):
    global basis
    u.mem_write(OBJECT,bytes(0x20000));u.mem_write(0x10000000,bytes(0x10000));lines.clear();trace.clear();trace.update(basisQueries=0,reserveCapacity=0)
    basis=row['options']['basis']
    for i,point in enumerate([row['start'],row['end']]):floats(ANCHORS+32*i,[*point,0,*point,0,0])
    w(OBJECT+0xb48,ANCHORS);w(OBJECT+0xb4c,ANCHORS+64);w(OBJECT+0xb50,ANCHORS+128)
    floats(OBJECT+0x200c,[row['options']['minimumExtent']]);u.mem_write(OBJECT+0x24f0,bytes([row['options']['constrain']]))
    w(OUTPUT,0);w(OUTPUT+4,0);w(OUTPUT+8,0)
    w(STACK,STOP);w(STACK+4,OUTPUT);u.reg_write(UC_X86_REG_ESP,STACK);u.reg_write(UC_X86_REG_ECX,OBJECT)
    u.emu_start(0x7ddcc0,STOP,count=100000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native rectangle did not return')
    if trace['basisQueries']!=1 or trace['reserveCapacity']!=4:raise ValueError('Native rectangle helper route changed')
    return [dict(line) for line in lines]
epsilon=struct.unpack_from('<f',raw,9356800+0xcf8cd0-0xcee000)[0]
cases=[]
def add(start,end,basis=(1,0,0),minimum=8,constrain=False):
    row={'start':list(map(f,start)),'end':list(map(f,end)),
         'options':{'basis':list(map(f,basis)),'minimumExtent':f(minimum),'normalizationEpsilon':epsilon,'constrain':constrain}}
    row['expected']=run(row);cases.append(row)
for end in [(128,80),(-128,80),(128,-80),(-128,-80),(0,128),(128,0),(8,8),(8.000001,8),(7.999999,8),(0,0),(1e-5,1e-5)]:
    for constrain in [False,True]:add((0,0),end,constrain=constrain)
for basis in [(0,1,0),(1,1,0),(-1,2,0),(.25,-.75,4),(0,0,1)]:
    for constrain in [False,True]:add((41,-19),(194,63),basis,constrain=constrain)
rng=random.Random(0x7ddcc0)
for i in range(160):
    angle=rng.uniform(-math.pi,math.pi);scale=rng.uniform(.2,4)
    start=[rng.uniform(-900,900),rng.uniform(-900,900)];end=[start[0]+rng.uniform(-350,350),start[1]+rng.uniform(-350,350)]
    add(start,end,[math.cos(angle)*scale,math.sin(angle)*scale,rng.uniform(-2,2)],rng.choice([0,4,8,16,24]),i%2==0)
result={'format':1,'sourceExecutableSha256':source_sha,'sourceCodeSha256':code_sha,'routine':'007ddcc0',
        'scope':'Actual original rectangle candidate-line instructions. Nearby-road basis query, output capacity reservation and downstream per-line validation/terrain work are supplied boundary hooks. No original executable is distributed or executed by the browser.',
        'cases':cases}
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n',encoding='utf-8',newline='\n')
print(json.dumps({'cases':len(cases),'candidateLines':sum(len(c['expected'])for c in cases),'fixture':str(args.out)}))
