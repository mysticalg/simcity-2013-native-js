"""Execute complete7227d0 including all source switch chunks and real bit-mask reads."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-route-preferred-lane.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;ACTOR=P+0x1000;RES=P+0x2000;PROFILES=P+0x3000;BOUNDS=P+0x5000;STYLES=P+0x10000;LIB=P+0x20000;S=0x10008000;STOP=0x40000000
row={};calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);path=rd(sp+4);side=rd(sp+8);calls.append(['flag',path,side]);uc.reg_write(UC_X86_REG_EAX,int(row['laneFlags'][path][side]));uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,hook,begin=0x6c7c00,end=0x6c7c00)
rng=random.Random(0x7227d0);cases=[];style_ids=[0,31,32,63,127,128,255,256]
for i in range(1280):
 r=dict(rows=[[rng.randrange(16),rng.randrange(10),rng.choice([0,0,1,2,3,4,8,128,255])]for _ in range(12)],lane=rng.randrange(4),field1d3=rng.randrange(256),controlByte=rng.randrange(256),reservations=[],profiles=[rng.choice(style_ids)for _ in range(8)],laneCounts={str(style):rng.randrange(6)for style in style_ids},flags=[rng.choice([0,8])for _ in range(8)],excluded=[rng.getrandbits(32)if j==i%8 else 0 for j in range(8)],preferredExcluded=[rng.getrandbits(32)if j==(i//8)%8 else 0 for j in range(8)],laneFlags=[[bool(rng.randrange(2)),bool(rng.randrange(2))]for _ in range(8)])
 if i%7==0:r['rows'][0][0]=-1
 if i%5==0:r['rows'][rng.randrange(1,12)][0]=-1
 if i%3!=0:r['reservations']=[dict(encodedPath=r['rows'][0][0]if i%3==1 else rng.randrange(16))]
 row=r;calls=[];u.mem_write(P,bytes(0x40000));w(H+0x110,PROFILES);w(H+0x21c,BOUNDS);w(H+0xa8,STYLES);w(H+0xdc,LIB);u.mem_write(ACTOR+0x1d2,bytes([r['lane'],r['field1d3'],r['controlByte']]));w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+12*len(r['reservations']))
 for j,value in enumerate(r['rows']):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',*value))
 for j,value in enumerate(r['reservations']):w(RES+j*12+4,value['encodedPath'])
 for j,style in enumerate(r['profiles']):w(PROFILES+j*56+20,style);w(STYLES+style*32+4,r['laneCounts'][str(style)]);w(BOUNDS+j*76+72,r['flags'][j])
 for j in range(8):w(H+0x25c+j*4,r['excluded'][j]);w(H+0x27c+j*4,r['preferredExcluded'][j])
 w(S,STOP);w(S+4,ACTOR);u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x7227d0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original desired-lane owner did not finish',r,calls))
 cases.append(dict(input=r,expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),field1d3=u.mem_read(ACTOR+0x1d3,1)[0],calls=[*calls])))
result=dict(format=1,routine='007227d0',sourceCodeSha256=CODE,sourceReadOnlySha256=DATA,scope='Whole original desired-lane transition/reservation logic including all switch chunks, actual6069ed0 mask reads, signed bytes and byte stores. Only existing6c7c00 manager path/side flag is an explicit controlled interface. Native process ordinal identity is not inferred.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(cases),'whole original desired-lane transitions')
