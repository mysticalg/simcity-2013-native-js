"""Execute the original7339E0 prefix up to actual71DB30 integration."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-stopped-route-refresh.json')])
exec(Path(__file__).with_name('verify_native_vehicle_road_entry.py').read_text().split('admitted=')[0])
reached=False
def integration_boundary(uc,at,size,opaque):
 global reached
 reached=True;uc.emu_stop()
u.hook_add(UC_HOOK_CODE,integration_boundary,begin=0x71db30,end=0x71db30)
cases=[]
for flags in [0,1,4,0x100000d,0x400,0x20000,0x20400,0x400000]:
 for timer in [-1,-.09999821335077286,0,1,5]:
  for count in [0,1,3]:
   for direction in [0,1]:
    calls.clear();u.mem_write(P,bytes(0x20000));w(H,VT);w(VT+0x14c,RELEASE);w(H+0xc,OWNER);w(OWNER+0x14,COMMON);w(H+0xa8,STYLES);w(PRIMARY+20,0);w(qv(0,direction),qs(0,direction));w(qv(0,direction)+4,qs(0,direction)+20)
    w(ACTOR+0x40,flags);fw(ACTOR+0x180,timer);w(ACTOR+0xcc,RES);w(ACTOR+0xd0,RES+count*12);u.mem_write(qs(0,direction),struct.pack('<5I',bits(.25),bits(.25),bits(.5),bits(.75),ID))
    for i,n in enumerate([STOP,PRIMARY,0,direction,qv(0,direction)]):w(S+4*i,n)
    u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_ESP,S);reached=False;u.emu_start(0x7339e0,STOP,count=100000)
    if not reached:raise ValueError('Original integration boundary not reached')
    cases.append(dict(input=dict(flags=flags,timer=f(timer),reservations=count,path=0,direction=direction),expected=dict(timer=rf(ACTOR+0x180),reservations=(rd(ACTOR+0xd0)-rd(ACTOR+0xcc))//12,calls=list(calls))))
result=dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,routines=['007339e0'],scope='Unchanged original record prefix, stopped at the first71DB30 instruction before speed integration. Actual actor lookup, virtual14C reservation release and7294B0 route initialization are explicit interfaces; their arguments/order and ignored false return are observed. No numeric movement is hooked or inferred.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original stopped-route prefixes')
