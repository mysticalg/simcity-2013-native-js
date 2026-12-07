"""Execute the complete original first-route-cache initializer with explicit extensions."""
import argparse, hashlib, itertools, json, struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-route-initialization.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;GRAPH=H+0x800;SLOTS=H+0xc00;ACTOR=H+0x1000;COMMON=H+0x1800;RECORD=H+0x2000;CONTEXT=H+0x2400;S=0x10008000;STOP=0x40000000;GETCONTEXT=STOP+0x10
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
state={}
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0
 if at==GETCONTEXT:
  assert args(2)==[5,1];state['events'].append(dict(method='context',sinkIndex=5,mode=1));value=CONTEXT;pop=2
 elif at==0x727b80:
  car,common,identity,marker,path,direction=args(6);assert [car,common,identity]==[ACTOR,COMMON,7]
  state['events'].append(dict(method='enter',id=identity,parameter=struct.unpack('<f',struct.pack('<I',marker))[0],path=path,direction=direction));pop=6
 else:
  car,encoded,path,direction,continuation,index,context,record=args(8);assert car==ACTOR and context==CONTEXT and record==RECORD
  state['events'].append(dict(method='extend',index=index,cursor=dict(encoded=si(encoded),path=si(path),direction=rd(direction),continuationByte=rd(continuation)&255)))
  row=state['extensions'][str(index)];u.mem_write(ACTOR+0x9c+index*4,struct.pack('<hBB',*row['row']));w(encoded,row['row'][0]);w(path,row['row'][0]>>1);w(direction,row['row'][0]&1);w(continuation,row['continuationByte']);pop=8
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETCONTEXT,0x727b80,0x7289f0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for active,path,direction,terminal,control in itertools.product([False,True],[-1,0,3],[0,1],[0,1,5,11],[0,255]):
 u.mem_write(H,bytes(0x10000));w(H,VT);w(VT+0xf4,GETCONTEXT);w(H+0xa4,GRAPH);w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+12)
 for i in range(3):w(SLOTS+4*i,0 if active else 1)
 rows=[[20+i,7,9]for i in range(12)];u.mem_write(ACTOR+0x9c,b''.join(struct.pack('<hBB',*row)for row in rows));u.mem_write(ACTOR+0x1d4,bytes([control]));w(COMMON+0x30,5);u.mem_write(RECORD,struct.pack('<ffffI',.1,.25,0,0,7))
 extensions={str(i):dict(row=[-1 if i==terminal else (i%3)*2|(i&1),8 if i==2 else 3,i&3],continuationByte=3 if i<3 else 2)for i in range(1,12)}
 state=dict(events=[],extensions=extensions)
 for i,n in enumerate([STOP,ACTOR,COMMON,RECORD,path,direction,1]):w(S+4*i,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x7294b0,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original route initialization did not finish')
 cases.append(dict(input=dict(active=active,path=path,direction=direction,continuationByte=1,state=dict(rows=rows,controlByte=control),extensions=extensions),expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),state=dict(rows=[list(struct.unpack('<hBB',u.mem_read(ACTOR+0x9c+i*4,4)))for i in range(12)],controlByte=u.mem_read(ACTOR+0x1d4,1)[0]),events=state['events'])))
result=dict(format=1,routine='007294b0',sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,providerBoundaries=['route context lookup','entry pose consumer 00727b80','route extension 007289f0'],scope='Complete active-path validation, first cache row, original extension loop/terminal fill, classification-8 continuation suppression, control byte and final Boolean return. Existing graph slots are explicit inputs.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original route initialization cases')
