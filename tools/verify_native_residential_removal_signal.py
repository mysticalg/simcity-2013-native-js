"""Execute original846EB953 combined creation/load/send and dynamic operands."""
from pathlib import Path
exec(Path(__file__).with_name('verify_native_residential_construction.py').read_text(encoding='utf-8').split('cases=[]')[0])
import random
retirement=json.loads((repo/'assets/rules/residential-retirement.json').read_text());rule=retirement['rules']['846eb953'];source=json.loads((repo/'assets/traffic/core-transport-entries.json').read_text())['entries']['40e0c600:2eda920c'];prototype=dict(handler=source['simulation']['properties']['0a31a734']['value'][0],bins=source['inventory']['layers'][0]['declarations']);rng=random.Random(0x846eb953);cases=[]
for i in range(48):
 for has_bound in[False,True]:
  cursor=STORAGE;u.mem_write(P,bytes(0x1000000));u.mem_write(POOL,engine.pool);w(0,-1)
  keys=sorted({op['resource']for rows in rule['scopes'].values()for op in rows}|{row['resource']for row in prototype['bins']});state=dict(resources=keys,indices={key:j for j,key in enumerate(keys)},rule=rule,prototype=prototype,created=[],calls=[])
  w(CORE,CVT);w(CORE+0x10,REG);w(REG,RVT);w(RVT+0x40,GETLIB);w(RVT+0x58,RESOURCE);w(RVT+0xcc,TINDEX);w(RVT+0xc8,TRANSPORT);w(LIB,POOL);w(CORE+0x166c,TXNS);w(CORE+0x165c,STAMPS);w(CORE+0x1660,STAMPS+4);w(CORE+0x1664,STAMPS+4096);w(CORE+0x164c,FREE);w(CORE+0x1650,FREE);w(CORE+0x1654,FREE+4096);w(STAMPS,2);w(CORE+0x584,UNITSTAMPS);w(UNITSTAMPS+7*4,26);w(CVT+0x1e8,0x5db4f0);w(CORE+0x187c,QUEUE);w(CORE+0x1880,QUEUE);w(CORE+0x1884,QUEUE+65536);w(CVT+0x34,GETREG);w(RVT+0x74,PROPERTYSET)
  bins(PROTO+0xc,prototype['bins']);w(PROTO+8,prototype['handler']);u.mem_write(RULE,struct.pack('<33I',*rule['raw'][:33]));w(RULE+0x94,rule['transportId']);w(RULE+0x98,rule['handlerId'])
  rows=[]
  for op in rule['scopes']['local']:
   capacity=0 if i==0 else rng.randrange(1,65);amount=capacity if i%4==1 else rng.randrange(capacity+1);rows.append(dict(resource=op['resource'],amount=amount,capacity=capacity))
  flags=[0xffffffff,0xffffffff];bins(UNIT+0x210,rows);w(UNIT+0x200,flags[0]);w(UNIT+0x204,flags[1]);w(UNIT+0x358,0 if has_bound else -1);w(UNIT+0x2ac,0);w(TXNS,0);w(TXNS+0x18,77);w(TXNS+4,0x34f64dcd);bins(TXNS+0x1c,prototype['bins']);w(STATE+0x14,-1)
  eligible=run(0x6201e0,[0,RULE,STATE,CORE]);applied=rd(STATE)
  if eligible:run(0x61e6f0,[7,0,RULE,STATE,CORE])
  cases.append(dict(rule=rule['id'],initialLocal=rows,initialFlags=flags,hasBound=has_bound,prototype=prototype,eligible=eligible,applied=applied,expectedLocal=readbins(UNIT+0x210),expectedFlags=[rd(UNIT+0x200),rd(UNIT+0x204)],boundAfter=si(UNIT+0x358),selector=rd(UNIT+0x2ac),created=state['created'],transactions=[dict(id=id,sourceRuleIndex=si(TXNS+id*200+0x18),handler=rd(TXNS+id*200+4),bins=readbins(TXNS+id*200+0x1c))for id in[0,*state['created']]],queue=[list(struct.unpack('<6I',u.mem_read(at,24)))for at in range(QUEUE,rd(CORE+0x1880),24)]))
a.out.write_text(json.dumps(dict(format=1,routines=['006201e0','0061e6f0','006070c0','006071f0','005db460','005db360','006234b0'],sourceCodeSha256=sha,compiledLibrarySha256=hashlib.sha256(compiled).hexdigest(),scope='96 whole original846EB953 eligibility/actions with actual75-bin non-Vehicle prototype, dynamic nine from-bin operands, varied current local inventories and existing/absent bound transaction. Registry/record allocation interfaces supplied; actual dynamic substitution, predicate, local resources,64-bit controls, cancellation request and Signal startup queues run intact. Presentation observer collections explicitly unregistered; no UI playback result claimed.',cases=cases),separators=(',',':'))+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'whole original removal Signal actions')
