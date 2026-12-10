"""Execute whole83FE30 real target lookup/capacity distribution/append."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;HANDLER=H;CORE=H+0x400;CVT=H+0x500;CTX=H+0x800;ROWS=H+0x1000;KEYS=H+0x1800;BUCKETS=H+0x2000;NODES=H+0x3000;POINTS=H+0x4000;TARGETS=H+0x8000;OUTPUT=H+0x9000;OUTDATA=H+0xa000;SENT=H+0xb000;S=0x10008000;STOP=0x40000000;GET=STOP+0x10
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);key=rd(sp+4);u.reg_write(UC_X86_REG_EAX,TARGETS+key*32);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+8)
u.hook_add(UC_HOOK_CODE,hook,begin=GET,end=GET)
rng=random.Random(0x83fe30);cases=[]
for case in range(256):
 path=case%3;keys=[rng.randrange(8)for _ in range(case%9)];capacities=[rng.choice([-13,-1,0,1,2,5,11,100])for _ in range(8)];points={key:[dict(path=rng.choice([-1,0,1,2]))for _ in range(rng.randrange(7))]for key in range(8)if rng.randrange(4)};initial=[7,-3]if case%3==0 else[];u.mem_write(H,bytes(0x20000));w(HANDLER+0x44,CORE);w(CORE,CVT);w(CVT+0x1f8,GET);w(CTX+0x20,ROWS);row=ROWS+path*20;w(row+4,KEYS);w(row+8,KEYS+len(keys)*8);w(HANDLER+0x68,BUCKETS);w(HANDLER+0x6c,8);w(BUCKETS+8*4,SENT);w(OUTPUT,OUTDATA);w(OUTPUT+4,OUTDATA+len(initial)*4);w(OUTPUT+8,OUTDATA+0x2000)
 for n,key in enumerate(keys):w(KEYS+n*8+4,key)
 for key,value in enumerate(capacities):w(TARGETS+key*32+12,value)
 for key,records in points.items():
  node=NODES+key*32;storage=POINTS+key*512;w(BUCKETS+key*4,node);w(node,key);w(node+4,storage);w(node+8,storage+len(records)*24)
  for n,record in enumerate(records):u.mem_write(storage+n*24,struct.pack('<h',record['path']))
 for n,value in enumerate(initial):w(OUTDATA+n*4,value)
 for n,value in enumerate([STOP,CTX,path,OUTPUT]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.emu_start(0x83fe30,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original walker target availability failed')
 cases.append(dict(path=path,keys=keys,capacities=capacities,points=points,initial=initial,expected=[si(at)for at in range(OUTDATA,rd(OUTPUT+4),4)]))
args.out.write_text(json.dumps(dict(format=1,routine='0083fe30',sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='256 whole original availability-vector producers. Native inline target hash lookup, path matching, signed quotient/remainder distribution, duplicate-key traversal and append behavior execute unchanged. The core target getter returns explicit numeric capacities; no route/availability logic is hooked.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original walker target availability producers')
