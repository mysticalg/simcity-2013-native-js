"""Admit three exact walker constructor/ordinary-scene ranges from the28byte receipt."""
import argparse,hashlib,json,math,struct
from pathlib import Path
EXE='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
FIELDS={'pedestrianActorSourceReference':('00e013c4','I',2,'00737560'),'pedestrianActorInitialMotion':('00fe5f80','f',2,'00737560'),'pedestrianSceneZeroReference':('00fe5f88','f',3,'00737560/0073da40')}
MOTION_FIELDS={'pedestrianLateralWidthSpan':('00fe5f74','f',2,'0073fb50'),'pedestrianPoseTangentAxis':('00e01400','f',3,'00741e40'),'pedestrianPoseFallbackTangent':('00e013e8','f',3,'00741e40')}
def recover(receipt,output,module,motion_receipt):
 raw=receipt.read_bytes();source=json.loads(raw)
 if source.get('sourceExecutableSha256')!=EXE or source.get('validatedLayoutCodeSha256')!=CODE:raise ValueError('Unsupported original pedestrian runtime source')
 motion_raw=motion_receipt.read_bytes();motion=json.loads(motion_raw)
 if motion.get('sourceExecutableSha256')!=EXE or motion.get('validatedLayoutCodeSha256')!=CODE:raise ValueError('Unsupported original pedestrian motion source')
 fields={};values={}
 for name,(address,kind,count,owner)in{**FIELDS,**MOTION_FIELDS}.items():
  row=(source if name in FIELDS else motion)['constants'][name];data=bytes.fromhex(row['bytes'])
  if row['sourceAddress']!=address or len(data)!=count*4:raise ValueError('Pedestrian constant address/length differs: '+name)
  value=list(struct.unpack('<'+kind*count,data))
  if kind=='f'and not all(math.isfinite(n)for n in value):raise ValueError('Nonfinite pedestrian runtime field')
  fields[name]={'sourceAddress':address,'bytes':data.hex(),'type':'Float32'if kind=='f'else'UInt32','owner':owner};values[name]=value
 metadata={'sourceReceiptSha256':hashlib.sha256(raw).hexdigest(),'sourceExecutableSha256':EXE,'sourceCodeSha256':CODE,'capturedUTC':source['capturedUTC'],'pid':source['pid'],'motionReceiptSha256':hashlib.sha256(motion_raw).hexdigest(),'motionCapturedUTC':motion['capturedUTC'],'motionPid':motion['pid']}
 result={'format':1,**metadata,'fields':fields,'values':values,'scope':'Six exact named walker module ranges,60bytes in the separate28byte actor and32byte motion receipts. No heap allocation contents or absent runtime values inferred.'}
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8',newline='\n')
 lines=['// Exact bounded original walker capture; see assets/traffic/pedestrian-runtime.json.','export const nativePedestrianRuntimeSource=Object.freeze('+json.dumps(metadata,separators=(',',':'))+');']
 for name,value in values.items():lines.append('export const '+name+'=Object.freeze('+json.dumps(value,separators=(',',':'))+');')
 module.write_text('\n'.join(lines)+'\n',encoding='utf8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',type=Path,required=True);p.add_argument('--motion-receipt',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/pedestrian-runtime.json');p.add_argument('--module',type=Path,default=Path(__file__).resolve().parents[1]/'src/pedestrian-runtime.js');a=p.parse_args();recover(a.receipt,a.out,a.module,a.motion_receipt);print('Admitted6 exact original pedestrian runtime constants')
