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
 out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();r=recover(a.receipt,a.out);print('Verified original Vehicle table:',len(r['virtualTable']['methods']),'methods')
