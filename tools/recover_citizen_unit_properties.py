"""Recover original city and regional Unit admission/path properties, read-only."""
import argparse, hashlib, json
from pathlib import Path
from dbpf import Package
from properties import props
from recover_car_admission_properties import UNIT_FIELDS
from recover_unit_paths import FIELDS, PATH_FIELDS

def recover(root, assets, out):
    latest = max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'), key=lambda p:int(p.stem.rsplit('_',1)[1]))
    packs = [Package(latest)] + [Package(root/'SimCityData'/name) for name in ['SimCityDataEP1.package','SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package','SimCity_DLC0.package']]
    owners = {}; cache = {}; containers = {}; sources = {}; missing = []
    for pack in packs:
        for key in pack.index: owners.setdefault(key,pack)
    label = lambda key: ':'.join(f'{n:08x}' for n in key)
    fields = list(dict.fromkeys(UNIT_FIELDS + FIELDS + PATH_FIELDS + ['08e17ed7']))
    def flat(key, seen=()):
        if key in cache: return cache[key]
        if key in seen: raise ValueError('Cyclic regional Unit ancestry '+label(key))
        if key not in owners: raise ValueError('Missing regional Unit resource '+label(key))
        owner = owners[key]; raw = owner.get(key); own = props(raw,metadata=True)
        parent = own.get('00b2cccb',{}).get('value')
        parent_key = (parent[1] or key[0],parent[2] or key[1],parent[0]) if parent else None
        base = flat(parent_key,seen+(key,)) if parent_key else {}
        containers[label(key)] = dict(parent=label(parent_key) if parent_key else None,properties={name:own[name] for name in fields if name in own})
        sources[label(key)] = dict(package=owner.path.name,sha256=hashlib.sha256(raw).hexdigest())
        cache[key] = {**base,**own}; return cache[key]
    units = {}; paths = {}; connections = {}
    declarations = {**json.loads((assets/'rules/resource-init.json').read_text())['assets'], **json.loads((assets/'rules/regional-population.json').read_text())['assets']}
    for name, definition in declarations.items():
        key = (0xb1b104,0x40e0c000,int(definition['unit'],16)); logical = flat(key)
        ref = logical.get('08e17ed7',{}).get('value')
        visual_key = (ref[1] or 0xb1b104,ref[2] or 0x40e1c000,ref[0]) if ref else (0xb1b104,0x40e1c000,key[2])
        units[name] = {}; sides = {}
        for side, side_key in [('unitResource',key),('visualResource',visual_key)]:
            try: values = flat(side_key)
            except ValueError as error:
                missing.append(dict(unit=name,side=side,resource=label(side_key),reason=str(error)))
                units[name][side] = None; sides[side] = None; continue
            units[name][side] = dict(resource=label(side_key),properties={field:values.get(field) for field in UNIT_FIELDS},visualOverride=values.get('08e17ed7'))
            sides[side] = {field:values.get(field) for field in FIELDS}
        paths[name] = dict(unitResource=label(key),visualResource=label(visual_key),unitProperties=sides['unitResource'],visualProperties=sides['visualResource'])
        for ref in (sides['visualResource'] or {}).get('0cc8fe7a',{}).get('value',[]) if (sides['visualResource'] or {}).get('0cc8fe7a') else []:
            connection_key = (ref[1] or 0xb1b104,ref[2] or 0x40e0c400,ref[0]); identity=f'{ref[0]:08x}'
            try: values = flat(connection_key)
            except ValueError as error:
                missing.append(dict(unit=name,connection=identity,resource=label(connection_key),reason=str(error)));continue
            if identity in connections and connections[identity]['resource'] != label(connection_key): raise ValueError('Ambiguous path connection '+identity)
            connections[identity] = dict(resource=label(connection_key),properties={field:values.get(field) for field in PATH_FIELDS})
    graphics_views = {}
    for filename in ['residential-create.json','residential-construction.json']:
        definitions = json.loads((assets/'rules'/filename).read_text())
        for name in definitions.get('graphicsPropertySets',{}):
            group,identity = (int(value,16) for value in name.split(':'))
            key=(0xb1b104,group,identity)
            if label(key) in graphics_views: continue
            try: values=flat(key)
            except ValueError as error:
                missing.append(dict(graphics=name,resource=label(key),reason=str(error)));continue
            graphics_views[label(key)]=dict(resource=label(key),properties={field:values.get(field) for field in FIELDS})
            for ref in (values.get('0cc8fe7a') or {}).get('value',[]):
                connection_key=(ref[1] or 0xb1b104,ref[2] or 0x40e0c400,ref[0]);connection_id=f'{ref[0]:08x}'
                if connection_id in connections: continue
                try: connection=flat(connection_key)
                except ValueError as error:
                    missing.append(dict(graphics=name,connection=connection_id,resource=label(connection_key),reason=str(error)));continue
                connections[connection_id]=dict(resource=label(connection_key),properties={field:connection.get(field) for field in PATH_FIELDS})
    result = dict(format=1,packages=[pack.path.name for pack in packs],unitFields=UNIT_FIELDS,fields=FIELDS,pathFields=PATH_FIELDS,units=units,assets=paths,graphicsViews=graphics_views,pathDefinitions=connections,containers=containers,sources=sources,missing=missing,
                  limitations=['Exact selected regional and initialized city Unit property owners preserve their original logical/visual resource boundaries. Missing visual resources are explicit package lookups, not logical/visual substitution.','Only listed typed fields are covered; private path/entry runtime state and actual road projection remain live owners.'])
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8',newline='\n');return result

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--game-root',required=True,type=Path);parser.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'assets');parser.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'assets/traffic/citizen-unit-properties.json');args=parser.parse_args()
    result=recover(args.game_root,args.assets,args.out);print('Recovered',len(result['units']),'city/regional Unit property pairs;',len(result['missing']),'explicit missing resources')
