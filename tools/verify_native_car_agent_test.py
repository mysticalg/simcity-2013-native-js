"""Execute original car testAgent range/capacity logic with explicit route inputs."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-agent-test.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();exe=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
if rdata[0xd26ab0-0xcee000:0xd26ab0-0xcee000+4]!=bytes.fromhex('ffff7f7f'):raise ValueError('Unsupported native range sentinel')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;H=P;HVT=P+0x400;REG=P+0x800;RVT=P+0xc00;TEST=P+0x1000;UNIT=P+0x1200;CTX=P+0x1400;COST0=P+0x1800;COST1=P+0x1c00;S=0x10008000;STOP=0x40000000;RESOLVE=STOP+0x40;CONTEXT=STOP+0x60
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
state={}
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp)
 if at==RESOLVE:assert rd(sp+4)==0x1bb6f93b;value=0;count=1
 elif at==CONTEXT:assert rd(sp+8)==1;value=CTX if state['contextExists']else 0;count=2
 else:
  assert rd(sp+8)==UNIT;state['attachmentQueries']+=1;w(rd(sp+12),1);w(rd(sp+16),0);value=int(state['attached']);count=4
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+count*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [RESOLVE,CONTEXT,0x89e100]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
maximum=struct.unpack('<f',bytes.fromhex('ffff7f7f'))[0];beforeMax=struct.unpack('<f',bytes.fromhex('feff7f7f'))[0]
cases=[]
for bounds,costs,contextExists,totalCount,attached in itertools.product([[400,beforeMax],[0,maximum],[0,beforeMax],[0,400]],[[-1,-1],[0,0],[399,399],[400,400],[401,401],[100,500],[maximum,beforeMax],[maximum,maximum]],[False,True],[0,7],[False,True]):
 u.mem_write(P,bytes(0x10000));w(H,HVT);w(H+0x48,REG);w(REG,RVT);w(RVT+0xc0,RESOLVE);w(HVT+0xf4,CONTEXT);w(CTX+0x30,totalCount);w(CTX+0xcc,COST0);w(CTX+0xdc,COST1)
 for addr,value in zip([COST0+16+8,COST1+16+8],costs):u.mem_write(addr,struct.pack('<f',value))
 u.mem_write(TEST,struct.pack('<Iff',0x1bb6f93b,*bounds));state=dict(contextExists=contextExists,attached=attached,attachmentQueries=0)
 for i,value in enumerate([STOP,UNIT,TEST]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H)
 try:u.emu_start(0x71fb00,STOP,count=100000)
 except Exception:print('failed at',hex(u.reg_read(UC_X86_REG_EIP)));raise
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native car test did not finish')
 cases.append(dict(range=bounds,costs=costs,contextExists=contextExists,totalCount=totalCount,attached=attached,allowed=bool(u.reg_read(UC_X86_REG_EAX)&255),attachmentQueries=state['attachmentQueries']))
result=dict(format=1,routine='0071fb00',handlerVtable='00d26b84',handlerSlot='00000084',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,providerBoundaries=['original sink-index and route-context lookup','0089e100 source-unit path attachment'],scope='Complete car testAgent capacity/range behavior over explicit current route-context cost records. Original min-inclusive/max-exclusive comparison and FLT_MAX fast branch execute unhooked. Context construction, attachment internals and cost generation are separate.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'native car agent tests')
