"""Offline original frontage allocation with supplied world/index interfaces."""
import argparse,hashlib,json,random,struct,math
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-allocation.json');p.add_argument('--collected-out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-collected-allocation.json');p.add_argument('--junctions-out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-allocation.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x20000000,0x200000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
GAME,META,PREVIOUS,WORLD,VTBL,TRANSPORT,PATH_FLAGS,PATH_ROWS,ENDPOINTS,BOX,GEOMETRY,DIMS,OUTPUT,MANAGER=0x20000000,0x20003000,0x20003100,0x20004000,0x20004100,0x20005000,0x20006000,0x20007000,0x20008000,0x20009000,0x2000a000,0x2000b000,0x2000c000,0x2000d000
STOP=0x30000000;heap=0x20180000;indexed=[];terrain=[];active_options={}
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def floats(at,v):u.mem_write(at,struct.pack('<'+'f'*len(v),*v))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def fs(at,n):return [rf(at+4*i) for i in range(n)]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def ident(index,generation=0):return f'{generation:08x}{index&0xffffffff:08x}'
def wh(at,id):
    n=int(id,16) if id else 0xffffffffffffffff;w32(at,n&0xffffffff);w32(at+4,n>>32)
def rh(at):
    a,b=struct.unpack('<II',u.mem_read(at,8));return None if (a,b)==(0xffffffff,0xffffffff) else ident(a,b)
def call(fn,arguments,this=0,return_float=False):
    sp=0x1000f000;w32(sp,STOP)
    for i,n in enumerate(arguments):w32(sp+4+i*4,n)
    if return_float:u.mem_write(STOP,b'\xd9\x1d'+struct.pack('<I',0x20017000))
    u.ctl_remove_cache(STOP,STOP+16);u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,sp)
    end=STOP+6 if return_float else STOP;u.emu_start(fn,end,count=4000000)
    if u.reg_read(UC_X86_REG_EIP)!=end:raise ValueError(f'Native routine {fn:x} did not return')
    return rf(0x20017000) if return_float else u.reg_read(UC_X86_REG_EAX)
def driver(row):
    curves=row['driver']['curves'];curve_at,distances,metrics,lengths,cursor,walker,start,end=0x20010000,0x20011000,0x20012000,0x20013000,0x20014000,0x20015000,0x20016000,0x20016100
    prefix=0
    for i,controls in enumerate(curves):
        at=curve_at+48*i;floats(at,[controls[j][axis] for axis in range(3) for j in range(4)])
        length=call(0x625e90,[at,struct.unpack('<I',struct.pack('<f',.001))[0]],return_float=True)
        call(0x8b8720,[at,0,struct.unpack('<I',struct.pack('<f',prefix))[0],distances+32*i,metrics+32*i,8])
        floats(lengths+4*i,[length]);prefix=f(prefix+length)
    w32(cursor,curve_at);w32(cursor+4,curve_at+48*len(curves));w32(cursor+8,curve_at+48*len(curves));w32(cursor+0x10,lengths);floats(cursor+0x34,[rf(distances+32*len(curves)-4)]);w32(cursor+0x38,distances);w32(cursor+0x3c,distances+32*len(curves));w32(cursor+0x40,distances+32*len(curves))
    w32(walker,WORLD);w32(walker+4,cursor);w32(walker+8,META);w32(walker+0xc,GEOMETRY);floats(walker+0x10,[row['driver']['stride']]);floats(0xff2a5c,[0,0,1])
    for at,key in [(start,'start'),(end,'end')]:w32(at,row['driver'][key]['piece']);floats(at+4,[row['driver'][key]['parameter']])
    wh(OUTPUT,None);call(0x6f40d0,[GEOMETRY,DIMS,META,walker,cursor,start,end,OUTPUT],GAME)
    call(0x8689a0,[start],cursor)
    return {'distance':rf(META+0x14),'startFraction':rf(META+0x1c),'cursorDistance':rf(cursor+0x30),'marker':{'piece':r32(start),'parameter':rf(start+4)}}
def ret(value,pop=0):
    sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop)
