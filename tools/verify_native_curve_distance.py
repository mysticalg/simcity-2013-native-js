"""Offline native distance-parameter table and lookup references; no game access."""
import argparse,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-curve-distance.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
CURVE,DISTANCES,METRICS,VEC,FLOAT,TABLE,BIN,STOP=0x20000000,0x20001000,0x20002000,0x20003000,0x20004000,0x20005000,0x20006000,0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fbits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def get_f(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def execute(fn,arguments,return_float=False):
    sp=0x1000f000;w32(sp,STOP)
    for i,n in enumerate(arguments):w32(sp+4+i*4,n)
    if return_float:u.mem_write(STOP,b'\xd9\x1d'+struct.pack('<I',FLOAT))
    u.ctl_remove_cache(STOP,STOP+16)
    u.reg_write(UC_X86_REG_ECX,TABLE);u.reg_write(UC_X86_REG_ESP,sp)
    end=STOP+6 if return_float else STOP;u.emu_start(fn,end,count=4000000)
    if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError(f'Native distance routine {fn:x} did not terminate: EIP={u.reg_read(UC_X86_REG_EIP):x}, ESP={u.reg_read(UC_X86_REG_ESP):x}, args={arguments}')
    return get_f(FLOAT) if return_float else u.reg_read(UC_X86_REG_EAX)
def put(controls):u.mem_write(CURVE,struct.pack('<12f',*[controls[i][axis] for axis in range(3) for i in range(4)]))
def arc(controls,override=0,offset=0):
    put(controls);execute(0x8b8720,[CURVE,fbits(override),fbits(offset),DISTANCES,METRICS,8])
    d=list(struct.unpack('<8f',u.mem_read(DISTANCES,32)));k=list(struct.unpack('<8f',u.mem_read(METRICS,32)))
    return {'distances':d,'curvatures':k} if all(math.isfinite(n) for n in d+k) else None
def query_rows(distances):
    u.mem_write(DISTANCES,struct.pack('<'+'f'*len(distances),*distances));w32(TABLE,DISTANCES);w32(TABLE+4,DISTANCES+4*len(distances))
    parameters=[];positions=[]
    for piece in range(len(distances)//8):
        for t in [-.1,0,.125,.35,.5,.999,1,1.1]:parameters.append({'piece':piece,'parameter':t,'expected':execute(0x8b8b90,[piece,fbits(t)],True)})
    for distance in [-1,0,*distances,distances[-1]*.43,distances[-1]+1]:
        piece=execute(0x8b90e0,[fbits(distance),FLOAT,BIN]);t=get_f(FLOAT);bin_index=struct.unpack('<i',u.mem_read(BIN,4))[0]
        positions.append({'distance':distance,'expected':{'piece':piece,'parameter':t,'bin':bin_index}})
    return {'distances':distances,'parameters':parameters,'positions':positions}
controls_list=[[[0,0,0],[100/3,0,0],[200/3,0,0],[100,0,0]],[[0,0,0],[65,-25,12],[15,100,24],[100,100,40]],[[0,0,0],[100,0,0],[0,100,0],[0,0,0]]]
rng=random.Random(8_90_10_34)
for _ in range(30):controls_list.append([[rng.uniform(-1024,1024),rng.uniform(-1024,1024),rng.uniform(-30,150)] for _ in range(4)])
rows=[];lookups=[]
for index,controls in enumerate(controls_list):
    override=0 if index%2==0 else 150;offset=0 if index%3 else 200
    result=arc(controls,override,offset)
    samples=[]
    for t in [0,.125,.35,.5,.875,1]:
        put(controls);execute(0x6244c0,[VEC,CURVE,fbits(t)]);derivative=list(struct.unpack('<3f',u.mem_read(VEC,12)))
        k=execute(0x6246a0,[CURVE,fbits(t)],True);samples.append({'parameter':t,'derivative':derivative,'curvature':k})
    rows.append({'controls':controls,'length':override,'offset':offset,'expected':result,'samples':samples})
    if offset==0 and result:lookups.append(query_rows(result['distances']))
first=arc(controls_list[0]);second=arc(controls_list[1],offset=first['distances'][-1]);lookups.append(query_rows(first['distances']+second['distances']))
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['008b8720','008b8b90','008b90e0','006244c0','006246a0'],'scope':'Original pure-math/table instructions with supplied buffers; x87 return floats captured with FSTP. Not a road selector, frontage lifecycle or live execution trace.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "tables": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ],\n  "lookups": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in lookups)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n')
print(json.dumps({'nativeArcTableCases':len(rows),'nativeLookupTables':len(lookups),'fixture':str(args.out)}))
