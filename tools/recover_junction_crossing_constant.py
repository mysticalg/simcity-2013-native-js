"""Publish the exact named721460 Float from a verified original receipt."""
import argparse,hashlib,json,math,struct
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('receipt',type=Path);a=p.parse_args();raw=a.receipt.read_bytes();r=json.loads(raw);root=Path(__file__).resolve().parents[1]
exe='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';name='junctionCrossingAnglePeriod'
if r.get('sourceExecutableSha256')!=exe or r.get('validatedLayoutCodeSha256')!=code or set(r['constants'])!={name}:raise ValueError('Original crossing receipt identity differs')
row=r['constants'][name];v=row['floats']
if row['sourceAddress']!='00e00fd8' or row['dataType']!='float32' or len(v)!=1 or not math.isfinite(v[0]) or struct.pack('<f',v[0]).hex()!=row['bytes']:raise ValueError('Original crossing bytes differ')
identity=dict(sourceExecutableSha256=exe,sourceCodeSha256=code,sourceReceiptSha256=hashlib.sha256(raw).hexdigest(),capturedUTC=r['capturedUTC'])
(root/'assets/traffic/junction-crossing-runtime.json').write_text(json.dumps(dict(format=1,**identity,fields=r['constants'],values={name:v[0]}),indent=2)+'\n',encoding='utf-8',newline='\n')
(root/'src/junction-crossing-runtime.js').write_text('//Exact original721460 constant; provenance assets/traffic/junction-crossing-runtime.json.\nexport const nativeJunctionCrossingSource=Object.freeze('+json.dumps(identity,separators=(',',':'))+');\nexport const '+name+'='+json.dumps(v[0])+';\n',encoding='utf-8',newline='\n')
print('Published exact source crossing angle')
