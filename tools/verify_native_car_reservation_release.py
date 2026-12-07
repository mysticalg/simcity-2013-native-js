"""Execute complete original car route-reservation release over existing map entries."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-reservation-release.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;ACTOR=H+0x800;COMMON=H+0x1000;RECORDS=H+0x1400;ROOTS=H+0x2000;SENTINEL=H+0x2400;NODES=H+0x2800;COUNTERS=H+0x4000;CONTEXT=H+0x5000;S=0x10008000;STOP=0x40000000;CTX=STOP+0x10;NOTIFY=STOP+0x20
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
row={};calls=[];mapping={}
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==CTX:assert args(2)==[5,1];calls.append(['context',5,True]);value=CONTEXT;pop=2
 elif at==0x76fcd0:
  out,record=args(2);key=(rd(record),si(record+4));calls.append(['counter',*key]);w(out,mapping.get(key,SENTINEL));pop=2
 elif at==NOTIFY:assert args(2)[0]==CONTEXT;calls.append(['notify',si(sp+8)]);pop=2
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [CTX,0x76fcd0,NOTIFY]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x7242d0);inputs=[dict(reservations=[],counters=[],budget=9)]
for _ in range(160):
 keys=[(i,rng.choice([-1,0,3,6,0x7fffffff,-0x80000000]))for i in range(4)]
 counters=[dict(key=key,encodedPath=path,amount=rng.choice([0,1,3,10,0x7fffffff,-0x80000000]))for key,path in keys if rng.randrange(3)]
 records=[]
 for _ in range(rng.randrange(1,6)):
  key,path=rng.choice(keys);records.append(dict(key=key,encodedPath=path,amount=rng.choice([-3,0,1,4,0x7fffffff,-0x80000000])))
 inputs.append(dict(reservations=records,counters=counters,budget=rng.choice([0,9,0x7fffffff,-0x80000000])))
cases=[]
for row in inputs:
 calls=[];mapping={};u.mem_write(H,bytes(0x10000));w(H,VT);w(VT+0xf4,CTX);w(VT+0xa8,NOTIFY);w(H+0x68,ROOTS);w(H+0x6c,0);w(ROOTS,SENTINEL);w(COMMON+0x30,5);w(ACTOR+0xcc,RECORDS);w(ACTOR+0xd0,RECORDS+len(row['reservations'])*12);w(ACTOR+0x1c4,row['budget'])
 for i,record in enumerate(row['reservations']):u.mem_write(RECORDS+i*12,struct.pack('<Iii',record['key'],record['encodedPath'],record['amount']))
 for i,counter in enumerate(row['counters']):
  node=NODES+i*16;payload=COUNTERS+i*16;w(node+4,payload);w(payload+4,counter['amount']);mapping[(counter['key'],counter['encodedPath'])]=node
 u.mem_write(S,struct.pack('<III',STOP,ACTOR,COMMON));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x7242d0,STOP,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original reservation release did not finish')
 expected=dict(budget=si(ACTOR+0x1c4),count=(rd(ACTOR+0xd0)-rd(ACTOR+0xcc))//12,counters=[dict(counter,amount=si(COUNTERS+i*16+4))for i,counter in enumerate(row['counters'])],calls=calls)
 cases.append(dict(input=row,expected=expected))
result=dict(format=1,routine='007242d0',sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,scope='Complete release, signed counter arithmetic/clamp, actor refund, encoded-path notification and vector clear. Existing map lookup and context/notification interfaces are explicit providers. No live route reservation producer is inferred.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original reservation releases')
