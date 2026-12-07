"""Bounded saved-executable checks for source geometry, private paths and waits."""
import argparse,hashlib,itertools,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-unit-attachment.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x40000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;CORE=H+0x800;CVT=H+0xc00;OWNER=H+0x1000;COMMON=H+0x1400;ACTOR=H+0x3000;SOURCE=H+0x4000;ROWS=H+0x5000;WAIT=H+0x6000;UPDATES=H+0x6400
SCENE=H+0x10000;GRAPH=SCENE+4;SLOTS=H+0x12000;PATHS=H+0x12400;META=H+0x12800;NODES=H+0x12c00;SAMPLES=H+0x13400;STYLES=H+0x1a000;UNIT=H+0x1b000;SINK=H+0x1b400;REG=H+0x1b800;RVT=H+0x1bc00;PVT=H+0x1c000;PROPS=H+0x1c400;KIND=H+0x1c800
STOP=0x40000000;S=0x10008000;ID=2;C=COMMON+ID*0x5c
REF=STOP+0x10;RESOLVE=0x6d1fc0;GETSTATE=0x7302e0;GETSINK=STOP+0x20;CONNECTION=STOP+0x30;PROP=STOP+0x40;MEMMOVE=STOP+0x50;ACTORGET=0x728e30;RESIZE=0x730440
row={};calls=[];props={};case_mode='path'
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def actor_at(identity):return ACTOR if identity==ID else H+0x8000+identity*0x200
def queue_at(path,direction):return H+0x16000+(path*2+direction)*0x400
def queue_words(path,direction):
 at=ROWS+path*36+direction*16;return [list(struct.unpack('<5I',u.mem_read(ptr,20)))for ptr in range(rd(at),rd(at+4),20)]
