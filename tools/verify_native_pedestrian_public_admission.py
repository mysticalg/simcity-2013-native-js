"""Execute complete83EE40 public walker admission with native queue/lane/pose."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;HANDLER=H;VT=H+0x400;CORE=H+0x800;CVT=H+0x900;HOLDER=H+0xc00;COMMON=H+0x1000;CTX=H+0x1400;PRIMARY=H+0x2000;STYLES=H+0x3000;QUEUES=H+0x4000;S=0x10008000;STOP=0x40000000;CONTEXT=STOP+0x10;CHOOSE=STOP+0x20;INITIALIZE=STOP+0x30;REF=STOP+0x40;RESOLVE=STOP+0x50;MOVE=STOP+0x60
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==CONTEXT:assert[si(sp+4),rd(sp+8)]==[2,1];ret(CTX if row['context']else 0,2)
 elif at==CHOOSE:assert[rd(sp+4),rd(sp+8),rd(sp+12)]==[CTX,7,row['path']];ret(row['chosenDirection'],4)
 elif at==INITIALIZE:initialized.append([rd(sp+4),rd(sp+8)]);ret(0,2)
 elif at==REF:w(rd(sp+4),7);w(rd(sp+4)+4,19);ret(rd(sp+4),2)
 elif at==RESOLVE:ret(7 if row['valid']else -1,1)
 elif at==0x610040:
  queries.append(dict(position=list(struct.unpack('<3f',u.mem_read(rd(sp+4),12))),radius=struct.unpack('<f',u.mem_read(sp+16,4))[0],mask=list(struct.unpack('<8I',u.mem_read(rd(sp+20),32)))))
  if row['hit']:w(rd(sp+8),row['path']);fw(rd(sp+12),row['parameter'])
  ret(int(row['hit']),8)
 elif at==0x60a370:u.mem_write(rd(sp+8),struct.pack('<12f',*[row['curve'][point][axis]for axis in range(3)for point in range(4)]));ret(rd(sp+8),2)
 else:
  dst,source,count=[rd(sp+4+n*4)for n in range(3)];u.mem_write(dst,bytes(u.mem_read(source,count)));ret(dst,0)
for at in[CONTEXT,CHOOSE,INITIALIZE,REF,RESOLVE,0x610040,0x60a370,MOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x83ee40);cases=[]
for case in range(256):
 queues=[]
 for side in[0,1]:
  values=sorted([rng.choice([0,.125,.25,.5,.75,1])for _ in range(case%6)],reverse=side==0);queues.append([[struct.unpack('<I',struct.pack('<f',t))[0]]*2+[0x3f000000,0x3f000000,rng.choice([0xffffffff,3,9])]for t in values])
 row=dict(identity30=0 if case%13==0 else 0xe7565405,context=case%17!=0,hit=case%19!=0,path=case%3,parameter=f(rng.choice([0,.125,.25,.5,.75,1])),position=[f(rng.uniform(-100,100))for _ in range(3)],direction=[1,2,3],curve=[[f(rng.uniform(-100,100))for _ in range(3)]for _ in range(4)],styleIndex=rng.choice([-1,0,1,2]),styles=[dict(count=rng.randrange(1,5),variation=f(rng.choice([0,.25,.5,.9,1])))for _ in range(2)],chosenDirection=case%2,spawn=bool(case&2),valid=case%7!=0,leftHandTraffic=bool(case&1),radiusCC=2,radiusD0=20,randomWord=rng.getrandbits(32)or 1,queues=queues);initialized=[];queries=[];u.mem_write(H,bytes(0x20000));w(0xcee3a0,MOVE);w(HANDLER,VT);w(VT+0xf4,CONTEXT);w(VT+0x150,CHOOSE);w(VT+0xb4,0x738210);w(VT+0x11c,INITIALIZE);w(HANDLER+0x44,CORE);w(CORE,CVT);w(CVT+0x1d8,REF);w(CVT+0x1dc,RESOLVE);w(HANDLER+0xc,HOLDER);w(HOLDER+0x14,COMMON-7*92);w(COMMON+0x30,2);w(COMMON+0x38,13);u.mem_write(COMMON+0x3c,struct.pack('<3f',*row['position']));u.mem_write(COMMON+0x48,struct.pack('<3f',*row['direction']));w(HANDLER+0x30,row['identity30']);fw(HANDLER+0xcc,row['radiusCC']);fw(HANDLER+0xd0,row['radiusD0']);w(HANDLER+0x1cc,int(row['leftHandTraffic']));w(HANDLER+0xa4,H+0x8000);w(HANDLER+0xa8,STYLES);w(HANDLER+0xac,STYLES+64);w(HANDLER+0x110,PRIMARY);w(PRIMARY+row['path']*56+20,row['styleIndex']);w(CTX+0x38,1);w(0x1037954,row['randomWord'])
 for index,style in enumerate(row['styles']):w(STYLES+index*32+4,style['count']);fw(STYLES+index*32+12,style['variation'])
 for side,records in enumerate(queues):
  header=PRIMARY+row['path']*56+24+side*16;storage=QUEUES+side*0x1000;w(header,storage);w(header+4,storage+len(records)*20);w(header+8,storage+0x1000)
  for index,record in enumerate(records):u.mem_write(storage+index*20,struct.pack('<5I',*record))
 for n,value in enumerate([STOP,7,int(row['spawn'])]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x83ee40,STOP,count=100000)
 except Exception:print('Failed whole83EE40',case,hex(u.reg_read(UC_X86_REG_EIP)));raise
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original public walker admission failed')
 output=[]
 for side in[0,1]:
  header=PRIMARY+row['path']*56+24+side*16;output.append([list(struct.unpack('<5I',u.mem_read(at,20)))for at in range(rd(header),rd(header+4),20)])
 cases.append(dict(input=row,expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),queueIdentity=si(COMMON+0x38),direction=list(struct.unpack('<3f',u.mem_read(COMMON+0x48,12))),queues=output,randomWord=rd(0x1037954),initialized=initialized,queries=queries)))
args.out.write_text(json.dumps(dict(format=1,routine='0083ee40',sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='256 whole public walker admission compositions. Real source style bounds, spawn handedness,738210 lane/RNG,73DE00/60 sorted insertion,742870 record copy and6244C0 heading execute unchanged. Sink context, nearest curve/curve data, current transaction lookup, already-proven POINT direction selector and final7421C0 actor initializer are explicit owners.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original public walker admissions')
