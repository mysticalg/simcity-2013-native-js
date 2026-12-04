"""Offline transport cubic, road-part chain and zoning edge-collector references."""
import argparse,hashlib,json,random,struct,math
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-collection.json');p.add_argument('--ranges-out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-ranges.json');p.add_argument('--junctions-out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-limits.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x20000000,0x20000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
TRANSPORT,NODES,TANGENTS,SEGMENTS,PATHS,CURSOR,CURVES,LENGTHS,DISTANCES,METRICS,META=0x20000000,0x20001000,0x20002000,0x20004000,0x20006000,0x20008000,0x20009000,0x2000c000,0x2000d000,0x2000f000,0x20014000
WORLD,VTBL,BOX,GEOMETRY,WALKER,START,END,LAST,DIMS=0x20015000,0x20015100,0x20015200,0x20015300,0x20015400,0x20015500,0x20015520,0x20015540,0x20015560
ROAD=0x20016000
STOP=0x30000000
u.mem_write(STOP+0x100,b'\xd9\xee\xc3') # x87 fldz; ret, supplied joint-angle metric.
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def marker(at):return {'piece':struct.unpack('<i',u.mem_read(at,4))[0],'parameter':rf(at+4)}
def write_marker(at,m):w32(at,m['piece']);floats(at+4,[m['parameter']])
def cubic(at):return [[rf(at+axis*16+i*4) for axis in range(3)] for i in range(4)]
def ret(value=0,pop=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
segments={};visited=[];queries=[];records=[];walk_intervals=[];junction_nodes=[0,0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);this=uc.reg_read(UC_X86_REG_ECX)
 if at==0x60d400:
  count=r32(sp+4);w32(this+4,r32(this)+count*48);ret(0,4)
 elif at==0x4535f0:
  count=r32(sp+4);w32(this+4,r32(this)+count*4);ret(0,4)
 elif at==0x60a0e0:
  index=r32(sp+4);entries=segments[index]['connections'];queries.append({'index':index,'flags':[r32(sp+8),r32(sp+12),r32(sp+16)]});w32(r32(sp+20),entries[0] if entries else -1);ret(len(entries),20)
 elif at==0x60a370:visited.append(r32(sp+4)) # Observe; execute original cubic getter.
 elif at==0x51f0f0:u.reg_write(UC_X86_REG_EIP,STOP+0x100)
 elif at==STOP+0x200:ret(BOX)
 elif at==0x6f40d0:walk_intervals.append({'start':marker(r32(sp+24)),'end':marker(r32(sp+28)),'firstRecord':len(records)})
 elif at==0x801010:ret(junction_nodes[r32(sp+4)],4) # Supplied road-end node resolution.
 elif at==0x6f1f70:
  output,geometry,dimensions,metadata,previous=[r32(sp+4+4*i) for i in range(5)]
  records.append({'points':[[rf(geometry+off+4*axis) for axis in range(3)] for off in [0x18,0x24,0x30,0x3c]],'distance':rf(metadata+0x14),'startFraction':rf(metadata+0x1c)})
  w32(output,len(records)-1);w32(output+4,0);ret(output,20)
for at in [0x60d400,0x4535f0,0x60a0e0,0x60a370,0x51f0f0,STOP+0x200,0x6f1f70,0x6f40d0,0x801010]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def call(at,this,*values):
 sp=0x1000f000;w32(sp,STOP)
 for i,v in enumerate(values):w32(sp+4+4*i,v)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(at,STOP,count=4000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native road collection did not terminate')
 return u.reg_read(UC_X86_REG_EAX)
def setup(row):
 global segments
 u.mem_write(TRANSPORT,bytes(0x20000));visited.clear();queries.clear();s=row['transport'];segments=dict(s['segments'])
 for i,v in enumerate(s['nodes']):floats(NODES+12*i,v)
 for i,v in enumerate(s['tangents']):floats(TANGENTS+12*i,v)
 w32(TRANSPORT+0x20,NODES);w32(TRANSPORT+0x44,len(s['tangents']));w32(TRANSPORT+0x48,TANGENTS);w32(TRANSPORT+0x7c,SEGMENTS);w32(TRANSPORT+0xd0,PATHS)
 for i,r in s['segments']:
  at=SEGMENTS+28*i
  for off,key in [(0,'startNode'),(4,'endNode'),(8,'startTangent'),(12,'endTangent'),(24,'pathIndex')]:w32(at+off,r[key])
 for i,r in s['paths']:w32(PATHS+24*i+4,r['firstSegment']);w32(PATHS+24*i+12,r['segmentCount'])
 for header,base in [(CURSOR,CURVES),(CURSOR+0x10,LENGTHS),(CURSOR+0x38,DISTANCES),(CURSOR+0x48,METRICS)]:w32(header,base);w32(header+4,base);w32(header+8,base+4096)
 w32(META,row['pathIndex']);floats(META+12,[row['options']['width'],row['options']['side']]);floats(META+24,[123])
def run(row):
 setup(row);count=call(0x60d640,TRANSPORT,row['pathIndex'],CURSOR)
 output={'declaredCount':count,'segmentIndices':visited[:],'curves':[cubic(CURVES+48*i) for i in range(len(visited))],'connectionQueries':queries[:]}
 if len(visited)!=count:return {'knownNativeDefect':'Collector returns declared count after early exit, leaving unwritten cubic slots.','chain':output}
 visited.clear();queries.clear();accepted=bool(call(0x8691b0,CURSOR,TRANSPORT,META)&255)
 lengths=[rf(LENGTHS+4*i) for i in range(count)];total=rf(META+24) if count else None
 edge={'accepted':accepted,'curves':[cubic(CURVES+48*i) for i in range(count)] if accepted else [],'segmentIndices':visited[:],'lengths':lengths,'rangeTotal':total,'distances':[rf(DISTANCES+4*i) for i in range(8*count)] if accepted else [],'firstPiece':r32(CURSOR+0x28) if accepted else None}
 def finite(value):
  if isinstance(value,dict):return all(finite(v) for v in value.values())
  if isinstance(value,list):return all(finite(v) for v in value)
  return not isinstance(value,float) or math.isfinite(value)
 if not finite(edge):return {'knownNativeDefect':'Degenerate planar offset propagates nonfinite cubic/distance values.','chain':output,'nativeAccepted':accepted}
 result={'chain':output,'edge':edge}
 if accepted:
  records.clear();bounds=[-2048,-2048,-1000,2048,2048,1000];floats(0xff2a5c,[0,0,1]);w32(WORLD,VTBL);w32(VTBL+0xac,STOP+0x200);floats(BOX,bounds)
  w32(WALKER,WORLD);w32(WALKER+4,CURSOR);w32(WALKER+8,META);w32(WALKER+12,GEOMETRY);floats(WALKER+16,[8]);floats(GEOMETRY,[8,128,1024]);floats(DIMS,[128,128*128]);w32(START,0);floats(START+4,[0]);w32(END,count-1);floats(END+4,[1]);w32(LAST,-1);w32(LAST+4,-1)
  call(0x6f40d0,WORLD,GEOMETRY,DIMS,META,WALKER,CURSOR,START,END,LAST);call(0x8689a0,CURSOR,START)
  result['frontageOptions']={'bounds':bounds,'stride':8,'depth':128,'side':row['options']['side'],'start':{'piece':0,'parameter':0},'end':{'piece':count-1,'parameter':1}}
  result['frontage']={'records':records[:],'distance':rf(META+0x14),'startFraction':rf(META+0x1c),'cursorDistance':rf(CURSOR+0x30),'marker':{'piece':r32(START),'parameter':rf(START+4)}}
 return result
def base(count=1,length=100):
 return {'transport':{'nodes':[[i*length,0,0] for i in range(count+1)],'tangents':[],'segments':[[i,{'startNode':i,'endNode':i+1,'startTangent':-1,'endTangent':-1,'pathIndex':0,'connections':[2*(i+1)] if i+1<count else []}] for i in range(count)],'paths':[[0,{'firstSegment':0 if count else -1,'segmentCount':count}]]},'pathIndex':0,'options':{'width':12,'side':1}}
cases=[]
def add(row):row['expected']=run(row);cases.append(row)
for count in [0,1,2,5]:
 for side in [-1,0,1]:
  for width in [0,12,24]:r=base(count);r['options'].update(width=width,side=side);add(r)
for a,b in [(-1,-1),(0,-1),(-1,1),(0,1),(2,3),(-99,100)]:
 r=base();r['transport']['nodes']=[[10,-20,5],[60,80,25]];r['transport']['tangents']=[[100,-30,10],[-30,70,20]];r['transport']['segments'][0][1].update(startTangent=a,endTangent=b);add(r)
for changed in ['missing-next','branch','other-path','empty-start']:
 r=base(3)
 if changed=='missing-next':r['transport']['segments'][0][1]['connections']=[]
 elif changed=='branch':r['transport']['segments'][0][1]['connections']=[2,4]
 elif changed=='other-path':r['transport']['segments'][1][1]['pathIndex']=1
 else:r['transport']['paths'][0][1]['firstSegment']=-1
 add(r)
for length in [0,.000001,1/65536,.01,.5,8]:r=base(1,length);add(r)
r=base(3);r['transport']['segments'][2][1]['connections']=[0];add(r)
rng=random.Random(8691_60)
for _ in range(32):
 count=rng.randrange(1,5);r=base(count)
 r['transport']['nodes']=[[rng.uniform(-500,500),rng.uniform(-500,500),rng.uniform(-20,100)] for i in range(count+1)]
 r['transport']['tangents']=[[rng.uniform(-400,400),rng.uniform(-400,400),rng.uniform(-40,100)] for i in range(count*2)]
 for i,segment in r['transport']['segments']:segment.update(startTangent=rng.choice([-1,2*i]),endTangent=rng.choice([-1,2*i+1]))
 r['options'].update(width=rng.choice([12,24,48]),side=rng.choice([-1,1]));add(r)
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['0060a370','0060d640','008691b0','006251e0','00625e90','008b9510','008b8720','006f40d0'],'scope':'Original segment cubic construction, road-part chain traversal, offset collection, per-curve lengths and cumulative distance-table initialization, then the original frontage walker using that same cursor. Typed node/tangent/segment/path records and original (1,1,1) connection-query results supplied; vector storage, Z-up/bounds and persistent frontage allocation supplied. Joint-angle helper supplied zero; only distance output is compared, not its separate curvature/junction metrics. Includes native early-exit unwritten-vector defect and degenerate-offset guard cases. Offline only, no city process access or live browser integration.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in cases)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeRoadCollectionCases':len(cases),'nativeGuardCases':sum('knownNativeDefect' in r['expected'] for r in cases),'fixture':str(args.out)}))

