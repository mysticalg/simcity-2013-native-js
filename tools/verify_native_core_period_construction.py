"""Execute original unrolled/tail core period registration-table fill."""
import argparse,hashlib,json,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_EBX,UC_X86_REG_ECX,UC_X86_REG_EDI,UC_X86_REG_EIP,UC_X86_REG_ESI,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--rdata',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-core-period-construction.json');a=p.parse_args();code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';rsha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=sha or hashlib.sha256(data).hexdigest()!=rsha:raise ValueError('Unsupported original source')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x10000)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data);P=0x30000000;CORE=P;KEYS=P+0x3000;SEC=P+0x3400;PHASE=P+0x3800;K=P+0x4000;F=P+0x4400;PH=P+0x4800;FR=P+0x4c00;C=P+0x5000;S=0x10008000
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def fs(at,values):u.mem_write(at,struct.pack('<'+'f'*len(values),*values))
def rf(at,count):return list(struct.unpack('<'+'f'*count,u.mem_read(at,count*4)))
def f(n):return struct.unpack('<f',struct.pack('<f',n))[0]
cases=[]
for count in[0,1,3,4,5,9]:
 for rate in[.5,1,2,4]:
  for phase_table in[False,True]:
   source=dict(keys=[(0x12952639+i*0x134abcd)&0xffffffff for i in range(count)],seconds=[f([720,8640,30,0,-1][i%5])for i in range(count)],phases=[f([.2916666567,0,.0243055541][i%3])for i in range(count)]if phase_table else None,tickRate=rate);u.mem_write(P,bytes(0x10000));fs(CORE+0x1798,[rate]);w(CORE+0x18a4,K);w(CORE+0x18b4,F);w(CORE+0x18c4,PH);w(CORE+0x18d4,FR);w(CORE+0x18e4,C)
   for i,key in enumerate(source['keys']):u.mem_write(KEYS+i*12,struct.pack('<III',key,0x12345678,0x87654321))
   fs(SEC,source['seconds'])
   if phase_table:fs(PHASE,source['phases'])
   w(S+0x1c,KEYS);w(S+0x20,SEC);w(S+0x18,PHASE if phase_table else 0);u.reg_write(UC_X86_REG_ESP,S);u.reg_write(UC_X86_REG_ESI,CORE);u.reg_write(UC_X86_REG_EDI,count);u.reg_write(UC_X86_REG_EBX,CORE+0x18c4)
   try:u.emu_start(0x5e9311 if count==0 else 0x5e938f,0x5e95cf,count=100000)
   except Exception as e:raise RuntimeError((count,rate,phase_table,hex(u.reg_read(UC_X86_REG_EIP))))from e
   if u.reg_read(UC_X86_REG_EIP)!=0x5e95cf:raise ValueError('Native table fill did not reach boundary')
   cases.append(dict(source=source,expected=dict(keys=list(struct.unpack('<'+'I'*count,u.mem_read(K,count*4))),factors=rf(F,count),phases=rf(PH,count),fractions=rf(FR,count),cycles=rf(C,count))))
result=dict(format=1,codeSha256=sha,readOnlySha256=rsha,span=['005e938f','005e95cf'],scope='Original table fill for supplied typed property arrays, after exact vector allocation. Includes four-at-once unroll, remainder, nonpositive durations and explicit absent phase table; no full unrelated core constructor is claimed.',cases=cases);a.out.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'native core period table fills')