def allocate_rows(count):
 old=(rd(SOURCE+4)-rd(SOURCE))//36
 for path in range(old,count):
  for direction in [0,1]:
   at=ROWS+path*36+direction*16;buf=queue_at(path,direction);w(at,buf);w(at+4,buf);w(at+8,buf+0x400)
  w(ROWS+path*36+32,-1)
 w(SOURCE+4,ROWS+count*36)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==REF:
  out,identity=args(2);assert identity==4;w(out,4);w(out+4,123);calls.append(['reference',4]);value=out;pop=2
 elif at==RESOLVE:
  ref,definition,instance=args(3);assert [rd(ref),rd(ref+4),definition,instance]==[4,123,77,9];calls.append(['scene',[4,123],77,9]);value=SCENE if row.get('sceneExists',True)else 0;pop=3
 elif at==GETSTATE:assert rd(args(1)[0])==4;calls.append(['source',4]);value=SOURCE;pop=1
 elif at==GETSINK:assert args(1)==[3];calls.append(['sink',3]);value=SINK;pop=1
 elif at==CONNECTION:
  key=args(1)[0];assert key in [11,22,33,0x664fd4bd];value={11:4,22:-1,33:3,0x664fd4bd:row.get('specialType',4)}[key];calls.append(['connection',key]);pop=1
 elif at==PROP:
  key,out=args(2);assert uc.reg_read(UC_X86_REG_ECX)==PROPS;prop=props.get(key);pop=2
  if prop is not None:w(out,prop);value=1
 elif at==0x730b00:
  if not row.get('stubPath'):return
  typ,graph,identity,source,actor,mode,prepare=args(7);typ=typ if typ<0x80000000 else typ-0x100000000;assert [graph,identity,source,actor]==[GRAPH,ID,SOURCE,ACTOR];calls.append(['path',typ,mode,bool(prepare)]);value=row.get('customWorks',True)if typ!=row.get('defaultType',3)else row.get('defaultWorks',True);pop=7
 elif at==RESIZE:count=args(1)[0];assert uc.reg_read(UC_X86_REG_ECX)==SOURCE;allocate_rows(count);pop=1
 elif at==ACTORGET:
  identity=si(args(1)[0]);assert identity in row['actors'];calls.append(['actor',identity]);value=actor_at(identity);pop=1
 elif at==MEMMOVE:
  destination,source,count=args(3);uc.mem_write(destination,bytes(uc.mem_read(source,count)));value=destination
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [REF,RESOLVE,GETSTATE,GETSINK,CONNECTION,PROP,0x730b00,RESIZE,ACTORGET,MEMMOVE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
graph=dict(paths=[dict(nodes=[0,1],tangents=[-1,-1],nodeRecord=0),dict(nodes=[2,3],tangents=[-1,-1],nodeRecord=1),dict(nodes=[4,5],tangents=[-1,-1],nodeRecord=2)],nodePositions=[[0,0,0],[120,0,0],[0,10,0],[120,10,0],[0,20,0],[120,20,0]],tangentCount=0,tangents=[],pathBindings=[dict(connectionType=3,entryPath=0,exitPath=1),dict(connectionType=4,entryPath=1,exitPath=2),dict(connectionType=3,entryPath=2,exitPath=0)])
def setup(input_row):
 global row,calls,props
 row=input_row;calls=[];props={};u.mem_write(H,bytes(0x40000));w(H,VT);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x84,REF);w(H+0x48,REG);w(REG,RVT);w(RVT+0xbc,GETSINK);w(RVT+0x9c,CONNECTION);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0x1c8,row.get('defaultType',3));w(H+0x30,row.get('identity30',0x54abdf8c));w(H+0xa8,STYLES);w(VT+0x134,0x83b780);w(VT+0x13c,0x730b00)
 w(0xcee3a0,MEMMOVE);w(0xe7ad80,row.get('seed',1));w(SOURCE,ROWS);w(SOURCE+4,ROWS);w(SOURCE+8,ROWS+36*3);allocate_rows(row.get('initialRows',3))
 w(SOURCE+0x20,WAIT);w(SOURCE+0x24,WAIT+4*len(row.get('waiting',[])));w(SOURCE+0x28,WAIT+256)
 for i,identity in enumerate(row.get('waiting',[])):w(WAIT+i*4,identity)
 w(H+0x24c,UPDATES);w(H+0x250,UPDATES);w(H+0x254,UPDATES+256)
 for path in range(row.get('initialRows',3)):
  w(ROWS+path*36+32,row.get('ownerTypes',[-1,7,-1])[path])
  for direction in [0,1]:
   at=ROWS+path*36+direction*16;values=row.get('queues',{}).get(str(path*2+direction),[]);w(at+4,queue_at(path,direction)+20*len(values))
   for i,values_row in enumerate(values):u.mem_write(queue_at(path,direction)+20*i,struct.pack('<5I',*values_row))
 w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+12);w(GRAPH+0x7c,PATHS);w(GRAPH+0xc0,SLOTS);w(GRAPH+0xc4,SLOTS+12);w(GRAPH+0xd0,META);w(GRAPH+0x20,NODES);w(GRAPH+0x44,0);w(SCENE+0x108c,SAMPLES)
 for path,definition in enumerate(graph['paths']):u.mem_write(PATHS+path*28,struct.pack('<7i',*definition['nodes'],-1,-1,0,0,definition['nodeRecord']));u.mem_write(SAMPLES+path*40,struct.pack('<10f',*[12*(i+1)for i in range(10)]))
 for i,point in enumerate(graph['nodePositions']):u.mem_write(NODES+i*12,struct.pack('<3f',*point))
 for i,binding in enumerate(graph['pathBindings']):u.mem_write(META+i*24,struct.pack('<6i',binding['connectionType'],binding['entryPath'],binding['exitPath'],0,0,0))
 w(STYLES+3*32+4,row.get('laneCount',3));w(STYLES+4*32+4,row.get('laneCount',3));w(UNIT,77);w(UNIT+0x2ac,9);w(UNIT+8,PROPS if row.get('properties')is not None else 0);w(PROPS,PVT);w(PVT+0x28,PROP);w(SINK+8,99);w(KIND,0x5dfe4d8c)
 for i,(key,prop)in enumerate((row.get('properties')or{}).items()):
  if prop is None:continue
  at=H+0x20000+i*0x1000;props[int(key)]=at;w(at+0x10,prop['flags']|(prop['type']<<16));values=prop['value'];w(at,at+0x20);w(at+8,len(values))
  for j,keyvalue in enumerate(values):u.mem_write(at+0x20+j*12,struct.pack('<3I',*keyvalue))
 w(ACTOR+0x40,row.get('flags',0x2c000000));w(ACTOR+0x48,77);w(ACTOR+0x4c,4);w(ACTOR+0x50,123);w(ACTOR+0x54,9);w(ACTOR+0x60,-1);wf(ACTOR+0x16c,row.get('extent',4.135371));wf(ACTOR+0x170,-1.770421);wf(ACTOR+0x19c,.25);u.mem_write(ACTOR+0x1d0,bytes([5,6,7]));u.mem_write(ACTOR+0x9c,struct.pack('<h',19));u.mem_write(ACTOR+0x1cc,struct.pack('<h',21));u.mem_write(ACTOR+4,struct.pack('<12f',*([-42]*12)))
 w(C+0x30,3);w(C+0x34,5);w(C+0x38,99);u.mem_write(C+0x3c,struct.pack('<3f',9,8,7))
 for identity,other in row.get('actors',{}).items():
  wf(actor_at(identity)+0x170,other['field170']);u.mem_write(actor_at(identity)+0x1d2,bytes([other['laneByte']]))
