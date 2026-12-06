"""Admit only the six named, source-bound constants from a read-only capture."""
import argparse,hashlib,json,math,struct
from pathlib import Path
EXPECTED='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
FIELDS={'roadDefaultBasis':('00e0750c',3),'roadAnglePeriod':('00e074fc',1),'vehicleOrientationReference':('00e01000',3),'vehicleVerticalFallback':('00e00fe8',3),'graphInitializerVector':('00df8bf4',3),'graphRetirementVector':('00fde540',3)}
def recover(folder,root):
 receipt=json.loads((folder/'simcity-runtime-constants.json').read_text())
 if receipt['sourceExecutableSha256']!=EXPECTED:raise ValueError('Unsupported original executable')
 sections={row['section']:row for row in receipt['sections']}
 for name in ['.text','.rdata']:
  row=sections[name];raw=(folder/row['file']).read_bytes()
  if len(raw)!=row['bytes']or hashlib.sha256(raw).hexdigest()!=row['sha256']:raise ValueError('Captured module section hash differs')
 if sections['.text']['sha256']!=CODE:raise ValueError('Captured code differs from the translated routines')
 values={};source={}
 for name,(address,count)in FIELDS.items():
  row=receipt['constants'][name];raw=bytes.fromhex(row['bytes'])
  if row['sourceAddress']!=address or len(raw)!=count*4:raise ValueError('Named runtime field bounds differ')
  numbers=list(struct.unpack('<'+'f'*count,raw))
  if not all(math.isfinite(n)for n in numbers):raise ValueError('A required runtime vector is nonfinite')
  values[name]=numbers[0]if count==1 else numbers;source[name]={'address':address,'bytes':raw.hex()}
 if values['roadAnglePeriod']<=0:raise ValueError('Invalid original angular period')
 document={'format':1,'sourceExecutableSha256':EXPECTED,'sourceCodeSha256':CODE,'capturedUTC':receipt['capturedUTC'],'fields':source,'values':values,'scope':'Six original module constants only. No actor state, whole-process snapshot, live gesture parity or departure/arrival claim.'}
 (root/'assets/rules/native-runtime-source.json').write_text(json.dumps(document,indent=2)+'\n',encoding='utf-8')
 lines=['// Values recovered from original module memory; see assets/rules/native-runtime-source.json.']
 for name,value in values.items():
  expression=json.dumps(value,separators=(',',':'));expression='Object.freeze('+expression+')'if isinstance(value,list)else expression
  lines.append('export const '+name+' = '+expression+';')
 (root/'src/native-runtime-constants.js').write_text('\n'.join(lines)+'\n',encoding='utf-8')
 return document
if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--capture',type=Path,required=True);args=parser.parse_args();recover(args.capture,Path(__file__).resolve().parents[1]);print('Recovered six verified original runtime fields.')
