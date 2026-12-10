"""Execute original road blockers, recursive clearance and lane intervals read-only."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-road-clearance.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha=hashlib.sha256(data).hexdigest()
if hashlib.sha256(code).hexdigest()!=code_sha or data_sha not in {'b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb','98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x50000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;LIB=P+0x1000;GRAPH=P+0x2000;PATHS=P+0x2800;FIRST=P+0x3000;LENGTHS=P+0x3400;PRIMARY=P+0x4000;SECONDARY=P+0x5000;Q0=P+0x6000;Q1=P+0x10000;ACTORS=P+0x16000;SAMPLES=P+0x20000;OUT=P+0x21000;BOUNDS=P+0x22000;NODE_RECORDS=P+0x30000;MAP_NODES=P+0x35000;NODE_ROWS=P+0x40000;S=0x10008000;STOP=0x40000000
row={};actor_queries=[];node_queries=[]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def bits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def af(identity):return ACTORS+identity*512
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+4*i)
 if at==0x728e30:
  identity=si(arg(0));actor_queries.append(identity);value=af(identity);pop=1
 elif at==0x9072c0:
  out,key=arg(0),arg(1);node=si(key);node_queries.append(node);exists=str(node)in row['connections'];w(out,MAP_NODES+node*64 if exists else LIB+0x28);value=out;pop=2
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [0x728e30,0x9072c0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,args,receiver=H,boolean=False):
 for i,n in enumerate([STOP,*args]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,receiver);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(address,STOP,count=300000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,actor_queries,node_queries))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original clearance routine did not finish')
 result=u.reg_read(UC_X86_REG_EAX);return bool(result&255)if boolean else result if result<0x80000000 else result-0x100000000
def setup(input):
 global row,actor_queries,node_queries
 row=input;actor_queries=[];node_queries=[];u.mem_write(P,bytes(0x50000));w(H+0xdc,LIB);w(H+0xa4,GRAPH);w(H+0x110,PRIMARY);w(H+0x22c,SECONDARY);w(H+0x21c,BOUNDS);w(LIB+0xa0,SAMPLES);w(LIB+0x158,len(row['samples']));w(LIB+0x14,NODE_RECORDS);w(GRAPH+0x7c,PATHS);w(GRAPH+0x90,LENGTHS);w(GRAPH+0x130,FIRST)
 for i,path in enumerate(row['graph']['paths']):u.mem_write(PATHS+i*28,struct.pack('<7i',*path['nodes'],-1,-1,*path['ringNext'],path['nodeRecord']))
 for i,n in enumerate(row['graph']['nodeFirstEncoded']):w(FIRST+i*4,n)
 for path,table in enumerate(row['samples']):u.mem_write(SAMPLES+path*80,struct.pack('<10f',*table));fw(LENGTHS+path*4,row['lengths'][path]);u.mem_write(BOUNDS+path*76,struct.pack('<8f',*row['intervals'][path]['minimum'],*row['intervals'][path]['maximum']))
 for pool,base,storage,stride in [('primary',PRIMARY,Q0,56),('secondary',SECONDARY,Q1,64)]:
  for path in range(len(row['samples'])):
   for direction in [0,1]:
    source=row[pool][path][direction];address=base+path*stride+(24 if pool=='primary'else 0)+direction*16;target=storage+(path*2+direction)*512;w(address,target);w(address+4,target+20*len(source['records']));w(address+8,target+512)
    for i,record in enumerate(source['records']):u.mem_write(target+i*20,struct.pack('<5I',*record))
    w(target+20*len(source['records']),source['pastEndWord'])
 for identity,actor in row['actors'].items():
  at=af(int(identity));w(at+0x40,actor['flags']);fw(at+0x15c,actor['currentSpeed']);fw(at+0x170,actor['field170']);fw(at+0x164,actor['field164']);fw(at+0x178,actor['field178']);u.mem_write(at+0x1d0,bytes(actor['laneBytes']));u.mem_write(at+0xa0,struct.pack('<h',actor['nextPath']));u.mem_write(at+0x134,struct.pack('<10f',*actor['curveSamples']))
 for node,records in row['connections'].items():
  node=int(node);w(MAP_NODES+node*64+0x14,node);target=NODE_ROWS+node*1024;w(NODE_RECORDS+node*212,target);w(NODE_RECORDS+node*212+4,target+92*len(records))
  for i,record in enumerate(records):w(target+i*92,record['encodedPath']);w(target+i*92+8,record['kind'])
 fw(OUT,9);fw(OUT+4,8)
def graph(edges):
 paths=[dict(nodes=edge,ringNext=[i*2,i*2+1],nodeRecord=0)for i,edge in enumerate(edges)];rings={}
 for i,edge in enumerate(edges):
  for side,node in enumerate(edge):rings.setdefault(node,[]).append(i*2|side)
 first=[-1]*(max(rings)+1)
 for node,ring in rings.items():
  first[node]=ring[0]
  for i,encoded in enumerate(ring):paths[encoded>>1]['ringNext'][encoded&1]=ring[(i+1)%len(ring)]
 return dict(paths=paths,nodeFirstEncoded=first)
rng=random.Random(0x72b890);graphs=[graph([[0,1]]),graph([[0,1],[1,2],[2,3]]),graph([[0,1],[2,0],[3,0]]),graph([[0,1],[2,0],[3,0],[4,0],[5,0],[6,0]]),graph([[0,1],[2,0],[3,0],[4,2],[5,3]])]
def make(i):
 g=graphs[i%len(graphs)];count=len(g['paths']);tables=[]
 for _ in range(count):
  total=0;table=[]
  for _ in range(10):total=f(total+rng.choice([.125,1,3.14159,7,23]));table.append(total)
  tables.append(table)
 actors={str(identity):dict(flags=rng.choice([0,1<<22]),currentSpeed=f(rng.choice([0,1,12])),field170=f(rng.choice([-4,-1.77,0,2])),field164=f(rng.choice([0,5,30,200])),field178=f(rng.choice([0,.3,1])),laneBytes=[rng.choice([0,1,255]),0,rng.choice([0,1,255])],nextPath=rng.randrange(count)*2|(i&1),curveSamples=tables[(identity-2)%count])for identity in range(2,8)}
 def pool():
  return [[dict(records=[[bits(rng.choice([0,.125,.5,.75,1])),0,0,0,rng.choice([2,3,4,5,6,7,0xffffffff])]for _ in range(rng.randrange(4))],pastEndWord=rng.choice([bits(0),bits(.5),bits(1),0x7fc00000]))for direction in [0,1]]for path in range(count)]
 connections={}
 for node,first in enumerate(g['nodeFirstEncoded']):
  connections[str(node)]=[dict(encodedPath=path*2|side,kind=rng.choice([0,2,3,8,9]))for path,p in enumerate(g['paths'])for side,n in enumerate(p['nodes'])if n==node]
 return dict(graph=g,samples=tables,lengths=[f(t[-1]*rng.choice([0,.75,1,1.25]))for t in tables],primary=pool(),secondary=pool(),actors=actors,connections=connections,intervals=[dict(minimum=[f(rng.choice([0,.1,.25]))for _ in range(4)],maximum=[f(rng.choice([.75,.9,1]))for _ in range(4)])for _ in range(count)],path=rng.randrange(count),direction=i&1,lane=rng.choice([-1,0,1]),start=f(rng.choice([0,.25,.5,.75,1])),end=f(rng.choice([0,.25,.5,.75,1])),distance=f(rng.choice([0,5,30,150])),fromSelf=bool(i&2),budget=f(rng.choice([0,20,100,200])))
cases=[]
for i in range(256):
 source=make(i);path=source['path'];direction=source['direction'];lane=source['lane'];dist=source['distance']
 setup(source);result=run(0x72b890,[2,lane,path,direction,bits(source['start']),bits(source['end']),OUT,OUT+4]);front=dict(result=result,parameter=rf(OUT),extent=rf(OUT+4),actors=actor_queries)
 setup(source);result=run(0x72c660,[2,path,direction,lane,bits(dist),int(source['fromSelf'])]);reach=dict(result=result,actors=actor_queries)
 setup(source);result=run(0x72bc40,[path,direction,0,direction,lane,bits(dist)]);crossing=dict(result=result,actors=actor_queries)
 setup(source);fw(OUT,source['budget']);result=run(0x72e6d0,[2,path,direction,lane,bits(dist),OUT,int(source['fromSelf'])]);recursive=dict(result=result,remaining=rf(OUT),actors=actor_queries,nodes=node_queries)
 node=source['graph']['paths'][path]['nodes'][direction];setup(source);kind=run(0x6c72e0,[node,path],LIB)
 interval_lane=i%4;parameter=source['start'];setup(source);outside=run(0x71f7f0,[path,direction,bits(parameter),interval_lane],boolean=True)
 cases.append(dict(input=source,expected=dict(front=front,reach=reach,crossing=crossing,recursive=recursive,node=node,kind=kind,intervalLane=interval_lane,outside=outside)))
special=[]
for budget in [100,200]:
 source=make(4);source.update(path=0,direction=0,lane=0,distance=0,budget=budget,fromSelf=True,lengths=[10,90,20,30,30])
 for pool in ['primary','secondary']:
  for road in source[pool]:
   for queue in road:queue['records']=[]
 for records in source['connections'].values():
  for rec in records:rec['kind']=2
 source['actors']['3'].update(field164=10000,field170=-1,flags=0,laneBytes=[0,0,0]);source['primary'][4][0]['records']=[[bits(.5),0,0,0,3]]
 setup(source);fw(OUT,budget);result=run(0x72e6d0,[2,0,0,0,bits(0),OUT,1]);special.append(dict(input=source,expected=dict(result=result,remaining=rf(OUT),actors=actor_queries,nodes=node_queries)))
result=dict(format=1,routines=['0072b890','0072c660','0072bc40','0072e6d0','006c72e0','0071f7f0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original bodies with real road sample wrappers, lane cursors, graph ring queries, node-record scan and recursive clearance unhooked. Actor lookup and node-map iterator lookup are explicit existing-owner interfaces. Queue past-end storage words, declared/sample lengths, flags, topology and node kinds are explicit inputs; no live trip or heap-initialization claim.',cases=cases,siblingBudgetCases=special)
text=json.dumps({**result,'cases':[],'siblingBudgetCases':[]},indent=2)
for key in ['cases','siblingBudgetCases']:text=text.replace('"'+key+'": []','"'+key+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in result[key])+'\n  ]')
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete six-routine comparisons and',len(special),'sibling-budget regressions')
