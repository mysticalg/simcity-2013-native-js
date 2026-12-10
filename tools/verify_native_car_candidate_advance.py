"""Execute whole0071ec50 candidate cost refresh and competition selection."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-candidate-advance.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;ACTOR=P+0x1000;COMMON=P+0x1800;CANDIDATES=P+0x2000;SHAPES=P+0x3000;CTX=P+0x4000;CVT=P+0x6000;COSTS=P+0x7000;S=0x10008000;STOP=0x40000000;CONTEXT=STOP+0x10;REFRESH=STOP+0x20;SWEEP=STOP+0x30
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];MAX=f(3.4028234663852886e38);row={};calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def context_index(at):assert(at-CTX)%512==0;return(at-CTX)//512
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0
 if at==CONTEXT:sink=arg(0);calls.append(['context',sink,bool(arg(1))]);index=row['candidates'].index(sink);value=CTX+index*512 if row['contexts'][index]is not None else 0;pop=2
 elif at==REFRESH:index=context_index(arg(0));calls.append(['refresh',index,u.mem_read(arg(0)+0x105,1)[0]]);fw(COSTS+index*128+row['direction']*64+row['path']*16+8,row['contexts'][index]['afterRefresh']);pop=1
 else:index=context_index(uc.reg_read(UC_X86_REG_ECX));calls.append(['sweep',index,arg(0),u.mem_read(CTX+index*512+0x105,1)[0]]);pop=1
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[CONTEXT,REFRESH,SWEEP]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x71ec50);cases=[]
for i in range(384):
 r=dict(candidates=[j+2 for j in range(i%6)],contexts=[],competition=rng.choice([0,1,7]),candidateIndex=rng.choice([-1,0,1,3,7]),path=rng.randrange(4),direction=i&1,sinkIndex=99)
 for j in range(len(r['candidates'])):r['contexts'].append(None if rng.randrange(5)==0 else dict(value=rng.choice([0,5,MAX]),afterRefresh=rng.choice([0,7,MAX]),searching=rng.choice([0,1,2])))
 row=r;calls=[];u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0xf4,CONTEXT);w(VT+0xa4,REFRESH);w(H+0x158,SHAPES);u.mem_write(SHAPES+0x38,bytes([r['competition']]));w(ACTOR+0x58,r['candidateIndex']);w(COMMON+0xc,CANDIDATES);w(COMMON+0x10,CANDIDATES+len(r['candidates'])*4);w(COMMON+0x30,r['sinkIndex']);w(COMMON+0x34,0);w(CVT+8,SWEEP)
 for j,sink in enumerate(r['candidates']):
  w(CANDIDATES+j*4,sink);entry=r['contexts'][j]
  if entry is None:continue
  at=CTX+j*512;w(at,CVT);u.mem_write(at+0x105,bytes([entry['searching']]))
  for side in[0,1]:w(at+0xcc+side*16,COSTS+j*128+side*64);fw(COSTS+j*128+side*64+r['path']*16+8,entry['value'])
 for j,value in enumerate([STOP,ACTOR,r['path'],r['direction'],COMMON]):w(S+j*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x71ec50,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original candidate owner did not finish',r,calls))
 cases.append(dict(input=r,expected=dict(candidateIndex=si(ACTOR+0x58),sinkIndex=si(COMMON+0x30),contexts=[None if entry is None else dict(value=rf(COSTS+j*128+r['direction']*64+r['path']*16+8),searching=u.mem_read(CTX+j*512+0x105,1)[0])for j,entry in enumerate(r['contexts'])],calls=[*calls])))
result=dict(format=1,routine='0071ec50',sourceCodeSha256=CODE,sourceReadOnlySha256=DATA,scope='Whole original candidate competition/refresh/selection owner. Actual context lookup, refresh and sweep are explicit registered services; costs and competition bytes are controlled source inputs.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(cases),'whole native candidate advances')
