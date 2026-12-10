"""Compare actual installed signal initialization and whole original timer updates."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-node-signals.json')])
exec(Path(__file__).with_name('verify_native_road_node_classification.py').read_text().split('cases=[];rng=random.Random(0x6ca0d0)')[0])
values=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/node-signal-runtime.json').read_text())['values'];w(0xdfeb3c,struct.unpack('<I',struct.pack('<f',values['nodeSignalDefaultDuration']))[0]);w(0xdfeb40,struct.unpack('<I',struct.pack('<f',values['nodeSignalDefaultSecondaryDuration']))[0]);w(0xfe40b0,struct.unpack('<I',struct.pack('<f',values['nodeSignalInitialElapsed']))[0]);w(0xdfedf4,struct.unpack('<I',struct.pack('<f',values['nodeSignalOccupiedMultiplier']))[0])
def signed(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def phases():
 return[dict(paths=[signed(STATE+0x94+j*32),signed(STATE+0x98+j*32)],duration=rf(STATE+0x9c+j*32),secondaryDuration=rf(STATE+0xa0+j*32),elapsed=rf(STATE+0xa4+j*32),phase=rd(STATE+0xa8+j*32),flags=list(u.mem_read(STATE+0xac+j*32,5)))for j in range(2)]
catalogue=json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-node-classification.json').read_text());initial=[]
for case in catalogue['cases']:
 source={key:value for key,value in case.items()if key!='expected'};result=run_classification(source);state=phases();n=len(source['identities'])
 if n==2:state=[dict(paths=[-1,-1])for j in range(2)]
 elif n==3 and not all(kind==5 for kind in result['connectionKinds']):
  for phase in state:phase['secondaryDuration']=None
 initial.append(dict(input=source,classification=result,expected=state))
SERVICE=CONFIG+0x10000;SERVICEVT=SERVICE+0x100;FRAMEWORD=STOP+0x1b0;current_frame=None
def clock_interface(uc,at,size,data):
 if at==0x405cb0:ret(0,0 if current_frame is None else SERVICE)
 elif at==FRAMEWORD:ret(0,current_frame)
 else:raise ValueError(hex(at))
for at in[0x405cb0,FRAMEWORD]:u.hook_add(UC_HOOK_CODE,clock_interface,begin=at,end=at)
rng=random.Random(0x6c65b0);updates=[]
for i in range(768):
 current_frame=[None,-1,0,1][i%4];state=[dict(paths=[-1 if i%17==j else j+1,-1],duration=f(rng.choice([.5,1.5,2.25,5.75])),secondaryDuration=f(rng.choice([.25,.5])),elapsed=f(rng.choice([-1,0,.01,.25,.5,1,3])),phase=rng.choice([0,1,2,3,4]),flags=[rng.randrange(2)for k in range(5)])for j in range(2)];manager=dict(lastFrameWord=rng.choice([-1,0,1]),stableElapsed=f(rng.choice([0,.5,1.9,2,2.1])),allowSwitch=bool(i&1));delta=f(rng.choice([0,1/60,.1,.5,2]));w(MANAGER+0x14,STATE);w(MANAGER+0x18,STATE+212);w(SERVICE,SERVICEVT);w(SERVICEVT+0x98,FRAMEWORD)
 w(MANAGER+0x154,manager['lastFrameWord']);floats(MANAGER+0x150,[manager['stableElapsed']]);u.mem_write(MANAGER+0x15d,bytes([manager['allowSwitch']]))
 for j,phase in enumerate(state):
  base=STATE+j*32;w(base+0x94,phase['paths'][0]);w(base+0x98,phase['paths'][1]);floats(base+0x9c,[phase['duration'],phase['secondaryDuration'],phase['elapsed']]);w(base+0xa8,phase['phase']);u.mem_write(base+0xac,bytes(phase['flags']))
 w(STACK,STOP);floats(STACK+4,[delta]);u.reg_write(UC_X86_REG_ECX,MANAGER);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x6c65b0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original signal update did not finish')
 updates.append(dict(input=dict(phases=state,manager=manager,frameWord=current_frame,delta=delta),expected=dict(phases=phases(),manager=dict(lastFrameWord=signed(MANAGER+0x154),stableElapsed=rf(MANAGER+0x150),allowSwitch=bool(u.mem_read(MANAGER+0x15d,1)[0])))))
MAPNODE=CONFIG+0x18000;present=True
def request_map(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);out=rd(sp+4);w(out,MAPNODE if present else MANAGER+0x28);ret(8,out)
u.hook_add(UC_HOOK_CODE,request_map,begin=0x9072c0,end=0x9072c0)
requests=[]
for i in range(128):
 present=i%7!=0;w(MANAGER+0x14,STATE);w(MAPNODE+0x14,0);state=[dict(paths=[rng.choice([0,1,2]),rng.choice([0,1,2])],flags=[rng.randrange(2)for k in range(5)])for j in range(2)];path=i%3
 for j,phase in enumerate(state):
  w(STATE+0x94+j*32,phase['paths'][0]);w(STATE+0x98+j*32,phase['paths'][1]);u.mem_write(STATE+0xac+j*32,bytes(phase['flags']))
 w(STACK,STOP);w(STACK+4,0);w(STACK+8,path);u.reg_write(UC_X86_REG_ECX,MANAGER);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x6c6f50,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original signal request did not finish')
 requests.append(dict(input=dict(phases=state,path=path,present=present),expected=[list(u.mem_read(STATE+0xac+j*32,5))for j in range(2)]))
args.out.write_text(json.dumps(dict(format=1,routines=['006ca0d0','006c65b0','006c6f50'],sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='Whole installed three/four-arm initialization followed by complete source timer-state updates and request-byte dispatch. Typed configuration readers execute unchanged; source registration/graphics publication, node hash lookup and host frame-word service are explicit interfaces. Four named mutable defaults come from verified original process capture. Secondary fields not written in nonsignal three-arm branches remain explicitly unknown.',initializations=initial,updates=updates,requests=requests),separators=(',',':'))+'\n',encoding='utf-8');print('Captured',len(initial),'installed signal initializations,',len(updates),'complete updates and',len(requests),'complete requests')
