"""Execute the complete original0071F170 and actual ten-sample lane kernels."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-following-obstruction.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
H=0x30000000;ACTOR=H+0x1000;AHEAD=H+0x2000;REC=H+0x3000;OUT=H+0x4000;LIB=H+0x5000;SAMPLES=H+0x6000;S=0x10008000;STOP=0x40000000;STORE=STOP+0x100
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT+4)+b'\xc3')
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
rng=random.Random(0x71f170);cases=[]
for i in range(512):
 lengths=[rng.choice([5,10,30,100])for j in range(3)];tables=[[f((k+1)*length/10)for k in range(10)]for length in lengths]
 actor=dict(flags=[0,4,0x400,0x404,0x20000,0x20004,0x20400,0x20404][i%8],field164=f(rng.choice([0,.3,2,10,30,200])),stopDistance174=f(rng.choice([0,2,8,30])),field16c=f(rng.choice([1,4.1,7])),field178=f(rng.choice([0,.1,.4,.9,1])),field17c=f(rng.choice([0,.3,.7,1])),rows=[[0,0,0],[2+(i>>3&1),0,0]],curveSamples=tables[2])
 source=dict(actor=actor,ahead=dict(field170=f(rng.choice([-10,-3.3,-1,0,2,7]))),aheadId=37,parameter=f(rng.choice([0,.1,.4,.7,.9,1])),roadParameter=f(rng.choice([0,.1,.4,.7,1])),path=0,direction=i>>4&1,distance2a4=f(rng.choice([0,.1,1,2.3,8])),samples=tables[:2],initialOutput=-1 if i%11 else 9)
 u.mem_write(H,bytes(0x10000));w(H+0xdc,LIB);w(LIB+0xa0,SAMPLES);w(LIB+0x158,2);fw(H+0x2a4,source['distance2a4']);w(ACTOR+0x40,actor['flags']);fw(ACTOR+0x164,actor['field164']);fw(ACTOR+0x174,actor['stopDistance174']);fw(ACTOR+0x16c,actor['field16c']);fw(ACTOR+0x178,actor['field178']);fw(ACTOR+0x17c,actor['field17c']);u.mem_write(ACTOR+0x134,struct.pack('<10f',*actor['curveSamples']));u.mem_write(ACTOR+0xa0,struct.pack('<hBB',*actor['rows'][1]));fw(AHEAD+0x170,source['ahead']['field170']);fw(REC,source['roadParameter']);w(OUT,source['initialOutput'])
 for j,table in enumerate(source['samples']):u.mem_write(SAMPLES+j*80,struct.pack('<10f',*table))
 for j,n in enumerate([STORE,REC,ACTOR,AHEAD,source['aheadId'],bits(source['parameter']),0,source['direction'],OUT,STOP]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x71f170,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original following-car query did not finish')
 cases.append(dict(input=source,expected=dict(distance=rf(OUT+4),output=si(OUT))))
result=dict(format=1,routines=['0071f170','006c6810','006c6860','006c4f50','006c5060'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete following-car body with original lane wrappers and direct curve kernels, with no callbacks intercepted. Actual actor geometry/sample fields and horizon state are controlled inputs; no live city trips or physical controller behavior are inferred.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original following-car queries')
