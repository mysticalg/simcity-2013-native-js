"""Execute unchanged7345E9..73482B moving-junction phase and lane kernels."""
import sys,random
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-moving-junction.json')])
exec(Path(__file__).with_name('verify_native_car_stopped_turn.py').read_text().split('cases=[]')[0])
def extra(uc,at,size,opaque):
 if at in [0x734987,0x73498e]:uc.emu_stop();return
 sp=uc.reg_read(UC_X86_REG_ESP);arg=lambda i:rd(sp+4+i*4)
 if at==0x6cb190:calls.append(['special',arg(0)]);value=int(row['special']);pop=4
 else:assert at==0x720e00 and arg(0)==ACTOR;calls.append(['acquire']);value=0;pop=4
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in [0x6cb190,0x720e00,0x734987,0x73498e]:u.hook_add(UC_HOOK_CODE,extra,begin=at,end=at)
rng=random.Random(0x7345e9);cases=[]
for i in range(512):
 path=i%4;direction=i>>2&1;nextPath=i>>3&3;nextSide=i>>5&1;flags=[0,8,0x200,0x208,0x01000000,0x01000008,0x400000,0x02000208][i>>6&7]
 actor=dict(flags=flags,rows=[[path*2|direction,3,0],[nextPath*2|nextSide,3,0]],laneBytes=[i%4]*3,field17c=f(.321),curve=[[0,0,0],[5,0,0],[10,0,0],[15,0,0]],curveSamples=[f((j+1)*1.5)for j in range(10)])
 intervals=[{key:[f(rng.choice([0,.2,.8,1]))for j in range(4)]for key in['minimum','maximum','oppositeMinimum','oppositeMaximum']}for k in range(4)]
 row=dict(actor=actor,path=path,direction=direction,lane=(i//3)%4,intervals=intervals,special=bool(i&4),outputs=dict(nextParameter=f(rng.choice([0,.1,.5,.9,1])),overflow=f(rng.choice([0,.01,1,60])),removeOld=False,queueIdentity=-1),entry=dict(parameter=f((i%5+1)/10),removeOld=bool(i&16),queueIdentity=i%8),newCurve=[[0,0,0],[10,0,0],[20,0,0],[30,0,0]])
 calls=[];u.mem_write(P,bytes(0x20000));w(H+0x21c,BOUNDS);w(H+0xdc,LIB);w(REC+16,7);w(ACTOR+0x40,actor['flags']);fw(ACTOR+0x17c,actor['field17c']);u.mem_write(ACTOR+0x1d0,bytes(actor['laneBytes']));store_rows(actor['rows']+[[-1,3,0]for j in range(10)]);curve(ACTOR+4,actor['curve']);u.mem_write(ACTOR+0x134,struct.pack('<10f',*actor['curveSamples']))
 for j,b in enumerate(intervals):u.mem_write(BOUNDS+j*76,struct.pack('<16f',*[n for key in ['minimum','maximum','oppositeMinimum','oppositeMaximum']for n in b[key]]))
 fw(S+0x10,row['outputs']['nextParameter']);fw(S+0x14,row['outputs']['overflow']);w(S+0x18,-1);w(S+0x68,0);w(S+0x6c,path);w(S+0x70,direction)
 u.reg_write(UC_X86_REG_ESI,ACTOR);u.reg_write(UC_X86_REG_EBX,REC);u.reg_write(UC_X86_REG_EDI,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x7345e9,0x40000000,count=100000)
 if u.reg_read(UC_X86_REG_EIP)not in [0x734987,0x73498e]:raise ValueError('Original moving-junction phase did not finish')
 expected=dict(flags=rd(ACTOR+0x40),field17c=rf(ACTOR+0x17c),curve=[[rf(ACTOR+4+(axis*4+j)*4)for axis in range(3)]for j in range(4)],curveSamples=list(struct.unpack('<10f',u.mem_read(ACTOR+0x134,40))),outputs=dict(nextParameter=rf(S+0x10),overflow=rf(S+0x14),removeOld=bool(rd(S+0x68)&255),queueIdentity=si(S+0x18)))
 cases.append(dict(input=row,expected=expected,calls=list(calls)))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,routines=['007339e0:007345e9..0073482b','006c68e0','006c5060','0071f7f0'],scope='Unchanged complete moving-junction phase, real lane-boundary query, curve sampling and distance inversion. Special-path membership, curve production, occupancy acquisition and731EC0 entry are explicit verified owner boundaries. No real City actor is fabricated.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original moving-junction phases')
