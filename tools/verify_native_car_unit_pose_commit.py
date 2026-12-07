"""Execute original private-queue pose commitment with actual geometry/frame kernels."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-unit-pose-commit.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;CORE=P+0x1000;VT=P+0x1800;ACTOR=P+0x2000;COMMON=P+0x3000;UNIT=P+0x4000;SCENE=P+0x5000;LIB=P+0x7000;STYLES=P+0x8000;REC=P+0x9000;VEC=P+0xa000;PATHS=P+0xb000;BINDINGS=P+0xc000;S=0x10008000;STOP=0x40000000;GETUNIT=STOP+0x10
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);pop=0;value=0
 if at==0x728e30:assert rd(arg(0))==7;calls.append(['actor',7]);value=ACTOR;pop=1
 elif at==GETUNIT:assert arg(0)==ACTOR+0x4c;calls.append(['unit',[11,19]]);value=UNIT if row['unitExists']else 0;pop=1
 elif at==0x6d1a00:assert[arg(i)for i in range(3)]==[UNIT,77,9];calls.append(['scene',77,9]);value=SCENE if row['sceneExists']else 0;pop=3
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x728e30,GETUNIT,0x6d1a00]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(r):
 global row,calls
 row=r;calls=[];u.mem_write(P,bytes(0x20000));w(H+0xc,P+0xf000);w(P+0xf014,COMMON-7*0x5c);w(H+0x44,CORE);w(CORE,VT);w(VT+0x8c,GETUNIT);w(H+0xdc,LIB);w(H+0x30,r['identity30']);u.mem_write(H+0x1cc,bytes([r['leftHandTraffic']]));w(H+0xa8,STYLES);w(STYLES+4,r['laneCount']);fw(STYLES+8,r['width']);fw(STYLES+16,r['offset']);w(ACTOR+0x40,r['flags']);w(ACTOR+0x48,77);w(ACTOR+0x4c,11);w(ACTOR+0x50,19);w(ACTOR+0x54,9);u.mem_write(ACTOR+4,struct.pack('<12f',*[r['curve'][j][axis]for axis in range(3)for j in range(4)]));w(SCENE+0x80,PATHS);w(SCENE+0xd4,BINDINGS);w(PATHS+2*28+24,0);w(BINDINGS,0)
 frame=r['frame'];u.mem_write(UNIT+0x24,struct.pack('<HH13f',frame['flags'],7,*frame['position'],frame['scale'],*frame['axes']));u.mem_write(COMMON+0x3c,struct.pack('<6f',11,22,33,1,0,0));u.mem_write(REC,struct.pack('<4fI',r['previousParameter'],r['nextParameter'],.25,r['nextLane'],7));w(VEC,REC);w(VEC+4,REC+20)
def run(address,args):
 for j,n in enumerate([STOP,*args]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(address,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original private pose did not finish')
def snapshot():return dict(position=list(struct.unpack('<3f',u.mem_read(COMMON+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(COMMON+0x48,12))),record=list(struct.unpack('<4fI',u.mem_read(REC,20))),calls=[*calls])
rng=random.Random(0x720480);cases=[]
for i in range(384):
 r=dict(identity30=rng.choice([0x54abdf8c,0x6afe622f]),flags=rng.choice([0,2,0x800000,0x800002,0x2000000]),unitExists=i%7!=0,sceneExists=i%5!=0,leftHandTraffic=bool(i&1),direction=i>>1&1,laneCount=rng.choice([0,1,3]),width=f(rng.choice([0,3,5])),offset=f(rng.choice([-4.5,-2.5,0])),previousParameter=f(rng.choice([0,.2,.5,1])),nextParameter=f(rng.choice([-1,0,.3,.7,1])),nextLane=f(rng.choice([.5,1.5,2.5])),curve=[[f(rng.choice([-40,0,20,70]))for _ in range(3)]for _ in range(4)],frame=dict(flags=i%4,position=[f(rng.choice([-100,0,80]))for _ in range(3)],scale=f(rng.choice([.5,1,2])),axes=rng.choice([[1,0,0,0,1,0,0,0,1],[0,1,0,-1,0,0,0,0,1]])))
 setup(r);run(0x720480,[ACTOR,REC,UNIT if r['unitExists']else 0,2,r['direction']]);pose=snapshot();setup(r);run(0x7290f0,[VEC,2,r['direction']]);cases.append(dict(input=r,pose=pose,queue=snapshot()))
result=dict(format=1,routines=['00720480','007290f0','0041d620','004b9550','004a7d60','00624b10'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original private pose and queue bodies on non-drone handlers. Actor/unit/scene lookup are explicit interfaces; cubic, normalization and frame kernels execute unchanged. Controlled private style/scene/frame inputs, not a live city trace.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original private pose and queue executions')
