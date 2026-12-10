"""Prove original constructor/copy preserve explicit fresh and nonzero actor inputs."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-fresh-storage.json')])
exec(Path(__file__).with_name('verify_native_car_actor_constructor.py').read_text().split('cases=[]\n')[0])
source_cases=json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-actor-constructor.json').read_text())['cases']
cases=[]
for i,row in enumerate([None,*source_cases]):
 u.mem_write(A,bytes(0x10000));w(0,0xffffffff);allocations=[]
 defaults=source_cases[0]['defaults']if row is None else row['defaults']
 if row is not None:
  initial=row['initial']
  for off,name in float_fields.items():fw(A+off,initial[name])
  for off,name in signed_fields.items():w(A+off,initial[name])
  for j,point in enumerate(initial['curve']):u.mem_write(A+4+j*12,struct.pack('<3f',*point))
  for j,value in enumerate(initial['curveSamples']):fw(A+0x134+j*4,value)
  for j,record in enumerate(initial['rows']):u.mem_write(A+0x9c+j*4,struct.pack('<hBB',*record))
 w(0xe00fc4,defaults['sourceReference'][0]);w(0xe00fc8,defaults['sourceReference'][1]);u.mem_write(0xfe5ce8,struct.pack('<3f',*defaults['routeOrigin']))
 initial=snapshot();w(S,STOP);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,A);u.emu_start(0x725fa0,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original constructor did not finish')
 constructed=snapshot();source=A;target=A+0x4000;before=bytes(u.mem_read(source,0x1d8));u.mem_write(target,b'\xcc'*0x1d8)
 w(S,STOP);w(S+4,source);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,target);u.emu_start(0x725370,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original copy did not finish')
 if bytes(u.mem_read(source,0x1d8))!=before:raise ValueError('Original copy changed source storage')
 A=target;copied=snapshot();A=source
 if copied!=constructed:raise ValueError('Original copy changed represented payload')
 cases.append(dict(hostZeroBacking=row is None,defaults=defaults,initial=initial,constructed=constructed,copied=copied))
result=dict(format=1,routines=['00725fa0','00725370','0070b730','0070a7c0','0076fd70','008a6aa0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,
 scope='Whole original constructor and copy, including base/route copies and empty reservation copy, execute unchanged. Constructor fresh reservation allocation is an explicit owner. One zero-backing input is a browser host policy;48 nonzero inputs prove preservation. This does not claim original Windows stack bytes were zero or emulate stack reuse history.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original constructor/copy pairs')
