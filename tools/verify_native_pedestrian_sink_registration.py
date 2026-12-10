"""Execute complete original walker sink callback and all-matching point collectors."""
import json, struct, random, hashlib
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

receipt=json.loads(Path('work/native-runtime/simcity-text-30552-20261204T150541928908.json').read_text())
code=Path(receipt['dump']).read_bytes();raw=Path(receipt['module']).read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
assert hashlib.sha256(code).hexdigest()==code_sha and hashlib.sha256(raw).hexdigest()==exe_sha
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
THIS,VT,CORE,CVT,REG,RVT,UNIT,TARGET,SCENE,PROPS,MAP,POINTS,SINK= [0x30000000+i*0x1000 for i in range(13)]
STACK,STOP=0x10008000,0x40000000
trace=[];current=None;has_points=False;authoredPoints=set()
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(n):return n if n<0x80000000 else n-0x100000000
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def vec(at):return list(struct.unpack('<3f',u.mem_read(at,12)))
def ret(pop=0,value=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop);u.reg_write(UC_X86_REG_EAX,value&0xffffffff)
def point(at):return {'path':struct.unpack('<h',u.mem_read(at,2))[0],'directionByte':u.mem_read(at+2,1)[0],'amount':si(rd(at+4)),'position':vec(at+12),**({'connectionByte':u.mem_read(at+3,1)[0]}if at in authoredPoints else{})}
def hook(uc,at,size,data):
 global has_points
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==0x40000100:
  trace.append(['reference',si(rd(sp+8))]);out=rd(sp+4)
  for i,n in enumerate(current['reference']):w(out+i*4,n)
  ret(8,out)
 elif at==0x40000110:ret(0,current['targetSize'])
 elif at==0x40000120:ret(4,int(current['targetActive']))
 elif at==0x40000130:ret(4,TARGET)
 elif at==0x40000140:ret(4,UNIT)
 elif at==0x40000150:ret(4,SINK)
 elif at==0x40000160:
  key=rd(sp+4);trace.append(['connection',key]);ret(4,current['connectionTypes'].get(str(key),-1))
 elif at==0x40000170:
  trace.append(['context',si(rd(sp+4)),rd(sp+8)]);ret(8,0x3001e000 if current['context'] else 0)
 elif at==0x40000180:
  index=si(rd(sp+20));record=rd(sp+12)
  trace.append(['project',rd(sp+4),si(rd(sp+8)),point(record),index]);ret(20,int(current['projection'][index%len(current['projection'])]))
 elif at==0x6d23a0:
  trace.append(['prepare',rd(sp+8)]);ret(8)
 elif at==0x6d1a00:
  trace.append(['scene',rd(sp+8),rd(sp+12)]);ret(12,SCENE if current['scene'] else 0)
 elif at==0x431bf0:
  key=rd(sp+8);trace.append(['keys',key]);p=current['properties'].get('%08x'%key)
  if p is None or p['type']!=32 or not p['flags']&16:ret(0,0)
  else:
   offset={'0cffe03d':0,'0cfec186':1,'0d1a7636':2}['%08x'%key];start=0x30010000+offset*0x1000
   for i,row in enumerate(p['value']):
    for axis,n in enumerate(row):w(start+i*12+axis*4,n)
   w(rd(sp+12),len(p['value']));w(rd(sp+16),start);ret(0,1)
 elif at==0x728730:
  has_points=True;ret(4,MAP+4)
 elif at==0x83e450:
  has_points=True;w(rd(sp+4),MAP);w(rd(sp+4)+4,0);ret(12,rd(sp+4))
 elif at==0x76fcd0:
  w(rd(sp+4),MAP if has_points else 0x3001f004);ret(8)
 elif at==0x60a370:
  path=si(rd(sp+4));out=rd(sp+8);floats(out,[p[axis] for axis in range(3) for p in current['curves'][path]]);ret(8,out)
for address in [*range(0x40000100,0x40000190,0x10),0x6d23a0,0x6d1a00,0x431bf0,0x728730,0x76fcd0,0x83e450,0x60a370]:u.hook_add(UC_HOOK_CODE,hook,begin=address,end=address)
def mark(uc,at,size,data):
 authoredPoints.add(rd(MAP+8)-24)

