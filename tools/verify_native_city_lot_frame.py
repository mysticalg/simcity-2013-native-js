"""Execute original housing P getter/flattening and world-frame composition."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;PROPS=H;VT=H+0x400;PROPERTY=H+0x800;DATA=H+0xc00;OUT=H+0x1000;WORLD=H+0x1400;GET=0x40000080;STOP=0x40000000;STACK=0x10008000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
def put(at,value):u.mem_write(at,struct.pack('<HH13f',value['flags'],value['revision'],*value['position'],value['scale'],*value['axes']))
def frame(at):
 flags,revision,*words=struct.unpack('<HH13f',u.mem_read(at,56));return dict(flags=flags,revision=revision,position=words[:3],scale=words[3],axes=words[4:])
def property_get(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);assert rd(sp+4)==0xdb7fb17;w(rd(sp+8),PROPERTY if property_present else 0);uc.reg_write(UC_X86_REG_EAX,1 if property_present else 0);uc.reg_write(UC_X86_REG_EIP,rd(sp));uc.reg_write(UC_X86_REG_ESP,sp+12)
u.hook_add(UC_HOOK_CODE,property_get,begin=GET,end=GET)
def call(fn,this,arguments):
 w(STACK,STOP)
 for i,value in enumerate(arguments):w(STACK+4+i*4,value)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,STACK);u.emu_start(fn,STOP,count=50000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original housing frame helper did not return')
def run(row):
 global property_present
 property_present=bool(row['asset']['placement'])
 u.mem_write(H,bytes(0x20000));w(PROPS,VT);w(VT+0x28,GET);w(PROPERTY,DATA);w(PROPERTY+8,1);w(PROPERTY+0x10,0x38<<16|0x10)
 if property_present:
  p=row['asset']['placement'][0];put(DATA,dict(flags=p['flags'],revision=197,position=p['matrix'][9:],scale=3,axes=p['matrix'][:9]))
 #The complete present Transform overwrites all constructor frame values.
 #Vary those explicit inputs so no inferred protected fallback enters output.
 defaults=row.get('defaults',dict(origin=[23,-17,9],axes=[2,1,3,4,8,2,4,6,9]));u.mem_write(0xfeca58,struct.pack('<3f',*defaults['origin']));u.mem_write(0xe07a44,struct.pack('<9f',*defaults['axes']))
 call(0x7e4de0,0,[OUT,PROPS]);placement=frame(OUT)
 angle=f(row['lot']['angle']);c=f(math.cos(angle));s=f(math.sin(angle));put(WORLD,dict(flags=6,revision=0,position=[row['lot']['x'],row['lot']['y'],row['height']],scale=1,axes=[c,s,0,f(-s),c,0,0,0,1]));call(0x504030,WORLD,[OUT])
 return dict(placement=placement,world=frame(WORLD))
catalog=json.loads((Path(__file__).resolve().parents[1]/'assets/catalog.json').read_text());selected=json.loads((Path(__file__).resolve().parents[1]/'assets/rules/residential-create.json').read_text())['assets'];cases=[]
for asset in catalog:
 if asset['id']not in selected:continue
 for angle in[0,math.pi/2,-.43]:
  row=dict(asset={key:asset[key]for key in['id','placement']},lot=dict(x=f(113.5),y=f(-234.25),angle=f(angle)),height=f(37.75));row['expected']=run(row);cases.append(row)
rng=random.Random(0x7e4de0)
for i in range(48):
 matrix=[f(rng.uniform(-2,2))for axis in range(9)]+[f(rng.uniform(-30,30))for axis in range(3)];row=dict(asset=dict(id='explicit-source-input',placement=[dict(flags=14,matrix=matrix)]),lot=dict(x=f(rng.uniform(-1000,1000)),y=f(rng.uniform(-1000,1000)),angle=f(rng.uniform(-5,5))),height=f(rng.uniform(-10,100)));row['expected']=run(row);cases.append(row)
absent=[]
for i in range(24):
 defaults=dict(origin=[0,0,0],axes=[1,0,0,0,1,0,0,0,1])if i==0 else dict(origin=[f(rng.uniform(-30,30))for k in range(3)],axes=[f(rng.uniform(-2,2))for k in range(9)])
 row=dict(asset=dict(id='actual-absent-property',placement=[]),defaults=defaults,lot=dict(x=10,y=20,angle=0),height=3);row['expected']=run(row);absent.append(row)
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(dict(format=1,routines=['007e4de0','004324b0','00428d70','004bb9d0','00504030','0040d0c0'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Complete original present-type56 placement read, flattening and world composition over all18 installed residential P declarations plus explicit synthetic full transforms; absent-property constructor path with captured and explicit original globals. Only typed property retrieval interface supplied; source value accessor/copy/arithmetic run unmodified. City lot pose and terrain are actual external owner inputs, not claimed original placement-tool recovery.',cases=cases,absentCases=absent),indent=2)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original housing placement/world frame compositions and',len(absent),'absent-property constructors')
