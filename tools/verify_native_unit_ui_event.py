"""Run original unit UI-event filters up to the structured-message consumer."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-ui-event.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();exe=Path(receipt['module']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported executable/code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
S=0x10008000;H=0x30000000;EVENT=H+0x100;LIB=H+0x200;UNIT=H+0x400;WORLD=H+0x800;CORE=H+0xa00;WVT=H+0xc00;CVT=H+0x1000;STOP=0x40000000;SUPPRESS=STOP+0x40;REF=STOP+0x60;SELECTED=STOP+0x80
state={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp)
 if at==0x76c40b:
  state['posted']=True;uc.emu_stop();return
 if at==SUPPRESS:
  assert rd(sp+4)==0x39f1ddd6;value=int(state['suppressed']);count=1;state['suppressionQueries']+=1
 else:
  out=rd(sp+4);ref=state['unitRef']if at==REF else state['selectedUnitRef'];w(out,ref['slot']);w(out+4,ref['stamp']);value=out;count=2 if at==REF else 1
  if at==REF:assert rd(sp+8)==state['unitRef']['slot']
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+count*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [SUPPRESS,REF,SELECTED,0x76c40b]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rows=[]
for flags,suppressed,unitPresent,selected in itertools.product(range(4),[False,True],[False,True],['same','other-slot','other-stamp','none']):
 u.mem_write(H,bytes(0x10000));w(0,0xffffffff);w(H+0x14,WORLD);w(H+0xc,CORE);w(WORLD,WVT);w(CORE,CVT);w(WVT+0x178,SUPPRESS);w(WVT+0xe8,SELECTED);w(CVT+0x84,REF)
 unitRef=dict(slot=7,stamp=19);selectedRef={'same':unitRef,'other-slot':dict(slot=8,stamp=19),'other-stamp':dict(slot=7,stamp=20),'none':dict(slot=-1,stamp=0)}[selected]
 state=dict(suppressed=suppressed,unitRef=unitRef,selectedUnitRef=selectedRef,posted=False,suppressionQueries=0)
 u.mem_write(EVENT,struct.pack('<HHII',132,flags,0x39f1ddd6,0xffffffff))
 for i,v in enumerate([STOP,EVENT,LIB,UNIT if unitPresent else 0,unitRef['slot']]):w(S+i*4,v)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H)
 try:u.emu_start(0x76c310,STOP,count=100000)
 except Exception:print('failed',flags,suppressed,unitPresent,selected,hex(u.reg_read(UC_X86_REG_EIP)));raise
 if u.reg_read(UC_X86_REG_EIP)not in [STOP,0x76c40b]:raise ValueError('Native UI-event filter did not finish')
 rows.append(dict(flags=flags,suppressed=suppressed,unitRef=unitRef if unitPresent else None,selectedUnitRef=selectedRef,posted=state['posted'],suppressionQueries=state['suppressionQueries']))
result=dict(format=1,routine='0076c310',successCallback='0076fe50',failureCallback='0076fee0',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,sourceReadOnlySha256=hashlib.sha256(rdata).hexdigest(),providerBoundaries=['explicit UI suppression predicate','explicit original slot/stamp unit references','structured-message construction/receiver begins at 0076c40b'],scope='Complete ordinary parameterless worker UI-event suppression and selected-unit filters. No filter/comparison instruction is hooked. Special event identities, parameter payloads and later message serialization are outside this fixture.',cases=rows)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(rows),'native UI-event filter cases')
