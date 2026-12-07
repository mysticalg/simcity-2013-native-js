"""Execute whole original00c13330 GPU stream packing over genuine frame outputs."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-scene-matrix.json');a=p.parse_args()
root=Path(__file__).resolve().parents[1];code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
frames=json.loads((root/'tests/fixtures/native-vehicle-scene-frame.json').read_text())['cases'];u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;MODEL=P;FRAMES=P+0x1000;MISC=P+0x4000;DRIVER=P+0x6000;VT=P+0x7000;BUFFER=P+0x8000;S=0x10008000;STOP=0x40000000;ALLOCATE=STOP+4;SUBMIT=STOP+8;STRIDE=80
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def frame_write(at,row):u.mem_write(at,struct.pack('<HH13f',row['flags'],row['revision'],*row['position'],row['scale'],*row['rotation']))
def hook(uc,at,size,opaque):
 global output_count,reserved
 if at==0x728e30:
  sp=uc.reg_read(UC_X86_REG_ESP)
  if rd(rd(sp+4))!=7:raise ValueError('Original scene predicate actor lookup differs')
  uc.reg_write(UC_X86_REG_EAX,FRAMES);uc.reg_write(UC_X86_REG_ESP,sp+8);uc.reg_write(UC_X86_REG_EIP,rd(sp));return
 if at not in[ALLOCATE,SUBMIT]:return
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp)
 if uc.reg_read(UC_X86_REG_ECX)!=DRIVER:raise ValueError('Unexpected GPU buffer owner')
 if at==ALLOCATE:
  reserved=min(rd(sp+4),limit);w(rd(sp+8),BUFFER+output_count*STRIDE);w(rd(sp+12),STRIDE);pop=12;value=reserved;allocations.append(reserved)
 else:
  count=rd(sp+4)
  if count!=0xffffffff:raise ValueError('Original unculled submit-all argument differs')
  submissions.append(count);output_count+=reserved;pop=4;value=0
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,hook);cases=[]
for index in range(96):
 count=[0,1,2,4,5,9][index%6];limit=[1,2,4,16][index%4];selected=[frames[(index*3+j)%len(frames)]['frame']for j in range(count)];u.mem_write(P,bytes(0x20000));u.mem_write(BUFFER,b'\xcd'*STRIDE*16)
 w(MODEL+0x10,FRAMES);w(MODEL+0x14,FRAMES+56*count);w(MODEL+0x20,MISC);w(MODEL+0x24,MISC+16*count);u.mem_write(MODEL+0x5c,bytes([0,64]));w(DRIVER,VT);w(VT,ALLOCATE);w(VT+4,SUBMIT)
 for j,frame in enumerate(selected):frame_write(FRAMES+j*56,frame);u.mem_write(MISC+j*16,struct.pack('<4f',j/16,1,0,1))
 output_count=0;reserved=0;allocations=[];submissions=[];w(S,STOP);w(S+4,DRIVER);w(S+8,0);w(S+12,0);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,MODEL);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0xc13330,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP or output_count!=count:raise ValueError('Whole original GPU packing did not finish')
 packed=[]
 for j in range(count):
  at=BUFFER+j*STRIDE;packed.append([struct.unpack('<f',u.mem_read(at+group*16+axis*4,4))[0]for group in range(4)for axis in range(3)])
  if any(bytes(u.mem_read(at+group*16+12,4))!=b'\xcd'*4 for group in range(4)):raise ValueError('Native padding was unexpectedly overwritten')
  if bytes(u.mem_read(at+64,16))!=struct.pack('<4f',j/16,1,0,1):raise ValueError('Original misc packing differs')
 cases.append(dict(frames=selected,limit=limit,allocations=allocations,submissions=submissions,packed=packed))
predicates=[]
for byte in range(256):
 for flags in[0,1,2,0xffffffff]:
  u.mem_write(P,bytes(0x20000));w(FRAMES+0x40,flags);u.mem_write(FRAMES+0x1d4,bytes([byte]));w(S,STOP);w(S+4,7);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,MODEL);u.emu_start(0x7290a0,STOP,count=1000)
  if u.reg_read(UC_X86_REG_EIP)!=STOP or rd(FRAMES+0x40)!=flags:raise ValueError('Original predicate did not finish or changed motion flags')
  predicates.append(dict(flags=flags,controlByte=byte,result=bool(u.reg_read(UC_X86_REG_EAX)&255),nextControlByte=u.mem_read(FRAMES+0x1d4,1)[0]))
result=dict(format=1,routine='00c13330',scenePredicateRoutine='007290a0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original unculled upload owner executes, including scalar/four-at-a-time paths and partial GPU allocation rounds. Only buffer allocation/submission interfaces supplied. Uses real original721bc0 frame outputs from reference fixture; original runtime globals in that fixture remain synthetic inputs. Native4Float3 stream packing and misc bytes checked; padding preserved. Three affine Matrix4 padding is an adapter, not undefined native bytes. Whole scene predicate7290a0 executes over an existing actor supplied by its GetOrCreate interface.',cases=cases,predicateCases=predicates)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original GPU packing batches')
