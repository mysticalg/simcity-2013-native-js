"""Execute complete original delivery eligibility/application and deferred completion."""
import argparse,hashlib,json,random,struct
from pathlib import Path
from unicorn import Uc,UC_ARCH_X86,UC_MODE_32,UC_HOOK_CODE
from unicorn.x86_const import UC_X86_REG_EAX,UC_X86_REG_ECX,UC_X86_REG_EIP,UC_X86_REG_ESP
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--rdata',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'tests/fixtures/native-core-delivery.json');a=p.parse_args()
code=Path(json.loads(a.receipt.read_text())['dump']).read_bytes();data=a.rdata.read_bytes();code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';data_sha='b2fef977d2d5fdbefd0ec14fd43bef62d0546c409e148de6e63c97efbc495ceb'
if hashlib.sha256(code).hexdigest()!=code_sha or hashlib.sha256(data).hexdigest()!=data_sha:raise ValueError('Unsupported captured executable')
u=Uc(UC_ARCH_X86,UC_MODE_32)
for at,size in[(0x400000,0xd00000),(0x10000000,0x10000),(0x30000000,0x60000),(0x40000000,4096)]:u.mem_map(at,size)
u.mem_write(0x401000,code);u.mem_write(0xcee000,data)
P=0x30000000;CORE=P;CVT=P+0x2000;REG=P+0x2800;RVT=P+0x3000;UNITS=P+0x4000;ALTUNITS=P+0x7000;UI=3;UNIT=UNITS+UI*896;TXS=P+0xa000;ID=7;TX=TXS+ID*200;TXSTAMP=P+0xc000;UNITSTATE=P+0xc800;UNITSTAMP=P+0xd000;UDEF=P+0xe000;BIND=P+0xf000;TRANS=P+0x10000;RULE=P+0x11000;SINK=P+0x11800;CACHE=P+0x12000;RULELIST=P+0x12800;BINS=P+0x13000;TBINS=P+0x13800;TARGETS=P+0x14000;STREAM=P+0x15000;SVT=P+0x15800;OBS=P+0x16000;DOBS=P+0x16800;OBJS=P+0x17000;DOBJS=P+0x17800;OVT=P+0x18000;DVT=P+0x18800;QUEUE=P+0x19000;RI=1;S=0x10008000;STOP=0x40000000
GETUNIT=STOP+0x10;GETSINK=STOP+0x20;GETTRANS=STOP+0x30;GETRULE=STOP+0x40;RULEOBS=STOP+0x50;DELOBS=STOP+0x60;WRITE=STOP+0x70
def w(at,n):u.mem_write(at,struct.pack('<I',n&0xffffffff))
def rd(at):return struct.unpack('<I',u.mem_read(at,4))[0]
def si(at):return struct.unpack('<i',u.mem_read(at,4))[0]
def by(at):return u.mem_read(at,1)[0]
def b(at,n):u.mem_write(at,bytes([n]))
row={};calls=[];writes=[];current_unit=UNIT
def hook(uc,at,size,opaque):
 global current_unit
 sp=uc.reg_read(UC_X86_REG_ESP);ret=rd(sp);arg=lambda i:rd(sp+4+i*4);value=0;pop=0;cdecl=False;this=uc.reg_read(UC_X86_REG_ECX)
 if at==GETUNIT:assert arg(0)==5;calls.append(['unitDefinition',5]);value=UDEF;pop=1
 elif at==GETSINK:calls.append(['sinkDefinition',arg(0)]);value=SINK;pop=1
 elif at==GETTRANS:
  key=arg(0);assert key in[2,3];calls.append(['transportDefinition',key]);value=TRANS+(key-2)*256;pop=1
 elif at==GETRULE:calls.append(['ruleDefinition',arg(0)]);value=RULE;pop=1
 elif at==0x61e490:
  assert this==UNIT and arg(1)==CORE;action=si(sp+4);calls.append(['create',action]);value=row['createdInstance'];pop=2
  if value>=0:w(RULELIST+value*4,2000+action)
 elif at==RULEOBS:
  index=(this-OBJS)//4;assert arg(0)==UNIT and arg(2)==UI;calls.append(['ruleObserver',index,si(sp+8),arg(2),by(CORE+0x406)]);pop=3
  if index==0 and row['mutateObservers']:w(OBS+8,OBJS+8);w(CORE+0x158,OBS+12);b(CORE+0x406,9)
 elif at==DELOBS:
  index=(this-DOBJS)//4;assert [arg(i)for i in range(4)]==[TX,ID,UI,RI];calls.append(['deliveryObserver',index,ID,UI,RI,by(CORE+0x406)]);pop=4
  if index==0:
   if row['mutateObservers']:w(DOBS+8,DOBJS+8);w(CORE+0x208,DOBS+12);b(CORE+0x406,9)
   if row['deliveryMutation']=='transport':w(TX,3)
   if row['deliveryMutation']=='binding':w(BIND+RI*44+4,-1)
 elif at==0x6201e0:
  assert this==UNIT and arg(1)==RULE and arg(3)==CORE;calls.append(['eligible',arg(0),si(UNIT+0x358),by(CORE+0x406)]);value=row['eligible'];pop=4
 elif at==0x58ec70:
  assert this==UNIT+0x210;key=si(sp+4);calls.append(['bin',key]);value=row['indexMap'].get(str(key),-1);pop=1
 elif at==0x5df0e0:
  assert this==CORE and arg(0)==UI;calls.append(['execute',arg(0),si(sp+8),si(UNIT+0x358)]);pop=2
  if row['replaceUnit']:
   u.mem_write(ALTUNITS,bytes(u.mem_read(UNITS,896*4)));w(CORE+0x554,ALTUNITS);current_unit=ALTUNITS+UI*896
  if row['executeBound']!='keep':w(current_unit+0x358,-1 if row['executeBound']=='clear'else 8)
  if row['changeTransactionStamp']:w(TXSTAMP+ID*4,rd(TXSTAMP+ID*4)+2)
  if row['changeUnitState']:w(UNITSTATE+UI*4,rd(UNITSTATE+UI*4)+2)
  w(CORE+0x17a0,row['executeWord17a0'])
 elif at in[0x5cc240,0x5cc4b0]:
  assert arg(0)==CORE and arg(1)==UI;index=(arg(3)-BIND)//44;kind='capacity'if at==0x5cc240 else'limit';calls.append([kind,UI,arg(2),index]);value=row['refreshCapacity'if kind=='capacity'else'refreshLimit'][index];cdecl=True
 elif at==WRITE:
  assert this==STREAM and arg(1)==4;payload=bytes(u.mem_read(arg(0),4));accepted=len(writes)!=row['failWriteAt'];writes.append(dict(bytes=payload.hex(),accepted=accepted));value=accepted;pop=2
 else:raise ValueError(hex(at))
 uc.reg_write(UC_X86_REG_EAX,int(value)&0xffffffff);uc.reg_write(UC_X86_REG_ESP,sp+4+(0 if cdecl else pop*4));uc.reg_write(UC_X86_REG_EIP,ret)
