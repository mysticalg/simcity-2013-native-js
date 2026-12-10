"""Execute whole original POINT route direction selection C2C980."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;CTX=H;GRAPH=H+0x400;PATHS=H+0x800;COSTS=H+0xc00;ROWS=H+0x1000;RECORDS=H+0x1400;COUNTS=H+0x1800;V0=H+0x2000;V1=H+0x2040;W0=H+0x2100;W1=H+0x2140;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
rng=random.Random(0xc2c980);cases=[]
for i in range(384):
 records=[dict(parameter=f(rng.choice([0,.125,.25,.5,.75,.875,1])),key=rng.getrandbits(32))for _ in range(i%10)];counts=[rng.choice([-1,0,1,3])for _ in records]if i%3 else None
 row=dict(parameter=f(rng.choice([-.5,0,.125,.25,.5,.75,.875,1,1.5])),records=records,counts=counts,count=rng.choice([0,1,5]),nodeValues=[f(rng.choice([0,10,90,999,3.4028234663852886e38]))for _ in range(2)],weights=[f(rng.uniform(.25,120))for _ in range(2)],scale80=f(rng.choice([.5,1,2])),float74=f(rng.choice([0,.25,1,10])),randomWord68=rng.getrandbits(32));u.mem_write(H,bytes(0x10000));w(CTX+4,GRAPH);w(GRAPH+0x7c,PATHS);w(PATHS,0);w(PATHS+4,1);w(CTX+8,V0);w(CTX+12,V1);w(V0,W0);w(V1,W1);fw(W0,row['weights'][0]);fw(W1,row['weights'][1]);w(CTX+0x10,COSTS);w(CTX+0x20,ROWS);w(ROWS,row['count']);w(ROWS+4,RECORDS);w(ROWS+8,RECORDS+len(records)*8);fw(COSTS+8,row['nodeValues'][0]);fw(COSTS+24,row['nodeValues'][1]);fw(CTX+0x74,row['float74']);fw(CTX+0x80,row['scale80']);w(CTX+0x68,row['randomWord68'])
 for n,record in enumerate(records):fw(RECORDS+n*8,record['parameter']);w(RECORDS+n*8+4,record['key'])
 if counts is not None:
  for n,count in enumerate(counts):w(COUNTS+n*4,count)
 for n,value in enumerate([STOP,0,struct.unpack('<I',struct.pack('<f',row['parameter']))[0],0 if counts is None else COUNTS]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ECX,CTX);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0xc2c980,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original POINT direction selector failed')
 cases.append(dict(input=row,expected=dict(direction=u.reg_read(UC_X86_REG_EAX),randomWord68=rd(CTX+0x68))))
args.out.write_text(json.dumps(dict(format=1,routine='00c2c980',sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='384 whole original point-context direction selections. No source function hooks: target ordering, optional availability, both endpoint weights/costs, Float floors and signed RNG conversion/update execute unchanged. Inputs are explicit numeric cases, not city targets.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original POINT route directions')
