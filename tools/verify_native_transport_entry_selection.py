"""Execute original sorted equal-range and seeded transport entry selection."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;OBJECT=H;ROWS=H+0x1000;SEED=H+0x2000;STACK=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def run(row):
 u.mem_write(H,bytes(0x3000));w(OBJECT+0x268,ROWS);w(OBJECT+0x26c,ROWS+len(row['rows'])*8)
 for i,value in enumerate(row['rows']):w(ROWS+i*8,value['identity']);w(ROWS+i*8+4,value['entry'])
 w(SEED,row['seed']);w(STACK,STOP);w(STACK+4,row['identity']);w(STACK+8,SEED);u.reg_write(UC_X86_REG_ECX,OBJECT);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x5f5170,STOP,count=50000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original entry selector failed to return')
 result=u.reg_read(UC_X86_REG_EAX);return dict(entry=result if result<0x80000000 else result-0x100000000,seed=rd(SEED))
rng=random.Random(0x5f5170);cases=[]
for i in range(192):
 identity=rng.choice([0,1,0x87aa975e,0xffffffff,rng.getrandbits(32)]);rows=sorted([dict(identity=rng.choice([identity,rng.getrandbits(32)]),entry=rng.randrange(0,600))for k in range(rng.randrange(0,40))],key=lambda r:r['identity']);row=dict(rows=rows,identity=identity,seed=rng.choice([0,1,0x7fffffff,0x80000000,0xffffffff,rng.getrandbits(32)]));row['expected']=run(row);cases.append(row)
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(dict(format=1,routines=['005f5170','005f43b0','004a9d20','009da830','00a96c00','00a96c40'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Whole original entry selector, equal-range and unsigned64 product/shift with explicit sorted registry/seed input; no lookup, comparison or arithmetic hooks.',cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original seeded transport selections')
