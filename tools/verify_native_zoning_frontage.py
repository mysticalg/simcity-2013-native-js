"""Offline original frontage driver references, with supplied persistent allocation."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-frontage.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
CURVE,DISTANCES,METRICS,LENGTHS=0x20000000,0x20001000,0x20002000,0x20007000
CURSOR,WALKER,WORLD,VTBL,BOX,GEOMETRY,META,START,END,LAST,DIMS,FLOAT=0x20008000,0x20009000,0x2000a000,0x2000a100,0x2000a200,0x2000b000,0x2000c000,0x2000e000,0x2000e100,0x2000e200,0x2000f000,0x2000f100
STOP=0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def read_f(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def vector(at):return list(struct.unpack('<fff',u.mem_read(at,12)))
def call(fn,arguments,this=0,return_float=False):
    sp=0x1000f000;w32(sp,STOP)
    for i,n in enumerate(arguments):w32(sp+4+i*4,n)
    if return_float:u.mem_write(STOP,b'\xd9\x1d'+struct.pack('<I',FLOAT))
    u.ctl_remove_cache(STOP,STOP+16);u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,sp)
    end=STOP+6 if return_float else STOP;u.emu_start(fn,end,count=4000000)
    if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError(f'Native routine {fn:x} did not terminate')
    return read_f(FLOAT) if return_float else u.reg_read(UC_X86_REG_EAX)
def ret(value,pop=0):
    sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
records=[]
def hook(uc,at,size,data):
    if at==0x30000100:ret(BOX)
    elif at==0x6f1f70:
        sp=uc.reg_read(UC_X86_REG_ESP);output,geometry,dimensions,metadata,previous=[r32(sp+4+i*4) for i in range(5)]
        records.append({'points':[vector(geometry+offset) for offset in [0x18,0x24,0x30,0x3c]],'distance':read_f(metadata+0x14),'startFraction':read_f(metadata+0x1c)})
        w32(output,len(records)-1);w32(output+4,0);ret(output,20)
u.hook_add(UC_HOOK_CODE,hook,begin=0x30000100,end=0x30000100);u.hook_add(UC_HOOK_CODE,hook,begin=0x6f1f70,end=0x6f1f70)
def run(curves,options):
    records.clear();u.mem_write(CURSOR,bytes(0x8000))
    prefix=0;lengths=[]
    for i,controls in enumerate(curves):
        at=CURVE+48*i;u.mem_write(at,struct.pack('<12f',*[controls[j][axis] for axis in range(3) for j in range(4)]))
        call(0x8b8720,[at,0,struct.unpack('<I',struct.pack('<f',prefix))[0],DISTANCES+32*i,METRICS+32*i,8])
        length=call(0x625e90,[at,struct.unpack('<I',struct.pack('<f',.001))[0]],return_float=True);lengths.append(length)
        prefix=struct.unpack('<f',struct.pack('<f',prefix+length))[0]
    total=read_f(DISTANCES+32*len(curves)-4);floats(LENGTHS,lengths);floats(0xff2a5c,[0,0,1])
    w32(CURSOR,CURVE);w32(CURSOR+4,CURVE+48*len(curves));w32(CURSOR+8,CURVE+48*len(curves));w32(CURSOR+0x10,LENGTHS);floats(CURSOR+0x34,[total]);w32(CURSOR+0x38,DISTANCES);w32(CURSOR+0x3c,DISTANCES+32*len(curves));w32(CURSOR+0x40,DISTANCES+32*len(curves))
    w32(WALKER,WORLD);w32(WALKER+4,CURSOR);w32(WALKER+8,META);w32(WALKER+0xc,GEOMETRY);floats(WALKER+0x10,[options['stride']])
    w32(WORLD,VTBL);w32(VTBL+0xac,0x30000100);floats(BOX,options['bounds']);floats(GEOMETRY,[options['stride'],options['depth'],1024]);floats(DIMS,[options['depth'],options['depth']**2])
    floats(META+0x10,[options['side'],options['distance'],options.get('rangeTotal',total),options['startFraction']])
    for at,key in [(START,'start'),(END,'end')]:w32(at,options[key]['piece']);floats(at+4,[options[key]['parameter']])
    w32(LAST,-1);w32(LAST+4,-1)
    call(0x6f40d0,[GEOMETRY,DIMS,META,WALKER,CURSOR,START,END,LAST],WORLD)
    call(0x8689a0,[START],CURSOR)
    return {'records':list(records),'distance':read_f(META+0x14),'startFraction':read_f(META+0x1c),'cursorDistance':read_f(CURSOR+0x30),'marker':{'piece':r32(START),'parameter':read_f(START+4)}}
def straight(length=100,x=0,y=0,z=0):return [[x,y,z],[x+length/3,y,z],[x+2*length/3,y,z],[x+length,y,z]]
cases=[]
def add(curves,**options):
    o={'bounds':[-1024,-1024,-1000,1024,1024,1000],'stride':8,'depth':128,'side':1,'start':{'piece':0,'parameter':0},'end':{'piece':len(curves)-1,'parameter':1},'distance':0,'startFraction':0};o.update(options)
    cases.append({'curves':curves,'options':o,'expected':run(curves,o)})
for length in [.2,.49,.5,1,3.9,4,7.9,8,9,11.99,12,12.01,16,20,24,100,128,256]:add([straight(length)])
for side in [-1,0,1]:
    for c in [straight(),[[0,0,0],[65,-25,12],[15,100,24],[100,100,40]],[[0,0,0],[100,0,0],[0,100,0],[0,0,0]]]:add([c],side=side)
for bounds in [[20,-500,-100,70,500,100],[-500,20,-100,500,70,100],[200,-500,-100,300,500,100],[0,0,0,100,0,0]]:add([straight()],bounds=bounds)
for start,end in [(.2,.8),(.8,.2),(0,0),(1,1),(.5,1),(-.1,1),(0,1.1)]:add([straight()],start={'piece':0,'parameter':start},end={'piece':0,'parameter':end},distance=20,startFraction=.2)
for count in [2,3,5]:
    curves=[straight(30,x=i*30,z=i) for i in range(count)];add(curves);add(curves,start={'piece':1,'parameter':.2},end={'piece':count-1,'parameter':.8},distance=36,startFraction=.25)
for total in [50,400]:add([straight()],rangeTotal=total)
rng=random.Random(86_50_40)
for _ in range(24):
    controls=[[rng.uniform(-100,100),rng.uniform(-100,100),rng.uniform(-10,50)] for _ in range(4)]
    add([controls],side=rng.choice([-1,1]),depth=rng.choice([24,48,128]),stride=rng.choice([4,8,16]))
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['006f40d0','0086aa50','0086ac90','0086ad50','00868d10','00868b20','00868aa0'],'scope':'Original frontage driver, distance cursor and geometry instructions. Supplied cubic/arc tables, canonical Z-up vector and world bounds; persistent frontage allocation stubbed. No city process access, lifecycle or road-to-edge collection.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in cases)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeFrontageCases':len(cases),'fixture':str(args.out)}))