def range_block(full_start,full_end,start,end,prepare=False):
 frame=0x10008000;u.mem_write(frame,bytes(0x400));write_marker(frame+0x14,start);write_marker(frame+0x1c,end);write_marker(frame+0x24,full_start);write_marker(frame+0x2c,full_end)
 records.clear();walk_intervals.clear()
 if prepare:
  u.mem_write(frame+0x70,bytes(u.mem_read(CURSOR,0x80)));u.mem_write(frame+0x48,bytes(u.mem_read(META,0x20)));floats(frame+0x130,[8,128,1024]);floats(frame+0x3c,[128,128*128]);w32(TRANSPORT+0xc,WORLD)
  w32(WORLD,VTBL);w32(VTBL+0xac,STOP+0x200);floats(BOX,[-2048,-2048,-1000,2048,2048,1000]);floats(0xff2a5c,[0,0,1]);w32(0xdff590,-1);w32(0xdff594,-1)
 u.reg_write(UC_X86_REG_EBX,TRANSPORT);u.reg_write(UC_X86_REG_ESP,frame)
 end_pc=0x6f5127 if prepare else 0x6f5021;u.emu_start(0x6f4ed7,end_pc,count=4000000)
 if u.reg_read(UC_X86_REG_EIP)!=end_pc:
  if prepare and 0x868000<=u.reg_read(UC_X86_REG_EIP)<0x86b000:return {'knownNativeDefect':'Native walker does not converge at a supplied noncanonical seam marker.','stoppedPc':f'{u.reg_read(UC_X86_REG_EIP):08x}','start':marker(frame+0x14),'end':marker(frame+0x1c)}
  raise ValueError('Native range block did not return')
 result={'start':marker(frame+0x14),'end':marker(frame+0x1c)}
 if prepare:
  result['sections']=[{key:v for key,v in interval.items() if key!='firstRecord'} for interval in walk_intervals]
  result['records']=records[:];result['sectionRecords']=[records[span['firstRecord']:walk_intervals[i+1]['firstRecord'] if i+1<len(walk_intervals) else len(records)] for i,span in enumerate(walk_intervals)];result['distance']=rf(frame+0x48+0x14);result['startFraction']=rf(frame+0x48+0x1c);result['cursorDistance']=rf(frame+0x70+0x30)
  call(0x8689a0,frame+0x70,START);result['marker']=marker(START)
 return result
