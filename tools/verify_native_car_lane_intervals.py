"""Capture original no-node lane-bound writes and handler distance initialization."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *

H=0x30000000;GRAPH=H+0x1000;PROFILES=H+0x2000;BOUNDS=H+0x3000;STYLES=H+0x4000;REG=H+0x5000;VT=H+0x6000;SLOTS=H+0x7000;PATHS=H+0x8000;META=H+0x9000
STACK=0x10008000;STOP=0x40000000;COUNT=STOP+0x100;CONTEXT=STOP+0x200
events=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(uc,pop,result=0):
 sp=uc.reg_read(UC_X86_REG_ESP);uc.reg_write(UC_X86_REG_EAX,result);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+4+pop)
def interface(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==COUNT:ret(uc,0);return
 if at==CONTEXT:ret(uc,4);return
 if at==0x83d720:ret(uc,4);return
 if at==0x721460:ret(uc,12);return
 if at==0x60a370:ret(uc,8);return
 if at==0x6c79b0:events.append(rd(sp+4));ret(uc,4);return
 raise ValueError(hex(at))
for at in [COUNT,CONTEXT,0x83d720,0x721460,0x60a370,0x6c79b0]:u.hook_add(UC_HOOK_CODE,interface,begin=at,end=at)
rng=random.Random(0x723640);cases=[]
for index in range(128):
 initial=[rng.uniform(-5,5)for _ in range(16)];initial=list(struct.unpack('<16f',struct.pack('<16f',*initial)));active=bool(index%3);nodes=[index*2+100,index*2+101]
 u.mem_write(H,bytes(0x20000));w(H,VT);w(VT+0xbc,CONTEXT);w(H+0x48,REG);w(REG,VT);w(VT+0x94,COUNT);w(H+0xa4,GRAPH);w(H+0x110,PROFILES);w(H+0x21c,BOUNDS);w(H+0xa8,STYLES)
 w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+4);w(SLOTS,0 if active else 1);w(GRAPH+0x7c,PATHS);w(GRAPH+0xd0,META);w(PATHS+24,0);w(PROFILES,nodes[0]);w(PROFILES+4,nodes[1]);w(PROFILES+20,0)
 u.mem_write(BOUNDS,struct.pack('<16f',*initial));events.clear();w(STACK,STOP);w(STACK+4,0);u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,STACK)
 try:u.emu_start(0x723640,STOP,count=100000)
 except Exception as error:raise RuntimeError(hex(u.reg_read(UC_X86_REG_EIP)))from error
 assert u.reg_read(UC_X86_REG_EIP)==STOP
 cases.append(dict(input=dict(active=active,nodes=nodes,initial=initial),expected=dict(values=list(struct.unpack('<16f',u.mem_read(BOUNDS,64))),nodeQueries=list(events))))
configuration=[]
for handler in [0x54abdf8c,0xcad37bd0,0xe7565405,0,0xffffffff]:
 u.mem_write(H,bytes(0x20000));w(H+0x30,handler);w(H+0x48,REG);w(REG,VT);u.reg_write(UC_X86_REG_ESI,H);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x7334c3,0x7334fb,count=100)
 configuration.append(dict(handler=handler,distance2a4=struct.unpack('<f',u.mem_read(H+0x2a4,4))[0],connectionDefinition=rd(u.reg_read(UC_X86_REG_ESP))))
result=dict(routine='00723640',configurationSection=['007334c3','007334fb'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,providerBoundaries=['prepare-path:0083d720','prepare-side:00721460','definition-count:virtual0094','curve-accessor:0060a370','node-presence:006c79b0=false','context-at:virtual00bc=null'],scope='Complete original path update on active/inactive public paths with both endpoint node records absent. Pre-effects, definition enumeration, curve access and context enumeration are supplied interfaces. Lane storage writes execute unchanged. Node geometry projection is excluded.',cases=cases,configuration=configuration)
args.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole no-node lane updates and',len(configuration),'handler configurations')
