"""Execute complete original walker83D270 capacity/endpoint-cost agent tests."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
import itertools
from unicorn.x86_const import *
H=0x30000000;HVT=H+0x400;REG=H+0x800;RVT=H+0xc00;TEST=H+0x1000;UNIT=H+0x1200;CTX=H+0x1400;COSTS=H+0x1800;GRAPH=H+0x2000;PATHS=H+0x2400;S=0x10008000;STOP=0x40000000;RESOLVE=STOP+0x40;CONTEXT=STOP+0x60
def w(at,value):u.mem_write(at,struct.pack('<I',value&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp)
 if at==RESOLVE:
  if rd(sp+4)!=0x1bb6f93b:raise ValueError('Unexpected walker test sink')
  result=0;pop=1
 elif at==CONTEXT:
  if rd(sp+8)!=1:raise ValueError('Walker original context creation byte differs')
  result=CTX if state['contextExists']else 0;pop=2
 else:
  if rd(sp+8)!=UNIT:raise ValueError('Walker source Unit binding differs')
  state['attachmentQueries']+=1;w(rd(sp+12),1);w(rd(sp+16),0);result=int(state['attached']);pop=4
 uc.reg_write(UC_X86_REG_EAX,result);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[RESOLVE,CONTEXT,0x89e100]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
maximum=struct.unpack('<f',raw[9356800+0xd2b330-0xcee000:9356800+0xd2b330-0xcee000+4])[0];beforeMax=struct.unpack('<f',bytes.fromhex('feff7f7f'))[0]
if maximum!=struct.unpack('<f',bytes.fromhex('ffff7f7f'))[0]:raise ValueError('Walker fast branch is not exactFLTMAX')
cases=[]
for bounds,costs,contextExists,totalCount,attached in itertools.product([[400,beforeMax],[0,maximum],[0,beforeMax],[0,400]],[[-1,-1],[0,0],[399,399],[400,400],[401,401],[100,500],[maximum,beforeMax],[maximum,maximum]],[False,True],[0,7],[False,True]):
 u.mem_write(H,bytes(0x10000));w(H,HVT);w(H+0x48,REG);w(REG,RVT);w(RVT+0xc0,RESOLVE);w(HVT+0xf4,CONTEXT);w(H+0xa4,GRAPH);w(GRAPH+0x7c,PATHS);w(PATHS+28,5);w(PATHS+32,2);w(CTX+0x30,totalCount);w(CTX+0x10,COSTS)
 for node,value in zip([5,2],costs):u.mem_write(COSTS+node*16+8,struct.pack('<f',value))
 u.mem_write(TEST,struct.pack('<Iff',0x1bb6f93b,*bounds));state=dict(contextExists=contextExists,attached=attached,attachmentQueries=0)
 for i,value in enumerate([STOP,UNIT,TEST]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x83d270,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original pedestrian agent test did not return')
 cases.append(dict(range=bounds,costs=costs,endpoints=[5,2],contextExists=contextExists,totalCount=totalCount,attached=attached,allowed=bool(u.reg_read(UC_X86_REG_EAX)&255),attachmentQueries=state['attachmentQueries']))
args.out.write_text(json.dumps(dict(format=1,routine='0083d270',handlerVtable='00d26db4',handlerSlot='00000084',sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='256 whole original walker agent tests. Registry/context lookup and actual89E100 source projection are explicit interfaces. Original point-endpoint cost indirection, min-inclusive/max-exclusive comparisons, negative-cost clamp and exactFLTMAX fast branch execute unhooked. No Vehicle cost vector substitutes for the walker point-cost table.',cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original pedestrian agent tests')
