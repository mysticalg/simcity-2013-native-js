"""Execute original stopped-turn source phase with its actual stored-cache scan."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_EDI,UC_X86_REG_ESI,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_XMM0
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--waiting',action='store_true');p.add_argument('--ticketed',action='store_true');p.add_argument('--signal',action='store_true');p.add_argument('--out',type=Path);a=p.parse_args();a.waiting=a.waiting or a.ticketed or a.signal;a.out=a.out or Path(__file__).resolve().parents[1]/('tests/fixtures/native-car-signal-waiting.json'if a.signal else'tests/fixtures/native-car-ticketed-waiting.json'if a.ticketed else'tests/fixtures/native-car-junction-waiting.json'if a.waiting else'tests/fixtures/native-car-stopped-turn.json');code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha=hashlib.sha256(code).hexdigest();data_sha=hashlib.sha256(data).hexdigest()
if code_sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39' or data_sha not in {'b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb','98f56a59e82927332f579b19d4aafb2eb2e63847112cb5faafe3bfed783e7868'}:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;H=P;ACTOR=P+0x1000;REC=P+0x2000;COMMON=P+0x2400;GRAPH=P+0x3000;PATHS=P+0x4000;BOUNDS=P+0x5000;LIB=P+0x6000;S=0x10008000
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def store_rows(rows):
 for j,value in enumerate(rows):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',*value))
def read_rows():return[list(struct.unpack('<hBB',u.mem_read(ACTOR+0x9c+j*4,4)))for j in range(12)]
def curve(at,controls):u.mem_write(at,struct.pack('<12f',*[controls[i][axis]for axis in range(3)for i in range(4)]))
row={};calls=[]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0
 if at==0x6c79b0:
  node=arg(0);calls.append(['node',node]);value=node in row['registeredNodes'];pop=1
 elif at==0x71e1e0:
  assert arg(0)==ACTOR and arg(1)==7;index=arg(2);calls.append(['cache',index]);value=read_rows()[index][0];pop=3
 elif at==0x7294b0:
  assert arg(0)==ACTOR and arg(1)==COMMON and arg(2)==REC;calls.append(['initialize',arg(3),arg(4),arg(5)]);store_rows(row['initializedRows']);pop=6
 elif at==0x720a60:
  assert arg(0)==ACTOR and arg(1)==7 and arg(2)==0;calls.append(['lane',0]);value=row['lane'];pop=3
 elif at==0x6c72e0:calls.append(['kind',arg(0),arg(1)]);value=row['kind'];pop=2
 elif at==0x6c6f50:calls.append(['request',arg(0),arg(1)]);pop=2
 elif at==0x6c74a0:calls.append(['stops',arg(0),arg(1)]);value=row['stopped'];pop=2
 elif at==0x6c77e0:calls.append(['occupancy',arg(0),arg(1),arg(2)]);pop=3
 elif at==0x6c7360:calls.append(['opposite',arg(0),arg(1)]);value=row['oppositeKind'];pop=2
 elif at==0x6c7030:calls.append(['paired',arg(0),arg(1)]);value=row['paired'];pop=2
 elif at==0x72bd10:calls.append(['clear',arg(2),arg(3)]);value=row['clear'];pop=4
 elif at==0x72c3a0:calls.append(['priority',arg(2),arg(3)]);value=row['priority'];pop=4
 elif at==0x72e6d0:calls.append(['blocker',arg(0),arg(1),arg(2),arg(3),rf(sp+20),bool(arg(6))]);value=row['blocker'];pop=7
 elif at==0x6cbe20:calls.append(['transition',arg(0),arg(1),arg(2)]);value=row['transition'];pop=3
 elif at==0x6c7170:calls.append(['opposites',arg(0),arg(1)]);u.mem_write(arg(2),struct.pack('<2i',*row['opposites']));pop=3
 elif at==0x6c6c80:calls.append(['emptyRequest',arg(0),arg(1)]);pop=2
 elif at==0x728e30:
  identity=si(arg(0));calls.append(['actor',identity]);value=P+0x10000+(identity-8)*512;pop=1
 elif at==0x731ec0:
  assert arg(0)==REC and arg(1)==ACTOR;calls.append(['enter',arg(2),arg(3),rf(sp+32)]);fw(arg(4),row['entry']['parameter']);u.mem_write(arg(5),bytes([row['entry']['removeOld']]));w(arg(6),row['entry']['queueIdentity']);pop=8
 else:
  assert at==0x722cf0 and arg(4)==REC and arg(5)==ACTOR;calls.append(['curve',arg(0),arg(1),arg(2),arg(3)]);curve(ACTOR+4,row['newCurve']);pop=7
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x6c79b0,0x71e1e0,0x7294b0,0x720a60,0x6c72e0,0x6c6f50,0x722cf0,0x6c74a0,0x6c77e0,0x731ec0,0x6c7360,0x6c7030,0x72bd10,0x72c3a0,0x72e6d0,0x6cbe20,0x6c7170,0x6c6c80,0x728e30]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i in range(256):
 rows=[[j%4*2|(i&1),3,0]for j in range(12)];mode=i%8
 if mode in[0,1]:rows[2][0]=-1
 if mode in[2,3]:rows[1][0]=rows[0][0]
 initialized=[[((j+1)%4)*2|((i>>1)&1),3,0]for j in range(12)]
 paths=[dict(nodes=[path*2,path*2+1])for path in range(4)];registered=[]if mode==0 else[paths[0 if mode==1 else(i//8)%2]['nodes'][(i&1)^1]]
 actor=dict(flags=1|16|([0,0x20000,0x400,0x200][(i//2)%4]),currentSpeed=f(.25),stopDistance174=f([0,.25,.5,2][(i//32)%4]),field17c=f(.7),field1ce=0,rows=rows,curve=[[0,0,0],[5,0,0],[10,0,0],[15,0,0]],curveSamples=[f((j+1)*1.5)for j in range(10)])
 if a.waiting:actor['flags']=0x40|(0x200 if i&2 else 0);actor['laneBytes']=[i%4]*3;actor['field1c8']=actor['field1ca']=-1
 if a.ticketed:actor['flags']=0x20|(0x200 if i&2 else 0);actor['field1c0']=-1 if i%3 else 7
 if a.signal:actor['flags']=0x80|(0x200 if i&2 else 0)
 intervals=[{key:[f((path*5+k+1)/100)for k in range(4)]for key in['minimum','maximum','oppositeMinimum','oppositeMaximum']}for path in range(4)]
 row=dict(actor=actor,paths=paths,registeredNodes=registered,initializedRows=initialized,lane=(i//3)%4,kind=1+(i//5)%6,intervals=intervals,ticket=(i*997)&0xffff,newCurve=[[0,0,0],[10,0,0],[20,0,0],[30,0,0]])
 if a.waiting:row.update(stopped=bool(i&8),path=i%4,direction=i&1,parameter=f((i%9+1)/12),entry=dict(parameter=f((i%5+1)/10),removeOld=bool(i&16),queueIdentity=i%8))
 if a.ticketed:row.update(oppositeKind=3 if i%3 else 1,paired=-1 if i%4 else(i//4)%8,clear=bool(i&8),priority=bool(i&16),blocker=-1 if i%5 else 8,lengths=[f(40+j*10)for j in range(4)])
 if a.signal:
  row.update(kind=5 if i%3 else 1+(i//3)%6,transition=3 if i%2 else 1,opposites=[-1 if i%7==0 else 4+(i&1),-1 if i%11==0 else 6+((i>>1)&1)],primary=[dict(queues=[[],[]])for _ in range(4)],secondary=[dict(queues=[[],[]],pendingPaths=[[],[]])for _ in range(4)],others={str(j):dict(field1ca=actor['rows'][1][0]if(i+j)%3==0 else-1)for j in range(8,12)})
  for j,encoded in enumerate(row['opposites']):
   if encoded<0:continue
   path=encoded>>1;side=(~encoded)&1
   if i&4:row['secondary'][path]['queues'][side].append([0,0,0,0,8+j])
   if i&16:row['secondary'][path]['pendingPaths'][side].append(actor['rows'][1][0]if i&32 else 0)
   if i&64:row['primary'][path]['queues'][side].append([0,0,0,0,0xffffffff])
 calls=[];u.mem_write(P,bytes(0x20000));w(H+0xa4,GRAPH);w(GRAPH+0x7c,PATHS);w(H+0x21c,BOUNDS);w(H+0xdc,LIB);w(REC+16,7)
 for path,record in enumerate(paths):
  for direction,node in enumerate(record['nodes']):w(PATHS+(path*7+direction)*4,node)
  u.mem_write(BOUNDS+path*76,struct.pack('<16f',*[n for key in['minimum','maximum','oppositeMinimum','oppositeMaximum']for n in intervals[path][key]]))
 w(ACTOR+0x40,actor['flags']);fw(ACTOR+0x15c,actor['currentSpeed']);fw(ACTOR+0x174,actor['stopDistance174']);fw(ACTOR+0x17c,actor['field17c']);store_rows(rows);curve(ACTOR+4,actor['curve']);u.mem_write(ACTOR+0x134,struct.pack('<10f',*actor['curveSamples']));u.mem_write(0xfe5cdc,struct.pack('<H',row['ticket']))
 if a.waiting:
  u.mem_write(ACTOR+0x1d0,bytes(actor['laneBytes']));u.mem_write(ACTOR+0x1c8,struct.pack('<hh',-1,-1));fw(REC,row['parameter']);fw(S+0x10,0);fw(S+0x14,0);w(S+0x18,-1);w(S+0x68,0);w(S+0x6c,row['path']);w(S+0x70,row['direction'])
 if a.ticketed:
  w(ACTOR+0x1c0,actor['field1c0']);w(LIB+0xa0,P+0x7000)
  for j,length in enumerate(row['lengths']):fw(P+0x7000+j*80+36,length)
 if a.signal:
  w(H+0x110,P+0x9000);w(H+0x22c,P+0xa000)
  for path in range(4):
   for side in[0,1]:
    for owner,table,stride,offset in[(row['primary'],P+0x9000,56,24),(row['secondary'],P+0xa000,64,0)]:
     queue=owner[path]['queues'][side];address=P+0xc000+(path*4+side*2+(owner is row['secondary']))*128;vector=table+path*stride+offset+side*16;w(vector,address);w(vector+4,address+len(queue)*20)
     for j,words in enumerate(queue):u.mem_write(address+j*20,struct.pack('<5I',*words))
    pending=row['secondary'][path]['pendingPaths'][side];address=P+0xe000+(path*2+side)*64;vector=P+0xa000+path*64+32+side*16;w(vector,address);w(vector+4,address+len(pending)*4)
    for j,encoded in enumerate(pending):w(address+j*4,encoded)
  for identity,value in row['others'].items():u.mem_write(P+0x10000+(int(identity)-8)*512+0x1ca,struct.pack('<h',value['field1ca']))
 w(S+0x74,REC);w(S+0x2c,REC+16);w(S+0x1c,COMMON)
 for reg,value in[(UC_X86_REG_ESP,S),(UC_X86_REG_ESI,ACTOR),(UC_X86_REG_EDI,H),(UC_X86_REG_ECX,H),(UC_X86_REG_EBX,REC),(UC_X86_REG_XMM0,0x3f000000)]:u.reg_write(reg,value)
 u.reg_write(UC_X86_REG_EAX,actor['flags']);begin,end=(0x734038,0x734987)if a.waiting else(0x733afe,0x733cda)
 if a.ticketed:begin=0x733d97
 if a.signal:begin=0x73414a
 try:u.emu_start(begin,end,count=10000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),i,row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError('Original stopped-turn phase did not finish')
 output=dict(flags=rd(ACTOR+0x40),currentSpeed=rf(ACTOR+0x15c),field17c=rf(ACTOR+0x17c),field1ce=struct.unpack('<H',u.mem_read(ACTOR+0x1ce,2))[0],rows=read_rows(),curve=[[rf(ACTOR+4+axis*16+j*4)for axis in range(3)]for j in range(4)],curveSamples=[rf(ACTOR+0x134+j*4)for j in range(10)])
 if a.waiting:output.update(field1c8=struct.unpack('<h',u.mem_read(ACTOR+0x1c8,2))[0],field1ca=struct.unpack('<h',u.mem_read(ACTOR+0x1ca,2))[0],outputs=dict(nextParameter=rf(S+0x10),overflow=rf(S+0x14),removeOld=bool(u.mem_read(S+0x68,1)[0]),queueIdentity=si(S+0x18)))
 cases.append(dict(input=row,expected=output,ticket=struct.unpack('<H',u.mem_read(0xfe5cdc,2))[0],calls=[*calls]))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,routines=['00733afe..00733cda','00720d90','0071dc10','006c68e0'],scope='Original stopped-turn phase, actual twelve-row scan and entry-kind switch. Registry/cache/route/lane/curve providers are explicit source interfaces; initial ticket is controlled, not asserted as a live default.',cases=cases)
if a.waiting:result.update(routines=['00734038..0073413f','00720d90','0071dc10','0071f7f0','00720e00','006c68e0'],scope='Original kind1 waiting phase with stored-cache scan, entry-kind switch, interval predicate and occupancy word writes. Node registry/cache/kind/stopping/curve/incident-counter/curve-entry providers are explicit original interfaces. Initial ticket is controlled, not asserted as a live default.')
if a.ticketed:result.update(routines=['00733d97..00734038','00720d90','0071dc10','0071f7f0','00720e00','006c68e0','006c67f0'],scope='Original ticketed kind3 waiting phase with actual stored-cache scan, entry-kind writes, interval predicate and occupancy word writes. Registry/cache/kind/opposing-priority/clearance/curve/counter/entry boundaries remain explicit original interfaces.')
if a.signal:result.update(routines=['0073414a..00734516','00720d90','0071dc10','0071f7f0','00720e00','006c68e0'],scope='Original signal-kind5 waiting phase including actual secondary actor and pending-path scans. Registry/cache/kind/transition/opposing-pair/signal/curve/counter/entry boundaries are explicit original interfaces.')
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original stopped-turn phases')
