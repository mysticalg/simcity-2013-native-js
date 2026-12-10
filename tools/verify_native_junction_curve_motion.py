"""Execute complete original7339E0+72AE80 on ordinary real bit10 curve rows."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-curve-motion.json')])
prefix=Path(__file__).with_name('verify_native_vehicle_road_entry.py').read_text().split('admitted=')[0]
prefix=prefix.replace('a=p.parse_args()',"p.add_argument('--crt',type=Path,required=True);a=p.parse_args()")
exec(prefix)
import pefile
crt_sha=hashlib.sha256(a.crt.read_bytes()).hexdigest()
if crt_sha!='1e984b8d06618ed54733d00a2a3f44fde4c6cb11d9a2e4635c7c0312cde7b91a':raise ValueError('Original CRT differs')
crt=pefile.PE(str(a.crt));exports={s.name.decode():s.address for s in crt.DIRECTORY_ENTRY_EXPORT.symbols if s.name};crt_base=0x50000000
#Resolve the original saved import-name table, also when this section still
#contains unresolved name RVAs rather than a previous process's DLL pointers.
for address,name in[(0xcee3c0,'__libm_sse2_cos'),(0xcee3c4,'__libm_sse2_sin'),(0xcee3c8,'__libm_sse2_atan2')]:
 index=(address-0xcee338)//4;name_rva=struct.unpack_from('<I',data,0xdd5388-0xcee000+index*4)[0];offset=name_rva+0x400000-0xcee000+2
 if data[offset:offset+len(name)+1]!=name.encode()+b'\0':raise ValueError('Original named CRT import differs')
 w(address,crt_base+exports[name])
crt.relocate_image(crt_base);u.mem_map(crt_base,(crt.OPTIONAL_HEADER.SizeOfImage+4095)&~4095);u.mem_write(crt_base,crt.get_memory_mapped_image())
branch=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/transport-branch-runtime.json').read_text())
if branch['sourceCodeSha256']!=code_sha:raise ValueError('Original lane basis provenance differs')
for name,at in [('carLaneChangeOrigin',0xfe5ce8),('carLaneChangeDirection',0xfe5e58),('carLaneChangeLateral',0xfe5e84)]:u.mem_write(at,bytes.fromhex(branch['fields'][name]['bytes']))
def full_snapshot():
 value=snapshot();value['field198']=rf(ACTOR+0x198);value['laneBytes']=list(u.mem_read(ACTOR+0x1d0,3));return value
rng=random.Random(0x734849);cases=[]
for i in range(1024):
 start=f(rng.choice([0,.1,.4,.6]));source=dict(flags=0x400|(i%4)|[0,0x1000,0x2000,0x3000][i//256],delta=f(rng.choice([0,.025,.1])),currentSpeed=f(rng.choice([0,.1,.5,2,12])),targetSpeed=f(rng.choice([0,1,12])),speedChange=f(rng.choice([0,.5,20])),acceleration=f(2),stopCountdown=f(rng.choice([0,1,5])),stoppedTime=f(rng.choice([0,1,5])),field178=f(rng.choice([0,.1,.4,.6])),entryParameter=f(.1),laneBias=f(.5),lane=1,lifetime=f(100000),elapsed=f(12),stoppedTimeLimit=f(3),leftHandTraffic=bool(i&1),curve=[[0,0,0],[10,5,1],[20,10,2],[30,15,3]],curveSamples=[f(4*(j+1))for j in range(10)],targetPath=1,targetDirection=0,roadCurves=[[[0,0,0],[40,0,0],[80,0,0],[120,0,0]],[[120,0,0],[160,30,2],[200,60,4],[240,90,6]]],roadSamples=[[f(12*(j+1))for j in range(10)],[f(15*(j+1))for j in range(10)]],record=[bits(start),bits(start if i%13 else .9),bits(.5),bits(.75),0xffffffff if i%29==0 else ID],enqueue=False)
 source['initialAngle194']=f([-.125,0,.25][i%3]);source['laneWidth']=f(3 if i<256 else[3,5.45][i%2]);source['laneBytes']=[0,0,1]if source['flags']&0x3000 else[source['lane']]*3
 setup(source);fw(ACTOR+0x194,source['initialAngle194']);fw(STYLES+8,source['laneWidth']);fw(C+0x54,21);u.mem_write(ACTOR+0x1d0,bytes(source['laneBytes']))
 if source['flags']&0x3000:run(0x71f860,[ACTOR,0,ID])
 flat=[rf(ACTOR+0xdc+j*4)for j in range(12)];source['laneChangeCurve']=[[flat[axis*4+j]for axis in range(3)]for j in range(4)];source['laneChangeSamples']=[rf(ACTOR+0x10c+j*4)for j in range(10)]
 run(0x7339e0,[PRIMARY,0,0,qv(0,0)]);step=full_snapshot();stepCalls=[*calls];curve(CURVE,source['roadCurves'][0]);poseResult=run(0x72ae80,[0,0,CURVE,qv(0,0)]);cases.append(dict(input=source,step=dict(state=step,calls=stepCalls),pose=dict(state=full_snapshot(),calls=[*calls],result=poseResult)))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,sourceMathLibrarySha256=crt_sha,laneBasisReceiptSha256=branch['sourceReceiptSha256'],routines=['007339e0','0071db30','006c4f50','006c5060','0072ae80','00624b10'],scope='Whole original record update and pose bodies for non-expiring bit10 junction curves before overrun. Actor lookup is the only invoked interface; original named math imports bind to the matching unchanged installed CRT. Active lane-change curves are initialized through actual71F860 with captured basis vectors before the full frame. The same source body is called by original736080 secondary loops. Initial unequal cursors and removed records are included; no synthetic production actor is added.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original junction curve motion/pose pairs')
