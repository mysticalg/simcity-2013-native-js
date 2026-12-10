"""Generate transport inputs from the bounded48-byte original module receipt."""
import argparse,hashlib,json,math,struct
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--capture',type=Path,required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]);a=p.parse_args()
raw=a.capture.read_bytes();capture=json.loads(raw);exe='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if capture.get('sourceExecutableSha256')!=exe or capture.get('validatedLayoutCodeSha256')!=code or capture.get('sections')!=[]:raise ValueError('Unsupported original bounded capture')
fields={};values={}
for name,address,count,kind,owner in[
 ('carLaneChangeOrigin','00fe5ce8',3,'float32','0071f860'),('carLaneChangeDirection','00fe5e58',3,'float32','0071f860/00ca23f0'),('carLaneChangeLateral','00fe5e84',3,'float32','0071f860/00ca2370'),
 ('pedestrianLookaheadFactor','00e01600',1,'float32','0073cd30'),('pedestrianPairClearanceFactor','00e015d4',1,'float32','00736c50'),('pedestrianAngularDistributionSelector','00fe5f70',1,'uint32','00737090')]:
 row=capture['constants'][name];data=bytes.fromhex(row['bytes'])
 if row['sourceAddress']!=address or row['dataType']!=kind or len(data)!=count*4:raise ValueError('Original field layout differs: '+name)
 decoded=list(struct.unpack('<'+('I'if kind=='uint32'else'f')*count,data))
 if not all(math.isfinite(n)for n in decoded):raise ValueError('Nonfinite original transport setting')
 values[name]=decoded if count>1 else decoded[0];fields[name]={'sourceAddress':address,'bytes':data.hex(),'dataType':kind,'owner':owner}
source={'sourceExecutableSha256':exe,'sourceCodeSha256':code,'sourceReceiptSha256':hashlib.sha256(raw).hexdigest(),'capturedUTC':capture['capturedUTC']}
asset={'format':1,'role':'original-transport-branch-runtime',**source,'capturedBytes':48,'fields':fields,'values':values}
target=a.out/'assets/traffic/transport-branch-runtime.json';target.parent.mkdir(parents=True,exist_ok=True);target.write_text(json.dumps(asset,indent=2,allow_nan=False)+'\n',encoding='utf-8')
js='//Actual48-byte original transport capture; see assets/traffic/transport-branch-runtime.json.\nexport const nativeTransportBranchSource=Object.freeze('+json.dumps(source,separators=(',',':'))+');\n'
for name,value in values.items():js+='export const '+name+'='+('Object.freeze('+json.dumps(value)+')'if isinstance(value,list)else json.dumps(value))+';\n'
js+='export const carLaneChangeBasis=Object.freeze({origin:carLaneChangeOrigin,direction:carLaneChangeDirection,lateral:carLaneChangeLateral});\n'
(a.out/'src/transport-branch-runtime.js').write_text(js,encoding='utf-8',newline='\n');print('Generated original transport48-byte runtime inputs')
