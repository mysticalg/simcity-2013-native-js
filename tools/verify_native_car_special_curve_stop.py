"""Execute whole72F9C0 with real node pairing and sampled length getters."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-special-curve-stop.json')])
exec(Path(__file__).with_name('verify_native_car_road_clearance.py').read_text().split('rng=random.Random(0x72b890)')[0])
REC=P+0x4c000;STYLES=P+0x48000;PENDING=P+0x46000;calls=[]
def selected_hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);arg=lambda j:rd(sp+4+j*4);args=lambda count:[si(sp+4+j*4)for j in range(count)]
 if at in[0x6c72e0,0x6c7030]:calls.append(['kind'if at==0x6c72e0 else'paired',*args(2)]);return
 if at==0x72bd10:
  assert args(4)==[REC,af(7),row['path'],row['direction']];calls.append(['clear',row['path'],row['direction']]);value=int(row['clear']);pop=4
 elif at in[0x71e1e0,0x720a60]:
  actor,id,index=args(3);assert actor==af(id);key='cache'if at==0x71e1e0 else'lane';calls.append([key,id,index]);value=row['cached']if key=='cache'else row['lane'];pop=3
 elif at==0x6cbe20:calls.append(['transition',*args(3)]);value=row['transition'];pop=3
 elif at==0x72e6d0:
  id,path,direction,lane=args(4);distance=rf(sp+20);budget=arg(5);fromself=arg(6);calls.append(['blocker',id,path,direction,lane,distance,rf(budget),bool(fromself)]);value=row['blocker'];pop=7
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x72bd10,0x71e1e0,0x720a60,0x6cbe20,0x72e6d0,0x6c72e0,0x6c7030]:u.hook_add(UC_HOOK_CODE,selected_hook,begin=at,end=at)
rng=random.Random(0x72f9c0);cases=[]
for i in range(640):
 count=4;g=graph([[0,j+1]for j in range(count)]);tables=[[f((j+1)*rng.choice([1,3.25,10]))for j in range(10)]for path in range(count)]
 for table in tables:table.sort()
 kinds=[1,2,3,4,5,6];kind=kinds[i%6];pairs=[[[0,1],[2,3]],[[0,-1],[1,2]],[[2,1],[0,3]],[[-1,-1],[0,1]]][i%4]
 def empty():return[[dict(records=[],pastEndWord=0)for side in[0,1]]for path in range(count)]
 pending=[[[(rng.randrange(-1,4)*2+(i>>j&1))for j in range(rng.randrange(5))]for side in[0,1]]for path in range(count)]
 records=[dict(encodedPath=path*2,kind=kind if path==0 else rng.choice(kinds))for path in range(count)if i%13 or path!=3]
 source=dict(graph=g,samples=tables,lengths=[table[-1]for table in tables],primary=empty(),secondary=empty(),actors={},connections={'0':records}if i%17 else{},intervals=[dict(minimum=[0]*4,maximum=[1]*4)for path in range(count)],path=0,direction=1,index=i%12,clear=i%7!=0,cached=rng.randrange(count)*2+(i&1),lane=i%4,transition=rng.randrange(4),blocker=rng.choice([-1,8]),pairs=pairs,pending=pending,laneCounts=[rng.choice([1,2,3,4])for path in range(count)])
 setup(source);calls=[];w(REC+16,7);w(H+0xa8,STYLES)
 for j,pair in enumerate(pairs):w(NODE_RECORDS+0x94+j*32,pair[0]);w(NODE_RECORDS+0x98+j*32,pair[1])
 for path in range(count):
  w(PRIMARY+path*56+20,path);w(STYLES+path*32+4,source['laneCounts'][path])
  for side in[0,1]:
   entries=pending[path][side];target=PENDING+(path*2+side)*64;at=SECONDARY+path*64+(side+2)*16;w(at,target);w(at+4,target+len(entries)*4)
   for j,value in enumerate(entries):w(target+j*4,value)
 result=run(0x72f9c0,[REC,af(7),0,1,source['index']],boolean=True);cases.append(dict(input=source,expected=dict(result=result,calls=[*calls])))
result=dict(format=1,routines=['0072f9c0','006c72e0','006c7030','006c67f0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,
 scope='Whole original stop query plus genuine node classification, paired-path lookup and sample-length getter. Existing separately verified junction clearance, cache/lane lookup, transition classification and recursive blocker are explicit owner boundaries. Includes real pending-path vectors and registered lane-count reads. Controlled inputs do not inject live traffic or grant right of way.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original special-curve stop queries')