for at in[GETUNIT,GETSINK,GETTRANS,GETRULE,RULEOBS,DELOBS,WRITE,0x61e490,0x6201e0,0x58ec70,0x5df0e0,0x5cc240,0x5cc4b0]:u.hook_add(UC_HOOK_CODE,hook,begin=at,end=at)
def run(address,args):
 for i,n in enumerate([STOP,*args]):w(S+i*4,n)
 u.reg_write(UC_X86_REG_ECX,CORE);u.reg_write(UC_X86_REG_ESP,S)
 try:u.emu_start(address,STOP,count=500000)
 except Exception as error:raise RuntimeError((hex(u.reg_read(UC_X86_REG_EIP)),row,calls))from error
 if u.reg_read(UC_X86_REG_EIP)!=STOP:raise ValueError(('Original core routine did not finish',row,calls))
 return bool(u.reg_read(UC_X86_REG_EAX)&255)
def setup(source):
 global row,calls,writes,current_unit
 row=source;calls=[];writes=[];current_unit=UNIT;u.mem_write(P,bytes(0x60000));w(CORE,CVT);w(CVT+0x1e8,0x5db4f0);w(CORE+0x10,REG);w(REG,RVT);w(RVT+0x74,GETUNIT);w(RVT+0xbc,GETSINK);w(RVT+0xc8,GETTRANS);w(RVT+0xd0,GETRULE);w(CORE+0x554,UNITS);w(CORE+0x166c,TXS);w(CORE+0x165c,TXSTAMP);w(CORE+0x574,UNITSTATE);w(CORE+0x584,UNITSTAMP);w(CORE+0x2dc,TARGETS);w(CORE+0x18f8,STREAM);w(STREAM,SVT);w(SVT+0x38,WRITE);b(CORE+0x406,row['busy']);b(CORE+0x3f8,row['suppressDeferredByte']);w(CORE+0x400,row['status400']);w(CORE+0x17a0,row['word17a0']);w(CORE+0x1904,row['word1904']);w(CORE+0x187c,QUEUE);w(CORE+0x1880,QUEUE);w(CORE+0x1884,QUEUE+4096)
 for i in range(12):w(TXSTAMP+i*4,2+i*2)
 w(UNITSTATE+UI*4,8);w(UNITSTAMP+UI*4,26);w(UNIT,5);b(UNIT+0x64,row['activeByte']);w(UNIT+0x358,row['boundTransaction']);w(UNIT+0x35c,row['binChanges']);w(UNIT+0x36c,CACHE);w(UNIT+0x370,CACHE+24);w(UNIT+0x1cc,RULELIST);w(UNIT+0x210,BINS);w(TX,2);w(TX+0x1c,TBINS);w(TX+0x20,TBINS+12*len(row['transactionBins']));w(UDEF+0x420,BIND)
 for i in range(3):
  w(BIND+i*44,20+i);w(BIND+i*44+4,row['actionRules'][i]);w(CACHE+i*8,row['targetIndices'][i]);w(CACHE+i*8+4,row['instanceIndices'][i]);w(RULELIST+i*4,1000+i);w(TARGETS+i*32,20+i);w(TARGETS+i*32+12,40+i);w(TARGETS+i*32+16,50+i)
 for i,byte in enumerate(row['transferBytes']):b(TRANS+i*256+0xb0,byte)
 for i,record in enumerate(row['unitBins']):u.mem_write(BINS+i*12,struct.pack('<iii',record['index'],record['amount'],record['capacity']))
 for i,record in enumerate(row['transactionBins']):u.mem_write(TBINS+i*12,struct.pack('<iii',record['index'],record['amount'],0x7fffffff))
 w(CORE+0x154,OBS);w(CORE+0x158,OBS+4*row['ruleObservers']);w(CORE+0x204,DOBS);w(CORE+0x208,DOBS+4*row['deliveryObservers']);w(OVT+0x64,RULEOBS);w(DVT+0x90,DELOBS)
 for i in range(3):w(OBS+i*4,OBJS+i*4);w(OBJS+i*4,OVT);w(DOBS+i*4,DOBJS+i*4);w(DOBJS+i*4,DVT)
