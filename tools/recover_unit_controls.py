"""Recover original utility on/off player-rule bindings and the two rule bodies."""
import argparse,hashlib,json,re
from pathlib import Path
from dbpf import Package
from properties import props
from erz import Erz

def recover(root,out):
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packs=[Package(latest),Package(root/'SimCityData/SimCity_Game.package')];sources={};cache={}
    def flat(group,id,seen=()):
        key=(0xb1b104,group,id)
        if key in seen:raise ValueError('Cyclic original unit-control property')
        if key in cache:return cache[key]
        pack=next(p for p in packs if key in p.index);raw=pack.get(key);v=props(raw);parent=v.get('00b2cccb')
        base=flat(parent[2] or group,parent[0],seen+(key,)) if parent else {}
        sources[':'.join(f'{v:08x}' for v in key)]=dict(package=pack.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key]={**base,**v};return cache[key]
    ui_key=(0x67771f5c,0x40464200,0x7ccc548c);ui=packs[1].get(ui_key);text=ui.decode('utf-8')
    def constant(name):
        m=re.findall(r'simcity\.'+name+r'=(\d+);',text)
        if len(m)!=1:raise ValueError('Missing/ambiguous original UI constant '+name)
        return int(m[0])
    flags={name:constant('kUnitFlag'+name) for name in ['OpenForBusiness','Rubble','Normal','Vacant']}
    player=constant('kRuleIDSCPlayerRuleToggleOnOff');start=text.index('simcity.PopupItems.kOnOffToggle=');end=text.index('simcity.PopupItems.',start+1);control=text[start:end]
    if 'runSelectedUnitAndAttachedPlayerRule' not in control or 'simcity.kRuleIDSCPlayerRuleToggleOnOff' not in control:raise ValueError('Original toggle command changed')
    provider=flat(0x40e0c700,0x44f5cf6c)
    root_rule=provider[f'{player:08x}'][0][0];initialize=provider['08327d49'][0][0]
    if len(provider[f'{player:08x}'])!=1 or len(provider['08327d49'])!=1:raise ValueError('Ambiguous original player rule provider')
    resource=provider['07e0ad23'][0][0];declaration=dict(resource=resource,capacity=provider['07e0ad24'][0],amount=provider['08635e12'][0])
    key=(0x08068aeb,0x40800200,0x622b9cd7);raw=packs[0].get(key);engine=Erz(raw)
    rules={f'{id:08x}':engine.unit_rule(id) for id in [root_rule,initialize]}
    if root_rule!=0x9400af3f or initialize!=0x63e5ea68 or declaration!=dict(resource=0x44f5cf6c,capacity=1,amount=0):raise ValueError('Changed original switch program')
    for id,input_amount,output_amount,test_mask,test_value,set_value in [
            (root_rule,1,0,1<<flags['OpenForBusiness'],1<<flags['OpenForBusiness'],0),
            (initialize,0,1,1<<flags['Rubble'],0,1<<flags['OpenForBusiness'])]:
        r=rules[f'{id:08x}']
        if r['scopes']['local']!=[dict(resource=resource,input=input_amount,output=output_amount)] or any(r['scopes'][k] for k in ['nearby','map','global']):raise ValueError('Changed original switch resource operands')
        expected=dict(testMask=[test_mask,0],testValue=[test_value,0],setMask=[1<<flags['OpenForBusiness'],0],setValue=[set_value,0])
        if r['localControl']!=expected or r['minApply']!=1 or r['maxApply']!=1 or r['raw'][1] or r['fromBinCount'] or r['propertyOperations'] or r['successEvents'] or r['failureEvents'] or r['agentTests'] or r['transports'] or any(r['controlTailWords']):raise ValueError('Switch program needs further native recovery')
    if rules[f'{root_rule:08x}']['onFailRule']!=f'{initialize:08x}' or rules[f'{root_rule:08x}']['raw'][22]!=1 or rules[f'{root_rule:08x}']['onSuccessRule']!='00000000' or any(rules[f'{initialize:08x}'][k]!='00000000' for k in ['onSuccessRule','onFailRule']):raise ValueError('Changed original switch continuations')
    catalog=json.loads((Path(__file__).resolve().parents[1]/'assets/catalog.json').read_text(encoding='utf-8'));by_unit={int(a['unitId'],16):a for a in catalog};assets={};units={}
    utility_ids={a['id'] for a in catalog if a['category'] in ['power','water','turbine']}
    for a in catalog:
        if a['id'] in utility_ids:utility_ids.update(a.get('attachments',[]))
    for id in [int(a['unitId'],16) for a in catalog if a['id'] in utility_ids]:
        a=by_unit[id];unit=flat(0x40e0c000,id);visual=flat(0x40e1c000,id)
        enabled={ref[0] for h in range(0x0a0209a2,0x0a0209a6) for ref in unit.get(f'{h:08x}',[])}-{ref[0] for ref in unit.get('0a0209b2',[])}
        if 0x44f5cf6c not in enabled or visual.get('0ca52005')!=1:raise ValueError('Unsupported original utility switch binding')
        units[a['id']]=dict(unit=id,isModule=bool(visual.get('0afe2feb')),showToggle=True)
        if a['category'] not in ['power','water']:continue
        attached=[]
        for i,ref in enumerate(unit.get('07e0ad0a',[])):
            if ref[1] not in [0,0xb1b104] or ref[2] not in [0,0x40e0c000]:raise ValueError('Unsupported original attached unit key')
            if unit.get('0d363df3',[])[i]:
                if unit.get('08635e13',[1]*len(unit['07e0ad0a']))[i]!=1:raise ValueError('Unresolved attached module creation chance')
                child=by_unit.get(ref[0]);child_visual=flat(0x40e1c000,ref[0])
                if not child or child_visual.get('0afe2feb')!=1:raise ValueError('Unresolved original attached module')
                attached.append(child['id'])
        assets[a['id']]=dict(units=[a['id']]+attached)
    if any(id not in units for value in assets.values() for id in value['units']):raise ValueError('Missing attached unit switch provider')
    runtime=dict(format=1,playerRule=player,rootRule=f'{root_rule:08x}',initializeRule=f'{initialize:08x}',flags=flags,declaration=declaration,rules=rules,assets=assets,units=units)
    from recover_utility_maintenance import attach_maintenance
    attach_maintenance(runtime,root,packs[0],engine)
    from recover_workforce_gates import attach_workforce
    attach_workforce(runtime,root,raw)
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(runtime,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    evidence=dict(**runtime,sources=sources,
        uiSource=dict(package=packs[1].path.name,tgi=':'.join(f'{v:08x}' for v in ui_key),sha256=hashlib.sha256(ui).hexdigest(),controlByteOffset=len(text[:start].encode('utf-8')),controlSha256=hashlib.sha256(control.encode('utf-8')).hexdigest()),
        ruleSource=dict(package=packs[0].path.name,tgi=':'.join(f'{v:08x}' for v in key),sha256=hashlib.sha256(raw).hexdigest()),
        limitations=['Partial switch state and explicitly invoked player-rule chains, not full unit initialization or scheduling.',
            'The separate bounded original maintenance projection supplies current utility charges; complete lifecycle, global economy and utility distribution remain incomplete.',
            'Editable module snap, unlock, construction and inventory gates remain separate unresolved work.'])
    out.with_name('unit-controls-source.json').write_text(json.dumps(evidence,indent=2)+'\n',encoding='utf-8',newline='\n')
    print('Recovered utility player rule',hex(player),'for',len(assets),'base assets and',len(units),'unit types')
    return runtime

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--game-root',type=Path,required=True)
    ap.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets/rules/unit-controls.json')
    args=ap.parse_args();recover(args.game_root,args.output)