range_cases=[]
def add_range(full_start,full_end,start,end):range_cases.append({'fullStart':full_start,'fullEnd':full_end,'requestedStart':start,'requestedEnd':end,'expected':range_block(full_start,full_end,start,end)})
start={'piece':0,'parameter':0};end={'piece':2,'parameter':1}
markers=[{'piece':i,'parameter':t} for i,t in [(-1,.5),(0,-.1),(0,0),(0,1/65536),(0,2/65536),(0,.2),(0,1.1),(1,-.2),(1,.5),(1,1.2),(2,.8),(2,1),(2,1.1),(3,.5)]]
for a in markers:
 for b in markers:add_range(start,end,a,b)
for _ in range(80):
 last=rng.randrange(1,5);add_range(start,{'piece':last,'parameter':1},{'piece':rng.randrange(-1,last+2),'parameter':rng.uniform(-.5,1.5)},{'piece':rng.randrange(-1,last+2),'parameter':rng.uniform(-.5,1.5)})
combined=[]
for side in [1,-1]:
 for count in [1,2,3]:
  for a,b in ([ (.2,.8),(.8,.2),(-.1,1.1),(0,1),(0,0),(1,1),(.500001,.5)] if side==1 else [(.2,.8)]):
   row=base(count);row['options']['side']=side;row['requestedStart']={'piece':0,'parameter':a};row['requestedEnd']={'piece':count-1,'parameter':b};row['expectedEdge']=run(row)['edge'];setup(row);call(0x8691b0,CURSOR,TRANSPORT,META);row['expected']=range_block({'piece':0,'parameter':0},{'piece':count-1,'parameter':1},row['requestedStart'],row['requestedEnd'],True);combined.append(row)
