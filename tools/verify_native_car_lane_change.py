"""Execute original lane-change actions and curve construction without hooking the geometry kernels."""
import argparse,hashlib,json,random,struct,pefile
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--crt',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-lane-change.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
# The saved original import descriptor dd4ee8 maps MSVCR90.dll's first
# thunk cee338 to its original name table dd5388. All three actual imported
# SSE2 exports independently resolve to the SAME 64-K-aligned module base.
# Execute this matching installed CRT image, not Python trig substitutes.
crt_sha=hashlib.sha256(a.crt.read_bytes()).hexdigest()
if crt_sha!='1e984b8d06618ed54733d00a2a3f44fde4c6cb11d9a2e4635c7c0312cde7b91a':raise ValueError('Unsupported original math library')
crt=pefile.PE(str(a.crt));exports={s.name.decode():s.address for s in crt.DIRECTORY_ENTRY_EXPORT.symbols if s.name};names=['__libm_sse2_cos','__libm_sse2_sin','__libm_sse2_atan2'];pointers=[struct.unpack_from('<I',data,at-0xcee000)[0]for at in[0xcee3c0,0xcee3c4,0xcee3c8]];bases=[ptr-exports[name]for ptr,name in zip(pointers,names)]
if len(set(bases))!=1 or bases[0]%65536:raise ValueError('Captured imports do not identify this CRT')
crt.relocate_image(bases[0]);u.mem_map(bases[0],(crt.OPTIONAL_HEADER.SizeOfImage+4095)&~4095);u.mem_write(bases[0],crt.get_memory_mapped_image())
P=0x30000000;H=P;OWNER=P+0x1000;COMMON=P+0x2000;ACTOR=P+0x4000;LIB=P+0x6000;PRI=P+0x7000;STYLES=P+0x8000;SAMPLES=P+0x9000;QUEUE=P+0xb000;CURVE=P+0xc000;S=0x10008000;STOP=0x40000000
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp)
 if at==0x728e30:
  assert rd(rd(sp+4))==7;uc.reg_write(UC_X86_REG_EAX,ACTOR);sp+=4
 else:raise ValueError('Unexpected native interface')
 uc.reg_write(UC_X86_REG_ESP,sp+4);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,hook,begin=0x728e30,end=0x728e30)
def setup(r):
 u.mem_write(P,bytes(0x20000));w(H+0x30,r['identity30']);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);fw(COMMON+7*0x5c+0x54,r['maxSpeed']);w(H+0xdc,LIB);w(H+0x110,PRI);w(H+0xa8,STYLES);w(PRI+2*56+20,0);fw(STYLES+8,r['width']);w(ACTOR+0x40,r['flags']);fw(ACTOR+0x15c,r['currentSpeed']);fw(ACTOR+0x198,17);u.mem_write(ACTOR+0x1d0,bytes([r['lane']]*3))
 for name,at in[('origin',0xfe5ce8),('direction',0xfe5e58),('lateral',0xfe5e84)]:u.mem_write(at,struct.pack('<3f',*r['basis'][name]))
 u.mem_write(ACTOR+0xdc,struct.pack('<12f',*range(12)));u.mem_write(ACTOR+0x10c,struct.pack('<10f',*range(10)))
