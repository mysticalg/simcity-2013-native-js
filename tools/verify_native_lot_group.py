"""Offline native base LotGroup initialization and append references."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-lot-group.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xd00000),(0x10000000,0x10000),(0x20000000,0x40000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
GAME,GROUP,VTBL,FLAGS,PARCEL_FLAGS,PARCEL_VECTOR,MEMBERS,FRONTAGES,PARCELS,ID,BOOL=0x20000000,0x20001000,0x20002000,0x20003000,0x20004000,0x20005000,0x20006000,0x20010000,0x20020000,0x20030000,0x20031000
STOP=0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def ident(index,generation=0):return f'{generation:08x}{index:08x}'
def wh(at,id):
    n=int(id,16) if id else 0xffffffffffffffff;w32(at,n&0xffffffff);w32(at+4,n>>32)
def rh(at):
    a,b=struct.unpack('<II',u.mem_read(at,8));return None if (a,b)==(0xffffffff,0xffffffff) else ident(a,b)
def vector(header,base,values,stride=4):
    w32(header,base);w32(header+4,base+stride*len(values));w32(header+8,base+512)
    for i,value in enumerate(values):wh(base+i*stride,value) if stride==8 else w32(base+i*stride,value)
def snapshot(count):
    return {'group':{'weight':rf(GROUP+4),'previous':rh(GROUP+8),'next':rh(GROUP+0x10),'start':rf(GROUP+0x18),'end':rf(GROUP+0x1c),'parcels':[r32(at) for at in range(r32(GROUP+0x20),r32(GROUP+0x24),4)],'center':[rf(GROUP+0x30+4*i) for i in range(3)],'pathId':rh(GROUP+0x3c),'anchorId':rh(GROUP+0x4c),'members':[rh(at) for at in range(r32(GROUP+0x54),r32(GROUP+0x58),8)],'categoryMask':r32(GROUP+0x64)},'parcelReferences':[r32(PARCELS+0x4c*i+0x18) for i in range(count)]}
def run(row):
    u.mem_write(GAME,bytes(0x40000));w32(0xfe1400,GAME);w32(GROUP,VTBL);w32(VTBL+8,0x857d70)
    initial=row['initial'];floats(GROUP+4,[initial['weight']]);wh(GROUP+8,initial['previous']);wh(GROUP+0x10,initial['next']);floats(GROUP+0x18,[initial['start'],initial['end']]);vector(GROUP+0x20,PARCEL_VECTOR,initial['parcels']);floats(GROUP+0x30,initial['center']);wh(GROUP+0x3c,initial['pathId']);wh(GROUP+0x4c,initial['anchorId']);vector(GROUP+0x54,MEMBERS,initial['members'],8);w32(GROUP+0x64,initial['categoryMask'])
    w32(GAME+0xd8,FLAGS);w32(GAME+0xdc,FLAGS+len(row['frontages'])*4);w32(GAME+0xe8,FRONTAGES)
    for record in row['frontages']:
        i=int(record['id'][-8:],16);at=FRONTAGES+i*0x108;w32(FLAGS+4*i,int(record['id'][:8],16));wh(at,record['pathId']);wh(at+0x84,record['previous']);wh(at+0x8c,record['next']);floats(at+0xa0,[record['start'],record['end']]);floats(at+0x68,[record['frontageLength']]);floats(at+0xec,record['center']);vector(at+0xcc,0x20008000+128*i,record['parcelIndices'])
    w32(GAME+0x44,PARCEL_FLAGS);w32(GAME+0x48,PARCEL_FLAGS+4*len(row['parcels']));w32(GAME+0x54,PARCELS)
    for i,parcel in enumerate(row['parcels']):w32(PARCEL_FLAGS+4*i,0 if parcel['active'] else 1);w32(PARCELS+0x4c*i+0x1c,parcel['mask']);w32(PARCELS+0x4c*i+0x18,parcel['references'])
    steps=[]
    for action in row['actions']:
        wh(ID,action['id']);u.mem_write(BOOL,b'\x00');sp=0x1000f000;w32(sp,STOP);w32(sp+4,ID);w32(sp+8,BOOL)
        u.reg_write(UC_X86_REG_ECX,GROUP);u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(0x857d70 if action['operation']=='initialize' else 0x857f60,STOP,count=100000)
        if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native LotGroup did not return')
        steps.append({'initialized':bool(u.mem_read(BOOL,1)[0]) if action['operation']=='append' else None,**snapshot(len(row['parcels']))})
    return steps
def empty(mask):return {'weight':0,'previous':None,'next':None,'start':0,'end':0,'parcels':[],'center':[0,0,0],'pathId':None,'anchorId':None,'members':[],'categoryMask':mask}
rows=[];rng=random.Random(85_7_60)
for n in range(80):
    mask=rng.choice([0,1,2,4,0xffffffff,0x80000000]);ids=[ident(i,2 if i==2 else 0) for i in range(3)];records=[]
    for i,id in enumerate(ids):records.append({'id':id,'pathId':ident(rng.randrange(3),4),'previous':ids[i-1] if i else None,'next':ids[i+1] if i<2 else None,'start':i*.1,'end':(i+1)*.1,'frontageLength':rng.uniform(.5,100),'center':[rng.uniform(-2048,2048) for _ in range(3)],'parcelIndices':[i,i+3]})
    parcels=[{'active':True,'mask':rng.choice([1,2,4,0x80000000]),'references':8} for _ in range(6)]
    if n%7==0:parcels[0]['active']=False
    order=rng.choice([[0,1,2],[2,1,0],[0,2,1],[0,0,2]])
    actions=[{'operation':'append','id':ids[i]} for i in order]
    if n%3==0:actions.append({'operation':'initialize','id':ids[1]})
    initial=empty(mask)
    if n%5==0:initial.update(parcels=[3,4],anchorId=ids[0],members=[ids[0]],weight=7,center=[1,2,3],pathId=ident(0,4))
    row={'initial':initial,'frontages':records,'parcels':parcels,'actions':actions};row['expected']=run(row);rows.append(row)
allocation_fixture=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-allocation.json'
allocation=json.loads(allocation_fixture.read_text(encoding='utf-8'))
if allocation['sourceSha256']!=source_sha or allocation['codeSha256']!=code_sha:raise ValueError('Allocation fixture source mismatch')
for case in allocation['cases']:
    if not case.get('driver'):continue
    records=[{key:record[key] for key in ['id','pathId','previous','next','start','end','frontageLength','center','parcelIndices']} for record in case['expected']['frontages']]
    parcels=[{'active':True,'mask':p['mask'],'references':p['references']} for p in case['expected']['parcels']]
    row={'origin':'native-allocation-combined-driver','initial':empty(1),'frontages':records,'parcels':parcels,'actions':[{'operation':'append','id':record['id']} for record in records]};row['expected']=run(row);rows.append(row)
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00857d70','00857f60'],'scope':'Original base LotGroup initialization/append, live frontage resolution and nonterminal parcel retains/releases. Six sequences consume verified combined native allocation outputs. Supplied preallocated vectors; append-empty virtual init targets the base initializer. No group eligibility, derived MetaLot lifecycle, parcel destruction, input or rendering simulation.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeLotGroupSequences':len(rows),'nativeLotGroupOperations':sum(len(row['actions']) for row in rows),'fixture':str(args.out)}))
