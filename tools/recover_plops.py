"""Append original civic/park menu assets; leave the game installation read-only."""
import argparse
import hashlib
import json
from pathlib import Path
from dbpf import Package
from properties import props
from rw4 import model
import textures

MENUS={
    0x164c80e7: 'Power',
    0x1a90129d: 'Power',
    0x546e7ea4: 'Power',
    0xb7cbfc10: 'Power',
    0x8c4a3cd5: 'Water',
    0x20fd2e32: 'Health',
    0xaf3eaa80: 'Education',
    0xb01cede4: 'Education',
    0x4a8e26df: 'Education',
    0x8251cb11:'Government',
    0x05456823:'Health',
    0x6d0235ee:'Fire',
    0x8e67b653:'Police',
    0x29873fa2:'Education',
    0x79f3ed13:'Mass Transit',
    0x1ff4ea25:'Parks',
    0x1ff4ea26:'Parks',
    0x7a90e787:'Parks',
    0x05cac7b5:'Parks',
    0x28e3dacc:'Parks',
    0x2af606c8:'Parks',
    0x22404df3:'Parks',
    0x8c673576:'Parks',
    0xbe957f21: 'Sewage',
    0x47190ad4: 'Sewage',
    0x33fae703: 'Waste Disposal',
    0xa0eed2d1: 'Waste Disposal',
    0x9efae1f4: 'Fire',
    0x8577904a: 'Police',
    0x55b4df4f: 'Mass Transit',
    0x83c19cd6: 'Mass Transit',
}