def run(address,args):
 for j,n in enumerate([STOP,*args]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(address,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original lane curve did not finish')
def snapshot():
 flat=[rf(ACTOR+0xdc+j*4)for j in range(12)];return dict(flags=rd(ACTOR+0x40),laneBytes=list(u.mem_read(ACTOR+0x1d0,3)),field198=rf(ACTOR+0x198),curve=[[flat[axis*4+j]for axis in range(3)]for j in range(4)],samples=[rf(ACTOR+0x10c+j*4)for j in range(10)])
rng=random.Random(0x71f860);cases=[]
for i in range(384):
 r=dict(identity30=rng.choice([0x54abdf8c,0x6afe622f]),flags=rng.choice([0,0x1000,0x2000,0x3000,1]),currentSpeed=f(rng.choice([0,.2,2,12,21])),maxSpeed=f(rng.choice([2,12,20])),width=f(rng.choice([0,1,3,5,-2])),lane=rng.choice([0,1,2,3,4,127,128,255]),right=bool(i&1),basis={name:[f(rng.choice([0,1,-1,.125,2]))for _ in range(3)]for name in['origin','direction','lateral']})
 setup(r);run(0x71f860,[ACTOR,2,7]);curve=snapshot();setup(r);run(0x721050 if r['right']else 0x720ff0,[ACTOR,7,2]);action=snapshot();cases.append(dict(input=r,curve=curve,action=action))
frames=[]
for i in range(128):
 # A separate controlled full motion/pose scenario uses proper local lane
 # axes. These inputs are not claimed to be captured mutable-vector values.
 r=dict(identity30=0x54abdf8c,flags=0,currentSpeed=f([0,.2,2,12,21][i%5]),maxSpeed=f(21),width=f([0,3,5][i%3]),lane=1,right=bool(i&1),basis=dict(origin=[0,0,0],direction=[1,0,0],lateral=[0,1,0]),leftHandTraffic=bool(i&2),direction=i>>2&1,delta=f([.025,.1,1,10][i%4]))
 setup(r);run(0x721050 if r['right']else 0x720ff0,[ACTOR,7,2]);w(H+0x110,PRI);w(H+0x114,PRI+3*56);w(LIB+0xa0,SAMPLES);w(LIB+0x158,3);fw(H+0x29c,r['delta']);fw(H+0x2a8,1000);u.mem_write(H+0x1cc,bytes([r['leftHandTraffic']]));fw(STYLES+16,-4.5)
 for j in range(3):u.mem_write(SAMPLES+j*80,struct.pack('<10f',*[10000*(k+1)for k in range(10)]))
 for offset,value in[(0x34,2),(0x160,r['currentSpeed']),(0x168,0),(0x180,1000),(0x184,0),(0x194,0),(0x19c,.5)]:fw(ACTOR+offset,value)
 c=COMMON+7*0x5c;fw(c,100000);fw(c+0x58,0);u.mem_write(c+0x3c,struct.pack('<6f',11,22,33,1,0,0));w(c+0x38,4+r['direction'])
 q=PRI+2*56+24+r['direction']*16;w(q,QUEUE);w(q+4,QUEUE+20);w(q+8,QUEUE+1024);u.mem_write(QUEUE,struct.pack('<4fI',.2,.2,1.5,1.5,7));controls=[[0,0,0],[33333,0,0],[66667,0,0],[100000,0,0]];u.mem_write(CURVE,struct.pack('<12f',*[controls[j][axis]for axis in range(3)for j in range(4)]));u.mem_write(0xe01000,struct.pack('<3f',0,0,1));u.mem_write(0xe00fe8,struct.pack('<3f',1,0,0));steps=[]
 for j in range(8):
  run(0x7339e0,[PRI+2*56,2,r['direction'],q]);result=run(0x72ae80,[2,r['direction'],CURVE,q]);steps.append(dict(flags=rd(ACTOR+0x40),field198=rf(ACTOR+0x198),angle194=rf(ACTOR+0x194),laneBytes=list(u.mem_read(ACTOR+0x1d0,3)),record=list(struct.unpack('<4fI',u.mem_read(QUEUE,20))),position=list(struct.unpack('<3f',u.mem_read(c+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(c+0x48,12))),elapsed=rf(c+0x58),currentSpeed=rf(ACTOR+0x15c),stopCountdown=rf(ACTOR+0x180),stoppedTime=rf(ACTOR+0x184)))
 frames.append(dict(input=r,steps=steps))
result=dict(format=1,routines=['0071f860','00720ff0','00721050','006c68e0','0071ef60','007339e0','0072ae80'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,sourceMathLibrarySha256=crt_sha,mathLibrary='MSVCR90.dll',scope='Whole native actions and cubic/sample construction, with no hooked callees. Separate full road-motion/pose sequences retain actual lane/cubic/speed kernels and actual imported SSE2 sin/cos/atan2 from the matching installed CRT; only actor-pool lookup is intercepted. Basis vectors, style widths, handler kinds and actor state are controlled inputs; this does not assert the installed mutable-vector initialization or normal-city ownership.',cases=cases,frames=frames)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original lane curves and actions')
