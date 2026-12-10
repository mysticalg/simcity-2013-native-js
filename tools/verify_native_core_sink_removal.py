"""Execute complete original Unit target removal, reset and free-vector writes."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;CORE=H;UNIT=H+0x2000;REG=H+0x4000;VT=H+0x5000;DEFINITION=H+0x6000;BINDINGS=H+0x7000;TARGETS=H+0x8000;FREE=H+0xa000;OB=H+0xb000;OVT=H+0xc000;ARR=H+0xd000;STACK=0x10008000;STOP=0x40000000;GET=0x40000080;OBS=0x40000100
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def pop(uc,value,n):
 sp=uc.reg_read(UC_X86_REG_ESP);uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+4+n*4)
def hook(uc,at,size,data):
 if at==GET:pop(uc,DEFINITION,1)
 elif at==OBS:
  sp=uc.reg_read(UC_X86_REG_ESP);key=rd(sp+8);events.append([int((uc.reg_read(UC_X86_REG_ECX)-OB)//16),key,int(u.mem_read(CORE+0x406,1)[0]),struct.unpack('<i',u.mem_read(BINDINGS+current_bindings[key]*8,4))[0]]);pop(uc,0,2)
u.hook_add(UC_HOOK_CODE,hook,begin=GET,end=OBS)
def targets(count):
 rows=[]
 for i in range(count):
  words=struct.unpack('<5i3f',u.mem_read(TARGETS+i*32,32));rows.append(dict(sinkIndex=words[0],unitIndex=words[1],ruleIndex=words[2],capacity=words[3],limit10=words[4],position=list(words[5:])))
 return rows
def run(row):
 global events,current_bindings
 events=[];current_bindings={key:i for i,key in enumerate(row['bindings'])if key>=0};u.mem_write(H,bytes(0x10000));w(CORE+0x554,UNIT);w(CORE+0x10,REG);w(REG,VT);w(VT+0x74,GET);w(UNIT,0);w(UNIT+0x36c,BINDINGS);w(UNIT+0x370,BINDINGS+len(row['bindings'])*8);w(CORE+0x2dc,TARGETS);u.mem_write(CORE+0x406,bytes([row['busy']]));w(CORE+0x244,ARR);w(CORE+0x248,ARR+row['observers']*4)
 for i in range(row['observers']):w(ARR+i*4,OB+i*16);w(OB+i*16,OVT);w(OVT+0xa0,OBS)
 for i,key in enumerate(row['bindings']):w(BINDINGS+i*8,key);w(BINDINGS+i*8+4,-1)
 for i,target in enumerate(row['targets']):u.mem_write(TARGETS+i*32,struct.pack('<5i3f',target['sinkIndex'],target['unitIndex'],target['ruleIndex'],target['capacity'],target['limit10'],*target['position']))
 w(CORE+0x2c8,FREE);w(CORE+0x2cc,FREE+len(row['free'])*4);w(CORE+0x2d0,FREE+128*4)
 for i,key in enumerate(row['free']):w(FREE+i*4,key)
 u.mem_write(0xfe0550,struct.pack('<3f',*row['constructorPosition']));w(STACK,STOP);w(STACK+4,0);u.reg_write(UC_X86_REG_ECX,CORE);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x5d50c0,STOP,count=50000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original core target removal failed to return')
 return dict(bindings=[rd(BINDINGS+i*8)if rd(BINDINGS+i*8)<0x80000000 else rd(BINDINGS+i*8)-0x100000000 for i in range(len(row['bindings']))],targets=targets(len(row['targets'])),free=[rd(FREE+i*4)for i in range((rd(CORE+0x2cc)-FREE)//4)],events=events,busy=int(u.mem_read(CORE+0x406,1)[0]))
rng=random.Random(0x5d50c0);cases=[]
for i in range(96):
 count=i%7;bindings=[j if rng.randrange(3)else -1 for j in range(count)];rows=[dict(sinkIndex=j%3,unitIndex=0,ruleIndex=j,capacity=rng.randrange(0,15),limit10=rng.randrange(0,20),position=[struct.unpack('<f',struct.pack('<f',rng.uniform(-30,30)))[0]for k in range(3)])for j in range(count)];row=dict(bindings=bindings,targets=rows,free=[],constructorPosition=[17,-23,5],observers=i%4,busy=i%3);row['expected']=run(row);cases.append(row)
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(dict(format=1,routines=['005d50c0','00623990','00623480'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Whole target removal/reset/free-vector control, observer guard and callbacks; actual registry/observer interfaces supplied, sink-specific handlers empty here. Source constructor and free-vector instructions unhooked, preallocated storage only.',cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original core target removals')
