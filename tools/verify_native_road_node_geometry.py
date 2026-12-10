"""Execute original node boundary geometry with explicit runtime/reference inputs."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
u.mem_map(0,4096)
H=0x30000000;MANAGER=H;GRAPH=H+0x1000;STATE=H+0x2000;RECORDS=H+0x3000
PATHS=H+0x4000;POINTS=H+0x5000;TANGENTS=H+0x6000;SLOTS=H+0x7000;FIRST=H+0x8000
META=H+0x9000;META_SLOTS=H+0xa000;PROFILES=H+0xb000;REGISTRY=H+0xc000;DEFINITIONS=H+0xd000;TEMP=H+0xe000;ARG=H+0xf000;RESULT=ARG+16
STOP=0x40000000;STACK=0x1000e000
GETCOUNT=STOP+0x80;GETDEFINITION=STOP+0x90
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,v):u.mem_write(at,struct.pack('<'+'f'*len(v),*v))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def ret(pop=0,value=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
u.mem_write(STOP+0x400,b'\xdd\x05'+struct.pack('<I',RESULT)+b'\xc3')
u.mem_write(0xa96dcc,b'\xdd\x1d'+struct.pack('<I',ARG)+b'\xe9'+struct.pack('<i',STOP+0x300-(0xa96dcc+11)))
count=0;trace={};stage={};x87_acos=False
MEMMOVE=rd(0xcee3a0)
def hook(uc,at,size,data):
 global x87_acos
 sp=uc.reg_read(UC_X86_REG_ESP);this=uc.reg_read(UC_X86_REG_ECX)
 if at==0xa96dcc:x87_acos=True;return
 if at==0xa96dd2 and x87_acos:return
 if at in [0xa96be8,0xa96dd2,0xa96bd0,0xa96bca]:
  v=struct.unpack('<d',struct.pack('<Q',uc.reg_read(UC_X86_REG_XMM0)&0xffffffffffffffff))[0]
  try:value=math.pow(v,struct.unpack('<d',struct.pack('<Q',uc.reg_read(UC_X86_REG_XMM1)&0xffffffffffffffff))[0])if at==0xa96be8 else math.acos(v)if at==0xa96dd2 else math.sin(v)if at==0xa96bd0 else math.cos(v)
  except(ValueError,OverflowError):value=float('nan')
  uc.reg_write(UC_X86_REG_XMM0,struct.unpack('<Q',struct.pack('<d',value))[0]);ret()
 elif at==STOP+0x300:
  x87_acos=False;value=math.acos(struct.unpack('<d',u.mem_read(ARG,8))[0]);u.mem_write(RESULT,struct.pack('<d',value));uc.reg_write(UC_X86_REG_EIP,STOP+0x400)
 elif at==0xa96bc4:
  value=math.floor(struct.unpack('<d',u.mem_read(sp+4,8))[0]);u.mem_write(RESULT,struct.pack('<d',value));uc.reg_write(UC_X86_REG_EIP,STOP+0x400)
 elif at==GETCOUNT:ret(0,count)
 elif at==GETDEFINITION:ret(4,DEFINITIONS+24*rd(sp+4))
 elif at==0x827c70:
  n=rd(sp+4);w(this,TEMP);w(this+4,TEMP+n*8);w(this+8,TEMP+256);ret(4)
 elif at==0x401270:ret()
 elif at==MEMMOVE:
  dest,source,n=[rd(sp+4+4*i)for i in range(3)]
  if n:u.mem_write(dest,bytes(u.mem_read(source,n)))
  ret(0,dest)
 elif at==0xa9668e:
  dest,value,n=[rd(sp+4+4*i)for i in range(3)]
  if not 0<=n<100000:raise ValueError(f'Invalid source memset {dest:08x} {value:x} {n:x} return {rd(sp):08x}')
  u.mem_write(dest,bytes([value&255])*n);ret(0,dest)
 elif at in[0x51e110,0xa96dcc,0x825410,0x829600,0x825570,0x6c5b00]:
  trace[f'{at:08x}']=trace.get(f'{at:08x}',0)+1
  if at==0x825410:
   stage['mappingBeforeCollect']=[rd(STATE+0x74+4*i)for i in range(4)]
   stage['frame']={'orientationVector':[rf(sp+28+i*4)for i in range(3)],'referenceVector':[rf(sp+40+i*4)for i in range(3)]}
  elif at==0x825570:
   def curve(at):return[[rf(at+axis*16+i*4)for axis in range(3)]for i in range(4)]
   if 'prepared'not in stage:stage['prepared']={'angles':[rf(rd(sp+8)+i*4)for i in range(4)],'chains':[[curve(rd(sp+12)+i*192+j*48)for j in range(4)]for i in range(4)],'trailingCurvePresent':not all(v==options['cornerEmptyCurveRow'][i]for i,p in enumerate(curve(rd(sp+12)+768))for v in p)}
   stage.setdefault('widths',[]).append([rf(rd(sp+20)+i*4)for i in range(4)])
for at in[0x51e110,0xa96dcc,MEMMOVE,0xa96be8,0xa96dd2,0xa96bd0,0xa96bca,STOP+0x300,0xa96bc4,GETCOUNT,GETDEFINITION,0x827c70,0x401270,0xa9668e,0x825410,0x829600,0x825570,0x6c5b00]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
canonical={key:f(value)for key,value in dict(quarterTurn=math.pi/2,halfTurn=math.pi,fullTurn=math.pi*2,anglePi=math.pi,orientedFullTurn=math.pi*2).items()}
options=dict(angleConstants=canonical,nodeAnglePeriod=canonical['fullTurn'],frameCandidates=[[1,0,0],[0,1,0],[0,0,1]],frameFallbackNormal=0,frameFallbackReferenceX=0,frameFallbackReferenceY=1,emptyCurveRow=[0,0,0,0],cornerEmptyCurveRow=[0,0,0,0],cornerRotationAxis=[0,0,1],cornerReferenceVector=[0,1,0],trailingCurve=[[0,0,0]for i in range(4)],quarterAngle=canonical['quarterTurn'],halfAngle=canonical['halfTurn'],anglePeriod=canonical['fullTurn'])
options['metadataSentinel']=[-1,-1]
captured=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/city-transport-runtime.json').read_text())['values']
options['frameFallbackNormal']=captured['roadNodeFrameFallbackNormal'];options['frameFallbackReferenceX']=captured['roadNodeFrameFallbackReferenceXZ'];options['frameFallbackReferenceY']=captured['roadNodeFrameFallbackReferenceY']
def run(row):
 global count
 count=len(row['arms']);u.mem_write(H,bytes(0x20000));u.mem_write(0x10000000,bytes(0x10000));trace.clear();stage.clear();c=options['angleConstants']
 for key,at in[('quarterTurn',0xe0a6bc),('halfTurn',0xe0a6c0),('fullTurn',0xe0a6c4),('anglePi',0xdecbbc),('orientedFullTurn',0xdecbc0)]:floats(at,[c[key]])
 floats(0xdfeb50,[options['quarterAngle'],options['halfAngle'],options['anglePeriod']]);floats(0xdfeb68,[n for v in options['frameCandidates']for n in v]);floats(0xfe4310,[options['frameFallbackNormal']]);floats(0xfe4258,[options['frameFallbackReferenceX']]);floats(0xfe4268,[options['frameFallbackReferenceY']]);floats(0xfe40c8,options['emptyCurveRow']);floats(0xfef0c0,options['cornerEmptyCurveRow']);floats(0xfef1bc,options['cornerRotationAxis']);floats(0xfef24c,options['cornerReferenceVector']);floats(0xfef0ac,[0,0])
 for i,value in enumerate(options['metadataSentinel']):w(0xdfeb44+i*4,value)
 w(MANAGER+0x10,REGISTRY);w(REGISTRY,REGISTRY+64);w(REGISTRY+64+0x94,GETCOUNT);w(REGISTRY+64+0x98,GETDEFINITION);w(MANAGER+0xc4,PROFILES);w(MANAGER+0xc8,PROFILES+count*32)
 w(GRAPH+0x10,SLOTS+0x100);w(GRAPH+0x14,SLOTS+0x100+(count+1)*4);w(GRAPH+0x20,POINTS);w(GRAPH+0x44,count*2);w(GRAPH+0x48,TANGENTS);w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+count*4);w(GRAPH+0x7c,PATHS);w(GRAPH+0xc0,META_SLOTS);w(GRAPH+0xc4,META_SLOTS+count*4);w(GRAPH+0xd0,META);w(GRAPH+0x130,FIRST)
 floats(POINTS,row['center']);w(FIRST,0);w(STATE,RECORDS);w(STATE+4,RECORDS+count*92);w(STATE+8,RECORDS+count*92)
 for i in range(4):w(STATE+0x74+i*4,-1)
 for i,arm in enumerate(row['arms']):
  reverse=arm.get('reverse',False);endpoint=1 if reverse else 0;node=i+1;d=arm['tangent'];end=[f(row['center'][axis]+d[axis])for axis in range(3)];floats(POINTS+node*12,end);floats(TANGENTS+i*24,d if not reverse else[-v for v in d]);floats(TANGENTS+i*24+12,d if not reverse else[-v for v in d]);at=PATHS+i*28
  next_encoded=((i+1)%count)*2+int(row['arms'][(i+1)%count].get('reverse',False))
  for off,value in[(0,0 if not reverse else node),(4,node if not reverse else 0),(8,i*2),(12,i*2+1),(16,next_encoded if endpoint==0 else i*2),(20,next_encoded if endpoint==1 else i*2+1),(24,i)]:w(at+off,value)
  kind=arm.get('kind',i)
  w(FIRST+node*4,i*2+(endpoint^1));w(META+i*24,kind);floats(DEFINITIONS+kind*24+12,[arm['definitionWidth']]);floats(PROFILES+kind*32+8,[arm['width']]);floats(PROFILES+kind*32+16,[arm['offset']]);w(RECORDS+i*92,i*2+endpoint);w(RECORDS+i*92+4,kind);w(RECORDS+i*92+12,-1);w(RECORDS+i*92+72,-1)
 w(FIRST,1 if row['arms'][0].get('reverse',False)else 0)
 w(STACK,STOP)
 for i,value in enumerate([0,GRAPH,STATE,0]):w(STACK+4+i*4,value)
 u.reg_write(UC_X86_REG_ECX,MANAGER);u.reg_write(UC_X86_REG_ESP,STACK)
 try:u.emu_start(0x6ce5e0,STOP,count=8000000)
 except Exception as error:raise RuntimeError(f'Node geometry {count} arms stopped at {u.reg_read(UC_X86_REG_EIP):08x}')from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(f'Original node geometry did not return at {u.reg_read(UC_X86_REG_EIP):08x}')
 return dict(inner=[[rf(STATE+0x14+i*12+axis*4)for axis in range(3)]for i in range(4)],outer=[[rf(STATE+0x44+i*12+axis*4)for axis in range(3)]for i in range(4)],slotRecordIndices=[rd(STATE+0x74+i*4)for i in range(4)],pathAngles=[rf(STATE+0x84+i*4)for i in range(count)],trace=dict(trace),**stage)
cases=[]
for n in[2,3,4]:
 for k in range(4):
  angles=[(i*math.pi*2/n)+k*.17 for i in range(n)]
  row=dict(center=[13,-27,19],arms=[dict(tangent=[f(100*math.cos(a)),f(100*math.sin(a)),0],width=3+i,offset=9+i,definitionWidth=24+i*4,reverse=bool(k&1))for i,a in enumerate(angles)])
  row['expected']=run(row);cases.append(row)
frames=[];rng=random.Random(0x6c5b00)
directions=[[[1,0,0],[1,0,0]],[[0,1,0],[0,0,1]],[[1,0,0],[0,0,1]],[[1,0,0],[0,1,0],[0,0,1]]]
directions+=[[[f(rng.uniform(-1,1))for axis in range(3)]for i in range(2+case%3)]for case in range(32)]
for values in directions:
 input_at=H+0x17000;output_at=H+0x17100
 for i,d in enumerate(values):floats(input_at+i*12,d)
 w(STACK,STOP)
 for i,value in enumerate([len(values),input_at,output_at,output_at+12]):w(STACK+4+i*4,value)
 u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x6c5b00,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original frame helper did not return')
 frames.append({'directions':values,'expected':{'orientationVector':[rf(output_at+i*4)for i in range(3)],'referenceVector':[rf(output_at+12+i*4)for i in range(3)]}})
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(dict(format=1,routine='006ce5e0',sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Complete source node boundary arithmetic over preallocated, current incident records and explicit registered profile/definition widths; property overrides absent, host math and memory interfaces supplied. Runtime frame/angle/sentinel inputs explicit; fallback values also matched to the named source capture. No graphics updates or public game coordinator asserted.',options=options,cases=cases,frames=frames),indent=2,allow_nan=False)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete node geometry cases and',len(frames),'complete frame helper cases')
