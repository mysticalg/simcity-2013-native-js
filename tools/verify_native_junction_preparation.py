"""Original junction arm, slot-curve and placeholder preparation references."""
import argparse,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE,UC_HOOK_MEM_INVALID,UcError
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_ESI,UC_X86_REG_EDI,UC_X86_REG_EDX,UC_X86_REG_EBP,UC_X86_REG_ESP,UC_X86_REG_EIP,UC_X86_REG_XMM0
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-preparation.json');a=p.parse_args()
r=json.loads(a.receipt.read_text());dump=a.dump or Path(r['dump'])
if not dump.exists() and not a.dump:dump=a.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(r['module']).read_bytes();source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(raw).hexdigest()!=source_sha:raise ValueError('Unsupported source executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x100000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
TRANSPORT,NODES,TANGENTS,SEGMENTS,NODE,POINT,CONNECTIONS,POINTERS,ANGLES,DIRECTIONS,ORDER,SLOTS,TEMP,ARG,RESULT= [0x30000000+i*0x2000 for i in range(15)]
STOP=0x40000000;S=0x10008000;FRAME=0x1000e000
segments={};queries=[];visited=[];invalid=[];trace={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,v):u.mem_write(at,struct.pack('<'+'f'*len(v),*v))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def cube(at):return [[rf(at+axis*16+i*4) for axis in range(3)] for i in range(4)]
def ret(value=0,pop=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
u.mem_write(STOP+0x400,b'\xdd\x05'+struct.pack('<I',RESULT)+b'\xc3')
u.mem_write(0xa96dcc,b'\xdd\x1d'+struct.pack('<I',ARG)+b'\xe9'+struct.pack('<i',STOP+0x300-(0xa96dcc+11)))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);this=uc.reg_read(UC_X86_REG_ECX)
 if at in [0xa96bd0,0xa96bca]:
  v=struct.unpack('<d',struct.pack('<Q',uc.reg_read(UC_X86_REG_XMM0)&0xffffffffffffffff))[0];value=math.sin(v) if at==0xa96bd0 else math.cos(v);uc.reg_write(UC_X86_REG_XMM0,struct.unpack('<Q',struct.pack('<d',value))[0]);ret()
 elif at==STOP+0x300:
  value=math.acos(struct.unpack('<d',u.mem_read(ARG,8))[0]);u.mem_write(RESULT,struct.pack('<d',value));u.reg_write(UC_X86_REG_EIP,STOP+0x400)
 elif at==0xa96bc4:
  value=math.floor(struct.unpack('<d',u.mem_read(sp+4,8))[0]);u.mem_write(RESULT,struct.pack('<d',value));u.reg_write(UC_X86_REG_EIP,STOP+0x400)
 elif at==0x827c70:
  count=rd(sp+4);w(this,TEMP);w(this+4,TEMP+count*8);w(this+8,TEMP+256);ret(0,4)
 elif at==0x401270:ret()
 elif at==0xa9668e:
  dest,value,count=[rd(sp+4+4*i) for i in range(3)];u.mem_write(dest,bytes([value&255])*count);ret(dest)
 elif at==0x60a0e0:
  index,endpoint,x,y,out=[rd(sp+4+4*i) for i in range(5)];entries=segments[index]['endpointConnections'][endpoint];queries.append({'index':index,'flags':[endpoint,x,y]});w(out,entries[0] if entries else -1);ret(len(entries),20)
 elif at==0x60a370:visited.append(rd(sp+4))
 elif at in [0x803e2a,0x804034,0x80424d]:
  key={0x803e2a:'weightedGap',0x804034:'generalGap',0x80424d:'placeholder'}[at];trace[key]=trace.get(key,0)+1
for at in [0xa96bd0,0xa96bca,STOP+0x300,0xa96bc4,0x827c70,0x401270,0xa9668e,0x60a0e0,0x60a370,0x803e2a,0x804034,0x80424d]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def memory_fault(uc,access,address,size,value,data):invalid.append({'instruction':f'{uc.reg_read(UC_X86_REG_EIP):08x}','address':address,'size':size});return False
u.hook_add(UC_HOOK_MEM_INVALID,memory_fault)
def call(at,values,this=0,return_float=False):
 sp=0x100ff000;w(sp,STOP)
 for i,v in enumerate(values):w(sp+4+4*i,v)
 end=STOP
 if return_float:u.mem_write(STOP,b'\xd9\x1d'+struct.pack('<I',ARG));u.ctl_remove_cache(STOP,STOP+16);end=STOP+6
 u.reg_write(UC_X86_REG_ESP,sp);u.reg_write(UC_X86_REG_ECX,this);u.emu_start(at,end,count=2000000)
 if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError('Native preparation helper did not return')
 return rf(ARG) if return_float else u.reg_read(UC_X86_REG_EAX)
def setup(row):
 global segments
 u.mem_write(0x30000000,bytes(0x40000));u.mem_write(0x10000000,bytes(0x100000));s=row['transport'];segments=dict(s['segments']);queries.clear();visited.clear();invalid.clear();trace.clear()
 for i,v in enumerate(s['nodes']):floats(NODES+12*i,v)
 for i,v in enumerate(s['tangents']):floats(TANGENTS+12*i,v)
 w(TRANSPORT+0x20,NODES);w(TRANSPORT+0x48,TANGENTS);w(TRANSPORT+0x44,len(s['tangents']));w(TRANSPORT+0x7c,SEGMENTS);w(NODE+8,TRANSPORT)
 for i,v in s['segments']:
  for off,key in [(0,'startNode'),(4,'endNode'),(8,'startTangent'),(12,'endTangent'),(24,'pathIndex')]:w(SEGMENTS+28*i+off,v[key])
 for i,n in enumerate(row['connections']):w(CONNECTIONS+4*i,n)
 c=row['options']['angleConstants']
 for key,at in [('quarterTurn',0xe0a6bc),('halfTurn',0xe0a6c0),('fullTurn',0xe0a6c4),('anglePi',0xdecbbc),('orientedFullTurn',0xdecbc0)]:floats(at,[c[key]])
 floats(0xe08d04,[row['options']['nodeAnglePeriod']]);floats(0xfed864,row['options']['emptyCurveRow']);floats(POINT,row['options']['center'])
def collect(row):
 opt=row['options'];values=[TRANSPORT,CONNECTIONS,len(row['connections']),POINTERS,ANGLES,DIRECTIONS,*[struct.unpack('<I',struct.pack('<f',v))[0] for v in opt['orientationVector']+opt['referenceVector']]];call(0x825410,values)
 arms=[]
 for i,encoded in enumerate(row['connections']):arms.append({'encoded':encoded,'segmentIndex':(rd(POINTERS+4*i)-SEGMENTS)//28,'endpoint':encoded&1,'direction':[rf(DIRECTIONS+12*i+k*4) for k in range(3)],'angle':rf(ANGLES+4*i)})
 count=call(0x829600,[ANGLES,len(arms),ORDER,SLOTS]);return arms,{'slotCount':count,'order':[rd(ORDER+4*i) for i in range(len(arms))],'slots':[rd(SLOTS+4*i) for i in range(len(arms))]}
def block(row,arms,layout):
 for i,n in enumerate(layout['order']):w(S+0xa0+4*i,n)
 for i,n in enumerate(layout['slots']):w(S+0x90+4*i,n)
 floats(S+0xb0,[a['angle'] for a in arms]);w(S+0x28,NODE);w(S+0x30,layout['slotCount']);w(FRAME+8,CONNECTIONS);w(FRAME+12,len(arms));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_EBP,FRAME);u.reg_write(UC_X86_REG_EAX,POINT);u.reg_write(UC_X86_REG_ESI,NODE)
 u.emu_start(0x803b97,0x80435d,count=3000000)
 if u.reg_read(UC_X86_REG_EIP)!=0x80435d:raise ValueError('Node geometry block did not finish')
 per_slot=[[] for i in range(4)];offset=0
 for slot in layout['slots']:
  # Original getter calls are observed directly. The source then follows the
  # supplied continuation result, including its final query after piece four.
  for _ in range(4):
   if offset>=len(queries):break
   q=queries[offset];per_slot[slot].append(visited[offset]);offset+=1
   entries=segments[q['index']]['endpointConnections'][q['flags'][0]]
   if len(entries)!=1 or segments[entries[0]>>1]['pathIndex']!=segments[q['index']]['pathIndex']:break
 return {'arms':arms,'layout':layout,'angles':[rf(S+0x44+4*i) for i in range(4)],'chains':[[cube(S+0x100+slot*192+piece*48) for piece in range(4)] for slot in range(4)],'reversed':[bool(u.mem_read(S+0x38+i,1)[0]) for i in range(4)],'segmentIndices':per_slot,'connectionQueries':queries[:]}
canonical={'quarterTurn':f(math.pi/2),'halfTurn':f(math.pi),'fullTurn':f(math.pi*2),'anglePi':f(math.pi),'orientedFullTurn':f(math.pi*2)}
def make(angles,lengths,reverse=False,bend=0):
 nodes=[];tangents=[];segs=[];connections=[]
 for arm,(angle,count) in enumerate(zip(angles,lengths)):
  ids=list(range(arm*8,arm*8+count));start=[0,0,0]
  for k,index in enumerate(ids):
   direction=[math.cos(angle+bend*k)*100,math.sin(angle+bend*k)*100,k*3];end=[start[i]+direction[i] for i in range(3)];base=len(nodes);nodes.extend([start,end]);t=len(tangents);tangents.extend([direction,[direction[0]+bend*25,direction[1]-bend*50,direction[2]]]);segs.append([index,{'startNode':base,'endNode':base+1,'startTangent':t,'endTangent':t+1,'pathIndex':arm,'endpointConnections':[[2*ids[k-1]] if k else [],[2*ids[k+1]] if k+1<count else []]}]);start=end
  connections.append(2*(ids[-1] if reverse else ids[0])+int(reverse))
 return {'transport':{'nodes':nodes,'tangents':tangents,'segments':segs,'paths':[]},'connections':connections,'options':{'center':[0,0,0],'nodeAnglePeriod':canonical['fullTurn'],'emptyCurveRow':[0,0,0,0],'referenceVector':[0,1,0],'orientationVector':[0,0,1],'angleConstants':canonical}}
rows=[]
def append(row):
 setup(row);arms,layout=collect(row);row['expected']=block(row,arms,layout);row['trace']=dict(trace);rows.append(row)
for angles in [[],[0],[0,math.pi/2],[0,math.pi],[0,math.pi/2,math.pi],[0,math.pi/2,math.pi,math.pi*1.5]]:
 for count in [1,3,5]:
  for reverse in [False,True]:append(make(angles,[count]*len(angles),reverse,bend=.08 if count>1 else 0))
rng=random.Random(8037)
for i in range(32):
 n=rng.randrange(1,5);row=make([rng.uniform(0,math.pi*2) for k in range(n)],[rng.randrange(1,6) for k in range(n)],reverse=bool(i%2),bend=rng.choice([-.3,0,.25]));row['options']['center']=[rng.uniform(-250,250),rng.uniform(-250,250),rng.uniform(-10,100)];row['options']['nodeAnglePeriod']=rng.choice([4,canonical['fullTurn']]);append(row)
for reverse in [False,True]:
 for branch in [False,True]:
  row=make([0,math.pi/2],[3,3],reverse);by_index=dict(row['transport']['segments']);index=row['connections'][0]>>1;endpoint=(row['connections'][0]&1)^1;by_index[index]['endpointConnections'][endpoint]=[16,18] if branch else [16];append(row)
for tangent in [14.99999,15,15.00001]:
 row=make([0,math.pi/2,math.pi],[1,1,1]);row['transport']['tangents'][0][1]=tangent;row['transport']['tangents'][1][1]=tangent;append(row)
for pattern in [[1,2,3,4],[1,1,1,1]]:
 row=make([0],[1]);row['options']['emptyCurveRow']=pattern;append(row)
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00825410','00829600','0060a370','0060b2c0','00625170','006265b0'],'block':'00803b97..0080435d','scope':'Original connected tangent/angle collection, layout, curve construction/reversal, real continuation helper, gap-angle and placeholder preparation instructions. Explicit transport/endpoint-query results, vector storage, angle/empty-row globals and imported host math. Geometry bodies execute unchanged, including reversed branches; stack exception-chain storage is supplied. No resource widths, complete node lifetime, original spatial query producer or live GUI integration.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ]\n}\n';a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'cases':len(rows),'trace':{k:sum(r['trace'].get(k,0) for r in rows) for k in ['weightedGap','generalGap','placeholder']},'fixture':str(a.out)}))