def hook(uc,at,size,data):
    global heap
    sp=uc.reg_read(UC_X86_REG_ESP)
    if at==0x402290:
        size=r32(sp+4);target=heap+16;heap=target+(size+15)//16*16
        if heap>=0x201f0000:raise ValueError('Native allocation QA heap limit')
        w32(target-4,1);ret(target)
    elif at==0x401270:ret(0)
    elif at==0x30000100:ret(TRANSPORT)
    elif at==0x30000200:ret(BOX)
    elif at==0x30000300:
        dest,source,count=[r32(sp+4+4*i) for i in range(3)];u.mem_write(dest,bytes(u.mem_read(source,count)));ret(dest)
    elif at==0x30000400:
        output,point=r32(sp+4),r32(sp+8);v=fs(point,3);terrain.append(v)
        floats(output,[v[0],v[1],f(f(f(v[0]*.1)+f(v[1]*.05))+active_options['terrainZ'])]);ret(output,8)
    elif at==0x861650:
        row=r32(sp+4);indexed.append(rh(row+0x10));ret(0,4)
for at in [0x402290,0x401270,0x30000100,0x30000200,0x30000300,0x30000400,0x861650]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def pool(offset,free,flags,data,stride,initial):
    values,unused=initial['values'],initial['free'];w32(GAME+offset,free);w32(GAME+offset+4,free+4*len(unused));w32(GAME+offset+8,free+256)
    w32(GAME+offset+0x10,flags);w32(GAME+offset+0x14,flags+4*len(values));w32(GAME+offset+0x18,flags+256)
    w32(GAME+offset+0x20,data);w32(GAME+offset+0x24,data+len(values)*stride);w32(GAME+offset+0x28,data+64*stride)
    for i,n in enumerate(values):w32(flags+4*i,n)
    for i,n in enumerate(unused):w32(free+4*i,n)
def pool_state(offset):
    first,last=r32(GAME+offset+0x10),r32(GAME+offset+0x14);free,free_end=r32(GAME+offset),r32(GAME+offset+4)
    return {'values':[r32(a) for a in range(first,last,4)],'free':[r32(a) for a in range(free,free_end,4)]}
def frontage(id):
    at=r32(GAME+0xe8)+int(id[-8:],16)*0x108
    return {'id':id,'pathId':rh(at),'pathLength':rf(at+8),'pathAllowed':bool(u.mem_read(at+0xc,1)[0]),'zoneId':r32(at+0x10),'zoneMetrics':fs(at+0x14,6),'dimensions':fs(at+0x34,3),'field40':rf(at+0x40),'field44':rf(at+0x44),'color':r32(at+0x50),'field54':r32(at+0x54),'processorIndex':struct.unpack('<i',u.mem_read(at+0x58,4))[0],'groupIndex':struct.unpack('<i',u.mem_read(at+0xc8,4))[0],'placedHandle':rh(at+0xdc),'overlaps':[],'area':rf(at+0x64),'frontageLength':rf(at+0x68),'bounds':fs(at+0x6c,6),'previous':rh(at+0x84),'next':rh(at+0x8c),'start':rf(at+0xa0),'end':rf(at+0xa4),'edgeSquared':fs(at+0xa8,2),'outward':fs(at+0xb0,4),'parcelIndices':[r32(a) for a in range(r32(at+0xcc),r32(at+0xd0),4)],'blockedByte':u.mem_read(at+0xe8,1)[0],'center':fs(at+0xec,3)}
