"""Run complete original C27A70 with unchanged lifetime arithmetic/RNG/vector reserve."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-transport-lifetime-advance.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=rsha:raise ValueError('Unsupported native source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;CORE=P;CVT=P+0x300;REG=P+0x600;RVT=P+0x900;TX=P+0xc00;RULE=P+0xf00;ROWS=P+0x1200;COMMON=P+0x1600;VECTOR=P+0x2000;COUNT=P+0x3000;PTR=P+0x3100;STACK=0x10008000;STOP=0x40000000
GETREG=STOP+0x10;GETTX=STOP+0x20;GETRULE=STOP+0x30;SINK=STOP+0x40;COMPLETE=STOP+0x50;FAIL=STOP+0x60
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 if at not in[GETREG,GETTX,GETRULE,SINK,COMPLETE,FAIL]:return
 sp=uc.reg_read(UC_X86_REG_ESP);argument=rd(sp+4);pop=0 if at==GETREG else 1
 if at==GETREG:value=REG
 elif at==GETTX:assert argument==7;value=TX
 elif at==GETRULE:assert argument==31;value=RULE
 elif at==SINK:queries.append(argument);value=mapping.get(argument,-1)
 else:calls.append('complete'if at==COMPLETE else'fail');value=0x1234
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,hook)
row=lambda sink,lo=-1,hi=-1:dict(sink=sink,life=[lo,hi])
tables=[[row(11),row(0,11,11)],[row(11),row(1,2,5)],[row(11),row(2,4,8)],[row(11),row(12),row(13,0,2),row(14),row(0,3,6)],[row(11),row(12,100000000,100000008),row(2,5,7)],[row(11),row(12,-0.0,0),row(13),row(1,2,4)]]
cases=[]
for table in tables:
 for end in range(len(table)):
  for policy in ['all','some','none']:
   for seed in[1,0x12345678,0xffffffff]:
    u.mem_write(P,bytes(0x10000));w(CORE,CVT);w(CVT+0x34,GETREG);w(CVT+0x1d4,GETTX);w(CVT+0x1e8,COMPLETE);w(CVT+0x1ec,FAIL);w(REG,RVT);w(RVT+0xd0,GETRULE);w(RVT+0xc0,SINK);w(TX+0x18,31)
    w(RULE+0x84,ROWS);w(RULE+0x88,ROWS+len(table)*12)
    for i,r in enumerate(table):u.mem_write(ROWS+i*12,struct.pack('<Iff',r['sink'],*r['life']))
    initial=dict(lifetime=[0,17,100000000][len(cases)%3],start=0,end=end,candidates=[91,92],elapsed=99,sinkIndex=3)
    u.mem_write(COMMON,struct.pack('<fii',initial['lifetime'],0,end));w(COMMON+12,VECTOR);w(COMMON+16,VECTOR+8);w(COMMON+20,VECTOR+4096);w(VECTOR,91);w(VECTOR+4,92);w(0x1037954,seed)
    mapping={r['sink']:i%3 for i,r in enumerate(table)if policy=='all'or(policy=='some'and i%2==0)};queries=[];calls=[]
    for i,value in enumerate([STOP,7,CORE,COMMON,COUNT,PTR]):w(STACK+i*4,value)
    u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0xc27a70,STOP,count=100000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original lifetime owner did not return')
    count=(rd(COMMON+16)-VECTOR)//4
    expected=dict(lifetime=struct.unpack('<f',u.mem_read(COMMON,4))[0],start=rd(COMMON+4),end=rd(COMMON+8),candidates=[rd(VECTOR+i*4)for i in range(count)],elapsed=99,sinkIndex=3)
    cases.append(dict(initial=initial,transports=table,mapping=mapping,seed=seed,result=bool(u.reg_read(UC_X86_REG_EAX)&255),common=expected,randomWord=rd(0x1037954),queries=queries,calls=calls))
out=dict(format=1,codeSha256=sha,readOnlySha256=rsha,routine='00c27a70',scope='Complete lifetime owner, actual00929010 RNG and preallocated vector reserve execute unchanged. Typed core/transaction/current-rule/sink-registry interfaces and completion/failure consumers are supplied; this does not claim core completion side effects or live scheduling.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(out,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole native lifetime advances')
