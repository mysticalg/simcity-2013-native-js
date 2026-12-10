"""Execute whole graphics core-start observer689b00 with actual selected entries."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-transaction-scene-start.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';DATA='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=CODE or hashlib.sha256(data).hexdigest()!=DATA:raise ValueError('Unsupported original graphics owner')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;SCENE=P;ROWS=P+0x1000;ENTRY=P+0x2000;TABLE=P+0x3000;S=0x10008000;STOP=0x40000000;calls=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:si(sp+4+i*4)
 calls.append([{'0067f170':'appearance','00682120':'event','00683360':'subobjects'}[f'{at:08x}'],arg(0),arg(1)])
 uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x67f170,0x682120,0x683360]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
rng=random.Random(0x689b00);cases=[]
for n in range(256):
 seed=[0,1,0x7fffffff,0x80000000,0xffffffff][n]if n<5 else rng.getrandbits(32);entry=n%6-1;appearances=[-1,4,7,0,19];prior=[rng.getrandbits(32)for _ in range(10)];identity=n%16;u.mem_write(P,bytes(0x10000));w(SCENE+0x164,ROWS);w(SCENE+0x168,ROWS+16*40);w(SCENE+0x154,TABLE);w(ENTRY,entry);w(0x1037954,seed);u.mem_write(ROWS+identity*40,struct.pack('<10I',*prior))
 for i,value in enumerate(appearances):w(TABLE+i*12+4,value)
 w(S,STOP);w(S+4,ENTRY);w(S+8,identity);w(0,0);calls=[];u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,SCENE);u.emu_start(0x689b00,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original scene observer did not return')
 cases.append(dict(seed=seed,id=identity,entryIndex=entry,appearances=appearances,prior=prior,expected=dict(words=list(struct.unpack('<10I',u.mem_read(ROWS+identity*40,40))),randomWord=rd(0x1037954),calls=calls)))
result=dict(format=1,routine='00689b00',coreCaller='005d4dd0 observer virtual+88',sourceCodeSha256=CODE,sourceReadOnlySha256=DATA,scope='Whole original observer over allocated scene rows. Actual LCG, MAX and zero stores, untouched trailing words, selected-entry read and interface order execute unchanged. Appearance binding/effect event/subobject owners are explicit callbacks; no bin-precedence or entry table is inferred.',cases=cases);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n');print('Captured',len(cases),'whole native transaction-scene starts')
