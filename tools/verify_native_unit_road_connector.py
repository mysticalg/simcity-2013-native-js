"""Execute original generated-driveway control, geometry and frame composition."""
import argparse,copy,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_XMM0
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-road-connector.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text(encoding='utf-8'))['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
original,stamp,chain,name,first=struct.unpack_from('<5I',rdata,0xdd4ee8-0xcee000);slot=0xcee5dc;entry=struct.unpack_from('<I',rdata,original+0x400000-0xcee000+(slot-0x400000-first))[0];import_name=rdata[entry+0x400000-0xcee000+2:].split(b'\0')[0].decode()
if import_name!='__libm_sse2_asin':raise ValueError('Unexpected native connector math import')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;REG=H+0x400;RVT=H+0x800;LIB=H+0xc00;DEFS=H+0x2000;DEF=DEFS+0x88;UNIT=H+0x3000;BUILDER=H+0x4000;BVT=H+0x4400;GRAPH=H+0x5000;PATHS=H+0x6000;NODES=H+0x6400;TANGENTS=H+0x6800;META=H+0x6c00;SLOTS=H+0x7000;ROADDEF=H+0x7400;BUCKETS=H+0x7800;SENTINEL=H+0x7c00;PLACEMENT=H+0x8000;PAIR=H+0x9000;PINPUT=H+0xa000;FINPUT=H+0xa400;OUT=H+0xa800
STOP=0x40000000;TYPE=STOP+0x10;WIDTH=STOP+0x20;CREATE=STOP+0x30;FINALIZE=STOP+0x40;S=0x10008000
row={};calls=[];mode='connector';f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def vec(at):return list(struct.unpack('<3f',u.mem_read(at,12)))
def put_frame(at,value):u.mem_write(at,struct.pack('<HH13f',value['flags'],value['revision'],*value['position'],value['scale'],*value['axes']))
def get_frame(at):
 flags,revision,*values=struct.unpack('<HH13f',u.mem_read(at,56));return dict(flags=flags,revision=revision,position=values[:3],scale=values[3],axes=values[4:])
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==TYPE:assert args(1)==[0x03106c2e];calls.append(['connection',0x03106c2e]);value=row['connectionType'];pop=1
 elif at==WIDTH:assert args(1)==[2];calls.append(['roadDefinition',2]);value=ROADDEF;pop=1
 elif at==0x6382e0:value=LIB # actual global access; pushed definition index is consumed by next callee
 elif at==0x6d94b0:
  assert args(1)==[1];calls.append(['definition',1]);return # run actual fixed-stride definition lookup
 elif at==0x7e6250:
  out,key=args(2);assert rd(key)==0x7777;calls.append(['placement',0x7777]);w(out,PLACEMENT if row.get('placementExists',True)else SENTINEL);value=out;pop=2
 elif at==0x610040:
  point,path,param,radius,mask,null,zero,flag=args(8);assert [null,zero,flag]==[0,0,1]and all(rd(mask+4*i)==0 for i in range(8));calls.append(['nearest',vec(point),struct.unpack('<f',struct.pack('<I',radius))[0]]);pop=8;value=row['hit']is not None
  if value:w(path,0);u.mem_write(param,struct.pack('<f',row['hit']['parameter']))
 elif at==0xa970be:
  operand=struct.unpack('<d',struct.pack('<Q',uc.reg_read(UC_X86_REG_XMM0)&0xffffffffffffffff))[0];assert operand==struct.unpack_from('<d',rdata,0xd25868-0xcee000)[0];uc.reg_write(UC_X86_REG_XMM0,struct.unpack('<Q',struct.pack('<d',math.asin(operand)))[0])
 elif at==CREATE:
  typ,count,points,creation,side,out=args(6);typ=typ if typ<0x80000000 else typ-0x100000000;calls.append(['create',typ,[vec(points+i*12)for i in range(count)],creation,side]);assert count in [2,3];pop=6
  for i in range(count-1):w(out+i*4,10+i)
 elif at==FINALIZE:calls.append(['finalize',args(1)[0]]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [TYPE,WIDTH,0x6382e0,0x6d94b0,0x7e6250,0x610040,0xa970be,CREATE,FINALIZE]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def execute(address,this,args):
 for i,value in enumerate([STOP]+args):w(S+4*i,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,this)
 try:u.emu_start(address,STOP,count=50000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original connector helper did not finish')
 return u.reg_read(UC_X86_REG_EAX)
def setup(input_row):
 global row,calls
 row=input_row;calls=[];u.mem_write(H,bytes(0x20000));defaults=row['defaults'];u.mem_write(0xfe40bc,struct.pack('<3f',*defaults['origin']));u.mem_write(0xdfebe8,struct.pack('<9f',*defaults['axes']));put_frame(0xe07ba8,row.get('defaultPlacement',row['placement']));put_frame(PINPUT,row['placement']);put_frame(FINPUT,row['unitFrame'])
def make_frame(index,flags=None):
 angle=index*.173;c=f(math.cos(angle));s=f(math.sin(angle));return dict(flags=[0,2,14][index%3]if flags is None else flags,revision=index%65536,position=[f(index*.31),f(-index*.73),f(index*.11)],scale=[.5,1,2,-1][index%4],axes=[c,s,0,-s,c,0,0,0,1])
defaults=dict(origin=[0.,0.,0.],axes=[1.,0.,0.,0.,1.,0.,0.,0.,1.]);frames=[]
for index in range(192):
 item=dict(defaults=copy.deepcopy(defaults),placement=make_frame(index),unitFrame=make_frame(index+5));
 if index%7==0:item['defaults']['origin']=[f(1.2),f(-3.4),f(5.6)]
 if index%9==0:item['placement']=dict(item['placement'],flags=0,position=list(item['defaults']['origin']),scale=1)
 if index%11==0:item['unitFrame']=dict(item['unitFrame'],flags=0,position=list(item['defaults']['origin']),scale=1)
 setup(item);execute(0x6c53c0,PAIR,[]);execute(0x4bb9d0,PAIR,[PINPUT]);execute(0x7e6120,PAIR,[FINPUT]);frames.append(dict(input=item,expected=dict(placementFrame=get_frame(PAIR),worldFrame=get_frame(PAIR+56))))
graph=dict(paths=[dict(nodes=[0,1],tangents=[0,1],nodeRecord=0)],nodePositions=[[-100.,0.,0.],[100.,0.,0.]],tangentCount=2,tangents=[[200.,0.,0.],[200.,0.,0.]],nodeKinds=[2],pathSlots=[0])
connectors=[]
for index in range(160):
 identity=dict(flags=14,revision=0,position=[0.,0.,0.],scale=1.,axes=defaults['axes']);unit=make_frame(index+10);unit['flags']=14
 item=dict(defaults=copy.deepcopy(defaults),placement=make_frame(index+3),unitFrame=unit,defaultPlacement=identity,placementExists=index%7!=0,width=f(24+index%3*12),depth=f(48+index%3*24),connectionType=3 if index%13 else -1,roadWidth=f([0,12,24,48,-24][index%5]),hit=None if index%6==0 else dict(segmentIndex=0,parameter=f([0,.25,.5,.75,1][index%5])),graph=copy.deepcopy(graph))
 if index<12:
  item['placement']=identity;item['unitFrame']=dict(identity,position=[0.,-80.,0.]);item['graph']['nodePositions']=[[-100.,0.,[0,1,20,100000][index%4]],[100.,0.,[0,1,20,100000][index%4]]];item['hit']=dict(segmentIndex=0,parameter=.5);item['roadWidth']=24.;item['width']=24.;item['depth']=48.
 else:
  z=[0.,10.,100.,-50.][index%4];item['graph']['nodePositions']=[[-100.,0.,z],[100.,0.,z]]
  if index%4==1:item['graph']['nodePositions'][1]=[100.,30.,z+8];item['graph']['tangents']=[[180.,120.,60.],[240.,-80.,-40.]]
 if index%17==0:item['defaults']['origin']=[f(.1),f(-.2),f(.3)]
 if index in [12,13]:
  item.update(placement=identity,unitFrame=dict(identity,position=[0.,-24.,8.]),hit=dict(segmentIndex=0,parameter=.5),depth=48.,graph=copy.deepcopy(graph));item['defaults']['origin']=[f(.1),f(-.2),f(.3)]
 if index in [14,15,16]:
  coefficient=f(math.asin(struct.unpack_from('<d',rdata,0xd25868-0xcee000)[0]));height=f(68*coefficient);bits=struct.unpack('<I',struct.pack('<f',height))[0]+index-15;height=struct.unpack('<f',struct.pack('<I',bits))[0]
  item.update(defaults=copy.deepcopy(defaults),placement=identity,unitFrame=dict(identity,position=[0.,-80.,0.]),hit=dict(segmentIndex=0,parameter=.5),depth=48.,roadWidth=24.,graph=copy.deepcopy(graph));item['graph']['nodePositions']=[[-100.,0.,height],[100.,0.,height]]
 setup(item);w(H+0x10,REG);w(REG,RVT);w(RVT+0x9c,TYPE);w(RVT+0x98,WIDTH);w(LIB+0x908,DEFS);u.mem_write(DEF+0x18,struct.pack('<f',item['width']));u.mem_write(DEF+0x20,struct.pack('<f',item['depth']));w(DEF+0x68+4,BUCKETS);w(DEF+0x68+8,1);w(BUCKETS+4,SENTINEL);put_frame(PLACEMENT+4,item['placement']);w(UNIT,1);w(UNIT+0x2a8,0x7777);put_frame(UNIT+0x24,item['unitFrame']);w(BUILDER,BVT);w(BVT+4,CREATE);w(BVT+12,FINALIZE);w(H+0x148,GRAPH);w(GRAPH+0x7c,PATHS);w(GRAPH+0x20,NODES);w(GRAPH+0x44,2);w(GRAPH+0x48,TANGENTS);w(GRAPH+0xd0,META);w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+4);w(GRAPH+0xc0,SLOTS);w(GRAPH+0xc4,SLOTS+4);u.mem_write(PATHS,struct.pack('<7i',0,1,0,1,0,1,0));w(META,2);u.mem_write(ROADDEF+12,struct.pack('<f',item['roadWidth']))
 for i,point in enumerate(item['graph']['nodePositions']):u.mem_write(NODES+i*12,struct.pack('<3f',*point))
 for i,tangent in enumerate(item['graph']['tangents']):u.mem_write(TANGENTS+i*12,struct.pack('<3f',*tangent))
 execute(0x6c9550,H,[UNIT,BUILDER,0x03106c2e]);connectors.append(dict(input=item,expected=dict(calls=calls)))
result=dict(format=1,routines=['006c9550','007e4850','007e4f20','006c53c0','007e6620','007e6120','004bb9d0','00504030','0040d0c0','006c8a40'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,mathImport=dict(descriptor='00dd4ee8',thunk='00cee5dc',module='MSVCR90.dll',name=import_name,argument=struct.unpack_from('<d',rdata,0xd25868-0xcee000)[0]),scope='Complete original connector control and geometry, with actual footprint, placement selection/assignment, inverse/compose frames, curve construction/evaluation and side offset. Explicit registries, placement-map lookup, nearest-road result, graph mutation consumers and initialized global values. Imported __libm_sse2_asin supplied by host math after verifying the captured import descriptor. Globals are explicit test inputs, NOT claimed captured runtime defaults. No City actors or traffic claim.',frameCases=[],connectorCases=[])
text=json.dumps(result,indent=2)
for key,rows in [('frameCases',frames),('connectorCases',connectors)]:text=text.replace('"'+key+'": []','"'+key+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in rows)+'\n  ]')
a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Compared',len(frames),'complete entry-frame compositions and',len(connectors),'complete original road connectors')
