"""Execute original780E3C..781042 Sim transform-loading prefix."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_road_rectangle.py').read_text(encoding='utf-8').split('OBJECT,ANCHORS')[0])
from unicorn.x86_const import *
H=0x30000000;OBJECT=H;PROPS=H+0x400;VT=H+0x500;VALUE=H+0x800;ARRAY=H+0x900;S=0x10008000;LOOKUP=0x40000020
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def ret(value,pop):
 sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,value&0xffffffff);u.reg_write(UC_X86_REG_EIP,rd(sp));u.reg_write(UC_X86_REG_ESP,sp+4+pop*4)
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==LOOKUP:
  assert rd(sp+4)==0xfba611;w(rd(sp+8),VALUE if scale is not None else 0);ret(PROPS if scale is not None else 0,2)
 else:assert rd(sp+8)in[0xfba610,0xfba613];ret(0,0)
for at in[LOOKUP,0x4320e0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
runtime=json.loads((Path(__file__).resolve().parents[1]/'assets/traffic/render-inputs.json').read_text())['runtime']['values'];cases=[]
for case in range(48):
 scale=None if case%4==0 else dict(type=9 if case%4==1 else 13,flags=16 if case%4==3 else 32768,value=[1.0499999523162842]if case%4==3 else 1.0499999523162842);u.mem_write(H,bytes(0x2000));w(OBJECT,PROPS);w(PROPS,VT);w(VT+0x28,LOOKUP)
 if scale is not None:
  w(VALUE+16,(scale['type']<<16)|scale['flags'])
  if scale['flags']&0x30:w(VALUE,ARRAY);w(VALUE+8,1);at=ARRAY;value=scale['value'][0]
  else:at=VALUE;value=scale['value']
  if scale['type']==13:u.mem_write(at,struct.pack('<f',value))
  else:w(at,1)
 u.mem_write(0xe033fc,struct.pack('<9f',*runtime['appearanceInitialRotation']));u.mem_write(0xfe78e0,struct.pack('<3f',*runtime['appearanceInitialPosition']));u.reg_write(UC_X86_REG_ESI,OBJECT);u.reg_write(UC_X86_REG_EBX,0);u.reg_write(UC_X86_REG_ESP,S);u.emu_start(0x780e3c,0x781042,count=100000)
 if u.reg_read(UC_X86_REG_EIP)!=0x781042:raise ValueError('Original Sim transform prefix failed')
 expected=dict(flags=struct.unpack('<H',u.mem_read(OBJECT+4,2))[0],revision=struct.unpack('<H',u.mem_read(OBJECT+6,2))[0],position=list(struct.unpack('<3f',u.mem_read(OBJECT+8,12))),scale=struct.unpack('<f',u.mem_read(OBJECT+20,4))[0],rotation=list(struct.unpack('<9f',u.mem_read(OBJECT+24,36))))
 cases.append(dict(properties={'00fba610':None,'00fba611':scale,'00fba613':None},expected=expected))
args.out.write_text(json.dumps(dict(format=1,routine='00780e00',span=['00780e3c','00781042'],sourceCodeSha256=code_sha,sourceExecutableSha256=source_sha,scope='48 exact original transform prefixes for the three source-proven Sim appearances with absent position/Euler overrides. Native defaults, captured appearance position/matrix, typed Float scale/array access and revision execute unchanged. Property-container retrieval and genuine absent Vector3 lookup are explicit owners; unrelated model/part loading is outside this prefix.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'original Sim transform prefixes')
