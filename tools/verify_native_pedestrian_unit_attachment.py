"""Execute whole749950 outbound private enqueue, including native metadata/RNG/curve/queue owners."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x20000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);P=0x30000000;HANDLER=P;OWNER=P+0x1000;COMMON=P+0x2000;ACTOR=P+0x3000;GRAPH=P+0x4000;POINTS=P+0x6000;TANGENTS=P+0x7000;PATHS=P+0x8000;LENGTHS=P+0x9000;METAFLAGS=P+0xa000;METADATA=P+0xb000;PATHFLAGS=P+0xc000;SOURCE=P+0xd000;ROWS=P+0xe000;QUEUES=P+0x10000;CORE=P+0x18000;VT=P+0x19000;STYLES=P+0x1a000;UNIT=P+0x1b000;S=0x10008000;STOP=0x40000000;GETUNIT=STOP+4
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if rd(sp+4)!=ACTOR+0x4c:raise ValueError('Original private attachment resolved another actor reference')
 lookups.append([si(ACTOR+0x4c),rd(ACTOR+0x50)]);uc.reg_write(UC_X86_REG_EAX,UNIT if unit_present else 0);uc.reg_write(UC_X86_REG_ESP,sp+8);uc.reg_write(UC_X86_REG_EIP,rd(sp))
u.hook_add(UC_HOOK_CODE,hook,begin=GETUNIT,end=GETUNIT);cases=[]
for i in range(64):
 kinds=[0,1,2];lengths=[10,20,30,0 if i%3==0 else 40,50,60];ends=[[0,1],[2,3],[4,5]];cached=-1 if i%2 else 1;kind=[0,1,4,-1][i%4];seed=(0x12345678+i)&0xffffffff;unit_present=i%5!=0;prepare=bool(i%3);lookups=[];points=[[j*10.,float((j%3)*2),float(j%2)]for j in range(7)];tangents=[[2.,3.,1.]for _ in range(12)];paths=[dict(nodes=[j,j+1],tangents=[2*j,2*j+1],nodeRecord=j//2)for j in range(6)];owner_types=[-1]*6
 u.mem_write(P,bytes(0x20000));w(0,0xffffffff);w(HANDLER+0xc,OWNER);w(OWNER+0x14,COMMON);w(HANDLER+0xa8,STYLES);w(HANDLER+0xac,STYLES+5*32);w(HANDLER+0x44,CORE);w(CORE,VT);w(VT+0x8c,GETUNIT);w(ACTOR+0x158,cached);w(ACTOR+0x4c,7);w(ACTOR+0x50,19);w(COMMON+0x38,0xffffffff);w(0xe7ad80,seed)
 w(GRAPH+0x20,POINTS);w(GRAPH+0x24,POINTS+len(points)*12);w(GRAPH+0x44,len(tangents));w(GRAPH+0x48,TANGENTS);w(GRAPH+0x6c,PATHFLAGS);w(GRAPH+0x70,PATHFLAGS+len(paths)*4);w(GRAPH+0x7c,PATHS);w(GRAPH+0x80,PATHS+len(paths)*28);w(GRAPH+0x90,LENGTHS);w(GRAPH+0xc0,METAFLAGS);w(GRAPH+0xc4,METAFLAGS+len(kinds)*4);w(GRAPH+0xd0,METADATA)
 for j,point in enumerate(points):values(POINTS+12*j,point)
 for j,tangent in enumerate(tangents):values(TANGENTS+12*j,tangent)
 values(LENGTHS,lengths)
 for j,path in enumerate(paths):u.mem_write(PATHS+j*28,struct.pack('<7i',*path['nodes'],*path['tangents'],-1,-1,path['nodeRecord']))
 for j,k in enumerate(kinds):u.mem_write(METADATA+j*24,struct.pack('<6i',k,*ends[j],2,-1,-1))
 w(SOURCE,ROWS);w(SOURCE+4,ROWS+6*36);w(SOURCE+8,ROWS+6*36)
 for path in range(6):
  w(ROWS+36*path+32,-1)
  for direction in range(2):base=QUEUES+path*1024+direction*512;row=ROWS+36*path+direction*16;w(row,base);w(row+4,base);w(row+8,base+256)
 u.mem_write(S,struct.pack('<8I',STOP,kind&0xffffffff,GRAPH,0,SOURCE,ACTOR,1,int(prepare)));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x749950,STOP,count=100000)
 queues=[]
 for path in range(6):queues.append([[list(struct.unpack('<5I',u.mem_read(at,20)))for at in range(rd(ROWS+36*path+direction*16),rd(ROWS+36*path+direction*16+4),20)]for direction in range(2)])
 curve_raw=list(struct.unpack('<12f',u.mem_read(ACTOR+4,48)));curve=[[curve_raw[axis*4+j]for axis in range(3)]for j in range(4)]
 cases.append(dict(kind=kind,graph=dict(nodeSlots=[0]*3,nodeKinds=kinds,metadataPathEnds=ends,pathSlots=[0]*6,paths=paths,pathLengths=lengths,nodePositions=points,tangentCount=len(tangents),tangents=tangents),cachedNode=cached,seed=seed,unitPresent=unit_present,prepare=prepare,lookups=lookups,expected=dict(attached=bool(u.reg_read(UC_X86_REG_EAX)&255),selectedNode=si(ACTOR+0x158),queueIdentity=si(COMMON+0x38),curve=curve if kind>=0 else None,ownerTypes=[si(ROWS+36*j+32)for j in range(6)],queues=queues,randomWord=rd(0xe7ad80))))
result=dict(format=1,routine='00749950 outbound branch',sourceCodeSha256=sha,sourceExecutableSha256=exe_sha,scope='Whole original outbound private attachment executes, including metadata selection7460e0,928fe0RNG,endpoint selection73d9c0,style cache73b090,curve73cc40,default742650andfast742870enqueue. Only lifetime source-unit lookup is supplied. Preallocated native queue/row storage avoids allocator boundary; fixture inputs are controlled, not production actors. Inbound existing-entry projection remains outside this comparison.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original outbound pedestrian unit attachments')
