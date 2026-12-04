"""Bounded offline execution of two captured native routines for differential QA.

No original game process is opened, written, or controlled. Native spatial query
and object resolution are explicit stubs; candidate/filter instructions are not.
The complete private code capture stays in work/, never in the hosted product.
"""
import argparse, json, struct, random, hashlib
from pathlib import Path
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_ESP, UC_X86_REG_EIP

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--receipt',type=Path,required=True)
parser.add_argument('--dump',type=Path,help='Optional private code capture path override')
parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-zoning-selection.json')
args=parser.parse_args()
receipt=json.loads(args.receipt.read_text(encoding='utf-8'))
if receipt['sourceSha256'] != '4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35':
    raise ValueError('Unsupported installed executable revision')
dump_path=args.dump or Path(receipt['dump'])
if not dump_path.exists() and not args.dump:
    dump_path=args.receipt.parent / dump_path.name
code=dump_path.read_bytes()
assert hashlib.sha256(code).hexdigest() == 'd187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
raw = Path(receipt['module']).read_bytes()
assert hashlib.sha256(raw).hexdigest() == receipt['sourceSha256']
u = Uc(UC_ARCH_X86, UC_MODE_32)
for base, size in [(0, 0x1000), (0x400000, 0xa00000), (0x10000000, 0x10000), (0x20000000, 0x100000), (0x30000000, 0x2000)]:
    u.mem_map(base, size)
u.mem_write(0x401000, code)
u.mem_write(0xcee000, raw[9356800:9356800+973891])
TOOL, VTBL, TRANSPORT, TYPES, WORLD = 0x20001000, 0x20003000, 0x20004000, 0x20005000, 0x20006000
LIST, POINT, STOP, VCALL = 0x20070000, 0x20071000, 0x30001000, 0x30000000
def w32(at, value): u.mem_write(at, struct.pack('<I', value & 0xffffffff))
def r32(at): return struct.unpack('<I', u.mem_read(at, 4))[0]
w32(TOOL+0x14, VTBL+0x800); w32(VTBL+0x800, VTBL); w32(VTBL+0x17c, VCALL); w32(TRANSPORT+0xd0, TYPES)
current=[]
def return_value(value, args=0):
    sp=u.reg_read(UC_X86_REG_ESP); u.reg_write(UC_X86_REG_EAX, value & 0xffffffff)
    u.reg_write(UC_X86_REG_EIP, r32(sp)); u.reg_write(UC_X86_REG_ESP, sp+4+args)
def hook(uc, address, size, state):
    sp=uc.reg_read(UC_X86_REG_ESP)
    if address == 0x6382e0: return_value(WORLD)
    elif address == 0x6e3aa0:
        vector=r32(sp+8); w32(vector, LIST); w32(vector+4, LIST+8*len(current)); w32(vector+8, LIST+8*len(current))
        return_value(0, 12)
    elif address == 0x6db800:
        index=r32(r32(sp+4)); return_value(0 if current[index] is None else 0x20010000+0x200*index, 4)
    elif address == VCALL: return_value(TRANSPORT)
u.hook_add(UC_HOOK_CODE, hook)
def configure(tool, candidates):
    global current
    current=candidates
    w32(TOOL+0xad4, tool['mode'])
    for i, word in enumerate(tool['pathTypeMask']): w32(TOOL+0xb64+4*i, word)
    for i, candidate in enumerate(candidates):
        w32(LIST+8*i, i); w32(LIST+8*i+4, 0)
        if candidate is None: continue
        p=0x20010000+0x200*i
        u.mem_write(p, bytes(0x100)); w32(p, i); w32(p+0x10, candidate['field10'])
        w32(TYPES+i*24, candidate['pathType']); w32(p+0xc8, i+100)
        u.mem_write(p+0xe8, bytes([candidate['blockedByte']]))
        u.mem_write(p+0xec, struct.pack('<ff', candidate['center']['x'], candidate['center']['y']))
def execute(address, argument):
    sp=0x1000f000; w32(sp, STOP); w32(sp+4, argument)
    u.reg_write(UC_X86_REG_ESP, sp); u.reg_write(UC_X86_REG_ECX, TOOL)
    u.emu_start(address, STOP, count=100000)
    assert u.reg_read(UC_X86_REG_EIP)==STOP, 'Native routine did not return within bounded execution'
    return u.reg_read(UC_X86_REG_EAX)
def candidate(x=0, y=0, road=-1, path=0, blocked=0):
    return dict(field10=road,pathType=path,blockedByte=blocked,center=dict(x=x,y=y))

rng=random.Random(20131034); filters=[]; selections=[]
for mode in [0,1,2]:
    for path in [0,1,31,32,63,127,128,254,255,256,257,0xffffffff]:
        for road in [-1,0,19]:
            for blocked in [0,1,255]:
                tool=dict(mode=mode,pathTypeMask=[rng.getrandbits(32) for _ in range(8)])
                c=candidate(road=road,path=path,blocked=blocked); configure(tool,[c])
                result=execute(0x7e25c0,0x20010000)&0xff
                filters.append(dict(tool=tool,candidate=c,expected=bool(result)))
tool=dict(mode=0,pathTypeMask=[0xffffffff]*8)
queries=[(dict(x=0,y=0),[]),(dict(x=0,y=0),[None]),
         (dict(x=0,y=0),[candidate(2,0),candidate(-2,0)]),
         (dict(x=16777216,y=0),[candidate(16777217,0),candidate(16777216,0)]),
         (dict(x=3e38,y=0),[candidate(-3e38,0)])]
for _ in range(120):
    point=dict(x=rng.uniform(-2048,2048), y=rng.uniform(-2048,2048))
    candidates=[None if rng.random()<.1 else candidate(rng.uniform(-2048,2048),rng.uniform(-2048,2048),rng.choice([-1,0,8]),rng.randrange(260),rng.choice([0,0,0,1])) for _ in range(rng.randrange(1,18))]
    queries.append((point,candidates))
for point,candidates in queries:
    configure(tool,candidates);u.mem_write(POINT,struct.pack('<ff',point['x'],point['y']))
    result=execute(0x7e2c90,POINT); expected=None if result==0xffffffff else result
    assert expected is None or 0<=expected<len(candidates)
    selections.append(dict(tool=tool,point=point,candidates=candidates,expectedIndex=expected))
report=dict(format=1,sourceSha256=receipt['sourceSha256'],codeSha256=receipt['codeSha256'],
    routines={'eligibility':'007e25c0','selection':'007e2c90'},
    scope='Original instructions executed offline; spatial query, object resolution and transport interface explicitly supplied. No gameplay parity or live execution-path claim.',
    filters=filters,selections=selections)
target=args.out
target.parent.mkdir(parents=True,exist_ok=True);header={k:v for k,v in report.items() if k not in ['filters','selections']}
text=json.dumps(header,indent=2)[:-2]+',\n'
for key,rows in [('filters',filters),('selections',selections)]:
    text+='  '+json.dumps(key)+': [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':')) for row in rows)+'\n  ]'+(',' if key=='filters' else '')+'\n'
text+='}\n'
target.write_text(text,encoding='utf-8',newline='\n')
print(json.dumps({'nativeFilterCases':len(filters),'nativeSelectionCases':len(selections),'fixture':str(target)}))
