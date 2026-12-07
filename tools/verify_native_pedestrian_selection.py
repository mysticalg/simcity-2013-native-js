"""Execute complete current0077f050, including its original64-bit shift helper."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_MXCSR

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--receipt',required=True,type=Path);parser.add_argument('--capture',required=True,type=Path);parser.add_argument('--out',required=True,type=Path)
args=parser.parse_args();receipt=json.loads(args.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=args.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();capture=json.loads(args.capture.read_text())
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(exe).hexdigest()!=exe_sha or capture['sourceExecutableSha256']!=exe_sha or capture['validatedLayoutCodeSha256']!=code_sha:raise ValueError('Unsupported original pedestrian source')
threshold=capture['constants']['pedestrianIdleSpeedSquaredThreshold']
if threshold['sourceAddress']!='00e03560'or threshold['bytes']!='0bd7233c':raise ValueError('Original idle threshold capture changed')
captured_threshold=struct.unpack('<f',bytes.fromhex(threshold['bytes']))[0]
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code)
constants={}
for address in [0xd28240,0xd84cdc]:
    raw=exe[9356800+address-0xcee000:9356800+address-0xcee000+4];u.mem_write(address,raw);constants[f'{address:08x}']=raw.hex()
if constants!={'00d28240':'8988883d','00d84cdc':'0000803f'}:raise ValueError('Original selector Float constants changed')
P=0x30000000;TABLE=P+0x100;OUT=P+0x4000;S=0x10008000;STOP=0x40000000
f=lambda value:struct.unpack('<f',struct.pack('<f',value))[0]
def word(address,value):u.mem_write(address,struct.pack('<I',value&0xffffffff))
rng=random.Random(0x77f050);cases=[]
for i in range(640):
    rows=[]
    for j in range(i%5):
        rows.append(dict(head=rng.randrange(0,53),headCount=1 if i%3==0 else rng.randrange(1,4),body=rng.randrange(0,5),bodyCount=1 if i%3==0 else rng.randrange(1,3),outfit=rng.randrange(0,255),outfitCount=1 if i%3==0 else rng.randrange(1,5),minScale=f(rng.choice([.8,1,1.3])),maxScale=f(rng.choice([1,1.2,1.5]))))
    appearance=dict(rows=rows,numOptions=sum(row['headCount']*row['bodyCount']*row['outfitCount']for row in rows))
    frame=dict(velocity=[f(rng.choice([0,.1,-.1,.25,1.2,-1.2]))for axis in range(3)],randomBits=rng.randrange(0x100000000),scale=f(rng.choice([0,.4,1,1.8,-1])))
    idle=f(rng.choice([-.1,0,captured_threshold,.03,.25,4]))
    u.mem_write(P,bytes(0x5000));word(P+4,TABLE);word(P+8,TABLE+len(rows)*16);word(P+0x14,appearance['numOptions'])
    for index,row in enumerate(rows):u.mem_write(TABLE+index*16,struct.pack('<6B2xff',*(row[key]for key in ['head','headCount','body','bodyCount','outfit','outfitCount']),row['minScale'],row['maxScale']))
    u.mem_write(0xe03560,struct.pack('<f',idle));u.mem_write(OUT+12,struct.pack('<f',frame['scale']));u.mem_write(S,struct.pack('<I3f4I',STOP,*frame['velocity'],frame['randomBits'],OUT,OUT+8,OUT+12));u.reg_write(UC_X86_REG_ECX,P);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_MXCSR,0x1f80)
    u.emu_start(0x77f050,STOP,count=10000)
    mask=struct.unpack('<Q',u.mem_read(OUT,8))[0];info=struct.unpack('<I',u.mem_read(OUT+8,4))[0];scale=struct.unpack('<f',u.mem_read(OUT+12,4))[0]
    cases.append(dict(appearance=appearance,frame=frame,idleSpeedSquaredThreshold=idle,output=dict(modelFlag=f'{mask:016x}',simInfo=info,scale=scale)))
result=dict(format=1,routine='0077f050',sourceCodeSha256=code_sha,sourceExecutableSha256=exe_sha,runtimeCaptureSha256=hashlib.sha256(args.capture.read_bytes()).hexdigest(),nativeFloatConstants=constants,capturedIdleThreshold=captured_threshold,scope='Complete original selector and64bit shift helper execute unchanged. Option tables, frames and additional threshold values are explicit controlled fixture inputs; the actual targeted threshold is included. No actor, animation or live journey is claimed by this comparison.',cases=cases)
args.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'complete original pedestrian selections')
