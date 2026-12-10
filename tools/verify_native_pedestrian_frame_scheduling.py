"""Execute original736A90/739C80 whole scheduling with source-named global words."""
from pathlib import Path
source=Path(__file__).with_name('verify_native_pedestrian_road_profiles.py').read_text(encoding='utf-8').split('rng=random.Random')[0]
source=source.replace('native-pedestrian-road-profiles.json','native-pedestrian-frame-scheduling.json');exec(source)
runtime=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/pedestrian-scheduling-runtime.json').read_text())['values']
default=dict(forceFull=runtime['pedestrianForceFullSchedule'],mode=runtime['pedestrianInitialSchedulingMode'],fraction=runtime['pedestrianWorkFractionThreshold'],seconds=runtime['pedestrianWorkSecondsThreshold'],minimumQueue=runtime['pedestrianQueueMinimum'],maximumQueue=runtime['pedestrianQueueMaximum'],minimumTolerance=runtime['pedestrianToleranceMinimum'],maximumTolerance=runtime['pedestrianToleranceMaximum'])
cases=[]
for i in range(512):
 config=dict(default);config['forceFull']=[default['forceFull'],0,1,2][i%4];config['mode']=[0,1,2,3][i%4]
 row=dict(mode228=[0,1,2,3,-1][i%5],previousWorkSeconds=f([0,5,5.0001,100][i%4]),queueLimit220=[-8,-1,0,1,2,99,100,101,1000,0x40000000][i%10],tolerance224=f([0,.05,.1,.5,.95,1][i%6]));budget=f([0,.05,.050001,.5,1][i%5]);u.mem_write(H,bytes(0x1000));w(H+0x228,row['mode228']);w(H+0x220,row['queueLimit220']);floats(H+0x224,[row['tolerance224']]);floats(0xfe5f68,[row['previousWorkSeconds']])
 for key,at in[('forceFull',0xe0126c),('mode',0xe0128c),('minimumQueue',0xe012a4),('maximumQueue',0xe012a8)]:w(at,config[key])
 for key,at in[('fraction',0xe01298),('seconds',0xe0129c),('minimumTolerance',0xe012ac),('maximumTolerance',0xe012b0)]:floats(at,[config[key]])
 run(0x736a90,[bits(budget)]);run(0x739c80,[bits(budget)]);expected=dict(mode228=struct.unpack('<i',u.mem_read(H+0x228,4))[0],previousMode22c=struct.unpack('<i',u.mem_read(H+0x22c,4))[0],queueLimit220=struct.unpack('<i',u.mem_read(H+0x220,4))[0],tolerance224=rf(H+0x224));cases.append(dict(input=row,budget=budget,runtime=config,expected=expected))
a.out.write_text(json.dumps(dict(format=1,routines=['00736a90','00739c80'],sourceCodeSha256=sha,sourceReadOnlySha256=dsha,scope='512 whole two-call original scheduling compositions, no source function hooks. Named globals are explicit test inputs; the production defaults use captured actual values. Tests include signed source overflow/division and every source threshold branch, not a chosen replacement mode.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original walker scheduling compositions')
