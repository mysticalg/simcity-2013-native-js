"""Execute original destination approach with actual frame/cubic/lane kernels."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-destination-approach.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;CORE=P+0x1000;VT=P+0x1800;ACTOR=P+0x2000;COMMON=P+0x3000;UNIT=P+0x4000;TARGET=P+0x5000;RES=P+0x6000;LIB=P+0x7000;STYLES=P+0x8000;REC=P+0x9000;OUT=P+0xa000;S=0x10008000;STOP=0x40000000;GETTARGET=STOP+0x10;GETUNIT=STOP+0x20
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def curve(at,points):u.mem_write(at,struct.pack('<12f',*[points[j][axis]for axis in range(3)for j in range(4)]))
def getcurve(at):return[[rf(at+axis*16+j*4)for axis in range(3)]for j in range(4)]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);pop=0;value=0
 if at==GETTARGET:assert arg(0)==100;calls.append(['target',100]);value=TARGET;pop=1
 elif at==GETUNIT:assert arg(0)==11;calls.append(['unit',11]);value=UNIT;pop=1
 elif at==0x83cac0:
  assert[arg(i)for i in range(6)]==[7,11,100,0,0,1];calls.append(['attach',7,11,100,0,False,True]);value=row['attach'];pop=6
  if value:curve(ACTOR+4,row['privateCurve']);u.mem_write(ACTOR+0x1cc,struct.pack('<h',0))
 elif at==0x720e90:assert arg(0)==ACTOR;calls.append(['releaseCurve']);pop=1
 elif at==0x722130:assert[arg(i)for i in range(3)]==[ACTOR,COMMON,7];calls.append(['arrive',7]);value=row['arrival'];pop=3
 elif at==0x728e30:assert rd(arg(0))==7;value=ACTOR;pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETTARGET,GETUNIT,0x83cac0,0x720e90,0x722130,0x728e30]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x7221d0);cases=[];frames=[]
for i in range(512):
 frame=dict(flags=i%4,revision=7,position=[f(rng.choice([-100,0,80]))for _ in range(3)],scale=f(rng.choice([.5,1,2])),axes=rng.choice([[1,0,0,0,1,0,0,0,1],[0,1,0,-1,0,0,0,0,1]]));row=dict(identity30=rng.choice([0x54abdf8c,0x6afe622f]),flags=rng.choice([0,0x100000,0x80000,0x180000,0x100400]),empty=i%13==0,travel=f(rng.choice([0,1,2,8,20,80])),stop=f(rng.choice([0,1,2,8,20,80])),attach=bool(i&1),arrival=bool(i&2),sinkIndex=-1 if i%7==0 else 3,leftHandTraffic=bool(i&4),laneCount=rng.choice([0,1,3]),width=f(rng.choice([0,3,5])),offset=f(rng.choice([-4.5,-2.5,0])),position=[f(rng.choice([-200,0,90]))for _ in range(3)],direction=[f(rng.choice([-2,.5,1,3]))for _ in range(3)],privateCurve=[[f(rng.choice([-40,0,20,70]))for _ in range(3)]for _ in range(4)],frame=frame);calls=[];u.mem_write(P,bytes(0x20000));w(H+0x44,CORE);w(CORE,VT);w(VT+0x1f8,GETTARGET);w(VT+0x128,GETUNIT);w(H+0x30,row['identity30']);w(H+0xdc,LIB);w(H+0xa8,STYLES);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]));w(ACTOR+0x40,row['flags']);w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES if row['empty']else RES+12);w(RES,100);fw(ACTOR+0x174,row['stop']);fw(ACTOR+0x178,.75);curve(ACTOR+4,[[0,0,0],[1,0,0],[2,0,0],[3,0,0]]);u.mem_write(ACTOR+0x134,struct.pack('<10f',*range(10)));w(TARGET,row['sinkIndex']);w(TARGET+4,11);w(REC+16,7);fw(OUT,.25);fw(OUT+4,9);u.mem_write(COMMON+0x3c,struct.pack('<6f',*row['position'],*row['direction']));w(STYLES+4,row['laneCount']);fw(STYLES+8,row['width']);fw(STYLES+16,row['offset']);u.mem_write(UNIT+0x24,struct.pack('<HH13f',frame['flags'],frame['revision'],*frame['position'],frame['scale'],*frame['axes']))
 w(H+0xc,P+0xb000);w(P+0xb014,COMMON-7*0x5c)
 for j,n in enumerate([STOP,ACTOR,REC,COMMON,struct.unpack('<I',struct.pack('<f',row['travel']))[0],OUT,OUT+4,OUT+8]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x7221d0,STOP,count=200000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),i,row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original destination approach did not finish')
 expected=dict(flags=rd(ACTOR+0x40),curve=getcurve(ACTOR+4),samples=[rf(ACTOR+0x134+j*4)for j in range(10)],field178=rf(ACTOR+0x178),nextParameter=rf(OUT),overflow=rf(OUT+4),removeOld=bool(u.mem_read(OUT+8,1)[0]),calls=[*calls]);cases.append(dict(input=row,expected=expected))
 if expected['flags']&0x400000 and expected['field178']<.75:
  delta=f(.1);speed=f(min(2,expected['samples'][9]*(1-expected['field178'])/32));PRI=P+0xc000;QUEUE=P+0xe000;VEC=PRI+24;w(H+0x110,PRI);w(PRI+20,0);w(VEC,QUEUE);w(VEC+4,QUEUE+20);w(VEC+8,QUEUE+1024);u.mem_write(QUEUE,struct.pack('<4fI',.5,.5,2.5,2.5,7));fw(H+0x29c,delta);fw(H+0x2a8,1000);fw(COMMON,100000);fw(COMMON+0x58,0);fw(ACTOR+0x15c,speed);fw(ACTOR+0x160,speed);fw(ACTOR+0x168,0);fw(ACTOR+0x34,2);fw(ACTOR+0x180,100);fw(ACTOR+0x194,0);steps=[]
  item=dict(identity30=row['identity30'],leftHandTraffic=row['leftHandTraffic'],flags=expected['flags'],curve=expected['curve'],samples=expected['samples'],field178=expected['field178'],speed=speed,delta=delta,position=row['position'],direction=row['direction'],width=row['width'],offset=row['offset'])
  for k in range(8):
   for address,args in[(0x7339e0,[PRI,0,0,VEC]),(0x72ae80,[0,0,REC,VEC])]:
    for j,n in enumerate([STOP,*args]):w(S+j*4,n)
    u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(address,STOP,count=100000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original incoming movement/pose did not finish')
   steps.append(dict(flags=rd(ACTOR+0x40),field178=rf(ACTOR+0x178),record=list(struct.unpack('<4fI',u.mem_read(QUEUE,20))),position=list(struct.unpack('<3f',u.mem_read(COMMON+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(COMMON+0x48,12))),currentSpeed=rf(ACTOR+0x15c),elapsed=rf(COMMON+0x58),stopCountdown=rf(ACTOR+0x180),stoppedTime=rf(ACTOR+0x184)))
  frames.append(dict(input=item,steps=steps))
result=dict(format=1,routine='007221d0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete destination approach on non-drone handlers with native frame copy/transform, cubic/sample and lane kernels unchanged. Target/unit lookup, geometry attachment, flag10 curve release and direct-arrival call are explicit owner interfaces. Successful curves continue through full original7339e0/72ae80 without hooking motion/pose callees. Not an original-city trace.',cases=cases,frames=frames)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original non-drone destination approaches')
