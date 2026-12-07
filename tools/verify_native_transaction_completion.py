"""Execute original core completion, payload reset, generation free and journal."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-transaction-completion.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;CORE=P;TXS=P+0x3000;TX=TXS+7*200;OBS=P+0x4000;OBJS=P+0x4100;OVT=P+0x4200;HANDLERS=P+0x5000;HOBJ=P+0x5100;HVT=P+0x5200;STAMPS=P+0x6000;FREE=P+0x7000;BINS=P+0x8000;LOOKUP=P+0x9000;STREAM=P+0xa000;SVT=P+0xa100;S=0x10008000;STOP=0x40000000;HANDLER=STOP+0x10;OBSERVER=STOP+0x20;WRITE=STOP+0x30;MOVE=STOP+0x40
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def byte(at,n):u.mem_write(at,bytes([n]))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);this=uc.reg_read(UC_X86_REG_ECX);arg=lambda n:rd(sp+4+n*4);pop=0;value=0
 if at==HANDLER:
  assert arg(0)==7;calls.append(['handler',(this-HOBJ)//4,7,u.mem_read(CORE+0x406,1)[0]]);pop=1
  if row['mutateHandler']:w(CORE+0x228,OBS+12)
 elif at==OBSERVER:
  assert arg(0)==TX and arg(1)==7;index=(this-OBJS)//4;calls.append(['observer',index,7,u.mem_read(CORE+0x406,1)[0]]);pop=2
  if index==0 and row['mutateObserver']:w(CORE+0x228,OBS+16)
 elif at==WRITE:
  assert this==STREAM and arg(1)==4;payload=bytes(u.mem_read(arg(0),4));accepted=len(writes)!=row['failWriteAt'];writes.append(dict(bytes=payload.hex(),accepted=accepted));value=accepted;pop=2
 elif at==MOVE:
  uc.mem_write(arg(0),bytes(uc.mem_read(arg(1),arg(2))));value=arg(0)
 elif at==0x920ed0:assert arg(0)==1;value=1;pop=1
 elif at==0x401270:raise ValueError('Unexpected native temporary heap free')
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[HANDLER,OBSERVER,WRITE,MOVE,0x920ed0,0x401270]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i,(handler_index,busy,observer_count,handler_count,mutate_handler,mutate_observer) in enumerate(itertools.product([-1,0,1],[0,1,5],[0,2],[0,2],[False,True],[False,True])):
 row=dict(handlerIndex=handler_index,busy=busy,observers=observer_count,handlers=handler_count,mutateHandler=mutate_handler,mutateObserver=mutate_observer,word17a0=[0,12,0xffffffff][i%3],word1904=[0,3,0xffffffff][(i//3)%3],generation=[0,18,0xfffffffe][i%3],failWriteAt=[-1,0,1][(i//9)%3],position=[11.25,-22.5,33.75]);calls=[];writes=[];u.mem_write(P,bytes(0x20000));w(0xcee3a0,MOVE)
 w(CORE+0x166c,TXS);w(TX,4);w(TX+4,0x54abdf8c)
 for offset,n in[(8,9),(12,19),(16,11),(20,21),(24,3),(0xc0,99),(0xc4,handler_index)]:w(TX+offset,n)
 for offset in[0xb4,0xb8,0xbc]:u.mem_write(TX+offset,struct.pack('<f',123.5))
 w(TX+0x1c,BINS);w(TX+0x20,BINS+12);w(TX+0x24,BINS+120);u.mem_write(BINS,struct.pack('<hHii',0,0xffff,0,1));w(TX+0x9c,LOOKUP);w(TX+0xa0,LOOKUP+2);w(TX+0xa4,LOOKUP+128);u.mem_write(LOOKUP,b'\0\0')
 w(CORE+0x224,OBS);w(CORE+0x228,OBS+observer_count*4);w(OVT+0x98,OBSERVER)
 for j in range(4):w(OBS+j*4,OBJS+j*4);w(OBJS+j*4,OVT)
 w(CORE+0x264,HANDLERS);w(CORE+0x268,HANDLERS+handler_count*4);w(HVT+0x2c,HANDLER)
 for j in range(2):w(HANDLERS+j*4,HOBJ+j*4);w(HOBJ+j*4,HVT)
 byte(CORE+0x406,busy);w(CORE+0x164c,FREE);w(CORE+0x1650,FREE);w(CORE+0x1654,FREE+128);w(CORE+0x165c,STAMPS);w(STAMPS+28,row['generation']);w(CORE+0x17a0,row['word17a0']);w(CORE+0x1904,row['word1904']);w(CORE+0x18f8,STREAM);w(STREAM,SVT);w(SVT+0x38,WRITE)
 for j,n in enumerate(row['position']):u.mem_write(0xfe0550+j*4,struct.pack('<f',n))
 w(S,STOP);w(S+4,7);u.reg_write(UC_X86_REG_ECX,CORE);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x5e5bc0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original core completion did not finish')
 payload=dict(entryIndex=si(TX),handler=rd(TX+4),sourceUnit=si(TX+8),sourceStamp=rd(TX+12),reference10=[si(TX+16),rd(TX+20)],sourceRuleIndex=si(TX+24),position=[rf(TX+0xb4+j*4)for j in range(3)],createdTick=rd(TX+0xc0),handlerIndex=si(TX+0xc4),binCount=(rd(TX+0x20)-rd(TX+0x1c))//12,binIndex=list(struct.unpack('<H',u.mem_read(rd(TX+0x9c),2))),binLimits=[rf(TX+0x90),rf(TX+0x94)],binChanges=rd(TX+0x98))
 cases.append(dict(input=row,expected=dict(calls=calls,writes=writes,busy=u.mem_read(CORE+0x406,1)[0],generation=rd(STAMPS+28),free=[si(at)for at in range(FREE,rd(CORE+0x1650),4)],word1904=rd(CORE+0x1904),payload=payload)))
result=dict(format=1,routines=['005e5bc0','00624030','005de680','005e1eb0','005e1cc0','00623510','005cce20'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole core completion, original payload construction/assignment, generation release and journal execute unchanged. Handler/observer consumers, resource-index-table size (one), bounded CRT memmove and stream writes are explicit. Constructor position globals are supplied scenario inputs, not recovered live defaults.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original core transaction completions')
