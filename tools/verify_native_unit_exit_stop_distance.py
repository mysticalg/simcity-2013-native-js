"""Execute full original unit-exit lookahead, lane cursors and authored continuation."""
import argparse,hashlib,itertools,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-exit-stop-distance.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;ACTOR=P+0x1000;RECORD=P+0x2000;SCENE=P+0x3000;GRAPH=SCENE+4;PATHS=P+0x5000;SAMPLES=P+0x6000;OUT=P+0x7000;S=0x10008000;STOP=0x40000000;STORE=STOP+0x100
u.mem_write(STORE,b'\xd9\x1d'+struct.pack('<I',OUT)+b'\xc3')
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def run(address,receiver,args,fp=False):
 for i,n in enumerate([STORE if fp else STOP,*args,STOP]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,receiver);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(address,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original exit helper did not finish')
 return struct.unpack('<f',u.mem_read(OUT,4))[0]if fp else u.reg_read(UC_X86_REG_EAX)
def graph(edges,metadata):
 paths=[dict(nodes=edge,ringNext=[i*2,i*2+1],nodeRecord=metadata[i])for i,edge in enumerate(edges)];nodes={}
 for i,edge in enumerate(edges):
  for side,node in enumerate(edge):nodes.setdefault(node,[]).append(i*2|side)
 for ring in nodes.values():
  for i,encoded in enumerate(ring):paths[encoded>>1]['ringNext'][encoded&1]=ring[(i+1)%len(ring)]
 return dict(paths=paths)
def setup(g,tables):
 u.mem_write(P,bytes(0x20000));w(GRAPH+0x7c,PATHS);w(SCENE+0x108c,SAMPLES)
 for i,path in enumerate(g['paths']):u.mem_write(PATHS+i*28,struct.pack('<7i',*path['nodes'],-1,-1,*path['ringNext'],path['nodeRecord']))
 for i,table in enumerate(tables):u.mem_write(SAMPLES+i*40,struct.pack('<10f',*table))
graphs=[graph([[0,1]],[3]),graph([[0,1],[1,2],[2,3]],[3,3,3]),graph([[0,1],[1,2],[2,3]],[3,4,4]),graph([[0,1],[1,2],[1,3]],[3,3,3]),graph([[1,0],[1,2]],[7,7]),graph([[0,1],[1,2]],[-1,-1])]
rng=random.Random(710050);cases=[];next_cases=[]
for g in graphs:
 tables=[]
 for _ in g['paths']:
  total=0;table=[]
  for _ in range(10):total=f(total+rng.choice([.125,1,3.14159,7,23]));table.append(total)
  tables.append(table)
 setup(g,tables)
 for path,direction in itertools.product(range(len(g['paths'])),[0,1]):
  value=run(0x60b2c0,GRAPH,[path,direction]);next_cases.append(dict(graph=g,path=path,direction=direction,expected=value if value<0x80000000 else value-0x100000000))
 for i in range(64):
  setup(g,tables);path=rng.randrange(len(tables));direction=i&1;parameter=f(rng.choice([0,.125,.5,.99999994,1]));lookahead=f(rng.choice([0,3,30,1000,tables[path][9],tables[path][9]+3]));distance=f(rng.choice([0,3,.125]));front=f(rng.choice([0,2,4.135371208190918]));flags=4 if i%13==0 else 0
  fw(H+0x2a4,distance);w(ACTOR+0x40,flags);fw(ACTOR+0x164,lookahead);fw(ACTOR+0x16c,front);fw(RECORD,parameter)
  expected=run(0x71e050,H,[ACTOR,SCENE,RECORD,0,path,direction],True);cases.append(dict(input=dict(graph=g,pathSamples=tables,path=path,direction=direction,parameter=parameter,lookahead=lookahead,distance2a4=distance,front=front,flags=flags),expected=expected))
result=dict(format=1,routine='0071e050',nextPathRoutine='0060b2c0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Full original routines with original ring enumeration and lane cursors unhooked. Explicit synthetic scene topology/tables and actor lookahead are inputs; not live actor planning, movement or destination delivery.',cases=cases,nextCases=next_cases)
text=json.dumps({**result,'cases':[],'nextCases':[]},indent=2)
for key in ['cases','nextCases']:text=text.replace('"'+key+'": []','"'+key+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in result[key])+'\n  ]')
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete exit and',len(next_cases),'complete continuation executions')
