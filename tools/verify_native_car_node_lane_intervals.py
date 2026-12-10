"""Run complete original node geometry and public car lane projection together."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_node_geometry.py').read_text(encoding='utf-8').split('cases=[]')[0])
HANDLER=H+0x10000;LANEPROFILE=H+0x10400;BOUNDS=H+0x10800;LANESTYLES=H+0x10c00;HANDLERVT=H+0x11000;NODEMAP=H+0x12000;PROPERTIES=H+0x1c000;PROPERTYVT=H+0x1d000;VALUE=H+0x1e000
CONTEXT=STOP+0x180;PROPERTYGET=STOP+0x190
one_sided=False;node_queries=[]
def lane_interface(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);this=uc.reg_read(UC_X86_REG_ECX)
 if at==0x83d720:ret(4)
 elif at==0x721460:ret(12)
 elif at==CONTEXT:ret(4)
 elif at==PROPERTYGET:
  if rd(sp+4)==0xf9b2e0f:w(rd(sp+8),VALUE);ret(8,1)
  else:ret(8)
 elif at==0x9072c0:
  assert this==MANAGER+0x24
  output,key=rd(sp+4),rd(rd(sp+8));node_queries.append(key);w(output,NODEMAP if key==0 else MANAGER+0x28);ret(8,output)
 else:raise ValueError(hex(at))
for at in[0x83d720,0x721460,CONTEXT,PROPERTYGET,0x9072c0]:u.hook_add(UC_HOOK_CODE,lane_interface,begin=at,end=at)
def run_lanes(row):
 global count
 geometry=run(row['node']);u.mem_write(H+0x10000,bytes(0x10000));count=1;node_queries.clear()
 w(MANAGER+0x14,STATE);w(MANAGER+0x148,GRAPH);w(NODEMAP+0x14,0)
 w(HANDLER,HANDLERVT);w(HANDLERVT+0xbc,CONTEXT);w(HANDLER+0x48,REGISTRY);w(HANDLER+0xa4,GRAPH);w(HANDLER+0xdc,MANAGER);w(HANDLER+0x110,LANEPROFILE);w(HANDLER+0x21c,BOUNDS);w(HANDLER+0xa8,LANESTYLES)
 w(PROPERTIES,PROPERTYVT);w(PROPERTYVT+0x28,PROPERTYGET);w(DEFINITIONS+4,PROPERTIES);w(VALUE,int(row['oneSided']));u.mem_write(VALUE+0x12,struct.pack('<H',1))
 nodes=[rd(PATHS),rd(PATHS+4)];w(LANEPROFILE,nodes[0]);w(LANEPROFILE+4,nodes[1]);w(LANEPROFILE+20,0);w(LANESTYLES+4,row['style']['laneCount']);floats(LANESTYLES+8,[row['style']['width']]);floats(LANESTYLES+16,[row['style']['offset']])
 floats(0xe00fd0,[canonical['quarterTurn'],canonical['halfTurn']]);w(STACK,STOP);w(STACK+4,0);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_ESP,STACK)
 try:u.emu_start(0x723640,STOP,count=8000000)
 except Exception as error:raise RuntimeError(f'Original node lane projection stopped at {u.reg_read(UC_X86_REG_EIP):08x}')from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original node lane projection did not return')
 return dict(minimum=[rf(BOUNDS+i*4)for i in range(4)],maximum=[rf(BOUNDS+16+i*4)for i in range(4)],oppositeMinimum=[rf(BOUNDS+32+i*4)for i in range(4)],oppositeMaximum=[rf(BOUNDS+48+i*4)for i in range(4)])
cases=[]
for n in[2,3,4]:
 for k in range(8):
  angles=[i*math.pi*2/n+k*.17 for i in range(n)]
  node=dict(center=[13,-27,19],arms=[dict(tangent=[f(100*math.cos(a)),f(100*math.sin(a)),f((k%3-1)*5)],width=3+i,offset=9+i,definitionWidth=24+i*4,reverse=bool(k&1))for i,a in enumerate(angles)])
  row=dict(node=node,oneSided=bool(k&2),style=dict(laneCount=1+k%4,width=f(3.2),offset=f(.5)))
  row['expected']=run_lanes(row);cases.append(row)
args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(dict(format=1,routines=['006ce5e0','00723640','006c79b0','006c93f0','006c64c0','006c7880','006c6b60','006c55b0','006264b0','00624d40'],sourceExecutableSha256=source_sha,sourceCodeSha256=code_sha,scope='Complete original junction geometry and complete original public lane update, including native presence/boundary/angle getters and original cubic projection. Explicit preallocated storage, registered widths, Bool property getter, empty contexts, shared-map lookup and host math; path/side pre-effects supplied. No fake full-lane node bounds or substituted projection.',options=options,cases=cases),indent=2,allow_nan=False)+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original node geometry plus lane interval compositions')
