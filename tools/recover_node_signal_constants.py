"""Publish only source-named signal constants from a verified original receipt."""
import argparse,hashlib,json,math,struct
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('receipt',type=Path);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);a=p.parse_args();raw=a.receipt.read_bytes();r=json.loads(raw)
exe='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39';addresses={'nodeSignalDefaultDuration':'00dfeb3c','nodeSignalDefaultSecondaryDuration':'00dfeb40','nodeSignalInitialElapsed':'00fe40b0','nodeSignalOccupiedMultiplier':'00dfedf4'}
if r.get('sourceExecutableSha256')!=exe or r.get('validatedLayoutCodeSha256')!=code or set(r['constants'])!=set(addresses):raise ValueError('Original signal receipt identity differs')
values={}
for name,address in addresses.items():
 row=r['constants'][name];v=row['floats']
 if row['sourceAddress']!=address or row['dataType']!='float32' or len(v)!=1 or not math.isfinite(v[0]) or struct.pack('<f',v[0]).hex()!=row['bytes']:raise ValueError('Original signal bytes differ')
 values[name]=v[0]
identity=dict(sourceExecutableSha256=exe,sourceCodeSha256=code,sourceReceiptSha256=hashlib.sha256(raw).hexdigest(),capturedUTC=r['capturedUTC'])
(a.root/'assets/traffic/node-signal-runtime.json').write_text(json.dumps(dict(format=1,**identity,fields=r['constants'],values=values),indent=2)+'\n',encoding='utf-8')
(a.root/'src/node-signal-runtime.js').write_text('// Named original signal words; provenance assets/traffic/node-signal-runtime.json.\nexport const nativeNodeSignalSource=Object.freeze('+json.dumps(identity,separators=(',',':'))+');\n'+'\n'.join('export const '+key+'='+json.dumps(value)+';'for key,value in values.items())+'\n',encoding='utf-8');print('Published4 exact source signal constants')
