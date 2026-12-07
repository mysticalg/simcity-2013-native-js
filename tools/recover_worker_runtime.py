"""Admit only the named worker-constructor constants in the bounded receipt."""
import argparse,hashlib,json,math,struct
from pathlib import Path
EXE='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
FIELDS={
 'commonAgentInitialPosition':('01043900','f',3,'00c276d0'),
 'commonAgentInitialDirection':('00e4e3dc','f',3,'00c276d0'),
 'carActorSourceReference':('00e00fc4','I',2,'00725fa0/00725790'),
 'carActorConstructorRouteOrigin':('00fe5ce8','f',3,'00725fa0'),
 'carActorResetRouteOrigin':('00fe35e8','f',3,'006b6b40/00725790'),
 'carPrivateQueueResetReference':('00e0b6b4','I',2,'0083c4d0'),
 'coreTransactionResetPosition':('00fe0550','f',3,'006172f0/005e1eb0/00624030'),
 'invalidTransactionReference':('00df7d5c','I',2,'0089ec70'),
}
def recover(receipt,output,module):
 raw=receipt.read_bytes();source=json.loads(raw)
 if source.get('sourceExecutableSha256')!=EXE or source.get('validatedLayoutCodeSha256')!=CODE:raise ValueError('Unsupported original worker runtime source')
 fields={};values={}
 for name,(address,kind,count,owner)in FIELDS.items():
  row=source['constants']['vehicleSceneZeroReference'if name=='carActorConstructorRouteOrigin'else name];data=bytes.fromhex(row['bytes'])
  if row['sourceAddress']!=address or len(data)!=count*4:raise ValueError('Worker constant address/length differs: '+name)
  value=list(struct.unpack('<'+kind*count,data))
  if kind=='f'and not all(math.isfinite(n)for n in value):raise ValueError('Nonfinite worker constructor constant')
  fields[name]={'sourceAddress':address,'bytes':data.hex(),'type':'Float32'if kind=='f'else'UInt32','owner':owner};values[name]=value
 metadata={'sourceReceiptSha256':hashlib.sha256(raw).hexdigest(),'sourceExecutableSha256':EXE,'sourceCodeSha256':CODE,'capturedUTC':source['capturedUTC'],'pid':source['pid']}
 result={'format':1,**metadata,'fields':fields,'values':values,'scope':'Eight exact constructor/reset inputs from the source-pinned224-byte receipt; no heap allocation contents or resource-index size inferred.'}
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8',newline='\n')
 lines=['// Exact bounded original constructor/reset capture; see assets/traffic/worker-runtime.json.','export const nativeWorkerRuntimeSource=Object.freeze('+json.dumps(metadata,separators=(',',':'))+');']
 for name,value in values.items():lines.append('export const '+name+'=Object.freeze('+json.dumps(value,separators=(',',':'))+');')
 module.write_text('\n'.join(lines)+'\n',encoding='utf8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/worker-runtime.json');p.add_argument('--module',type=Path,default=Path(__file__).resolve().parents[1]/'src/worker-runtime.js');a=p.parse_args();recover(a.receipt,a.out,a.module);print('Admitted8 exact original worker constructor/reset constants')
