"""Original geometry-builder references with explicit allocation/callback stubs.

The complete private capture is used offline only. No process access. Callback
releases are recorded but not interpreted as deletion: quads retain vertices.
This does not implement the original pool lifecycle or CPU-specific RSQRT error.
"""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_ESP,UC_X86_REG_EAX,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-geometry.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x200000),(0x30000000,0x2000)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
SOURCE,CURVES,BOUNDS,CALLBACK,CBTABLE,STOP=0x20000000,0x20001000,0x20010000,0x20011000,0x20012000,0x30001000
vertices=[];quads=[];heap=0x20030000;released=0
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def fbits(n):return struct.unpack('<I',struct.pack('<f',n))[0]
def vector(at,v):u.mem_write(at,struct.pack('<'+'f'*len(v),*v))
def read_vector(at):return list(struct.unpack('<fff',u.mem_read(at,12)))
def ret(n,argc=0):
    sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,n);u.reg_write(UC_X86_REG_EIP,r32(sp));u.reg_write(UC_X86_REG_ESP,sp+4+argc)
def hook(uc,at,size,data):
    global heap,released
    sp=uc.reg_read(UC_X86_REG_ESP)
    if at==0x402290:
        length=r32(sp+4);target=heap+16;heap=target+((length+15)//16)*16
        if heap>=0x201f0000:raise ValueError('Bounded geometry QA heap exhausted')
        w32(target-4,1);ret(target)
    elif at==0x401270:ret(0)
    elif at==0x30000100:
        dest,source,count=[r32(sp+4+i*4) for i in range(3)];u.mem_write(dest,bytes(u.mem_read(source,count)));ret(dest)
    elif at==0x30000010:
        quads.append([r32(sp+4+i*4) for i in range(4)]);ret(len(quads)-1,16)
    elif at==0x30000020:
        vertices.append(read_vector(r32(sp+4)));ret(len(vertices)-1,4)
    elif at==0x30000030:
        vertices[r32(sp+4)]=read_vector(r32(sp+8));ret(0,8)
    elif at==0x30000040:released+=1;ret(0,4)
u.hook_add(UC_HOOK_CODE,hook);w32(0xcee3a0,0x30000100)
for i,method in enumerate([0x30000010,0x7bed00,0x30000020,0x30000030,0x30000040]):w32(CBTABLE+4*i,method)
w32(CALLBACK,CBTABLE)
def native_geometry(curves,options):
    global heap,released
    vertices.clear();quads.clear();heap=0x20030000;released=0
    for n,controls in enumerate(curves):vector(CURVES+n*48,[controls[i][axis] for axis in range(3) for i in range(4)])
    w32(SOURCE,CURVES);w32(SOURCE+4,CURVES+48*len(curves));w32(SOURCE+8,CURVES+48*len(curves));vector(BOUNDS,options['bounds'])
    sp=0x1000f000;w32(sp,STOP)
    for i,value in enumerate([SOURCE,len(curves),fbits(options['width']),BOUNDS,CALLBACK,fbits(options['maxSpan'])]):w32(sp+4+i*4,value)
    u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(0x85f9e0,STOP,count=10000000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError('Native geometry did not return within bounded execution')
    return {'vertices':[p[:] for p in vertices],'quads':[q[:] for q in quads]}
def straight(length):return [[0,0,0],[length/3,0,0],[2*length/3,0,0],[length,0,0]]
full=[-1024,-1024,-1000,1024,1024,1000]
cases=[]
def add(curves,width=24,bounds=full,maxSpan=128):cases.append({'curves':curves,'options':{'width':width,'bounds':bounds,'maxSpan':maxSpan}})
for length in [.1,.5,1,4,8,9,12,100,128,256,500,1024]:add([straight(length)])
add([]);add([[[0,0,0]]*4])
curve=[[0,0,0],[65,-25,12],[15,100,24],[100,100,40]]
for width in [0,24,48]:
    for bounds in [full,[20,-20,-10,80,40,100],[-1000,500,0,1000,600,100]]:add([curve],width,bounds)
add([straight(100),[[100,0,0],[130,0,5],[170,0,10],[200,0,15]]])
add([straight(100),[[100,0,0],[100,30,0],[100,70,0],[100,100,0]]])
add([list(reversed(straight(100)))])
rng=random.Random(85_9_10_34)
for _ in range(35):
    c=[[0,0,0],[rng.uniform(10,40),rng.uniform(-40,40),rng.uniform(0,20)],[rng.uniform(60,90),rng.uniform(-40,40),rng.uniform(0,20)],[100,rng.uniform(-20,20),rng.uniform(0,20)]]
    add([c],rng.choice([24,48]),maxSpan=rng.choice([32,128,256]))
add([[[p[0]+i*50,p[1],p[2]] for p in straight(50)] for i in range(5)])
add([[[p[0]+i*40,p[1],p[2]+i*2] for p in [[0,0,0],[10,3,1],[30,-3,1],[40,0,2]]] for i in range(10)])
k=55.22847498307936
ring=[[[100,0,0],[100,k,0],[k,100,0],[0,100,0]],[[0,100,0],[-k,100,0],[-100,k,0],[-100,0,0]],[[-100,0,0],[-100,-k,0],[-k,-100,0],[0,-100,0]],[[0,-100,0],[k,-100,0],[100,-k,0],[100,0,0]]]
add(ring);add([list(reversed(c)) for c in reversed(ring)],48)
for boundary in [[40,-1,-1,60,1,1],[-1,-13,-1,1,13,1],[99,-13,-1,101,13,1],[0,-12,-1,100,12,1]]:add([straight(100)],bounds=boundary)
add([straight(.5),[[.5,0,0]]*4,[[p[0]+.5,p[1],p[2]] for p in straight(1)]])
add([[[0,0,0]]*4,straight(100),[[100,0,0]]*4])
for _ in range(10):
    chain=[];x=0;y=0;z=0
    for n in range(rng.randrange(2,7)):
        end=[x+rng.uniform(30,80),y+rng.uniform(-20,20),z+rng.uniform(-2,8)]
        chain.append([[x,y,z],[x+10,y+rng.uniform(-10,10),z],[end[0]-10,end[1]+rng.uniform(-10,10),end[2]],end]);x,y,z=end
    add(chain,rng.choice([24,48]))
rows=[]
for index,row in enumerate(cases):
    row['expected']=native_geometry(row['curves'],row['options']);rows.append(row)
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routine':'0085f9e0','scope':'Original geometry and math instructions; allocator, memcpy and callback interfaces supplied. Callback releases are not a complete pool/lifecycle model. RSQRTSS is instruction-engine-specific.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'),allow_nan=False) for row in rows)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n')
print(json.dumps({'nativeGeometryCases':len(rows),'fixture':str(args.out)}))
