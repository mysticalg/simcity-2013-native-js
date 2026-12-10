"""Execute whole73e380 ordinary notification, including original736980/929010 speed RNG."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--capture',type=Path,required=True);p.add_argument('--actor-capture',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';capraw=a.capture.read_bytes();capture=json.loads(capraw);actorraw=a.actor_capture.read_bytes();actorcapture=json.loads(actorraw)
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!=exe_sha or any(row['sourceExecutableSha256']!=exe_sha or row['validatedLayoutCodeSha256']!=sha for row in[capture,actorcapture]):raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);P=0x30000000;HANDLER=P;OWNER=P+0x1000;COMMONS=P+0x2000;NODE=P+0x3000;ACTOR=NODE+4;BUCKETS=P+0x4000;CORE=P+0x5000;VT=P+0x6000;S=0x10008000;STOP=0x40000000;GETREF=STOP+4;ID=3;COMMON=COMMONS+ID*0x5c
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP);output=rd(sp+4)
 if at==0x73e320:w(output,NODE if current['present']else 0x12345678);w(output+4,BUCKETS)
 else:
  if rd(sp+8)!=current['sourceUnit']:raise ValueError('Unexpected original attached Unit reference lookup')
  w(output,current['reference'][0]);w(output+4,current['reference'][1])
 uc.reg_write(UC_X86_REG_EAX,output);uc.reg_write(UC_X86_REG_ESP,sp+12);uc.reg_write(UC_X86_REG_EIP,rd(sp))
for at in[0x73e320,GETREF]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i in range(96):
 current=dict(present=bool(i%8),sourceUnit=7+i,reference=[7+i,19+i]);queue=[0,1,4,5][i%4];speed=[.5,1.2,1.7,2][i%4];seed=(0x128abc01+i*13)&0xffffffff;flags=[0,0x200,0x4000,0x10000000][i%4]
 u.mem_write(P,bytes(0x8000));w(HANDLER+0xc,OWNER);w(OWNER+0x14,COMMONS);w(HANDLER+0x1d4,BUCKETS);w(HANDLER+0x1d8,1);w(BUCKETS+4,0x12345678);w(HANDLER+0x44,CORE);w(CORE,VT);w(VT+0x84,GETREF);w(COMMON+0x38,queue);values(COMMON+0x54,[speed]);w(0xe7ad80,seed);w(ACTOR+0x40,flags)
 for name,row in capture['constants'].items():u.mem_write(int(row['sourceAddress'],16),bytes.fromhex(row['bytes']))
 row=actorcapture['constants']['pedestrianActorInitialMotion'];u.mem_write(int(row['sourceAddress'],16),bytes.fromhex(row['bytes']))
 w(S,STOP);w(S+4,ID);w(S+8,current['sourceUnit']);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,HANDLER);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x73e380,STOP,count=10000)
 output={key:rd(ACTOR+offset)for key,offset in[('flags',0x40),('encodedPath88',0x88),('field8c',0x8c),('field90',0x90),('field134',0x134)]}
 output.update({key:rf(ACTOR+offset)for key,offset in[('field13c',0x13c),('field140',0x140),('maxSpeed144',0x144),('acceleration70',0x70),('acceleration74',0x74),('velocity78',0x78),('velocity7c',0x7c)]});output['sourceReference']=[rd(ACTOR+0x4c),rd(ACTOR+0x50)]
 cases.append(dict(present=current['present'],sourceUnit=current['sourceUnit'],reference=current['reference'],queueIdentity=queue,maxSpeed=speed,initialFlags=flags,seed=seed,output=output,randomWord=rd(0xe7ad80)))
result=dict(format=1,routine='0073e380 ordinary profile',sourceCodeSha256=sha,sourceExecutableSha256=exe_sha,tuningCaptureSha256=hashlib.sha256(capraw).hexdigest(),actorCaptureSha256=hashlib.sha256(actorraw).hexdigest(),scope='Whole existing-actor73e380 notification,736980 ordinary speed profile and929010 initialized road RNG execute unchanged. Only actor-map lookup and current Unit lifetime reference interface are supplied. Actual56byte and28byte receipts provide defaults; no alternate subtype/mode profile or zero-state RDTSC seeding is claimed.',cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original ordinary pedestrian source notifications')
