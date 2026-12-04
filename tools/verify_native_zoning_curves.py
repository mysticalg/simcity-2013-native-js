"""Pure-math references from private installed code, for internal analysis QA."""
import argparse,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-curves.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native source/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
CURVE,LEFT,RIGHT,ERROR,LENGTH,STOP=0x20000000,0x20000100,0x20000200,0x20000300,0x20000400,0x30000000
def w32(p,n):u.mem_write(p,struct.pack('<I',n&0xffffffff))
def fbits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def put(controls):u.mem_write(CURVE,struct.pack('<12f',*[controls[i][axis] for axis in range(3) for i in range(4)]))
def read_curve(at):
    values=struct.unpack('<12f',u.mem_read(at,48));return [[values[axis*4+i] for axis in range(3)] for i in range(4)]
def execute(fn,arguments,return_float=False):
    sp=0x1000f000;w32(sp,STOP)
    for i,n in enumerate(arguments):w32(sp+4+i*4,n)
    if return_float:u.mem_write(STOP,b'\xd9\x1d'+struct.pack('<I',LENGTH))
    u.reg_write(UC_X86_REG_ESP,sp);end=STOP+6 if return_float else STOP
    u.emu_start(fn,end,count=4000000)
    if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError('Native math did not return within bounded execution')
    if return_float:return struct.unpack('<f',u.mem_read(LENGTH,4))[0]
cases=[[[0,0,0],[100/3,0,0],[200/3,0,0],[100,0,0]],[[0,0,0],[65,-25,12],[15,100,24],[100,100,40]],[[0,0,0],[100,0,0],[0,100,0],[0,0,0]],[[0,0,0]]*4,[[0,0,0],[0,0,0],[50,20,4],[100,100,30]]]
rng=random.Random(625e901034)
for _ in range(100):cases.append([[rng.uniform(-1024,1024),rng.uniform(-1024,1024),rng.uniform(-30,150)] for _ in range(4)])
rows=[]
for index,controls in enumerate(cases):
    tolerance=[.001,.1,1][index%3];distance=[-24,-12.6,0,12.6,24][index%5]
    put(controls);execute(0x625580,[CURVE,LEFT,RIGHT]);split=[read_curve(LEFT),read_curve(RIGHT)]
    estimate=execute(0x625d10,[CURVE,ERROR],True);error=struct.unpack('<f',u.mem_read(ERROR,4))[0]
    length=execute(0x625e90,[CURVE,fbits(tolerance)],True)
    execute(0x6251e0,[fbits(distance),CURVE]);offset=read_curve(CURVE)
    if not all(math.isfinite(v) for point in offset for v in point):offset=None
    rows.append(dict(controls=controls,tolerance=tolerance,distance=distance,split=split,estimate=estimate,error=error,length=length,offset=offset))
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00625580','00625d10','00625e90','006251e0'],'scope':'Original pure-math instructions executed offline. Float-return values captured with an x87 FSTP wrapper matching the caller. RSQRTSS approximation is instruction-engine-specific, not proof of exact live CPU behavior.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n')
print(json.dumps({'nativeCurveCases':len(rows),'fixture':str(args.out)}))
