"""Attach original construction gates/debits to the existing economy runtime."""
import hashlib,json
from pathlib import Path
from recover_resource_init import recover as resource_definitions

GATE=0x6cfdf716
DEBIT=0xd79e57a5
COST='0a8a41da'

def attach_construction(program,package,engine,root):
    definitions=resource_definitions(root,None)
    rules={name:engine.unit_rule(identity) for name,identity in [('gate',GATE),('debit',DEBIT)]}
    for name,rule in rules.items():
        expected={'resource':0x37964372,'input':0,'output':0}
        if rule['scopes']!={'local':[],'nearby':[],'map':[],'global':[expected]}:raise ValueError('Construction operands changed')
        operations=rule['propertyOperations']
        if len(operations)!=1:raise ValueError('Construction specialization changed')
        op=operations[0]
        if any(op[k]!=v for k,v in dict(property=int(COST,16),multiplier=1.0,addend=0.0,data32=0,data16=0,data8=2 if name=='gate' else 0,opId=10).items()):raise ValueError('Construction property selectors changed')
        raw=rule['raw']
        if rule['minApply']!=(0 if name=='gate' else 1) or rule['maxApply']!=1 or rule['schedule'] or rule['localControl'] or rule['controlTailWords'] or rule['successEvents'] or rule['failureEvents'] or raw[1] or raw[12] or raw[14] or raw[17] or any(raw[26:31]) or any(raw[32:36]):raise ValueError('Construction action boundary changed')
        if rule['onSuccessRule']!='00000000' or rule['onFailRule']!='00000000':raise ValueError('Construction continuation changed')
    bindings={};evidence={}
    for identity,asset in definitions['assets'].items():
        gates=[layer for layer in asset['layers'] if any(ref[0]==GATE for ref in layer['ruleRegistrations'].get('08327d48',[]))]
        debits=[layer for layer in asset['layers'] if any(ref[0]==DEBIT for ref in layer['ruleRegistrations'].get('08327d49',[]))]
        if not gates and not debits:continue
        if len(gates)!=1 or len(debits)>1:raise ValueError('Unsupported construction binding')
        bindings[identity]={'debitOnCreate':bool(debits)}
        # A known-absent Float property leaves the verified zero base operand
        # unchanged; null is absence evidence, not an invented declared price.
        evidence[identity]={'unit':asset['unit'],'cost':asset['floatProperties'].get(COST), 'canCreateProvider':gates[0]['bundle'],'createProvider':debits[0]['bundle'] if debits else None,'gateRegistrations':gates[0]['ruleRegistrations']['08327d48'],'debitRegistrations':debits[0]['ruleRegistrations']['08327d49'] if debits else []}
    program['construction']={**rules,'bindings':bindings}
    receipt={'format':1,'source':program['source'],'propertySources':definitions['sources'],'rules':rules,'instructionHashes':{name:hashlib.sha256(engine.data[rule['propertyOperations'][0]['byteOffset']:rule['propertyOperations'][0]['byteOffset']+20]).hexdigest() for name,rule in rules.items()},'bindings':evidence,'limitations':['Input-only mode 0 is inferred from matching original construction-cost property, simoleon operand and event binding, contrasted with the nonconsuming affordability rule.','This is not a current-executable transaction/timing trace.','Only the explicitly bound debit runs natively; base-tool charging and aggregate assembly preflight remain browser adapters.','Other creation events, native complete lifecycle, maintenance category keys and utility transport/map gates are not bypassed.']}
    target=Path(__file__).resolve().parents[1]/'assets/rules/construction-source.json'
    target.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8',newline='\n')
    return program
