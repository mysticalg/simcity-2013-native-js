"""Admit source-pinned ordinary walker movement/force tuning from exact56byte receipt."""
import argparse,hashlib,json,math,struct
from pathlib import Path
EXE='4e5f136a7bf58a52c4b97ed9c9a615a118d4a696e13aa8caa6a0a51fd4516d35';CODE='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'
FIELDS={'pedestrianInitialMotionRanges':('00e01270','f',4),'pedestrianMotionResponse':('00e01284','f',1),'pedestrianNeighborBoundaryFactors':('00e012b4','f',4),'pedestrianClearanceInterval':('00e013b8','f',2),'pedestrianMaxNeighbors':('00e013c0','i',1),'pedestrianSearchWindow':('00fe61b4','i',1),'pedestrianLaneAvoidanceScale':('00e01610','f',1)}
def recover(receipt,output,module):
 raw=receipt.read_bytes();source=json.loads(raw)
 if source.get('sourceExecutableSha256')!=EXE or source.get('validatedLayoutCodeSha256')!=CODE:raise ValueError('Unsupported original pedestrian tuning source')
 fields={};values={}
 for name,(address,kind,count)in FIELDS.items():
  row=source['constants'][name];data=bytes.fromhex(row['bytes'])
  if row['sourceAddress']!=address or len(data)!=count*4:raise ValueError('Pedestrian tuning address/length differs:'+name)
  value=list(struct.unpack('<'+kind*count,data))
  if kind=='f'and not all(math.isfinite(n)for n in value):raise ValueError('Nonfinite original pedestrian tuning')
  fields[name]={'sourceAddress':address,'bytes':data.hex(),'type':'Float32'if kind=='f'else'Int32','purpose':row['purpose']};values[name]=value
 ranges=values['pedestrianInitialMotionRanges'];forces=values['pedestrianNeighborBoundaryFactors'];clearance=values['pedestrianClearanceInterval']
 tuning=dict(changeTimingRange=ranges[:2],speedRange=ranges[2:],responseTime=values['pedestrianMotionResponse'][0],neighborGain=forces[0],neighborRadius=forces[1],neighborInnerGain=forces[2],boundaryGain=forces[3],clearance=clearance[0],minimumInterval=clearance[1],maxNeighbors=values['pedestrianMaxNeighbors'][0],searchWindow=values['pedestrianSearchWindow'][0],laneAvoidanceScale=values['pedestrianLaneAvoidanceScale'][0])
 metadata={'sourceReceiptSha256':hashlib.sha256(raw).hexdigest(),'sourceExecutableSha256':EXE,'sourceCodeSha256':CODE,'capturedUTC':source['capturedUTC'],'pid':source['pid']}
 result={'format':1,**metadata,'fields':fields,'values':values,'ordinaryTuning':tuning,'scope':'Seven exact ranges(56bytes) of ordinary walker default profile timing/speed and shared neighbor/boundary force tuning. Alternate subtype/mode tables are not claimed.'}
 output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf8',newline='\n')
 lines=['// Actual56byte original ordinary-walker capture; see assets/traffic/pedestrian-tuning.json.','export const nativePedestrianTuningSource=Object.freeze('+json.dumps(metadata,separators=(',',':'))+');']
 for key in ['changeTimingRange','speedRange']:tuning[key]='Object.freeze('+json.dumps(tuning[key],separators=(',',':'))+')'
 obj=json.dumps(tuning,separators=(',',':'))
 for key in ['changeTimingRange','speedRange']:obj=obj.replace(json.dumps(tuning[key]),tuning[key])
 lines.append('export const nativePedestrianOrdinaryTuning=Object.freeze('+obj+');');module.write_text('\n'.join(lines)+'\n',encoding='utf8',newline='\n');return result
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--receipt',required=True,type=Path);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/pedestrian-tuning.json');p.add_argument('--module',type=Path,default=Path(__file__).resolve().parents[1]/'src/pedestrian-tuning.js');a=p.parse_args();recover(a.receipt,a.out,a.module);print('Admitted7 source-pinned ordinary pedestrian tuning ranges')