def execute(address,args):
 for i,value in enumerate([STOP]+args):w(S+4*i,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H)
 try:u.emu_start(address,STOP,count=50000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original unit-path routine did not finish')
 words=list(struct.unpack('<12f',u.mem_read(ACTOR+4,48)));count=(rd(SOURCE+4)-ROWS)//36
 return dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),calls=calls,kind=rd(KIND),randomWord=rd(0xe7ad80),actor=dict(flags=rd(ACTOR+0x40),sourceDefinition48=rd(ACTOR+0x48),sourceReference=[rd(ACTOR+0x4c),rd(ACTOR+0x50)],sourceInstance54=rd(ACTOR+0x54),sourceWaitPath9c=struct.unpack('<h',u.mem_read(ACTOR+0x9c,2))[0],connectionType1cc=struct.unpack('<h',u.mem_read(ACTOR+0x1cc,2))[0],laneBias=rf(ACTOR+0x19c),laneBytes=list(u.mem_read(ACTOR+0x1d0,3)),curve=[[words[axis*4+i]for axis in range(3)]for i in range(4)]),common=dict(queueIdentity=si(C+0x38),position=list(struct.unpack('<3f',u.mem_read(C+0x3c,12)))),source=dict(pathRows=[dict(queues=[queue_words(path,0),queue_words(path,1)],ownerType=si(ROWS+path*36+32))for path in range(count)],waiting=[si(ptr)for ptr in range(WAIT,rd(SOURCE+0x24),4)]),waitingUpdates=[si(ptr)for ptr in range(UPDATES,rd(H+0x250),4)])
def keyprop(values,flags=16,typ=32):return dict(type=typ,flags=flags,value=[[n,0,0]for n in values])
def packed(parameter,identity):return [struct.unpack('<I',struct.pack('<f',parameter))[0]]*4+[identity&0xffffffff]
path_cases=[];rng=random.Random(0x730b00729310)
for i in range(256):
 initial=0 if i%9==0 else 3;actors={identity:dict(field170=f(rng.choice([-4,-1.77,0,4])),laneByte=rng.choice([0,1,2,255]))for identity in range(3,8)}
 queues={str(path*2+direction):[packed(rng.choice([0,.01,.04,.5,.97,1]),rng.choice([-1,ID,3,4,5,6,7]))for j in range(rng.randrange(5))]for path in range(3)for direction in [0,1]}
 item=dict(connectionType=rng.choice([-1,3,4,9]),defaultType=3,identity30=rng.choice([0x54abdf8c,0xcad37bd0]),specialType=rng.choice([4,9]),mode=i%2,prepare=i%7!=0,sceneExists=i%11!=0,seed=rng.choice([1,7,0xffffffff]),extent=f(rng.choice([0,1,4.135371,120,130])),laneCount=rng.choice([0,1,3,129]),initialRows=initial,waiting=rng.choice([[],[ID],[8,ID,9]]),flags=rng.choice([0,0x2c000000,0xffffffff]),ownerTypes=[-1,7,-1],queues=queues,actors=actors)
 setup(item);path_cases.append(dict(input=item,expected=execute(0x730b00,[item['connectionType'],GRAPH,ID,SOURCE,ACTOR,item['mode'],int(item['prepare'])])))