def run(row):
 global current,has_points
 current=row;trace.clear();authoredPoints.clear();has_points=bool(row['existing'])
 u.mem_write(0x30000000,bytes(0x20000));u.mem_write(0x10000000,bytes(0x10000))
 w(0,0);w(0xe0b6b4,-1);w(0xe0b6b8,-1);floats(0xff0194,[0,0,0])
 w(THIS,VT);w(THIS+0x44,CORE);w(CORE,CVT);w(THIS+0x48,REG);w(REG,RVT)
 for offset,address in [(0xc0,0x83f3b0),(0xc4,0x40000180),(0xf4,0x40000170),(0x134,0x83b780),(0x140,0x737120)]:w(VT+offset,address)
 for offset,address in [(0x84,0x40000100),(0x1f0,0x40000110),(0x1f4,0x40000120),(0x1f8,0x40000130),(0x128,0x40000140)]:w(CVT+offset,address)
 w(RVT+0xbc,0x40000150);w(RVT+0x9c,0x40000160);w(SINK+8,row['sinkIdentity']);w(TARGET,row['sinkIndex']);w(TARGET+12,row['capacity'])
 w(THIS+0x1c8,row['defaultType']);w(UNIT,row['definitionId']);w(UNIT+0x2ac,row['instance']);w(UNIT+0x24,row['frame']['flags'])
 floats(UNIT+0x28,row['frame']['position']);floats(UNIT+0x34,[row['frame']['scale'],*row['frame']['axes']])
 w(SCENE+12,PROPS);graph=SCENE+4;w(graph+0xc0,0x3001a000);w(graph+0xc4,0x3001a000+len(row['pathBindings'])*4);w(graph+0xd0,0x3001b000)
 for i,binding in enumerate(row['pathBindings']):
  for j,n in enumerate([binding['connectionType'],binding['entryPath'],binding['exitPath'],0,0,0]):w(0x3001b000+i*24+j*4,n)
 w(MAP,row['targetIndex']);w(MAP+4,POINTS);w(MAP+8,POINTS+len(row['existing'])*24);w(MAP+12,POINTS+0x1000)
 w(THIS+0x68,0x3001f000);w(THIS+0x6c,0);w(0x3001f000,0x3001f004)
 for i,p in enumerate(row['existing']):
  at=POINTS+i*24;u.mem_write(at,struct.pack('<hB',p['path'],p['directionByte']));w(at+4,p['amount']);floats(at+12,p['position'])
 for i,n in enumerate([STOP,row['targetIndex'],row['unitIndex'],row['bindingIndex'],0x3001d000]):w(STACK+i*4,n)
 u.reg_write(UC_X86_REG_ESP,STACK);u.reg_write(UC_X86_REG_ECX,THIS);u.emu_start(0x840050,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise RuntimeError('Original car sink callback did not return')
 count=(rd(MAP+8)-POINTS)//24 if has_points else 0
 return {'result':bool(u.reg_read(UC_X86_REG_EAX)&255),'points':[point(POINTS+i*24)for i in range(count)],'trace':list(trace)}
u.hook_add(UC_HOOK_CODE,mark,begin=0x83f485,end=0x83f485)

def prop(values):return {'type':32,'flags':16,'value':[[n,0,0]for n in values]}
rng=random.Random(0x840050);cases=[]
for i in range(160):
 props={};bindings=[];curves=[]
 for n in range(i%4):
  position=[f(rng.uniform(-30,30))for _ in range(3)];curves.append([position,[f(x+2)for x in position],[f(x+4)for x in position],[f(x+6)for x in position]])
  bindings.append({'connectionType':n%2+2,'entryPath':n,'exitPath':n})
 if i%8 not in [0,1]:
  ids=[0x81123456 if n%3!=1 else 111 for n in range(i%5+1)]
  props['0cffe03d']=prop(ids)
  if i%8!=2:props['0cfec186']=prop([100+n%3 for n in range(len(ids))])
  if i%8 in [4,5,6]:props['0d1a7636']=prop([0x01994745 if n%2 else 0x5dfe4d8c for n in range(len(ids)-(i%8==6))])
 if i%32==19:props['0cffe03d']['flags']=0
 if i%32==20:props['0cffe03d']['type']=9
 angle=rng.uniform(-3,3);c=f(__import__('math').cos(angle));s=f(__import__('math').sin(angle))
 row={'targetIndex':7 if i%29 else -1,'unitIndex':13,'bindingIndex':4,'targetSize':8 if i%31 else 7,'targetActive':i%37!=0,'reference':[13,44]if i%41 else[0xffffffff,0xffffffff],
  'definitionId':0xe5b99030,'instance':24,'sinkIdentity':0x81123456,'sinkIndex':2,'capacity':rng.choice([0,1,2,5,17,101,-5]),'defaultType':2 if i%7 else -1,
  'frame':{'flags':2 if i%2 else 0,'position':[f(rng.uniform(-500,500))for _ in range(3)],'scale':f(rng.uniform(.2,3)),'axes':[c,s,0,-s,c,0,0,0,1]},
  'scene':i%43!=0,'context':i%47!=0,'properties':props,'connectionTypes':{'100':2,'101':3,'102':-1},'pathBindings':bindings,'curves':curves,'projection':[i%3==0,i%3!=0,False],
  'existing':[{'path':3,'directionByte':1,'amount':4,'position':[f(3.5),f(-2.25),f(1)]}]if i%11==0 else[]}
 try:row['expected']=run(row)
 except Exception:
  print('FAILED',i,hex(u.reg_read(UC_X86_REG_EIP)),trace,hex(u.reg_read(UC_X86_REG_ESP)))
  raise
 cases.append(row)
out=Path('outputs/simcity-2013-native/tests/fixtures/native-pedestrian-sink-registration.json')
out.write_text(json.dumps({'format':1,'routines':['00840050','0083bea0','0083c000','0083f3b0','0083d850','0083b790'],
 'sourceCodeSha256':code_sha,'sourceExecutableSha256':exe_sha,'scope':'Whole original walker callback and custom/default/all-matching path point collection bodies. Actual walker scene filter737120 and83F3B0 execute. Original Unit frame copy and cubic point evaluation execute. Core/registry getters, typed Key array reads, source scene lookup/preparation, graph curve read, map allocation/find and final road projection are explicit owning boundaries; no executable is distributed.', 'cases':cases},separators=(',',':'))+'\n',encoding='utf-8')
print(json.dumps({'cases':len(cases),'points':sum(len(r['expected']['points'])for r in cases),'fixture':str(out)}))
