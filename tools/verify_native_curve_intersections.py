"""Offline original cubic root, bound and planar intersection references."""
import argparse,hashlib,json,random,struct,math
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ESP,UC_X86_REG_EIP,UC_X86_REG_XMM0,UC_X86_REG_XMM1
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-curve-intersections.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x100000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
INPUT,A,B,START,END,OUT_A,OUT_B=0x20000000,0x20001000,0x20002000,0x20003000,0x20003100,0x20004000,0x20005000
STOP=0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,v):u.mem_write(at,struct.pack('<'+'f'*len(v),*v))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def scalar(n):return n if math.isfinite(n) else None
def read_xmm(reg):return struct.unpack('<d',struct.pack('<Q',u.reg_read(reg)&0xffffffffffffffff))[0]
def ret():
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4)
def hook(uc,at,size,data):
 a=read_xmm(UC_X86_REG_XMM0)
 try:result=math.pow(a,read_xmm(UC_X86_REG_XMM1)) if at==0xa96be8 else math.acos(a) if at==0xa96dd2 else math.cos(a)
 except (ValueError,OverflowError):result=float('nan')
 u.reg_write(UC_X86_REG_XMM0,struct.unpack('<Q',struct.pack('<d',result))[0]);ret()
for at in [0xa96be8,0xa96dd2,0xa96bca]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
angles={'anglePi':struct.unpack('<f',struct.pack('<f',math.pi))[0],'orientedFullTurn':struct.unpack('<f',struct.pack('<f',math.pi*2))[0]}
floats(0xdecbbc,[angles['anglePi']]);floats(0xdecbc0,[angles['orientedFullTurn']])
def call(fn,*args):
 sp=0x100ff000;w32(sp,STOP)
 for i,n in enumerate(args):w32(sp+4+i*4,n)
 u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(fn,STOP,count=8000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(f'Native curve helper {fn:x} did not return')
 return u.reg_read(UC_X86_REG_EAX)
def write_curve(at,c):floats(at,[c[i][axis] for axis in range(3) for i in range(4)])
def roots(c):
 floats(INPUT,c);n=call(0x51d650 if len(c)==3 else 0x51d750,INPUT,OUT_A);return [scalar(rf(OUT_A+4*i)) for i in range(n)]
def bounds(v):
 call(0x6258f0,*map(bits,v),OUT_A,OUT_B);return [rf(OUT_A),rf(OUT_B)]
def segment(start,end,c):
 floats(START,start);floats(END,end);write_curve(A,c);n=call(0x6273c0,START,END,A,OUT_A,OUT_B);return [{'lineT':rf(OUT_A+4*i),'curveT':rf(OUT_B+4*i)} for i in range(n)]
def intersect(a,b,options):
 write_curve(A,a);write_curve(B,b);n=call(0x627e70,A,B,bits(options['tolerance']),options['maxResults'],OUT_A,OUT_B);return [{'a':rf(OUT_A+4*i),'b':rf(OUT_B+4*i)} for i in range(n)]
polynomials=[]
for c in [[0,0,0],[1,0,0],[2,4,0],[1,-2,1],[-1,0,1],[1,0,1],[6,-5,1],[0,1,1],[-6,11,-6,1],[-8,24,-9,1],[0,0,0,1],[-1,0,0,1],[1,0,0,1],[0,-3,0,1],[2,-3,0,1],[1,1,1,1]]:polynomials.append({'coefficients':c,'expected':roots(c)})
for lead in [-1/65536,-1/131072,0,1/131072,1/65536]:c=[1,2,3,lead];polynomials.append({'coefficients':c,'expected':roots(c)})
rng=random.Random(627530)
for _ in range(90):
 c=[rng.uniform(-10,10) for i in range(rng.choice([3,4]))];polynomials.append({'coefficients':c,'expected':roots(c)})
axis_bounds=[]
for v in [[0,3,3,0],[0,1,2,3],[0,3,0,3],[0,0,0,0],[3,2,1,0],[0,1,1,0],[0,-3,-3,0]]:axis_bounds.append({'values':v,'expected':bounds(v)})
for _ in range(60):
 v=[rng.uniform(-100,100) for i in range(4)];axis_bounds.append({'values':v,'expected':bounds(v)})
def line(start,end):return [[start[j]+(end[j]-start[j])*i/3 for j in range(3)] for i in range(4)]
straight=line([0,0,0],[10,0,0]);cross=line([5,-5,0],[5,5,0]);arch=[[0,0,0],[1,3,0],[2,3,0],[3,0,0]];trough=[[0,2,0],[1,-1,0],[2,-1,0],[3,2,0]]
segments=[]
for x in [-.0002,-.0001,-.00005,0,1,1.00005,1.0001,1.0002]:
 start=[0,0,0];end=[1,0,0];c=line([x,-1,0],[x,1,0]);segments.append({'start':start,'end':end,'curve':c,'expected':segment(start,end,c)})
for start,end,c in [([0,0,0],[1,0,0],[[0,-8,0],[1/3,0,0],[2/3,5,0],[1,8,0]]),([0,0,0],[3,0,0],arch),([0,1,0],[3,1,0],arch),([0,0,0],[10,0,0],cross),([0,0,0],[0,0,0],straight),([0,0,0],[10,0,0],straight)]:segments.append({'start':start,'end':end,'curve':c,'expected':segment(start,end,c)})
for _ in range(50):
 start=[rng.uniform(-10,10),rng.uniform(-10,10),0];end=[rng.uniform(-10,10),rng.uniform(-10,10),0];c=[[rng.uniform(-10,10),rng.uniform(-10,10),rng.uniform(-5,5)] for i in range(4)];segments.append({'start':start,'end':end,'curve':c,'expected':segment(start,end,c)})
intersections=[]
for a,b in [(straight,cross),(cross,straight),(straight,straight),(arch,trough),(arch,line([0,1,0],[3,1,0])),(straight,line([0,1,0],[10,1,0])),([[0,0,0],[10,10,0],[-10,10,0],[0,0,0]],line([-5,5,0],[5,5,0]))]:
 for tolerance in [.01,.1,1]:
  for capacity in [0,1,3,9]:
   o={'tolerance':tolerance,'maxResults':capacity};intersections.append({'a':a,'b':b,'options':o,'expected':intersect(a,b,o)})
for _ in range(40):
 a=[[rng.uniform(-20,20),rng.uniform(-20,20),rng.uniform(-100,100)] for i in range(4)];b=[[rng.uniform(-20,20),rng.uniform(-20,20),rng.uniform(-100,100)] for i in range(4)];o={'tolerance':rng.choice([.01,.1,.5]),'maxResults':rng.choice([1,3,9])};intersections.append({'a':a,'b':b,'options':o,'expected':intersect(a,b,o)})
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'angleConstants':angles,'routines':['0051d650','0051d750','006258f0','00626770','00626e50','006273c0','00627530','00627e70'],'scope':'Original quadratic/cubic roots, axis extrema, segment/cubic and full planar recursive intersection instructions. Imported SSE pow/acos/cos supplied by host libm; two angle globals explicitly supplied canonical values, not recovered runtime defaults. Null root values record source nonfinite outputs. No live game, junction corner builder or browser integration.'}
text=json.dumps(header,indent=2)[:-2]+',\n'+',\n'.join('  '+json.dumps(name)+': [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ]' for name,rows in [('polynomials',polynomials),('bounds',axis_bounds),('segments',segments),('intersections',intersections)])+'\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'polynomials':len(polynomials),'axisBounds':len(axis_bounds),'segments':len(segments),'intersections':len(intersections),'nonfinitePolynomialCases':sum(None in r['expected'] for r in polynomials),'fixture':str(args.out)}))
