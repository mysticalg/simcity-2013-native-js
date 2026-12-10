"""Compose original node boundaries with original installed junction routing rules."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_node_geometry.py').read_text(encoding='utf-8').split('cases=[]')[0])
u.mem_map(H+0x20000,0x20000)
CONFIG=H+0x20000;CONFIGVT=H+0x20400;PROPERTYBASE=H+0x21000
GETCONFIG=STOP+0x180;GETPROPERTY=STOP+0x190;FINDKIND=STOP+0x1a0
catalog=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/road-node-properties.json').read_text());configuration=catalog['configuration']['properties'];properties={};identities=[]
def interface(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==GETCONFIG:ret(0,CONFIG)
 elif at==GETPROPERTY:
  prop=properties.get(rd(sp+4))
  if prop is not None:w(rd(sp+8),prop);ret(8,1)
  else:ret(8)
 elif at==FINDKIND:
  identity=rd(sp+4);ret(4,identities.index(identity)if identity in identities else -1)
 elif at==0x6c8d00:ret(24)
 else:raise ValueError(hex(at))
for at in[GETCONFIG,GETPROPERTY,FINDKIND,0x6c8d00]:u.hook_add(UC_HOOK_CODE,interface,begin=at,end=at)
def run_classification(row):
 global identities
 source_geometry=run(row['node']);identities=row['identities'];u.mem_write(CONFIG,bytes(0x20000));w(CONFIG,CONFIGVT);w(CONFIGVT+0x28,GETPROPERTY)
 w(REGISTRY+64+0x28,GETCONFIG);w(REGISTRY+64+0x9c,FINDKIND);w(MANAGER+0x148,GRAPH)
 properties.clear();cursor=PROPERTYBASE
 for key,prop in configuration.items():
  at=cursor;cursor+=0x2000;properties[int(key,16)]=at;w(at+0x10,prop['flags']|(prop['type']<<16))
  if not(prop['flags']&0x10):floats(at,[prop['value']]);continue
  w(at,at+0x20);w(at+8,len(prop['value']))
  if prop['type']==32:
   for index,value in enumerate(prop['value']):u.mem_write(at+0x20+index*12,struct.pack('<3I',*value))
  else:floats(at+0x20,prop['value'])
 for kind,cost in enumerate(row['costs']):floats(DEFINITIONS+kind*24+16,[cost])
 for i in range(2):w(STATE+0x94+i*32,-1);w(STATE+0x98+i*32,-1)
 w(STACK,STOP)
 for i,value in enumerate([GRAPH,STATE,STATE+0x84,len(identities)]):w(STACK+4+i*4,value)
 u.reg_write(UC_X86_REG_ECX,MANAGER);u.reg_write(UC_X86_REG_ESP,STACK)
 try:u.emu_start(0x6ca0d0,STOP,count=8000000)
 except Exception as error:raise RuntimeError(f'Original node classification stopped at {u.reg_read(UC_X86_REG_EIP):08x}')from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original node classification did not return')
 signed=lambda at:struct.unpack('<i',u.mem_read(at,4))[0]
 return dict(graphNode=0,paths=[dict(encoded=rd(RECORDS+i*92),angle=rf(STATE+0x84+i*4))for i in range(len(identities))],throughPairs=[[signed(STATE+0x94+i*32),signed(STATE+0x98+i*32)]for i in range(2)],connectionKinds=[rd(RECORDS+i*92+8)for i in range(len(identities))])
cases=[];rng=random.Random(0x6ca0d0)
roads=[(0x0984f4ed,24,2),(0x13e5fc33,24,4),(0x22a85851,24,8),(0xf8900236,24,10),(0xe5ce83a6,48,10),(0x82e62ca6,48,20),(0x6fb8287e,48,30)]
for n in[2,3,4]:
 for k in range(28):
  selected=[roads[k%len(roads)]]*n if k<7 else[rng.choice(roads)for i in range(n)]
  angles=[i*math.pi*2/n+k*.05 for i in range(n)]
  row=dict(node=dict(center=[13,-27,19],arms=[dict(tangent=[f(100*math.cos(angle)),f(100*math.sin(angle)),0],width=3,offset=9,definitionWidth=selected[i][1],reverse=bool((k>>i)&1))for i,angle in enumerate(angles)]),identities=[r[0]for r in selected],costs=[r[2]for r in selected])
  #Every repeated definition uses its one registered kind, including the
  #ordinary all-street city case. Metadata identities remain per authored arm.
  for i,arm in enumerate(row['node']['arms']):arm['kind']=row['identities'].index(row['identities'][i])
  row['expected']=run_classification(row);cases.append(row)
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(dict(format=1,routines=['006ce5e0','006ca0d0','0051d2f0','00431bf0','00431950'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Complete source junction geometry followed by complete source junction classification with actual installed622b9cd7 configuration. Original typed array readers and classification execute unchanged. Registered identity lookup and typed property interfaces supplied; final graphics publication intercepted. Only consumed through-pairs/connection-kind outputs asserted, not signal priority/timer fields.',options=options,cases=cases),indent=2,allow_nan=False)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original junction classification compositions')
