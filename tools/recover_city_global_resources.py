"""Collect explicit global dependencies of the recovered native citizen paths.

Uses already-recovered original records and their property-key substitutions;
does not invent a complete global state or infer missing runtime amounts.
"""
from pathlib import Path
import hashlib,json

root=Path(__file__).resolve().parents[1]/'assets'
names=['residential-create','residential-construction','regional-population','home-completion','worker-registrations','worker-arrivals','commuters']
sources={};resources=set();selectors=set();profiles=[]
for name in names:
    path=root/'rules'/f'{name}.json';raw=path.read_bytes();program=json.loads(raw)
    sources[f'rules/{name}.json']=hashlib.sha256(raw).hexdigest()
    resources.update(program.get('globalResources',[]))
    profiles.extend(row for row in program.get('assets',{}).values()if isinstance(row,dict)and'keyProperties'in row)
    for rule in program['rules'].values():
        resources.update(row['resource']for row in rule['scopes']['global'])
        resources.update(row['sourceResource']for row in rule.get('fromBinOperations',[])if row['sourceScopeIndex']==3)
        selectors.update(row['property']for row in rule.get('propertyOperations',[])if row['opId']==14)
for selector in selectors:
    for profile in profiles:
        value=profile['keyProperties'].get(f'{selector:08x}')
        if value:resources.add(value[0])
raw=(root/'rules/global-bins.json').read_bytes();definitions=json.loads(raw)
sources['rules/global-bins.json']=hashlib.sha256(raw).hexdigest()
for resource in resources:
    if not isinstance(resource,int)or not 0<=resource<=0xffffffff:raise ValueError('Invalid original global dependency')
    rows=definitions['resources'].get(f'{resource:08x}')
    if not rows or len({(row['capacity'],row['amount'])for row in rows})!=1:raise ValueError(f'Missing/ambiguous global declaration {resource:08x}')
sites=[]
for folder in ['cape-trinity','sunrunner-bay','whitewater-valley']:
    region=json.loads((root/'regions'/folder/'region.json').read_text(encoding='utf-8'))
    for site in region['sites']:
        file=f"regions/{folder}/{site['initialGlobals']}";raw=(root/file).read_bytes();bootstrap=json.loads(raw)
        for resource in resources:
            key=f'{resource:08x}';amount=bootstrap['amounts'].get(key);capacity=definitions['resources'][key][0]['capacity']
            if not isinstance(amount,int)or not 0<=amount<=capacity:raise ValueError(f'Missing/out-of-range {file}:{key}')
        sites.append(dict(key=f"{region['template']}:{site['uid']}",file=file,sha256=hashlib.sha256(raw).hexdigest(),sourceSha256=bootstrap['source']['decompressedSha256']))
result=dict(format=1,resources=sorted(resources),sources=sources,sites=sites,limitations=[
    'Selected original creation, construction, regional immigration, residential intake, worker registration/departure/arrival dependencies only; not a complete native global registry.',
    'Site bootstrap amounts initialize fresh native state only. They do not describe an existing developed browser city.',
    'This catalogue establishes ownership requirements, not invocation timing, construction completion, incoming residents or rendered journeys.'])
output=root/'rules/city-global-resources.json';output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
print(f'Recovered {len(resources)} explicit global resources across {len(sites)} original sites')
