"""Execute whole original visual-row initialization over allocated storage."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-scene-visual-random.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;SCENE=P;ROWS=P+0x1000;ENTRY=P+0x2000;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 if at in[0x682120,0x683360]:
  sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);calls.append(dict(address=f'{at:08x}',arguments=[rd(sp+4),rd(sp+8)]));uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,hook);rng=random.Random(0x689b00);cases=[]
for seed in [0,1,0x7fffffff,0x80000000,0xffffffff]+[rng.randrange(2**32)for _ in range(1024)]:
 u.mem_write(P,bytes(0x10000));w(SCENE+0x164,ROWS);w(SCENE+0x168,ROWS+16*40);w(ENTRY,-1);w(0x1037954,seed);w(S,STOP);w(S+4,ENTRY);w(S+8,7);w(0,0);calls=[];u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,SCENE);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x689b00,STOP,count=1000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Whole original visual initializer did not finish')
 if calls!=[dict(address='00682120',arguments=[7,0xbec869b]),dict(address='00683360',arguments=[0xffffffff,7])]:raise ValueError('Original visual initializer interface ordering differs')
 cases.append(dict(seed=seed,word=rd(ROWS+7*40),randomWord=rd(0x1037954)))
result=dict(format=1,routine='00689b00',randomStateAddress='01037954',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original scene visual initializer executes over an allocated row. No selected appearance(-1); metadata event682120 and optional component683360 interfaces supplied. Actual RNG and field0 writes are unmodified. No generic hash, seed or live actor assumed.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original visual-row initializations')
