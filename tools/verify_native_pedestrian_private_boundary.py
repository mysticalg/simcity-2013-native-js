"""Execute original745490 private boundary with explicit core/context interfaces."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP,UC_X86_REG_MXCSR
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();receipt=json.loads(a.receipt.read_text());dump=Path(receipt['dump'])
if not dump.is_absolute()and not dump.exists():dump=a.receipt.parent/dump.name
code=dump.read_bytes();exe=Path(receipt['module']).read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000),(0x40000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,exe[9356800:9356800+974336]);H=0x30000000;ACTOR=H+0x1000;RECORD=H+0x2000;COMMON=H+0x3000;CORE=H+0x4000;COREVT=H+0x5000;VT=H+0x6000;DEST=H+0x7000;CONTEXT=H+0x7100;CANDIDATES=H+0x7200;BUCKETS=H+0x7300;S=0x10008000;STOP=0x40000000;HASDEST=STOP+0x100;GETDEST=STOP+0x110;CONTEXTFOR=STOP+0x120;CANACCEPT=STOP+0x130;ACCEPT=STOP+0x140;RELEASE=STOP+0x150

def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def values(at,row):u.mem_write(at,struct.pack('<'+'f'*len(row),*row))
def rf(at):return struct.unpack('<f',u.mem_read(at,4))[0]
def ret(n,pop):sp=u.reg_read(UC_X86_REG_ESP);u.reg_write(UC_X86_REG_EAX,n);u.reg_write(UC_X86_REG_ESP,sp+4+pop);u.reg_write(UC_X86_REG_EIP,rd(sp))
def hook(uc,at,size,data):
 sp=uc.reg_read(UC_X86_REG_ESP)
 if at==0x739d50:ret(int(end),16)
 elif at==0x76fcd0:output=rd(sp+4);w(output,0x1234 if binding else 0x5678);w(output+4,BUCKETS);ret(output,8)
 elif at==HASDEST:calls.append(['destinationIsActive',si(sp+4)]);ret(int(active),4)
 elif at==GETDEST:calls.append(['destinationForIndex',si(sp+4)]);ret(DEST,4)
 elif at==CONTEXTFOR:candidate=si(sp+4);calls.append(['contextForSink',candidate,True]);w(CONTEXT+0x30,capacities[candidate]);ret(CONTEXT,8)
 elif at==0x83c850:candidate=si(sp+8);calls.append(['sinkFlag',candidate]);w(ACTOR+0x5c,candidate+3);ret(0,8)
 elif at==CANACCEPT:calls.append(['canAcceptTransaction',si(sp+4),rd(sp+8),rd(sp+12)]);ret(int(accepted),12)
 elif at==ACCEPT:calls.append(['acceptTransaction',si(sp+4),rd(sp+8),rd(sp+12)]);ret(0,12)
 elif at==RELEASE:calls.append(['releaseToPublic',si(sp+4)]);ret(int(released),4)
 elif at==0x743920:calls.append(['removeTargetMembership',si(sp+4)]);ret(0,4)
 elif at==0x465b80:calls.append(['removePendingId',si(rd(sp+4))]);ret(0,4)
for at in[0x739d50,0x76fcd0,HASDEST,GETDEST,CONTEXTFOR,0x83c850,CANACCEPT,ACCEPT,RELEASE,0x743920,0x465b80]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
cases=[]
for i in range(256):
 end=bool(i%8);direction=(i//2)%2;binding=bool(i%3);active=bool(i%5);count=[0,1,7][i%3];accepted=bool(i%7);released=bool(i%11);capacities=[0,0,3]if i%2 else[0,0,0];flags=[0x1000000,0x4000000,0x61000000,0x64000000][i%4];actor=dict(flags=flags,target44=9,field158=7,field154=3,field150=-1 if i%3 else 2,queueIndex6c=5,velocity78=1.25,velocity7c=-.5,flag5c=0);common=dict(sinkIndex=7,candidates=[0,1,2]);record=dict(agentId=17,nextParameter=1 if direction==0 else 0);calls=[];u.mem_write(H,bytes(0x8000));w(H,VT);w(H+0x44,CORE);w(CORE,COREVT);w(VT+0x114,RELEASE);w(VT+0xf4,CONTEXTFOR);w(COREVT+0x1f4,HASDEST);w(COREVT+0x1f8,GETDEST);w(COREVT+0x1e0,CANACCEPT);w(COREVT+0x1e4,ACCEPT);w(H+0x68,BUCKETS);w(H+0x6c,1);w(BUCKETS+4,0x5678);w(DEST+4,11);w(DEST+8,22);w(DEST+12,count);w(COMMON+0x30,common['sinkIndex']);w(COMMON+0xc,CANDIDATES);w(COMMON+0x10,CANDIDATES+12)
 for j,candidate in enumerate(common['candidates']):w(CANDIDATES+4*j,candidate)
 for key,offset in[('flags',0x40),('target44',0x44),('field158',0x158),('field154',0x154),('field150',0x150),('queueIndex6c',0x6c)]:w(ACTOR+offset,actor[key])
 values(ACTOR+0x78,[actor['velocity78'],actor['velocity7c']]);values(RECORD+4,[record['nextParameter']]);w(RECORD+16,record['agentId']);u.mem_write(S,struct.pack('<6I',STOP,COMMON,ACTOR,RECORD,0,direction));u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ECX,H);u.reg_write(UC_X86_REG_MXCSR,0x1f80);u.emu_start(0x745490,STOP,count=100000)
 expected=dict(result=bool(u.reg_read(UC_X86_REG_EAX)&255),agentId=si(RECORD+16),sinkIndex=si(COMMON+0x30),actor={key:rd(ACTOR+offset)if key=='flags'else si(ACTOR+offset)for key,offset in[('flags',0x40),('target44',0x44),('field158',0x158),('field154',0x154),('field150',0x150),('queueIndex6c',0x6c)]});expected['actor'].update(velocity78=rf(ACTOR+0x78),velocity7c=rf(ACTOR+0x7c),flag5c=rd(ACTOR+0x5c));cases.append(dict(actor=actor,common=common,record=record,direction=direction,end=end,binding=binding,active=active,count=count,accepted=accepted,released=released,capacities=capacities,calls=calls,expected=expected))
result=dict(format=1,routine='00745490',sourceCodeSha256=sha,sourceExecutableSha256=exe_sha,scope='Whole original private-boundary control executes. Endpoint predicate739d50 and core/context/lifetime interfaces are controlled source boundaries, not production acceptance. All mutation/order, outgoing release, failed arrival, fallback sink choice and actual accepted-arrival behavior are retained. Separate graph tests check actual endpoint predicate.',cases=cases);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n');print('Captured',len(cases),'whole original private pedestrian boundaries')
