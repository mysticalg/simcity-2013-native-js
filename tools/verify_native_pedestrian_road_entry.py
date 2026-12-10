"""Execute original walker initial public lane and position-side consumers."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;HANDLER=H;CORE=H+0x400;VT=H+0x500;STYLE=H+0x800;HOLDER=H+0xc00;COMMON=H+0x1000;OUT=H+0x1800;S=0x10008000;STOP=0x40000000;REF=STOP+0x80;RESOLVE=STOP+0x90
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==REF:w(rd(sp+4),7);w(rd(sp+4)+4,19);ret(rd(sp+4),2)
 elif at==RESOLVE:ret(7 if row['valid']else -1,1)
 else:u.mem_write(rd(sp+8),struct.pack('<12f',*[row['curve'][point][axis]for axis in range(3)for point in range(4)]));ret(rd(sp+8),2)
for at in[REF,RESOLVE,0x60a370]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
u.mem_write(STOP+0x40,b'\xd9\x1d'+struct.pack('<I',OUT))
rng=random.Random(0x738210);laneCases=[];sideCases=[]
for case in range(192):
 row=dict(count=rng.randrange(1,5),variation=f(rng.choice([0,.125,.5,.9,1])),valid=case%9!=0,randomWord=rng.getrandbits(32)or 1);u.mem_write(H,bytes(0x10000));w(HANDLER+0x44,CORE);w(CORE,VT);w(VT+0x1d8,REF);w(VT+0x1dc,RESOLVE);w(HANDLER+0xa8,STYLE);w(STYLE+4,row['count']);fw(STYLE+12,row['variation']);w(0x1037954,row['randomWord'])
 for n,value in enumerate([STOP+0x40,7,0,0]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x738210,STOP+0x46,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP+0x46:raise ValueError('Original public lane consumer failed at '+hex(u.reg_read(UC_X86_REG_EIP))+' case '+str(case))
 laneCases.append(dict(input=row,expected=dict(value=struct.unpack('<f',u.mem_read(OUT,4))[0],randomWord=rd(0x1037954))))
 row=dict(leftHandTraffic=bool(case&1),position=[f(rng.uniform(-100,100))for _ in range(3)],curve=[[f(rng.uniform(-100,100))for _ in range(3)]for _ in range(4)],parameter=f(rng.choice([0,.125,.25,.5,.75,1])));u.mem_write(H,bytes(0x10000));w(HANDLER+0xc,HOLDER);w(HOLDER+0x14,COMMON-7*92);w(HANDLER+0xa4,H+0x2000);w(HANDLER+0x1cc,int(row['leftHandTraffic']));u.mem_write(COMMON+0x3c,struct.pack('<3f',*row['position']))
 for n,value in enumerate([STOP,7,0,struct.unpack('<I',struct.pack('<f',row['parameter']))[0]]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x83bbd0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original public side consumer failed')
 sideCases.append(dict(input=row,expected=u.reg_read(UC_X86_REG_EAX)))
args.out.write_text(json.dumps(dict(format=1,routines=['00738210','0083bbd0','00928fe0','00929010','00624b10'],sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='192 whole native initial public-lane cases plus192 whole direction-by-position cases. Real road RNG streams, x87 lane expression, native cubic sampling/normalization and actual handedness execute unchanged. Only current transaction lookup and graph-curve retrieval are explicit owners.',laneCases=laneCases,sideCases=sideCases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(laneCases)+len(sideCases),'whole original public entry consumers')
