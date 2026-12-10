"""Execute whole005CB1A0/005D0E90 with actual period getters and jitter RNG."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-rule-trigger.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=rsha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;CORE=P;CVT=P+0x2000;CLOCK=P+0x2800;INFO=P+0x3000;RULE=P+0x3400;F=P+0x4000;PH=P+0x4400;FR=P+0x4800;C=P+0x4c00;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def raw(n):return struct.unpack('<i',struct.pack('<f',n))[0]
def fs(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
rng=random.Random(0x5cb1a0);cases=[]
for i in range(256):
 schedule=dict(triggerTime=f([0,.25,1/3,.99][i%4]),triggerVariance=f([0,1/12,.3][i%3]),triggerCount=[0,1,3][i%3]);rule=dict(raw=[0x427e0347,i%2]);created=[0,1,255,65535,0xffffffff][i%5];tick=[0,1,50,1450,0x7fffffff][i%5];unit=[-1,0,3,99][i%4];seed=[1,0x12345678,0xffffffff][i%3];periods=dict(factors=[.25,f([1/1440,1/60,.125][i%3])],phases=[0,f(.2916666567325592)],fractions=[0,f(rng.choice([0,.33333334,.99]))],cycles=[0,f(rng.choice([0,1,500]))]);clock=[17,-1,-1,-1,1,raw(-1 if i%3 else .25),[0,1,3][i%3]]
 for mode in['prepare','due']:
  u.mem_write(P,bytes(0x10000));w(CORE,CVT);w(CVT+0x64,0x5e4370);w(CVT+0x20c,0x5e4a00);w(CVT+0x210,0x5e4a20);w(CVT+0x214,0x5e4a30);w(CORE+0x17a0,tick);w(CORE+0x18b4,F);w(CORE+0x18c4,PH);w(CORE+0x18d4,FR);w(CORE+0x18e4,C);fs(F,periods['factors']);fs(PH,periods['phases']);fs(FR,periods['fractions']);fs(C,periods['cycles']);fs(INFO+0x30,[schedule['triggerTime']]);w(INFO+0x38,schedule['triggerCount']);fs(INFO+0x3c,[schedule['triggerVariance']]);w(RULE,rule['raw'][0]);w(RULE+4,rule['raw'][1]);u.mem_write(CLOCK,struct.pack('<7i',*clock));w(0xe7ad80,seed)
  args=[INFO,RULE,CORE,unit,created]if mode=='prepare'else[INFO,RULE,CLOCK,unit,created]
  for j,n in enumerate([STOP,*args]):w(S+j*4,n)
  u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,CLOCK if mode=='prepare'else CORE);u.emu_start(0x5cb1a0 if mode=='prepare'else 0x5d0e90,STOP,count=100000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original trigger owner did not return')
  cases.append(dict(mode=mode,clock=clock,schedule=schedule,rule=rule,core=dict(word17a0=tick,periods=periods),unit=unit,createdTick=created,seed=seed,expected=dict(clock=list(struct.unpack('<7i',u.mem_read(CLOCK,28))),randomWord=rd(0xe7ad80),due=bool(u.reg_read(UC_X86_REG_EAX)&255)if mode=='due'else None)))
result=dict(format=1,routines=['005cb1a0','005d0e90'],sourceCodeSha256=sha,readOnlySha256=rsha,scope='Whole trigger jitter/phase/count initializer and due test; actual core Float getters, native tick getter,005CB130 and00929010 execute unchanged with explicit nonzero00E7AD80 state. No guessed timer or Unit dispatch.',cases=cases);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original Unit trigger operations')
