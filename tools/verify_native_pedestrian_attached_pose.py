"""Execute whole742420 initial private pose and741ce0 exact local math on a captured-shape graph."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();root=Path(__file__).resolve().parents[1];receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';runtime=json.loads((root/'assets/traffic/pedestrian-runtime.json').read_text());graph=json.loads((root/'tests/fixtures/native-pedestrian-unit-attachment.json').read_text())['cases'][0]['graph']
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!=exe_sha or runtime['sourceCodeSha256']!=sha or runtime['sourceExecutableSha256']!=exe_sha:raise ValueError('Unsupported original source')
zero=runtime['values']['pedestrianSceneZeroReference'];u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);P=0x30000000;HANDLER=P;OWNER=P+0x1000;COMMON=P+0x2000;ACTOR=P+0x3000;GRAPH=P+0x4000;POINTS=P+0x6000;TANGENTS=P+0x7000;PATHS=P+0x8000;RECORD=P+0x9000;CORE=P+0xa000;VT=P+0xb000;UNIT=P+0xc000;WIDTH=P+0xd000;OFFSET=P+0xd010;S=0x10008000;STOP=0x40000000;GETUNIT=STOP+4;WIDTHRET=STOP+0x100;OFFSETRET=STOP+0x120
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
for at,target in[(WIDTHRET,WIDTH),(OFFSETRET,OFFSET)]:u.mem_write(at,b'\xd9\x05'+struct.pack('<I',target)+b'\xc2\x08\x00')
def hook(uc,at,size,data):
 if at in[0x73fb50,0x73fc40]:uc.reg_write(UC_X86_REG_EIP,WIDTHRET if at==0x73fb50 else OFFSETRET);return
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==0x73fcb0:value=RECORD if present else 0;pop=8
 elif at==0x6d1fc0:value=GRAPH-4;pop=12
 else:value=UNIT if unit is not None else 0;pop=4
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x73fcb0,0x6d1fc0,0x73fb50,0x73fc40,GETUNIT]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[];identity=[1,0,0,0,1,0,0,0,1]
for i in range(192):
 path=i%6;direction=i%2;parameter=[0,.25,.5,1][i%4];lateral=[0,.5,1][i%3];actor=dict(flags=0x5000000,field134=[-1,0,1][i%3]);common=dict(queueIdentity=path*2|direction,position=[-7.,-8.,-9.],direction=[-1.,-2.,-3.]);record=dict(previousParameter=-.5,nextParameter=parameter,previousLane=-.25,nextLane=lateral,agentId=0);width=[1.,3.,4.1][i%3];offset=[-1.1,0.,9.][i%3];present=bool(i%8);unit=None if i%7==0 else dict(flags=[0,2,7][i%3],position=[11.,22.,33.],scale=[.5,1.,2.][i%3],axes=identity if i%3 else[0,1,0,-1,0,0,0,0,1]);u.mem_write(P,bytes(0xe000))
 w(HANDLER+0xc,OWNER);w(OWNER+0x14,COMMON);w(HANDLER+0x44,CORE);w(CORE,VT);w(VT+0x8c,GETUNIT);w(COMMON+0x38,common['queueIdentity']);values(COMMON+0x3c,common['position']);values(COMMON+0x48,common['direction']);w(ACTOR+0x40,actor['flags']);w(ACTOR+0x134,actor['field134']);w(GRAPH+0x20,POINTS);w(GRAPH+0x44,graph['tangentCount']);w(GRAPH+0x48,TANGENTS);w(GRAPH+0x7c,PATHS)
 for j,point in enumerate(graph['nodePositions']):values(POINTS+12*j,point)
 for j,tangent in enumerate(graph['tangents']):values(TANGENTS+12*j,tangent)
 for j,row in enumerate(graph['paths']):u.mem_write(PATHS+28*j,struct.pack('<7i',*row['nodes'],*row['tangents'],-1,-1,row['nodeRecord']))
 values(RECORD,[record[k]for k in['previousParameter','nextParameter','previousLane','nextLane']]);w(RECORD+16,0);values(WIDTH,[width]);values(OFFSET,[offset]);values(0xfe5f88,zero)
 if unit is not None:u.mem_write(UNIT+0x24,struct.pack('<HH13f',unit['flags'],0,*unit['position'],unit['scale'],*unit['axes']))
 u.mem_write(S,struct.pack('<5I',STOP,ACTOR,0,direction,0x5dfe4d8c));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x742420,STOP,count=100000)
 cases.append(dict(actor=actor,common=common,record=record if present else None,direction=direction,bindings=dict(width=struct.unpack('<f',struct.pack('<f',width))[0],offset=struct.unpack('<f',struct.pack('<f',offset))[0],unitFrame=unit,zeroReference=zero),expected=dict(position=list(struct.unpack('<3f',u.mem_read(COMMON+0x3c,12))),direction=list(struct.unpack('<3f',u.mem_read(COMMON+0x48,12))))))
result=dict(format=1,routines=['00742420','00741ce0','0073cc40','00737ef0'],sourceCodeSha256=sha,sourceExecutableSha256=exe_sha,runtimeReceiptSha256=runtime['sourceReceiptSha256'],graph=graph,scope='Whole native initial private pose and its exact local curve/offset math execute. Existing queue lookup, logical-scene graph lookup, path width/offset and current source Unit are explicit interfaces; actual admitted zero-reference is used. No queue/actor creation or later signed/target heading is substituted.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original attached pedestrian poses')
