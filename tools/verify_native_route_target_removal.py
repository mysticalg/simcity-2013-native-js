"""Execute complete original directional route-target decrement and erase."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;CTX=H;VT=H+0x400;ROW=H+0x800;RECORDS=H+0x1000;STACK=0x10008000;STOP=0x40000000;REFRESH=0x40000080
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);calls.append(['refresh',rd(sp+4)]);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+8)
u.hook_add(UC_HOOK_CODE,hook,begin=REFRESH,end=REFRESH)
rng=random.Random(0x89f9b0);cases=[]
for i in range(192):
 records=[dict(parameter=n*.125,key=rng.randrange(5))for n in range(i%8)];row=dict(count=rng.choice([0,1,5,0x7fffffff,-0x80000000]),totalCount=rng.choice([0,15,0x7fffffff,-0x80000000]),field34=rng.getrandbits(32),records=records,key=rng.randrange(6),delta=rng.choice([-20,-1,0,1,5,20,0x7fffffff,-0x80000000]),direction=i%2);calls=[];u.mem_write(H,bytes(0x3000));w(CTX,VT);w(VT+0x14,REFRESH);w(CTX+0xac+row['direction']*16,ROW);w(CTX+0x30,row['totalCount']);w(CTX+0x34,row['field34']);w(ROW,row['count']);w(ROW+4,RECORDS);w(ROW+8,RECORDS+len(records)*8)
 for n,r in enumerate(records):u.mem_write(RECORDS+n*8,struct.pack('<fI',r['parameter'],r['key']))
 for n,v in enumerate([STOP,0,row['direction'],row['key'],row['delta']]):w(STACK+n*4,v)
 u.reg_write(UC_X86_REG_ECX,CTX);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x89f9b0,STOP,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original route target removal did not finish')
 output=[]
 for n in range((rd(ROW+8)-RECORDS)//8):p,key=struct.unpack('<fI',u.mem_read(RECORDS+n*8,8));output.append(dict(parameter=p,key=key))
 row['expected']=dict(count=si(ROW),totalCount=si(CTX+0x30),field34=rd(CTX+0x34),records=output,calls=calls);cases.append(row)
args.out.write_text(json.dumps(dict(format=1,routine='0089f9b0',sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Whole signed decrement/clamp, first matching key erase, counter wrap and refresh order. The actual context refresh interface is supplied, no arithmetic/list hooks.',cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original route target removals')
