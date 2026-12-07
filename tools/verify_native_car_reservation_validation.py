"""Compare original reservation retention/release and ordinary retained-distance traversal."""
import argparse, hashlib, json, random, struct
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-reservation-validation.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;ACTOR=P+0x1000;COMMON=P+0x1800;CTX=P+0x2000;VECTORS=P+0x3000;REGS=P+0x5000;BUCKETS=P+0x10000;SENT=P+0x10800;NODES=P+0x11000;COUNTERS=P+0x12000;TARGETS=P+0x13000;CORE=P+0x14000;TVT=P+0x14800;RES=P+0x15000;GRAPH=P+0x18000;PATHS=P+0x19000;LIB=P+0x20000;SAMPLES=P+0x21000;BOUNDS=P+0x23000;OUT=P+0x25000;REC=P+0x26000;S=0x10008000;STOP=0x40000000;GETTARGET=STOP+0x10;CONTEXT=STOP+0x20;NOTIFY=STOP+0x30;STORE=STOP+0x100;DISTANCE=STOP+0x200
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT)+b'\xc3');u.mem_write(DISTANCE,b'\xd9\x05'+struct.pack('<I',OUT+20)+b'\xc2\x20\x00')
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];MAX=f(3.4028234663852886e38)
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
row={};calls=[]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0
 if at==0x724390:
  if row['realDistance']:return
  assert arg(0)==ACTOR and arg(1)==COMMON and arg(2)==REC
  calls.append(['distance',rf(sp+16),si(sp+20),arg(5),si(sp+28),arg(7)]);uc.reg_write(UC_X86_REG_EIP,DISTANCE);return
 if at==GETTARGET:key=arg(0);calls.append(['target',key]);value=TARGETS+(key-100)*32;pop=1
 elif at==CONTEXT:assert arg(0)==5 and arg(1)==1;calls.append(['context',5,True]);value=CTX;pop=2
 elif at==NOTIFY:assert arg(0)==CTX;calls.append(['notify',si(sp+8)]);pop=2
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETTARGET,CONTEXT,NOTIFY,0x724390]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x40000));w(H,VT);w(VT+0xf4,CONTEXT);w(VT+0x14c,0x7242d0);w(VT+0xa8,NOTIFY);w(H+0x44,CORE);w(CORE,TVT);w(TVT+0x1f8,GETTARGET);w(H+0x21c,BOUNDS);w(H+0xa4,GRAPH);w(H+0xdc,LIB);w(LIB+0xa0,SAMPLES);w(LIB+0x158,20);w(GRAPH+0x7c,PATHS);w(COMMON+0x30,5)
 actor=row['actor'];w(ACTOR+0x40,actor['flags']);u.mem_write(ACTOR+0x1d4,bytes([actor['controlByte']]));u.mem_write(ACTOR+0x1d0,bytes(actor['laneBytes']));w(ACTOR+0x1c4,actor['resourceBudget']);fw(ACTOR+0x15c,actor['currentSpeed']);fw(ACTOR+0x16c,actor['field16c']);fw(ACTOR+0x1a0,actor['field1a0']);w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+12*len(actor['reservations']));w(ACTOR+0xd4,RES+4096)
 for i,res in enumerate(actor['reservations']):u.mem_write(RES+i*12,struct.pack('<Iii',res['key'],res['encodedPath'],res['amount']))
 for i,entry in enumerate(actor['rows']):u.mem_write(ACTOR+0x9c+i*4,struct.pack('<hBB',*entry))
 for path in range(20):
  u.mem_write(BOUNDS+path*76,struct.pack('<8f',0,0,0,0,1,1,1,1));u.mem_write(BOUNDS+path*76+72,bytes([row['pathFlags'][path]]));u.mem_write(SAMPLES+path*80,struct.pack('<10f',*row['samples'][path]));entry=row['graph']['paths'][path];u.mem_write(PATHS+path*28,struct.pack('<7i',*entry['nodes'],-1,-1,*entry['ringNext'],entry['nodeRecord']))
 for direction in[0,1]:
  w(CTX+0xac+direction*16,VECTORS+direction*512)
  for path in range(20):
   source=row['directional'][direction][path];at=VECTORS+direction*512+path*20;target=REGS+(direction*20+path)*512;w(at,source['count']);w(at+4,target);w(at+8,target+8*len(source['records']))
   for i,record in enumerate(source['records']):fw(target+i*8,record['parameter']);w(target+i*8+4,record['key'])
 w(H+0x68,BUCKETS);w(H+0x6c,7);w(BUCKETS+28,SENT)
 for key,target in row['targets'].items():w(TARGETS+(int(key)-100)*32+12,target['capacity'])
 for key,counter in row['counters'].items():
  key=int(key);index=key-100;at=NODES+index*32;value=COUNTERS+index*32;bucket=BUCKETS+(key%7)*4;w(at,key);w(at+4,value);w(at+20,rd(bucket));w(bucket,at);w(value+4,counter['amount'])
 fw(REC,row['parameter']);w(REC+16,7);fw(OUT+20,row['distance'])
