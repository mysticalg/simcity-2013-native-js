"""Execute original transport shape defaults/resize and the complete property/bounds producer block."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_ESI,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-shapes.json');a=p.parse_args()
receipt=json.loads(a.receipt.read_text(encoding='utf-8'));code=Path(receipt['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x200000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;REG=H+0x800;RVT=H+0xc00;SHAPES=H+0x1000;PAIRS=H+0x10000;GLOBALS=H+0x20000;ACTIVE=H+0x28000;PROPS=H+0x30000;PVT=H+0x3f000;VALUES=H+0x40000;S=0x10008000;STOP=0x40000000;GETENTRY=STOP+0x10;GETPROP=STOP+0x20
FIELDS=[0xc52409e,0xc74595f,0xc52409f,0xc745960];row={};calls=[];property_addresses={};tags={};cursor=VALUES
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def property_table(at,values,tag):
 global cursor
 if values is None:return 0
 w(at,PVT);tags[at]=tag
 for name,value in values.items():
  if value is None:continue
  identity=int(name,16);prop=cursor;cursor+=0x80;property_addresses[(at,identity)]=prop;typ=value['type'];flags=value['flags'];data=value['value'];w(prop+0x10,flags|(typ<<16));target=prop
  if flags&0x30:w(prop,prop+0x30);w(prop+0x14,1);target=prop+0x30;data=data[0]
  if typ==57:u.mem_write(target,struct.pack('<6f',*data))
  elif typ==1:u.mem_write(target,bytes([data]))
  elif typ==13:wf(target,data)
  else:w(target,int(data))
 return at
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==GETENTRY:
  index=args(1)[0];assert index<len(row['entries']);calls.append(['entry',index]);value=PAIRS+index*8;pop=1
 elif at==GETPROP:
  identity,out=args(2);table=uc.reg_read(UC_X86_REG_ECX);calls.append([*tags[table],identity]);prop=property_addresses.get((table,identity));pop=2
  if prop is not None:w(out,prop);value=1
 elif at==0x83eb30:
  # Preallocated vector append consumes the actual 0083f530 stack template.
  dest,count,source=args(3);vec=uc.reg_read(UC_X86_REG_ECX);assert vec==H+0x158 and dest==rd(vec+4);template=bytes(u.mem_read(source,60))
  u.mem_write(dest,template*count);w(vec+4,dest+count*60);pop=3
 elif at==0x83d130:
  first,last,dest=args(3);size=last-first
  if size:u.mem_write(dest,bytes(u.mem_read(first,size)))
  value=dest+size # cdecl: caller removes the three arguments.
 elif at==0x713850:
  # The parallel active-entry vector is outside shape admission. Supply its
  # preallocated empty per-entry storage; shape outputs do not consume it.
  count=args(1)[0];w(H+0xbc,ACTIVE);w(H+0xc0,ACTIVE+count*20);w(H+0xc4,ACTIVE+600*20);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETENTRY,GETPROP,0x83eb30,0x83d130,0x713850]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def prop(typ,value,array=False):return dict(type=typ,flags=0x10 if array else 0,value=[value]if array else value)
def previous(index):return dict(attribute34=[-10-index,-11-index],attribute38=[-12-index,-13-index],field10=4+index,field14=6+index,range=[[-3,-4,-5],[3,4,5]],field30=9,field34=-9,competition38=7)
inputs=[]
for old,count,global_mode,mode in itertools.product([0,2],[0,1,3],[False,True],range(8)):
 globals={f'{key:08x}':prop(13,float(i+10),bool(mode&1))for i,key in enumerate(FIELDS)}if global_mode else None
 if globals is not None:globals['0e324657']=prop(1,255 if mode&2 else 0,bool(mode&1))
 entries=[]
 for index in range(count):
  local=None if mode==0 else {}
  if mode>=2:
   local={f'{FIELDS[index%4]:08x}':prop(9 if mode==3 else 13,20+index,bool(mode&1)),'5e5c7dc5':prop(13,.25+index,bool(mode&1)),'0b080c67':prop(13,.5+index,bool(mode&1)),'0e324657':prop(1,index+1,bool(mode&1))}
  visual={}if mode&2 else None
  if mode>=4:visual={'00f9efba':prop(9,5)if mode==5 else prop(57,[-1,-2,-3,1,2+index,3],True)}
  entries.append(dict(properties=local,visualProperties=visual))
 inputs.append(dict(initial=[previous(index)for index in range(old)],globalProperties=globals,entries=entries))
catalog_path=Path(__file__).resolve().parents[1]/'assets/rules/car-shape-properties.json';catalog=json.loads(catalog_path.read_text(encoding='utf-8'))
for keys in [['40e0c600:66b91bdf'],list(catalog['entries'])]:
 entries=[]
 for key in keys:
  entry=catalog['entries'][key];entries.append(dict(properties=entry['properties'],visualProperties=entry['visualProperties']if entry['visual']else None))
 inputs.append(dict(initial=[],globalProperties=catalog['globalProperties'],entries=entries,installedEntries=keys))
cases=[]
for row in inputs:
 calls=[];property_addresses={};tags={};cursor=VALUES;u.mem_write(H,bytes(0x200000));w(H+0x48,REG);w(REG,RVT);w(RVT+0xc8,GETENTRY);w(PVT+0x28,GETPROP);w(H+0x4c,property_table(GLOBALS,row['globalProperties'],['global']))
 old=len(row['initial']);w(H+0x158,SHAPES);w(H+0x15c,SHAPES+old*60);w(H+0x160,SHAPES+600*60)
 for index,shape in enumerate(row['initial']):
  at=SHAPES+index*60;values=[*shape['attribute34'],*shape['attribute38'],shape['field10'],shape['field14'],*shape['range'][0],*shape['range'][1],shape['field30'],shape['field34']];u.mem_write(at,struct.pack('<14f',*values));u.mem_write(at+0x38,bytes([shape['competition38']]))
 for index,entry in enumerate(row['entries']):
  w(PAIRS+index*8,property_table(PROPS+index*16,entry['properties'],['simulation',index]));w(PAIRS+index*8+4,property_table(PROPS+index*16+8,entry['visualProperties'],['visual',index]))
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ESI,H);u.reg_write(UC_X86_REG_EAX,len(row['entries']));u.reg_write(UC_X86_REG_EBX,13)
 try:u.emu_start(0x841523,0x841925,count=2000000)
 except Exception:print('Shape case',len(cases),'at',hex(u.reg_read(UC_X86_REG_EIP)),'calls',calls[-5:]);raise
 if u.reg_read(UC_X86_REG_EIP)!=0x841925:raise ValueError('Original shape producer block did not finish')
 shapes=[]
 for index in range(len(row['entries'])):
  at=SHAPES+index*60;v=[rf(at+n*4)for n in range(14)];shapes.append(dict(attribute34=v[:2],attribute38=v[2:4],field10=v[4],field14=v[5],range=[v[6:9],v[9:12]],field30=v[12],field34=v[13],competition38=u.mem_read(at+0x38,1)[0]))
 cases.append(dict(input=row,expected=dict(shapes=shapes,calls=calls)))
result=dict(format=1,block=['00841523','00841925'],resizeRoutine='0083f530',boundsRoutines=['00432260','00428da0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,installedInputSha256=hashlib.sha256(catalog_path.read_bytes()).hexdigest(),scope='Complete shape vector defaults/resize logic and per-entry property/bounds producer. Preallocated append/copy and typed lookup supplied; actual native Float/Bool/bounds access executes. Includes generic car and 342 installed definition inputs in an explicit test order, not a claimed live registry order.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original shape producer cases')
