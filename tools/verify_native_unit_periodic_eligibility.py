"""Execute whole005DEA60 around one real registration and its clock/windows/chance."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-periodic-eligibility.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=rsha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;CORE=P;CVT=P+0x2000;REG=P+0x2400;RVT=P+0x2800;UNIT=P+0x3000;CLOCK=P+0x4000;INDICES=P+0x4400;CACHE=P+0x4800;RULE=P+0x5000;LIB=P+0x5400;INFO=P+0x5800;F=P+0x6000;PH=P+0x6400;FR=P+0x6800;C=P+0x6c00;QUEUE=P+0x7000;STAMPS=P+0x8000;S=0x10008000;STOP=0x40000000;GETRULE=STOP+0x10;GETLIB=STOP+0x20
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def raw(n):return struct.unpack('<i',struct.pack('<f',n))[0]
def fs(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);pop=0;value=0
 if at==GETRULE:assert rd(sp+4)==11;value=RULE;pop=1
 elif at==GETLIB:assert rd(sp+4)==11;value=LIB;pop=1
 elif at not in[0x5ddcd0,0x605d30,0x5fc570]:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETRULE,GETLIB,0x5ddcd0,0x605d30,0x5fc570]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i in range(320):
 priority=[-1,0,1,127][i%4];chance=f([1,.25,0,1.1][(i//4)%4]);flags=[0,1,8,16,24][(i//16)%5];stateByte=(i//7)%2;tick=[0,1,50,1450][i%4];created=[0,1,25][i%3];cache=[0,-1,-7,-100,0x80000000][i%5];cache=cache if cache<0x80000000 else cache-0x100000000
 windowMode=(i//2)%5;windows=[dict(period=0,start=0.,end=0.)for _ in range(3)];indices=[-1,-1,-1]
 if windowMode in[1,2]:windows[0]=dict(period=1,start=.25 if windowMode==1 else .8,end=f(2/3)if windowMode==1 else .1);indices[0]=0
 if windowMode==3:windows[1]=dict(period=1,start=1.,end=0.);indices[1]=0
 if windowMode==4:windows=[dict(period=1,start=0.,end=f(.8)),dict(period=1,start=.25,end=.75),dict(period=1,start=.3,end=.4)];indices=[0,0,0]
 windows=[dict(period=row['period'],start=f(row['start']),end=f(row['end']))for row in windows];schedule=dict(priority=priority,rate=[1,16,60][i%3],counterOffset=0,windows=windows,triggerTime=f(1/3),triggerPeriod=1,triggerCount=i%3,triggerVariance=f(1/12),chance=chance);triggerIndex=-1 if i%2 else 0;clock=[[0,1,2,16,-2147483648][i%5],*indices,triggerIndex,raw(-1 if i%3 else .25),i%3];periods=dict(factors=[f(1/1440)],phases=[f(.2916666567325592)],fractions=[f([0,.05,.25,.3,.9][i%5])],cycles=[f(i%3)]);seed=[1,0x12345678,0xffffffff][i%3];rule=dict(raw=[0x427e0347,flags])
 u.mem_write(P,bytes(0x20000));w(CORE,CVT);w(CORE+0x10,REG);w(REG,RVT);w(RVT+0xd0,GETRULE);w(RVT+0x40,GETLIB);w(LIB,INFO);w(RULE,rule['raw'][0]);w(RULE+4,flags);w(RULE+8,0);w(CORE+0x554,UNIT);w(CORE+0x558,UNIT+0x380);w(UNIT+0xc,0xa39164d9);u.mem_write(UNIT+0x64,bytes([1,0,0,stateByte]));w(UNIT+0x368,created);w(UNIT+0x1bc,CLOCK);w(UNIT+0x1c0,CLOCK+28);w(UNIT+0x1cc,INDICES);w(INDICES,11);w(UNIT+0x1dc,CACHE);w(CACHE,cache);u.mem_write(CLOCK,struct.pack('<7i',*clock));w(CORE+0x574,STAMPS);w(STAMPS,19)
 w(INFO,priority);w(INFO+4,schedule['rate']);w(INFO+8,0)
 for j,row in enumerate(windows):w(INFO+12+j*4,row['period']);fs(INFO+24+j*8,[row['start'],row['end']])
 fs(INFO+0x30,[schedule['triggerTime']]);w(INFO+0x34,1);w(INFO+0x38,schedule['triggerCount']);fs(INFO+0x3c,[schedule['triggerVariance'],chance]);w(CORE+0x17a0,tick);w(CORE+0x18b4,F);w(CORE+0x18c4,PH);w(CORE+0x18d4,FR);w(CORE+0x18e4,C);fs(F,periods['factors']);fs(PH,periods['phases']);fs(FR,periods['fractions']);fs(C,periods['cycles']);w(CORE+0x17c8,QUEUE);w(CORE+0x17cc,QUEUE);w(CORE+0x17d0,QUEUE+4096);fs(CORE+0x17bc,[1]);w(0xe7ad80,seed)
 for off,target in[(0x64,0x5e4370),(0x20c,0x5e4a00),(0x210,0x5e4a20),(0x214,0x5e4a30)]:w(CVT+off,target)
 w(S,STOP);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,CORE)
 try:u.emu_start(0x5dea60,STOP,count=1000000)
 except Exception as e:raise RuntimeError((i,hex(u.reg_read(UC_X86_REG_EIP))))from e
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original Unit phase did not return')
 length=(rd(CORE+0x17cc)-QUEUE)//16;queue=[dict(priority=struct.unpack('<i',u.mem_read(QUEUE+j*16,4))[0],unit=rd(QUEUE+j*16+4),instance=rd(QUEUE+j*16+8),stamp=rd(QUEUE+j*16+12))for j in range(length)]
 cases.append(dict(clock=clock,schedule=schedule,rule=rule,core=dict(word17a0=tick,chanceWord=(tick*0x278dde6d)&0xffffffff,periods=periods),unitIndex=0,createdTick=created,stateByte67=stateByte,cacheWord=cache,seed=seed,expected=dict(clock=list(struct.unpack('<7i',u.mem_read(CLOCK,28))),chanceWord=rd(CORE+0x17ac),randomWord=rd(0xe7ad80),queue=queue)))
result=dict(format=1,routine='005dea60',codeSha256=sha,readOnlySha256=rsha,scope='Whole native Unit phase around one active initialized Unit/registration. Actual clock/trigger/window/chance/state gating, candidate key/stamp and sort execute unchanged. Typed rule/library getters, empty preexisting Unit-event/change queues, and profiling hooks are explicit; this does not claim those refresh/observer bodies or multi-Unit queue ordering.',cases=cases);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole native Unit periodic eligibility cases')
