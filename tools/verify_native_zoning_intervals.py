"""Differential fixtures for native zoning range assembly; internal QA only.

Executes captured record comparators and the prepared per-road merge loop.
Group construction/allocation is supplied; no game process is accessed.
"""
import argparse,functools,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_EAX,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-intervals.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported original executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x100000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
WORLD,GEN,POOL,INPUT,GROUP,OUT,BUFFER,STOP=0x20001000,0x20002000,0x20010000,0x20040000,0x20050000,0x20060000,0x20070000,0x30000000
w32(0xdff590,-1);w32(0xdff594,-1);w32(WORLD+0xd8,GEN);w32(WORLD+0xe8,POOL)
def index(row):return int(row['id'][-8:],16)
def address(row):return POOL+index(row)*0x108
def compare(fn,a,b):
    sp=0x1000f000;w32(sp,STOP);w32(sp+4,address(a));w32(sp+8,address(b));u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(fn,STOP,count=1000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Comparator did not return')
    return bool(u.reg_read(UC_X86_REG_EAX)&0xff)
def ordering(fn):
    return functools.cmp_to_key(lambda a,b:-1 if compare(fn,a,b) else (1 if compare(fn,b,a) else 0))
def native_ranges(records,selected):
    count=max([index(row) for row in records],default=-1)+1
    u.mem_write(GEN,b'\xff'*(max(1,count)*4));w32(WORLD+0xdc,GEN+count*4)
    for row in records:
        at=address(row);u.mem_write(at,bytes(0x108));w32(GEN+index(row)*4,int(row['id'][:8],16));w32(at,row['pathIndex']);w32(at+0x10,row['zoneId'])
        u.mem_write(at+0xa0,struct.pack('<ff',row['start'],row['end']))
        w32(at+0x8c,int(row['next'][-8:],16) if row['next'] else -1);w32(at+0x90,int(row['next'][:8],16) if row['next'] else -1)
    selected_rows=[next(row for row in records if row['id']==identity) for identity in selected]
    grouped=sorted(selected_rows,key=ordering(0x6d8350))
    groups=[]
    for row in grouped:
        if not groups or groups[-1][0]['pathIndex']!=row['pathIndex']:groups.append([])
        groups[-1].append(row)
    w32(OUT,BUFFER);w32(OUT+4,BUFFER);w32(OUT+8,BUFFER+max(1,len(selected))*16)
    for group in groups:
        group.sort(key=ordering(0x6d8310))
        for i,row in enumerate(group):w32(INPUT+i*4,address(row))
        w32(GROUP,INPUT);w32(GROUP+4,INPUT+len(group)*4)
        sp=0x1000e000
        for off,value in [(0x18,GROUP),(0x24,WORLD),(0x28,group[0]['pathIndex']),(0x68,OUT)]:w32(sp+off,value)
        u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(0x6ef7c3,0x6ef9a9,count=100000)
        if u.reg_read(UC_X86_REG_EIP)!=0x6ef9a9:raise ValueError('Range assembly did not terminate')
    result=[]
    for at in range(BUFFER,r32(OUT+4),16):
        path,start,end,zone=struct.unpack('<iffI',u.mem_read(at,16));result.append(dict(pathIndex=path,start=start,end=end,zoneId=zone))
    return result
def row(n,start,end,path=1,zone=-1,next_id=None,generation=1):return dict(id=f'{generation:08x}{n:08x}',pathIndex=path,zoneId=zone&0xffffffff,start=start,end=end,next=next_id)
def identity(n,generation=1):return f'{generation:08x}{n:08x}'
cases=[]
records=[row(1,0,.2,next_id=identity(2)),row(2,.2,.4,next_id=identity(3)),row(3,.4,.6)]
cases.append((records,[identity(3),identity(1),identity(2)]))
for mutate in ['stale','gap','zone','path','overlap','equal','reverse']:
    rows=json.loads(json.dumps(records))
    if mutate=='stale':rows[0]['next']=identity(2,2)
    if mutate=='gap':rows[1]['start']=.3
    if mutate=='zone':rows[1]['zoneId']=2
    if mutate=='path':rows[1]['pathIndex']=2
    if mutate=='overlap':rows[0]['end']=.8;rows[0]['next']=None
    if mutate=='equal':rows[1]['start']=0
    if mutate=='reverse':rows[0]['start']=.8;rows[0]['end']=.2
    cases.append((rows,[identity(3),identity(1),identity(2)]))
for zone in [0xc51657e5,0x617c1f67,0x1c8b3668]:
    rows=json.loads(json.dumps(records))
    for r in rows:r['zoneId']=zone
    cases.append((rows,[identity(1),identity(2),identity(3)]))
cases.extend([(records,[]),(records,[identity(1),identity(1),identity(2)])])
rng=random.Random(65401034)
for _ in range(100):
    rows=[row(n,rng.choice([0,.25,.5,.75]),rng.choice([.25,.5,.75,1]),rng.randrange(4),rng.choice([-1,0,1,2])) for n in range(rng.randrange(1,20))]
    ordered=sorted(rows,key=lambda r:(r['pathIndex'],r['start'],index(r)))
    for a,b in zip(ordered,ordered[1:]):
        if rng.random()<.7:a['next']=b['id'] if rng.random()<.8 else identity(index(b),2)
    selected=[r['id'] for r in rng.sample(rows,rng.randrange(len(rows)+1))]
    cases.append((rows,selected))
result=[dict(records=records,selected=selected,expected=native_ranges(records,selected)) for records,selected in cases]
report={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'comparators':['006d8350','006d8310'],'mergeLoop':['006ef7c3','006ef9a9'],'scope':'Original comparators and prepared per-road merge loop; live record pool, group allocation and output storage supplied. No geometry creation or lifecycle execution.'}
text=json.dumps(report,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':')) for row in result)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n')
print(json.dumps({'nativeIntervalCases':len(result),'fixture':str(args.out)}))
