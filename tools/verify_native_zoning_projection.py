"""Generate synthetic projection references using private captured instructions.

Internal offline analysis only; no process access. Requires Python unicorn.
Road hit, curve retrieval, property lookup and spatial query are supplied stubs.
Cubic evaluation, frame construction and projection execute native instructions.
"""
import argparse,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--receipt',type=Path,required=True)
parser.add_argument('--dump',type=Path)
parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-projection.json')
args=parser.parse_args();receipt=json.loads(args.receipt.read_text(encoding='utf-8'))
expected_source='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
expected_code='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
if hashlib.sha256(raw).hexdigest()!=expected_source or hashlib.sha256(code).hexdigest()!=expected_code:
    raise ValueError('Unsupported native source/capture revision')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x100000),(0x30000000,0x2000)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
def w32(p,n):u.mem_write(p,struct.pack('<I',n&0xffffffff))
def r32(p):return struct.unpack('<I',u.mem_read(p,4))[0]
def vector(p,v):u.mem_write(p,struct.pack('<'+'f'*len(v),*v))
def ret(value,args=0):
    sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+args)
TOOL,WORLDOBJ,WORLDVT,ROAD,PARTS,TYPES,PROPSOBJ,PROPSVT,PROPS=0x20001000,0x20003000,0x20004000,0x20005000,0x20006000,0x20007000,0x20008000,0x20009000,0x2000a000
STOP,POINT,CURVE,FRAMEPOINT,FRAMEBASIS=0x30001000,0x20010000,0x20011000,0x20012000,0x20013000
w32(TOOL+0x14,WORLDOBJ);w32(WORLDOBJ,WORLDVT);w32(WORLDVT+0xa0,0x30000010);w32(WORLDVT+0x17c,0x30000020)
w32(TOOL+0x18,PROPSOBJ);w32(PROPSOBJ,PROPSVT);w32(PROPSVT+0x98,0x30000030)
w32(ROAD+0x7c,PARTS);w32(ROAD+0xd0,TYPES);w32(PARTS+0x18,0);w32(TYPES,17)
scenario={};projected=[];queries=[]
def flatten(controls):return [controls[i][axis] for axis in range(3) for i in range(4)]
def hook(uc,at,size,user):
    sp=uc.reg_read(UC_X86_REG_ESP)
    if at==0x30000010:vector(r32(sp+4),scenario['point']);ret(0,8)
    elif at==0x30000020:ret(ROAD)
    elif at==0x30000030:ret(PROPS,4)
    elif at==0x610040:
        params=[r32(sp+4+i*4) for i in range(8)]
        queries.append({'radius':struct.unpack('<f',struct.pack('<I',params[3]))[0],'flags':params[5:]})
        w32(params[1],0);vector(params[2],[scenario['parameter']]);ret(1,32)
    elif at==0x60a370:
        target=r32(sp+8);vector(target,flatten(scenario['controls']));ret(target,8)
    elif at==0x6382e0:ret(0x20020000)
    elif at==0x6e3aa0:
        point=r32(sp+4);v=r32(sp+8)
        projected.append(list(struct.unpack('<ff',u.mem_read(point,8))))
        w32(v,0x20030000);w32(v+4,0x20030000);w32(v+8,0x20030000);ret(0,12)
u.hook_add(UC_HOOK_CODE,hook)
def execute(address,arguments):
    sp=0x1000f000;w32(sp,STOP)
    for i,value in enumerate(arguments):w32(sp+4+i*4,value)
    u.reg_write(UC_X86_REG_ESP,sp);u.reg_write(UC_X86_REG_ECX,TOOL)
    u.emu_start(address,STOP,count=100000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native code did not return in bounded execution')
def float_bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def clamp_t(t):return max(struct.unpack('<f',struct.pack('<f',.001))[0],min(struct.unpack('<f',struct.pack('<f',.999))[0],struct.unpack('<f',struct.pack('<f',t))[0]))

straight=[[0,0,0],[100/3,0,0],[200/3,0,0],[100,0,0]]
curved=[[0,0,0],[65,-25,12],[15,100,24],[100,100,40]]
cases=[]
for controls in [straight,curved,[[0,0,0],[0,25,8],[0,75,20],[0,100,40]]]:
    for parameter in [-1,0,.001,.1,.5,.9,.999,1,2]:
        for point in [[50,30,0],[50,-30,0],[50,0,0]]:
            cases.append(dict(point=point,controls=controls,parameter=parameter,field0c=12))
rng=random.Random(10342013)
for _ in range(100):
    controls=[[rng.uniform(-1024,1024),rng.uniform(-1024,1024),rng.uniform(-30,150)] for _ in range(4)]
    cases.append(dict(point=[rng.uniform(-1024,1024),rng.uniform(-1024,1024),rng.uniform(-30,150)],controls=controls,parameter=rng.uniform(-.2,1.2),field0c=rng.choice([0,8,12,24,40])))
cases.extend([dict(point=[1,1,0],controls=[[0,0,0]]*4,parameter=.5,field0c=12),dict(point=[0,0,5],controls=[[0,0,0],[0,0,3],[0,0,7],[0,0,10]],parameter=.5,field0c=12)])
rows=[]
for scenario in cases:
    vector(PROPS+0xc,[scenario['field0c']]);vector(POINT,scenario['point']);projected.clear()
    execute(0x7e2910,[POINT]);assert len(projected)==1
    t=clamp_t(scenario['parameter']);vector(CURVE,flatten(scenario['controls']))
    execute(0x6262b0,[CURVE,float_bits(t),FRAMEPOINT,FRAMEBASIS])
    frame=list(struct.unpack('<12f',u.mem_read(FRAMEPOINT,12)+u.mem_read(FRAMEBASIS,36)))
    output=projected[0] if all(math.isfinite(n) for n in projected[0]) else None
    rows.append(dict(input=scenario,expected=output,frame=frame,clampedParameter=t))
assert all(q=={'radius':96.0,'flags':[0,0,1]} for q in queries)
report={'format':1,'sourceSha256':expected_source,'codeSha256':expected_code,'routines':['007e2910','006262b0','00624b10'],'stubbed':['road hit and parameter','road-property lookup','curve retrieval','spatial query result'],'nativeRoadQuery':queries[0],'cases':rows}
text=json.dumps({k:v for k,v in report.items() if k!='cases'},indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ]\n}\n'
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n')
print(json.dumps({'nativeProjectionCases':len(rows),'fixture':str(args.out)}))
