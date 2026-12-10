"""Execute actual walker vtable private queue removal without Vehicle release."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;VT=H+0x400;HOLDER=H+0x800;COMMON=H+0x1000;CORE=H+0x1800;CVT=H+0x1900;ACTOR=H+0x2000;SOURCE=H+0x3000;UNITROWS=H+0x4000;QUEUES=H+0x5000;SENT=H+0x8000;S=0x10008000;STOP=0x40000000;GET=STOP+0x10;UNIT=STOP+0x20
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==GET:assert rd(sp+4)==7;ret(ACTOR if row['actorExists']else 0,1)
 elif at==UNIT:assert rd(sp+4)==ACTOR+0x4c;ret(row['unitIndex'],1)
 else:w(rd(sp+4),SOURCE if row['sourceExists']else 0);w(rd(sp+4)+4,SENT);ret(rd(sp+4),2)
for at in[GET,UNIT,0x42f6e0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
assert struct.unpack('<I',u.mem_read(0xd26db4+0x14c,4))[0]==0x58ec50
rng=random.Random(0x83e680);cases=[]
for i in range(256):
 row=dict(queueIdentity=rng.choice([-1,0,1,2,3,4,5,6,7]),sinkIndex=rng.choice([-1,0,2]),actorExists=bool(i&1),unitIndex=rng.choice([-1,11]),sourceExists=bool(i&2),sourceReference=[11,19],queues=[[[rng.choice([-1,7,9])for _ in range(4)]for _ in range(2)]for _ in range(3)]);u.mem_write(H,bytes(0x10000));w(H,VT);w(VT+0x54,0x8abc20);w(VT+0x64,GET);w(VT+0x108,0x83c4d0);w(VT+0x14c,0x58ec50);w(H+0xc,HOLDER);w(HOLDER+0x14,COMMON-7*92);w(HOLDER+0x18,COMMON+92);w(COMMON+0x30,row['sinkIndex']);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x88,UNIT);w(ACTOR+0x4c,11);w(ACTOR+0x50,19);w(H+0x16c,SENT);w(SENT,0);w(SOURCE+4,UNITROWS);w(SOURCE+8,UNITROWS+108);w(0xe0b6b4,0xffffffff);w(0xe0b6b8,0xffffffff)
 for path,queues in enumerate(row['queues']):
  for side,ids in enumerate(queues):
   storage=QUEUES+(path*2+side)*128;head=UNITROWS+path*36+side*16;w(head,storage);w(head+4,storage+len(ids)*20)
   for n,id in enumerate(ids):w(storage+n*20+16,id)
 for n,value in enumerate([STOP,7,row['queueIdentity']]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x83e680,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original walker queue removal failed')
 output=[[[si(QUEUES+(path*2+side)*128+n*20+16)for n in range(len(ids))]for side,ids in enumerate(queues)]for path,queues in enumerate(row['queues'])]
 cases.append(dict(input=row,expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),queues=output,sourceReference=[rd(ACTOR+0x4c),rd(ACTOR+0x50)])))
args.out.write_text(json.dumps(dict(format=1,routines=['0083e680','0083c4d0','0058ec50'],vtable='00d26db4',sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='256 whole original private walker queue removals. The actual walker+14C no-op executes unchanged; shared lifetime resolver/hash lookup and actor lookup are explicit source interfaces. Original first-match negative marker and captured source-reference reset are checked.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole walker queue removals')
