"""Compare actor attributes/sink configuration with captured original instructions.

Read-only code execution in private emulated memory. Does not attach a process,
write the installation, or claim synthetic fixtures are a live city's state.
"""
import argparse, hashlib, json, struct
from collections import deque
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--receipt',required=True,type=Path)
p.add_argument('--rdata',required=True,type=Path)
p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-actor-initialization.json')
a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'))
code=Path(receipt['dump']).read_bytes(); original=Path(receipt['module']).read_bytes(); rdata=a.rdata.read_bytes()
exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if (hashlib.sha256(original).hexdigest(),hashlib.sha256(code).hexdigest(),hashlib.sha256(rdata).hexdigest())!=(exe_sha,code_sha,rdata_sha):raise ValueError('Unsupported original executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
P=0x30000000;HANDLER=P;HVT=P+0x400;CORE=P+0x800;CVT=P+0xc00;REG=P+0x1000;RVT=P+0x1400;HOLDER=P+0x1800;COMMON=P+0x2000;SHAPES=P+0x3000;BASE=P+0x4000;BVT=P+0x4400;ACTOR=P+0x4800;SINK=P+0x4c00;PROPS=P+0x5000;PVT=P+0x5400;TX=P+0x6000;BINS=P+0x6400;RES=P+0x6800;SERVICE=P+0x7000;S=0x10008000;STOP=0x40000000
GETREF=STOP+0x20;RESOLVE=STOP+0x40;GETBASE=STOP+0x60;RESET=STOP+0x80;GETSINK=STOP+0xa0;GETPROP=STOP+0xc0;GETTX=STOP+0xe0;GETRES=STOP+0x100;GETSCENE=0x6382a0;GETNOTIFY=0x638310;VISUAL=0x6804a0;NOTIFY=0x69c410
GETUNIT=STOP+0x120;GETENTRY=STOP+0x140;RESOLVEENTRY=STOP+0x160;GETCAR=0x728e30;SETENTRY=0x684a30;UNIT=P+0xa000;ENTRY=P+0xa400
state={};recent=deque(maxlen=24)
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def fl(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def flow(*values):
 if state.get('flow')is not None:state['flow'].append(list(values))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);count=0;value=0;args=lambda n:[rd(sp+4+i*4)for i in range(n)]
 if at==GETREF:
  out,identity=args(2);assert identity==state['id'];w(out,identity);w(out+4,state['stamp']);count=2;flow('reference',identity)
 elif at==RESOLVE:count=1;value=state['id']if state['valid']else-1;flow('resolve',state['id'])
 elif at==GETBASE:assert args(1)==[state['id']];count=1;value=BASE;flow('base',state['id'])
 elif at==RESET:
  assert uc.reg_read(UC_X86_REG_ECX)==BASE;state['reset']+=1
  u.mem_write(BASE+0x34,struct.pack('<fff',0,0,0));flow('reset')
 elif at==GETSINK:
  assert args(1)==[state['sinkIndex']];count=1;value=SINK;state['sinkQueries']+=1;flow('sink',state['sinkIndex'])
 elif at==GETPROP:
  key,out=args(2);count=2;state['queries'].append(key);flow('property',key)
  if key in state['addresses']:w(out,state['addresses'][key]);value=1
 elif at==GETTX:assert args(1)==[state['id']];count=1;value=TX;flow('transaction',state['id'])
 elif at==GETUNIT:assert args(1)==[TX+8];count=1;value=0 if state.get('unitMissing')else UNIT;flow('unit',state['id'],8)
 elif at==GETENTRY:
  count=1;value=ENTRY;w(ENTRY+4,PROPS);flow('entryProperties',si(sp+4))
 elif at==RESOLVEENTRY:assert args(1)==[0x77];count=1;value=state['overrideEntry'];flow('entry',0x77)
 elif at==GETCAR:assert rd(args(1)[0])==state['id'];count=1;value=ACTOR;flow('actor',state['id'])
 elif at==SETENTRY:count=2;flow('scene',si(sp+4),si(sp+8))
 elif at==GETRES:
  index=args(1)[0];count=1;state['resourceQueries'].append(index);w(RES+8,state['resourceIds'][index]);value=RES
 elif at in [GETSCENE,GETNOTIFY]:value=SERVICE
 elif at==VISUAL:
  assert uc.reg_read(UC_X86_REG_ECX)==SERVICE
  state['visual'].append([si(sp+4),si(sp+8),rd(sp+12)]);count=3;flow('visual',si(sp+4),si(sp+8),rd(sp+12))
 elif at==NOTIFY:
  assert uc.reg_read(UC_X86_REG_ECX)==SERVICE+0x1a60
  state['notify'].append([si(sp+4),si(sp+8)]);count=2;flow('notify',si(sp+4),si(sp+8))
 else:raise AssertionError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+count*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETREF,RESOLVE,GETBASE,RESET,GETSINK,GETPROP,GETTX,GETRES,GETSCENE,GETNOTIFY,VISUAL,NOTIFY,GETUNIT,GETENTRY,RESOLVEENTRY,GETCAR,SETENTRY]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
