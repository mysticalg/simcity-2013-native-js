"""Execute original unit sound alias exclusion, stopping at playback eligibility."""
import argparse, hashlib, json, struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-sound-events.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;REC=H+0x100;EVENT=H+0x300;TABLE=H+0x500;NODE=H+0x600;VIEW=H+0x800;VT=H+0x900;VECTOR=H+0xa00;OUT=H+0xb00;S=0x10008000;STOP=0x40000000;GETVIEW=STOP+0x10
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
state={}
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);pop=0
 if at==0x6b3a40:state['needsPlayback']=True;uc.emu_stop();return
 if at==0x405c80:value=VIEW
 elif at==GETVIEW:value=VECTOR;pop=4
 elif at==0x438540:value=VECTOR
 else:
  assert at==0xa8f790 and uc.reg_read(UC_X86_REG_ECX)==REC+0x34
  out,key=rd(sp+4),rd(rd(sp+8));state['lookups'].append(key)
  w(out,NODE if key in state['aliases']else 0);value=out;pop=2
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x405c80,GETVIEW,0x438540,0xa8f790,0x6b3a40]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
optional=list(struct.unpack_from('<4I',rdata,0xd25218-0xcee000))
assert optional==[0xe26f07ce,0xaadf2ef2,0x687c8edc,0x8654d58b]
for identity in optional+[0,0x12345678]:
 for target in [None,0,0x12345679]:
  u.mem_write(H,bytes(0x10000));w(H+0x40,REC);w(REC+0x38,TABLE);w(REC+0x3c,1);w(TABLE+4,0);w(VIEW,VT);w(VT+0x74,GETVIEW);w(NODE,identity);w(NODE+4,target or 0)
  u.mem_write(EVENT,struct.pack('<HHII',3,0,identity,0xffffffff))
  for i,value in enumerate([STOP,EVENT,1,0]):w(S+4*i,value)
  state=dict(aliases={}if target is None else {identity:target},needsPlayback=False,lookups=[])
  u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x6b5cf0,STOP,count=10000)
  if u.reg_read(UC_X86_REG_EIP)not in [STOP,0x6b3a40]:raise ValueError('Native alias exclusion did not finish')
  assert state['lookups']==[identity]
  cases.append(dict(identity=identity,aliases=[[k,v]for k,v in state['aliases'].items()],ignored=not state['needsPlayback']))
result=dict(format=1,routine='006b5cf0',loader='006b7710',aliasReader='006b6bc0',sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,optionalAliases=optional,
 providerBoundaries=['view service and camera vector getter','existing unit alias-map lookup','execution stops before original playback eligibility 006b3a40'],
 scope='Original alias resolution, optional-unmapped exclusions and zero-target exclusion. No filtering or comparison instruction is hooked. Playback eligibility, distance-sensitive opaque identities and the audio receiver remain outside this scope.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Verified',len(cases),'original sound alias exclusions')
