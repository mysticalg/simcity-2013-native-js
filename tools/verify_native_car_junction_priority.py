"""Execute original72C3A0 including original71F6E0 crossing-mask query."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-junction-priority.json')])
exec(Path(__file__).with_name('verify_native_car_road_clearance.py').read_text().split('rng=random.Random(0x72b890)')[0])
REC=P+0x4c000;lane_queries=[]
def lane_hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);actor,id,index=[rd(sp+4+j*4)for j in range(3)];assert actor==af(id) and index==0;lane_queries.append(id);uc.reg_write(UC_X86_REG_EAX,row['lanes'][str(id)]);uc.reg_write(UC_X86_REG_ESP,sp+16);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,lane_hook,begin=0x720a60,end=0x720a60)
rng=random.Random(0x72c3a0);cases=[]
for i in range(512):
 count=1+i%6;g=graph([[0,j+1]for j in range(count)]);samples=[[j+1.0 for j in range(10)]for k in range(count)]
 def pool():return[[dict(records=[[0,0,0,0,rng.choice([7,8,9,10,0xffffffff])]for j in range(rng.randrange(5))],pastEndWord=0)for side in [0,1]]for path in range(count)]
 actors={str(id):dict(flags=rng.choice([0,0x20,0x200,0x220]),currentSpeed=0,field170=-1,field164=4,field178=.5,laneBytes=[rng.randrange(6),0,rng.randrange(6)],nextPath=0,curveSamples=samples[0],rows=[[rng.randrange(count)*2+1,0,0],[rng.randrange(count)*2,0,0]],field1ce=rng.choice([0,1,5,300,65535]))for id in range(7,11)}
 intervals=[dict(minimum=[0]*4,maximum=[1]*4,crossingMasks=[[rng.randrange(256)for j in range(4)]for side in [0,1]])for path in range(count)]
 source=dict(graph=g,samples=samples,lengths=[10]*count,intervals=intervals,primary=pool(),secondary=pool(),actors=actors,connections={},lanes={str(id):rng.randrange(4)for id in range(7,11)},path=0,direction=1)
 setup(source);lane_queries=[];w(REC+16,7)
 for path,item in enumerate(g['paths']):
  w(PRIMARY+path*56,item['nodes'][0]);w(PRIMARY+path*56+4,item['nodes'][1]);u.mem_write(BOUNDS+path*76+64,bytes(sum(intervals[path]['crossingMasks'],[])))
 for id,actor in actors.items():
  at=af(int(id));u.mem_write(at+0x1ce,struct.pack('<H',actor['field1ce']))
  for j,entry in enumerate(actor['rows']):u.mem_write(at+0x9c+j*4,struct.pack('<hBB',*entry))
 result=run(0x72c3a0,[REC,af(7),0,1],boolean=True)
 cases.append(dict(input=source,expected=dict(result=result,actors=[*actor_queries],lanes=[*lane_queries])))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,routines=['0072c3a0','0071f6e0','0060a2a0','0060a0e0'],scope='Complete original priority/yield body, original crossing-mask query, and original incident ring traversal. Real actor and future-lane lookups are explicit owner boundaries. Controlled queue/mask/ticket fixtures do not inject any live browser actor.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original junction priority queries')
