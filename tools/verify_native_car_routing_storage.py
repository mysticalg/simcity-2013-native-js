"""Execute original weight and congestion vector growth on owned native storage."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
V=0x30000000;W=V+0x1000;C=V+0x2000;STACK=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def memmove(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);destination,source,count=struct.unpack('<3I',u.mem_read(sp+4,12));assert count<100000
 if count:u.mem_write(destination,bytes(u.mem_read(source,count)))
 uc.reg_write(UC_X86_REG_EAX,destination);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+4)
u.hook_add(UC_HOOK_CODE,memmove,begin=rd(0xcee3a0),end=rd(0xcee3a0))
rng=random.Random(0x83f2c0);cases=[]
for case in range(96):
 old=case%7;count=old+case%9;weights=[rng.random()*100 for _ in range(old)];weights=list(struct.unpack('<'+str(old)+'f',struct.pack('<'+str(old)+'f',*weights)))
 congestion=[dict(ratio=rng.choice([0,.5,1]),contextIndex=rng.randrange(32),dirty=rng.randrange(256))for _ in range(old)]
 u.mem_write(V,bytes(0x10000));w(V,W);w(V+4,W+old*4);w(V+8,W+32*4);w(V+16,C);w(V+20,C+old*12);w(V+24,C+32*12)
 for index,value in enumerate(weights):u.mem_write(W+index*4,struct.pack('<f',value))
 for index,row in enumerate(congestion):u.mem_write(C+index*12,struct.pack('<fIB',row['ratio'],row['contextIndex'],row['dirty']))
 # 7336f0/840c50 invoke these only when public path count has grown.
 if count>old:
  for routine,container in [(0x4535f0,V),(0x83f2c0,V+16)]:
   w(STACK,STOP);w(STACK+4,count);u.reg_write(UC_X86_REG_ESP,STACK);u.reg_write(UC_X86_REG_ECX,container);u.emu_start(routine,STOP,count=100000);assert u.reg_read(UC_X86_REG_EIP)==STOP
 expected=dict(weights=list(struct.unpack('<'+str(count)+'f',u.mem_read(W,count*4))),congestion=[dict(zip(['ratio','contextIndex','dirty'],struct.unpack('<fIB',u.mem_read(C+index*12,9))))for index in range(count)])
 cases.append(dict(input=dict(count=count,weights=weights,congestion=congestion),expected=expected))
args.out.write_text(json.dumps(dict(routines=['004535f0','0083f2c0'],callers=['007336f0','00840c50'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,providerBoundaries=['preallocated-vector-capacity','CRT:memmove'],cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original routing vector growth compositions')
