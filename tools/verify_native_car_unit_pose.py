"""Compare complete original driveway pose commit with actual curve/frame bodies."""
import argparse,hashlib,itertools,json,math,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-unit-pose.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text(encoding='utf-8'))['dump']).read_bytes();rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;CORE=H+0x400;CVT=H+0x800;OWNER=H+0xc00;COMMON=H+0x1000;ACTOR=H+0x2000;STYLES=H+0x3000;UNIT=H+0x4000;STOP=0x40000000;GETUNIT=STOP+0x10;S=0x10008000;ID=2;C=COMMON+ID*0x5c
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def vec(at):return list(struct.unpack('<3f',u.mem_read(at,12)))
calls=[]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);assert rd(sp+4)==ACTOR+0x4c;assert [rd(ACTOR+0x4c),rd(ACTOR+0x50)]==[4,123];calls.append(['unit',[4,123]]);ret=rd(sp);uc.reg_write(UC_X86_REG_EAX,UNIT);uc.reg_write(UC_X86_REG_ESP,sp+8);uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,hook,begin=GETUNIT,end=GETUNIT)
curves=[[[0,0,0],[30,70,5],[90,-20,8],[120,0,0]],[[0,0,0],[40,0,0],[80,0,0],[120,0,0]],[[0,0,0],[0,0,10],[0,0,20],[0,0,30]]]
rows=[]
for index,(curve,mode,kind,lanes,hand,rotate,identity)in enumerate(itertools.product(curves,[-1,0,1,2],[0x5dfe4d8c,0x01994745,0x8d31b469],[0,1,3,-2],[False,True],[False,True],[0x54abdf8c,0xcad37bd0])):
 angle=index*.137;c=f(math.cos(angle));s=f(math.sin(angle));rows.append(dict(curve=curve,mode=mode,kind=kind,laneCount=lanes,leftHandTraffic=hand,identity30=identity,width=f(5.45),offset=f(.7),flags=0,frame=dict(flags=2 if rotate else 0,scale=[-1,0,.75,1,2][index%5],position=[f(100.3),f(-200.1),f(50.2)],axes=[c,s,0,-s,c,0,0,0,1])))
rows.extend(dict(rows[index],flags=0x04000000)for index in range(16))
cases=[]
for row in rows:
 calls=[];u.mem_write(H,bytes(0x10000));w(H+0x44,CORE);w(CORE,CVT);w(CVT+0x8c,GETUNIT);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0xa8,STYLES);w(H+0x30,row['identity30']);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]));w(ACTOR+0x40,row['flags']);w(ACTOR+0x4c,4);w(ACTOR+0x50,123);u.mem_write(ACTOR+0x1cc,struct.pack('<h',2));u.mem_write(ACTOR+0x19c,struct.pack('<f',.25));u.mem_write(ACTOR+4,struct.pack('<12f',*[row['curve'][point][axis]for axis in range(3)for point in range(4)]));w(STYLES+2*32+4,row['laneCount']);u.mem_write(STYLES+2*32+8,struct.pack('<f',row['width']));u.mem_write(STYLES+2*32+16,struct.pack('<f',row['offset']));frame=row['frame'];w(UNIT+0x24,frame['flags']);u.mem_write(UNIT+0x28,struct.pack('<13f',*frame['position'],frame['scale'],*frame['axes']));u.mem_write(C+0x3c,struct.pack('<6f',9,8,7,6,5,4))
 for i,value in enumerate([STOP,ACTOR,ID,row['mode'],row['kind']]):w(S+4*i,value)
 u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x721860,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original attached pose did not finish')
 cases.append(dict(input=row,expected=dict(calls=calls,laneBias=struct.unpack('<f',u.mem_read(ACTOR+0x19c,4))[0],position=vec(C+0x3c),direction=vec(C+0x48))))
result=dict(format=1,routine='00721860',unhookedRoutines=['00624b10','004b9550'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,alternateHandlerZ=dict(address='00d26b08',value=struct.unpack_from('<f',rdata,0xd26b08-0xcee000)[0]),scope='Complete source-unit pose commit with actual native curve evaluation and complete 56-byte unit-frame copy. Source lifetime-reference lookup is explicit. Tests original lateral/direction asymmetry, Float32 sum orders, unit scale/rotation/position, exact alternate handler Z and waiting early return. Not actor creation, graph-to-road connector generation or live city traffic.',cases=[])
text=json.dumps(result,indent=2).replace('"cases": []','"cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in cases)+'\n  ]');a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Compared',len(cases),'complete original attached pose executions')
