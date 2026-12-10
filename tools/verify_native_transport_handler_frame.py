"""Run complete common83e5a0 pending admission/frame orchestration with explicit native interfaces."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xa00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);P=0x30000000;HANDLER=P;VT=P+0x1000;CORE=P+0x2000;CVT=P+0x3000;PRIVATE=P+0x4000;REG=P+0x5000;IDS=P+0x6000;TXS=P+0x7000;S=0x10008000;STOP=0x40000000;GETTX=STOP+4;GETUNIT=STOP+8;ADMIT=STOP+12;REFRESH=STOP+16;MOVE=STOP+20;AFTER=STOP+24
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);pop=0;value=0
 if at==0x6d1280:trace.append(['refreshPrivateSources'])
 elif at==GETTX:value=TXS+rd(sp+4)*200;pop=4
 elif at==GETUNIT:
  offset=rd(sp+4)-TXS;id=offset//200
  if offset%200!=16:raise ValueError('Native pending admission did not use transaction+10')
  value=current['units'][id];pop=4
 elif at==ADMIT:
  id,unit=si(sp+4),si(sp+8);trace.append(['admit',id,unit]);pop=8
  if current['mutate']and not mutated[0]:
   mutated[0]=True;w(IDS+4,0xffffffff);end=rd(HANDLER+0x58);w(end,7);w(HANDLER+0x58,end+4)
 elif at==0x4165c0:value=current['extraRevision']
 elif at==REFRESH:trace.append(['refreshRouteContexts'])
 elif at==0x83dcf0:trace.append(['refreshMasks'])
 elif at==0x83b630:trace.append(['processContextChanges'])
 elif at==MOVE:trace.append(['move',struct.unpack('<f',u.mem_read(sp+4,4))[0]]);pop=4
 elif at==AFTER:trace.append(['afterMove'])
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x6d1280,GETTX,GETUNIT,ADMIT,0x4165c0,REFRESH,0x83dcf0,0x83b630,MOVE,AFTER]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i in range(64):
 ids=[0,1,-1,2]if i%4 else[];dirty=bool(i&1);mask=bool(i&2);stored=i%3;revision=(i+1)%4;extra=i%2;current=dict(units=[7,-1,19,20,21,22,23,24],mutate=bool(i&4)and bool(ids),extraRevision=extra);delta=[0,.016,1,2][i%4];trace=[];mutated=[False]
 u.mem_write(P,bytes(0x9000));w(HANDLER,VT);w(HANDLER+0xdc,PRIVATE);u.mem_write(PRIVATE+0x15c,bytes([int(dirty)]));w(HANDLER+0x54,IDS);w(HANDLER+0x58,IDS+4*len(ids));w(HANDLER+0x44,CORE);w(CORE,CVT);w(CVT+0x1d4,GETTX);w(CVT+0x88,GETUNIT);w(VT+0xec,ADMIT);w(VT+0x12c,REFRESH);w(VT+0x94,MOVE);w(VT+0x9c,AFTER);w(HANDLER+0x4c,REG);w(REG+0x2c,1 if extra else 0);w(REG+0x30,revision);w(HANDLER+0xd8,stored);u.mem_write(HANDLER+0x134,bytes([int(mask)]))
 for index,id in enumerate(ids):w(IDS+4*index,id)
 u.mem_write(S,struct.pack('<If',STOP,delta));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.emu_start(0x83e5a0,STOP,count=10000)
 cases.append(dict(pending=ids,privateDirty=dirty,maskRefreshPending=mask,registryRevision=stored,nextRegistryRevision=revision+extra,units=current['units'],mutate=current['mutate'],delta=delta,trace=trace,pendingCount=(rd(HANDLER+0x58)-rd(HANDLER+0x54))//4))
result=dict(format=1,routine='0083e5a0',sourceCodeSha256=sha,scope='Complete original full common handler wrapper executes. Registered native/private/registry/context/motion interfaces are explicit controlled providers; no stub is admitted into a production frame. Pending count snapshot, current reference+10, callback mutation, clear and exact call order checked. This does not implement derived admission or motion.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'complete native common handler frames')
