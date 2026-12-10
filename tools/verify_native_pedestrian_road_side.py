"""Execute original walker public cubic, point evaluator and side signs."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;HANDLER=H;GRAPH=H+0x800;PATH=H+0x1000;NODES=H+0x1400;TANGENTS=H+0x1800;PRIMARY=H+0x2000;OUT=H+0x2400;POINT=H+0x2800;QUERY=H+0x3000;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def call(fn,args,this=HANDLER):
 for n,value in enumerate([STOP,*args]):w(S+n*4,value)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(fn,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original walker side helper failed')
rng=random.Random(0x73d400);cases=[]
for case in range(256):
 first=[f(rng.uniform(-30,30))for _ in range(3)];last=[f(rng.uniform(-30,30))for _ in range(3)];delta=[f(b-a)for a,b in zip(first,last)];tangents=[]
 for n in[0,1]:
  factor=rng.choice([.1,.4,1,1.75,3]);tangents.append([f(d*factor)for d in delta]if case%3 else[f(rng.uniform(-80,80))for _ in range(3)])
 indices=[-1,-1]if case%4==0 else[0,1]if case%4!=1 else[0,-1];graph=dict(nodePositions=[first,last],paths=[dict(nodes=[0,1],tangents=indices)],tangentCount=2,tangents=tangents);parameter=f(rng.choice([-.5,-.125,0,.13,.25,.5,.71,.875,1,1.25,1.5]));query=[f(rng.uniform(-60,60))for _ in range(3)];axis=rng.choice([[0,0,1],[0,1,0],[1,0,0]]);u.mem_write(H,bytes(0x10000));w(HANDLER+0xa4,GRAPH);w(HANDLER+0x110,PRIMARY);w(PRIMARY,0);w(PRIMARY+4,1);w(GRAPH+0x7c,PATH);w(GRAPH+0x20,NODES);w(GRAPH+0x44,2);w(GRAPH+0x48,TANGENTS);w(PATH,0);w(PATH+4,1);w(PATH+8,indices[0]);w(PATH+12,indices[1]);floats(NODES,[*first,*last]);floats(TANGENTS,[*tangents[0],*tangents[1]]);floats(QUERY,query);floats(0xfe60e8,axis)
 call(0x73c870,[GRAPH,0,OUT]);packed=list(struct.unpack('<12f',u.mem_read(OUT,48)));curve=[[packed[axis*4+point]for axis in range(3)]for point in range(4)];call(0x737d30,[POINT,OUT,bits(parameter)]);point=list(struct.unpack('<3f',u.mem_read(POINT,12)));signs=[]
 for private in[False,True]:
  for direction in[0,1]:call(0x73d5f0 if private else 0x73d400,[0,direction,QUERY,bits(parameter)]);signs.append(struct.unpack('<i',struct.pack('<I',u.reg_read(UC_X86_REG_EAX)))[0])
 cases.append(dict(graph=graph,parameter=parameter,query=query,axis=axis,expected=dict(curve=curve,point=point,signs=signs)))
args.out.write_text(json.dumps(dict(format=1,routines=['0073c870','00737d30','0073d400','0073d5f0','0073cc40','0060a370','00624300'],sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='256 whole original public-path cubic/point/side compositions, including both directions and private-side variant. Native graph cubic construction, conditional/public versus unconditional/private linearization, endpoint extrapolation, exact Bernstein sum and orientation calculations execute without ANY function hooks. Axis values are explicit numeric test inputs; production default has its own exact12-byte capture.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original walker road-side compositions')
