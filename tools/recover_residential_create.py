"""Recover installed residential slot-1 creation registrations, not move-in events."""
from pathlib import Path
import argparse,hashlib,json
from dbpf import Package
from properties import props
from erz import Erz

CODE_SHA='d187c19201972abebcaa2fa5d8e38263d7a0b0fc3b6803d646636afb14c49d39'

def recover(game,repository,native_code,output):
    code=native_code.read_bytes()
    if hashlib.sha256(code).hexdigest()!=CODE_SHA:raise ValueError('Unvalidated native creation implementation')
    latest=max((game/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packages=[Package(latest),Package(game/'SimCityData/SimCity_Game.package'),Package(game/'SimCityData/SimCity_Graphics.package'),Package(game/'SimCityData/SimCityDataEP1.package')];cache={};sources={}
    def flat(group,identity,seen=()):
        key=(0xb1b104,group,identity)
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic original residential property inheritance')
        package=next(p for p in packages if key in p.index);raw=package.get(key);value=props(raw,metadata=True)
        parent=value.get('00b2cccb',{}).get('value');base=flat(parent[2]or group,parent[0],seen+(key,))if parent else{}
        sources[':'.join(f'{x:08x}'for x in key)]=dict(package=package.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**value};return cache[key]
    assets={};roots=set();graphics_sets={};missing_graphics=set()
    def graphic(group,identity,required=True):
        key=f'{group:08x}:{identity:08x}'
        if not any((0xb1b104,group,identity)in p.index for p in packages):
            if required:raise ValueError('Missing actual residential graphics base '+key)
            missing_graphics.add(key);return None
        if key not in graphics_sets:graphics_sets[key]=dict(instance=identity,group=group,properties={k:r['value']for k,r in flat(group,identity).items()})
        return key
    for asset in json.loads((repository/'assets/catalog.json').read_text()):
        if asset['category']!='r':continue
        typed=flat(0x40e0c000,int(asset['unitId'],16));unit={k:r['value']for k,r in typed.items()}
        excluded={r[0]for r in unit.get('0a0209b2',[])};enabled=[]
        for field in ['0a0209a2','0a0209a3','0a0209a4','0a0209a5']:
            for ref in unit.get(field,[]):
                if ref[0]not in enabled and ref[0]not in excluded:enabled.append(ref[0])
        layers=[];registrations=[];can_create=[];flags=0
        for bundle,value in [(None,unit)]+[(i,{k:r['value']for k,r in flat(0x40e0c700,i).items()})for i in enabled]:
            initial=value.get('0a88d179');row=dict(bundle=f'{bundle:08x}'if bundle is not None else None,core=bundle is None,initialFlags=initial,creationRules=[f'{ref[0]:08x}'for ref in value.get('08327d49',[])],canCreateRules=[f'{ref[0]:08x}'for ref in value.get('08327d48',[])])
            if initial is not None:
                if any(not isinstance(bit,int)or not 0<=bit<64 for bit in initial):raise ValueError('Unsupported initial flag declaration')
                for bit in initial:flags|=1<<bit
            layer=len(layers);layers.append(row)
            for index,root in enumerate(row['creationRules']):
                registrations.append(dict(rule=root,layer=layer,index=index,bundle=row['bundle']));roots.add(int(root,16))
            for index,root in enumerate(row['canCreateRules']):
                can_create.append(dict(rule=root,layer=layer,index=index,bundle=row['bundle']));roots.add(int(root,16))
        reference=unit['08e17ed7'];base_graphics=graphic(reference[2],reference[0]);layout=graphics_sets[base_graphics]['properties'];view_keys=layout.get('0ca5cf4a',[]);aliases=layout.get('0ca5cf4b',[])
        for selector in [0x14e5cde1,0xebacef66]:
            index=next((i for i,alias in enumerate(aliases)if alias[0]==selector),None)
            view=view_keys[index]if index is not None and index<len(view_keys)else[selector,0,reference[2]]
            graphic(view[2]or reference[2],view[0],required=False)
        assets[asset['id']]=dict(unit=asset['unitId'],wealth=asset['wealth'],density=asset['density'],layers=layers,initialFlagsWords=[flags&0xffffffff,flags>>32],registrations=registrations,canCreateRegistrations=can_create,graphicsBase=base_graphics,floatProperties={k:r['value']for k,r in typed.items()if r['type']==13 and r['flags']&0x30==0},intProperties={k:r['value']for k,r in typed.items()if r['type']==9 and r['flags']&0x30==0},keyProperties={k:r['value']for k,r in typed.items()if r['type']==32 and r['flags']&0x30==0})
    compiled=packages[0].get((0x08068aeb,0x40800200,0x622b9cd7));engine=Erz(compiled);pending=list(roots);rules={}
    while pending:
        identity=pending.pop()
        if identity in (0,0xffffffff)or f'{identity:08x}'in rules:continue
        if len(rules)>=4096:raise ValueError('Original creation continuation graph exceeds bound')
        rule=engine.unit_rule(identity);rules[rule['id']]=rule;pending.extend(int(rule[k],16)for k in ['onSuccessRule','onFailRule'])
    globals=sorted({op['resource']for rule in rules.values()for op in rule['scopes']['global']}|{op['sourceResource']for rule in rules.values()for op in rule['fromBinOperations']if op['sourceScopeIndex']==3}|{asset['keyProperties'][f"{op['property']:08x}"][0]for asset in assets.values()for rule in rules.values()for op in rule['propertyOperations']if op['opId']==14 and f"{op['property']:08x}"in asset['keyProperties']})
    output.parent.mkdir(parents=True,exist_ok=True)
    result=dict(format=1,eventSlot=1,eventProperty='08327d49',initialFlagProperty='0a88d179',source=dict(package=latest.name,tgi='08068aeb:40800200:622b9cd7',sha256=hashlib.sha256(compiled).hexdigest()),nativeImplementation=dict(codeSha256=CODE_SHA,entryConstructor='0061f8e0',zeroInitialFlags=['0061f9d1','0061f9d7'],addBundle='00620df0',flagPropertyRead='00620ebd',flagOr=['00620ef3','00620ef9'],eventRegistrationLoop='00621094',appendEventRules='0061dfa0',copyEntryFlags=['00621fa4','00621fb0'],creationOwner='005e6540',slotZeroCall='005e6695',slotOneCall='005e66a3',eventDispatcher='005df240',singleRuleDispatcher='005df0e0',ruleExecutor='00620950',savedUnitReader='00622960',mapRegionSpecializer='00601180 op15 Int32 -> word14'),assets=assets,rules=dict(sorted(rules.items())),graphicsPropertySets=graphics_sets,missingGraphicsPropertySets=sorted(missing_graphics),globalResources=globals,sources=sources,limitations=['Slot-0/slot-1 registration and bounded continuation evidence, not full unit-creation scheduling or an automatic browser callback.','Ordered layers retain every source registration, including operations requiring event consumers, connected units, maps or other original runtime state.','The native entry begins with zero initial flags and ORs only actual 0A88D179 declarations before copying flags into the unit. Absence is retained separately in each layer.','Graphics properties come from the actual Unit08E17ED7 layout and 0CA5CF4A/B state aliases. Same-ID40E0C100 resource colors are not graphics-state properties.','Construction begins through its actual creation rule; Vacant becomes eligible through construction delivery, not the browser provisional grown timer.','ED171D40/43/42 are move-in intake roots, not creation roots, and must not run merely because a browser lot becomes grown.'])
    output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root',required=True,type=Path);p.add_argument('--repository',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--native-code',required=True,type=Path);p.add_argument('--output',required=True,type=Path);a=p.parse_args();r=recover(a.game_root,a.repository,a.native_code,a.output);print(json.dumps(dict(assets=len(r['assets']),roots=len({row['rule']for v in r['assets'].values()for row in v['registrations']}),rules=len(r['rules']),globalResources=len(r['globalResources']))))