def recover(root,assets):
    latest=max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'),key=lambda p:int(p.stem.rsplit('_',1)[1]))
    main=Package(latest);game=Package(root/'SimCityData/SimCity_Game.package')
    graphics=Package(root/'SimCityData/SimCity_Graphics.package');app=Package(root/'SimCityData/SimCity_App.package')
    locale=Package(root/'SimCityData/Locale/en-us/Data.package')
    packages=[main,game,graphics,app];cache={};sources={};tables={};receipts=[];texture_receipts={}
    for name in ['models','textures','ui/plops','plops']:(assets/name).mkdir(parents=True,exist_ok=True)
    textures.packs=[graphics,app,game];textures.OUT=assets/'textures';texture_cache={}
    catalog=[a for a in json.loads((assets/'catalog.json').read_text(encoding='utf-8')) if a.get('addedBy')!='civic-plops']
    by_unit={int(a['unitId'],16):a for a in catalog}
    for asset in catalog:
        for mesh in json.loads((assets/asset['model']).read_text(encoding='utf-8')):
            for descriptor in mesh['textures'].values():
                if isinstance(descriptor,dict) and descriptor.get('file'):
                    try:texture_cache[int(Path(descriptor['file']).stem,16)]=descriptor
                    except ValueError:pass
    def receipt(package,key,raw):
        return dict(package=package.path.name,tgi=':'.join(f'{v:08x}' for v in key),sha256=hashlib.sha256(raw).hexdigest())
    def flat(group,identity,seen=()):
        key=(0xb1b104,group,identity)
        if key in cache:return cache[key]
        if key in seen:raise ValueError('Cyclic native plop properties')
        owner=next((p for p in packages if key in p.index),None)
        if owner is None:raise ValueError(f'Missing original plop property {key}')
        raw=owner.get(key);value=props(raw);parent=value.get('00b2cccb')
        inherited=flat(parent[2] or group,parent[0],seen+(key,)) if parent else {}
        sources[':'.join(f'{v:08x}' for v in key)]=receipt(owner,key,raw)
        cache[key]={**inherited,**value};return cache[key]
    def title(value):
        table,identity=value['0a09f5fa'][0]
        if table not in tables:
            key=next(k for k in locale.index if k[0]==0x0a98eaf0 and k[2]==table)
            raw=locale.get(key);tables[table]=json.loads(raw.decode('utf-8-sig'))
            sources[':'.join(f'{v:08x}' for v in key)]=receipt(locale,key,raw)
        return tables[table].get(f'0x{identity:08X}') or tables[table][f'0x{identity:08x}']
    def icon(menu,unit):
        ref=menu.get('0977aa8f')
        if not ref:return None
        key=(ref[1] or 0x2f7d0004,ref[2],ref[0]);owner=next((p for p in packages if key in p.index),None)
        if owner is None:raise ValueError('Missing original plop menu icon')
        raw=owner.get(key)
        if raw[:8]!=b'\x89PNG\r\n\x1a\n':raise ValueError('Original menu icon is not PNG')
        filename=f'ui/plops/{unit:08x}.png';(assets/filename).write_bytes(raw)
        receipts.append(dict(kind='icon',file=filename,source=receipt(owner,key,raw)))
        return filename
    def make(identity,name,group,menu=None,ancestors=()):
        if identity in by_unit:return by_unit[identity]
        if identity in ancestors or len(ancestors)>8:raise ValueError('Cyclic/excessive original plop assembly')
        unit=flat(0x40e0c000,identity);ref=unit.get('08e17ed7')
        visual=flat(ref[2] or 0x40e1c000,ref[0]) if ref else flat(0x40e1c000,identity)
        model_id=visual['00f9efbb'][0];key=(0x2f4e681b,0,model_id)
        owner=next((p for p in packages if key in p.index),None)
        if owner is None:raise ValueError(f'Missing original model {model_id:08x}')
        raw=owner.get(key);meshes=model(raw)
        if not meshes:raise ValueError('Empty original plop model')
        for mesh in meshes:
            recovered={}
            for slot,value in mesh['textures'].items():
                tid=int(value,16)
                if tid not in texture_cache:texture_cache[tid]=textures.texture(tid)
                recovered[slot]=texture_cache[tid]
                if tid not in texture_receipts:
                    kind,texture_raw=textures.get(tid);texture_key=(kind,0,tid)
                    texture_owner=next(p for p in packages if texture_key in p.index)
                    descriptor=texture_cache[tid]
                    texture_receipts[tid]=dict(kind='texture',identity=f'{tid:08x}',source=receipt(texture_owner,texture_key,texture_raw))
                    if descriptor.get('file'):
                        texture_receipts[tid].update(file=descriptor['file'],convertedSha256=hashlib.sha256((assets/descriptor['file']).read_bytes()).hexdigest())
            mesh['textures']=recovered
        filename=f'models/{model_id:08x}.json'
        (assets/filename).write_text(json.dumps(meshes,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
        # Full declarations live in the internal recovery profile. Keep only
        # the original fields consumed by this construction/statistics adapter
        # in the startup catalog, rather than shipping every unused Unit field.
        runtime_fields=['0a8a41da','09ae19d7','0a7917c3','0a7917cb','0b88904e','0afb9882','0c09da65','0c09da6a','0bc4ff33','0afb9881','0afb9883','0cd9c693','0c09da83']
        relevant={k:unit[k] for k in runtime_fields if k in unit}
        record=dict(id=f'{identity:08x}-{model_id:08x}',unitId=f'{identity:08x}',name=name,category=({'Power':'power','Water':'water'}.get(group,'civic') if menu else 'module'),
            model=filename,modelId=f'{model_id:08x}',size=visual['0ccb7fc8'],props=relevant,propertyNames={},
            placement=visual.get('0db7fb17'),lazy=True,addedBy='civic-plops',buildGroup=group,attachments=[])
        if menu:record['thumbnail']=icon(menu,identity)
        enabled={ref[0] for field in range(0x0a0209a2,0x0a0209a6) for ref in unit.get(f'{field:08x}',[])}-{ref[0] for ref in unit.get('0a0209b2',[])}
        if group=='Water':record['waterProducer']=0xa8d0e850 in enabled
        children=unit.get('07e0ad0a',[]);chances=unit.get('08635e13',[1]*len(children))
        if len(chances)!=len(children) or any(chance!=1 for chance in chances):raise ValueError('Non-deterministic original plop attachment')
        for child in children:
            if child[1] not in [0,0xb1b104] or child[2] not in [0,0x40e0c000]:raise ValueError('Unsupported original plop child namespace')
            attached=make(child[0],name+' attached unit',group,ancestors=ancestors+(identity,))
            record['attachments'].append(attached['id'])
        attached=[next(a for a in catalog if a['id']==identity) for identity in record['attachments']]
        record['buildCost']=float(unit.get('0a8a41da',0))+sum(a['buildCost'] for a in attached)
        record['upkeep']=float(unit.get('09ae19d7',0))+sum(a['upkeep'] for a in attached)
        catalog.append(record);by_unit[identity]=record
        receipts.append(dict(kind='model',asset=record['id'],file=filename,source=receipt(owner,key,raw),
            convertedSha256=hashlib.sha256((assets/filename).read_bytes()).hexdigest(),
            triangles=sum(len(mesh['indices'])//3 for mesh in meshes)))
        return record
    for menu_id,group in MENUS.items():
        value=flat(0x09878a01,menu_id);identity=value['0975695f'][0]
        asset=make(identity,title(value),group,value)
        asset['nativeMenu']=f'{menu_id:08x}'
        if menu_id==0x8251cb11:(assets/'ui/civic.png').write_bytes((assets/asset['thumbnail']).read_bytes())
    (assets/'catalog.json').write_text(json.dumps(catalog,indent=2)+'\n',encoding='utf-8',newline='\n')
    result=dict(format=1,unitReferenceProperty='0975695f',titleProperty='0a09f5fa',sources=sources,receipts=receipts+list(texture_receipts.values()),
        selectable=[a['id'] for a in catalog if a.get('addedBy')=='civic-plops' and a['category'] in ['civic','power','water']],
        limitations=['Original menu identities, models, material inputs, lots and declared prices are recovered.',
            'Service dispatch/coverage, school transport, park visitors and their full original simulation are not implemented by asset recovery.',
            'New geometry and material files are intended for lazy browser loading, not a larger startup download.'])
    result['categoryClassification']=dict(basis='Official manual service categories and recovered localized menu identities. Category container membership has not been recovered from the original menu graph.',manual='https://eaassets-a.akamaihd.net/eahelp/manuals/simcity-manuals_PC.pdf',menus={f'{identity:08x}':group for identity,group in MENUS.items()})
    (assets/'plops/provenance.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',type=Path,required=True)
    parser.add_argument('--output',type=Path,default=Path(__file__).resolve().parents[1]/'assets')
    args=parser.parse_args();result=recover(args.game_root,args.output)
    print(json.dumps(dict(selectable=len(result['selectable']),receipts=len(result['receipts']),sources=len(result['sources']))))
