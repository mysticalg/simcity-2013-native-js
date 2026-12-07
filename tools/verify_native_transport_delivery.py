"""Execute the complete typed transport-inventory selection block of the captured binary."""
import argparse,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_ESI,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-transport-delivery.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported captured binary')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;RECORD=P;FALLBACK=P+0x1000;FVT=P+0x1400;PROPS=P+0x2000;PVT=P+0x2400;DESC=P+0x3000;VALUES=P+0x4000;GET=0x40000010;FALL=0x40000020;S=0x10008000;calls=[];row={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);this=uc.reg_read(UC_X86_REG_ECX);ret=rd(sp)
 if at==FALL:calls.append(['fallback']);value=PROPS+256 if row['fallback']is not None else 0;pop=0
 else:
  side='primary'if this==PROPS else'fallback';assert this in[PROPS,PROPS+256]and rd(sp+4)==0x0addb13f;calls.append(['property',side,0x0addb13f]);property=row[side]['property'];value=property is not None;pop=2
  if value:w(rd(sp+8),DESC+(0 if side=='primary'else 256))
 uc.reg_write(UC_X86_REG_EAX,int(value));uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GET,FALL]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
options=[None,dict(property=None),dict(property=dict(type=9,flags=0,value=1))]+[dict(property=dict(type=1,flags=flags,value=[value]if flags&0x30 else value))for flags,value in itertools.product([0,0x10,0x20],[0,1,255])];cases=[]
for primary,fallback in itertools.product(options,repeat=2):
 row=dict(primary=primary,fallback=fallback);calls=[];u.mem_write(P,bytes(0x10000));w(RECORD,PROPS if primary is not None else 0);u.mem_write(RECORD+0xb0,b'\x4d');w(FALLBACK,FVT);w(FVT+0x24,FALL);w(PVT+0x28,GET)
 for index,container in enumerate([primary,fallback]):
  w(PROPS+index*256,PVT)
  if container is None or container['property']is None:continue
  property=container['property'];at=DESC+index*256;w(at+16,property['flags']|(property['type']<<16));value=property['value']
  if property['flags']&0x30:w(at,VALUES+index*256);w(at+20,1);at=VALUES+index*256;value=value[0]
  u.mem_write(at,bytes([value]))
 u.reg_write(UC_X86_REG_ESI,RECORD);u.reg_write(UC_X86_REG_EBX,FALLBACK);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x623a1d,0x623a9a,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=0x623a9a:raise ValueError('Original property selection block did not finish')
 cases.append(dict(input=row,expected=dict(value=u.mem_read(RECORD+0xb0,1)[0],calls=calls)))
result=dict(format=1,blockStart='00623a1d',blockEndExclusive='00623a9a',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete property selection block with unchanged40b990 Boolean storage access. Only property-container lookup and lazy fallback-container retrieval are interfaces. This does not infer which live registry supplies each container or other constructor fields.',cases=cases);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original transport-inventory selection blocks')
