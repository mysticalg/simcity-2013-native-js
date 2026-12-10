"""Execute original721460 with its actual installed SSE2 atan2 implementation."""
import sys,math,pefile
from pathlib import Path
crt_index=sys.argv.index('--crt');crt_path=Path(sys.argv.pop(crt_index+1));sys.argv.pop(crt_index)
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-junction-crossing-masks.json')])
exec(Path(__file__).with_name('verify_native_car_road_clearance.py').read_text().split('rng=random.Random(0x72b890)')[0])
crt_sha=hashlib.sha256(crt_path.read_bytes()).hexdigest()
if crt_sha!='1e984b8d06618ed54733d00a2a3f44fde4c6cb11d9a2e4635c7c0312cde7b91a':raise ValueError('Unsupported original math library')
crt=pefile.PE(str(crt_path));exports={s.name.decode():s.address for s in crt.DIRECTORY_ENTRY_EXPORT.symbols if s.name};crt_base=0x50000000;crt.relocate_image(crt_base);u.mem_map(crt_base,(crt.OPTIONAL_HEADER.SizeOfImage+4095)&~4095);u.mem_write(crt_base,crt.get_memory_mapped_image());w(0xcee3c8,crt_base+exports['__libm_sse2_atan2'])
constants=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/junction-crossing-runtime.json').read_text());fw(0xe00fd8,constants['values']['junctionCrossingAnglePeriod']);POINTS=P+0x4c000
rng=random.Random(0x721460);cases=[]
for i in range(384):
 count=1+i%6;reverse=[bool((i>>j)&1)for j in range(count)];g=graph([[j+1,0]if reverse[j]else[0,j+1]for j in range(count)]);center=[f(rng.uniform(-100,100)),f(rng.uniform(-100,100)),0];positions=[center]
 for j in range(count):
  angle=(j*math.pi*2/count if i<32 else rng.uniform(-math.pi,math.pi));distance=rng.choice([1,30,100]);positions.append([f(center[0]+math.cos(angle)*distance),f(center[1]+math.sin(angle)*distance),0])
 g['nodePositions']=positions;samples=[[j+1.0 for j in range(10)]for k in range(count)];known=[0]if i%7 else list(range(count+1));source=dict(graph=g,samples=samples,lengths=[10]*count,intervals=[dict(minimum=[0]*4,maximum=[1]*4)for k in range(count)],primary=[[dict(records=[],pastEndWord=0)for side in [0,1]]for j in range(count)],secondary=[[dict(records=[],pastEndWord=0)for side in [0,1]]for j in range(count)],actors={},connections={str(node):[]for node in known},path=i%count,leftHandTraffic=bool(i&1))
 setup(source);w(GRAPH+0x20,POINTS);u.mem_write(POINTS,struct.pack('<'+'f'*len(positions)*3,*sum(positions,[])));u.mem_write(H+0x1cc,bytes([int(source['leftHandTraffic'])]));path=source['path']
 for j,item in enumerate(g['paths']):w(PRIMARY+j*56,item['nodes'][0]);w(PRIMARY+j*56+4,item['nodes'][1])
 for end in [0,1]:run(0x721460,[PRIMARY+path*56,BOUNDS+path*76,end])
 expected=[list(u.mem_read(BOUNDS+path*76+64+side*4,4))for side in [0,1]];cases.append(dict(input=dict(graph=g,path=path,leftHandTraffic=source['leftHandTraffic'],knownNodes=known),expected=expected))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,sourceMathLibrarySha256=crt_sha,sourceConstantReceiptSha256=constants['sourceReceiptSha256'],routines=['00721460','0060a2a0','0060a0e0'],scope='Whole original crossing-mask producer including original graph-ring traversal and unchanged matching installed MSVCR90 __libm_sse2_atan2. Node hash lookup is the sole membership boundary. Both handedness settings, both endpoints, one-six arms, missing records and reversed edges are controlled inputs.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete native crossing-mask pairs')