u.hook_add(UC_HOOK_CODE,lambda uc,at,size,data:recent.append(at))
def setup(identity=7):
 u.mem_write(P,bytes(0x20000));w(HANDLER,HVT);w(HANDLER+0xc,HOLDER);w(HOLDER+0x14,COMMON);w(HANDLER+0x44,CORE);w(HANDLER+0x48,REG);w(HANDLER+0x158,SHAPES)
 w(CORE,CVT);w(CVT+0x1d8,GETREF);w(CVT+0x1dc,RESOLVE);w(CVT+0x1d4,GETTX);w(REG,RVT);w(RVT+0xbc,GETSINK);w(RVT+0x54,GETRES);w(HVT+0x64,GETBASE);w(BASE,BVT);w(BVT,RESET);w(SINK+4,PROPS);w(SINK+8,0x9abcdef0);w(PROPS,PVT);w(PVT+0x28,GETPROP)
 state.clear();state.update(id=identity,stamp=0,valid=True,reset=0,sinkIndex=3,sinkQueries=0,queries=[],addresses={},resourceIds={},resourceQueries=[],visual=[],notify=[])
 return COMMON+identity*0x5c
def execute(address,args):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER)
 try:u.emu_start(address,STOP,count=100000)
 except Exception:print('Failed',hex(address),'at',hex(u.reg_read(UC_X86_REG_EIP)),[hex(x)for x in recent]);raise
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original actor initialization did not finish')
attributes=[]
for identity in [0,1,7]:
 for stamp,valid in [(0,True),(2,True),(0xffffffff,False)]:
  for entry in [-1,0,1]:
   for shape in [[1,0,2,0],[12,2,.1,.2],[.25,.5,0,0],[1e8,10,1e-8,1e-8]]:
    common=setup(identity);state.update(stamp=stamp,valid=valid);w(common+0x34,entry);u.mem_write(BASE+0x34,struct.pack('<fff',-9,-8,-7))
    if entry>=0:u.mem_write(SHAPES+entry*0x3c,struct.pack('<4f',*shape))
    execute(0x83c760,[identity,0xffffffff])
    attributes.append(dict(id=identity,stamp=stamp,valid=valid,entry=entry,shape=[fl(SHAPES+max(entry,0)*0x3c+i*4)for i in range(4)],expected=dict(attribute34=fl(BASE+0x34),attribute38=fl(BASE+0x38),inverse38=fl(BASE+0x3c),reset=state['reset'])))
def property_write(key,value):
 at=P+0x8000+len(state['addresses'])*0x80;state['addresses'][key]=at;w(at+0x10,value['flags']|(value['type']<<16));data=value['value']
 if value['flags']&0x30:w(at,at+0x20);w(at+0x14,1);at+=0x20;data=data[0]
 if isinstance(data,list):u.mem_write(at,struct.pack('<3I',*data))
 else:w(at,data)
sink_cases=[]
for mode in ['absent','remaining','amount','zero-first','missing-resource','wrong-type','null-properties']:
 for storage in [0,0x10,0x20]:
  for value in [0,1,2,255]:
   for prior in [0,255]:
    common=setup();w(common+0x30,3);w(common+0x34,2);u.mem_write(ACTOR+0x1d4,bytes([prior]));props={};bins=[dict(index=1,amount=2,capacity=10),dict(index=2,amount=4,capacity=8)]
    state['resourceIds']={1:0x123,2:0x456}
    if mode!='absent':
     for key in [0xf111376,0xd96aec4,0xe38c23f,0xe576bb5,0xf692473,0x10808687]:props[key]=dict(type=9 if mode=='wrong-type'else 1,flags=storage,value=[value]if storage else value)
     key=0xf8f42d1 if mode in ['remaining','missing-resource','wrong-type']else 0xf8f86c5
     resource=0x999 if mode=='missing-resource'else 0x456;ref=[resource,0,0]
     props[key]=dict(type=9 if mode=='wrong-type'else 32,flags=storage,value=[ref]if storage else ref)
     if mode=='zero-first':props[0xf8f42d1]=dict(type=32,flags=0,value=[0,0,0])
    if mode=='null-properties':w(SINK+4,0);props={}
    for key,prop in props.items():property_write(key,prop)
    w(TX+0x1c,BINS);w(TX+0x20,BINS+len(bins)*12)
    for i,bin in enumerate(bins):u.mem_write(BINS+i*12,struct.pack('<iii',bin['index'],bin['amount'],bin['capacity']))
    execute(0x71e650,[ACTOR,common,7])
    sink_cases.append(dict(mode=mode,properties={str(key):prop for key,prop in props.items()},bins=bins,resourceIds=state['resourceIds'],prior=prior,expected=dict(flag5c=u.mem_read(ACTOR+0x5c,1)[0],controlByte=u.mem_read(ACTOR+0x1d4,1)[0],resourceBudget=si(ACTOR+0x1c4),queries=state['queries'],resourceQueries=state['resourceQueries'],sinkQueries=state['sinkQueries'],visual=state['visual'],notify=state['notify'])))
