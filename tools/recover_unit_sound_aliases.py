"""Recover original visual/bundle sound alias properties without flattening owners."""
import argparse, hashlib, json
from pathlib import Path
from dbpf import Package
from properties import props

def recover(root, output):
    base = Path(__file__).resolve().parents[1] / 'assets'
    latest = max((root/'SimCityUserData/EcoGame').glob('SimCity-Scripts_*.package'), key=lambda p: int(p.stem.rsplit('_', 1)[1]))
    packages = [Package(latest)]+[Package(root/'SimCityData'/name) for name in ['SimCity_Game.package','SimCity_Graphics.package','SimCity_App.package']]
    records = {}; sources = {}; full = {}
    label = lambda key: ':'.join(f'{n:08x}' for n in key)
    def load(group, identity, seen=()):
        key = (0xb1b104, group, identity); name = label(key)
        if key in seen: raise ValueError('Cyclic original sound property inheritance')
        if name in records: return name
        pack = next((p for p in packages if key in p.index), None)
        if pack is None: raise ValueError('Missing original sound property '+name)
        raw = pack.get(key); typed = props(raw, metadata=True)
        parent = typed.get('00b2cccb', {}).get('value')
        parent_name = load(parent[2] or group, parent[0], seen+(key,)) if parent else None
        records[name] = dict(parent=parent_name, properties={k: typed[k] for k in ['0ce4a3c9', '0ce4a3e2'] if k in typed})
        full[name] = typed
        sources[name] = dict(package=pack.path.name, sha256=hashlib.sha256(raw).hexdigest())
        return name
    initial = json.loads((base/'rules/resource-init.json').read_text(encoding='utf-8'))
    assets = {}
    def effective(name, identity):
        while name is not None:
            if identity in full[name]: return full[name][identity]['value']
            name=records[name]['parent']
        raise ValueError('Missing original unit visual reference')
    for asset in json.loads((base/'catalog.json').read_text(encoding='utf-8')):
        # 006b7710 reads the visual first, then each attached definition bundle.
        unit = load(0x40e0c000, int(asset['unitId'],16))
        ref = effective(unit, '08e17ed7')
        visual = load(ref[2], ref[0])
        bundles = [load(0x40e0c700, int(row['bundle'], 16)) for row in initial['assets'][asset['id']]['layers'] if not row['core']]
        assets[asset['id']] = dict(visual=visual, bundles=bundles)
    result = dict(format=1, loader='006b7710', propertyReader='006b6bc0', aliasProperties=['0ce4a3c9','0ce4a3e2'],
        initializationSha256=hashlib.sha256((base/'rules/resource-init.json').read_bytes()).hexdigest(), assets=assets, containers=records, sources=sources,
        limitations=['Original visual and attached static bundle property owners, retaining parents and typed Key arrays. The owner-aware reader must validate each pair; flattening is not used.',
        'Runtime addons, definition replacement and inherited-container implementation remain explicit caller boundaries. This extraction does not create sound objects, play audio or dispatch journeys.'])
    output.parent.mkdir(parents=True, exist_ok=True); output.write_text(json.dumps(result, indent=2)+'\n', encoding='utf-8', newline='\n')
    return result

if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--game-root', required=True, type=Path);p.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1]/'assets/rules/unit-sound-aliases.json');a=p.parse_args()
    r=recover(a.game_root,a.output);print(json.dumps(dict(assets=len(r['assets']),containers=len(r['containers']),aliasOwners=sum('0ce4a3c9' in row['properties'] for row in r['containers'].values()))))
