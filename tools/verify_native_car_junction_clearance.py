"""Execute complete0072BD10 with real lanes, graph rings and node classifiers."""
import sys
from pathlib import Path
#Reuse the pinned original-image mapper and the already verified node/queue
#storage fixture owners. Only this generator's output default differs.
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-junction-clearance.json')])
exec(Path(__file__).with_name('verify_native_car_road_clearance.py').read_text().split('rng=random.Random(0x72b890)')[0])
REC=P+0x4c000;RES=P+0x4c100;queries=[]
def query_hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);actor,id,index=[rd(sp+4+i*4)for i in range(3)];assert actor==af(id)
 kind='cache'if at==0x71e1e0 else'lane';queries.append([kind,id,index]);values=row['caches'if kind=='cache'else'lanes'][str(id)];value=values[index]if index<len(values)else values[-1]
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+16);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x71e1e0,0x720a60]:u.hook_add(UC_HOOK_CODE,query_hook,begin=at,end=at)
rng=random.Random(0x72bd10);cases=[]
for i in range(512):
 arms=2+i%4;g=graph([[0,node+1]for node in range(arms)]);count=len(g['paths']);lengths=[rng.choice([3,8,20,100])for path in range(count)];tables=[[f(length*(j+1)/10)for j in range(10)]for length in lengths]
 def pool():return[[dict(records=[[bits(rng.choice([0,.1,.5,.9,1])),0,0,0,rng.choice([8,9,10,0xffffffff])]for j in range(rng.randrange(4))],pastEndWord=0)for side in[0,1]]for path in range(count)]
 actors={str(id):dict(flags=rng.choice([0,1]),currentSpeed=f(rng.choice([0,1,10,10.000001,12])),field16c=f(rng.choice([1,3.3,5])),field170=f(rng.choice([-5,-2.7,-1,0,2])),field164=20,field178=.5,laneBytes=[rng.choice([0,1,255]),0,rng.choice([0,1,255])],nextPath=2,curveSamples=tables[0],rows=[[rng.randrange(count)*2,0,0],[rng.randrange(count)*2,0,0]])for id in range(7,11)}
 actors['7']['flags']=0x20000 if i%9==0 else 0
 caches={str(id):[1,2+(i>>2&1)]+[0]*20 for id in range(7,11)}
 if actors['7']['flags']&0x20000:caches['7'].insert(1,1)
 if i%13==0:caches['7']=[0]*20
 lanes={str(id):[rng.choice([0,1])for j in range(24)]for id in range(7,11)}
 connections={}if i%7==0 else{'0':[dict(encodedPath=path*2,kind=rng.choice([2,3,4,5]))for path in range(count)]}
 intervals=[dict(minimum=[f(rng.choice([0,.1,.2]))for j in range(4)],maximum=[f(rng.choice([.8,.9,1]))for j in range(4)],oppositeMinimum=[f(rng.choice([0,.1,.2]))for j in range(4)],oppositeMaximum=[f(rng.choice([.8,.9,1]))for j in range(4)])for path in range(count)]
 row=dict(graph=g,samples=tables,lengths=lengths,primary=pool(),secondary=pool(),actors=actors,connections=connections,intervals=intervals,caches=caches,lanes=lanes,distance2a4=f(rng.choice([0,1,3])),reservations=[dict(encodedPath=1 if i%17==0 else 4)]if i%17 in[0,1]else[],path=0,direction=1)
 setup(row);queries=[];w(REC+16,7);fw(H+0x2a4,row['distance2a4']);w(af(7)+0xcc,RES);w(af(7)+0xd0,RES+12*len(row['reservations']))
 for j,res in enumerate(row['reservations']):w(RES+j*12+4,res['encodedPath'])
 for id,actor in row['actors'].items():
  at=af(int(id));fw(at+0x16c,actor['field16c'])
  for j,entry in enumerate(actor['rows']):u.mem_write(at+0x9c+j*4,struct.pack('<hBB',*entry))
 for path,b in enumerate(intervals):u.mem_write(BOUNDS+path*76+32,struct.pack('<8f',*b['oppositeMinimum'],*b['oppositeMaximum']))
 result=run(0x72bd10,[REC,af(7),0,1],boolean=True);cases.append(dict(input=row,expected=dict(result=result,actors=[*actor_queries],nodes=[*node_queries],queries=[*queries])))
result=dict(format=1,routine='0072bd10',sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,unhookedRoutines=['0060a2a0','0060a0e0','006c79b0','006c72e0','006c67f0','006c6810','006c4f50'],scope='Whole original junction-clearance body including source queue traversal, real graph incident rings, native node membership/classification bodies and actual ten-sample arithmetic. Actor/cache/future-lane and underlying node-map lookup are explicit source owner boundaries. Topology and queues are controlled fixtures, not invented production trips.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original junction-clearance queries')
