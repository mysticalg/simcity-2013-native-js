"""Execute the original Vehicle actor constructor, preserving unwritten storage."""
import argparse,ast,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-actor-constructor.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
# Reuse only literal represented-field address maps, never execute that verifier.
tables={}
for node in ast.parse(Path(__file__).with_name('verify_native_car_actor_state.py').read_text()).body:
 if isinstance(node,ast.Assign)and len(node.targets)==1 and isinstance(node.targets[0],ast.Name)and node.targets[0].id in ['float_fields','signed_fields']:tables[node.targets[0].id]=ast.literal_eval(node.value)
float_fields=tables['float_fields'];signed_fields=tables['signed_fields']
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
A=0x30000000;RES=A+0x2000;S=0x10008000;STOP=0x40000000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);assert uc.reg_read(UC_X86_REG_ECX)==A+0xcc;assert[rd(sp+j*4)for j in[1,2,3]]==[1,0,0];allocations.append(1)
 uc.reg_write(UC_X86_REG_EAX,RES);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+16)
u.hook_add(UC_HOOK_CODE,hook,begin=0x83e540,end=0x83e540)
def snapshot():
 out={name:rf(A+off)for off,name in float_fields.items()};out.update({name:si(A+off)for off,name in signed_fields.items()});out.update(flags=rd(A+0x40),sourceReference=[rd(A+0x4c),rd(A+0x50)],flag5c=u.mem_read(A+0x5c,1)[0],controlByte=u.mem_read(A+0x1d4,1)[0],field1d3=u.mem_read(A+0x1d3,1)[0],laneBytes=list(u.mem_read(A+0x1d0,3)),routeState=dict(words=[rd(A+0x64+j*4)for j in range(14)]),rows=[list(struct.unpack('<hBB',u.mem_read(A+0x9c+j*4,4)))for j in range(12)],curve=[list(struct.unpack('<3f',u.mem_read(A+4+j*12,12)))for j in range(4)],curveSamples=[rf(A+0x134+j*4)for j in range(10)],reservations=[])
 for off,name in[(0x1c8,'field1c8'),(0x1ca,'field1ca'),(0x1cc,'connectionType1cc'),(0x1ce,'field1ce')]:out[name]=struct.unpack('<h',u.mem_read(A+off,2))[0]
 return out
cases=[]
for i in range(48):
 u.mem_write(A,bytes(0x10000));w(0,0xffffffff);allocations=[]
 for off in range(0,0x1d8,4):w(A+off,0x11223344+off+i*257)
 for off in float_fields:fw(A+off,(off-0x100)*.125+i)
 for j in range(12):fw(A+4+j*4,(j-i)*.25);u.mem_write(A+0x9c+j*4,struct.pack('<hBB',j*3-7,(j*17+i)&255,(j*23+i)&255))
 for j in range(10):fw(A+0x134+j*4,(j-i)*.125)
 defaults=dict(sourceReference=[0xfffffffd,i+7],routeOrigin=[-i,i*2.25,3.5]);w(0xe00fc4,defaults['sourceReference'][0]);w(0xe00fc8,defaults['sourceReference'][1]);u.mem_write(0xfe5ce8,struct.pack('<3f',*defaults['routeOrigin']));initial=snapshot()
 w(S,STOP);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,A);u.emu_start(0x725fa0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP or u.reg_read(UC_X86_REG_EAX)!=A:raise ValueError('Original actor constructor did not finish')
 assert(rd(A+0xcc),rd(A+0xd0),rd(A+0xd4))==(RES,RES,RES+12)
 cases.append(dict(initial=initial,defaults=defaults,expected=snapshot(),allocations=allocations))
result=dict(format=1,routine='00725fa0',reserve='0083e770',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original actor constructor and reservation reserve execute unchanged. One bounded fresh reservation allocation is supplied. Constructor globals and unwritten storage contents are explicit scenario inputs; arbitrary curve/sample/inverse/cache bytes are preserved, not assumed zero. This is represented payload construction, not live scheduling or model selection.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original actor constructors')
