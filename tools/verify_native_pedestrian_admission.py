"""Execute complete745fc0 admission with explicit shared initialization/attachment interfaces."""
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
u.mem_write(0x401000,code);P=0x30000000;HANDLER=P;VT=P+0x1000;OWNER=P+0x2000;COMMONS=P+0x3000;NODE=P+0x4000;ACTOR=NODE+4;BUCKETS=P+0x5000;ENTRIES=P+0x6000;IDS=P+0x7000;CORE=P+0x8000;CVT=P+0x9000;S=0x10008000;STOP=0x40000000;FALLBACK=STOP+4;REMOVE=STOP+8
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);value=0;pop=0
 if at==0x73e320:
  output=rd(sp+4);w(output,NODE);w(output+4,BUCKETS);value=output;pop=8
 elif at==0x83c760:trace.append(['prepare',si(sp+4)]);pop=8
 elif at==0x83cac0:
  trace.append(['attach',*[si(sp+4+4*n)for n in range(4)],bool(rd(sp+20)),bool(rd(sp+24))]);value=current['attach'];pop=24
 elif at==FALLBACK:trace.append(['fallback',si(sp+4),bool(rd(sp+8))]);value=current['fallback'];pop=8
 elif at==0x83c850:trace.append(['sink',si(sp+8)]);u.mem_write(rd(sp+4)+0x5c,bytes([current['sinkByte']]));pop=8
 elif at==REMOVE:trace.append(['remove',si(sp+4)]);pop=4
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x73e320,0x83c760,0x83cac0,FALLBACK,0x83c850,REMOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[];ID=7
for i in range(96):
 entry=[-1,0,1][i%3];source=[-1,4,19][i%3];current=dict(attach=bool(i&1),fallback=bool(i&2),sinkByte=[0,1,7,255][i%4]);trace=[];initial_count=0xffffffff if i%5==0 else i;entry_counts=[i,i+1]
 u.mem_write(P,bytes(0xa000));w(HANDLER,VT);w(HANDLER+0xc,OWNER);w(OWNER+0x14,COMMONS);w(COMMONS+ID*0x5c+0x34,entry);w(COMMONS+ID*0x5c+0x30,2);w(HANDLER+0x1d4,BUCKETS);w(HANDLER+0x1d8,1);w(BUCKETS+4,0x12345678);w(HANDLER+0xb8,initial_count);w(HANDLER+0xbc,ENTRIES);w(HANDLER+0x44,CORE);w(CORE,CVT);w(CVT+0x1ec,REMOVE);w(VT+0x10c,FALLBACK)
 for j,count in enumerate(entry_counts):w(ENTRIES+j*20,count);w(ENTRIES+j*20+4,IDS+j*256);w(ENTRIES+j*20+8,IDS+j*256);w(ENTRIES+j*20+12,IDS+j*256+256)
 u.mem_write(S,struct.pack('<3I',STOP,ID,source&0xffffffff));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.emu_start(0x745fc0,STOP,count=10000)
 counts=[rd(ENTRIES+j*20)for j in range(2)];lists=[[si(at)for at in range(rd(ENTRIES+j*20+4),rd(ENTRIES+j*20+8),4)]for j in range(2)]
 cases.append(dict(id=ID,entryIndex=entry,sinkIndex=2,sourceUnit=source,attach=current['attach'],fallback=current['fallback'],sinkByte=current['sinkByte'],initialCount=initial_count,initialEntryCounts=entry_counts,trace=trace,activeCount=rd(HANDLER+0xb8),entryCounts=counts,entryIds=lists,flag5c=u.mem_read(ACTOR+0x5c,1)[0]))
result=dict(format=1,routine='00745fc0',sourceCodeSha256=sha,scope='Complete original derived pedestrian admission executes. Existing actor lookup, shared initialization/source attachment/fallback/sink flag/core removal are explicit controlled interfaces. Exact source/fallback order, counters, registration lists and failure removal checked; no live source geometry or accepted production route invented.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original pedestrian admissions')
