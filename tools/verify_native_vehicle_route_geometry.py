"""Execute original turn classification and transition metadata over explicit node records."""
import argparse,hashlib,json,math,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-vehicle-route-geometry.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported original capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;STATE=P;DESCRIPTOR=P+0x1000;NODEMAP=P+0x2000;SPECIALBUCKETS=P+0x2400;SPECIALNODES=P+0x2800;SENT=P+0x2c00;PATHROWS=P+0x3000;TRANSITIONS=P+0x3800;GRAPH=P+0x4000;GRAPHPATHS=P+0x5000;GRAPHNODES=P+0x6000;SETTINGS=P+0x7000;S=0x10008000;STOP=0x40000000;row={};calls=[]
f=lambda n:struct.unpack('<f',struct.pack('<f',n))[0]
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fw(at,n):u.mem_write(at,struct.pack('<f',n))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def hook(uc,at,size,opaque):
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);this=uc.reg_read(UC_X86_REG_ECX);pop=0
 if at==0x638300: value=SETTINGS;calls.append(['settings'])
 else:
  output,key=rd(sp+4),si(rd(sp+8));pop=2
  if at==0x9072c0:assert this==STATE+0x24;calls.append(['node',key]);pointer=NODEMAP if row['nodePresent'] and key==7 else STATE+0x28
  else:
   assert at==0x8d1870 and this==STATE+0x40;calls.append(['special',key]);keys=[pair[0]for pair in row['specialPaths']];pointer=SPECIALNODES+keys.index(key)*32 if key in keys else SENT
  w(output,pointer);value=output
 uc.reg_write(UC_X86_REG_EAX,value);uc.reg_write(UC_X86_REG_ESP,sp+4+pop*4);uc.reg_write(UC_X86_REG_EIP,ret)
for at in[0x638300,0x9072c0,0x8d1870]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def setup(source):
 global row,calls
 row=source;calls=[];u.mem_write(P,bytes(0x10000));c=row['angleConstants']
 for key,at in[('field4c',0xdfeb4c),('field50',0xdfeb50),('field54',0xdfeb54),('field58',0xdfeb58)]:fw(at,c[key])
 assert struct.unpack_from('<f',data,0xd852bc-0xcee000)[0]==c['multiplier']==.5
 u.mem_write(SETTINGS+0x15e,bytes([row['leftHandTraffic']]));w(STATE+0x14,DESCRIPTOR);w(NODEMAP+0x14,0);w(STATE+0x44,SPECIALBUCKETS);w(STATE+0x48,3);w(SPECIALBUCKETS+12,SENT);w(STATE+0x148,GRAPH)
 w(DESCRIPTOR,PATHROWS);w(DESCRIPTOR+4,PATHROWS+92*len(row['descriptor']['paths']));w(DESCRIPTOR+0x10,0)
 for i,record in enumerate(row['descriptor']['paths']):w(PATHROWS+i*92,record['encoded']);fw(DESCRIPTOR+0x84+i*4,record['angle'])
 for i,pair in enumerate(row['descriptor']['throughPairs']):w(DESCRIPTOR+0x94+i*32,pair[0]);w(DESCRIPTOR+0x98+i*32,pair[1])
 for i,(key,value)in enumerate(row['specialPaths']):w(SPECIALNODES+i*32,key);w(SPECIALNODES+i*32+4,value)
 w(STATE+0xe4,TRANSITIONS);w(STATE+0xe8,TRANSITIONS+24*len(row['transitions']))
 for i,record in enumerate(row['transitions']):w(TRANSITIONS+i*24+4,record['first']);w(TRANSITIONS+i*24+8,record['second']);w(TRANSITIONS+i*24+12,record['kind'])
 w(GRAPH+0x7c,GRAPHPATHS);w(GRAPH+0x130,GRAPHNODES)
 w(GRAPHNODES,row['graph']['nodeFirstEncoded'][0])
 for i,path in enumerate(row['graph']['paths']):u.mem_write(GRAPHPATHS+i*28,struct.pack('<7i',*path['nodes'],-1,-1,*path['ringNext'],path['nodeRecord']))
def run(at,args,this):
 for i,value in enumerate([STOP,*args]):w(S+i*4,value)
 u.reg_write(UC_X86_REG_ECX,this);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(at,STOP,count=100000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original geometry routine did not finish',row,calls))
 return dict(value=u.reg_read(UC_X86_REG_EAX)&255,calls=[*calls])
rng=random.Random(0x6c7940);cases=[]
for i in range(512):
 c=dict(field4c=f(math.pi/4),field50=f(math.pi/2),field54=f(math.pi),field58=f(math.pi*2),multiplier=.5)if i%3 else dict(field4c=1,field50=2,field54=4,field58=8,multiplier=.5)
 count=i%7;graph=dict(paths=[dict(nodes=[0,1],ringNext=[((j+1)%count)*2,j*2+1],nodeRecord=0)for j in range(count)],nodeFirstEncoded=[0 if count else -1]);previous=rng.randrange(5);nextpath=previous if i%13==0 else -1 if i%17==0 else rng.randrange(5)
 boundary=rng.choice([0,c['field4c']*.5,c['field4c']*1.5,c['field50']+c['field4c']*.5,c['field58']-c['field4c']*.5]);angles=[f(rng.uniform(0,c['field58']))for _ in range(4)]
 if i%4==0:angles[0]=0;angles[1]=f(boundary)
 descriptor=dict(graphNode=0,paths=[dict(encoded=j*2+(i>>j&1),angle=angles[j])for j in range(i%5)],throughPairs=[[rng.randrange(-1,5),rng.randrange(-1,5)]for _ in range(2)])
 special=[[j,j+10]for j in range(5)if rng.randrange(2)];transitions=[dict(first=rng.randrange(10,15),second=rng.randrange(10,15),kind=rng.choice([0xe816f049,0x3eb432,77]))for _ in range(8)]
 if i%4==0 and len(special)>1:transitions.insert(0,dict(first=special[0][1],second=special[1][1],kind=[0xe816f049,0x3eb432,77][i%3]))
 source=dict(angleConstants=c,leftHandTraffic=bool(i&1),nodePresent=i%5!=0,node=7 if i%11 else 8,previous=previous,next=nextpath,descriptor=descriptor,specialPaths=special,transitions=transitions,graph=graph);results={}
 for name,at,args,this in[('turn',0x6c5700,[previous,nextpath],DESCRIPTOR),('classification',0x6c7940,[source['node'],previous,nextpath],STATE),('requiresCurve',0x6cb190,[previous],STATE),('nodeTransition',0x6c5a10,[previous,nextpath,GRAPH],DESCRIPTOR),('transition',0x6cbe20,[source['node'],previous,nextpath],STATE)]:setup(source);results[name]=run(at,args,this)
 cases.append(dict(input=source,expected=results))
result=dict(format=1,routines=['006c5700','006c7940','006cb190','006c5a10','006cbd90','006cbb50','006cbe20','0060a2a0','0060a0e0'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original classification and transition functions, including real incident-path traversal and existing-key scalar accessor. Only node/special registry lookup and settings-object retrieval are interfaces. Node records, traffic side and four mutable angle constants are CONTROLLED INPUTS: the installed .data angle values and node producer are not asserted by these cases. The unchanged .rdata multiplier is 0.5.',cases=cases)
a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'sets of original route geometry functions')
