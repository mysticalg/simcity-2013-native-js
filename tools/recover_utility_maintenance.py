"""Recover a bounded utility-maintenance program and global-key selector census."""
import hashlib,json
from pathlib import Path
from recover_maintenance import recover as maintenance_source
from recover_resource_init import recover as resource_init


def attach_maintenance(runtime,root,package,engine):
 base=Path(__file__).resolve().parents[1]
 evidence=maintenance_source(root,base/'assets/rules/maintenance-source.json');definitions=resource_init(root,None)
 globals=json.loads((base/'assets/rules/global-bins.json').read_text(encoding='utf-8'))
 observed=json.loads((base/'assets/regions/cape-trinity/1027-globals.json').read_text(encoding='utf-8'))
 if globals['source']['sha256']!=hashlib.sha256(package.path.read_bytes()).hexdigest():raise ValueError('Refresh global declarations after installation changes')
 census=[];unique=0
 for identity in engine.units:
  rule=engine.unit_rule(identity)
  for op in rule['propertyOperations']:
   if op['opId']!=14:continue
   scopes=[scope for scope in ['local','nearby','map','global'] if op['data16']<len(rule['scopes'][scope])]
   if 'global' not in scopes or (op['data8'],op['data32'],op['multiplier'],op['addend'])!=(0,0,1.0,0.0):raise ValueError('Changed global-key selector encoding')
   if scopes==['global']:unique+=1
   census.append([rule['id'],op['byteOffset'],op['data16'],scopes])
 if unique<90:raise ValueError('Insufficient unique global-key slot evidence')
 wanted={op['resource'] for rule in evidence['rules'].values() for op in rule['scopes']['global']}
 wanted.update(row['sourceResource'] for rule in evidence['rules'].values() for row in rule['fromBinOperations'] if row['sourceScopeIndex']==3)
 units={}
 for identity,asset in evidence['assets'].items():
  properties=asset['properties'];keys={key:properties[key]['value'] for key in ['0ad65f07','0cec98ab'] if properties[key]['present']}
  for value in keys.values():
   if len(value)!=3 or value[1:]!=[0,0]:raise ValueError('Unsupported typed maintenance resource key')
   wanted.add(value[0])
  layer=next(layer for layer in definitions['assets'][identity]['layers'] if layer['bundle']=='77612fd4')
  units[identity]={'definition':{'layers':[{'core':True,'declarations':[]},layer]},'floatProperties':{'09ae19d7':definitions['assets'][identity]['floatProperties']['09ae19d7']},'keyProperties':keys}
 declarations={}
 for identity in sorted(wanted):
  key=f'{identity:08x}';rows=globals['resources'][key]
  if len({(row['capacity'],row['amount']) for row in rows})!=1 or key not in observed['amounts']:raise ValueError('Missing/conflicting maintenance global state')
  declarations[key]={'resource':identity,'capacity':rows[0]['capacity'],'amount':observed['amounts'][key]}
 # Already-loaded economy.json supplies the three common budget continuations.
 budget={'3b785cde','7094d9a7','d11c328b'}
 runtime['maintenance']={'format':1,'sourceSha256':evidence['source']['sha256'],'resource':0xfbf3e9d3,'rules':{key:rule for key,rule in evidence['rules'].items() if key not in budget},'creationRoots':[f'{row[0]:08x}' for row in evidence['registrations']['08327d49']],'playerRoots':[f'{row[0]:08x}' for row in evidence['registrations']['0c614160']],'declarations':list(declarations.values()),'units':units}
 receipt={'source':evidence['source'],'keySelector':{'selector':14,'operations':len(census),'uniqueGlobalSlots':unique,'rows':census},'globalSources':{key:globals['resources'][key] for key in declarations},'bootstrapSha256':hashlib.sha256((base/'assets/regions/cape-trinity/1027-globals.json').read_bytes()).hexdigest(),'runtime':runtime['maintenance'],'limitations':['Global-key selector association and complete missing-key fallback are structural reconstruction, not a current-executable trace.','The utility maintenance amount is a projection from original rules and declared/observed bins, not the whole live global economy.','No other player-command providers, full lifecycle, job side effects or utility delivery are inferred.']}
 (base/'assets/rules/utility-maintenance-source.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n')