def run(row):
    global heap,active_options
    heap=0x20180000;active_options=row['options'];indexed.clear();terrain.clear();u.mem_write(GAME,bytes(0x200000));u.mem_write(0x10000000,bytes(0x10000))
    w32(0xcee3a0,0x30000300);w32(0xfe1400,GAME);w32(0xfe1404,MANAGER)
    w32(GAME+0xc,WORLD);w32(WORLD,VTBL);w32(VTBL+0xac,0x30000200);w32(VTBL+0x17c,0x30000100);w32(VTBL+0x9c,0x30000400)
    floats(BOX,row['options']['bounds']);w32(MANAGER+0x3c,0x20160000)
    for i in range(2):w32(0x20160000+0x1b4*i+0xc,4)
    for offset,base,stride,key in [(0x88,0x20100000,12,'corners'),(0x34,0x20110000,0x4c,'parcels'),(0xc8,0x20120000,0x108,'frontages')]:pool(offset,base,base+0x1000,base+0x2000,stride,row['initial'][key])
    w32(TRANSPORT+0xc0,PATH_FLAGS);w32(TRANSPORT+0xc4,PATH_FLAGS+4);w32(TRANSPORT+0xd0,PATH_ROWS);w32(PATH_FLAGS,0);w32(PATH_ROWS,row['options']['pathType'])
    for i,n in enumerate(row['options']['pathTypeMask']):w32(GAME+0xab0+4*i,n)
    for i in range(4):wh(ENDPOINTS+0x20+i*8,None)
    ids=[];previous=None
    for item in row['allocations']:
        g=item['geometry'];floats(GEOMETRY,[g['field0'],g['field4'],g['field8']]);w32(GEOMETRY+0xc,g['color']);w32(GEOMETRY+0x10,g['field10']);w32(GEOMETRY+0x14,g['processorIndex']);u.mem_write(GEOMETRY+0x48,bytes([g['blockedByte']]))
        for i,v in enumerate(g['points']):floats(GEOMETRY+0x18+12*i,v)
        floats(DIMS,item['dimensions']);metadata=item['metadata'];wh(META,metadata['pathId']);w32(META+8,ENDPOINTS);floats(META+0x10,[metadata['side'],metadata['distance'],metadata['total'],metadata['startFraction']]);wh(PREVIOUS,previous)
        if row.get('driver'):
            driver_state=driver(row);ids=[ident(i,generation) for i,generation in enumerate(pool_state(0xc8)['values']) if not generation&1]
        else:
            call(0x6f1f70,[OUTPUT,GEOMETRY,DIMS,META,PREVIOUS],GAME);previous=rh(OUTPUT);ids.append(previous)
    pools={key:pool_state(offset) for key,offset in [('corners',0x88),('parcels',0x34),('frontages',0xc8)]}
    parcels=[]
    for i,generation in enumerate(pools['parcels']['values']):
        if generation&1:continue
        at=r32(GAME+0x54)+i*0x4c;parcels.append({'id':rh(at+0x10),'corners':[r32(at+j*4) for j in range(4)],'owner':rh(at+0x20),'references':r32(at+0x18),'mask':r32(at+0x1c)})
    result={'ids':ids,'frontages':[frontage(id) for id in ids],'parcels':parcels,'corners':[fs(r32(GAME+0xa8)+12*i,3) for i in range(len(pools['corners']['values']))],'pools':pools,'endpoints':{key:[rh(ENDPOINTS+offset+8*i) for i in range(2)] for offset,key in [(0x20,'at20'),(0x30,'at30')]},'indexed':list(indexed),'terrainQueries':list(terrain),'processorSlots':[{'field0c':r32(0x20160000+i*0x1b4+0xc),'dirty':bool(u.mem_read(0x20160000+i*0x1b4+0x18,1)[0])} for i in range(2)]}
    if row.get('driver'):result['driverState']=driver_state
    return result
rows=[]
def add(points,side=1,bounds=None,processor_slot=-1,blocked=0,reuse=False,dimensions=None):
    allocations=[]
    for i,p in enumerate(points):allocations.append({'geometry':{'points':p,'field0':8,'field4':128,'field8':1024,'color':0xff00ff00,'field10':0xffffffff,'processorIndex':processor_slot,'blockedByte':blocked},'dimensions':dimensions or [8,64],'metadata':{'pathId':ident(0),'side':side,'distance':(i+1)*8,'total':100,'startFraction':i*.08}})
    initial={'corners':{'values':[0]*4,'free':[0,1,2,3]} if reuse else {'values':[],'free':[]},'parcels':{'values':[1],'free':[0]} if reuse else {'values':[],'free':[]},'frontages':{'values':[3],'free':[0]} if reuse else {'values':[],'free':[]}}
    row={'options':{'bounds':bounds or [-1024,-1024,-100,1024,1024,100],'terrainZ':7,'pathType':31,'pathTypeMask':[0x80000000]+[0]*7},'initial':initial,'allocations':allocations};row['expected']=run(row);rows.append(row)
