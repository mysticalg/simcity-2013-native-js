"""Execute complete original global-entry scene appearance selector006807C0."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;SCENE=H;ROWS=H+0x1000;OWNER=H+0x2000;VT=H+0x2100;PROPS=H+0x3000;STACK=0x10008000;STOP=0x40000000;GET=STOP+0x80;HAS=STOP+0xa0
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==GET:
  key,out=rd(sp+4),rd(sp+8);pointer=fields.get(key,0);w(out,pointer);ret(OWNER if pointer else 0,2)
 elif at==HAS:ret(int(rd(sp+4)in fields),1)
 elif at==0x7815c0:
  key=list(struct.unpack('<3I',u.mem_read(rd(sp+4),12)));lookups.append(key);ret(appearance,1)
for at in[GET,HAS,0x7815c0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(visual,result):
 global fields,lookups,appearance
 fields={};lookups=[];appearance=result;u.mem_write(H,bytes(0x10000));w(SCENE+0x154,ROWS);w(SCENE+0x158,ROWS+12);w(ROWS,OWNER);w(OWNER,VT);w(VT+0x28,GET);w(VT+0x1c,HAS)
 parts=[int(part,16)for part in visual['resource'].split(':')];u.mem_write(OWNER+8,struct.pack('<3I',parts[2],parts[0],parts[1]))
 for key,row in visual['properties'].items():
  if row is None:continue
  at=PROPS+len(fields)*256;fields[int(key,16)]=at;kind=row['type'];flags=row['flags'];w(at+0x10,flags|(kind<<16));value=row['value'];target=at
  if flags&0x30:
   w(at,at+0x40);w(at+8,len(value));target=at+0x40;value=value[0]if value else 0
  #Only these two typed properties are read. Other properties are tested for
  #presence only and retain their exact source type/storage words above.
  if key=='0f1cd1f5'and kind==1:u.mem_write(target,bytes([int(value)]))
  elif key=='0d8c29c3'and kind==32:u.mem_write(target,struct.pack('<3I',*value))
 w(STACK,STOP);w(STACK+4,0);u.reg_write(UC_X86_REG_ECX,SCENE);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(0x6807c0,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original scene entry selector failed to return')
 return dict(appearance=struct.unpack('<i',u.mem_read(ROWS+4,4))[0],enabledByte=u.mem_read(ROWS+8,1)[0]),lookups
catalog=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/core-transport-entries.json').read_text());cases=[]
for name,row in catalog['entries'].items():
 if row['visual']is None:continue
 visual=row['visual'];result=len(cases)%37-1;expected,lookups=run(visual,result);cases.append(dict(name=name,visual=visual,lookupResult=result,expected=expected,lookups=lookups))
rng=random.Random(0x6807c0)
for i in range(96):
 fields={identity:None for identity in catalog['sceneFields']}
 mode=i%6
 if i%4:fields['0f1cd1f5']=dict(type=1 if i%4!=3 else 10,flags=16 if i%4==2 else 0,value=[i%7]if i%4==2 else i%7)
 if mode in[1,2]:fields['0d8c29c3']=dict(type=32,flags=16 if mode==2 else 0,value=[[rng.getrandbits(32),1,2]]if mode==2 else[rng.getrandbits(32),3,4])
 elif mode==3:fields['0d8c29c3']=dict(type=10,flags=0,value=42)
 if mode in[3,4,5]:fields[catalog['sceneFields'][2+(i%3)]]=dict(type=32,flags=16,value=[])
 visual=dict(resource='00b1b104:40e1c600:12345678',properties=fields);result=rng.randrange(-1,128);expected,lookups=run(visual,result);cases.append(dict(visual=visual,lookupResult=result,expected=expected,lookups=lookups))
args.out.write_text(json.dumps(dict(format=1,routines=['006807c0','00432130','00428c20','0040b990'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Whole original scene entry selector, typed Key/Bool getters and storage reads. Property-container lookup/presence and original appearance-registry lookup are explicit external interfaces;330 actual present visual owners plus96 typed/presence cases. The12 absent visual owners are not fabricated.',cases=cases),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original scene entry selections')
