"""Compare original source support, alternate admission, spawn pose and attachment."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-source-attachment.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xc00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;VT=H+0x400;CORE=H+0x800;CVT=H+0xc00;OWNER=H+0x1000;COMMON=H+0x1400;ACTOR=H+0x1800;UNIT=H+0x2000;REG=H+0x2400;RVT=H+0x2800;SINK=H+0x2c00;TX=H+0x3000;DEF=H+0x3400;PVT=H+0x3800;VISUAL=H+0x3c00
S=0x10008000;STOP=0x40000000;ID=2;C=COMMON+ID*0x5c
GETUNIT=STOP+0x10;GETSINK=STOP+0x20;GETPROP=STOP+0x30;GETTX=STOP+0x40;GETREF=STOP+0x50;GETDEF=STOP+0x60;GETACTOR=STOP+0x70;GEOMETRY=STOP+0x80;COMMIT=STOP+0x90;RESOLVE=STOP+0xa0
row={};calls=[];properties={};next_property=H+0x5000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
def vec(at):return list(struct.unpack('<3f',u.mem_read(at,12)))
def install_properties(at,values):
 global next_property
 w(at,PVT);properties[at]={}
 for key,value in values.items():
  if value is None:continue
  prop=next_property;next_property+=0x100;properties[at][int(key)]=prop
  typ=value['type'];flags=value['flags'];w(prop+0x10,flags|(typ<<16))
  if typ==32:
   keys=value['value'];keys=keys if flags&0x30 else[keys]
   if flags&0x30:
    w(prop,prop+0x20);w(prop+8,len(keys))
    for i,keyvalue in enumerate(keys):u.mem_write(prop+0x20+12*i,struct.pack('<3I',*keyvalue))
   else:u.mem_write(prop,struct.pack('<3I',*keys[0]))
  else:
   val=value['value'][0]if flags&0x30 else value['value'];val=val[0]if isinstance(val,list)else val
   if flags&0x30:w(prop,prop+0x20);w(prop+8,1);w(prop+0x20,val)
   else:w(prop,val)
 return at
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==GETUNIT:assert args(1)==[row.get('sourceUnit',4)&0xffffffff];calls.append(['unit',row.get('sourceUnit',4)]);value=UNIT if row.get('unitExists',True)else 0;pop=1
 elif at==GETSINK:calls.append(['sink',si(sp+4)]);value=SINK;pop=1
 elif at==GETPROP:
  key,out=args(2);prop=properties[uc.reg_read(UC_X86_REG_ECX)].get(key);pop=2
  if prop is not None:w(out,prop);value=1
 elif at==GETTX:assert args(1)==[ID];calls.append(['tx',ID]);value=TX;pop=1
 elif at==GETREF:assert args(1)==[TX+0x10];calls.append(['ref',ID,16]);value=UNIT if row.get('unitExists',True)else 0;pop=1
 elif at==GETDEF:assert args(1)==[77];calls.append(['definition',77]);value=DEF;pop=1
 elif at==GETACTOR:assert args(1)==[ID];calls.append(['actor',ID]);value=ACTOR;pop=1
 elif at==GEOMETRY:
  kind,unit,identity,source,sink,arg4,arg5,actor=args(8);assert [rd(kind),unit,identity,source,sink,arg4,arg5,actor]==[0x5dfe4d8c,UNIT if row.get('unitExists',True)else 0,ID,row['sourceUnit'],row['sinkIndex'],row['arg4'],int(row['setTarget']),ACTOR]
  calls.append(['geometry',row['sourceUnit'],row['sinkIndex'],row['arg4'],row['setTarget']]);w(kind,row['kind']);w(ACTOR+0x54,123);value=row['attached'];pop=8
 elif at==0x58ec50:
  assert args(2)==[ID,row['sourceUnit']];return # actual original no-op executes
 elif at==COMMIT:
  assert args(4)==[ACTOR,ID,row['arg4'],row['kind']];calls.append(['commit',ID,row['arg4'],row['kind']]);w(ACTOR+0x54,456);pop=4
 elif at==RESOLVE:assert args(1)==[TX+0x10];calls.append(['resolve',ID,16]);value=row['resolvedUnit'];pop=1
 elif at==0x638340:value=VISUAL
 elif at==0x6be3a0:assert args(1)==[row['resolvedUnit']];calls.append(['visual',row['resolvedUnit']]);value=VISUAL if row['visualExists']else 0;pop=1
 elif at==0x7b70b0:
  identity,position,direction=args(3);assert identity==99;calls.append(['consume',99]);u.mem_write(position,struct.pack('<3f',*row['position']));u.mem_write(direction,struct.pack('<3f',*row['direction']));value=row['found'];pop=3
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETUNIT,GETSINK,GETPROP,GETTX,GETREF,GETDEF,GETACTOR,GEOMETRY,COMMIT,RESOLVE,0x58ec50,0x638340,0x6be3a0,0x7b70b0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(input_row):
 global row,calls,properties,next_property
 row=input_row;calls=[];properties={};next_property=H+0x5000;u.mem_write(H,bytes(0x20000));w(H,VT);w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x128,GETUNIT);w(CVT+0x1d4,GETTX);w(CVT+0x8c,GETREF);w(CVT+0x88,RESOLVE);w(H+0x48,REG);w(REG,RVT);w(RVT+0xbc,GETSINK);w(RVT+0x74,GETDEF);w(PVT+0x28,GETPROP)
 w(VT+0x64,GETACTOR);w(VT+0xac,GEOMETRY);w(VT+0x120,0x58ec50);w(VT+0x138,COMMIT);w(VT+0x144,0x71e530);w(VT+0x148,0x71e600);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(C+0x30,row.get('sinkIndex',3));w(ACTOR+0x44,42);w(UNIT,77);w(SINK+8,99)
 for target,name,container in [(UNIT+8,'unitProperties',H+0x4000),(SINK+4,'sinkProperties',H+0x4400),(DEF,'definitionProperties',H+0x4800)]:
  props=row.get(name);w(target,install_properties(container,props)if props is not None else 0)
 u.mem_write(C+0x3c,struct.pack('<6f',9,8,7,6,5,4))
 for i,n in enumerate(row.get('sentinel',[100,200,300])):wf(0xff0194+4*i,n)
def execute(address,args):
 for i,value in enumerate([STOP]+args):w(S+4*i,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(address,STOP,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original attachment did not finish')
 return dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),calls=calls,target44=si(ACTOR+0x44),marker=rd(ACTOR+0x54),position=vec(C+0x3c),direction=vec(C+0x48))
def boolprop(kind):
 if kind=='missing':return None
 return dict(type=13 if kind=='wrongType'else 1,flags=16 if kind.startswith('array')else 0,value=[int(kind=='arrayTrue')]if kind.startswith('array')else int(kind=='true'))
def keyprop(values,flags=16,typ=32):return dict(type=typ,flags=flags,value=[[n,0,0]for n in values]if flags&0x30 else[values[0],0,0])
alternate=[]
for exists,unit,sink,veto in itertools.product([False,True],['missing','wrongType','false','true','arrayFalse','arrayTrue'],['missing','false','true'],['missing','wrongType','false','true','arrayTrue']):
 item=dict(unitExists=exists,sinkIndex=3,unitProperties={str(0xc907ce5):boolprop(unit)},sinkProperties={str(0xc907ce5):boolprop(sink)},definitionProperties={str(0xc91dba7):boolprop(veto)})
 setup(item);alternate.append(dict(input=item,expected=execute(0x83ccc0,[ID,3])))
for sink_index in [-1,0]:
 item=dict(unitExists=False,sinkIndex=sink_index,sinkProperties={str(0xc907ce5):boolprop('true')});setup(item);alternate.append(dict(input=item,expected=execute(0x83ccc0,[ID,sink_index])))
supports=[]
for identities,kinds,outbound in itertools.product([[],[99],[88,99],[99,88]], [None,[],[0x01994745]*2,[0x8d31b469]*2,[0x5dfe4d8c]*2,[0x1234]*2],[False,True]):
 props={str(0xcffe03d):keyprop(identities),str(0xcfec186):keyprop([]),str(0xd1a7636):keyprop(kinds)if kinds is not None else None};item=dict(unitProperties=props,outbound=outbound)
 setup(item);supports.append(dict(input=item,expected=execute(0x71e350,[4,3,int(outbound)])))
for missing in [0xcffe03d,0xcfec186]:
 for invalid in [None,keyprop([99],flags=0),keyprop([99],flags=32),keyprop([99],typ=13)]:
  props={str(0xcffe03d):keyprop([99]),str(0xcfec186):keyprop([1]),str(missing):invalid};item=dict(unitProperties=props,outbound=False);setup(item);supports.append(dict(input=item,expected=execute(0x71e350,[4,3,0])))
item=dict(unitExists=False,outbound=False);setup(item);supports.append(dict(input=item,expected=execute(0x71e350,[4,3,0])))
attachments=[]
for source,sink,attached,set_target,commit in itertools.product([-1,4],[-1,3],[False,True],[False,True],[False,True]):
 for arg4 in [0,1,2]:
  item=dict(sourceUnit=source,sinkIndex=sink,attached=attached,setTarget=set_target,commitPose=commit,arg4=arg4,target=-7,kind=0x01994745 if arg4==2 else 0x5dfe4d8c);setup(item);attachments.append(dict(input=item,expected=execute(0x83cac0,[ID,source,-7,arg4,int(set_target),int(commit)])))
spawns=[]
for resolved,visual,found,position in itertools.product([-1,4],[False,True],[False,True],[[100,200,300],[100,200,301],[1,2,3]]):
 item=dict(resolvedUnit=resolved,visualExists=visual,found=found,position=position,direction=[.25,.5,.75],sentinel=[100,200,300]);setup(item);spawns.append(dict(input=item,expected=execute(0x83cd80,[ID])))
destination_modes=[]
for exists,kind,null_container in itertools.product([False,True],['missing','wrongType','false','true','arrayFalse','arrayTrue','byte255','flag20'],[False,True]):
 prop=boolprop(kind)
 if kind=='byte255':prop=dict(type=1,flags=0,value=255)
 if kind=='flag20':prop=dict(type=1,flags=32,value=[128])
 item=dict(unitExists=exists,unitProperties=None if null_container else{str(0xd63733e):prop,str(0xc904c0b):prop},sinkProperties=None if null_container else{str(0xd63733e):prop,str(0xc904c0b):prop})
 expected={}
 for name,address,argument in[('targetSpecial',0x71e4d0,TX),('targetStop',0x71e470,TX),('sinkSpecial',0x71e5c0,SINK),('sinkStop',0x71e580,SINK)]:
  setup(item);w(TX+4,4);out=execute(address,[argument]);expected[name]=dict(result=out['result'],calls=out['calls'])
 destination_modes.append(dict(input=item,expected=expected))
target_entries=[]
for instance,ordinal,attached in itertools.product([-7,0,21],[0,2],[False,True]):
 item=dict(sourceUnit=4,sinkIndex=3,attached=attached,setTarget=True,commitPose=True,arg4=0,target=instance,kind=0x5dfe4d8c,ordinal=ordinal);setup(item);w(TX+4,4);w(TX+8,ordinal);w(UNIT+0x36c,H+0x12000);w(H+0x12000+ordinal*8,instance);target_entries.append(dict(input=item,expected=execute(0x71e9b0,[ID,TX])))
result=dict(format=1,routines=['0071e350','0083ccc0','0071e530','0071e600','0083cd80','0083cac0','0071e4d0','0071e470','0071e5c0','0071e580','0071e9b0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,unhookedRoutines=['00431bf0','0040b990','0071e530','0071e600','0058ec50','0083cac0'],scope='Complete support/alternate/spawn/source attachment, four destination property predicates and target-unit entry. Geometry and visual spawn-point consumers remain explicit; target entry composes actual83cac0. No live city traffic claim.',supportCases=supports,alternateCases=alternate,attachmentCases=attachments,spawnCases=spawns,destinationModeCases=destination_modes,targetEntryCases=target_entries)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print({key:len(value)for key,value in result.items()if key.endswith('Cases')})
