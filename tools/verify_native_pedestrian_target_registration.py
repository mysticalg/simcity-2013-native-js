"""Execute complete83DE20 walker projection and native POINT registration."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;CTX=H;VT=H+0x400;HANDLER=H+0x800;POINT=H+0xc00;ROWS=H+0x1000;DATA=H+0x2000;S=0x10008000;STOP=0x40000000;REFRESH=STOP+0x10;MOVE=STOP+0x20
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==0x610040:
  queries.append(dict(position=list(struct.unpack('<3f',u.mem_read(rd(sp+4),12))),radius=struct.unpack('<f',u.mem_read(sp+16,4))[0],mask=list(struct.unpack('<8I',u.mem_read(rd(sp+20),32)))))
  if row['hit']is not None:w(rd(sp+8),row['hit']['segmentIndex']);fw(rd(sp+12),row['hit']['parameter'])
  ret(int(row['hit']is not None),8)
 elif at==0x60a370:u.mem_write(rd(sp+8),struct.pack('<12f',*[row['curve'][point][axis]for axis in range(3)for point in range(4)]));ret(0,2)
 elif at==REFRESH:refresh.append(rd(sp+4));ret(0,1)
 else:
  dst,source,count=[rd(sp+4+n*4)for n in range(3)];u.mem_write(dst,bytes(u.mem_read(source,count)));ret(dst,0)
for at in[0x610040,0x60a370,REFRESH,MOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x83de20);cases=[]
for i in range(192):
 row=dict(identity30=0 if i%17==0 else 0xe7565405,position=[f(rng.uniform(-100,100))for _ in range(3)],hit=None if i%11==0 else dict(segmentIndex=i%3,parameter=rng.choice([0,.25,.5,.75,1])),curve=[[f(rng.uniform(-20,20))for _ in range(3)]for _ in range(4)],mask=[1,0,0,0,0,0,0,0],radius=rng.choice([2.,20.,30.,64.]),key=rng.getrandbits(32),amount=rng.randrange(-3,11));queries=[];refresh=[];u.mem_write(H,bytes(0x10000));w(0xcee3a0,MOVE);w(CTX,VT);w(VT,0xc2d150);w(VT+0x14,REFRESH);w(CTX+0x20,ROWS);w(HANDLER+0x30,row['identity30']);w(HANDLER+0xa4,H+0x7000);fw(CTX+0x84,row['radius']);u.mem_write(CTX+0x38,struct.pack('<8I',*row['mask']));u.mem_write(POINT,struct.pack('<hB',-7,2));fw(POINT+8,-3.5);u.mem_write(POINT+12,struct.pack('<3f',*row['position']))
 for path in range(3):
  at=ROWS+path*20;storage=DATA+path*256;w(at+4,storage);w(at+8,storage);w(at+12,storage+256)
 for n,value in enumerate([STOP,row['key'],row['amount'],POINT,CTX,0]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER)
 try:u.emu_start(0x83de20,STOP,count=100000)
 except Exception:print('Failed native walker projection',i,hex(u.reg_read(UC_X86_REG_EIP)));raise
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original walker projection failed to return')
 paths=[]
 for path in range(3):
  at=ROWS+path*20;records=[]
  for pointer in range(rd(at+4),rd(at+8),8):parameter,key=struct.unpack('<fI',u.mem_read(pointer,8));records.append(dict(parameter=parameter,key=key))
  paths.append(dict(count=si(at),records=records))
 cases.append(dict(input=row,expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),path=struct.unpack('<h',u.mem_read(POINT,2))[0],directionByte=u.mem_read(POINT+2,1)[0],parameter=struct.unpack('<f',u.mem_read(POINT+8,4))[0],totalCount=si(CTX+0x30),field34=rd(CTX+0x34),pathTargets=paths,refreshed=refresh,queries=queries)))
args.out.write_text(json.dumps(dict(format=1,routines=['0083de20','00624b10','00c2d150'],sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='192 whole original walker target projection consumers with real cubic sample and POINT registration/count/list insertion. Nearest-curve and graph-curve reads, context refresh and CRT memory move are explicit interfaces; no target/Float/arithmetic code hooks.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original walker projections')