for prior in [r for r in cases if r['expected'].get('frontage') and len(r['transport']['segments'])>1][-8:]:
 row=json.loads(json.dumps({k:v for k,v in prior.items() if k!='expected'}));count=len(row['transport']['segments']);row['requestedStart']={'piece':0,'parameter':.23};row['requestedEnd']={'piece':count-1,'parameter':.77};row['expectedEdge']=prior['expected']['edge'];setup(row);call(0x8691b0,CURSOR,TRANSPORT,META);row['expected']=range_block({'piece':0,'parameter':0},{'piece':count-1,'parameter':1},row['requestedStart'],row['requestedEnd'],True);combined.append(row)
range_header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['006f4ed7..006f5127','00868840','00868880','0048d9b0','006f40d0'],'scope':'Original caller range normalization and section scheduling, with combined collector/classification/driver cases. Junction-derived requested markers supplied instead of 00868f40. Original marker comparisons, clamp, walker construction and all scheduled driver calls execute; connection-query, bounded storage, Z-up/bounds and allocation callbacks supplied as for collection fixture. No live input, junction producer or persistent lifecycle.'}
text=json.dumps(range_header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in range_cases)+'\n  ],\n  "combined": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in combined)+'\n  ]\n}\n';args.ranges_out.parent.mkdir(parents=True,exist_ok=True);args.ranges_out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeRangeCases':len(range_cases),'combinedRangeCases':len(combined),'fixture':str(args.ranges_out)}))

