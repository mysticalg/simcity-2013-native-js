"""Execute complete original manager refresh over genuine point/path rings."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;GRAPH=H+0x1000;WORLD=H+0x2000;VT=H+0x3000;PATHS=H+0x4000;POINTS=H+0x5000;SLOTS=H+0x6000;FIRST=H+0x7000;SAMPLES=H+0x8000;NODES=H+0x9000;STACK=0x10008000;STOP=0x40000000;GETGRAPH=STOP+128
events=[];candidate=False
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(uc,pop,result=0):
 sp=uc.reg_read(UC_X86_REG_ESP);uc.reg_write(UC_X86_REG_EAX,result);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+4+pop)
def service(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==GETGRAPH:ret(uc,0,GRAPH)
 elif at==0x6d0d10:events.append(['remove',rd(sp+4)]);ret(uc,4)
 elif at==0x6d1150:events.append(['create',rd(sp+4)]);ret(uc,8,1)
 elif at==0x84a2d0:events.append(['candidate',rd(sp+12)]);ret(uc,0,int(candidate))
 elif at==0x5cc560:
  #Actual configured mask getter supplies an empty eight-word exclusion mask.
  u.mem_write(rd(sp+4),bytes(32));ret(uc,0)
 elif at==0x6c9ae0:ret(uc,8)
 else:raise ValueError(hex(at))
for at in[GETGRAPH,0x6d0d10,0x6d1150,0x84a2d0,0x5cc560,0x6c9ae0]:u.hook_add(UC_HOOK_CODE,service,begin=at,end=at)
cases=[]
for count in range(1,5):
 for candidate in [False,True]:
  u.mem_write(H,bytes(0x20000));w(H+0xc,WORLD);w(WORLD,VT);w(VT+0x17c,GETGRAPH);w(H+0xa0,SAMPLES);w(H+0xa4,SAMPLES+count*80);w(H+0x14,NODES);w(H+0x18,NODES)
  w(GRAPH+0x10,POINTS);w(GRAPH+0x14,POINTS+(count+1)*4);w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+count*4);w(GRAPH+0x7c,PATHS);w(GRAPH+0xd0,H+0xa000);w(GRAPH+0x130,FIRST);w(FIRST,0)
  for path in range(count):
   at=PATHS+path*28;w(at,0);w(at+4,path+1);w(at+16,((path+1)%count)*2);w(at+20,path*2|1);w(at+24,path);w(FIRST+(path+1)*4,path*2|1)
  events.clear();w(STACK,STOP);u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,STACK)
  try:u.emu_start(0x6d1280,STOP,count=100000)
  except Exception as error:raise RuntimeError(hex(u.reg_read(UC_X86_REG_EIP)))from error
  assert u.reg_read(UC_X86_REG_EIP)==STOP
  cases.append(dict(input=dict(arms=count,candidate=candidate),events=list(events)))
args.out.write_text(json.dumps(dict(routine='006d1280',pointPredicate='0060a220',incidentPaths='0060a2a0',providerBoundaries=['world-graph:virtual017c','junction-candidate:0084a2d0','mask-configuration:005cc560=empty','manager-node-create:006d1150','manager-node-remove:006d0d10','path-length-window:006c9ae0'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original node refresh eligibility cases')
