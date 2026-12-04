"""Offline zoning identity/reference pool instruction comparisons."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_ESP,UC_X86_REG_EIP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--dump',type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-pools.json');args=p.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'));dump=args.dump or Path(receipt['dump'])
if not dump.exists() and not args.dump:dump=args.receipt.parent/dump.name
code=dump.read_bytes();raw=Path(receipt['module']).read_bytes()
source_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if hashlib.sha256(raw).hexdigest()!=source_sha or hashlib.sha256(code).hexdigest()!=code_sha:raise ValueError('Unsupported native executable/capture')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for base,size in [(0x400000,0xa00000),(0x10000000,0x10000),(0x20000000,0x10000),(0x30000000,4096)]:u.mem_map(base,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,raw[9356800:9356800+973891])
POOL,FREE,FLAGS,STOP=0x20000000,0x20001000,0x20008000,0x30000000
def w32(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def r32(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def call(fn,index=None):
    sp=0x1000f000;w32(sp,STOP)
    if index is not None:w32(sp+4,index)
    u.reg_write(UC_X86_REG_ECX,POOL);u.reg_write(UC_X86_REG_ESP,sp);u.emu_start(fn,STOP,count=100000)
    if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(f'Native pool routine {fn:x} did not return')
    return u.reg_read(UC_X86_REG_EAX)
def read_array(start,end):return [r32(at) for at in range(start,r32(end),4)]
def snapshot():return {'values':read_array(FLAGS,POOL+0x14),'free':read_array(FREE,POOL+4)}
def reset(values,free):
    w32(POOL,FREE);w32(POOL+4,FREE+len(free)*4);w32(POOL+8,FREE+0x6000)
    w32(POOL+0x10,FLAGS);w32(POOL+0x14,FLAGS+len(values)*4);w32(POOL+0x18,FLAGS+0x6000)
    for i,n in enumerate(values):w32(FLAGS+4*i,n)
    for i,n in enumerate(free):w32(FREE+4*i,n)
cases=[];rng=random.Random(623_510)
for mode in ['generation','references']:
    for values,free in [([],[]),([0,1,8,3],[1,3]),([0x80000000,0x80000001],[1]) if mode=='generation' else ([3,0,2,0],[3,1])]:
        if mode=='references' and values==[0,1,8,3]:values=[0,1,8,0];free=[0,3]
        initial={'values':list(values),'free':list(free)};reset(values,free);steps=[]
        for _ in range(150):
            state=snapshot();active=[i for i,n in enumerate(state['values']) if (n&1)==0] if mode=='generation' else [i for i,n in enumerate(state['values']) if n>0]
            operation=rng.choice(['allocate','release'] if mode=='generation' else ['allocate','retain','release']) if active else 'allocate'
            index=None if operation=='allocate' else rng.choice(active)
            fn={'generation':{'allocate':0x6234b0,'release':0x623510},'references':{'allocate':0x623670,'retain':0x623420,'release':0x6236d0}}[mode][operation]
            result=call(fn,index);after=snapshot()
            step={'operation':operation,'index':index,'expected':after}
            if operation=='allocate':step['result']=f'{after["values"][result]:08x}{result:08x}' if mode=='generation' else result
            elif mode=='references':step['result']=result
            steps.append(step)
        cases.append({'mode':mode,'initial':initial,'steps':steps})
header={'format':1,'sourceSha256':source_sha,'codeSha256':code_sha,'routines':['006234b0','00623510','00623670','00623420','006236d0'],'scope':'Original generation/refcount pool operations with preallocated vector capacity. Reallocation and entity creation/destruction are not executed; synthetic pool sequences only.'}
text=json.dumps(header,indent=2)[:-2]+',\n  "cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':')) for row in cases)+'\n  ]\n}\n';args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(text,encoding='utf-8',newline='\n');print(json.dumps({'nativePoolSequences':len(cases),'nativePoolOperations':sum(len(c['steps']) for c in cases),'fixture':str(args.out)}))
