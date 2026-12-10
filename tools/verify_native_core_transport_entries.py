"""Execute original generic core entry constructor and consumed typed loader."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;ENTRY=H;PRIMARY=H+0x1000;VISUAL=H+0x1100;PVT=H+0x1200;REG=H+0x1300;RVT=H+0x1400;TABLE=H+0x1800;PROPS=H+0x2000;STACK=0x10008000;STOP=0x40000000;GET=0x40000080;FALLBACK=0x400000a0
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(uc,value,pop):
 sp=uc.reg_read(UC_X86_REG_ESP);uc.reg_write(UC_X86_REG_EAX,value&0xffffffff);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def encode(at,row):
 flags=row['flags'];kind=row['type'];w(at+0x10,flags|(kind<<16));value=row['value']
 if flags&0x30:
  w(at,at+0x40);w(at+8,len(value));target=at+0x40;value=value[0]
 else:target=at
 if kind==13:u.mem_write(target,struct.pack('<f',value))
 elif kind==1:u.mem_write(target,bytes([int(value)]))
 elif kind==32:u.mem_write(target,struct.pack('<3I',*value))
 else:w(target,int(value))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==0x5de680:
  out=uc.reg_read(UC_X86_REG_ECX);w(out+0x80,TABLE);w(out+0x84,TABLE+16);w(out+0x88,TABLE+16);ret(uc,out,0)
 elif at==0x607900:ret(uc,1,0)
 elif at==0xa9668e:
  target,value,count=rd(sp+4),rd(sp+8),rd(sp+12)
  if target!=TABLE or value!=255 or count!=16:raise ValueError('Unexpected resource index initialization')
  u.mem_write(target,bytes([value])*count);ret(uc,target,0)
 elif at==FALLBACK:ret(uc,VISUAL if source['visual']is not None else 0,0)
 elif at==GET:
  owner=uc.reg_read(UC_X86_REG_ECX);identity=rd(sp+4);output=rd(sp+8);pointer=fields.get((owner,identity));w(output,pointer or 0);ret(uc,owner if pointer else 0,2)
for at in[GET,FALLBACK,0x5de680,0x607900,0xa9668e]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def call(fn,args):
 for i,value in enumerate([STOP,*args]):w(STACK+i*4,value)
 u.reg_write(UC_X86_REG_ECX,ENTRY);u.reg_write(UC_X86_REG_ESP,STACK)
 try:u.emu_start(fn,STOP,count=100000)
 except Exception as error:raise RuntimeError((hex(fn),hex(u.reg_read(UC_X86_REG_EIP)),source['identity'],hex(rd(ENTRY+0x8c)),hex(rd(ENTRY+0x94))))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original generic entry helper failed to return')
def run(row):
 global fields,source
 source=row;fields={};u.mem_write(H,bytes(0x10000));w(PRIMARY,PVT);w(PRIMARY+8,row['identity']);w(VISUAL,PVT);w(PVT+0x28,GET);w(REG,RVT);w(RVT+0x24,FALLBACK)
 for owner,container in[(PRIMARY,row['simulation']),(VISUAL,row['visual'])]:
  if container is None:continue
  for key,value in container['properties'].items():
   if value is None:continue
   at=PROPS+len(fields)*256;encode(at,value);fields[(owner,int(key,16))]=at
 call(0x624280,[]);w(ENTRY,PRIMARY);w(ENTRY+4,VISUAL if row['visual']is not None else 0);call(0x6239d0,[REG]);return dict(identity=rd(ENTRY+8),maxSpeed=struct.unpack('<f',u.mem_read(ENTRY+0xa4,4))[0],speedVariance=struct.unpack('<f',u.mem_read(ENTRY+0xa8,4))[0],handler=rd(ENTRY+0xac),transferInventoryByte=int(u.mem_read(ENTRY+0xb0,1)[0]))
catalog=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/core-transport-entries.json').read_text());cases=[]
for key,row in catalog['entries'].items():
 row={name:row[name]for name in['identity','simulation','visual']};cases.append(dict(source=row,expected=run(row)))
rng=random.Random(0x6239d0)
for i in range(96):
 def prop(kind,value,flags=0):return dict(type=kind,flags=flags,value=[value]if flags&0x30 else value)
 fields0={field:None for field in['0a2f86e4','0a2f86e5','0a31a734','0addb13f']};logical=dict(fields0);visual=dict(fields0)
 for name,kind in [('0a2f86e4',13),('0a2f86e5',13),('0a31a734',32),('0addb13f',1)]:
  for container in[logical,visual]:
   mode=rng.randrange(4)
   if mode==0:continue
   if mode==1:container[name]=prop(10,7);continue
   value=rng.uniform(-10,10)if kind==13 else([rng.getrandbits(32),0,0]if kind==32 else rng.randrange(4));container[name]=prop(kind,value,16 if mode==3 else 0)
 row=dict(identity=i,simulation=dict(properties=logical),visual=None if i%4==0 else dict(properties=visual));cases.append(dict(source=row,expected=run(row)))
args.out.write_text(json.dumps(dict(format=1,routines=['00624280','006239d0','0040c4e0','00432180','0040b990'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Whole core entry constructor/loader over342 installed entries+96 explicit typed cases. Owned resource-bin constructor/initializer/index memset and property-container interfaces supplied; speed/default-handler/delivery typed getters, arithmetic and value accessors execute original bodies. Optional scene-effect key is explicitly absent in these consumed-field cases.',cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original generic core entry definitions')
