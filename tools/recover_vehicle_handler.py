"""Verify original Vehicle handler registration and position-output binding."""
import argparse,hashlib,json,struct
from pathlib import Path
SOURCE='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
def recover(receipt,out):
 metadata=json.loads(receipt.read_text(encoding='utf-8'));raw=Path(metadata['module']).read_bytes();codePath=Path(metadata['dump'])
 if not codePath.is_absolute() and not codePath.exists():codePath=receipt.resolve().parent/codePath.name
 code=codePath.read_bytes()
 if hashlib.sha256(raw).hexdigest()!=SOURCE or hashlib.sha256(code).hexdigest()!=CODE:raise ValueError('Unsupported Vehicle handler source')
 def at(address,size):return code[address-0x401000:address-0x401000+size]
 def call(address):
  if at(address,1)!=b'\xe8':raise ValueError('Original direct call changed')
  return address+5+struct.unpack('<i',at(address+1,4))[0]
 if at(0x635379,1)!=b'\x68' or struct.unpack('<I',at(0x63537a,4))[0]!=0x54abdf8c or call(0x63537f)!=0x734b00 or call(0x734b4d)!=0x733190 or at(0x7331cc,6)!=b'\xc7\x06\x84\x6b\xd2\x00':raise ValueError('Original handler registration or constructor changed')
 def rdata(address,size):return raw[9356800+address-0xcee000:9356800+address-0xcee000+size]
 if rdata(0xd21fa4,8)!=b'Vehicle\0':raise ValueError('Original handler label changed')
 methods=[]
 for slot in range(256):
  address=struct.unpack('<I',rdata(0xd26b84+slot*4,4))[0]
  if not 0x401000<=address<0xcee000:break
  methods.append({'slot':slot,'offset':slot*4,'function':f'{address:08x}'})
 if methods[0x74//4]['function']!='0083c940':raise ValueError('Original display-position binding changed')
 result={'format':1,'sourceExecutableSha256':SOURCE,'sourceCodeSha256':CODE,'registration':{'instruction':'00635379','handler':'54abdf8c','label':'Vehicle','labelAddress':'00d21fa4','factory':'00734b00','constructor':'00733190','allocationBytes':struct.unpack('<I',at(0x734b21,4))[0]},'virtualTable':{'address':'00d26b84','methods':methods},'displayPosition':{'methodOffset':0x74,'function':'0083c940','agentStride':0x5c,'agentPositionOffset':0x3c,'agentDirectionOffset':0x48,'shapeRecordStride':0x3c,'shapeRangeOffset':0x18,'droneHandler':'cad37bd0'},'limitations':['Static binding evidence plus isolated original position-output execution; movement scheduling, field producer semantics, route attachment and live agent state are not established by the method table.','Other method roles are unresolved and are not labelled as update, acceleration or lane-change functions without further evidence.']}
 if methods[0x94//4]['function']!='007368e0':raise ValueError('Original vehicle dispatcher binding changed')
 calls=[address for address in range(0x7368e0,0x736990)if at(address,1)==b'\xe8' and address+5+struct.unpack('<i',at(address+1,4))[0]==0x736080]
 if len(calls)!=1:raise ValueError('Original vehicle inner update call changed')
 result['updateDispatcher']={'methodOffset':0x94,'function':'007368e0','innerUpdate':'00736080','innerUpdateCallSite':f'{calls[0]:08x}','prepareMethodOffset':0xfc,'currentDeltaOffset':0x29c,'previousDeltaOffset':0x2a0,'maximumStep':{'address':'00d851a8','value':struct.unpack('<f',rdata(0xd851a8,4))[0]},'minimumRemainder':{'address':'00d26ab4','value':struct.unpack('<f',rdata(0xd26ab4,4))[0]},'limitations':'Raw native time units; schedule/reference tests supply explicit no-op prepare and motion consumers. No live movement is claimed.'}
 lane_calls={0x73452c:0x6c6810,0x73454f:0x6c6860,0x6c6843:0x6c4f50,0x6c6894:0x6c5060,0x733cd1:0x6c68e0,0x6c6905:0x6243d0,0x6c6975:0x6243d0}
 if any(call(site)!=target for site,target in lane_calls.items()):raise ValueError('Original vehicle lane distance call changed')
 result['laneDistance']={'laneUpdate':'007339e0','distanceLookup':'006c4f50','inverseLookup':'006c5060','curveTableBuilder':'006c68e0','curvePoint':'006243d0','sampleCount':10,'tableStride':0x50,'tableOffset':0xa0,'tableCountOffset':0x158,'parameterStep':{'address':'00d257d4','value':struct.unpack('<f',rdata(0xd257d4,4))[0]},'callSites':{f'{site:08x}':f'{target:08x}'for site,target in lane_calls.items()},'limitations':'Curve sampling and cursor arithmetic are verified separately on synthetic native state. Queue traversal, route decisions, lane transitions, arrival and live agent creation are not established by these helpers.'}
 integration_calls=[address for address in range(0x7339e0,0x734ab0)if at(address,1)==b'\xe8' and address+5+struct.unpack('<i',at(address+1,4))[0]==0x71db30]
 if len(integration_calls)!=1:raise ValueError('Original per-lane speed integration call changed')
 result['ordinaryLaneMotion']={'function':'007339e0','speedIntegration':'0071db30','speedIntegrationCallSite':f'{integration_calls[0]:08x}','verifiedRawFlags':[0,1,2,3],'stoppingThreshold':{'address':'00d852bc','value':struct.unpack('<f',rdata(0xd852bc,4))[0]},'agentProvider':'00728e30','commonRecordLifetimeOffset':0,'commonRecordElapsedOffset':0x58,'lanePreviousParameterOffset':0,'laneNextParameterOffset':4,'limitations':'Complete original lane-update executions are bounded to ordinary, valid, non-expiring records without endpoint overflow. Agent-pool lookup is an explicit provider. Other flags, expired stop countdowns, lane/route transitions and pose commit require additional original state.'}
 handoff_calls={0x72e4f5:0x720e90,0x72e52c:0x6c6810,0x72e54b:0x6c6860,0x72e570:0x720a60,0x72e5b9:0x7295e0,0x72e5df:0x72acd0,0x72e645:0x7294b0,0x72e663:0x7294b0,0x72e670:0x7295e0,0x72e69a:0x7270f0,0x720ab5:0x71e1e0,0x720ae5:0x71e1e0,0x720b39:0x71e1e0,0x720b81:0x71e1e0,0x720bc4:0x71e1e0,0x72716a:0x83cba0,0x727195:0x6382a0,0x72719c:0x684a30,0x7271c7:0x6382a0,0x7271ce:0x684a30,0x72ad40:0x71e1e0,0x72adaa:0x6cb190,0x72ade8:0x731ec0,0x72ae0f:0x6c6860,0x72ae32:0x7295e0,0x72ae5c:0x7270f0}
 if any(call(site)!=target for site,target in handoff_calls.items()):raise ValueError('Original road-handoff call graph changed')
 result['roadHandoff']={'function':'0072e4e0','laneChoice':'00720a60','cachedPathLookup':'0071e1e0','queueInsertion':'007270f0','advanceFurther':'0072acd0','routeShift':'007295e0','routeInitialization':'007294b0','curveTransitionPredicate':'006cb190','curveTransition':'00731ec0','sceneContextLookup':'0083cba0','sceneContextUpdate':'00684a30','cache':{'offset':0x9c,'rows':12,'rowBytes':4,'pathWordBytes':2,'transitionByteOffset':3},'queueRecordBytes':20,'laneChoiceMaximum':3,'pathProfileStride':0x38,'pathProfileStyleOffset':0x14,'styleStride':0x20,'styleLaneCountOffset':4,'pathStateStride':0x4c,'pathStateFlagsOffset':0x48,'graphPathLengthsOffset':0x90,'endFlagsClearMask':'01020400','callSites':{f'{site:08x}':f'{target:08x}'for site,target in handoff_calls.items()},'limitations':['Call bindings and execution fixtures use the exact captured executable. Raw transition and path-flag semantics are not assigned maneuver names.','Route refresh/extension, scene-context lookup/update and special curve entry require explicit native-compatible providers; no live traffic readiness is implied.','Queue fixture vectors are preallocated; original heap-growth policy is not claimed as ported.']}
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();r=recover(a.receipt,a.out);print('Verified original Vehicle table:',len(r['virtualTable']['methods']),'methods')
