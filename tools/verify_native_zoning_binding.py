"""Offline original frontage range/link binding; no live process access."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-binding.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
GAME,FLAGS,ROWS,META,PREVIOUS,SELF,WORLD,VTBL,TRANSPORT,PATH_FLAGS,PATH_ROWS,ENDPOINTS=0x20000000,0x20001000,0x20002000,0x20003000,0x20003100,0x20003200,0x20004000,0x20004100,0x20005000,0x20006000,0x20007000,0x20008000
STOP=0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def wf(at,n):u.mem_write(at,struct.pack('<f',n))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def ident(index,generation=0):return f'{generation:08x}{index&0xffffffff:08x}'
def wh(at,id):
    n=int(id,16) if id else 0xffffffffffffffff;w32(at,n&0xffffffff);w32(at+4,n>>32)
def rh(at):
    a,b=struct.unpack('<II',u.mem_read(at,8));return None if (a,b)==(0xffffffff,0xffffffff) else ident(a,b)
def hook(uc,at,size,data):
    sp=uc.reg_read(UC_X86_REG_ESP);uc.reg_write(UC_X86_REG_EAX,TRANSPORT);uc.reg_write(UC_X86_REG_EIP,r32(sp));uc.reg_write(UC_X86_REG_ESP,sp+4)
u.hook_add(UC_HOOK_CODE,hook,begin=0x30000100,end=0x30000100)
def read_row(at,id):return {'id':id,'start':rf(at+0xa0),'end':rf(at+0xa4),'pathId':rh(at),'pathLength':rf(at+8),'pathAllowed':bool(u.mem_read(at+0xc,1)[0]),'previous':rh(at+0x84),'next':rh(at+0x8c)}
def write_row(at,row):
    wh(at,row['pathId']);wf(at+8,row['pathLength']);u.mem_write(at+0xc,bytes([row['pathAllowed']]));wf(at+0xa0,row['start']);wf(at+0xa4,row['end']);wh(at+0x84,row['previous']);wh(at+0x8c,row['next'])
def run(row):
    u.mem_write(GAME,bytes(0x9000));records=row['records'];metadata=row['metadata'];endpoints=row['endpoints'];mask=row['pathTypeMask'];paths=row['paths']
    w32(GAME+0xc,WORLD);w32(WORLD,VTBL);w32(VTBL+0x17c,0x30000100)
    size=max(int(r['id'][-8:],16) for r in records)+1
    w32(GAME+0xd8,FLAGS);w32(GAME+0xdc,FLAGS+size*4);w32(GAME+0xe8,ROWS)
    for i in range(size):w32(FLAGS+4*i,0xffffffff)
    for r in records:
        index=int(r['id'][-8:],16);w32(FLAGS+index*4,int(r['id'][:8],16));write_row(ROWS+index*0x108,r)
    for i,n in enumerate(mask):w32(GAME+0xab0+i*4,n)
    size=max([int(p['id'][-8:],16) for p in paths]+[-1])+1
    w32(TRANSPORT+0xc0,PATH_FLAGS);w32(TRANSPORT+0xc4,PATH_FLAGS+size*4);w32(TRANSPORT+0xd0,PATH_ROWS)
    for i in range(size):w32(PATH_FLAGS+4*i,0xffffffff)
    for path in paths:
        index=int(path['id'][-8:],16);w32(PATH_FLAGS+4*index,int(path['id'][:8],16));w32(PATH_ROWS+index*24,path['pathType'])
    for offset,key in [(0x20,'at20'),(0x30,'at30')]:
        for i,id in enumerate(endpoints[key]):wh(ENDPOINTS+offset+8*i,id)
    wh(META,metadata['pathId']);w32(META+8,ENDPOINTS)
    for offset,key in [(0x10,'side'),(0x14,'distance'),(0x18,'total'),(0x1c,'startFraction')]:wf(META+offset,metadata[key])
    wh(PREVIOUS,row['previousId']);wh(SELF,row['id'])
    index=int(row['id'][-8:],16);sp=0x1000f000;w32(sp,STOP)
    for i,n in enumerate([ROWS+index*0x108,META,PREVIOUS,SELF]):w32(sp+4+i*4,n)
    u.reg_write(UC_X86_REG_ECX,GAME);u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(0x6dc680,STOP,count=100000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native binding did not return')
    return {'records':[read_row(ROWS+int(r['id'][-8:],16)*0x108,r['id']) for r in records],'endpoints':{key:[rh(ENDPOINTS+offset+8*i) for i in range(2)] for offset,key in [(0x20,'at20'),(0x30,'at30')]}}
def record(id):return {'id':id,'start':struct.unpack('<f',struct.pack('<f',.2))[0],'end':struct.unpack('<f',struct.pack('<f',.7))[0],'pathId':ident(5,8),'pathLength':321,'pathAllowed':True,'previous':ident(6,2),'next':ident(7,4)}
cases=[]
def add(**options):
    row={'id':ident(1,2),'previousId':ident(0,4),'metadata':{'pathId':ident(0,6),'side':1,'distance':8,'total':100,'startFraction':0},'records':[record(ident(0,4)),record(ident(1,2))],'endpoints':{'at20':[None,None],'at30':[None,None]},'paths':[{'id':ident(0,6),'pathType':31}],'pathTypeMask':[0x80000000]+[0]*7}
    row.update(options);row['expected']=run(row);cases.append(row)
for side in [-1,0,1]:
    for previous in [None,ident(0,4),ident(0,2),ident(20,0)]:
        for path_id in [None,ident(0,6),ident(0,4),ident(3,6)]:
            add(previousId=previous,metadata={'pathId':path_id,'side':side,'distance':8,'total':100,'startFraction':.02})
for type in [0,31,32,63,64,127,128,223,224,255,256,0xffffffff]:
    for mask in [[0]*8,[0xffffffff]*8]:add(paths=[{'id':ident(0,6),'pathType':type}],pathTypeMask=mask)
rng=random.Random(6_68_0)
for _ in range(40):
    side=rng.choice([-1,0,1]);total=rng.uniform(.1,1000);metadata={'pathId':ident(0,6),'side':side,'distance':rng.uniform(-10,total*1.5),'total':total,'startFraction':rng.uniform(-.2,1.2)}
    add(metadata=metadata,previousId=rng.choice([None,ident(0,4),ident(0,8)]),paths=[{'id':ident(0,6),'pathType':rng.randrange(300)}],pathTypeMask=[rng.randrange(0x100000000) for _ in range(8)])
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['006dc680','00862fa0','00862fe0'],'scope':'Complete original frontage range/link binding with supplied stable pool/transport data; virtual transport getter returns the supplied path pool. Does not allocate or destroy native entities.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in cases)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeBindingCases':len(cases),'fixture':str(args.out)}))
