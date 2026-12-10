"""Compare complete captured road movement/handoff/pose bodies for admitted entry curves."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-road-entry.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha=hashlib.sha256(data).hexdigest()
if hashlib.sha256(code).hexdigest()!=code_sha or data_sha not in {'b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb','98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;VT=P+0x800;OWNER=P+0x1000;COMMON=P+0x1800;ID=7;C=COMMON+ID*0x5c;ACTOR=P+0x2800;PRIMARY=P+0x3800;QUEUES=P+0x4000;LIB=P+0x6000;SAMPLES=P+0x6800;STYLES=P+0x7000;CURVE=P+0x7800;OUT=P+0x8000;RES=P+0x8800;S=0x10008000;STOP=0x40000000;RELEASE=STOP+0x10
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def qv(path,direction):return PRIMARY+path*56+24+direction*16
def qs(path,direction):return QUEUES+(path*2+direction)*1024
def curve(at,controls):u.mem_write(at,struct.pack('<12f',*[controls[i][axis]for axis in range(3)for i in range(4)]))
def record(at):return list(struct.unpack('<5I',u.mem_read(at,20)))
row={};calls=[]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+4*i);value=0;pop=0
 if at==0x728e30:assert si(arg(0))==ID;calls.append(['actor',ID]);value=ACTOR;pop=1
 elif at==RELEASE:assert arg(0)==ACTOR and arg(1)==C;calls.append(['release']);w(ACTOR+0xd0,RES);pop=2
 elif at==0x7294b0:
  assert arg(0)==ACTOR and arg(1)==C;calls.append(['initialize',si(sp+16),arg(4),arg(5)]);value=0;pop=6
 elif at==0x7295e0:
  assert arg(0)==ACTOR;calls.append(['shift',si(sp+12),arg(3)]);pop=4
 elif at==0x72acd0:
  assert arg(1)==ACTOR;calls.append(['further',si(sp+24),arg(6),rf(sp+32)]);pop=8
 elif at==0x7270f0:
  assert arg(2)==ACTOR;path=si(sp+16);direction=(arg(0)-PRIMARY-path*56-24)//16;assert direction in[0,1];value=row['enqueue'];copied=record(arg(1));calls.append(['enqueue',path,direction,copied]);pop=4
  if value:
   end=rd(qv(path,direction)+4);u.mem_write(end,struct.pack('<5I',*copied));w(qv(path,direction)+4,end+20)
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x728e30,RELEASE,0x7294b0,0x7295e0,0x72acd0,0x7270f0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,args):
 for i,n in enumerate([STOP,*args]):w(S+4*i,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(address,STOP,count=200000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Captured road entry routine did not finish')
 return bool(u.reg_read(UC_X86_REG_EAX)&255)
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x20000));w(H,VT);w(VT+0x14c,RELEASE);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x110,PRIMARY);w(H+0xdc,LIB);w(H+0xa8,STYLES);w(H+0x30,0x54abdf8c);fw(H+0x29c,row['delta']);fw(H+0x2a8,row['stoppedTimeLimit']);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]));w(LIB+0xa0,SAMPLES);w(LIB+0x158,2)
 w(H+0x114,PRIMARY+112);w(ACTOR+0x40,row['flags']);curve(ACTOR+4,row['curve']);u.mem_write(ACTOR+0x134,struct.pack('<10f',*row['curveSamples']));u.mem_write(ACTOR+0x1d0,bytes([row['lane']]*3));w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES);w(ACTOR+0xd4,RES+120)
 # The cache is 12 four-byte rows, not a packed twelve-short array.
 for i in range(12):u.mem_write(ACTOR+0x9c+i*4,struct.pack('<hBB',0 if i==0 else row['targetPath']*2|row['targetDirection'] if i==1 else-1,3,0))
 for offset,key in [(0x34,'acceleration'),(0x15c,'currentSpeed'),(0x160,'targetSpeed'),(0x168,'speedChange'),(0x178,'field178'),(0x17c,'entryParameter'),(0x180,'stopCountdown'),(0x184,'stoppedTime'),(0x19c,'laneBias')]:fw(ACTOR+offset,row[key])
 fw(ACTOR+0x194,0);fw(ACTOR+0x1a4,17);fw(C,row['lifetime']);fw(C+0x58,row['elapsed']);w(C+0x38,0);u.mem_write(C+0x3c,struct.pack('<3f',11,22,33));u.mem_write(C+0x48,struct.pack('<3f',1,0,0))
 for path in range(2):
  w(PRIMARY+path*56+20,path);u.mem_write(SAMPLES+path*80,struct.pack('<10f',*row['roadSamples'][path]));fw(STYLES+path*32+8,3);fw(STYLES+path*32+16,-4.5)
  for direction in[0,1]:w(qv(path,direction),qs(path,direction));w(qv(path,direction)+4,qs(path,direction));w(qv(path,direction)+8,qs(path,direction)+1024)
 u.mem_write(qs(0,0),struct.pack('<5I',*row['record']));w(qv(0,0)+4,qs(0,0)+20)
 # These vectors are explicit inputs, not invented live mutable defaults.
 u.mem_write(0xe01000,struct.pack('<3f',0,0,1));u.mem_write(0xe00fe8,struct.pack('<3f',1,0,0))
def snapshot():
 return dict(flags=rd(ACTOR+0x40),currentSpeed=rf(ACTOR+0x15c),stopCountdown=rf(ACTOR+0x180),stoppedTime=rf(ACTOR+0x184),field178=rf(ACTOR+0x178),angle194=rf(ACTOR+0x194),angle1a4=rf(ACTOR+0x1a4),elapsed=rf(C+0x58),queueIdentity=si(C+0x38),position=list(struct.unpack('<3f',u.mem_read(C+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(C+0x48,12))),queues=[[[record(at)for at in range(rd(qv(path,direction)),rd(qv(path,direction)+4),20)]for direction in[0,1]]for path in range(2)])
admitted=[case['expected']for case in json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-departure-movement.json').read_text())['cases']if case['expected']['flags']&0x20000];rng=random.Random(0x734849);cases=[]
for i in range(192):
 original=admitted[i%len(admitted)];targetPath=i&1;targetDirection=i>>1&1;control=i%3;delta=f(rng.choice([0,.025,.1,1]));speed=f(rng.choice([0,.1,.5,2,12,2000]));progress=f(rng.choice([0,.2,.9,1]));flags=0x20000|rng.choice([0,1,2,3,4]);start=f(.25);end=start if i%13 else f(.5)
 source=dict(flags=flags,delta=delta,currentSpeed=speed,targetSpeed=f(rng.choice([0,1,12,2000])),speedChange=f(rng.choice([0,.5,20])),acceleration=f(2),stopCountdown=f(rng.choice([-1,0,1,5])),stoppedTime=f(rng.choice([0,1,5])),field178=progress,entryParameter=f(rng.choice([0,.25,.9,1])),laneBias=f(.5),lane=1,lifetime=f(100000),elapsed=f(12),stoppedTimeLimit=f(3),leftHandTraffic=bool(i&1),curve=original['curve'],curveSamples=original['curveSamples'],targetPath=targetPath,targetDirection=targetDirection,roadCurves=[[[0,0,0],[40,0,0],[80,0,0],[120,0,0]],[[120,0,0],[160,30,2],[200,60,4],[240,90,6]]],roadSamples=[[f(12*(j+1))for j in range(10)],[f(15*(j+1))for j in range(10)]],record=[bits(start),bits(end),bits(.5),bits(.75),0xffffffff if i%29==0 else ID],enqueue=not(targetPath==0 and targetDirection==0)and i%17!=0)
 setup(source);run(0x7339e0,[PRIMARY,0,0,qv(0,0)]);step=snapshot();stepCalls=[*calls]
 setup(source);run(0x71e920,[])
 for path,direction in[(0,0),(0,1),(1,0),(1,1)]:run(0x7339e0,[PRIMARY+path*56,path,direction,qv(path,direction)])
 results=[]
 for path in range(2):
  for direction in[0,1]:
   if rd(qv(path,direction))==rd(qv(path,direction)+4):continue
   curve(CURVE,source['roadCurves'][path]);results.append(dict(path=path,direction=direction,result=run(0x72ae80,[path,direction,CURVE,qv(path,direction)])))
 cases.append(dict(input=source,step=dict(state=step,calls=stepCalls),frame=dict(state=snapshot(),calls=calls,results=results)))
result=dict(format=1,routines=['007339e0','0072e4e0','0072ae80','0071e920','0070ff20','007c16b0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Full original bodies on non-drone, non-expiring bit17 entry records, including native frame cleanup, current/future queue passes and all pose passes. Original compaction, integration, lane travel, complete handoff and pose arithmetic execute unchanged. Actor pool, release, route initialization/shift, beyond-road advancement and queue insertion are explicit interfaces. Stop/arrival, drones, general turn states, expiry, normal-city scheduling and destinations are not inferred.',cases=cases)
text=json.dumps({**result,'cases':[]},indent=2).replace('"cases": []','"cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in cases)+'\n  ]');a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete entry motion/handoff/pose frames; handoffs',sum(any(c[0]=='enqueue'for c in row['frame']['calls'])for row in cases))
