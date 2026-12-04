"""Read original road drawing endpoint and junction constants from the installed executable."""
import argparse,hashlib,json,struct
from pathlib import Path
EXPECTED='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35'
def recover(executable,out):
 raw=executable.read_bytes();sha=hashlib.sha256(raw).hexdigest()
 if sha!=EXPECTED:raise ValueError('Unsupported source executable; recheck constant addresses before recovery')
 addresses={'minimumParameter':0xd851a8,'maximumParameter':0xd2dd64,'maximumDistanceSquared':0xd84cdc,'normalizationEpsilon':0xcf8cd0,'secondaryThreshold':0xd851a8}
 rows={name:{'address':f'{address:08x}','fileOffset':9356800+address-0xcee000,'value':struct.unpack_from('<f',raw,9356800+address-0xcee000)[0]}for name,address in addresses.items()}
 result={'format':1,'executableSha256':sha,'routine':'007c9cb0','constants':rows,'limitations':['Default orientation, road-style width resolution, query mask and accelerated lookup are runtime inputs, not inferred constants.']};out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--executable',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();recover(a.executable,a.out)
