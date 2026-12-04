"""Offline original connected-arm angle collection and four-slot layout."""
import argparse,hashlib,json,random,struct,math,itertools
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-arms.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
TRANSPORT,TANGENTS,SEGMENTS,ANGLES,DIRECTIONS,POINTERS,ORDER,SLOTS,VECTORS,TEMP,ARG,RESULT=0x20000000,0x20001000,0x20003000,0x20005000,0x20005100,0x20005200,0x20005300,0x20005400,0x20005500,0x20006000,0x20007000,0x20007100
STOP=0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,v):u.mem_write(at,struct.pack('<'+'f'*len(v),*v))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def rd(at):return struct.unpack('<d',u.mem_read(at,8))[0]
def wd(at,n):u.mem_write(at,struct.pack('<d',n))
def ret(value=0,pop=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
# Only analysis memory is patched: source math bodies run unchanged, while
# imported acos/floor resolve to host-libm callbacks returning an x87 double.
u.mem_write(STOP+0x400,b'\xdd\x05'+struct.pack('<I',RESULT)+b'\xc3')
u.mem_write(0xa96dcc,b'\xdd\x1d'+struct.pack('<I',ARG)+b'\xe9'+struct.pack('<i',STOP+0x300-(0xa96dcc+11)))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==STOP+0x300:wd(RESULT,math.acos(rd(ARG)));uc.reg_write(UC_X86_REG_EIP,STOP+0x400)
 elif at==0xa96bc4:wd(RESULT,math.floor(rd(sp+4)));uc.reg_write(UC_X86_REG_EIP,STOP+0x400)
 elif at==0x827c70:
  this=uc.reg_read(UC_X86_REG_ECX);count=r32(sp+4);w32(this,TEMP);w32(this+4,TEMP+8*count);w32(this+8,TEMP+256);ret(0,4)
 elif at==0x401270:ret() # Supplied temporary storage release.
for at in [STOP+0x300,0xa96bc4,0x827c70,0x401270]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def call(at,values,read_float=False):
 sp=0x1000f000;w32(sp,STOP)
 for i,v in enumerate(values):w32(sp+4+i*4,v)
 end=STOP
 if read_float:u.mem_write(STOP,b'\xd9\x1d'+struct.pack('<I',ARG));u.ctl_remove_cache(STOP,STOP+16);end=STOP+6
 u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(at,end,count=1000000)
 if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError('Native junction arm helper did not return')
 return rf(ARG) if read_float else u.reg_read(UC_X86_REG_EAX)
def setup(c):
 u.mem_write(TRANSPORT,bytes(0x10000));u.mem_write(0x10000000,bytes(0x10000))
 for key,at in [('quarterTurn',0xe0a6bc),('halfTurn',0xe0a6c0),('fullTurn',0xe0a6c4),('anglePi',0xdecbbc),('orientedFullTurn',0xdecbc0)]:floats(at,[c[key]])
def layout(angles):
 floats(ANGLES,angles)
 for i in range(4):w32(ORDER+4*i,-1);w32(SLOTS+4*i,-1)
 count=call(0x829600,[ANGLES,len(angles),ORDER,SLOTS])
 return {'slotCount':count,'order':[r32(ORDER+4*i) for i in range(len(angles))],'slots':[r32(SLOTS+4*i) for i in range(len(angles))]}
def collect(row):
 setup(row['options']['angleConstants']);s=row['transport'];w32(TRANSPORT+0x48,TANGENTS);w32(TRANSPORT+0x7c,SEGMENTS)
 for i,v in enumerate(s['tangents']):floats(TANGENTS+12*i,v)
 for i,r in s['segments']:
  w32(SEGMENTS+28*i+8,r['startTangent']);w32(SEGMENTS+28*i+12,r['endTangent'])
 for i,n in enumerate(row['connections']):w32(VECTORS+4*i,n)
 options=row['options'];values=[TRANSPORT,VECTORS,len(row['connections']),POINTERS,ANGLES,DIRECTIONS,*map(bits,options['orientationVector']),*map(bits,options['referenceVector'])]
 call(0x825410,values)
 arms=[]
 for i,n in enumerate(row['connections']):arms.append({'encoded':n,'segmentIndex':(r32(POINTERS+4*i)-SEGMENTS)//28,'endpoint':n&1,'direction':[rf(DIRECTIONS+12*i+4*axis) for axis in range(3)],'angle':rf(ANGLES+4*i)})
 return {'arms':arms,'layout':layout([a['angle'] for a in arms])}
canonical={'quarterTurn':f(math.pi/2),'halfTurn':f(math.pi),'fullTurn':f(math.pi*2),'anglePi':f(math.pi),'orientedFullTurn':f(math.pi*2)}
configs=[canonical,{'quarterTurn':1,'halfTurn':2,'fullTurn':4,'anglePi':2,'orientedFullTurn':f(math.pi*2)}]
layouts=[]
for c in configs:
 period=c['fullTurn'];q=c['quarterTurn'];setup(c)
 for n in [0,1,2,3,4]:
  for values in itertools.permutations([0,q,q*2,q*3],n):layouts.append({'angles':list(values),'constants':c,'expected':layout(values)})
 for values in [[0,0],[0,q*.49],[0,q*.5],[0,q*.500001],[0,q*1.5],[0,q*2.5],[0,q*3.5],[period,0],[-q,q],[0,0,0],[q,q,0,q],[period*3,-period,period*.25,0]]:layouts.append({'angles':values,'constants':c,'expected':layout(values)})
rng=random.Random(829600)
for _ in range(100):
 c=rng.choice(configs);setup(c);angles=[rng.uniform(-c['fullTurn']*2,c['fullTurn']*3) for i in range(rng.randrange(1,5))];layouts.append({'angles':angles,'constants':c,'expected':layout(angles)})
angle_cases=[]
for a,b,axis in [([1,0,0],[1,0,0],[0,0,1]),([1,0,0],[0,1,0],[0,0,1]),([1,0,0],[0,-1,0],[0,0,1]),([1,0,0],[-1,0,0],[0,0,1]),([1,0,0],[0,0,0],[0,0,1]),([0,0,1],[0,1,0],[1,0,0])]:
 setup(canonical);floats(VECTORS,a);floats(VECTORS+16,b);floats(VECTORS+32,axis);angle_cases.append({'a':a,'b':b,'orientation':axis,'fullTurn':canonical['orientedFullTurn'],'expected':call(0x51e110,[VECTORS,VECTORS+16,VECTORS+32],True)})
for b in [[1.0001,0,0],[-1.0001,0,0],[1,.000001,0],[1,-.000001,0],[0,1,0],[0,-1,0]]:
 a=[1,0,0];axis=[0,0,-1];setup(canonical);floats(VECTORS,a);floats(VECTORS+16,b);floats(VECTORS+32,axis);angle_cases.append({'a':a,'b':b,'orientation':axis,'fullTurn':canonical['orientedFullTurn'],'expected':call(0x51e110,[VECTORS,VECTORS+16,VECTORS+32],True)})
collections=[]
for count in [0,1,2,3,4]:
 for reverse in [False,True]:
  s={'tangents':[[math.cos(i*math.pi/2)*100,math.sin(i*math.pi/2)*100,i*3] for i in range(8)],'segments':[[i,{'startTangent':2*i,'endTangent':2*i+1}] for i in range(4)]}
  row={'transport':s,'connections':[2*i+int(reverse) for i in range(count)],'options':{'referenceVector':[1,0,0],'orientationVector':[0,0,1],'angleConstants':canonical}};row['expected']=collect(row);collections.append(row)
for _ in range(40):
 s={'tangents':[[rng.uniform(-200,200),rng.uniform(-200,200),rng.uniform(-20,40)] for i in range(8)],'segments':[[i,{'startTangent':2*i,'endTangent':2*i+1}] for i in range(4)]}
 row={'transport':s,'connections':rng.sample(range(8),rng.randrange(1,5)),'options':{'referenceVector':rng.choice([[1,0,0],[0,1,0]]),'orientationVector':[0,0,1],'angleConstants':canonical}};row['expected']=collect(row);collections.append(row)
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00825410','0051e110','00829600','0051d2f0','008279f0'],'scope':'Original tangent orientation/normalization, oriented-angle body, complete four-slot layout, sorting and wrapped angle-distance arithmetic. Imported acos/floor supplied by host libm and temporary vector storage supplied; angle globals/reference vectors explicitly set synthetic inputs, not recovered runtime values. Does not generate junction corners, resolve source graph/resource data or verify live gameplay.'}
text=json.dumps({**header,'layouts':layouts,'angles':angle_cases,'collections':collections},indent=2,allow_nan=False)+'\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeLayouts':len(layouts),'nativeAngles':len(angle_cases),'nativeArmCollections':len(collections),'fixture':str(args.out)}))
