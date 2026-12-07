"""Execute complete current737560 constructor and73b4a0 reset; retain unwritten bytes."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--capture',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();capture_raw=a.capture.read_bytes();capture=json.loads(capture_raw);code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha or capture['sourceExecutableSha256']!=exe_sha or capture['validatedLayoutCodeSha256']!=code_sha:raise ValueError('Unsupported original pedestrian source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);P=0x30000000;S=0x10008000;STOP=0x40000000
fields=[('attribute34',0x34,'f'),('attribute38',0x38,'f'),('flags',0x40,'I'),('target44',0x44,'i'),('sourceDefinition48',0x48,'i'),('sourceReference',0x4c,'2I'),('sourceInstance54',0x54,'i'),('field58',0x58,'i'),('flag5c',0x5c,'B'),('backupEntry60',0x60,'i'),('scale64',0x64,'f'),('field68',0x68,'i'),('queueIndex6c',0x6c,'i'),('acceleration70',0x70,'f'),('acceleration74',0x74,'f'),('velocity78',0x78,'f'),('velocity7c',0x7c,'f')]
fields +=[(name,offset,'i')for name,offset in[('field80',0x80),('field84',0x84),('encodedPath88',0x88),('field8c',0x8c),('field90',0x90),('field94',0x94)]]
fields +=[(name,offset,kind)for name,offset,kind in[('vector98',0x98,'3f'),('fielda4',0xa4,'f'),('vectora8',0xa8,'3f'),('fieldb4',0xb4,'f'),('fieldb8',0xb8,'f'),('fieldbc',0xbc,'f'),('fieldc0',0xc0,'f'),('vectorc4',0xc4,'3f'),('vectord0',0xd0,'3f'),('vector10c',0x10c,'2f'),('vector114',0x114,'2f'),('vector11c',0x11c,'2f'),('vector124',0x124,'2f')]]
fields +=[(name,offset,kind)for name,offset,kind in[('field12c',0x12c,'i'),('field130',0x130,'i'),('field134',0x134,'i'),('field138',0x138,'i'),('field13c',0x13c,'f'),('field140',0x140,'f'),('maxSpeed144',0x144,'f'),('field148',0x148,'f'),('field14c',0x14c,'f'),('field150',0x150,'i'),('field154',0x154,'i'),('field158',0x158,'i')]]
def values(at,kind,row):u.mem_write(at,struct.pack('<'+kind*len(row),*row))
def read_fields():
 out={}
 for name,offset,kind in fields:
  value=struct.unpack('<'+kind,u.mem_read(P+offset,struct.calcsize('<'+kind)));out[name]=value[0]if len(value)==1 else list(value)
 return out
def read_runtime(name,kind,count):
 row=capture['constants'][name];return list(struct.unpack('<'+kind*count,bytes.fromhex(row['bytes'])))
actual=dict(sourceReference=read_runtime('pedestrianActorSourceReference','I',2),motion=read_runtime('pedestrianActorInitialMotion','f',2),zeroReference=read_runtime('pedestrianSceneZeroReference','f',3))
rng=random.Random(0x737560);cases=[]
for i in range(64):
 defaults=actual if i==0 else dict(sourceReference=[rng.randrange(0x100000000),rng.randrange(0x100000000)],motion=[rng.choice([0,.25,-1]),rng.choice([0,1,2])],zeroReference=[rng.choice([0,-.5,1])for _ in range(3)])
 for mode,routine in[('construct',0x737560),('reset',0x73b4a0)]:
  u.mem_write(P,b'\xcd'*0x200);u.mem_write(S-0x400,b'\xad'*0x800);values(0xe013c4,'I',defaults['sourceReference']);values(0xfe5f80,'f',defaults['motion']);values(0xfe5f88,'f',defaults['zeroReference']);values(S,'I',[STOP]);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,P);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(routine,STOP,count=10000)
  if bytes(u.mem_read(P+0x3c,4))!=b'\xcd'*4 or bytes(u.mem_read(P+0x5d,3))!=b'\xcd'*3:raise ValueError('Original actor changed unwritten inverse/padding')
  if mode=='construct'and bytes(u.mem_read(P+0xdc,48))!=b'\xcd'*48:raise ValueError('Original constructor changed unwritten curve')
  cases.append(dict(mode=mode,defaults=defaults,expected=read_fields()))
result=dict(format=1,routines=['00737560','0073b4a0','007377e0'],sourceCodeSha256=code_sha,sourceExecutableSha256=exe_sha,runtimeCaptureSha256=hashlib.sha256(capture_raw).hexdigest(),scope='Complete original constructor/reset execute unhooked. Defined fields match; inverse/padding/constructor curve remain unwritten. Reset copies uninitialized temporary curve bytes, intentionally excluded as indeterminate. First defaults use targeted28byte capture; other defaults are explicit controlled inputs.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original pedestrian actor constructions/resets')
