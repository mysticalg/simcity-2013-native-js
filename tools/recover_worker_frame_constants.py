"""Publish only source-named Unit connector/entry frame defaults."""
import argparse,hashlib,json,struct,math
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('receipt',type=Path);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);a=p.parse_args()
raw=a.receipt.read_bytes();r=json.loads(raw)
if r.get('sourceExecutableSha256')!='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'or r.get('validatedLayoutCodeSha256')!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39':raise ValueError('Original source identity differs')
expected={'unitEntryOrigin':('00fe40bc',3),'unitEntryAxes':('00dfebe8',9)};values={}
if set(r['constants'])!=set(expected):raise ValueError('Original named Unit frame coverage differs')
for name,(address,count)in expected.items():
 row=r['constants'][name];numbers=row['floats']
 if row['sourceAddress']!=address or row['dataType']!='float32'or len(numbers)!=count or not all(math.isfinite(n)for n in numbers)or struct.pack('<'+'f'*count,*numbers).hex()!=row['bytes']:raise ValueError('Original named Unit frame bytes differ')
 values[name]=numbers
identity=dict(sourceExecutableSha256=r['sourceExecutableSha256'],sourceCodeSha256=r['validatedLayoutCodeSha256'],sourceReceiptSha256=hashlib.sha256(raw).hexdigest(),capturedUTC=r['capturedUTC'])
(a.root/'assets/traffic/worker-frame-runtime.json').write_text(json.dumps(dict(format=1,**identity,fields=r['constants'],values=values),indent=2)+'\n',encoding='utf-8')
lines=['// Exact006C53C0 inputs; provenance assets/traffic/worker-frame-runtime.json.','export const nativeWorkerFrameSource=Object.freeze('+json.dumps(identity,separators=(',',':'))+');']
for name,value in values.items():lines.append('export const '+name+'=Object.freeze('+json.dumps(value,separators=(',',':'))+');')
(a.root/'src/worker-frame-runtime.js').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print('Published2 source-named worker frame defaults')