for mode in [0,1,2]:
 item=dict(connectionType=3,defaultType=3,mode=mode,prepare=False,initialRows=0,actors={});setup(item);path_cases.append(dict(input=item,expected=execute(0x730b00,[3,GRAPH,ID,SOURCE,ACTOR,mode,0])))
geometry=[]
for sinks,types,kinds,mode,custom,default in itertools.product([[99],[88,99],[99,99]],[[11],[22],[11,33]], [None,[0x01994745],[0x8d31b469],[0x5dfe4d8c]], [0,1], [False,True],[False,True]):
 item=dict(properties={str(0xcffe03d):keyprop(sinks),str(0xcfec186):keyprop(types),str(0xd1a7636):keyprop(kinds)if kinds is not None else None},stubPath=True,customWorks=custom,defaultWorks=default,defaultType=3,mode=mode,prepare=True,actors={});setup(item);geometry.append(dict(input=item,expected=execute(0x840a20,[KIND,UNIT,ID,4,3,mode,1,ACTOR])))
for missing in [0xcffe03d,0xcfec186]:
 for invalid in [None,keyprop([99],flags=0),keyprop([99],flags=32),keyprop([99],typ=13)]:
  item=dict(properties={str(0xcffe03d):keyprop([99]),str(0xcfec186):keyprop([11]),str(missing):invalid},stubPath=True,defaultType=3,mode=1,prepare=False,actors={});setup(item);geometry.append(dict(input=item,expected=execute(0x840a20,[KIND,UNIT,ID,4,3,1,0,ACTOR])))
composed=[]
for mode,waiting,scene in itertools.product([0,1],[False,True],[False,True]):
 item=dict(properties={str(0xcffe03d):keyprop([99]),str(0xcfec186):keyprop([11]),str(0xd1a7636):keyprop([0x5dfe4d8c])},defaultType=3,mode=mode,prepare=True,initialRows=3,sceneExists=scene,actors={3:dict(field170=-4,laneByte=2)},queues={str(path*2+direction):[packed(.98,3)]if waiting else[]for path in range(3)for direction in [0,1]});setup(item);composed.append(dict(input=item,expected=execute(0x840a20,[KIND,UNIT,ID,4,3,mode,1,ACTOR])))
result=dict(format=1,routines=['00840a20','00730b00','00729310','00727ac0','007262e0'],unhookedRoutines=['00431bf0','0060a370','006c4f50','006c5060','00928fe0','007270f0','00729310','00727ac0','007262e0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,graph=graph,waitingZ=dict(address='00d26b24',value=rf(0xd26b24)),scope='Full source geometry dispatch and private-path admission, including real lane intervals, native enqueue/wait/remove and curve construction. Explicit scene/reference/registry lookups, typed properties and preallocated vector storage. Path-row vector growth supplies the verified 00725080 logical defaults. Geometry-only cases intercept path admission; eight composed cases execute both. Directional motion scope is 0/1, with non-prepared mode 2 checked separately. No live City attachment or traffic claim.',pathCases=path_cases,geometryCases=geometry,composedCases=composed)
case_keys=[key for key in result if key.endswith('Cases')];text=json.dumps({**result,**{key:[]for key in case_keys}},indent=2)
for key in case_keys:text=text.replace('"'+key+'": []','"'+key+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in result[key])+'\n  ]')
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print({key:len(result[key])for key in case_keys})