def strip(x=8):return [[x,0,0],[x-8,0,0],[x,-128,0],[x-8,-128,0]]
for side in [-1,0,1]:
    for reuse in [False,True]:
        for processor_slot,blocked in [(-1,0),(0,0),(1,1)]:add([strip(8),strip(16),strip(24)],side,reuse=reuse,processor_slot=processor_slot,blocked=blocked)
for bounds in [[-1,-32,-10,7,32,10],[-4,-20,-10,4,20,10],[-1024,-1024,-1,1024,1024,1]]:add([[[8,0,12],[0,0,4],[12,-128,-10],[-4,-128,-10]]],bounds=bounds)
for p in [[[-8,0,0],[0,0,0],[8,-128,0],[-8,-128,0]],[[8,0,0],[0,0,0],[0,-128,0],[8,-128,0]],[[8,0,0],[0,0,0],[8,-128,0],[0,-128,0]]]:add([p])
rng=random.Random(6_1_70)
for _ in range(40):
    p=[[8+rng.uniform(-4,4),rng.uniform(-3,3),rng.uniform(-5,5)],[0,0,0],[8+rng.uniform(-25,25),-128+rng.uniform(-20,20),rng.uniform(-5,5)],[rng.uniform(-25,25),-128+rng.uniform(-20,20),rng.uniform(-5,5)]]
    add([p],side=rng.choice([-1,1]),dimensions=rng.choice([[8,64],[24,576],[128,16384]]))
for side in [-1,1]:
    for curves in [[[[0,0,0],[100/3,0,0],[200/3,0,0],[100,0,0]]],[[[0,0,0],[65,-25,12],[15,100,24],[100,100,40]]],[[[0,0,0],[10,0,0],[20,0,0],[30,0,0]],[[30,0,0],[40,0,0],[50,10,2],[60,10,2]]]]:
        add([strip()],side,processor_slot=0);row=rows[-1];row['driver']={'curves':curves,'stride':8,'start':{'piece':0,'parameter':0},'end':{'piece':len(curves)-1,'parameter':1}};row['allocations'][0]['metadata'].update(distance=0,startFraction=0);row['expected']=run(row)
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routine':'006f1f70','scope':'Original frontage allocator, constructors, intersection/clamping, metrics, pool/refcount and binding instructions; six cases also execute original 006f40d0 driver and cursor. Supplied bounded malloc/memcpy, bounds/terrain/transport interfaces and recorded spatial-index callback. Snapshot fields exclude unspecified/uninitialized storage; not a live city trace or full spatial-index simulation.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeAllocationCases':len(rows),'fixture':str(args.out)}))
range_fixture=Path(__file__).resolve().parents[1]/'tests/fixtures/native-road-ranges.json'
if range_fixture.exists():
    ranges=json.loads(range_fixture.read_text(encoding='utf-8'))
    if ranges['sourceSha256']!=source_sha or ranges['codeSha256']!=code_sha:raise ValueError('Range fixture source mismatch')
    collected=[]
    for side in [-1,1]:
        for count in [1,2,3]:
            source=next(r for r in ranges['combined'] if r['options']['side']==side and len(r['transport']['segments'])==count and r['requestedStart']['parameter']==.2 and r['requestedEnd']['parameter']==.8)
            geometry={'field0':8,'field4':128,'field8':1024,'color':0xff00ff00,'field10':0xffffffff,'processorIndex':0,'blockedByte':0}
            allocations=[{'geometry':{**geometry,'points':r['points']},'dimensions':[128,16384],'metadata':{'pathId':ident(0),'side':side,'distance':r['distance'],'total':source['expectedEdge']['rangeTotal'],'startFraction':r['startFraction']}} for r in source['expected']['records']]
            row={'options':{'bounds':[-2048,-2048,-1000,2048,2048,1000],'terrainZ':7,'pathType':31,'pathTypeMask':[0x80000000]+[0]*7},'initial':{key:{'values':[],'free':[]} for key in ['corners','parcels','frontages']},'allocations':allocations,'collectedSource':{key:source[key] for key in ['transport','pathIndex','options','requestedStart','requestedEnd']}}
            row['expected']=run(row);e=source['expected'];row['expected']['rangeState']={key:e[key] for key in ['distance','startFraction','cursorDistance','marker']};row['expected']['rangeState']['range']={key:e[key] for key in ['start','end','sections']};collected.append(row)
    header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['006f1f70','0085d7f0','006dc680'],'scope':'Original allocator replay of geometry and range metadata produced by the native collector/caller-range/driver fixture. Six road chains, both sides, including all scheduled sections. Original pool, corner/parcel refs, binding and processor updates execute with supplied bounded malloc/memcpy, world/terrain/transport and spatial insertion interfaces. This is staged native-origin geometry replay, not one uninterrupted original collector-to-allocator call or live engine integration.'}
    text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in collected)+'\n  ]\n}\n';args.collected_out.parent.mkdir(parents=True,exist_ok=True);args.collected_out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeCollectedAllocationCases':len(collected),'frontages':sum(len(r['expected']['ids']) for r in collected),'fixture':str(args.collected_out)}))