preparation_cases=[]
import itertools
for i,(entry,unit_flags,kind,override,backup,valid)in enumerate(itertools.product([-1,0],[0,0x20000000],['missing','wrong-type','key'],[-1,1],[False,True],[False,True])):
 common=setup();state.update(flow=[],overrideEntry=override,valid=valid);w(CVT+0x8c,GETUNIT);w(RVT+0xc8,GETENTRY);w(RVT+0xcc,RESOLVEENTRY);w(HVT+0x14c,0x7242d0);w(UNIT+0x204,unit_flags);w(common+0x30,3);w(common+0x34,entry)
 flags=2|(0x20000000 if backup else 0);w(ACTOR+0x40,flags);w(ACTOR+0x60,2);w(ACTOR+0x1c4,9);u.mem_write(ACTOR+0x1d4,b'\xff');u.mem_write(ACTOR+0x5c,b'\x04');u.mem_write(ACTOR+0x16c,struct.pack('<ff',-4,-5));u.mem_write(BASE+0x34,struct.pack('<fff',-9,-8,-7))
 storage=0x10 if i&1 else 0;properties={}
 if kind!='missing':
  key=[0x77,0,0];prop=dict(type=9 if kind=='wrong-type'else 32,flags=storage,value=[key]if storage else key);properties[str(0xff671dc)]=prop;property_write(0xff671dc,prop)
 shapes=[]
 for index in range(3):
  shape_attributes=[1+index,0,2+index,0];u.mem_write(SHAPES+index*0x3c,struct.pack('<4f',*shape_attributes));u.mem_write(SHAPES+index*0x3c+0x30,struct.pack('<ff',3+index,5+index));shapes.append(dict(attribute34=shape_attributes[:2],attribute38=shape_attributes[2:],field30=3+index,field34=5+index))
 execute(0x729d50,[7,0xffffffff])
 expected=dict(entryIndex=si(common+0x34),actor=dict(flags=rd(ACTOR+0x40),backupEntry60=si(ACTOR+0x60),resourceBudget=si(ACTOR+0x1c4),controlByte=u.mem_read(ACTOR+0x1d4,1)[0],flag5c=u.mem_read(ACTOR+0x5c,1)[0],field16c=fl(ACTOR+0x16c),field170=fl(ACTOR+0x170),reservations=[]),base=dict(attribute34=fl(BASE+0x34),attribute38=fl(BASE+0x38),inverse38=fl(BASE+0x3c)),flow=state['flow'])
 preparation_cases.append(dict(input=dict(entryIndex=entry,unitFlags=unit_flags,properties=properties,overrideEntry=override,flags=flags,valid=valid,shapes=shapes),expected=expected))
result=dict(format=1,sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,attributesRoutine='0083c760',variationRoutine='00c275c0',sinkRoutine='0071e650',flagRoutine='0083c850',visualArgumentsRoutine='0089da60',preparationRoutine='00729d50',providerBoundaries=['preallocated common/shape/base/car/sink/transaction/resource tables','typed property lookup; typed Key/Boolean helpers execute unhooked','core lifetime reference lookup/resolution and base actor reset consumer','scene visual registration 006804a0 and sink notification 0069c410 consumers','preparation cases execute actual empty-vector 007242d0; nonempty reservation release is a separate comparison'],scope='Complete actor attributes, sink initialization and preparation over explicit existing records. Preparation executes real 0083c760/0071e650/007242d0. No live trip, route admission, renderer creation or pedestrian claim.',attributeCases=attributes,sinkCases=sink_cases,preparationCases=preparation_cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
print('Captured',len(attributes),'actor attribute,',len(sink_cases),'sink and',len(preparation_cases),'complete preparation cases')
