"""Compare exact ordinary pedestrian cursor73d130 and integration74cc90 with pinned native x86."""
import argparse,hashlib,json,struct,random
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported original source')
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);H=0x30000000;ACTOR=H+0x1000;RECORD=H+0x2000;COMMON=H+0x3000;CONTEXT=H+0x4000;PROFILES=H+0x5000;INCREMENTS=H+0x6000;VT=H+0x7000;LENGTH=H+0x8000;WIDTH=LENGTH+4;RESULT=WIDTH+4;S=0x10008000;STOP=0x40000000;BOUNDARY=STOP+0x100;LENGTHRET=STOP+0x200;WIDTHRET=STOP+0x220;STORE=STOP+0x240

def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
def floats(at,count):return list(struct.unpack('<'+'f'*count,u.mem_read(at,4*count)))
def ret(n,pop):sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,n);u.reg_write(UC_X86_REG_ESP,sp+4+pop);u.reg_write(UC_X86_REG_EIP,rd(sp))
for at,target in[(LENGTHRET,LENGTH),(WIDTHRET,WIDTH)]:u.mem_write(at,b'\xd9\x05'+struct.pack('<I',target)+b'\xc2\x08\x00')
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',RESULT)+b'\xc3')
def hook(uc,at,size,data):
 global calls
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==0x73abc0:uc.reg_write(UC_X86_REG_EIP,LENGTHRET);return
 if at==0x73fb50:uc.reg_write(UC_X86_REG_EIP,WIDTHRET);return
 if at==BOUNDARY:
  if [rd(sp+4),rd(sp+8),rd(sp+12),si(sp+16),si(sp+20)]!=[COMMON,ACTOR,RECORD,0,direction]:raise ValueError('Unexpected native boundary arguments')
  calls.append(['boundary',floats(RECORD,4)])
  if removed:w(RECORD+16,-1)
  ret(int(handled),20);return
 if at in[0x74a9b0,0x74e190]:
  if [rd(sp+4),rd(sp+8)]!=[COMMON,ACTOR]:raise ValueError('Unexpected native overrun arguments')
  calls.append(['publicOverrun'if at==0x74a9b0 else'commitPublicPose',floats(sp+12,1)[0]]);ret(0,12)
for at in[0x73abc0,0x73fb50,BOUNDARY,0x74a9b0,0x74e190]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(736130);cursor=[];integration=[]
def setup(i):
 global direction
 u.mem_write(H,bytes(0x9000));direction=i%2;flags=[0,0x1000000,0x4000000,0x60000000,0x65000000][i%5];actor=dict(flags=flags,field130=[0,1,3][i%3],field134=[-1,0,1][i%3],field12c=0,velocity78=f(rng.uniform(-8,8)),velocity7c=f(rng.uniform(-3,3)));record=dict(previousParameter=f([-0.25,0,.2,.75,1,1.25][i%6]),nextParameter=f(rng.uniform(-.2,1.2)),previousLane=f(rng.uniform(-.2,1.2)),nextLane=f(rng.uniform(-.2,1.2)),agentId=7);profile=[0.]*14+[.1,.9,-.05,.15,.85,1.05];profile=list(map(f,profile))
 w(H,VT);w(VT+0x15c,BOUNDARY);w(H+0xdc,CONTEXT);w(CONTEXT+0xa0,PROFILES);values(PROFILES,profile);w(ACTOR+0x40,flags);w(ACTOR+0x130,actor['field130']);w(ACTOR+0x134,actor['field134']);w(ACTOR+0x12c,actor['field12c']);values(ACTOR+0x78,[actor['velocity78'],actor['velocity7c']]);values(RECORD,[record[k]for k in['previousParameter','nextParameter','previousLane','nextLane']]);w(RECORD+16,record['agentId']);return actor,record,profile
for i in range(512):
 actor,record,profile=setup(i);increments=list(map(f,[rng.uniform(-2,2),rng.uniform(-2,2)]));values(INCREMENTS,increments);u.mem_write(S,struct.pack('<6I',STOP,ACTOR,RECORD,0,direction,INCREMENTS));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x73d130,STOP,count=100000);cursor.append(dict(actor=actor,record=record,direction=direction,increments=increments,profile=profile,expected=dict(zip(['previousParameter','nextParameter','previousLane','nextLane'],floats(RECORD,4)))))
for i in range(512):
 actor,record,profile=setup(i);delta=f([.001,.1,.5,1,3][i%5]);length=f([.000001,.5,5,20][i%4]);width=f([.000001,1,2,4.1][i%4]);handled=i%7==0;removed=i%11==0;calls=[];values(LENGTH,[length,width]);u.mem_write(S,struct.pack('<6I',STORE,COMMON,ACTOR,RECORD,struct.unpack('<I',struct.pack('<f',delta))[0],STOP));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_MXCSR,0x1f80);w(ACTOR+0x88,direction);u.emu_start(0x74cc90,STOP,count=100000);integration.append(dict(actor=actor,record=record,direction=direction,delta=delta,length=length,width=width,profile=profile,handled=handled,removed=removed,calls=calls,expected=dict(record=dict(zip(['previousParameter','nextParameter','previousLane','nextLane'],floats(RECORD,4))),agentId=si(RECORD+16),field12c=si(ACTOR+0x12c),remaining=floats(RESULT,1)[0])))
result=dict(format=1,routines=['0073d130','0073ad40 ordinary branch','0074cc90'],sourceCodeSha256=sha,sourceExecutableSha256=exe_sha,scope='Whole cursor73d130 and ordinary integration74cc90 execute original arithmetic;73ad40 is unhooked for non-bouncing roles0/1/3. Route length/width and boundary dispatch are explicit interfaces. Controlled boundary callback records actual args and may invalidate the canonical record. Both public overrun calls execute interface hooks. This is numeric progression proof, not a substituted city route or journey.',cursorCases=cursor,integrationCases=integration)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cursor),'ordinary cursors and',len(integration),'whole native integrations')
