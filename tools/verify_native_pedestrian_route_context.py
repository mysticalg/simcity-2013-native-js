"""Execute original point-context constructor/configuration/table resizes."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
u.mem_map(0,4096)
H=0x30000000;CTX=H;GRAPH=H+0x1000;WEIGHTS=H+0x1500;MASK=H+0x1600;CONFIG=H+0x1800;VT=H+0x1900;PROPS=H+0x2000;NODEDATA=H+0x8000;PATHDATA=H+0xd000;S=0x10008000;STOP=0x40000000;GET=STOP+0x80
def w(at,value):u.mem_write(at,struct.pack('<I',value&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==GET:
  pointer=fields.get(rd(sp+4),0);w(rd(sp+8),pointer);ret(CONFIG if pointer else 0,2)
 elif at==0x77fcc0:
  vector=uc.reg_read(UC_X86_REG_ECX);position,count,template=rd(sp+4),rd(sp+8),rd(sp+12);old=(rd(vector+4)-rd(vector))//16
  if vector!=CTX+0x10 or position!=rd(vector+4):raise ValueError('Unexpected native point-cost append owner')
  payload=bytes(u.mem_read(rd(vector),old*16))if old else b'';payload+=bytes(u.mem_read(template,16))*count;u.mem_write(NODEDATA,payload);w(vector,NODEDATA);w(vector+4,NODEDATA+len(payload));w(vector+8,NODEDATA+0x4000);ret(0,3)
 elif at==0x711e50:
  vector=uc.reg_read(UC_X86_REG_ECX);position,count,template=rd(sp+4),rd(sp+8),rd(sp+12);old=(rd(vector+4)-rd(vector))//20
  if vector!=CTX+0x20 or position!=rd(vector+4):raise ValueError('Unexpected native path-target append owner')
  value=bytes(u.mem_read(template,20));pathTemplates.append(list(struct.unpack('<5I',value)));payload=bytes(u.mem_read(rd(vector),old*20))if old else b'';payload+=value*count;u.mem_write(PATHDATA,payload);w(vector,PATHDATA);w(vector+4,PATHDATA+len(payload));w(vector+8,PATHDATA+0x2000);ret(0,3)
for at in[GET,0x77fcc0,0x711e50]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def call(fn,args):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,CTX);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(fn,STOP,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native point-context helper failed to return')
def result():
 count=(rd(CTX+0x14)-rd(CTX+0x10))//16;rows=[struct.unpack('<fiff',u.mem_read(rd(CTX+0x10)+i*16,16))for i in range(count)]
 return dict(configuration=dict(word6c=rd(CTX+0x6c),float70=struct.unpack('<f',u.mem_read(CTX+0x70,4))[0],float74=struct.unpack('<f',u.mem_read(CTX+0x74,4))[0],float78=struct.unpack('<f',u.mem_read(CTX+0x78,4))[0]),totalCount=rd(CTX+0x30),field34=rd(CTX+0x34),randomWord68=rd(CTX+0x68),allowedKinds=list(struct.unpack('<8I',u.mem_read(CTX+0x38,32))),nodeCount=count,nodeRecords=[list(row)for row in rows],pathCount=(rd(CTX+0x24)-rd(CTX+0x20))//20,targetRadius84=struct.unpack('<f',u.mem_read(CTX+0x84,4))[0],controlByte7c=u.mem_read(CTX+0x7c,1)[0],scale80=struct.unpack('<f',u.mem_read(CTX+0x80,4))[0],sourceRevisionBase=rd(CTX+0x94),sourceRevision=rd(CTX+0x98),sourceLimits=list(struct.unpack('<2f',u.mem_read(CTX+0x9c,8))),sourceCount=rd(CTX+0xa4))
rng=random.Random(0xc2d240);cases=[]
for i in range(96):
 fields={};properties={};pathTemplates=[];u.mem_write(H,bytes(0x20000));call(0x70ef90,[]);constructor=result();mask=[rng.getrandbits(32)for _ in range(8)];u.mem_write(MASK,struct.pack('<8I',*mask));w(WEIGHTS,H+0x1700);w(WEIGHTS+4,H+0x1740);w(CONFIG,VT);w(VT+0x28,GET)
 for identity,kind in[(0xa45647e,9),(0xa45647f,13),(0xa456480,13),(0xa456481,13)]:
  mode=rng.randrange(4)
  if mode==0:properties[f'{identity:08x}']=None;continue
  actual=kind if mode!=1 else 10;flags=16 if mode==3 else 0;value=rng.randrange(-20,40)if actual!=13 else rng.uniform(.1,30);at=PROPS+len(fields)*128;fields[identity]=at;w(at+0x10,flags|(actual<<16));target=at
  if flags:w(at,at+0x40);w(at+8,1);target=at+0x40
  if actual==13:u.mem_write(target,struct.pack('<f',value));value=struct.unpack('<f',u.mem_read(target,4))[0]
  else:w(target,value)
  properties[f'{identity:08x}']=dict(type=actual,flags=flags,value=[value]if flags else value)
 call(0xc2d240,[GRAPH,WEIGHTS,0 if i%5==0 else CONFIG,MASK]);configured=result();nodes=i%9;paths=i%7;w(GRAPH+0x10,H+0x1a00);w(GRAPH+0x14,H+0x1a00+nodes*4);w(GRAPH+0x6c,H+0x1b00);w(GRAPH+0x70,H+0x1b00+paths*4);call(0x89d910,[GRAPH]);resized=result()
 if any(template[:4]!=[0,0,0,0]for template in pathTemplates):raise ValueError('Fresh original path target vector differs: '+str(pathTemplates))
 #All1024 configured records were actually constructed/read; fixture stores
 #their one proven uniform tuple plus count rather than duplicating8MB JSON.
 for state in[constructor,configured,resized]:
  rows=state.pop('nodeRecords');state['nodeRecord']=rows[0]if rows else None
  if rows and any(row!=rows[0]for row in rows):raise ValueError('Unexpected nonuniform fresh point costs')
 cases.append(dict(properties=None if i%5==0 else properties,allowedKinds=mask,nodes=nodes,paths=paths,constructor=constructor,configured=configured,resized=resized))
args.out.write_text(json.dumps(dict(format=1,routines=['0070ef90','00c2cfc0','00c2d240','0089d910','00c2d360','00c2d3c0','0089fd20','00ac4930'],sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='96 complete fresh walker point-context constructors, typed configurations and graph-sized point/path resizes. Standard vector append/allocation and property-container lookup are explicit interfaces; native code prepares actual record templates, performs all typed value access, sizes/masks/defaults and graph resize virtual dispatch. All1024 configured point records are checked before compacting the fixture.',cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original point-context initializers')
