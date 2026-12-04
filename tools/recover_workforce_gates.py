"""Retain necessary worker-admission flag conditions; do not grant admission."""
import hashlib,json
from pathlib import Path
from recover_destinations import recover as destinations

def attach_workforce(runtime,root,engine_raw):
 data=destinations(root,None)
 if data['departureSource']['sha256']!=hashlib.sha256(engine_raw).hexdigest():raise ValueError('Refresh commuter recovery after installation changes')
 profiles={};evidence={}
 for identity in runtime['units']:
  bindings=[row for row in data['bindings'][identity] if row['bundle']=='30645625']
  if not bindings:continue
  rows=[data['sinks'][row['sink']]['flagTests'] for row in bindings]
  common=set((row['bit'],row['value']) for row in rows[0])
  for row in rows[1:]:common.intersection_update((test['bit'],test['value']) for test in row)
  if (runtime['flags']['OpenForBusiness'],True) not in common:raise ValueError('Closing no longer rejects every worker entry')
  profiles[identity]={'workerSinkCount':len(bindings),'commonFlags':[{'bit':bit,'value':value} for bit,value in sorted(common)]}
  evidence[identity]={'bindings':bindings,'sinks':{row['sink']:data['sinks'][row['sink']] for row in bindings}}
 if profiles.get('b5923139-a8a8d19e',{}).get('workerSinkCount')!=6:raise ValueError('Changed original wind utility workforce binding')
 runtime['workforce']={'format':1,'profiles':profiles}
 base=Path(__file__).resolve().parents[1]
 (base/'assets/rules/workforce-gates-source.json').write_text(json.dumps({'format':1,'source':data['departureSource'],'profiles':profiles,'evidence':evidence,'propertySources':data['sources'],'limitations':['A known mismatch to a condition shared by every bound worker entry proves rejection.','Matching known flags is not full admission: other flags, bin capacity, transport and path state remain unresolved.','Open job capacity is still an estimate, not dispatched workers or actual employment.']},indent=2)+'\n',encoding='utf-8',newline='\n')
