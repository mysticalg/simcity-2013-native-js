"""Offline original zoning seed phases, eligibility and short-group finalizer."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-scheduler.json');p.add_argument('--lifecycle-out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-lifecycle.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x20000000,0x100000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
GAME,GROUP,FLAGS,PFLAGS,FRONTAGES,PARCELS=0x20000000,0x20001000,0x20004000,0x20004100,0x20010000,0x20020000
MANAGER,MFLAGS,FREE,WORLD,WVT,ENTITY,TRANSPORT,TYPES,PROCESSORS,BUCKETS,ROADNODES,ID=0x20000b14,0x20004200,0x20004300,0x20030000,0x20030100,0x20031000,0x20032000,0x20033000,0x20035000,0x20037000,0x20038000,0x2003f000
STOP=0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def floats(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def ident(index,generation=0):return f'{generation:08x}{index:08x}'
def wh(at,id):
 n=int(id,16) if id is not None else 0xffffffffffffffff;w32(at,n&0xffffffff);w32(at+4,n>>32)
def rh(at):
 a,b=struct.unpack('<II',u.mem_read(at,8));return None if (a,b)==(0xffffffff,0xffffffff) else ident(a,b)
def vector(at,base,values,stride=4):
 w32(at,base);w32(at+4,base+stride*len(values));w32(at+8,base+2048)
 for i,v in enumerate(values):wh(base+stride*i,v) if stride==8 else w32(base+stride*i,v)
def empty_group(i,flags=0):
 at=GROUP+0xbc*i;u.mem_write(at,bytes(0xbc));w32(at,0xd2b550)
 for off in [0x84,0xa0]:w32(at+off+4,at+off+4);w32(at+off+8,at+off+4)
 for off in [8,0x10,0x3c,0x4c]:wh(at+off,None)
 vector(at+0x20,0x20040000+4096*i,[]);vector(at+0x54,0x20040800+4096*i,[],8);w32(at+0x64,1);w32(at+0x68,i);w32(at+0x70,-1);w32(at+0x74,-1);floats(at+0x7c,[15]);u.mem_write(at+0x82,bytes([flags]))
def ret(value=0,pop=0):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
created=[];entities={};heap=0x200d0000
def hook(uc,at,size,data):
 global heap
 sp=uc.reg_read(UC_X86_REG_ESP);this=uc.reg_read(UC_X86_REG_ECX)
 if at==0x8581e0:
  i=r32(sp+4);empty_group(i,r32(sp+8)&255);created.append(i);w32(MANAGER+0x4c,max(r32(MANAGER+0x4c),GROUP+0xbc*(i+1)));ret(this,8)
 elif at==0x842450:ret(this,4) # Destination storage prepared by constructor interface.
 elif at==0x842850:ret(0,4) # Fixed-capacity backing storage, no reallocation.
 elif at==0x856cf0:ret() # Temporary storage has no independent owned buffers.
 elif at==0x30000100:
  key=rh(r32(sp+4));ret(ENTITY+0x400*int(key[-8:],16) if key in entities else 0,4)
 elif at==0x30000200:ret(TRANSPORT)
 elif at==0x402290:
  size=r32(sp+4);address=heap;heap=(heap+size+15)&~15
  if not size or heap>0x20100000:raise ValueError('Native fixture heap exhausted')
  ret(address)
 elif at==0x401270:ret() # Bounded fixture storage reclaimed at next setup.
 elif at==0x4034f0:ret() # Source debug-text collection is outside gameplay state.
 elif at==0x30000300:ret(this,4) # Group storage/buffer destruction interface.
for at in [0x8581e0,0x842450,0x842850,0x856cf0,0x30000100,0x30000200,0x402290,0x401270,0x4034f0,0x30000300]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def call(at,this,*values):
 sp=0x1000f000;w32(sp,STOP)
 for i,v in enumerate(values):w32(sp+4+4*i,v)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(at,STOP,count=2000000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native zoning scheduler exceeded bounded execution')
 return u.reg_read(UC_X86_REG_EAX)
def setup(row):
 global created,entities,heap
 created=[];u.mem_write(GAME,bytes(0x100000));u.mem_write(0x10000000,bytes(0x10000))
 heap=0x200d0000;w32(0xd2b554,0x30000300)
 for at in [0xdff590,0xdff594,0xe0c36c,0xe0c370]:w32(at,-1)
 w32(0xfe1400,GAME);w32(0xfe1404,PROCESSORS);w32(PROCESSORS+0x3c,0x20039000)
 w32(GAME+0xc,WORLD);w32(WORLD,WVT);w32(WVT+0x8c,0x30000100);w32(WVT+0x17c,0x30000200);w32(TRANSPORT+0xd0,TYPES)
 w32(MANAGER,GAME);w32(MANAGER+4,row.get('lastZoneId',0));vector(MANAGER+0x28,FREE,[]);vector(MANAGER+0x38,MFLAGS,[]);w32(MANAGER+0x48,GROUP);w32(MANAGER+0x4c,GROUP)
 w32(GAME+0xa54,0x2003e000);w32(GAME+0xa58,7)
 for i,(key,value) in enumerate(row.get('neighbors',[])):
  node=0x2003e100+32*i;bucket=0x2003e000+(int(key[-8:],16)%7)*4;wh(node,key);wh(node+8,value);w32(node+0x10,r32(bucket));w32(bucket,node)
 fs=row['frontages'];vector(GAME+0xd8,FLAGS,[0]*len(fs));w32(GAME+0xe8,FRONTAGES);vector(GAME+0x44,PFLAGS,[0]*len(fs));w32(GAME+0x54,PARCELS)
 for i,r in enumerate(fs):
  at=FRONTAGES+0x108*i;wh(at,r.get('pathId',ident(0)));w32(at+0x10,r['zoneId']);u.mem_write(at+0xc,bytes([r.get('pathAllowed',True)]));w32(at+0x50,0xff112233);w32(at+0x54,0x12345678);w32(at+0x58,r.get('processorIndex',-1));w32(at+0xc8,-1)
  wh(at+0x84,r['previous']);wh(at+0x8c,r['next']);wh(at+0x94,ident(i));wh(at+0xdc,r.get('placedHandle'));floats(at+0xa0,[i*.1,(i+1)*.1]);floats(at+0x68,[r['frontageLength']]);floats(at+0xec,[i*8,0,0]);floats(at+0x38,[8,8]);vector(at+0xcc,0x20080000+128*i,[i]);u.mem_write(at+0xe8,bytes([r.get('blockedByte',0)]))
  pa=PARCELS+0x4c*i;w32(pa+0x18,1);w32(pa+0x1c,1);wh(pa+0x20,ident(i));w32(pa+0x28,-1)
  overlaps=r.get('overlaps',[]);base=0x20090000+2048*i;vector(at+0xf8,base,[0]*len(overlaps),40)
  for j,e in enumerate(overlaps):wh(base+40*j,e['parcelId']);floats(base+40*j+0x10,[0,0,e['score2'],e['score3'],e['score4'],e.get('distanceSquared',256)])
 entities=dict(row.get('worldEntities',[]))
 for key,e in entities.items():w32(ENTITY+0x400*int(key[-8:],16)+0x364,e['field364'])
 for i in range(16):w32(0x20039000+0x1b4*i+0xc,4)
 opts=row['options'];floats(0xe0c368,[opts['overlapThreshold']])
 for i,v in enumerate(opts['pathMask']):w32(MANAGER+8+4*i,v)
 roads=opts['roads'];w32(GAME+0x18,BUCKETS);w32(GAME+0x1c,1);w32(BUCKETS,ROADNODES if roads else STOP);w32(BUCKETS+4,STOP)
 for i,r in enumerate(roads):
  node=ROADNODES+0x80*i;w32(node+8,i);u.mem_write(node+0x11,bytes([r['skipByte']]));w32(node+0x68,node+0x80 if i+1<len(roads) else STOP);w32(TYPES+24*i,r['pathType'])
  for side,id in enumerate(r['endpointAt20']):wh(node+0x28+8*side,id)
 for i,members in enumerate(row.get('initialGroups',[])):
  call(0x6234b0,MANAGER+0x28);empty_group(i)
  for id in members:wh(ID,id);call(0x859840,GROUP+0xbc*i,ID,0)
 w32(MANAGER+0x4c,GROUP+0xbc*len(row.get('initialGroups',[])))
 created=[]
def snapshot(row):
 n=(r32(MANAGER+0x3c)-MFLAGS)//4;groups=[]
 for i in range(n):
  if r32(MFLAGS+4*i)&1:continue
  at=GROUP+0xbc*i;groups.append({'index':i,'weight':rf(at+4),'previous':rh(at+8),'next':rh(at+0x10),'start':rf(at+0x18),'end':rf(at+0x1c),'parcels':[r32(p) for p in range(r32(at+0x20),r32(at+0x24),4)],'center':[rf(at+0x30+4*j) for j in range(3)],'pathId':rh(at+0x3c),'anchorId':rh(at+0x4c),'members':[rh(p) for p in range(r32(at+0x54),r32(at+0x58),8)],'categoryMask':r32(at+0x64),'processorIndex':si(at+0x74),'field78':rf(at+0x78),'field6c':r32(at+0x6c),'field70':r32(at+0x70),'boundary':bool(u.mem_read(at+0x80,1)[0]),'mixedPath':bool(u.mem_read(at+0x81,1)[0]),'flags82':u.mem_read(at+0x82,1)[0]})
 return {'created':created[:],'groups':groups,'groupIndices':[si(FRONTAGES+0x108*i+0xc8) for i in range(len(row['frontages']))],'parcelRefs':[r32(PARCELS+0x4c*i+0x18) for i in range(len(row['frontages']))],'groupGenerations':[r32(MFLAGS+4*i) for i in range(n)],'groupFree':[r32(p) for p in range(FREE,r32(MANAGER+0x2c),4)],'dirty':[bool(u.mem_read(0x20039000+0x1b4*i+0x18,1)[0]) for i in range(3)]}
def run(row):
 setup(row);o=row['options']
 if row.get('operation')=='finalize':
  limit=struct.unpack('<I',struct.pack('<f',row['limit']))[0];call(0x841e80,MANAGER,row['index'],int(row['allowPrevious']),limit)
 elif row.get('operation')=='eligible':
  mask=0x2003f100;result=call(0x85e7a0,FRONTAGES+row['index']*0x108,WORLD,mask);return bool(result&255)
 else:
  for phase in ['attached','zoned','empty'] if o['phase']=='all' else [o['phase']]:
   call({'attached':0x842920,'zoned':0x842bc0,'empty':0x842f20}[phase],MANAGER,*([o['zoneId']] if phase=='empty' else []))
 return snapshot(row)
def base(n=12,zone=0xffffffff,length=8,phase='all'):
 return {'frontages':[{'zoneId':zone,'frontageLength':length,'previous':ident(i+1) if i+1<n else None,'next':ident(i-1) if i else None,'processorIndex':i%3} for i in range(n)],'options':{'roads':[{'skipByte':0,'pathType':3,'endpointAt20':[ident(0),None]}],'pathMask':[8,0,0,0,0,0,0,0],'zoneId':0xc51657e5,'overlapThreshold':.5,'phase':phase}}
cases=[]
def add(row):row['expected']=run(row);cases.append(row)
for phase in ['all','attached','zoned','empty']:
 for zone in [0xffffffff,0xc51657e5,0x617c1f67,0x1c8b3668,0x12345678]:
  for length in [7.5,8,24,48,80]:add(base(zone=zone,length=length,phase=phase))
for target in [0xc51657e5,0x617c1f67,0x1c8b3668,0x12345678]:
 r=base();r['options']['zoneId']=target;add(r)
for path in [0,31,32,255,256,0xffffffff]:
 for allowed in [False,True]:
  r=base();r['options']['roads'][0]['pathType']=path;r['options']['pathMask']=[0]*8
  if allowed and path<256:r['options']['pathMask'][path//32]=1<<(path%32)
  add(r)
for byte in [1,255]:r=base();r['options']['roads'][0]['skipByte']=byte;add(r)
for reverse in [False,True]:
 for phase in ['all','attached','zoned','empty']:
  r=base(12,phase=phase)
  for i in [3,7]:r['frontages'][i]['previous']=None;r['frontages'][i+1]['next']=None
  r['options']['roads']=[{'skipByte':0,'pathType':3,'endpointAt20':[ident(0),ident(4)]},{'skipByte':0,'pathType':3,'endpointAt20':[ident(8),None]}]
  if reverse:r['options']['roads'].reverse()
  for i,v in enumerate(r['frontages']):v['zoneId']=[0xffffffff,0xc51657e5,0x617c1f67][i//4]
  add(r)
for phase in ['all','attached','zoned','empty']:
 r=base(6,phase=phase);r['options']['roads'][0]['endpointAt20']=[ident(0,2),ident(3)]
 for i in [0,1,4,5]:r['frontages'][i]['placedHandle']=ident(1)
 add(r)
for field in ['score2','score3','score4']:
 for score in [0,.5,.500001,1,2]:
  for stale in [False,True]:
   r=base(1);r['operation']='eligible';r['index']=0;e={'parcelId':ident(0,2 if stale else 0),'score2':2,'score3':2,'score4':2};e[field]=score;r['frontages'][0]['overlaps']=[e];add(r)
for threshold in [-1,0,.5,2]:
 for score in [-1,0,.5,2]:
  r=base(1);r['operation']='eligible';r['index']=0;r['options']['overlapThreshold']=threshold;r['frontages'][0]['overlaps']=[{'parcelId':ident(0),'score2':2,'score3':score,'score4':2}];add(r)
for phase in ['all','zoned','empty']:
 for reciprocal in [False,True]:
  r=base(8,zone=0xc51657e5 if phase=='zoned' else 0xffffffff,phase=phase)
  r['frontages'][0]['overlaps']=[{'parcelId':ident(3),'score2':2,'score3':2,'score4':2,'distanceSquared':16}]
  if reciprocal:r['frontages'][3]['overlaps']=[{'parcelId':ident(0),'score2':2,'score3':2,'score4':2,'distanceSquared':16}]
  add(r)
for field in ['score2','score3','score4']:
 r=base(8);e={'parcelId':ident(0),'score2':2,'score3':2,'score4':2,'distanceSquared':256};e[field]=0;r['frontages'][3]['overlaps']=[e];add(r)
for placed in [None,ident(1),ident(1,2),ident(99)]:
 for field364 in [-1,0]:
  r=base();r['worldEntities']=[[ident(1),{'field364':field364}]]
  for i,v in enumerate(r['frontages']):v['placedHandle']=placed if i<7 else ident(2);v['zoneId']=[0xffffffff,0xc51657e5,0x617c1f67][i%3]
  add(r)
# Both directions differ deliberately: next is checked once; previous scans.
for allow in [False,True]:
 for width in [-1,0,8,9,24,48,80]:
  for next_group in [True,False]:
   r=base(5,zone=0xc51657e5);r.update(operation='finalize',index=0,allowPrevious=allow,limit=width,initialGroups=[[ident(2)],[ident(0)],[ident(4)]])
   if next_group:r['initialGroups'][1]=[ident(1)]
   add(r)
rng=random.Random(8423250)
for _ in range(48):
 r=base(rng.randrange(2,16),phase=rng.choice(['all','attached','zoned','empty']));r['options']['zoneId']=rng.choice([0xc51657e5,0x617c1f67,0x1c8b3668])
 for v in r['frontages']:
  v.update(zoneId=rng.choice([0xffffffff,0xc51657e5,0x617c1f67,0x1c8b3668]),frontageLength=rng.choice([4,8,12,16]),placedHandle=rng.choice([None,None,ident(1),ident(2)]))
 add(r)
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00842920','00842bc0','00842f20','00841e80','0085e7a0','0085e600','00859840','008566d0','00857130'],'scope':'Original three seed loops, zero-mask eligibility, immediate-next/scan-previous short-group finalizer, real derived append/merge/reset and pool allocate/release. Synthetic roads, frontages, entity/transport getters and overlaps. Constructor/copy/resizing/temporary destructor supplied as preallocated storage interfaces. Runtime overlap threshold explicitly supplied, not recovered. No manager clear, preview caches, overlap producer, input or rendering.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in cases)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeSchedulerCases':len(cases),'fixture':str(args.out)}))

def cache_entries(header):
 result=[];seen=set()
 def walk(node):
  if node==0:return
  if node in seen or len(seen)>128:raise ValueError('Invalid native cache tree')
  seen.add(node);walk(r32(node+4));result.append(rh(node+0x10));walk(r32(node))
 walk(r32(header+0xc));return result

def lifecycle(row):
 global created
 setup(row)
 for i,config in enumerate(row.get('groupState',[])):
  at=GROUP+0xbc*i
  for field,off in [('boundary',0x80),('mixedPath',0x81)]:
   if field in config:u.mem_write(at+off,bytes([config[field]]))
  for field,off in [('boundaryHandles',0x84),('pathHandles',0xa0)]:
   for id in config.get(field,[]):wh(ID,id);call(0x695b20,at+off,ID+32,ID,0)
  if config.get('staleFirstMember'):wh(r32(at+0x54),ident(int(row['initialGroups'][i][0][-8:],16),2))
  if 'processorIndex' in config:
   slot=config['processorIndex'];w32(at+0x74,slot)
   if slot>=0:w32(0x20039000+0x1b4*slot+0xc,4+4*len(row['initialGroups'][i]))
 steps=[]
 for action in row['actions']:
  created=[];op=action['operation'];index=action.get('index',0)
  if op=='cache':call(0x856d90,GROUP+0xbc*index)
  elif op=='reset':call(0x857130,GROUP+0xbc*index,int(action['detachFrontages']))
  elif op=='clear':call(0x8420f0,MANAGER)
  elif op=='activate':call(0x843250,MANAGER,action['zoneId'])
  else:raise ValueError('Invalid lifecycle fixture operation')
  result=snapshot(row);result['lastZoneId']=r32(MANAGER+4);result['processorCounts']=[r32(0x20039000+0x1b4*i+0xc) for i in range(3)]
  for group in result['groups']:
   at=GROUP+0xbc*group['index'];group['boundaryHandles']=cache_entries(at+0x84);group['pathHandles']=cache_entries(at+0xa0)
  steps.append(result)
 return steps
life=[]
def add_life(row):row['expected']=lifecycle(row);life.append(row)
for boundary in [False,True]:
 for mixed in [False,True]:
  for paths in [1,2,3]:
   for neighbor in [False,True]:
    r=base(6);r['initialGroups']=[[ident(1),ident(2),ident(3)]];r['groupState']=[{'boundary':boundary,'mixedPath':mixed,'boundaryHandles':[ident(99)],'pathHandles':[ident(98)]}]
    for i,v in enumerate(r['frontages']):v['pathId']=ident(i%paths)
    if neighbor:
     r['frontages'][1]['next']=None;r['frontages'][3]['previous']=None;r['neighbors']=[[ident(1),ident(0)],[ident(3),ident(4)]]
    r['actions']=[{'operation':'cache'},{'operation':'cache'}];add_life(r)
for same_index in [False,True]:
 r=base(6);r['initialGroups']=[[ident(1),ident(2),ident(3)]];r['groupState']=[{'boundary':True,'mixedPath':True}]
 for i,v in enumerate(r['frontages']):v['pathId']=ident(0 if same_index else i,2*(i%2))
 r['actions']=[{'operation':'cache'}];add_life(r)
for invalid_path in [False,True]:
 r=base(6);r['initialGroups']=[[ident(1),ident(2),ident(3)]];r['groupState']=[{'boundary':True,'mixedPath':True}]
 for i,id in zip([1,2,3],[None if invalid_path else ident(0,2),ident(0,4),ident(1,6)]):r['frontages'][i]['pathId']=id
 r['actions']=[{'operation':'cache'}];add_life(r)
for stale in [False,True]:
 for detach in [False,True]:
  for processor in [-1,0]:
   r=base(6);r['initialGroups']=[[ident(1),ident(2),ident(3)],[ident(4)]];r['groupState']=[{'boundary':True,'mixedPath':True,'processorIndex':processor,'staleFirstMember':stale,'boundaryHandles':[ident(0)],'pathHandles':[ident(0)]},{}];r['actions']=[{'operation':'reset','detachFrontages':detach}];add_life(r)
for stale_link in [False,True]:
 r=base(6);r['initialGroups']=[[ident(1),ident(2),ident(3)]];r['groupState']=[{'boundary':True,'mixedPath':False}];r['neighbors']=[[ident(1),ident(5)]];r['frontages'][1]['next']=ident(0,2) if stale_link else None;r['actions']=[{'operation':'cache'}];add_life(r)
for zone in [0xffffffff,0xc51657e5,0x617c1f67,0x1c8b3668]:
 for processor in [-1,0]:
  r=base(12,zone=zone);r['initialGroups']=[[ident(0),ident(1)],[ident(7),ident(8)]];r['groupState']=[{'processorIndex':processor},{}];r['lastZoneId']=0x12345678;r['actions']=[{'operation':'cache','index':0},{'operation':'clear'},{'operation':'activate','zoneId':0x617c1f67},{'operation':'activate','zoneId':0x1c8b3668}];add_life(r)
for prior in cases[:20]:
 r=json.loads(json.dumps({k:v for k,v in prior.items() if k!='expected'}));r['initialGroups']=[[ident(1),ident(2)]];r['actions']=[{'operation':'activate','zoneId':r['options']['zoneId']}];add_life(r)
life_header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['00856d90','00857130','006db9f0','008420f0','00623450','00843250'],'scope':'Original boundary/path cache loop, full detach/reset, manager clear and activation ordering, including real seed/append/merge/pool instructions. Original ordered-tree insert/free instructions execute with bounded allocation/release interfaces. Group buffer destruction and debug-text collection are supplied interfaces. Geometry, road order, overlaps, entity/transport buffers and runtime overlap threshold supplied. No live drag or rendered preview mesh.'}
text=json.dumps(life_header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in life)+'\n  ]\n}\n';args.lifecycle_out.parent.mkdir(parents=True,exist_ok=True);args.lifecycle_out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeLifecycleCases':len(life),'nativeLifecycleSteps':sum(len(r['actions']) for r in life),'fixture':str(args.lifecycle_out)}))
