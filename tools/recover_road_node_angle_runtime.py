"""Publish source-validated road angle/sentinel named records only."""
import argparse,json,hashlib,struct
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--angles',type=Path,required=True);p.add_argument('--sentinels',type=Path,required=True);p.add_argument('--turn',type=Path,required=True);a=p.parse_args();root=Path(__file__).resolve().parents[1]
values={};receipts=[];fields={}
for source,kind in[(a.angles,'f'),(a.sentinels,'i'),(a.turn,'f')]:
 raw=source.read_bytes();r=json.loads(raw)
 if r['sourceExecutableSha256']!='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'or r['validatedLayoutCodeSha256']!='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39':raise ValueError('Unsupported original road node runtime capture')
 receipts.append({'sha256':hashlib.sha256(raw).hexdigest(),'capturedUTC':r['capturedUTC']})
 for name,row in r['constants'].items():
  data=bytes.fromhex(row['bytes']);number=struct.unpack('<'+kind,data)[0]
  if len(data)!=4:raise ValueError('Expected one exact named source word')
  values[name]=number;fields[name]=row
asset={'format':1,'sourceExecutableSha256':r['sourceExecutableSha256'],'sourceCodeSha256':r['validatedLayoutCodeSha256'],'receipts':receipts,'fields':fields,'values':values}
(root/'assets/traffic/road-node-angle-runtime.json').write_text(json.dumps(asset,indent=2)+'\n',encoding='utf-8',newline='\n')
lines=['// Named original runtime words; provenance assets/traffic/road-node-angle-runtime.json.']+[f'export const {name}={json.dumps(number)};'for name,number in values.items()]
(root/'src/road-node-angle-runtime.js').write_text('\n'.join(lines)+'\n',encoding='utf-8',newline='\n');print('Published',len(values),'source-validated road node angle/sentinel words')
