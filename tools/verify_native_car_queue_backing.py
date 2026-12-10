"""Execute original compaction/shrink/sort retaining the whole allocated tail."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-queue-backing.json')])
exec(Path(__file__).with_name('verify_native_vehicle_road_entry.py').read_text().split('admitted=')[0])
Q=P+0xa000;V=P+0x9000;rng=random.Random(0x70ff2072c660);cases=[]
for i in range(512):
 count=i%65;source=[[bits(rng.choice([0,.1,.25,.5,.75,1])),rng.getrandbits(32),rng.getrandbits(32),rng.getrandbits(32),0xffffffff if rng.randrange(3)==0 else j]for j in range(count)]
 u.mem_write(Q,bytes(20*(count+1)));w(V,Q);w(V+4,Q+20*count);w(V+8,Q+20*(count+1))
 for j,row in enumerate(source):u.mem_write(Q+j*20,struct.pack('<5I',*row))
 run(0x70ff20,[V]);length=(rd(V+4)-Q)//20;run(0x7264f0 if i&1==0 else 0x726580,[Q,Q+20*length,0])
 backing=[list(struct.unpack('<5I',u.mem_read(Q+j*20,20)))for j in range(count)]
 cases.append(dict(input=source,direction=i&1,expected=dict(records=backing[:length],tail=backing[length:],pastEndWord=rd(Q+20*length))))
a.out.write_text(json.dumps(dict(format=1,sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,routines=['0070ff20','007c16b0','007264f0','00726580'],scope='512 unchanged original compaction/shrink/sort compositions. All active and inactive allocated record words are observed. Fresh allocation is controlled zero-backed host input, not an original heap-initialization claim. No numeric helper is hooked.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original queue backing compositions')
