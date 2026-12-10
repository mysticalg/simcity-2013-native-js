"""Publish source-named Unit road anchor constants from the pinned receipt/executable."""
import argparse,hashlib,json,math,struct
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('receipt',type=Path);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);a=p.parse_args()
raw=a.receipt.read_bytes();r=json.loads(raw)
exe_sha='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';code_sha='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
if r.get('sourceExecutableSha256')!=exe_sha or r.get('validatedLayoutCodeSha256')!=code_sha or set(r['constants'])!={'unitSourceAnchorOrigin'}:raise ValueError('Original source identity/anchor coverage differs')
origin=r['constants']['unitSourceAnchorOrigin'];numbers=origin['floats']
if origin['sourceAddress']!='00feb658' or origin['dataType']!='float32' or len(numbers)!=3 or not all(math.isfinite(n) for n in numbers) or struct.pack('<3f',*numbers).hex()!=origin['bytes']:raise ValueError('Original source anchor bytes differ')
exe=Path(r['modulePath']).read_bytes()
if hashlib.sha256(exe).hexdigest()!=exe_sha:raise ValueError('Original executable differs')
fields={'unitSourceAnchorOrigin':origin};values={'unitSourceAnchorOrigin':numbers}
for name,address,expected in [('unitSourceBoundsDefaultScale',0xd84cdc,1.),('unitSourceProjectionDistanceSquaredThreshold',0xd851a8,struct.unpack('<f',bytes.fromhex('cdcccc3d'))[0])]:
 offset=9356800+address-0xcee000;data=exe[offset:offset+4];value=struct.unpack('<f',data)[0]
 if value!=expected:raise ValueError('Original read-only anchor constant differs')
 fields[name]=dict(sourceAddress=f'{address:08x}',sourceFileOffset=offset,dataType='float32',bytes=data.hex(),floats=[value]);values[name]=value
identity=dict(sourceExecutableSha256=exe_sha,sourceCodeSha256=code_sha,sourceReceiptSha256=hashlib.sha256(raw).hexdigest(),capturedUTC=r['capturedUTC'])
(a.root/'assets/traffic/worker-anchor-runtime.json').write_text(json.dumps(dict(format=1,**identity,fields=fields,values=values),indent=2)+'\n',encoding='utf-8')
lines=['// Source-named007AD500 anchor/defaults; provenance assets/traffic/worker-anchor-runtime.json.','export const nativeWorkerAnchorSource=Object.freeze('+json.dumps(identity,separators=(',',':'))+');']
for name,value in values.items():
 literal=json.dumps(value,separators=(',',':'));lines.append('export const '+name+'='+('Object.freeze('+literal+')' if isinstance(value,list) else literal)+';')
(a.root/'src/worker-anchor-runtime.js').write_text('\n'.join(lines)+'\n',encoding='utf-8');print('Published3 source-named Unit anchor constants')
