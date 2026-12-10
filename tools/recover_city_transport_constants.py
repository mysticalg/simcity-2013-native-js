"""Publish only named numeric constants from a source-validated read-only receipt."""
import argparse,hashlib,json,math,struct
from pathlib import Path

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('receipt',type=Path)
parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1])
args=parser.parse_args()
raw=args.receipt.read_bytes();receipt=json.loads(raw)
if receipt.get('sourceExecutableSha256')!='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35' or receipt.get('validatedLayoutCodeSha256')!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39':raise ValueError('Original source identity differs')
lengths={'unitNormalizedInitialPosition':2,'coreTargetInitialPosition':3,'pedestrianStopProbability':1,'pedestrianLateralJitterScale':1,
 'roadNodeFrameCandidate0':3,'roadNodeFrameCandidate1':3,'roadNodeFrameCandidate2':3,'roadNodeFrameFallbackNormal':1,
 'roadNodeFrameFallbackReferenceXZ':1,'roadNodeFrameFallbackReferenceY':1,'roadNodeDefaultAngle':1,'roadNodeHalfAngle':1,
 'roadNodeAnglePeriod':1,'roadNodeEmptyCurve':4,'roadNodeCornerEmptyCurve':4,'roadNodeCornerRotationAxis':3,
 'roadNodeCornerReferenceVector':3,'roadNodeLaneAngleThreshold':1,'roadNodeLaneHalfPeriod':1}
if set(receipt['constants'])!=set(lengths):raise ValueError('Named constant coverage differs')
values={}
for name,count in lengths.items():
 row=receipt['constants'][name];numbers=row['floats']
 if row['dataType']!='float32' or len(numbers)!=count or not all(math.isfinite(n) for n in numbers) or struct.pack('<'+'f'*count,*numbers).hex()!=row['bytes']:raise ValueError('Constant bytes differ: '+name)
 values[name]=numbers[0] if count==1 else numbers
source={'format':1,'sourceExecutableSha256':receipt['sourceExecutableSha256'],'sourceCodeSha256':receipt['validatedLayoutCodeSha256'],
 'sourceReceiptSha256':hashlib.sha256(raw).hexdigest(),'capturedUTC':receipt['capturedUTC'],'fields':receipt['constants'],'values':values}
(args.root/'assets/traffic/city-transport-runtime.json').write_text(json.dumps(source,indent=2)+'\n',encoding='utf-8')
identity={key:source[key] for key in ['sourceExecutableSha256','sourceCodeSha256','sourceReceiptSha256','capturedUTC']}
lines=['// Named original runtime constants; see assets/traffic/city-transport-runtime.json.',
 'export const nativeCityTransportRuntimeSource=Object.freeze('+json.dumps(identity,separators=(',',':'))+');']
for name,value in values.items():
 literal=json.dumps(value,separators=(',',':'))
 lines.append('export const '+name+'='+('Object.freeze('+literal+')' if isinstance(value,list) else literal)+';')
(args.root/'src/city-transport-runtime.js').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print('Published '+str(len(values))+' named source-bound transport constants')