def snapshot():
 return dict(busy=by(CORE+0x406),status400=si(CORE+0x400),word17a0=rd(CORE+0x17a0),word1904=rd(CORE+0x1904),definitionIndex=si(TX),boundTransaction=si(current_unit+0x358),binChanges=rd(current_unit+0x35c),unitBins=[dict(index=si(BINS+i*12),amount=si(BINS+i*12+4),capacity=si(BINS+i*12+8))for i in range(3)],actionRules=[si(BIND+i*44+4)for i in range(3)],deliveryRules=[dict(targetIndex=si(CACHE+i*8),instanceIndex=si(CACHE+i*8+4))for i in range(3)],ruleInstances=[si(RULELIST+i*4)for i in range(3)],unitState574=rd(UNITSTATE+UI*4),unitStamp584=rd(UNITSTAMP+UI*4),transactionStamp=rd(TXSTAMP+ID*4),ruleObserverCount=(rd(CORE+0x158)-rd(CORE+0x154))//4,deliveryObserverCount=(rd(CORE+0x208)-rd(CORE+0x204))//4,targets=[dict(sinkIndex=si(TARGETS+i*32),capacity=si(TARGETS+i*32+12),limit10=si(TARGETS+i*32+16))for i in range(3)],deferred=[dict(kind=rd(at),transaction=si(at+4),stamp=rd(at+8),ruleIndex=si(at+12),targetUnit=si(at+16),targetStamp=rd(at+20))for at in range(QUEUE,rd(CORE+0x1880),24)],writes=[*writes],calls=[*calls])
rng=random.Random(0x5df580);cases=[]
for i in range(384):
 indexes=[2,5,8];unitBins=[dict(index=key,amount=rng.choice([0,2,8,0x7fffffff]),capacity=rng.choice([3,10,0x7fffffff]))for key in indexes];txBins=[dict(index=rng.choice([2,5,8,13,-1]),amount=rng.choice([0,1,5,0x7fffffff]))for _ in range(rng.randrange(4))]
 source=dict(busy=5 if i%29==0 else 0,activeByte=i%11!=0,transferBytes=[rng.choice([0,1,7]),rng.choice([0,1])],actionRules=[-1,rng.choice([-1,1,2]),-1],targetIndices=[0,rng.choice([-1,1]),2],instanceIndices=[-1,rng.choice([-1,0,1]),-1],createdInstance=rng.choice([-1,1,2]),boundTransaction=rng.choice([-1,8]),binChanges=rng.choice([0,0xffffffff]),status400=0,unitBins=unitBins,transactionBins=txBins,indexMap={str(key):j for j,key in enumerate(indexes)if rng.randrange(5)},eligible=bool(i&1),ruleObservers=2 if i&2 else 0,deliveryObservers=2 if i&4 else 0,mutateObservers=bool(i&8),deliveryMutation=rng.choice(['none','transport','binding']),executeBound=rng.choice(['keep','clear','pending']),replaceUnit=i%13==0,changeTransactionStamp=bool(i&16),changeUnitState=bool(i&32),word17a0=rng.choice([0,5,0xffffffff]),word1904=rng.choice([0,5,0xffffffff]),executeWord17a0=rng.choice([0,8,0xffffffff]),suppressDeferredByte=1 if i%7==0 else 0,refreshCapacity=[rng.randrange(9)for _ in range(3)],refreshLimit=[rng.randrange(9)for _ in range(3)],failWriteAt=rng.choice([-1,0,2,4]))
 setup(source);allowed=run(0x5d6700,[ID,UI,RI]);eligibility=dict(result=allowed,state=snapshot())
 setup(source);result=run(0x5df580,[ID,UI,RI]);delivery=dict(result=result,state=snapshot())
 setup(source);run(0x5d4fe0,[UI,1]);refresh=snapshot()
 cases.append(dict(input=source,eligibility=eligibility,delivery=delivery,refresh=refresh))
result=dict(format=1,routines=['005d6700','005df580','005d4fe0','005db4f0','005db360','005d0740','005cce20','008f1980'],sourceCodeSha256=code_sha,sourceReadOnlySha256=data_sha,scope='Complete original core eligibility/delivery, sink-refresh control, journal and deferred-completion production bodies execute. Script definition lookup, rule instance allocation/eligibility/execution, observers, resource-index lookup, sink capacity/limit evaluation and stream writes are explicit owners. Resource additions, flag/order/generation gates, native command encoding and completion records execute unchanged. This is not normal-city scheduling, a complete worker journey, or a native heap-growth claim.',cases=cases)
text=json.dumps({**result,'cases':[]},indent=2).replace('"cases": []','"cases": [\n'+',\n'.join('    '+json.dumps(row,separators=(',',':'))for row in cases)+'\n  ]');a.out.write_text(text+'\n',encoding='utf-8',newline='\n');print('Captured',len(cases),'complete core eligibility/delivery/sink-refresh comparisons')
