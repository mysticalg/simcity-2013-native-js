"""Execute original authored-path loader over installed and bounded synthetic inputs."""
import argparse,copy,hashlib,itertools,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--source',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/unit-paths.json');p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unit-path-loader.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text(encoding='utf-8'))['dump']).read_bytes();rdata=a.rdata.read_bytes();source=json.loads(a.source.read_text(encoding='utf-8'))
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rdata_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(rdata).hexdigest()!=rdata_sha:raise ValueError('Unsupported original executable capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x100000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,rdata)
H=0x30000000;REG=H;RVT=H+0x400;BUILDER=H+0x800;BVT=H+0xc00;PVT=H+0x1000;GRAPH=H+0x1400;PATHS=H+0x2000;POINTS=H+0x3000;OUTPUT=H+0x4000
STOP=0x40000000;GETPROP=STOP+0x10;GETTYPE=STOP+0x20;GETGRAPH=STOP+0x30;CREATE=STOP+0x40;TANGENT=STOP+0x50;FINALIZE=STOP+0x60;S=0x10008000
calls=[];nodes={};property_ptrs={};names={};row={};next_path=0
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 global next_path
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);args=lambda n:[rd(sp+4+i*4)for i in range(n)];value=0;pop=0
 if at==GETPROP:
  identity,out=args(2);current=names[uc.reg_read(UC_X86_REG_ECX)];calls.append(['property',current,identity]);seen=set();pop=2
  while current is not None:
   assert current not in seen;seen.add(current)
   if identity in property_ptrs[current]:w(out,property_ptrs[current][identity]);value=nodes[current];break
   current=row['containers'][current]['parent']
 elif at==GETTYPE:
  key=args(1)[0];calls.append(['connection',key]);value=row['registry'].get(str(key),-1);pop=1
 elif at==GETGRAPH:calls.append(['graph']);value=GRAPH
 elif at==0x4d8870:
  vector=uc.reg_read(UC_X86_REG_ECX);point=args(1)[0];pop=1
  if not rd(vector):w(vector,POINTS);w(vector+4,POINTS);w(vector+8,POINTS+4096)
  end=rd(vector+4);uc.mem_write(end,bytes(uc.mem_read(point,12)));w(vector+4,end+12)
 elif at==0x4ad3d0:
  vector=uc.reg_read(UC_X86_REG_ECX);count=args(1)[0];assert count<256;w(vector,OUTPUT);w(vector+4,OUTPUT+count*4);w(vector+8,OUTPUT+4096);pop=1
 elif at==CREATE:
  typ,count,positions,creation,side,out=args(6);points=[list(struct.unpack('<3f',uc.mem_read(positions+i*12,12)))for i in range(count)];calls.append(['create',typ,points,creation,side]);pop=6
  for i in range(count-1):
   identity=next_path;next_path+=1;w(out+4*i,identity);w(PATHS+identity*28+8,identity*2);w(PATHS+identity*28+12,identity*2+1)
 elif at==TANGENT:
  identity,point=args(2);calls.append(['tangent',identity,list(struct.unpack('<3f',uc.mem_read(point,12)))]);pop=2
 elif at==FINALIZE:calls.append(['finalize',args(1)[0]]);pop=1
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+4*pop);uc.reg_write(UC_X86_REG_EIP,ret)
for at in [GETPROP,GETTYPE,GETGRAPH,CREATE,TANGENT,FINALIZE,0x4d8870,0x4ad3d0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def execute(input_row):
 global row,calls,nodes,names,property_ptrs,next_path
 row=input_row;calls=[];nodes={name:H+0x5000+i*0x100 for i,name in enumerate(row['containers'])};names={at:name for name,at in nodes.items()};property_ptrs={name:{}for name in nodes};next_path=0;u.mem_write(H,bytes(0x100000));w(REG,RVT);w(RVT+0x9c,GETTYPE);w(BUILDER,BVT);w(BUILDER+4,row['filter']);w(GRAPH+0x20,PATHS);w(PVT+0x28,GETPROP)
 for offset,fn in [(0,GETGRAPH),(4,CREATE),(8,TANGENT),(12,FINALIZE)]:w(BVT+offset,fn)
 next_property=H+0x10000
 for name,node in row['containers'].items():
  w(nodes[name],PVT)
  for key,prop in node['properties'].items():
   at=next_property;next_property+=0x2000;property_ptrs[name][int(key,16)]=at;w(at+0x10,prop['flags']|(prop['type']<<16));w(at,at+0x20);values=prop['value'];w(at+8,len(values))
   if prop['type']==32:
    for i,key_value in enumerate(values):uc_data=struct.pack('<3I',*key_value);u.mem_write(at+0x20+12*i,uc_data)
   elif prop['type']==49:
    for i,point in enumerate(values):u.mem_write(at+0x20+12*i,struct.pack('<3f',*point))
   else:
    for i,n in enumerate(values):w(at+0x20+4*i,n)
 for i,value in enumerate([STOP,nodes[row['root']]if row['root']is not None else 0,REG,BUILDER]):w(S+4*i,value)
 u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(0x82ac50,STOP,count=200000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original path loader did not finish')
 return dict(result=u.reg_read(UC_X86_REG_EAX),calls=calls)
def closure(root):
 out={};current=root
 while current is not None:out[current]=source['containers'][current];current=out[current]['parent']
 return out
registry={};installed=[]
for asset,entry in source['assets'].items():
 refs=entry['visualProperties']['0cc8fe7a']
 if refs:
  for key in refs['value']:
   if str(key[0])not in registry:registry[str(key[0])]=len(registry)
for asset,entry in source['assets'].items():
 item=dict(asset=asset,root=entry['visualResource'],containers=closure(entry['visualResource']),registry=registry,filter=0);installed.append(dict(input=item,expected=execute(item)))
prop=lambda typ,values:dict(type=typ,flags=16,value=values)
base={'0caa6841':prop(9,[0,2]),'0caa680d':prop(49,[[0,0,0],[1,2,3],[4,5,6]]),'0cb00ed8':prop(49,[[1,0,0],[0,1,0],[0,0,1]]),'0caa6832':prop(9,[2,0,1]),'0cc8fe7a':prop(32,[[11,0,0]])}
synthetic=[]
for kind,filter_value in itertools.product(['valid','absent','wrongType','scalar','flag20','odd','badStart','badEnd','noPositions','noTangents','mismatched','absentTypes','missingRegistry','filterKeys','sideKeys','mismatchedOptional','differentOwner'],[0,0xf44f784a,99]):
 fields=copy.deepcopy(base);containers={'child':dict(parent='parent',properties=fields),'parent':dict(parent=None,properties={})};reg={'11':2}
 if kind=='absent':fields.pop('0caa6841')
 if kind=='wrongType':fields['0caa6841']['type']=13
 if kind in ['scalar','flag20']:fields['0caa6841']['flags']=0 if kind=='scalar'else 32
 if kind=='odd':fields['0caa6841']['value']=[0]
 if kind=='badStart':fields['0caa6841']['value']=[-1,2]
 if kind=='badEnd':fields['0caa6841']['value']=[0,3]
 if kind=='noPositions':fields.pop('0caa680d')
 if kind=='noTangents':fields.pop('0cb00ed8')
 if kind=='mismatched':fields['0cb00ed8']['value'].pop()
 if kind=='absentTypes':fields.pop('0cc8fe7a');reg={}
 if kind=='missingRegistry':reg={}
 if kind in ['filterKeys','sideKeys','mismatchedOptional','differentOwner']:
  fields['0d9a4e54']=prop(32,[[99,0,0]]);fields['0d9aa2bb']=prop(32,[[88,0,0]])
 if kind=='mismatchedOptional':fields['0d9aa2bb']['value'].append([77,0,0])
 if kind=='differentOwner':containers['parent']['properties']={key:fields.pop(key)for key in ['0cc8fe7a','0d9a4e54']}
 item=dict(root='child',containers=containers,registry=reg,filter=filter_value,label=kind);synthetic.append(dict(input=item,expected=execute(item)))
result=dict(format=1,routines=['0082ac50','008230c0','00431fa0','00431870','00431a30','00431bf0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=rdata_sha,sourceAssetsSha256=hashlib.sha256(a.source.read_bytes()).hexdigest(),scope='Complete authored-path loader, typed array readers, owning-container parallel read and creation filter. Explicit connection registration and graph create/tangent/finalize consumers; vectors preallocated. Installed rows use all 126 bundled visual declarations and preserved per-resource parents; registry order is an explicit fixture input, not a claimed native global order. Does not create city journeys or establish complete graph-builder/world transforms.',installedCases=installed,syntheticCases=synthetic)
case_keys=['installedCases','syntheticCases'];text=json.dumps({**result,**{key:[]for key in case_keys}},indent=2)
for key in case_keys:text=text.replace('"'+key+'": []','"'+key+'": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in result[key])+'\n  ]')
a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Compared',len(installed),'installed and',len(synthetic),'synthetic loader executions')
