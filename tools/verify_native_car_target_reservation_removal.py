"""Execute complete single-target reservation removal using real source storage."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
body=Path(__file__).with_name('verify_native_car_reservation_release.py').read_text(encoding='utf-8').split('H=0x30000000',1)[1].split('rng=random.Random')[0]
exec('H=0x30000000'+body);a=args;rdata_sha=hashlib.sha256(raw[9356800:9356800+973891]).hexdigest()
rng=random.Random(0x7261f0);cases=[]
for _ in range(192):
 row=dict(reservations=[dict(key=rng.randrange(4),encodedPath=rng.choice([-1,0,3,6,0x7fffffff,-0x80000000]),amount=rng.choice([-3,0,1,4,0x7fffffff,-0x80000000]))for n in range(rng.randrange(7))],budget=rng.choice([0,9,0x7fffffff,-0x80000000]),key=rng.randrange(5));keys=list(dict.fromkeys((r['key'],r['encodedPath'])for r in row['reservations']));row['counters']=[dict(key=k,encodedPath=p,amount=rng.choice([0,1,3,10,0x7fffffff,-0x80000000]))for k,p in keys if rng.randrange(3)]
 calls=[];mapping={};u.mem_write(H,bytes(0x10000));w(H,VT);w(VT+0xf4,CTX);w(VT+0xa8,NOTIFY);w(H+0x68,ROOTS);w(H+0x6c,0);w(ROOTS,SENTINEL);w(COMMON+0x30,5);w(ACTOR+0xcc,RECORDS);w(ACTOR+0xd0,RECORDS+len(row['reservations'])*12);w(ACTOR+0x1c4,row['budget'])
 for i,r in enumerate(row['reservations']):u.mem_write(RECORDS+i*12,struct.pack('<Iii',r['key'],r['encodedPath'],r['amount']))
 for i,counter in enumerate(row['counters']):
  node=NODES+i*16;payload=COUNTERS+i*16;w(node+4,payload);w(payload+4,counter['amount']);mapping[(counter['key'],counter['encodedPath'])]=node
 u.mem_write(S,struct.pack('<IIII',STOP,ACTOR,COMMON,row['key']));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(0x7261f0,STOP,count=20000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original target reservation removal did not finish')
 count=(rd(ACTOR+0xd0)-rd(ACTOR+0xcc))//12;records=[dict(key=rd(RECORDS+i*12),encodedPath=si(RECORDS+i*12+4),amount=si(RECORDS+i*12+8))for i in range(count)];expected=dict(removed=bool(u.reg_read(UC_X86_REG_EAX)&255),budget=si(ACTOR+0x1c4),reservations=records,counters=[dict(counter,amount=si(COUNTERS+i*16+4))for i,counter in enumerate(row['counters'])],calls=calls);cases.append(dict(input=row,expected=expected))
result=dict(format=1,routine='007261f0',sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,scope='Whole original first-match removal, signed counter clamp/refund, stable vector erase and exact notification order. Actual map lookup/context callback interfaces supplied, source arithmetic/vector bodies unhooked.',cases=cases);a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original target reservation removals')
