"""Execute original complete event dispatcher and creation-owner event branch."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported native code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for address,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(address,size)
u.mem_write(0x401000,code)
P=0x30000000;OWNER=P;CAT=P+0x3000;VT=P+0x4000;ENTRY=P+0x5000;UNITS=P+0x6000;STAMPS=P+0x10000;ROOTS=P+0x11000;LOOKUP=0x40000010;S=0x10008000;STOP=0x40000000;unit_id=5
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);target=rd(sp);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_ESP,sp+4+pop*4);u.reg_write(UC_X86_REG_EIP,target)
def hook(uc,address,size,data):
 global cursor
 if address==LOOKUP:ret(ENTRY,1)
 elif phase=='event'and address==0x61fcc0:ret(20,3)
 elif phase=='event'and address==0x5df0e0:
  sp=uc.reg_read(UC_X86_REG_ESP);observed.append(rd(sp+8));row=actions[cursor];cursor+=1
  if row['changeStamp']:w(STAMPS+unit_id*4,rd(STAMPS+unit_id*4)+1)
  ret(int(row['valid']),2)
 elif phase=='creation'and address in [0x6055e0,0x5eaa60,0x5df240]:
  if address==0x6055e0:ret(0,2)
  elif address==0x5eaa60:ret(0,4)
  else:
   sp=uc.reg_read(UC_X86_REG_ESP);slot=rd(sp+8);observed.append(slot);ret(int(statuses[slot]),2)
u.hook_add(UC_HOOK_CODE,hook)
def reset():
 u.mem_write(P,bytes(0x20000));w(OWNER+0x10,CAT);w(CAT,VT);w(VT+0x74,LOOKUP);w(OWNER+0x554,UNITS);w(OWNER+0x574,STAMPS);w(UNITS+unit_id*0x380+0x358,0xffffffff);w(STAMPS+unit_id*4,17);w(S,STOP);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,OWNER)
cases=[]
for count in range(5):
 for fail_at in range(-1,count):
  for change_at in range(-1,count):
   reset();slot=1;w(ENTRY+0x2c+slot*0x1c,ROOTS);w(ENTRY+0x30+slot*0x1c,ROOTS+4*count)
   for j in range(count):w(ROOTS+j*4,j+20)
   actions=[dict(valid=j!=fail_at,changeStamp=j==change_at)for j in range(count)];observed=[];cursor=0;phase='event';w(S+4,unit_id);w(S+8,slot);u.emu_start(0x5df240,STOP,count=20000)
   if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original event dispatcher did not return')
   cases.append(dict(actions=actions,order=observed,ok=bool(u.reg_read(UC_X86_REG_EAX)&255)))
creation=[]
for first in [False,True]:
 for second in [False,True]:
  reset();observed=[];statuses=[first,second];phase='creation';w(S+4,unit_id);w(S+8,42);w(S+12,0);w(S+16,0);w(S+20,0);u.emu_start(0x5e6540,STOP,count=20000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original creation owner did not return')
  result=u.reg_read(UC_X86_REG_EAX);result=result if result<0x80000000 else result-0x100000000
  creation.append(dict(statuses=statuses,slots=observed,result=result))
out=dict(format=1,sourceCodeSha256=sha,routines=['005df240','005e6540'],scope='Complete original event dispatcher executes unchanged with registry, rule-resolution and single-rule execution interfaces supplied, no bound transaction. Complete original creation owner executes with empty observer lists and spatial/final-attach interfaces supplied. This verifies event order, native reference validity/stamp handling and slot0-before-slot1 outcomes; it does not claim original rule effects, property-view/map actions, registration, spatial maps or live city creation.',cases=cases,creationCases=creation)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(out,separators=(',',':'))+'\n');print('Captured',len(cases),'native event dispatches and',len(creation),'creation-owner branches')
