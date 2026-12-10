"""Execute complete original node construction on finite Float-resolution road fragments."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-node-degenerate.json')])
exec(Path(__file__).with_name('verify_native_road_node_geometry.py').read_text().split('cases=[]\n')[0])
def observe_normalization(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if any(not math.isfinite(rf(rd(sp+offset)+axis*4))for offset in[4,8]for axis in range(3)):
  trace['nonfinite-normalized-angle-inputs']=trace.get('nonfinite-normalized-angle-inputs',0)+1
u.hook_add(UC_HOOK_CODE,observe_normalization,begin=0x51e110,end=0x51e110)
cases=[]
for n in[2,3,4]:
 for tiny in range(n):
  for reverse in[False,True]:
   row=dict(center=[768,0,0],arms=[dict(tangent=[f(100*math.cos(i*math.pi*2/n)),f(100*math.sin(i*math.pi*2/n)),0],width=3,offset=9,definitionWidth=24,reverse=reverse)for i in range(n)])
   row['arms'][tiny]['tangent']=[f(1/16384),0,0];row['expected']=run(row)
   if row['expected']['trace'].get('nonfinite-normalized-angle-inputs',0)<1:raise ValueError('Original fragment did not exercise transient NaN')
   cases.append(row)
result=dict(format=1,routine='006ce5e0',normalizingAngle='0051f0f0',sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,
 scope='Whole unchanged original node construction over nonzero Float-resolution fragments whose reconstructed cubic endpoint derivatives can be zero.51F0F0/51E110 and native insertion order execute unchanged, including transient NaN. Captured runtime inputs and registered profile widths remain explicit. No source road is removed and no direction/angle is substituted.',options=options,cases=cases)
args.out.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original finite-fragment junctions')