def run(address,args,fp=False):
 for i,n in enumerate([STORE if fp else STOP,*args,STOP]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(address,STOP,count=300000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original reservation did not finish',row,calls))
 return rf(OUT)if fp else bool(u.reg_read(UC_X86_REG_EAX)&255)
def snapshot():return dict(flags=rd(ACTOR+0x40),resourceBudget=si(ACTOR+0x1c4),field1a0=rf(ACTOR+0x1a0),reservations=[dict(key=rd(at),encodedPath=si(at+4),amount=si(at+8))for at in range(rd(ACTOR+0xcc),rd(ACTOR+0xd0),12)],counters={key:dict(amount=si(COUNTERS+(int(key)-100)*32+4))for key in row['counters']},calls=[*calls])
rng=random.Random(0x7250f0);validations=[];distances=[];compositions=[]
def source(i):
 side=i&1;paths=[dict(nodes=[j,j+1],ringNext=[j*2 if j==0 else (j-1)*2+1,(j+1)*2 if j<19 else j*2+1],nodeRecord=0)for j in range(20)];rows=[[(j*2+side),3,0]for j in range(12)];target=rng.choice([0,1,3,7,11,12,15,19]);targetSide=rng.randrange(2)
 if side:
  paths=[dict(nodes=entry['nodes'][::-1],ringNext=[entry['ringNext'][1]^1,entry['ringNext'][0]^1],nodeRecord=0)for entry in paths]
 return dict(realDistance=True,actor=dict(flags=rng.choice([0,0x1c0000,0x2000]),controlByte=rng.choice([0,4,8,12,128]),laneBytes=[i%4]*3,resourceBudget=0,currentSpeed=f(rng.choice([0,1,2,12])),field16c=f(rng.choice([1,4.1,8.75])),field1a0=f(17.25),rows=rows,reservations=[dict(key=100,encodedPath=target*2+targetSide,amount=1)]),pathFlags=[rng.choice([0,2,8,10])for _ in range(20)],samples=[[f((j+1)*k*4+k*k*.3)for k in range(1,11)]for j in range(20)],graph=dict(paths=paths),directional=[[dict(count=0,records=[])for _ in range(20)]for _ in range(2)],targets={'100':dict(capacity=7)},counters={'100':dict(amount=1)},parameter=f(rng.choice([0,.1,.4,.8,1])),targetParameter=f(rng.choice([0,.2,.5,.8,1])),targetPath=target,targetDirection=targetSide,path=0,direction=side,distance=MAX)
for i in range(384):
 r=source(i);setup(r);result=run(0x724390,[ACTOR,COMMON,REC,bits(r['targetParameter']),r['targetPath'],r['targetDirection'],0,r['direction']],True);distances.append(dict(input=r,expected=dict(distance=result,calls=[*calls])))
 if i<128:
  r['directional'][r['targetDirection']][r['targetPath']]['records']=[dict(key=100,parameter=r['targetParameter'])];setup(r);result=run(0x7250f0,[ACTOR,COMMON,REC,0,r['direction']]);compositions.append(dict(input=r,expected=dict(result=result,state=snapshot())))
for i in range(512):
 r=source(i);r['realDistance']=False;r['actor']['flags']=rng.getrandbits(32);r['distance']=f(rng.choice([MAX,-1,0,.25,900]));side=r['targetDirection'];path=r['targetPath'];r['directional'][side][path]=dict(count=rng.choice([0,1,4]),records=[dict(key=rng.choice([100,101]),parameter=f(rng.choice([0,.3,.8,1])))for _ in range(rng.randrange(5))]);r['counters']={}if i%5==0 else{'100':dict(amount=rng.choice([-1,0,1,7,8]))};r['targets']['100']['capacity']=rng.choice([-1,0,1,7])
 if i%11==0:r['actor']['reservations']=[]
 elif i%13==0:r['actor']['reservations'][0]['encodedPath']=-1
 if i%7==0:r['actor']['reservations'].append(dict(key=100,encodedPath=2,amount=3))
 setup(r);result=run(0x7250f0,[ACTOR,COMMON,REC,0,r['direction']]);validations.append(dict(input=r,expected=dict(result=result,state=snapshot())))
result=dict(format=1,routines=['007250f0','00724390','007242d0','0076fcd0','0071e1e0','0060b2c0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete validator with real hash and reservation release; ordinary full-path retained-distance traversal with unchanged native lane and authored-continuation kernels. Context/target access are explicit owners. Validator-only fixtures intercept distance, while distance and composition fixtures execute it unchanged. Temporary junction curves and flag10 transitions remain unsupported.',validations=validations,distances=distances,compositions=compositions)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(validations),'validator,',len(distances),'ordinary distance and',len(compositions),'composed original executions')
