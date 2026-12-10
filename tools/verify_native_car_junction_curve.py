"""Execute complete00722CF0 with its unchanged combined cubic evaluator."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-junction-curve.json')])
exec(Path(__file__).with_name('verify_native_car_following_obstruction.py').read_text().split('rng=random.Random(0x71f170)')[0])
from unicorn import UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX
PROFILES=H+0x5000;STYLES=H+0x6000;BOUNDS=H+0x7000;OUTPUT=H+0x8000
row={};calls=[]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=struct.unpack('<I',uc.mem_read(sp,4))[0];arg=lambda i:struct.unpack('<I',uc.mem_read(sp+4+i*4,4))[0]
 if at==0x60a370:
  path,out=arg(0),arg(1);calls.append(['curve',path]);u.mem_write(out,struct.pack('<12f',*[row['curves'][path][j][axis]for axis in range(3)for j in range(4)]));pop=2;value=out
 elif at==0x720a60:assert[arg(0),arg(1),arg(2)]==[ACTOR,7,0];calls.append(['lane',7,0]);pop=3;value=row['nextLane']
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x60a370,0x720a60]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def curve(at):return[[rf(at+axis*16+j*4)for axis in range(3)]for j in range(4)]
rng=random.Random(0x722cf0);cases=[]
for i in range(512):
 row=dict(fromPath=i&1,toPath=i>>1&1,fromDirection=i>>2&1,toDirection=i>>3&1,leftHandTraffic=bool(i&16),lane=i%4,nextLane=i>>2&3,laneBias=f(rng.choice([.45,.5,.55])),previousLane=f(rng.choice([0,.5,1.5,2.5,3])),writeActor=bool(i&32),curves=[[[f(rng.uniform(-100,100)+j*30),f(rng.uniform(-50,50)+j*15),f(rng.uniform(-10,10))]for j in range(4)]for path in range(2)],styles=[dict(width=f(rng.choice([0,2.7,3.5,5])),offset=f(rng.choice([0,1,2.5])))for path in range(2)],intervals=[dict(minimum=[f(.1+j*.01)for j in range(4)],maximum=[f(.9-j*.01)for j in range(4)],oppositeMinimum=[f(.2+j*.01)for j in range(4)],oppositeMaximum=[f(.8-j*.01)for j in range(4)])for path in range(2)])
 calls=[];u.mem_write(H,bytes(0x10000));w(H+0x110,PROFILES);w(H+0xa8,STYLES);w(H+0x21c,BOUNDS);u.mem_write(H+0x1cc,bytes([row['leftHandTraffic']]));u.mem_write(ACTOR+0x1d2,bytes([row['lane']]));fw(ACTOR+0x19c,row['laneBias']);fw(REC+8,row['previousLane']);w(REC+16,7)
 initial=[[9+j,8+j,7+j]for j in range(4)];u.mem_write(ACTOR+4,struct.pack('<12f',*[initial[j][axis]for axis in range(3)for j in range(4)]))
 for path in range(2):
  w(PROFILES+path*56+20,path);fw(STYLES+path*32+8,row['styles'][path]['width']);fw(STYLES+path*32+16,row['styles'][path]['offset']);b=row['intervals'][path];u.mem_write(BOUNDS+path*76,struct.pack('<16f',*b['minimum'],*b['maximum'],*b['oppositeMinimum'],*b['oppositeMaximum']))
 for j,n in enumerate([STOP,row['fromPath'],row['fromDirection'],row['toPath'],row['toDirection'],REC,ACTOR,0 if row['writeActor']else OUTPUT]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x722cf0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original junction curve did not finish')
 cases.append(dict(input=row,expected=dict(curve=curve(ACTOR+4 if row['writeActor']else OUTPUT),actorCurve=curve(ACTOR+4),calls=[*calls])))
result=dict(format=1,routine='00722cf0',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,unhookedRoutines=['00624b10'],scope='Complete original curve producer with combined cubic evaluation unchanged. Source graph curve lookup and future-lane owner are explicit interfaces. Both temporary output and canonical actor publication, every direction/traffic side and same-path epsilon are exercised. Curves/lane tables are controlled source inputs, not invented live trips.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original junction turn curves')
