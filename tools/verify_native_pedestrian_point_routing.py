"""Execute original POINT route target updates and complete cost propagation."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;CTX=H;VT=H+0x400;GRAPH=H+0x800;COSTS=H+0x1000;TARGETS=H+0x2000;RECORDS=H+0x4000;PATHS=H+0x8000;FIRST=H+0x9000;KINDS=H+0x9400;WEIGHTS=H+0x9800;W0=H+0x9900;W1=H+0x9a00;HEAP=H+0xa000;S=0x10008000;STOP=0x40000000;MOVE=STOP+0x80
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def fr(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);destination,source,count=[rd(sp+4+n*4)for n in range(3)];u.mem_write(destination,bytes(u.mem_read(source,count)));uc.reg_write(UC_X86_REG_EAX,destination);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+4)
u.hook_add(UC_HOOK_CODE,hook,begin=MOVE,end=MOVE)
def call(fn,args):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,CTX);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(fn,STOP,count=1000000)
 except Exception:print('Failed point route',hex(fn),'at',hex(u.reg_read(UC_X86_REG_EIP)));raise
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original point route helper failed to return')
def snapshot():
 costs=[dict(zip(['priority','index','value','desired'],struct.unpack('<fiff',u.mem_read(COSTS+n*16,16))))for n in range(nodeCount)]
 targets=[]
 for n in range(len(paths)):
  row=TARGETS+n*20;records=[]
  for at in range(rd(row+4),rd(row+8),8):parameter,key=struct.unpack('<fI',u.mem_read(at,8));records.append(dict(parameter=parameter,key=key))
  targets.append(dict(count=si(row),records=records))
 return dict(nodeCosts=costs,pathTargets=targets,totalCount=si(CTX+0x30),field34=rd(CTX+0x34),queue=[(rd(at)-COSTS)//16 for at in range(rd(CTX+0x58),rd(CTX+0x5c),4)])
rng=random.Random(0xc2c440);cases=[]
for case in range(160):
 nodeCount=2+case%11;edges=[(n,n+1)for n in range(nodeCount-1)]
 if case%3==0 and nodeCount>2:edges.append((nodeCount-1,0))
 if case%7==0:edges=[(0,n)for n in range(1,nodeCount)]
 paths=[dict(nodes=list(nodes),ringNext=[-1,-1],nodeRecord=n)for n,nodes in enumerate(edges)];first=[-1]*nodeCount
 for node in range(nodeCount):
  encoded=[n*2+side for n,p in enumerate(paths)for side in[0,1]if p['nodes'][side]==node]
  if encoded:first[node]=encoded[0]
  for index,value in enumerate(encoded):paths[value>>1]['ringNext'][value&1]=encoded[(index+1)%len(encoded)]
 kinds=[rng.choice([0,1,2,256])for _ in paths];mask=[rng.choice([1,3,7]),0,0,0,0,0,0,0];weights=[[f(rng.uniform(.05,150))for _ in paths]for _ in range(2)];configuration=dict(word6c=rng.choice([0,1,10,30]),float70=f(rng.choice([.25,1,10])));control=case%2;scale=f(rng.choice([.5,1,2]));u.mem_write(H,bytes(0x20000));w(0xcee3a0,MOVE);w(CTX,VT)
 for offset,target in[(0,0xc2d150),(4,0xc2d0b0),(8,0xc2c370),(12,0xc2c690),(16,0xc2c440),(20,0xc2c760)]:w(VT+offset,target)
 w(CTX+4,GRAPH);w(CTX+8,WEIGHTS);w(CTX+12,WEIGHTS+16);w(WEIGHTS,W0);w(WEIGHTS+16,W1);w(CTX+0x10,COSTS);w(CTX+0x14,COSTS+nodeCount*16);w(CTX+0x20,TARGETS);w(CTX+0x24,TARGETS+len(paths)*20);w(CTX+0x58,HEAP);w(CTX+0x5c,HEAP);w(CTX+0x60,HEAP+0x2000);w(CTX+0x6c,configuration['word6c']);fw(CTX+0x70,configuration['float70']);w(CTX+0x7c,control);fw(CTX+0x80,scale);w(GRAPH+0x7c,PATHS);w(GRAPH+0xd0,KINDS);w(GRAPH+0x130,FIRST)
 for n in range(nodeCount):u.mem_write(COSTS+n*16,struct.pack('<fiff',0,-1,3.4028234663852886e38,3.4028234663852886e38));w(FIRST+n*4,first[n])
 for n,p in enumerate(paths):
  u.mem_write(PATHS+n*28,struct.pack('<7i',*p['nodes'],-1,-1,*p['ringNext'],p['nodeRecord']));w(KINDS+n*24,kinds[n]);row=TARGETS+n*20;storage=RECORDS+n*512;w(row+4,storage);w(row+8,storage);w(row+12,storage+512);fw(W0+n*4,weights[0][n]);fw(W1+n*4,weights[1][n])
 for n,value in enumerate(mask):w(CTX+0x38+n*4,value)
 initial=dict(graph=dict(paths=paths,nodeFirstEncoded=first,nodeKinds=kinds),nodeCosts=snapshot()['nodeCosts'],pathTargets=snapshot()['pathTargets'],allowedKinds=mask,pathWeights=weights,totalCount=0,field34=0,configuration=configuration,controlByte7c=control,scale80=scale,queue=[])
 commands=[];expected=[];lastkey=7
 for stage in range(12):
  path=rng.randrange(len(paths));key=rng.randrange(4)
  if stage in[0,1,5,8]:
   parameter=f(rng.choice([0,.125,.25,.5,.75,1]));amount=rng.choice([-4,0,1,2,12]);command=dict(type='add',path=path,parameter=parameter,key=key,amount=amount);call(0xc2d150,[path,struct.unpack('<I',struct.pack('<f',parameter))[0],key,amount]);lastkey=key
  elif stage in[3,9]:command=dict(type='remove',path=path,key=lastkey if stage==9 else key,amount=rng.choice([-2,0,1,4,20]));call(0xc2d0b0,[path,command['key'],command['amount']])
  elif stage==6:
   node=rng.randrange(nodeCount);command=dict(type='propagate',node=node);call(0xc2c690,[node])
  elif stage==7:
   node=rng.randrange(nodeCount);command=dict(type='refresh',node=node);call(0xc2c440,[node])
  else:command=dict(type='process',budget=rng.choice([0,1,2,8,64]));call(0xc2c370,[command['budget']])
  commands.append(command);expected.append(snapshot())
 cases.append(dict(initial=initial,commands=commands,expected=expected))
args.out.write_text(json.dumps(dict(format=1,routines=['00c2d150','00c2d0b0','00c2c370','00c2c440','00c2c690','00c2c760','0060a2a0','00562110','00562150','00562190','005621e0'],sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='160 complete original point-target/cost compositions,12 source helper calls each. Native target lower_bound/insertion, signed count clamp, first-key removal,8-entry real graph rings, capacity/parameter distance, point relaxation/propagation, heap processing and virtual calls execute unhooked. Only CRT memory movement is supplied; vector allocation is pre-reserved storage. Synthetic graphs are explicit numeric test inputs, not production traffic.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original point-route compositions')
