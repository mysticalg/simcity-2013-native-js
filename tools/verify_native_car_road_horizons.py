"""Execute whole original720a60 and72fbc0; native lane arithmetic runs unchanged."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-road-horizons.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported original code/read-only data')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;ACTOR=P+0x1000;LIB=P+0x2000;SAMPLES=P+0x3000;BOUNDS=P+0x5000;PROFILES=P+0x6000;STYLES=P+0x7000;GRAPH=P+0x8000;PATHS=P+0x9000;META=P+0xa000;REC=P+0xb000;FLOAT=P+0xc000;SECONDARY=P+0xd000;S=0x10008000;STOP=0x40000000;FP=STOP+0x100
u.mem_write(FP,b'\xd9\x05'+struct.pack('<I',FLOAT)+b'\xc2\x10\x00')
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0];MAX=f(3.4028234663852886e38);row={};calls=[];mode=''
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0
 if at==0x728e30:assert arg(0)==REC+16;calls.append(['actor',si(arg(0))]);value=ACTOR;pop=1
 elif at==0x71e1e0:
  if mode=='lane':return
  assert arg(0)==ACTOR and arg(1)==7;index=arg(2);calls.append(['cache',index]);value=row['cache'][index]if index<len(row['cache'])else -1;pop=3
 elif at==0x6cb190:path=arg(0);calls.append(['special',path]);value=int(path in row['special']);pop=1
 elif at==0x72bd10:assert arg(0)==REC and arg(1)==ACTOR;calls.append(['clear',arg(2),arg(3)]);value=int(row['clear']);pop=4
 elif at==0x71e2a0:
  calls.append(['speed',arg(0),arg(1),arg(2),arg(3)]);fw(FLOAT,row['speed']);uc.reg_write(UC_X86_REG_EIP,FP);return
 elif at==0x6c74a0:calls.append(['stop',arg(0),arg(1)]);value=int(row['stop']);pop=2
 elif at==0x6c72e0:calls.append(['kind',arg(0),arg(1)]);value=row['kind'];pop=2
 elif at==0x72f9c0:assert arg(0)==REC and arg(1)==ACTOR;calls.append(['yield',arg(2),arg(3),arg(4)]);value=int(row['yield']);pop=5
 elif at==0x465b80:
  offset=uc.reg_read(UC_X86_REG_ECX)-SECONDARY;assert offset>=32 and offset%16==0;calls.append(['append',offset//64,(offset%64-32)//16,si(arg(0))]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x728e30,0x71e1e0,0x6cb190,0x72bd10,0x71e2a0,0x6c74a0,0x6c72e0,0x72f9c0,0x465b80]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(r):
 global row,calls
 row=r;calls=[];u.mem_write(P,bytes(0x40000));w(H+0x30,0x54abdf8c);w(H+0xa4,GRAPH);w(H+0xdc,LIB);w(H+0x110,PROFILES);w(H+0xa8,STYLES);w(H+0x21c,BOUNDS);w(H+0x22c,SECONDARY);fw(H+0x2a4,r.get('distance2a4',3));w(LIB+0xa0,SAMPLES);w(LIB+0x158,4);w(GRAPH+0x7c,PATHS);w(GRAPH+0xd0,META)
 for i in range(8):w(H+0x25c+i*4,0)
 for i,entry in enumerate(r['rows']):u.mem_write(ACTOR+0x9c+i*4,struct.pack('<hBB',*entry))
 u.mem_write(ACTOR+0x1d0,bytes([r['lane']]*3))
 for path in range(4):
  w(PROFILES+path*56+20,path);w(STYLES+path*32+4,r['laneCounts'][path]);u.mem_write(BOUNDS+path*76,struct.pack('<8f',*r['bounds'][path]['minimum'],*r['bounds'][path]['maximum']));w(BOUNDS+path*76+72,r['pathFlags'][path]);w(PATHS+path*28,path);w(PATHS+path*28+4,path+1);w(PATHS+path*28+24,path);w(META+path*24,path)
  u.mem_write(SAMPLES+path*80,struct.pack('<10f',*r['samples'][path]))
 if 'flags'in r:
  w(ACTOR+0x40,r['flags']);fw(ACTOR+0x16c,r['front']);fw(ACTOR+0x164,r['horizon']);fw(ACTOR+0x174,r['stopDistance']);fw(ACTOR+0x15c,r['currentSpeed']);fw(ACTOR+0x178,r['curveParameter']);fw(ACTOR+0x17c,r['entryParameter']);u.mem_write(ACTOR+0x134,struct.pack('<10f',*r['curveSamples']));fw(REC,r['parameter']);w(REC+16,7)
def run(at,args):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(at,STOP,count=500000)
 except Exception as e:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),at,row,calls))from e
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original routine did not terminate',at,row,calls))
rng=random.Random(0x72fbc0);lanes=[];horizons=[];occupancy=[]
for i in range(640):
 r=dict(rows=[[rng.randrange(8),3,rng.randrange(4)]for _ in range(12)],lane=rng.randrange(4),laneCounts=[rng.randrange(1,5)for _ in range(4)],pathFlags=[rng.choice([0,8])for _ in range(4)],bounds=[dict(minimum=[0]*4,maximum=[1]*4)for _ in range(4)],samples=[[f((j+1)*5)for j in range(10)]for _ in range(4)],index=i%16)
 mode='lane';setup(r);run(0x720a60,[ACTOR,7,r['index']]);lanes.append(dict(input=r,expected=si(S-4)if False else u.reg_read(UC_X86_REG_EAX)))
for i in range(512):
 r=dict(rows=[[(j%4)*2|(i&1),3,rng.randrange(4)]for j in range(12)],lane=rng.randrange(4),laneCounts=[rng.randrange(1,5)for _ in range(4)],pathFlags=[rng.choice([0,8])for _ in range(4)],bounds=[dict(minimum=[rng.choice([0,.1])]*4,maximum=[rng.choice([.9,1])]*4)for _ in range(4)],samples=[[f((j+1)*rng.choice([2,5,10]))for j in range(10)]for _ in range(4)])
 # Strictly increasing source lane tables, independent lengths.
 r['samples']=[[f((j+1)*length/10)for j in range(10)]for length in[rng.choice([10,40,100,300])for _ in range(4)]]
 r.update(flags=rng.choice([0,1,16,0x20000,0x400,0x200,0x210]),front=f(rng.choice([1,2,4])),horizon=f(rng.choice([3,10,50,120])),stopDistance=f(rng.choice([0,3,15])),currentSpeed=f(rng.choice([0,1,7,12])),curveParameter=f(rng.choice([0,.25,.9,1])),entryParameter=f(rng.choice([0,.2,.8,1])),curveSamples=[f((j+1)*3)for j in range(10)],parameter=f(rng.choice([0,.1,.5,.9,1])),distance2a4=f(rng.choice([0,3,10])),path=0,direction=i&1,special=[rng.randrange(4)]if i%8==0 else[],clear=bool(i%3),stop=bool(i%5==0),kind=rng.choice([0,4,5]),**{'yield':bool(i%4),'speed':f(rng.choice([0,2,5,12]))},cache=[(j%4)*2|(i&1)for j in range(12)]+[-1])
 if i%3==0:r['cache'][1]=-1
 mode='horizon';setup(r);run(0x72fbc0,[REC,r['path'],r['direction']]);horizons.append(dict(input=r,expected=dict(flags=rd(ACTOR+0x40),field188=rf(ACTOR+0x188),field18c=rf(ACTOR+0x18c),field190=rf(ACTOR+0x190),calls=[*calls])))
 o=json.loads(json.dumps(r));o['currentSpeed']=f(rng.choice([0,1,40,80,200,250]));o['curveParameter']=f(-.1)if i%7==0 else o['curveParameter']
 if i%5==0:o['curveParameter']=rng.choice([f(.8),f(f(.8)+2**-24)])
 if o['flags']&0x400 and o['cache'][1]<0:o['cache'][1]=2
 mode='occupancy';setup(o);run(0x72b690,[REC,o['path'],o['direction']]);occupancy.append(dict(input=o,expected=dict(calls=[*calls])))
constants={key:dict(address=f'{address:08x}',value=struct.unpack_from('<f',data,address-0xcee000)[0])for key,address in [('occupancyEarlyCurveParameter',0xcf8bb8),('occupancyMinimumHorizon',0xd05538),('occupancyMaximumHorizon',0xd22dd0)]}
result=dict(format=1,routines=['00720a60','0072fbc0','0072b690'],sourceCodeSha256=CODE,sourceReadOnlySha256=DATA,constants=constants,scope='Whole original future-lane and preplanning horizon/occupancy routines. Native distance/parameter wrappers and original future-lane body execute unchanged. Actor/route-cache queries, special-path and junction services are explicit source interfaces; these cases do not create city roads or workers.',laneCases=lanes,horizonCases=horizons,occupancyCases=occupancy)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(lanes),'native future-lane cases,',len(horizons),'whole horizons and',len(occupancy),'whole occupancy prepasses')
