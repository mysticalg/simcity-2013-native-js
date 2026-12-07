"""Execute complete current0073d280 SSE acceleration and speed-clamp owner."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported original pedestrian source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);constants={}
for address,expected in[(0xd26d38,'00008037'),(0xd2af54,'0000f041'),(0xd84cdc,'0000803f'),(0xcf8cd0,'77cc2b32'),(0xd852bc,'0000003f'),(0xd03bd8,'000000bf')]:
 raw=exe[9356800+address-0xcee000:9356800+address-0xcee000+4]
 if raw.hex()!=expected:raise ValueError('Original pedestrian motion constant changed')
 u.mem_write(address,raw);constants[f'{address:08x}']=expected
P=0x30000000;S=0x10008000;STOP=0x40000000;f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
rng=random.Random(0x73d280);cases=[]
for i in range(512):
 actor=dict(flags=[0,0x1000,0x5000,0x1000000,0x4000000,0xff0000,0x20000000,0x40000000,0x60000000][i%9],acceleration70=f(rng.uniform(-3,3)),acceleration74=f(rng.uniform(-3,3)),velocity78=f(rng.choice([0,rng.uniform(-10,10)])),velocity7c=f(rng.choice([0,rng.uniform(-10,10)])),maxSpeed144=f(rng.choice([0,.01,1.2,1.5,1.7,30])))
 delta=f([-1,0,2**-17,2**-16,.016,.1,1][i%7]);mode=i%5
 u.mem_write(P,bytes(0x200));u.mem_write(P+0x40,struct.pack('<I',actor['flags']))
 for key,offset in[('acceleration70',0x70),('acceleration74',0x74),('velocity78',0x78),('velocity7c',0x7c),('maxSpeed144',0x144)]:u.mem_write(P+offset,struct.pack('<f',actor[key]))
 u.mem_write(S,struct.pack('<IIfi',STOP,P,delta,mode));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x73d280,STOP,count=10000)
 output=struct.unpack('<2f',u.mem_read(P+0x78,8));cases.append(dict(actor=actor,delta=delta,mode=mode,velocity=list(output)))
steering=[];OUTPUT=P+0x1000;DESIRED=P+0x2000
for i in range(512):
 actor=dict(flags=rng.choice([0,0x100,0x5000000,0x5000100]),attribute34=f(rng.choice([.1,1,2,5])),attribute38=f(rng.choice([.01,1,2,7])),velocity78=f(rng.choice([0,rng.uniform(-3,3)])),velocity7c=f(rng.choice([0,rng.uniform(-3,3)])),field140=f(rng.choice([.1,.5,1,2])))
 desired=[f(rng.choice([0,2**-17,rng.uniform(-4,4)]))for _ in range(2)];initial=[f(rng.choice([0,.25,-.5]))for _ in range(2)]
 u.mem_write(P,bytes(0x3000));u.mem_write(P+0x40,struct.pack('<I',actor['flags']));u.mem_write(DESIRED,struct.pack('<2f',*desired));u.mem_write(0xfe5f80,struct.pack('<2f',*initial))
 for key,offset in[('attribute34',0x34),('attribute38',0x38),('velocity78',0x78),('velocity7c',0x7c),('field140',0x140)]:u.mem_write(P+offset,struct.pack('<f',actor[key]))
 u.mem_write(S,struct.pack('<4I',STOP,OUTPUT,DESIRED,P));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x73a430,STOP,count=10000)
 steering.append(dict(actor=actor,desired=desired,initialMotion=initial,acceleration=list(struct.unpack('<2f',u.mem_read(OUTPUT,8)))))
result=dict(format=1,routine='0073d280',steeringRoutine='0073a430',sourceCodeSha256=code_sha,sourceExecutableSha256=exe_sha,nativeFloatConstants=constants,scope='Complete original SSE velocity and steering-cap kernels execute without hooks. Actor fields/delta/mode/desired steering are controlled inputs; desired-force production, departure, position integration and live actors are not claimed.',cases=cases,steeringCases=steering)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'complete original pedestrian velocity steps')