junction_fixture=Path(__file__).resolve().parents[1]/'tests/fixtures/native-junction-limits.json'
if junction_fixture.exists():
    junctions=json.loads(junction_fixture.read_text(encoding='utf-8'))
    if junctions['sourceSha256']!=source_sha or junctions['codeSha256']!=code_sha:raise ValueError('Junction fixture source mismatch')
    selected=[]
    for side in [-1,1]:
        for count in [1,2]:selected.append(next(r for r in junctions['cases'] if r['options']['side']==side and len(r['transport']['segments'])==count and all(n is not None and len(n['points'])==4 for n in r['junctions'])))
    for absent in [0,1]:selected.append(next(r for r in junctions['cases'] if r['options']['side']==1 and len(r['transport']['segments'])==2 and r['junctions'][absent] is None and r['junctions'][1-absent] is not None))
    replay=[]
    for source in selected:
        e=source['expected']['rangeWalk'];geometry={'field0':8,'field4':128,'field8':1024,'color':0xff00ff00,'field10':0xffffffff,'processorIndex':0,'blockedByte':0}
        allocations=[{'geometry':{**geometry,'points':r['points']},'dimensions':[128,16384],'metadata':{'pathId':ident(0),'side':source['options']['side'],'distance':r['distance'],'total':source['expectedEdge']['rangeTotal'],'startFraction':r['startFraction']}} for r in e['records']]
        row={'options':{'bounds':[-2048,-2048,-1000,2048,2048,1000],'terrainZ':7,'pathType':31,'pathTypeMask':[0x80000000]+[0]*7},'initial':{key:{'values':[],'free':[]} for key in ['corners','parcels','frontages']},'allocations':allocations,'collectedSource':{key:source[key] for key in ['transport','pathIndex','options','roadKey','junctions']}}
        row['expected']=run(row);row['expected']['rangeState']={key:e[key] for key in ['distance','startFraction','cursorDistance','marker']};row['expected']['rangeState']['range']={key:e[key] for key in ['start','end','sections']};replay.append(row)
    header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['006f1f70','0085d7f0','006dc680'],'scope':'Original persistent allocator replay of native junction-derived collected/ranged frontage geometry. Six cases, both road sides and missing-endpoint nodes. Same staged native-origin replay and bounded world/storage/terrain/index interfaces as collected-allocation fixture; not live graph/junction generation or one uninterrupted original caller execution.'}
    text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in replay)+'\n  ]\n}\n';args.junctions_out.parent.mkdir(parents=True,exist_ok=True);args.junctions_out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativeJunctionAllocationCases':len(replay),'frontages':sum(len(r['expected']['ids']) for r in replay),'fixture':str(args.junctions_out)}))
