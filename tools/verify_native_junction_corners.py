"""Offline complete original junction corner builder and curve helper references."""
import argparse,hashlib,json,random,struct,math
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ESP,UC_X86_REG_EIP,UC_X86_REG_XMM0,UC_X86_REG_XMM1
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-corners.json');args=p.parse_args()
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
 try:result=math.pow(a,read_xmm(UC_X86_REG_XMM1)) if at==0xa96be8 else math.acos(a) if at==0xa96dd2 else math.sin(a) if at==0xa96bd0 else math.cos(a)
 except (ValueError,OverflowError):result=float('nan')
 u.reg_write(UC_X86_REG_XMM0,struct.unpack('<Q',struct.pack('<d',result))[0]);ret()
for at in [0xa96be8,0xa96dd2,0xa96bca,0xa96bd0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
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

CENTER,ANGLES,CHAINS,WIDTHS,POINTS,METRICS=0x20006000,0x20006100,0x20006200,0x20007000,0x20007100,0x20007200
trace={}
def record(uc,at,size,data):
 name={0x825c3c:'intersectionSearches',0x825fd4:'oppositeFastPaths',0x826140:'fallbacks',0x825f9b:'acceptedSearches',0x825d21:'rejectedFirst',0x825d4f:'rejectedSecond'}[at];trace[name]=trace.get(name,0)+1
for at in [0x825c3c,0x825fd4,0x826140,0x825f9b,0x825d21,0x825d4f]:u.hook_add(UC_HOOK_CODE,record,begin=at,end=at)
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
canonical={'quarterTurn':f(math.pi/2),'halfTurn':f(math.pi),'fullTurn':f(math.pi*2),'anglePi':f(math.pi),'orientedFullTurn':f(math.pi*2)}
config={'angleConstants':canonical,'emptyCurveRow':[0,0,0,0],'rotationAxis':[0,0,1],'referenceVector':[1,0,0],'fallbackPoint':[0,0],'repairKnownDefects':False}
empty=[[0,0,0] for i in range(4)]
def read_curve(at):
 v=[rf(at+4*i) for i in range(12)];return [[v[axis*4+i] for axis in range(3)] for i in range(4)]
def line(start,end):return [[start[j]+(end[j]-start[j])*i/3 for j in range(3)] for i in range(4)]
def corner(row):
 trace.clear();u.mem_write(0x10000000,bytes(0x100000));u.mem_write(CENTER,bytes(0x2000));data=row['input'];opt=row['options'];c=opt['angleConstants']
 for key,at in [('quarterTurn',0xe0a6bc),('halfTurn',0xe0a6c0),('fullTurn',0xe0a6c4),('anglePi',0xdecbbc),('orientedFullTurn',0xdecbc0)]:floats(at,[c[key]])
 floats(0xfef0c0,opt['emptyCurveRow']);floats(0xfef1bc,opt['rotationAxis']);floats(0xfef24c,opt['referenceVector']);floats(0xfef0ac,opt['fallbackPoint'])
 floats(CENTER,data['center']);floats(ANGLES,data['angles']);floats(WIDTHS,data['widths'])
 for i,chain in enumerate(data['chains']):
  for j,curve in enumerate(chain):write_curve(CHAINS+i*192+j*48,curve)
 write_curve(CHAINS+len(data['chains'])*192,opt['trailingCurve'])
 call(0x825570,CENTER,ANGLES,CHAINS,len(data['angles']),WIDTHS,POINTS,METRICS if opt.get('withLimits',True) else 0)
 points=[[rf(POINTS+12*i+4*k) for k in range(3)] for i in range(len(data['angles']))];limits=[]
 for i in range(len(data['angles'])):
  p=METRICS+28*i;limits.append({'width':rf(p),'first':{'parameter':rf(p+4),'piece':r32(p+12),'extension':rf(p+20)},'second':{'parameter':rf(p+8),'piece':r32(p+16),'extension':rf(p+24)}})
 result={'points':points,'limits':limits if opt.get('withLimits',True) else None}
 if any(not math.isfinite(v) for point in points for v in point):raise ValueError('Nonfinite native corner output')
 return result,dict(trace)
def arm(center,angle,count=1,bend=0,length=100,slope=0):
 chain=[];start=list(center)
 for i in range(count):
  theta=angle+bend*i;end=[start[0]+length*math.cos(theta),start[1]+length*math.sin(theta),start[2]+slope]
  c=line(start,end);c[1][0]+=bend*length*.3;c[2][1]-=bend*length*.2;chain.append(c);start=end
 return chain+[empty]*(4-count)
rows=[]
def add(center,angles,widths,counts=None,bend=0,**options):
 counts=counts or [1]*len(angles);slope=options.pop('slope',0);data={'center':center,'angles':angles,'widths':widths,'chains':[arm(center,a,count,bend=bend,slope=slope) for a,count in zip(angles,counts)]};opt={**config,'trailingCurve':empty,**options};row={'input':data,'options':opt};row['expected'],row['trace']=corner(row);rows.append(row)
add([0,0,0],[],[])
for angles_ in [[0],[0,math.pi/2],[0,math.pi],[0,math.pi/2,math.pi],[0,math.pi/2,math.pi,math.pi*1.5],[0,.1],[0,math.pi-.1]]:
 for count in [1,2,4]:
  add([13,-27,19],angles_,[24 if i%2==0 else 48 for i in range(len(angles_))],[count]*len(angles_),bend=0 if count==1 else .12)
  add([13,-27,19],angles_,[24]*len(angles_),[count]*len(angles_),withLimits=False)
for width in [0,1,24,48,96]:add([0,0,12],[0,math.pi/2,math.pi,math.pi*1.5],[width]*4,[1,0,1,0])
rng=random.Random(825570)
for i in range(36):
 n=rng.randrange(1,5);angles_=sorted(rng.uniform(0,math.pi*2) for k in range(n));add([rng.uniform(-250,250),rng.uniform(-250,250),rng.uniform(-25,100)],angles_,[rng.choice([8,24,48]) for k in range(n)],[rng.randrange(1,5) for k in range(n)],bend=rng.choice([-.2,0,.15]),slope=rng.uniform(-3,3),trailingCurve=arm([17,19,0],.7)[0] if i%2 else empty)
for i in range(36):
 n=rng.randrange(1,5);angles_=sorted(rng.uniform(-math.pi*4,math.pi*6) for k in range(n));add([rng.uniform(-50,50),rng.uniform(-50,50),rng.uniform(-25,100)],angles_,[rng.choice([8,24,48]) for k in range(n)],[rng.randrange(1,5) for k in range(n)],bend=rng.choice([-.25,.2]),rotationAxis=rng.choice([[1,0,0],[0,1,0],[.577350269,.577350269,.577350269]]),referenceVector=rng.choice([[0,1,0],[.3,.6,.74161985]]),trailingCurve=arm([1,2,3],1.1)[0])
for i in range(12):
 row_pattern=[1,2,3,4] if i%2 else [0,0,0,0];sentinel=[[n,n,n] for n in row_pattern];angles_=[0,math.pi/2,math.pi,math.pi*1.5];data={'center':[31,-42,7],'angles':angles_,'widths':[24,48,24,48],'chains':[[arm([31,-42,7],a)[0],sentinel,sentinel,sentinel] if k%2==0 else [sentinel]*4 for k,a in enumerate(angles_)]};opt={**config,'emptyCurveRow':row_pattern,'trailingCurve':sentinel};row={'input':data,'options':opt};row['expected'],row['trace']=corner(row);rows.append(row)
helpers=[]
for i in range(35):
 c=[[rng.uniform(-500,500),rng.uniform(-500,500),rng.uniform(-25,100)] for k in range(4)];t=rng.choice([0,.25,.5,1,rng.uniform(-.5,1.5)]);distance=rng.choice([-24,-12,0,12,24]);write_curve(A,c);call(0x6244c0,OUT_A,A,bits(t));derivative=[rf(OUT_A+4*k) for k in range(3)];call(0x6263e0,A,bits(t),bits(distance),OUT_A,OUT_B);point={'point':[rf(OUT_A+4*k) for k in range(3)],'derivative':[rf(OUT_B+4*k) for k in range(3)]};start=c[0];end=c[3];call(0x6261d0,*map(bits,start+end),OUT_A);helpers.append({'curve':c,'parameter':t,'distance':distance,'derivative':derivative,'offsetPoint':point,'straight':read_curve(OUT_A)})
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00825570','006261d0','006263e0','006244c0','00823790'],'scope':'Complete original corner builder, offsets, original recursive intersections and fallback line instructions. Explicit synthetic angle/sentinel/rotation/reference globals and source-visible trailing cubic storage; imported SSE pow/acos/cos/sin supplied host libm. RSQRTSS has instruction-engine-specific approximation. No original node graph producer, runtime constants or live renderer integration.'}
text=json.dumps(header,indent=2)[:-2]+',\n'+',\n'.join('  '+json.dumps(name)+': [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in values)+'\n  ]' for name,values in [('helpers',helpers),('corners',rows)])+'\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeCorners':len(rows),'helpers':len(helpers),'traceTotals':{k:sum(r['trace'].get(k,0) for r in rows) for k in set(k for r in rows for k in r['trace'])},'fixture':str(args.out)}))
