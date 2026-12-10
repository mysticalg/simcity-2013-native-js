"""Whole original record/pose compositions around source pretravel72F9C0."""
import sys,re
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-special-stop-motion.json')])
source=Path(__file__).with_name('verify_native_vehicle_passive_flags.py').read_text()
anchor='rng=random.Random(0x7339e0);cases=[]'
hook="""def special_stop(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);assert rd(sp+4)==qs(0,0) and rd(sp+8)==ACTOR
 calls.append(['specialStop',si(sp+12),si(sp+16),si(sp+20)]);uc.reg_write(UC_X86_REG_EAX,int(row['stopResult']));uc.reg_write(UC_X86_REG_ESP,sp+24);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,special_stop,begin=0x72f9c0,end=0x72f9c0)
"""
#The original ABI and JS provider pass record then actor, followed by the
#same path/direction/cache index.
old='flags=(i%4)|(4 if i&4 else 0)|(0x02000000 if i&8 else 0)'
new='flags=0x100|[0,0x20000,0x400][i%3]|(i%4)|(4 if i&4 else 0)|(0x02000000 if i&8 else 0)'
assert source.count(anchor)==1 and source.count(old)==1
source=source.replace(anchor,hook+anchor).replace(old,new).replace('setup(source);run(',"source['stopResult']=bool(i&32);setup(source);run(")
source=source.replace("scope='Whole original ordinary road movement and pose. Only actor lookup is supplied. Flags4/02000000 are preserved. Bits3/9/24 have separate moving-junction consumers and are not claimed passive here.'","scope='Whole original7339E0 plus72AE80 for ordinary, incoming and junction curves with source pretravel bit100. Actor lookup and actual72F9C0 stopping result are explicit owner boundaries; source integration, flag clearing and lane/curve arithmetic execute unchanged.'")
source=source.replace("stopCountdown=f(rng.choice([1,5]))","stopCountdown=f(rng.choice([.000003,.01,1,5]))")
source=re.sub(r"scope='[^']+'","scope='Whole original7339E0 plus72AE80 for ordinary, incoming and junction curves with source pretravel bit100, including timers crossing zero after the one speed integration. Actor lookup and actual72F9C0 stopping result are explicit owner boundaries; source flag clearing and lane/curve arithmetic execute unchanged.'",source,count=1)
exec(compile(source,str(Path(__file__)),'exec'))
