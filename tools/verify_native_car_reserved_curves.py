"""Execute complete724390 with original722CF0, samplers and authored continuation."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-reserved-curves.json')])
exec(Path(__file__).with_name('verify_native_car_destination_distance.py').read_text().split('rng=random.Random(0x727e50)')[0])
import copy
sources=json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-destination-distance.json').read_text())['temporaryCases'];PROFILES=P+0x2a000;STYLES=P+0x2f000;PATHS=P+0x19000;cases=[];rng=random.Random(0x724390)
for i,case in enumerate(sources):
 source=copy.deepcopy(case['input']);actor=source['actor'];actor['field1a0']=f(17.25);actor['currentSpeed']=0 if i%11==0 else actor['currentSpeed'];source['targetPath']=rng.randrange(20);source['targetDirection']=rng.randrange(2);source['targetParameter']=f(rng.choice([-1,0,.1,.5,.9,1]));side=source['direction']
 paths=[dict(nodes=[j,j+1],ringNext=[j*2 if j==0 else(j-1)*2+1,(j+1)*2 if j<19 else j*2+1],nodeRecord=0)for j in range(20)]
 if side:paths=[dict(nodes=row['nodes'][::-1],ringNext=[row['ringNext'][1]^1,row['ringNext'][0]^1],nodeRecord=0)for row in paths]
 source['graph']=dict(paths=paths);setup(source);w(H+0x110,PROFILES);w(H+0xa8,STYLES);w(GRAPH+0x7c,PATHS);fw(REC+8,source['previousLane']);fw(ACTOR+0x178,actor['field178']);fw(ACTOR+0x19c,actor['laneBias']);fw(ACTOR+0x1a0,actor['field1a0']);u.mem_write(ACTOR+4,struct.pack('<12f',*[actor['curve'][j][axis]for axis in range(3)for j in range(4)]));u.mem_write(ACTOR+0x134,struct.pack('<10f',*actor['curveSamples']))
 for path in range(20):
  w(PROFILES+path*56+20,path);w(STYLES+path*32+4,4);fw(STYLES+path*32+8,source['styles'][path]['width']);fw(STYLES+path*32+16,source['styles'][path]['offset']);b=source['laneIntervals'][path];u.mem_write(BOUNDS+path*76+32,struct.pack('<8f',*b['oppositeMinimum'],*b['oppositeMaximum']));entry=paths[path];u.mem_write(PATHS+path*28,struct.pack('<7i',*entry['nodes'],-1,-1,*entry['ringNext'],entry['nodeRecord']))
 for j,n in enumerate([STORE,ACTOR,COMMON,REC,bits(source['targetParameter']),source['targetPath'],source['targetDirection'],0,side,STOP]):w(S+j*4,n)
 u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x724390,STOP,count=3000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original retained curve query did not finish')
 curve=[[rf(ACTOR+4+axis*16+j*4)for axis in range(3)]for j in range(4)];cases.append(dict(input=source,expected=dict(distance=rf(OUT),flags=rd(ACTOR+0x40),curve=curve,curveSamples=[rf(ACTOR+0x134+j*4)for j in range(10)],calls=[*calls])))
result=dict(format=1,routines=['00724390','00722cf0','00624b10','006c68e0','00720a60','0071e1e0','0060b2c0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole retained-distance routine with active/temporary node curves, actual projection arithmetic and source curve restoration.722CF0, cubic sampling/evaluation and authored continuation execute unchanged. Context and graph curve lookup are explicit source owners. Stationary cases contain explicit known stored distance; uninitialized allocation is not fabricated.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole retained-distance curve queries')
