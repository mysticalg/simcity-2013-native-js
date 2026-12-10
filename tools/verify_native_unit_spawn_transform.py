"""Execute unchanged native Unit-spawn transform branch and full transform copy."""
import argparse,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_EDI,UC_X86_REG_ESI,UC_X86_REG_EBP,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=sha:raise ValueError('Unsupported native spawn code')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);P=0x30000000;CORE=P;VT=P+0x1000;ENTRY=P+0x2000;UNIT=P+0x3000;RULE=P+0x4000;CELL=P+0x5000;S=0x10008000;GETCELL=0x40000010;created=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def transform(at):
 values=struct.unpack('<HH13f',u.mem_read(at,56));return dict(flags=values[0],revision=values[1],position=list(values[2:5]),scale=values[5],basis=list(values[6:15]))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);value=0;pop=0
 if at==GETCELL:value=CELL
 else:
  assert at==0x5eaca0 and[rd(sp+4),rd(sp+12)]==[9,0];created.append(transform(rd(sp+8)));pop=3
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETCELL,0x5eaca0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x61f1b1);cases=[];repo=Path(__file__).resolve().parents[1];population=json.loads((repo/'assets/rules/regional-population.json').read_text());maps=json.loads((repo/'assets/rules/residential-maps.json').read_text());actual=[(site['key'],marker,unit,offset)for site in population['sites']for marker in site['markers']for unit,offset in[('a9c0518d',[-1.,0.,0.]),('0bae5713',[1.,0.,0.])]]
for i in range(240+len(actual)):
 u.mem_write(P,bytes(0x10000));theta=rng.uniform(-math.pi,math.pi);basis=[f(math.cos(theta)),f(math.sin(theta)),0.,f(-math.sin(theta)),f(math.cos(theta)),0.,0.,0.,1.];source=dict(flags=[0,2,6,14,0x8000][i%5],revision=[0,7,65535][i%3],position=[f(rng.uniform(-5000,5000))for _ in range(3)],scale=f(rng.choice([.5,1,2])),basis=basis);offset=[float(-1 if i&1 else 1),0.,0.]if i<40 else[f(rng.uniform(-2,2))for _ in range(3)];cell=[-1024.,-1024.,-1024.,-1008.,-1008.,1024.];target_size=f(rng.choice([3,5,20]));metadata={}
 if i>=240:
  site,marker,unit,offset=actual[i-240];source=marker['runtimeTransform'];target_size=population['assets']['unit-'+unit]['spawnSize'];low=maps['playArea'][:3];high=maps['playArea'][3:];cell=[*low,low[0]+(high[0]-low[0])/maps['bounds'][0],low[1]+(high[1]-low[1])/maps['bounds'][1],high[2]];metadata=dict(site=site,sourceUid=marker['uid'],spawnUnit=unit)
 u.mem_write(UNIT+0x24,struct.pack('<HH13f',source['flags'],source['revision'],*source['position'],source['scale'],*source['basis']));u.mem_write(RULE+0x6c,struct.pack('<3f',*offset));u.mem_write(ENTRY+0x2b8,struct.pack('<f',target_size));u.mem_write(CELL,struct.pack('<6f',*cell));w(CORE,VT);w(VT+0xb0,GETCELL);created=[]
 for reg,value in[(UC_X86_REG_EAX,ENTRY),(UC_X86_REG_EBX,UNIT),(UC_X86_REG_EBP,RULE),(UC_X86_REG_ESI,CORE),(UC_X86_REG_EDI,9),(UC_X86_REG_ESP,S),(UC_X86_REG_MXCSR,0x1f80)]:u.reg_write(reg,value)
 u.emu_start(0x61f1b1,0x61f2f9,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=0x61f2f9 or len(created)!=1:raise ValueError('Original spawn branch did not finish')
 cases.append(dict(**metadata,source=source,offset=offset,targetSize=target_size,playCell=cell,expected=created[0]))
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(dict(format=1,sourceCodeSha256=sha,routines=['0061f1b1..0061f2f9','004b9550'],scope='Complete unchanged bit20 spawn transform branch and actual source-transform copy. Core first-PlayCell interface and actual target Unit creation are explicit owners. Original SSE ordering, position/scale/basis copy, flags and16bit revision wrap execute. Eligibility, success counters/continuations, target lookup, allocation and initialization are separate.',cases=cases),separators=(',',':'))+'\n');print('Captured',len(cases),'native Unit spawn transforms')
