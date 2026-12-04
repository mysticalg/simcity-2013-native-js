"""Offline native MetaLot grouping and reciprocal-overlap merge references."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-meta-lot.json');args=p.parse_args()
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
from unicorn import UC_HOOK_CODE,UC_HOOK_MEM_INVALID
u.mem_map(0,4096);u.mem_map(0x20040000,0x40000)
WORLD,WVT,ENTITY,BUCKETS,MAPNODES,META_FLAGS,MANAGER,PROCESSORS=0x20035000,0x20035100,0x20038000,0x20032000,0x20032100,0x20033000,0x20036000,0x20037000
def ret(value,pop=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
def hook(uc,at,size,data):
 if at==0x30000100:
  sp=uc.reg_read(UC_X86_REG_ESP);key=r32(r32(sp+4));ret(ENTITY if key==1 else 0,4)
 elif at==0x30000200:ret(0x20039000)
def invalid(uc,access,address,size,value,data):print('invalid',hex(address),'EIP',hex(uc.reg_read(UC_X86_REG_EIP)));return False
u.hook_add(UC_HOOK_CODE,hook,begin=0x30000100,end=0x30000200);u.hook_add(UC_HOOK_MEM_INVALID,invalid)
def group_at(at):
 global GROUP
 old=GROUP;GROUP=at;result=snapshot(3)['group'];GROUP=old
 result.update(index=r32(at+0x68),processorIndex=struct.unpack('<i',u.mem_read(at+0x74,4))[0],field78=rf(at+0x78),field6c=r32(at+0x6c),field70=r32(at+0x70),boundary=bool(u.mem_read(at+0x80,1)[0]),mixedPath=bool(u.mem_read(at+0x81,1)[0]),flags82=u.mem_read(at+0x82,1)[0]);return result
def probe(options):
 merge=options.get('merge',False)
 u.mem_write(GAME,bytes(0x80000));u.mem_write(0x10000000,bytes(0x10000))
 for at in [0xdff590,0xdff594,0xe0c36c,0xe0c370]:w32(at,-1)
 w32(0xfe1400,GAME);w32(0xfe1404,MANAGER);w32(MANAGER+0x3c,PROCESSORS)
 w32(GAME+0xc,WORLD);w32(WORLD,WVT);w32(WVT+0x8c,0x30000100);w32(WVT+0x17c,0x30000200)
 w32(GAME+0xa54,BUCKETS);w32(GAME+0xa58,7);w32(VTBL,0x857130);w32(VTBL+8,0x8597b0);w32(VTBL+0x10,0x859840)
 w32(GAME+0xb14+0x38,META_FLAGS);w32(GAME+0xb14+0x3c,META_FLAGS+8);w32(GAME+0xb14+0x48,GROUP);w32(META_FLAGS,0);w32(META_FLAGS+4,0)
 # Pool-free vector used if the absorbed group is removed.
 vector(GAME+0xb14+0x28,0x20033100,[])
 for i in range(2):
  at=GROUP+0xbc*i;w32(at,VTBL);wh(at+8,None);wh(at+0x10,None);wh(at+0x3c,None);wh(at+0x4c,None);vector(at+0x20,PARCEL_VECTOR+1024*i,[]);vector(at+0x54,MEMBERS+1024*i,[],8);w32(at+0x64,1);w32(at+0x68,i);w32(at+0x74,-1);u.mem_write(at+0x82,bytes([1<<i]))
 w32(GAME+0xd8,FLAGS);w32(GAME+0xdc,FLAGS+12);w32(GAME+0xe8,FRONTAGES)
 w32(GAME+0x44,PARCEL_FLAGS);w32(GAME+0x48,PARCEL_FLAGS+12);w32(GAME+0x54,PARCELS)
 for i in range(3):
  at=FRONTAGES+i*0x108;w32(FLAGS+i*4,0);wh(at,ident(0));w32(at+0x10,-1);u.mem_write(at+0xc,b'\x01');wh(at+0x84,None);wh(at+0x8c,None);wh(at+0x94,ident(i));w32(at+0x58,-1);w32(at+0xc8,-1);wh(at+0xdc,None);floats(at+0xa0,[i*.1,(i+1)*.1]);floats(at+0x68,[8]);floats(at+0xec,[i*8,0,0]);floats(at+0x38,[8,8]);vector(at+0xcc,0x20008000+128*i,[i]);vector(at+0xf8,0x20034000+512*i,[],40)
  p=PARCELS+i*0x4c;w32(PARCEL_FLAGS+4*i,0);w32(p+0x18,1);w32(p+0x1c,1);wh(p+0x20,ident(i));w32(p+0x28,-1)
 for i,other in [(0,1),(1,0)]:
  at=0x20034000+512*i;vector(FRONTAGES+i*0x108+0xf8,at,[0],40);wh(at,ident(other));floats(at+0x10,[0,0,2]);floats(at+0x24,[16])
 if merge:
  at=GROUP+0xbc;wh(at+0x4c,ident(1));wh(at+0x3c,ident(0));floats(at+4,[16]);floats(at+0x18,[.1,.3]);floats(at+0x30,[12,0,0]);vector(at+0x20,PARCEL_VECTOR+1024,[1,2]);vector(at+0x54,MEMBERS+1024,[ident(1),ident(2)],8)
  for i in [1,2]:w32(FRONTAGES+i*0x108+0xc8,1);w32(PARCELS+i*0x4c+0x18,2)
 # All variations remain synthetic supplied state, including the native hash
 # collision chain and original world/transport interface callback buffers.
 floats(GAME+0xb10,[options.get('padding',0)])
 for i in range(3):
  at=FRONTAGES+i*0x108;w32(at+0x50,0xff000000+i*0x112233);w32(at+0x54,0x12345600+i)
  w32(at+0x10,options.get('zoneId',0xffffffff));floats(at+0x38,options.get('dimensions',[8,8]))
 if not options.get('sameZone',True):w32(FRONTAGES+0x108+0x10,0xc51657e5)
 if options.get('mixedPath'):wh(FRONTAGES+0x108,ident(2))
 u.mem_write(FRONTAGES+0x108+0xe8,bytes([options.get('blockedByte',0)]));u.mem_write(FRONTAGES+0x108+0xc,bytes([options.get('pathAllowed',True)]))
 if options.get('placed') is not None:
  wh(FRONTAGES+0x108+0xdc,ident(2 if options['placed']=='missing' else 1));w32(ENTITY+0x364,-1 if options['placed']=='blocking' else 0)
 outer=0x20034000;inner=outer+512
 wh(outer,ident(1,2 if options.get('staleOuter') else 0));floats(outer+0x24,[options.get('distance',16)])
 if not options.get('reciprocal',True):w32(FRONTAGES+0x108+0xfc,inner)
 else:
  count=options.get('reciprocalCount',1);w32(FRONTAGES+0x108+0xfc,inner+40*count)
  for i in range(count):wh(inner+40*i,ident(0,2 if options.get('staleBacklink') else 0));floats(inner+40*i+0x10,[0,0,options.get('score2',2)]);floats(inner+40*i+0x24,[options.get('backDistance',16)])
 for i,(key,value) in enumerate([(ident(0,2),ident(2)),*([(ident(0),ident(1)),(ident(1),ident(2))] if options.get('neighbors') else [])]):
  node=MAPNODES+32*i;bucket=BUCKETS+(int(key[-8:],16)%7)*4;wh(node,key);wh(node+8,value);w32(node+0x10,r32(bucket));w32(bucket,node)
 processor=options.get('processorIndex',-1)
 for i in range(2):w32(GROUP+0xbc*i+0x74,processor);w32(PROCESSORS+0x1b4*i+0xc,4)
 if merge and processor>=0:w32(PROCESSORS+0x1b4*processor+0xc,12)
 u.mem_write(GROUP+0x82,bytes([options.get('flags82',1)]));u.mem_write(GROUP+0xbc+0x82,bytes([options.get('otherFlags82',2)]))
 wh(ID,ident(0));sp=0x1000f000;w32(sp,STOP);w32(sp+4,ID);w32(sp+8,1);u.reg_write(UC_X86_REG_ECX,GROUP);u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(0x859840,STOP,count=2000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native MetaLot did not return within bounded execution')
 report={'groups':[group_at(GROUP+i*0xbc) for i in range(2)],'groupIndices':[struct.unpack('<i',u.mem_read(FRONTAGES+i*0x108+0xc8,4))[0] for i in range(3)],'parcelRefs':[r32(PARCELS+i*0x4c+0x18) for i in range(3)],'groupGenerations':[r32(META_FLAGS+4*i) for i in range(2)],'groupFree':[r32(at) for at in range(r32(GAME+0xb14+0x28),r32(GAME+0xb14+0x2c),4)],'processorSlots':[{'field0c':r32(PROCESSORS+i*0x1b4+0xc),'dirty':bool(u.mem_read(PROCESSORS+i*0x1b4+0x18,1)[0])} for i in range(2)]};return report
cases=[]
def add(**options):cases.append({'options':options,'expected':probe(options)})
for merge in [False,True]:
 for key,values in [('distance',[0,16,64,65]),('backDistance',[0,16,64,65]),('score2',[.5,1,2]),('sameZone',[True,False]),('pathAllowed',[True,False]),('blockedByte',[0,1,255]),('reciprocal',[True,False]),('placed',[None,'blocking','other','missing']),('staleOuter',[True,False]),('staleBacklink',[True,False]),('neighbors',[True,False]),('processorIndex',[-1,0]),('mixedPath',[True,False])]:
  for value in values:add(merge=merge,**{key:value})
 add(merge=merge,padding=1,distance=49);add(merge=merge,padding=1,distance=48);add(merge=merge,dimensions=[20,20],distance=224);add(merge=merge,dimensions=[20,20],distance=225)
rng=random.Random(859_840)
for _ in range(40):add(merge=rng.choice([False,True]),zoneId=rng.choice([0xffffffff,0x617c1f67,0x1c8b3668]),padding=rng.choice([0,1]),neighbors=rng.choice([True,False]),processorIndex=rng.choice([-1,0]),mixedPath=rng.choice([True,False]),flags82=rng.randrange(256),otherFlags82=rng.randrange(256))
options={'merge':True,'reciprocalCount':2};cases.append({'options':options,'knownNativeDefect':'A repeated reciprocal entry merges the target group into itself, then frees its active pool slot.','expected':probe(options)})
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['008597b0','00859840','008566d0','00857130','006e0620','006df590'],'scope':'Original derived MetaLot initialization, reciprocal-overlap recursion, existing-group merge, no-animation reset and pool release. Neighbor hash and parcel/frontage buffers supplied; world entity/transport getters return supplied records. No live process access, group eligibility scheduler, preview caches or spatial-index generation.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in cases)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeMetaLotCases':len(cases),'nativeDefectCases':sum('knownNativeDefect' in row for row in cases),'fixture':str(args.out)}))
