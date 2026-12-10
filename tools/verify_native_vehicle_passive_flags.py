"""Execute complete original ordinary movement with actual preserved flags."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-passive-flags.json')])
exec(Path(__file__).with_name('verify_native_vehicle_road_entry.py').read_text().split('admitted=')[0])
rng=random.Random(0x7339e0);cases=[]
for i in range(1024):
 start=f(rng.choice([0,.1,.4,.6]));flags=(i%4)|(4 if i&4 else 0)|(0x02000000 if i&8 else 0)
 source=dict(flags=flags,delta=f(rng.choice([0,.025,.1])),currentSpeed=f(rng.choice([0,.1,.5,2,12])),targetSpeed=f(rng.choice([0,1,12])),speedChange=f(rng.choice([0,.5,20])),acceleration=f(2),stopCountdown=f(rng.choice([1,5])),stoppedTime=f(rng.choice([0,1,5])),field178=f(.1),entryParameter=f(.1),laneBias=f(.5),lane=1,lifetime=f(100000),elapsed=f(12),stoppedTimeLimit=f(3),leftHandTraffic=bool(i&1),curve=[[0,0,0],[10,5,1],[20,10,2],[30,15,3]],curveSamples=[f(4*(j+1))for j in range(10)],targetPath=1,targetDirection=0,roadCurves=[[[0,0,0],[40,0,0],[80,0,0],[120,0,0]],[[120,0,0],[160,30,2],[200,60,4],[240,90,6]]],roadSamples=[[f(12*(j+1))for j in range(10)],[f(15*(j+1))for j in range(10)]],record=[bits(start),bits(start if i%13 else .9),bits(.5),bits(.75),0xffffffff if i%29==0 else ID],enqueue=False)
 if 384<=i<512:source.update(flags=flags|16,currentSpeed=f(2 if i&1 else 12),targetSpeed=f(12),speedChange=f(0))
 if i>=512:source['flags']=flags|[0x4000,0x8000,0xc000][i%3]
 setup(source);run(0x7339e0,[PRIMARY,0,0,qv(0,0)]);step=snapshot();stepCalls=[*calls];curve(CURVE,source['roadCurves'][0]);poseResult=run(0x72ae80,[0,0,CURVE,qv(0,0)]);cases.append(dict(input=source,step=dict(state=step,calls=stepCalls),pose=dict(state=snapshot(),calls=[*calls],result=poseResult)))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,routines=['007339e0','0071db30','006c6810','006c6860','0072ae80'],scope='Whole original ordinary road movement and pose. Only actor lookup is supplied. Flags4/02000000 and preferred-lane hold/yield4000/8000 are preserved; bit4 is retained while integrated speed exceeds the source half-unit stopping threshold. Stopped bit4 still requires its actual turn owner. Bits3/9/24 have separate moving-junction consumers and are not claimed passive here.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original passive-flag movement/pose pairs')