def junction_case(row):
 global junction_nodes
 setup(row);call(0x8691b0,CURSOR,TRANSPORT,META);junction_nodes=[0,0];w32(ROAD+0x3a4,row['roadKey'])
 for endpoint,node in enumerate(row['junctions']):
  if node is None:continue
  at=0x20018000+endpoint*0x3000;points=0x20017000+endpoint*0x400;tags=0x20017800+endpoint*0x400;junction_nodes[endpoint]=at
  w32(at+0x2944,points);w32(at+0x2948,points+12*len(node['points']));w32(at+0x2a3c,tags)
  for i,p in enumerate(node['points']):floats(points+12*i,p)
  for i,key in enumerate(node['edgeRoadKeys']):w32(tags+8*i,key)
 full_start={'piece':r32(CURSOR+0x28),'parameter':0};full_end={'piece':r32(CURSOR+0x24),'parameter':1};write_marker(START,full_start);write_marker(END,full_end)
 side=struct.unpack('<I',struct.pack('<f',row['options']['side']))[0];call(0x868f40,CURSOR,ROAD,START,END,side)
 requested={'start':marker(START),'end':marker(END)};result=range_block(full_start,full_end,requested['start'],requested['end'],True)
 return {'requested':requested,'rangeWalk':result}
def nodes_for(length,key=0):return [{'points':[[-12,-21,3],[20,-9,40],[7,18,5],[-9,26,-40]],'edgeRoadKeys':[99,key,99,99]},{'points':[[length-9,-17,100],[length+16,-7,-20],[length+23,11,200],[length-4,29,0]],'edgeRoadKeys':[99,key,99,99]}]
junction_cases=[]
for count in [1,2]:
 for side in [-1,0,1]:
  for mode in ['both','start','end','none','nomatch','multi','wrap','empty']:
   row=base(count);row['options']['side']=side;row['roadKey']=0;row['junctions']=nodes_for(count*100)
   if mode=='start':row['junctions'][1]=None
   elif mode=='end':row['junctions'][0]=None
   elif mode=='none':row['junctions']=[None,None]
   elif mode=='nomatch':
    for node in row['junctions']:node['edgeRoadKeys']=[99]*4
   elif mode=='multi':
    for node in row['junctions']:node['edgeRoadKeys']=[0]*4
   elif mode=='wrap':
    for node in row['junctions']:node['edgeRoadKeys']=[0,99,99,99]
   elif mode=='empty':row['junctions']=[{'points':[],'edgeRoadKeys':[]},None]
   row['expectedEdge']=run(row)['edge'];row['expected']=junction_case(row);junction_cases.append(row)
for key in [37,0xffffffff]:
 row=base();row['roadKey']=key;row['junctions']=nodes_for(100,key);row['expectedEdge']=run(row)['edge'];row['expected']=junction_case(row);junction_cases.append(row)
for prior in [r for r in cases if r['expected'].get('frontage') and len(r['transport']['segments'])>1][-8:]:
 row=json.loads(json.dumps({k:v for k,v in prior.items() if k!='expected'}));row['roadKey']=0;row['junctions']=nodes_for(100);row['expectedEdge']=prior['expected']['edge'];row['expected']=junction_case(row);junction_cases.append(row)
junction_header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00868f40','00624b10','008b90e0','006f4ed7..006f5127','006f40d0'],'scope':'Original junction polygon/tag traversal, side/endpoint vertex selection, planar inset and arc lookup, then caller normalization/section scheduling and drivers. Collector inputs/interfaces as before; original road-end node resolver supplied as two explicit junction records. Junction polygon production/road-node resolution, persistent allocation and live input are not executed here.'}
text=json.dumps(junction_header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in junction_cases)+'\n  ]\n}\n';args.junctions_out.parent.mkdir(parents=True,exist_ok=True);args.junctions_out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeJunctionCases':len(junction_cases),'fixture':str(args.junctions_out)}))
