"""Execute original construction eligibility with explicitly absent transactions."""
import argparse, hashlib, json, struct
from pathlib import Path
from dbpf import Package
from erz import Erz
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--receipt',required=True,type=Path)
p.add_argument('--rdata',required=True,type=Path)
p.add_argument('--game-root',required=True,type=Path)
p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-unbound-rules.json')
a=p.parse_args(); receipt=json.loads(a.receipt.read_text(encoding='utf-8'))
code=Path(receipt['dump']).read_bytes(); original=Path(receipt['module']).read_bytes(); rdata=a.rdata.read_bytes()
code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(original).hexdigest()!=exe_sha: raise ValueError('Unsupported executable/code capture')
package=Package(max((a.game_root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda q:int(q.stem.rsplit('_',1)[1])))
compiled=package.get((0x08068aeb,0x40800200,0x622b9cd7))
if hashlib.sha256(compiled).hexdigest()!='a388e3c15080a4721e7d0047da180f6ee9f38292060c67892fa34b952564c381': raise ValueError('Unsupported rule library')
engine=Erz(compiled); u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0,4096),(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x1000000),(0x40000000,4096)]: u.mem_map(base,size)
u.mem_write(0x401000,code); u.mem_write(0xcee000,rdata)
P=0x30000000; CORE=P; UNIT=P+0x4000; RULE=P+0x5000; STATE=P+0x6000; REG=P+0x7000; LIB=P+0x8000; RVT=P+0x9000; POOL=P+0x100000; S=0x10008000; STOP=0x40000000; GETLIB=STOP+0x40
def w(at,n): u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at): return struct.unpack('<I',u.mem_read(at,4))[0]
def getlib(uc,at,size,data):
    sp=uc.reg_read(UC_X86_REG_ESP); ret=rd(sp)
    uc.reg_write(UC_X86_REG_EAX,LIB); uc.reg_write(UC_X86_REG_ESP,sp+8); uc.reg_write(UC_X86_REG_EIP,ret)
u.hook_add(UC_HOOK_CODE,getlib,begin=GETLIB,end=GETLIB)
rules={}; cases=[]
for identity in [0xa4376674,0xbfce85b5,0xa4376677,0x9be6f3d6,0xa4376676,0x6415d96f,0xac5e3272]:
    rule=engine.unit_rule(identity); rules[rule['id']]=rule
    for bound in [-1,-2,-2147483648]:
        u.mem_write(P,bytes(0x1000000)); u.mem_write(POOL,engine.pool)
        w(CORE+0x10,REG); w(REG,RVT); w(RVT+0x40,GETLIB); w(LIB,POOL)
        u.mem_write(RULE,struct.pack('<33I',*rule['raw'][:33])); w(RULE+0x94,rule['transportId']); w(RULE+0x98,rule['handlerId'])
        w(UNIT+0x358,bound); w(STATE+0x14,0xffffffff)
        for i,value in enumerate([STOP,0,RULE,STATE,CORE]): w(S+i*4,value)
        before=bytes(u.mem_read(UNIT,0x400)); u.reg_write(UC_X86_REG_ESP,S); u.reg_write(UC_X86_REG_ECX,UNIT)
        u.emu_start(0x6201e0,STOP,count=100000)
        if u.reg_read(UC_X86_REG_EIP)!=STOP: raise ValueError('Native eligibility did not finish')
        eligible=bool(u.reg_read(UC_X86_REG_EAX)&255)
        if bytes(u.mem_read(UNIT,0x400))!=before: raise ValueError('Eligibility unexpectedly wrote unit state')
        cases.append(dict(rule=rule['id'],boundTransaction=bound,eligible=eligible))
result=dict(format=1,routine='006201e0',prototypeFallback='0061cf50',sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,compiledLibrarySha256=hashlib.sha256(compiled).hexdigest(),providerBoundaries=['original compiled rule-library lookup','explicit absent transaction indices and empty declared local inventory'],scope='Complete original eligibility for six construction forwarding rules and the following agent-input gate; no eligibility or bin arithmetic hooks. Not a live construction delivery trace.',rules=rules,cases=cases)
a.out.parent.mkdir(parents=True,exist_ok=True); a.out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
print('Captured',len(cases),'complete native unbound eligibility executions')
