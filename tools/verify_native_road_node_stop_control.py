"""Execute whole006C74A0 and the real006CBC00 count-buffer initialization."""
import sys
from pathlib import Path
if '--out'not in sys.argv:sys.argv.extend(['--out',str(Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-node-stop-control.json')])
exec(Path(__file__).with_name('verify_native_car_road_clearance.py').read_text().split('rng=random.Random(0x72b890)')[0])
COUNTS=P+0x28000;CONSTRUCTOR=P+0x4a000;ALLOC=P+0x4b000
def allocation(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);assert rd(sp+4)==12;uc.reg_write(UC_X86_REG_EAX,ALLOC);uc.reg_write(UC_X86_REG_ESP,sp+4);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,allocation,begin=0x402290,end=0x402290)
u.mem_write(ALLOC,bytes([0xa5])*12);run(0x6cbc00,[],CONSTRUCTOR);constructor=dict(counts=[rd(ALLOC+i*4)for i in range(3)],bufferBytes=rd(CONSTRUCTOR+0x50)-rd(CONSTRUCTOR+0x4c),capacityBytes=rd(CONSTRUCTOR+0x54)-rd(CONSTRUCTOR+0x4c))
rng=random.Random(0x6c74a0);cases=[]
for i in range(512):
 records=[dict(encoded=rng.choice([1,2,2,3])*2+rng.randrange(2),kind=rng.randrange(8),counts=[rng.choice([0,1,2,0xffffffff]),rng.randrange(7),rng.randrange(7)])for j in range(i%5)]
 phases=[dict(paths=[rng.choice([-1,1,2,3]),rng.choice([-1,1,2,3])],duration=f(rng.choice([0,1,3.3,12])),elapsed=f(rng.choice([0,1,3.3,12])),phase=rng.choice([0,1,2,3,4,0xffffffff]))for j in range(2)]
 runtime=dict(defaultTimer=f(rng.choice([0,1,3.3])),occupiedTimerMultiplier=f(rng.choice([.5,1,2])))
 source=dict(records=records,signalPhases=phases,runtime=runtime,present=i%13!=0,path=2)
 row=dict(graph=dict(paths=[],nodeFirstEncoded=[]),samples=[],lengths=[],primary=[],secondary=[],actors={},connections={'0':[dict(encodedPath=r['encoded'],kind=r['kind'])for r in records]}if source['present']else{},intervals=[]);setup(row)
 for j,record in enumerate(records):
  at=NODE_ROWS+j*92;w(at+0x4c,COUNTS+j*16)
  for k,value in enumerate(record['counts']):w(COUNTS+j*16+k*4,value)
 for j,phase in enumerate(phases):
  base=NODE_RECORDS+j*32;w(base+0x94,phase['paths'][0]);w(base+0x98,phase['paths'][1]);fw(base+0x9c,phase['duration']);fw(base+0xa4,phase['elapsed']);w(base+0xa8,phase['phase'])
 fw(0xdfeb3c,runtime['defaultTimer']);fw(0xdfedf4,runtime['occupiedTimerMultiplier']);result=run(0x6c74a0,[0,2],LIB,boolean=True);cases.append(dict(input=source,expected=result))
result=dict(format=1,routines=['006c74a0','006cbc00'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Whole original stop-control getter with every raw kind, same-path duplicate records, real source phase switch/timer comparisons, and complete incident constructor proving three explicitly zeroed words. Underlying node hash lookup and allocation are source interfaces. Signal timer defaults/multiplier are controlled inputs, not asserted as captured production globals.',constructor=constructor,cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original stop-control getters and original incident allocation initialization')
