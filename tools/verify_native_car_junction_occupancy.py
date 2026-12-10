"""Execute original junction acquire/release and actual incident counters."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-car-junction-occupancy.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();code_sha=hashlib.sha256(code).hexdigest()
if code_sha!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39':raise ValueError('Unsupported original code capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code)
H=0x30000000;ACTOR=H+0x1000;GRAPH=H+0x2000;SLOTS=H+0x3000;PATHS=H+0x4000;LIB=H+0x5000;NODES=H+0x6000;INCIDENTS=H+0x8000;COUNTS=H+0xa000;MAP=H+0xc000;S=0x10008000;STOP=0x40000000;row={}
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 assert at==0x9072c0;sp=uc.reg_read(UC_X86_REG_ESP);out=r(sp+4);node=r(r(sp+8));address=MAP+node*32 if str(node)in row['nodes']else LIB+0x28;w(out,address);uc.reg_write(UC_X86_REG_EAX,out);uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,r(sp))
u.hook_add(UC_HOOK_CODE,hook,begin=0x9072c0,end=0x9072c0)
def run(address):
 w(S,STOP);w(S+4,ACTOR);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.emu_start(address,STOP,count=10000)
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Original occupancy routine did not finish')
def snapshot():return dict(flags=r(ACTOR+0x40),field1c8=struct.unpack('<h',u.mem_read(ACTOR+0x1c8,2))[0],field1ca=struct.unpack('<h',u.mem_read(ACTOR+0x1ca,2))[0],nodes={key:dict(records=value['records'],controlCounts=[list(struct.unpack('<3I',u.mem_read(COUNTS+int(key)*128+j*16,12)))for j in range(len(value['records']))])for key,value in row['nodes'].items()})
cases=[]
for i in range(192):
 paths=[dict(nodes=[j,(j+1)%4])for j in range(4)];nodes={str(node):dict(records=[dict(encoded=j*2+side)for j,path in enumerate(paths)for side,end in enumerate(path['nodes'])if end==node],controlCounts=[])for node in range(4)}
 for key,node in nodes.items():node['controlCounts']=[[0,(i+int(key)+j)%5,0]for j in range(len(node['records']))]
 if i%7==0:del nodes[str((i//7)%4)]
 actor=dict(flags=0x014000|i%16,rows=[[i%4*2+(i&1),3,0],[((i//4)%4)*2+((i>>1)&1),3,0]]+[[0,3,0]for _ in range(10)])
 releaseSlots=[1 if(i+j)%5==0 else 0 for j in range(4)];row=dict(paths=paths,nodes=nodes,actor=actor,releaseSlots=releaseSlots)
 u.mem_write(H,bytes(0x20000));w(H+0xa4,GRAPH);w(H+0xdc,LIB);w(GRAPH+0x6c,SLOTS);w(GRAPH+0x70,SLOTS+16);w(GRAPH+0x7c,PATHS);w(LIB+0x14,NODES);w(ACTOR+0x40,actor['flags']);u.mem_write(ACTOR+0x1c8,struct.pack('<2h',-1,-1))
 for j,path in enumerate(paths):
  for side,node in enumerate(path['nodes']):w(PATHS+(j*7+side)*4,node)
 for j,entry in enumerate(actor['rows']):u.mem_write(ACTOR+0x9c+j*4,struct.pack('<hBB',*entry))
 for key,node in nodes.items():
  n=int(key);begin=INCIDENTS+n*512;w(MAP+n*32+0x14,n);w(NODES+n*0xd4,begin);w(NODES+n*0xd4+4,begin+len(node['records'])*0x5c)
  for j,entry in enumerate(node['records']):
   w(begin+j*0x5c,entry['encoded']);w(begin+j*0x5c+0x4c,COUNTS+n*128+j*16);u.mem_write(COUNTS+n*128+j*16,struct.pack('<3I',*node['controlCounts'][j]))
 run(0x720e00);acquired=snapshot()
 for j,slot in enumerate(releaseSlots):w(SLOTS+j*4,slot)
 run(0x720e90);released=snapshot();cases.append(dict(input=row,acquired=acquired,released=released))
result=dict(format=1,sourceCodeSha256=code_sha,routines=['00720e00','00720e90','006c77e0','006c7830','006c5520','006c5560'],scope='Complete original path-word acquisition/release and incident counter bodies. Node hash lookup is the sole registry interface; active path slots, incident vectors and counts are actual native memory owners.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete original junction-occupancy pairs')
