"""Execute complete731EC0 for its actual absent-special-path registry branch."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-junction-entry.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text());code=Path(receipt['dump']).read_bytes();raw=Path(receipt['module']).read_bytes();code_sha=hashlib.sha256(code).hexdigest();exe_sha=hashlib.sha256(raw).hexdigest()
if code_sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39' or exe_sha!='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35':raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
H=0x30000000;ACTOR=H+0x1000;RECORD=H+0x2000;LIB=H+0x3000;SAMPLES=H+0x4000;INTERVALS=H+0x5000;OUT=H+0x6000;CORE=H+0x7000;COMMON=H+0x8000;QUEUES=H+0xa000;S=0x10008000;STOP=0x40000000
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
calls=[];source={}
def ret(pop,result=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EIP,r(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop);u.reg_write(UC_X86_REG_EAX,result)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==0x6cb190:calls.append(['special',si(sp+4)]);ret(4)
 elif at==0x727b80:
  assert r(sp+4)==ACTOR and r(sp+8)==COMMON+7*0x5c
  calls.append(['acquire',si(sp+12),rf(sp+16),si(sp+20),si(sp+24)]);ret(24)
 elif at==0x7270f0:
  queue=(r(sp+4)-QUEUES)//16;assert r(sp+8)==RECORD and r(sp+12)==ACTOR
  calls.append(['enqueue',si(sp+16),queue%4,rf(RECORD),rf(RECORD+4)]);ret(16,int(source['insert']))
 elif at==0x72e4e0:
  assert r(sp+4)==RECORD and r(sp+8)==ACTOR and r(sp+12)==OUT+4 and r(sp+16)==OUT+8 and r(sp+20)==OUT
  calls.append(['exit',rf(sp+24)]);ret(24)
 else:raise ValueError('Unexpected callback')
for at in [0x6cb190,0x727b80,0x7270f0,0x72e4e0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x731ec0);cases=[]
for i in range(256):
 path=i%2;direction=i>>1&1;lane=i>>2&3;length=rng.choice([10,30,100]);curveLength=rng.choice([2,10,40]);samples=[[f((j+1)*length/10) for j in range(10)]for k in range(2)]
 actor=dict(flags=0x010203ff if i%3 else 0x20400,field178=f(.317),field17c=f(rng.choice([0,.2,.7,1])),laneBytes=[lane,lane,lane],rows=[[path*2+direction,3,0],[(1-path)*2+(i>>3&1),3,0]],curveSamples=[f((j+1)*curveLength/10)for j in range(10)])
 intervals=[dict(minimum=[f(.1+j*.01)for j in range(4)],maximum=[f(.9-j*.01)for j in range(4)])for k in range(2)]
 source=dict(path=path,direction=direction,actor=actor,samples=samples,intervals=intervals,record=dict(previousParameter=f(.72),nextParameter=f(.73),agentId=7),outputs=dict(nextParameter=f(rng.choice([0,.1,.4,.8,1])),removeOld=i%7==0,queueIdentity=-1),overflow=f(rng.choice([0,.01,1,5,100])),insert=i%3!=0)
 u.mem_write(H,bytes(0x20000));calls.clear();w(H+0xdc,LIB);w(H+0x21c,INTERVALS);w(H+0x22c,QUEUES);w(H+0xc,CORE);w(CORE+0x14,COMMON);w(LIB+0xa0,SAMPLES);w(LIB+0x158,2);w(ACTOR+0x40,actor['flags']);fw(ACTOR+0x178,actor['field178']);fw(ACTOR+0x17c,actor['field17c']);u.mem_write(ACTOR+0x1d0,bytes(actor['laneBytes']));u.mem_write(ACTOR+0x134,struct.pack('<10f',*actor['curveSamples']))
 for j,row in enumerate(actor['rows']):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',*row))
 for j,table in enumerate(samples):u.mem_write(SAMPLES+j*80,struct.pack('<10f',*table))
 for j,row in enumerate(intervals):
  u.mem_write(INTERVALS+j*76,struct.pack('<8f',*row['minimum'],*row['maximum']))
 fw(RECORD,source['record']['previousParameter']);fw(RECORD+4,source['record']['nextParameter']);w(RECORD+0x10,7);fw(OUT,source['outputs']['nextParameter']);w(OUT+4,int(source['outputs']['removeOld']));w(OUT+8,-1)
 for j,n in enumerate([STOP,RECORD,ACTOR,path,direction,OUT,OUT+4,OUT+8,bits(source['overflow'])]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x731ec0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original junction entry did not return')
 cases.append(dict(input=source,expected=dict(flags=r(ACTOR+0x40),field178=rf(ACTOR+0x178),record=dict(previousParameter=rf(RECORD),nextParameter=rf(RECORD+4),agentId=7),outputs=dict(nextParameter=rf(OUT),removeOld=bool(r(OUT+4)&255),queueIdentity=si(OUT+8))),calls=list(calls)))
result=dict(format=1,sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,routines=['00731ec0','006c6810','006c4f50','006c5060'],scope='Complete731EC0 with an actually absent special-path registry. Reservation, secondary queue and curve-exit owner interfaces are observed boundaries; original lane distance wrappers/kernels execute unchanged. No synthetic live trips are introduced.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original junction entries')
